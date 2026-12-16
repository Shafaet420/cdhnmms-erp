import type { Request, Response, NextFunction } from 'express';
import { isTrustProxyEnabled } from '../server/domainService.ts';

export interface RateLimitRecord {
  count: number;
  resetTime: number;
}

/**
 * Pluggable rate-limit backing store interface so multi-instance deployments
 * can swap in a shared Redis/PostgreSQL store without changing route middlewares.
 */
export interface RateLimitStore {
  increment(key: string, windowMs: number): RateLimitRecord;
}

const ipRequestMap = new Map<string, RateLimitRecord>();
const loginAttemptMap = new Map<string, { attempts: number; lockUntil: number }>();
const MAX_RATE_LIMIT_ENTRIES = 10000;

let activeRateLimitStore: RateLimitStore = {
  increment(key: string, windowMs: number): RateLimitRecord {
    const now = Date.now();
    if (!ipRequestMap.has(key)) {
      pruneMapIfFull(ipRequestMap);
    }
    const record = ipRequestMap.get(key) || { count: 0, resetTime: now + windowMs };
    if (now > record.resetTime) {
      record.count = 1;
      record.resetTime = now + windowMs;
    } else {
      record.count += 1;
    }
    ipRequestMap.set(key, record);
    return record;
  },
};

export function setRateLimitStore(customStore: RateLimitStore): void {
  activeRateLimitStore = customStore;
}

function pruneMapIfFull<K, V extends { resetTime?: number; lockUntil?: number; attempts?: number }>(
  map: Map<K, V>,
  maxEntries: number = MAX_RATE_LIMIT_ENTRIES
) {
  if (map.size < maxEntries) return;
  const now = Date.now();
  for (const [key, rec] of map.entries()) {
    const expiredReset = typeof rec.resetTime === 'number' && now > rec.resetTime;
    const expiredLock = typeof rec.lockUntil === 'number' && now > rec.lockUntil && (rec.attempts ?? 0) === 0;
    if (expiredReset || expiredLock) {
      map.delete(key);
    }
  }
  if (map.size < maxEntries) return;
  const targetDeleteCount = Math.ceil(maxEntries * 0.2);
  let deleted = 0;
  for (const key of map.keys()) {
    map.delete(key);
    deleted += 1;
    if (deleted >= targetDeleteCount) break;
  }
}

// Clean up expired records every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, rec] of ipRequestMap.entries()) {
    if (now > rec.resetTime) ipRequestMap.delete(ip);
  }
  for (const [key, rec] of loginAttemptMap.entries()) {
    if (now > rec.lockUntil && rec.attempts === 0) loginAttemptMap.delete(key);
  }
}, 600000).unref?.();

export function extractClientIp(req: Request): string {
  const socketIp = req.socket?.remoteAddress || 'unknown';
  if (isTrustProxyEnabled()) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
      const parts = forwarded.split(',').map(p => p.trim()).filter(Boolean);
      return parts[parts.length - 1] || socketIp;
    }
    if (Array.isArray(forwarded) && forwarded.length > 0) {
      return String(forwarded[forwarded.length - 1]).split(',')[0].trim() || socketIp;
    }
  }
  return socketIp;
}

function getLoginAttemptKey(ip: string, accountId?: string): string {
  const cleanAcc = String(accountId || '').trim().toLowerCase().slice(0, 64);
  return cleanAcc ? `${ip}::${cleanAcc}` : ip;
}

let rateLimiterBucketSeq = 0;

/**
 * Standard API rate limiter to protect against DoS and scraper bots.
 * Each middleware instance uses an isolated bucket key so route-specific limits
 * never collide with the global API rate limit counter.
 */
export function rateLimiter(
  windowMs: number = 60000,
  maxRequests: number = 180,
  bucketName?: string
) {
  rateLimiterBucketSeq += 1;
  const bucketId = bucketName || `bucket_${rateLimiterBucketSeq}_${windowMs}_${maxRequests}`;

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = extractClientIp(req);
    const key = `${bucketId}::${ip}`;
    const now = Date.now();
    const record = activeRateLimitStore.increment(key, windowMs);

    res.setHeader('X-RateLimit-Limit', maxRequests);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - record.count));

    if (record.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((record.resetTime - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        error: 'Too Many Requests',
        message: 'অতিরিক্ত রিকোয়েস্ট পাঠানো হয়েছে। অনুগ্রহ করে কিছুক্ষণ অপেক্ষা করুন। (Rate limit exceeded)'
      });
    }

    next();
  };
}

