import crypto from 'crypto';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const ENC_ENV_PREFIX = 'enc:env:v1:';
const ENC_AUTO_PREFIX = 'enc:auto:v1:';
const LEGACY_PREFIX = 'enc:v1:';

function getConfiguredEnvKey(): Buffer | null {
  const configured = String(
    process.env.MESSAGING_SECRET_ENCRYPTION_KEY || process.env.SESSION_HMAC_SECRET || ''
  ).trim();
  if (configured.length >= 16) {
    return crypto.createHash('sha256').update(`cdhnms-msg-v1:${configured}`).digest();
  }
  return null;
}

function getFallbackProjectKey(): Buffer {
  // Deterministic non-secret runtime binding so preview restarts don't wipe saved credentials
  // when MESSAGING_SECRET_ENCRYPTION_KEY is not yet configured in environment secrets.
  const projectSeed = [
    String((firebaseConfig as any)?.projectId || 'cdhnms'),
    String((firebaseConfig as any)?.firestoreDatabaseId || 'default'),
    String(process.env.PLATFORM_BASE_DOMAIN || 'cdhnm.top'),
  ].join(':');
  return crypto.createHash('sha256').update(`cdhnms-fallback-v1:${projectSeed}`).digest();
}

export function isStrongEncryptionKeyConfigured(): boolean {
  return getConfiguredEnvKey() !== null;
}

function aesGcmEncrypt(plain: string, key: Buffer): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function aesGcmDecrypt(payload: string, key: Buffer): string | null {
  const parts = payload.split(':');
  if (parts.length !== 3) return null;
  try {
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return null;
  }
}

export function encryptSecretAtRest(plain: unknown): string {
  const clean = typeof plain === 'string' ? plain.trim() : '';
  if (!clean) return '';
  // Avoid double-encrypting already encrypted values
  if (
    clean.startsWith(ENC_ENV_PREFIX) ||
    clean.startsWith(ENC_AUTO_PREFIX) ||
    clean.startsWith(LEGACY_PREFIX)
  ) {
    return clean;
  }
  const envKey = getConfiguredEnvKey();
  if (envKey) {
    return `${ENC_ENV_PREFIX}${aesGcmEncrypt(clean, envKey)}`;
  }
  return `${ENC_AUTO_PREFIX}${aesGcmEncrypt(clean, getFallbackProjectKey())}`;
}

export function decryptSecretAtRest(stored: unknown): string {
  const raw = typeof stored === 'string' ? stored.trim() : '';
  if (!raw) return '';

  const envKey = getConfiguredEnvKey();
  const fallbackKey = getFallbackProjectKey();

  if (raw.startsWith(ENC_ENV_PREFIX)) {
    const body = raw.slice(ENC_ENV_PREFIX.length);
    if (envKey) {
      const dec = aesGcmDecrypt(body, envKey);
      if (dec !== null) return dec;
    }
    return '';
  }

  if (raw.startsWith(ENC_AUTO_PREFIX)) {
    const body = raw.slice(ENC_AUTO_PREFIX.length);
    const dec = aesGcmDecrypt(body, fallbackKey);
    if (dec !== null) return dec;
    if (envKey) {
      const decEnv = aesGcmDecrypt(body, envKey);
      if (decEnv !== null) return decEnv;
    }
    return '';
  }

  if (raw.startsWith(LEGACY_PREFIX)) {
    const body = raw.slice(LEGACY_PREFIX.length);
    if (envKey) {
      const dec = aesGcmDecrypt(body, envKey);
      if (dec !== null) return dec;
    }
    const decFb = aesGcmDecrypt(body, fallbackKey);
    if (decFb !== null) return decFb;
    return '';
  }

  // Plaintext legacy value (will be transparently encrypted on next save)
  return raw;
}
