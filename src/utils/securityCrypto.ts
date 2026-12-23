/**
 * Cryptographic Security, Digital Signatures, and Device Fingerprinting
 * Chongaon Darul Hikmah Multi-Tenant Security Engine
 */

export {
  sha256Sync,
  hmacSha256Sync,
  constantTimeEqual,
  generateSecureRandomString,
  DEFAULT_INSTITUTION_HMAC_SALT,
  generateHMACSecretSalt,
} from './security-crypto/coreHashing.ts';

export {
  hashPassword,
  verifyPasswordHash,
  validatePasswordStrength,
  generateRandom6DigitPin,
  computeSessionAuthProof,
  type DeviceFingerprint,
  getDeviceFingerprint,
  getSimulatedClientIP,
} from './security-crypto/authAndDevice.ts';

export {
  calculateAuditLogHashChain,
  verifyAuditLogChain,
  type SignedQRPayloadData,
  generateSignedQRPayload,
  verifySignedQRPayload,
} from './security-crypto/auditAndSignedQr.ts';

export {
  createDatabaseSnapshotPackage,
  verifySnapshotPackage,
} from './security-crypto/snapshotCrypto.ts';