/**
 * Strict login rate limiter to protect against credential stuffing & brute-force attacks.
 * Scoped by composite (IP + target account) so one mistyped account on shared school Wi-Fi
 * does not lock out other users, while also enforcing a higher IP-wide ceiling.
 */
export function loginRateLimiter(req: Request, res: Response, next: NextFunction) {
  const ip = extractClientIp(req);
  const targetUid = req.body?.uid || req.body?.userId || '';
  const compositeKey = getLoginAttemptKey(ip, targetUid);
  const now = Date.now();

  const acctAttempt = loginAttemptMap.get(compositeKey);
  if (acctAttempt && acctAttempt.lockUntil > now) {
    const waitSeconds = Math.ceil((acctAttempt.lockUntil - now) / 1000);
    return res.status(429).json({
      success: false,
      error: 'Account Temporarily Locked',
      message: `বারবার ভুল পাসওয়ার্ড চেষ্টার কারণে এই অ্যাকাউন্টটি সাময়িকভাবে লক করা হয়েছে। ${waitSeconds} সেকেন্ড পর পুনরায় চেষ্টা করুন।`
    });
  }

  const ipAttempt = loginAttemptMap.get(ip);
  if (ipAttempt && ipAttempt.lockUntil > now) {
    const waitSeconds = Math.ceil((ipAttempt.lockUntil - now) / 1000);
    return res.status(429).json({
      success: false,
      error: 'Connection Temporarily Locked',
      message: `বারবার ভুল লগইন চেষ্টার কারণে আপনার সংযোগটি সাময়িকভাবে লক করা হয়েছে। ${waitSeconds} সেকেন্ড পর পুনরায় চেষ্টা করুন।`
    });
  }

  next();
}

/**
 * Registers a failed login attempt; locks target account after 5 consecutive failures,
 * and locks the IP after 20 total failures across accounts.
 */
export function recordFailedLogin(ip: string, accountId?: string) {
  const now = Date.now();
  pruneMapIfFull(loginAttemptMap);
  if (accountId) {
    const compositeKey = getLoginAttemptKey(ip, accountId);
    const currentAcc = loginAttemptMap.get(compositeKey) || { attempts: 0, lockUntil: 0 };
    currentAcc.attempts += 1;
    if (currentAcc.attempts >= 5) {
      currentAcc.lockUntil = now + (5 * 60 * 1000); // 5 minutes lock for this account from this IP
      currentAcc.attempts = 0;
    }
    loginAttemptMap.set(compositeKey, currentAcc);
  }

  const currentIp = loginAttemptMap.get(ip) || { attempts: 0, lockUntil: 0 };
  currentIp.attempts += 1;
  if (currentIp.attempts >= 20) {
    currentIp.lockUntil = now + (5 * 60 * 1000); // 5 minutes IP-wide lock after 20 failures
    currentIp.attempts = 0;
  }
  loginAttemptMap.set(ip, currentIp);
}

/**
 * Resets failed attempts for the authenticated account on successful login.
 * Preserves the IP-wide failure counter so an attacker cannot reset their IP lockout
 * threshold by logging into an unrelated low-privilege account every 19 attempts.
 */
export function recordSuccessfulLogin(ip: string, accountId?: string) {
  if (accountId) {
    loginAttemptMap.delete(getLoginAttemptKey(ip, accountId));
  }
}

const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_SANITIZE_DEPTH = 12;

