import crypto from 'crypto';
import type { Request, Response } from 'express';
import { verifyPasswordHash } from '../utils/securityCrypto.ts';

export const SESSION_COOKIE_NAME = 'cdhnms_session';
const SESSION_COOKIE_MAX_AGE_SEC = 24 * 60 * 60; // 24 hours
const SCRYPT_KEYLEN = 64;
const SCRYPT_PREFIX = 'scrypt$v1$';

/**
 * Loads server-only HMAC signing secret from environment with ephemeral in-memory fallback.
 * Never persists secrets to plaintext files on disk.
 */
export function resolveServerSessionSecret(): string {
  const envSecret = String(process.env.SESSION_HMAC_SECRET || '').trim();
  if (envSecret.length >= 32) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production' || Boolean(process.env.K_SERVICE)) {
    console.warn(
      '[auth] SESSION_HMAC_SECRET is not set; using ephemeral in-memory signing key. Set SESSION_HMAC_SECRET (>= 32 chars) in environment variables for multi-instance persistence.'
    );
  }
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Hashes a plaintext password on the server using Node.js scrypt with a unique 16-byte random salt.
 */
export function hashPasswordScrypt(plainPassword: string): string {
  const clean = String(plainPassword || '');
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, SCRYPT_KEYLEN).toString('hex');
  return `${SCRYPT_PREFIX}${salt}$${derived}`;
}

export function isScryptHash(value: string): boolean {
  return typeof value === 'string' && value.startsWith(SCRYPT_PREFIX);
}

/**
 * Constant-time password verification supporting modern scrypt$v1 hashes and legacy SHA-256 hashes
 * (so existing stored hashes seamlessly migrate to scrypt on next password update/login).
 * Rejects pass-the-hash attempts where a caller submits a hash string directly.
 */
export function verifyServerPassword(plainPassword: string, storedSecret: string): boolean {
  const input = String(plainPassword || '');
  const secret = String(storedSecret || '').trim();
  if (!input || !secret) return false;

  if (isScryptHash(secret)) {
    const parts = secret.split('$');
    if (parts.length !== 4) return false;
    const [, version, saltHex, derivedHex] = parts;
    if (version !== 'v1' || !saltHex || !derivedHex) return false;
    try {
      const expectedBuf = Buffer.from(derivedHex, 'hex');
      const actualBuf = crypto.scryptSync(input, saltHex, expectedBuf.length);
      return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
    } catch {
      return false;
    }
  }

  // Legacy SHA-256 hash format (never accept hash-equals-hash directly)
  const cleanSecret = secret.replace(/^sha256\$/, '');
  if (/^[a-f0-9]{64}$/i.test(cleanSecret)) {
    if (/^[a-f0-9]{64}$/i.test(input)) return false;
    return verifyPasswordHash(input, cleanSecret);
  }

  // Plaintext legacy seed/mobile comparison in constant time
  const a = Buffer.from(input, 'utf8');
  const b = Buffer.from(cleanSecret, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Parses cookies from raw Cookie header without external dependency.
 */
export function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function extractSessionCookie(req: Request): string | undefined {
  const cookies = parseCookieHeader(req.headers.cookie);
  const raw = cookies[SESSION_COOKIE_NAME];
  return raw && raw.startsWith('cdh_sess.v1.') ? raw : undefined;
}

function isSecureRequest(req?: Request): boolean {
  if (!req) return true;
  const proto = String(req.headers['x-forwarded-proto'] || req.protocol || '').toLowerCase();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  if (proto.includes('https')) return true;
  if (host.startsWith('localhost') || host.startsWith('127.0.0.1')) return false;
  return Boolean(process.env.K_SERVICE || process.env.RENDER || process.env.NODE_ENV === 'production');
}

/**
 * Sets an HttpOnly signed session cookie compatible with AI Studio cross-site preview iframes.
 */
export function setSessionCookie(
  res: Response,
  token: string,
  req?: Request,
  maxAgeSec: number = SESSION_COOKIE_MAX_AGE_SEC
): void {
  const secure = isSecureRequest(req);
  const safeMaxAge =
    Number.isFinite(maxAgeSec) && maxAgeSec >= 60
      ? Math.floor(maxAgeSec)
      : SESSION_COOKIE_MAX_AGE_SEC;
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${safeMaxAge}`,
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

export function clearSessionCookie(res: Response, req?: Request): void {
  const secure = isSecureRequest(req);
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.append('Set-Cookie', parts.join('; '));
}

/**
 * Verifies Origin/Host alignment or custom request header for cookie-authenticated mutations.
 */
export function isSafeCookieMutationRequest(req: Request): boolean {
  const method = String(req.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (req.headers['x-requested-with'] || req.headers['x-session-token'] || req.headers.authorization) {
    return true;
  }
  const origin = String(req.headers.origin || '').trim();
  if (!origin) return false;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    return Boolean(expectedHost && originHost === expectedHost);
  } catch {
    return false;
  }
}

/**
 * Creates a short-lived HMAC-SHA256 signature for private performance media URLs
 * so HTML <video> and <img> tags can stream authorized tenant media cleanly.
 */
export function createSignedMediaQuery(
  secret: string,
  tenantId: string,
  fileName: string,
  ttlSeconds = 900
): string {
  const exp = Math.floor(Date.now() / 1000) + Math.max(60, Math.min(3600, ttlSeconds));
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`media.v1:${tenantId}:${fileName}:${exp}`)
    .digest('hex');
  return `exp=${exp}&sig=${sig}`;
}

export function verifySignedMediaQuery(
  secret: string,
  tenantId: string,
  fileName: string,
  rawExp: unknown,
  rawSig: unknown
): boolean {
  const exp = Number(rawExp);
  const sig = String(rawSig || '').trim();
  if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000) || !/^[a-f0-9]{64}$/i.test(sig)) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`media.v1:${tenantId}:${fileName}:${exp}`)
    .digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
