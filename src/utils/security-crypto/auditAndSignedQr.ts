import {
  DEFAULT_INSTITUTION_HMAC_SALT,
  constantTimeEqual,
  hmacSha256Sync,
  sha256Sync,
} from './coreHashing.ts';

/**
 * Generates a Chained Hash for an Audit Log entry.
 * Hash Chaining ensures no previous record can be altered without breaking all subsequent hashes.
 */
export function calculateAuditLogHashChain(
  log: {
    id: string;
    timestamp: string;
    user_name: string;
    user_role: string;
    action_type: string;
    module: string;
    target_id: string;
    details: string;
    ip_address: string;
    institution_id?: string;
  },
  prevHash: string = 'GENESIS_BLOCK_CDHNMS_2026'
): string {
  const content = [
    prevHash,
    log.id,
    log.timestamp,
    log.user_name,
    log.user_role,
    log.action_type,
    log.module,
    log.target_id,
    log.details,
    log.ip_address,
    log.institution_id || 'inst-001',
  ].join('||');

  return sha256Sync(content);
}

/**
 * Validates the full chain integrity of audit logs.
 */
export function verifyAuditLogChain(logs: any[]): {
  isValid: boolean;
  brokenIndex: number;
  totalChecked: number;
  message: string;
} {
  if (!logs || logs.length === 0) {
    return {
      isValid: true,
      brokenIndex: -1,
      totalChecked: 0,
      message: 'কোনো অডিট লগ রেকর্ড নেই।',
    };
  }

  // Logs are usually ordered from newest (index 0) to oldest (last index)
  // Let's verify chronological chain from oldest to newest
  const chronological = [...logs].reverse();
  let expectedPrevHash =
    chronological[0]?.prev_hash && String(chronological[0].prev_hash).startsWith('GENESIS_BLOCK_')
      ? String(chronological[0].prev_hash)
      : 'GENESIS_BLOCK_CDHNMS_2026';

  for (let i = 0; i < chronological.length; i++) {
    const log = chronological[i];
    // If the entry has a stored prev_hash, verify it
    if (log.prev_hash && log.prev_hash !== expectedPrevHash) {
      return {
        isValid: false,
        brokenIndex: logs.length - 1 - i,
        totalChecked: i,
        message: `লগ এন্ট্রি #${log.id} এর আগের হ্যাশ রেফারেন্স পরিবর্তিত বা অমিল! (Tamper detected)`,
      };
    }

    const calculatedHash = calculateAuditLogHashChain(log, log.prev_hash || expectedPrevHash);
    if (log.hash_chain && log.hash_chain !== calculatedHash) {
      return {
        isValid: false,
        brokenIndex: logs.length - 1 - i,
        totalChecked: i,
        message: `লগ এন্ট্রি #${log.id} এর ক্রিপ্টোগ্রাফিক চেকসাম পরিবর্তিত হয়েছে! মূল ডেটা বা নম্বর বিকৃত করা হয়েছে।`,
      };
    }

    expectedPrevHash = log.hash_chain || calculatedHash;
  }

  return {
    isValid: true,
    brokenIndex: -1,
    totalChecked: chronological.length,
    message: `সকল ${chronological.length} টি অডিট লগ ক্রিপ্টোগ্রাফিকালি সুরক্ষিত ও অপরিবর্তিত। কোনো ট্যাম্পারিং নেই।`,
  };
}

/**
 * Cryptographic Tamper-Proof QR Code Generator (HMAC Signed)
 * Output token format: CDH-SIG:v1:<base64-data>:<hmac-sha256-hex>
 */
export interface SignedQRPayloadData {
  type: 'STUDENT_ID' | 'TEACHER_ID' | 'STAFF_ID' | 'ADMIT_CARD' | 'RECEIPT' | 'DOCUMENT';
  id: string;
  serial_no: string;
  institution_id: string;
  session?: string;
  roll?: string;
  class_name?: string;
  name?: string;
  exam_title?: string;
  issued_at?: string;
}