const SAFE_MEDIA_DATA_URL_PREFIX_RE =
  /^data:(image\/(?:png|jpeg|jpg|webp)|application\/(?:pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|text\/plain);base64,/i;

const BRANDING_ASSET_FIELD_KEYS = new Set([
  'logo_url',
  'principal_photo',
  'seal_url',
  'signature_url',
  'controller_signature_url',
]);

/**
 * Sanitizes input strings recursively to prevent Cross-Site Scripting (XSS)
 * and blocks prototype pollution keys. Verified safe Base64 media strings skip
 * heavy HTML regex scanning to prevent Node.js Event Loop stalls.
 */
function sanitizeValue(val: any, depth: number = 0): any {
  if (depth > MAX_SANITIZE_DEPTH) {
    return undefined;
  }
  if (typeof val === 'string') {
    if (val.length > 256 && SAFE_MEDIA_DATA_URL_PREFIX_RE.test(val)) {
      const commaIdx = val.indexOf(',');
      const b64 = commaIdx !== -1 ? val.slice(commaIdx + 1) : '';
      // Fast O(n) check ensuring no angle brackets or HTML tags inside Base64 payload
      if (b64.indexOf('<') === -1 && b64.indexOf('>') === -1) {
        return val;
      }
    }
    let cleaned = val;
    for (let pass = 0; pass < 5; pass++) {
      const next = cleaned
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<\/?(?:script|iframe|object|embed)\b[^>]*>/gi, '')
        .replace(/javascript\s*:/gi, '')
        .replace(/vbscript\s*:/gi, '')
        .replace(/data\s*:\s*text\/html/gi, '')
        .replace(/\bon\w+\s*=/gi, '');
      if (next === cleaned) break;
      cleaned = next;
    }
    return cleaned;
  }
  if (Array.isArray(val)) {
    return val.map(item => sanitizeValue(item, depth + 1));
  }
  if (val !== null && typeof val === 'object') {
    if (Buffer.isBuffer(val)) return val;
    const clean: Record<string, any> = {};
    for (const key of Object.keys(val)) {
      if (DANGEROUS_OBJECT_KEYS.has(key)) continue;
      clean[key] = sanitizeValue(val[key], depth + 1);
    }
    return clean;
  }
  return val;
}

/**
 * Middleware that strips dangerous executable script tags and prototype pollution keys from request payloads.
 */
export function sanitizePayload(req: Request, res: Response, next: NextFunction) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    req.body = sanitizeValue(req.body, 0);
  }
  if (req.params && typeof req.params === 'object') {
    for (const key of Object.keys(req.params)) {
      if (DANGEROUS_OBJECT_KEYS.has(key)) {
        delete req.params[key];
      } else if (typeof req.params[key] === 'string') {
        req.params[key] = sanitizeValue(req.params[key], 0);
      }
    }
  }
  if (req.query && typeof req.query === 'object') {
    for (const key of Object.keys(req.query)) {
      if (DANGEROUS_OBJECT_KEYS.has(key)) {
        delete (req.query as Record<string, any>)[key];
      } else {
        (req.query as Record<string, any>)[key] = sanitizeValue((req.query as Record<string, any>)[key], 0);
      }
    }
  }
  next();
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64 = dataUrl.slice(commaIdx + 1);
  return Math.floor((b64.length * 3) / 4);
}

function inspectDataUrlField(val: string, fieldKey: string): string | null {
  const trimmed = val.trim();
  if (!/^data:/i.test(trimmed)) return null;

  const lowerPrefix = trimmed.slice(0, 120).toLowerCase();
  if (lowerPrefix.startsWith('data:video/')) {
    return 'ডাটাবেসে সরাসরি Base64 ভিডিও সংরক্ষণ অনুমোদিত নয়। পারফরম্যান্স ভিডিও আপলোড ট্যাব বা YouTube লিংক ব্যবহার করুন।';
  }
  if (lowerPrefix.startsWith('data:audio/')) {
    return 'অডিও ফাইল এখানে আপলোড করা অনুমোদিত নয়।';
  }
  if (
    lowerPrefix.startsWith('data:text/html') ||
    lowerPrefix.startsWith('data:image/svg') ||
    lowerPrefix.startsWith('data:application/javascript') ||
    lowerPrefix.startsWith('data:text/javascript')
  ) {
    return 'অনিরাপদ ফাইল ফরম্যাট ব্লক করা হয়েছে।';
  }

  const match = trimmed.match(SAFE_MEDIA_DATA_URL_PREFIX_RE);
  if (!match) {
    return 'অসমর্থিত ফাইল ফরম্যাট। কেবল JPG, PNG, WebP ছবি অথবা PDF/DOC/TXT ডকুমেন্ট অনুমোদিত।';
  }

  const mime = match[1].toLowerCase();
  const decodedBytes = estimateBase64Bytes(trimmed);

  if (mime.startsWith('image/')) {
    if (BRANDING_ASSET_FIELD_KEYS.has(fieldKey)) {
      if (decodedBytes > 160 * 1024) {
        return 'ব্র্যান্ডিং ছবি/লোগো/স্বাক্ষর সর্বোচ্চ ১৫০ KB-এর মধ্যে হতে হবে।';
      }
    } else if (decodedBytes > 360 * 1024) {
      return 'ছবির আকার সর্বোচ্চ ৩৫০ KB-এর মধ্যে হতে হবে (অটো-রিসাইজ ব্যতীত বড় ছবি গ্রহণযোগ্য নয়)।';
    }
  } else {
    // PDF / DOC / DOCX / TXT attachments
    if (decodedBytes > 2 * 1024 * 1024 + 64 * 1024) {
      return 'ডকুমেন্ট সংযুক্তি সর্বোচ্চ ২ মেগাবাইট (2 MB)-এর মধ্যে হতে হবে।';
    }
  }

  return null;
}

