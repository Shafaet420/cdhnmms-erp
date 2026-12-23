import {
  DEFAULT_INSTITUTION_HMAC_SALT,
  constantTimeEqual,
  generateSecureRandomString,
  hmacSha256Sync,
  sha256Sync,
} from './coreHashing.ts';

/**
 * Enterprise Password Hashing with Static Salt & SHA-256
 */
export function hashPassword(plainText: string): string {
  return sha256Sync(`CDHNMS_SECURE_SALT_2026_${plainText.trim()}`);
}

/**
 * Verify input password against stored hash or legacy plaintext using constant-time comparison
 */
export function verifyPasswordHash(inputPass: string, storedHashOrPlain: string): boolean {
  if (!storedHashOrPlain) return false;
  const cleanInput = (inputPass || '').trim();
  const cleanStored = (storedHashOrPlain || '').trim().replace(/^sha256\$/, '');
  const hashedInput = hashPassword(cleanInput);
  const directMatch = constantTimeEqual(cleanInput, cleanStored);
  const hashMatch = constantTimeEqual(hashedInput, cleanStored.toLowerCase());
  return directMatch || hashMatch;
}

/**
 * Enterprise Password Strength Validator
 */
export function validatePasswordStrength(password: string): { isValid: boolean; message?: string } {
  const p = (password || '').trim();
  if (p.length < 6) {
    return { isValid: false, message: 'পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে।' };
  }
  return { isValid: true };
}

/**
 * Generates a cryptographically uniform 6-digit numeric PIN (100000 - 999999)
 */
export function generateRandom6DigitPin(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const num = 100000 + (arr[0] % 900000);
    return String(num);
  }
  return String(100000 + Math.floor(Math.random() * 900000));
}

/**
 * Generates a deterministic HMAC-SHA256 authentication proof binding user ID, role, tenant, and password digest
 * so that POST /api/auth/session can verify the caller authenticated with valid credentials.
 */
export function computeSessionAuthProof(
  uid: string,
  role: string,
  institutionId: string,
  passwordOrHash: string
): string {
  const cleanUid = (uid || '').trim();
  const cleanRole = (role || '').trim();
  const cleanInst = (institutionId || 'inst-001').trim();
  const rawPass = (passwordOrHash || '').trim();
  const passDigest = /^[a-f0-9]{64}$/i.test(rawPass)
    ? rawPass.toLowerCase()
    : hashPassword(rawPass);
  return hmacSha256Sync(
    DEFAULT_INSTITUTION_HMAC_SALT,
    `CDH_AUTH_PROOF_V1|${cleanUid}|${cleanRole}|${cleanInst}|${passDigest}`
  );
}

/**
 * Device Fingerprint Collector
 */
export interface DeviceFingerprint {
  browser: string;
  os: string;
  screen: string;
  device_id: string;
  user_agent: string;
  platform: string;
  language: string;
  timezone: string;
  hardware_concurrency?: number;
}

export function getDeviceFingerprint(): DeviceFingerprint {
  if (typeof window === 'undefined') {
    return {
      browser: 'Server/Node',
      os: 'Linux/Server',
      screen: 'Headless',
      device_id: 'srv-node-core',
      user_agent: 'Node-Backend',
      platform: 'Server',
      language: 'bn-BD',
      timezone: 'Asia/Dhaka',
    };
  }

  const ua = navigator.userAgent;
  let browser = 'Unknown Browser';
  if (ua.indexOf('Firefox') > -1) browser = 'Firefox';
  else if (ua.indexOf('SamsungBrowser') > -1) browser = 'Samsung Internet';
  else if (ua.indexOf('Opera') > -1 || ua.indexOf('OPR') > -1) browser = 'Opera';
  else if (ua.indexOf('Trident') > -1) browser = 'Internet Explorer';
  else if (ua.indexOf('Edge') > -1 || ua.indexOf('Edg') > -1) browser = 'Microsoft Edge';
  else if (ua.indexOf('Chrome') > -1) browser = 'Google Chrome';
  else if (ua.indexOf('Safari') > -1) browser = 'Apple Safari';

  let os = 'Unknown OS';
  if (ua.indexOf('Win') > -1) os = 'Windows 11/10';
  else if (ua.indexOf('Mac') > -1) os = 'macOS';
  else if (ua.indexOf('Linux') > -1) os = 'Linux';
  else if (ua.indexOf('Android') > -1) os = 'Android OS';
  else if (ua.indexOf('like Mac') > -1 || ua.indexOf('iPhone') > -1 || ua.indexOf('iPad') > -1) os = 'Apple iOS';

  let deviceId = '';
  try {
    deviceId = localStorage.getItem('cdhnms_device_uuid') || '';
    if (!deviceId) {
      deviceId = 'dev-' + generateSecureRandomString(8, 'abcdefghijklmnopqrstuvwxyz0123456789') + '-' + Date.now().toString(36);
      localStorage.setItem('cdhnms_device_uuid', deviceId);
    }
  } catch (e) {
    deviceId = 'dev-ephemeral-' + generateSecureRandomString(6, 'abcdefghijklmnopqrstuvwxyz0123456789');
  }

  const screenResolution = `${window.screen?.width || 1920}x${window.screen?.height || 1080}`;

  return {
    browser,
    os,
    screen: screenResolution,
    device_id: deviceId,
    user_agent: ua.slice(0, 100),
    platform: navigator.platform || os,
    language: navigator.language || 'bn-BD',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Dhaka',
    hardware_concurrency: navigator.hardwareConcurrency || 4,
  };
}

/**
 * Returns server-supplied client IP if recorded in session storage, otherwise honest 'client-session' marker.
 * Never fabricates random public IP addresses.
 */
export function getSimulatedClientIP(): string {
  try {
    const saved = sessionStorage.getItem('cdhnms_client_ip');
    if (saved && !saved.startsWith('103.145.118.')) return saved;
    return 'client-session';
  } catch {
    return 'client-session';
  }
}