export function generateSignedQRPayload(
  data: SignedQRPayloadData,
  secretKey: string = DEFAULT_INSTITUTION_HMAC_SALT
): { token: string; hmac: string; base64Payload: string } {
  const now = new Date();
  const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;

  const payloadToEncode = {
    t: data.type,
    id: data.id,
    s: data.serial_no,
    inst: data.institution_id,
    sess: data.session || now.getFullYear().toString(),
    r: data.roll || '',
    c: data.class_name || '',
    n: data.name || '',
    ex: data.exam_title || '',
    iss: data.issued_at || localToday,
  };

  const jsonStr = JSON.stringify(payloadToEncode);
  // Base64 encode safe for UTF-8
  const base64Payload = typeof window !== 'undefined'
    ? btoa(unescape(encodeURIComponent(jsonStr)))
    : Buffer.from(jsonStr).toString('base64');

  const hmac = hmacSha256Sync(secretKey, `${data.institution_id}:${base64Payload}`);
  const sig = hmac.substring(0, 32);
  const token = `CDH-SIG:v1:${base64Payload}:${sig}`;

  return { token, hmac: sig, base64Payload };
}

/**
 * Cryptographic Tamper-Proof QR Code Verifier
 */
export function verifySignedQRPayload(
  tokenString: string,
  secretKey: string = DEFAULT_INSTITUTION_HMAC_SALT
): {
  isValid: boolean;
  isTampered: boolean;
  isLegacyFormat: boolean;
  errorReason?: string;
  payload?: any;
} {
  if (!tokenString || typeof tokenString !== 'string') {
    return { isValid: false, isTampered: false, isLegacyFormat: false, errorReason: 'কিউআর কোড ফাঁকা বা অবৈধ।' };
  }

  const trimmed = tokenString.trim();

  // If this is a modern signed token
  if (trimmed.startsWith('CDH-SIG:v1:')) {
    const parts = trimmed.split(':');
    if (parts.length !== 4) {
      return { isValid: false, isTampered: true, isLegacyFormat: false, errorReason: 'কিউআর টোকেন ফরম্যাট অবৈধ বা বিকৃত।' };
    }

    const base64Payload = parts[2];
    const givenHmac = parts[3];

    let decodedJson: any = null;
    try {
      const decodedStr = typeof window !== 'undefined'
        ? decodeURIComponent(escape(atob(base64Payload)))
        : Buffer.from(base64Payload, 'base64').toString('utf8');
      decodedJson = JSON.parse(decodedStr);
    } catch (e) {
      return { isValid: false, isTampered: true, isLegacyFormat: false, errorReason: 'এনকোডেড পেলোড ডিকোড করা সম্ভব হয়নি (Malformed payload)।' };
    }

    const instId = decodedJson.inst || 'inst-001';
    const expectedFullHmac = hmacSha256Sync(secretKey, `${instId}:${base64Payload}`);
    const isHmacValid =
      givenHmac.length >= 16 &&
      (constantTimeEqual(givenHmac, expectedFullHmac.substring(0, 32)) ||
        constantTimeEqual(givenHmac, expectedFullHmac.substring(0, 16)) ||
        constantTimeEqual(givenHmac, expectedFullHmac));

    if (!isHmacValid) {
      return {
        isValid: false,
        isTampered: true,
        isLegacyFormat: false,
        errorReason: '❌ ক্রিপ্টোগ্রাফিক সিগনেচার অমিল! কিউআর কোডটি জাল, ফটোশপ করা অথবা এতে অননুমোদিত পরিবর্তন করা হয়েছে।',
        payload: decodedJson,
      };
    }

    return {
      isValid: true,
      isTampered: false,
      isLegacyFormat: false,
      payload: decodedJson,
    };
  }

  // Legacy QR Tokens (e.g. QR-VERIFY-CDH-STD-001)
  return {
    isValid: false,
    isTampered: false,
    isLegacyFormat: true,
    errorReason: 'এটি একটি সাধারণ/লিগ্যাসি কিউআর কোড (এইচএমএসি ডিজিটাল সিগনেচার যুক্ত নেই)।',
  };
}
