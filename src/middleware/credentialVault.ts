import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { isSqlConfigured } from '../db/index.ts';
import { readSqlKvJsonStrict, writeSqlKvJson } from '../db/kvSqlBridge.ts';
import { atomicWriteJsonFile } from './authStores.ts';

const CREDENTIAL_VAULT_FILE_PATH = path.resolve(process.cwd(), 'data', 'credential_vault.json');
const VAULT_KEY_FILE_PATH = path.resolve(process.cwd(), 'data', 'vault_master_key.json');
const VAULT_PREFIX = 'gcm$v1$';

export interface EncryptedVaultEntry {
  enc: string;
  updatedAt: number;
  isUserChanged?: boolean;
}

const credentialVaultMap = new Map<string, EncryptedVaultEntry>();
let resolvedVaultKey: Buffer | null = null;
let vaultKeyInitPromise: Promise<Buffer> | null = null;

/**
 * Generates a cryptographically secure random 6-digit numeric PIN (100000 - 999999).
 */
export function generateRandom6DigitPin(): string {
  return String(crypto.randomInt(100000, 1000000));
}

/**
 * Normalizes Bangladeshi mobile numbers for login username matching (never used as password).
 */
export function normalizeLoginMobile(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 13 && digits.startsWith('8801')) return digits.slice(2);
  if (digits.length === 14 && digits.startsWith('08801')) return digits.slice(3);
  if (digits.length === 10 && digits.startsWith('1')) return `0${digits}`;
  return digits;
}

/**
 * Checks whether an identifier string looks like a phone number (so shared mobiles are never used as hash/vault map keys).
 */