function findMediaViolation(val: any, fieldKey = '', depth = 0): string | null {
  if (depth > 12 || val === null || val === undefined) return null;
  if (typeof val === 'string') {
    return inspectDataUrlField(val, fieldKey);
  }
  if (Array.isArray(val)) {
    for (let i = 0; i < val.length; i++) {
      const err = findMediaViolation(val[i], fieldKey, depth + 1);
      if (err) return err;
    }
    return null;
  }
  if (typeof val === 'object' && !Buffer.isBuffer(val)) {
    for (const key of Object.keys(val)) {
      const err = findMediaViolation(val[key], key, depth + 1);
      if (err) return err;
    }
  }
  return null;
}

/**
 * Global server-side media guard blocking Base64 video/audio/unsafe files and enforcing
 * category-based Base64 size ceilings across all JSON write endpoints.
 */
export function validateMediaPayload(req: Request, res: Response, next: NextFunction) {
  const method = req.method.toUpperCase();
  if (method !== 'POST' && method !== 'PUT' && method !== 'PATCH') {
    return next();
  }
  // Skip binary upload endpoints and backup snapshot restore (which has its own schema validation)
  const pathUrl = req.originalUrl || req.url || '';
  if (
    Buffer.isBuffer(req.body) ||
    pathUrl.startsWith('/api/student-performances/upload-video') ||
    pathUrl.startsWith('/api/system/restore-snapshot') ||
    pathUrl.startsWith('/api/system/snapshots')
  ) {
    return next();
  }

  const violation = findMediaViolation(req.body);
  if (violation) {
    return res.status(400).json({
      success: false,
      error: violation,
    });
  }
  next();
}

/**
 * Verifies binary magic bytes for uploaded Student Performance video buffers (MP4, WebM, MOV).
 */
export function verifyVideoMagicBytes(
  buf: Buffer
): { ext: 'mp4' | 'webm' | 'mov'; mime: string } | null {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  // WebM / EBML: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { ext: 'webm', mime: 'video/webm' };
  }
  // ISO Base Media (MP4 / QuickTime MOV): 'ftyp' at bytes 4..7
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    const brand = buf.subarray(8, 12).toString('ascii');
    if (brand.startsWith('qt')) {
      return { ext: 'mov', mime: 'video/quicktime' };
    }
    return { ext: 'mp4', mime: 'video/mp4' };
  }
  return null;
}

/**
 * Enterprise HTTP Security Headers (anti-sniff, referrer, and iframe/camera-safe permissions policy).
 * Deliberately omits X-Frame-Options to remain compatible with embedded preview iframes.
 */
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), payment=(), camera=(self)');

  const forwardedProto = String(req.headers['x-forwarded-proto'] || req.protocol || '').toLowerCase();
  if (forwardedProto.includes('https') || req.secure) {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  const isProd = process.env.NODE_ENV === 'production';
  const scriptSrc = isProd
    ? "script-src 'self' 'unsafe-inline' https://apis.google.com https://www.gstatic.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://apis.google.com https://www.gstatic.com";

  // Balanced CSP compatible with Vite SPA, Tailwind, Google Fonts, Firebase Auth/Firestore, PWA SW, and embedded previews
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "form-action 'self'",
      scriptSrc,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' data: https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      "media-src 'self' data: blob: https:",
      "connect-src 'self' https: wss:",
      "frame-src 'self' https://*.firebaseapp.com https://accounts.google.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com https://www.facebook.com",
      "worker-src 'self' blob:",
    ].join('; ')
  );

  next();
}