export function isPhoneLikeIdentifier(identifier: string): boolean {
  const clean = String(identifier || '').trim();
  if (!clean || clean.includes('@')) return false;
  if (!/^[\d+\-\s()]+$/.test(clean)) return false;
  const digits = clean.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function deriveKeyFromSecret(secret: string): Buffer {
  return crypto.createHash('sha256').update(`cdhnms-cred-vault-v1:${secret}`).digest();
}

function getEnvVaultSecret(): string {
  const dedicated = String(process.env.CREDENTIAL_VAULT_KEY || '').trim();
  if (dedicated.length >= 16) return dedicated;
  const sessionSecret = String(process.env.SESSION_HMAC_SECRET || '').trim();
  if (sessionSecret.length >= 32) return sessionSecret;
  return '';
}

/**
 * Resolves a persistent 32-byte AES-256-GCM key for the server-side admin credential vault.
 * Uses process.env when set; otherwise reads strictly from PostgreSQL app_kv_store so cold starts
 * never cache an ephemeral key when SQL is temporarily unreachable.
 */
export async function ensureVaultKeyReady(): Promise<Buffer> {
  if (resolvedVaultKey) return resolvedVaultKey;
  const envSecret = getEnvVaultSecret();
  if (envSecret) {
    resolvedVaultKey = deriveKeyFromSecret(envSecret);
    return resolvedVaultKey;
  }
  if (!vaultKeyInitPromise) {
    vaultKeyInitPromise = (async () => {
      let sqlReadOk = !isSqlConfigured;
      if (isSqlConfigured) {
        const sqlRes = await readSqlKvJsonStrict<{ keyHex?: string }>('auth:vault_master_key_v1', {
          bypassCooldown: true,
        });
        sqlReadOk = sqlRes.ok;
        if (sqlRes.ok && sqlRes.value?.keyHex && /^[a-f0-9]{64}$/i.test(sqlRes.value.keyHex)) {
          resolvedVaultKey = Buffer.from(sqlRes.value.keyHex, 'hex');
          return resolvedVaultKey;
        }
      }

      try {
        if (fs.existsSync(VAULT_KEY_FILE_PATH)) {
          const parsed = JSON.parse(fs.readFileSync(VAULT_KEY_FILE_PATH, 'utf-8'));
          if (parsed?.keyHex && /^[a-f0-9]{64}$/i.test(parsed.keyHex)) {
            resolvedVaultKey = Buffer.from(parsed.keyHex, 'hex');
            if (sqlReadOk && isSqlConfigured) {
              await writeSqlKvJson('auth:vault_master_key_v1', { keyHex: parsed.keyHex }).catch(() => {});
            }
            return resolvedVaultKey;
          }
        }
      } catch {
        // Ignore file read error
      }

      if (isSqlConfigured && !sqlReadOk) {
        throw new Error('Vault master key cannot be resolved while PostgreSQL is unreachable');
      }

      const generated = crypto.randomBytes(32);
      const keyHex = generated.toString('hex');
      if (isSqlConfigured) {
        const persisted = await writeSqlKvJson('auth:vault_master_key_v1', { keyHex });
        if (!persisted) {
          throw new Error('Failed to persist vault master key to PostgreSQL');
        }
      }
      resolvedVaultKey = generated;
      await atomicWriteJsonFile(VAULT_KEY_FILE_PATH, { keyHex }).catch(() => {});
      return generated;
    })().finally(() => {
      vaultKeyInitPromise = null;
    });
  }
  return vaultKeyInitPromise;
}

function getVaultKeySyncOrNull(): Buffer | null {
  if (resolvedVaultKey) return resolvedVaultKey;
  const envSecret = getEnvVaultSecret();
  if (envSecret) {
    resolvedVaultKey = deriveKeyFromSecret(envSecret);
    return resolvedVaultKey;
  }
  try {
    if (fs.existsSync(VAULT_KEY_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(VAULT_KEY_FILE_PATH, 'utf-8'));
      if (parsed?.keyHex && /^[a-f0-9]{64}$/i.test(parsed.keyHex)) {
        resolvedVaultKey = Buffer.from(parsed.keyHex, 'hex');
        return resolvedVaultKey;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function encryptWithKey(plainText: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VAULT_PREFIX}${iv.toString('hex')}$${tag.toString('hex')}$${encrypted.toString('hex')}`;
}

function decryptWithKey(encoded: string, key: Buffer): string | null {
  if (!encoded || !encoded.startsWith(VAULT_PREFIX)) return null;
  const parts = encoded.split('$');
  if (parts.length !== 5) return null;
  const [, version, ivHex, tagHex, ctHex] = parts;
  if (version !== 'v1' || !ivHex || !tagHex || !ctHex) return null;
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(ctHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function loadPersistedCredentialVaultSync(): void {
  try {
    if (!fs.existsSync(CREDENTIAL_VAULT_FILE_PATH)) return;
    const parsed = JSON.parse(fs.readFileSync(CREDENTIAL_VAULT_FILE_PATH, 'utf-8'));
    if (parsed && typeof parsed === 'object') {
      for (const [k, v] of Object.entries(parsed)) {
        const entry = v as EncryptedVaultEntry | null;
        if (entry && typeof entry.enc === 'string' && entry.enc.startsWith(VAULT_PREFIX)) {
          credentialVaultMap.set(k, entry);
        }
      }
    }
  } catch (err) {
    console.error('Error loading credential_vault.json:', err);
  }
}

export async function hydrateCredentialVaultFromSql(): Promise<boolean> {
  try {
    await ensureVaultKeyReady();
    const res = await readSqlKvJsonStrict<Record<string, EncryptedVaultEntry>>('auth:credential_vault', {
      bypassCooldown: true,
    });
    if (!res.ok) return false;
    const data = res.value;
    if (data && typeof data === 'object') {
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v.enc === 'string' && v.enc.startsWith(VAULT_PREFIX) && !credentialVaultMap.has(k)) {
          credentialVaultMap.set(k, v);
        }
      }
    }
    return true;
  } catch {
    return false;
  }
}

export async function saveCredentialVaultAsync(): Promise<void> {
  const obj: Record<string, EncryptedVaultEntry> = {};
  for (const [k, v] of credentialVaultMap.entries()) {
    obj[k] = v;
  }
  await Promise.all([
    atomicWriteJsonFile(CREDENTIAL_VAULT_FILE_PATH, obj),
    writeSqlKvJson('auth:credential_vault', obj),
  ]);
}

function buildVaultKey(institutionId: string, identifier: string): string {
  return `${String(institutionId || 'inst-001').trim()}::${String(identifier || '').trim().toLowerCase()}`;
}

/**
 * Stores a user's plaintext PIN/password encrypted with AES-256-GCM under unique non-phone identifiers
 * scoped strictly by institution_id.
 */
export async function setVaultCredentialAsync(params: {
  institutionId: string;
  identifiers: Array<string | undefined | null>;
  plainPassword: string;
  isUserChanged?: boolean;
  skipPersist?: boolean;
}): Promise<boolean> {
  const cleanPass = String(params.plainPassword || '').trim();
  if (!cleanPass || !params.institutionId) return false;
  const key = await ensureVaultKeyReady();
  const enc = encryptWithKey(cleanPass, key);
  const entry: EncryptedVaultEntry = {
    enc,
    updatedAt: Date.now(),
    ...(params.isUserChanged ? { isUserChanged: true } : {}),
  };

  let wroteAny = false;
  for (const rawId of params.identifiers) {
    const cleanId = String(rawId || '').trim();
    if (!cleanId || isPhoneLikeIdentifier(cleanId)) continue;
    credentialVaultMap.set(buildVaultKey(params.institutionId, cleanId), entry);
    wroteAny = true;
  }

  if (wroteAny && !params.skipPersist) {
    await saveCredentialVaultAsync();
  }
  return wroteAny;
}

export function setVaultCredentialSyncIfKeyReady(params: {
  institutionId: string;
  identifiers: Array<string | undefined | null>;
  plainPassword: string;
  isUserChanged?: boolean;
}): void {
  const key = getVaultKeySyncOrNull();
  if (!key) {
    void setVaultCredentialAsync(params);
    return;
  }
  const cleanPass = String(params.plainPassword || '').trim();
  if (!cleanPass || !params.institutionId) return;
  const enc = encryptWithKey(cleanPass, key);
  const entry: EncryptedVaultEntry = {
    enc,
    updatedAt: Date.now(),
    ...(params.isUserChanged ? { isUserChanged: true } : {}),
  };
  let wroteAny = false;
  for (const rawId of params.identifiers) {
    const cleanId = String(rawId || '').trim();
    if (!cleanId || isPhoneLikeIdentifier(cleanId)) continue;
    credentialVaultMap.set(buildVaultKey(params.institutionId, cleanId), entry);
    wroteAny = true;
  }
  if (wroteAny) {
    void saveCredentialVaultAsync();
  }
}

export async function getVaultCredentialAsync(
  institutionId: string,
  identifiers: Array<string | undefined | null>
): Promise<{ password: string; updatedAt: number; isUserChanged: boolean } | null> {
  const key = await ensureVaultKeyReady();
  for (const rawId of identifiers) {
    const cleanId = String(rawId || '').trim();
    if (!cleanId || isPhoneLikeIdentifier(cleanId)) continue;
    const entry = credentialVaultMap.get(buildVaultKey(institutionId, cleanId));
    if (!entry) continue;
    const plain = decryptWithKey(entry.enc, key);
    if (plain) {
      return {
        password: plain,
        updatedAt: entry.updatedAt,
        isUserChanged: Boolean(entry.isUserChanged),
      };
    }
  }
  return null;
}

export function hasVaultCredential(
  institutionId: string,
  identifiers: Array<string | undefined | null>
): boolean {
  for (const rawId of identifiers) {
    const cleanId = String(rawId || '').trim();
    if (!cleanId || isPhoneLikeIdentifier(cleanId)) continue;
    if (credentialVaultMap.has(buildVaultKey(institutionId, cleanId))) {
      return true;
    }
  }
  return false;
}

export function deleteVaultCredentials(
  institutionId: string,
  identifiers: Array<string | undefined | null>
): void {
  let changed = false;
  for (const rawId of identifiers) {
    const cleanId = String(rawId || '').trim();
    if (!cleanId) continue;
    if (credentialVaultMap.delete(buildVaultKey(institutionId, cleanId))) {
      changed = true;
    }
  }
  if (changed) {
    void saveCredentialVaultAsync();
  }
}

// Load any existing local vault file on module import
loadPersistedCredentialVaultSync();
