import {
  DEFAULT_INSTITUTION_HMAC_SALT,
  constantTimeEqual,
  hmacSha256Sync,
  sha256Sync,
} from './coreHashing.ts';

/**
 * Database Snapshot Generator & Encrypted Backup Package
 */
export function createDatabaseSnapshotPackage(
  institutionData: {
    institution: any;
    students: any[];
    teachers: any[];
    staff: any[];
    classes: any[];
    transactions: any[];
    invoices: any[];
    auditLogs: any[];
    recycleBin: any[];
    websiteConfig?: any;
    exams?: any[];
    examMarks?: any[];
    admissions?: any[];
    notices?: any[];
    departments?: any[];
    subjects?: any[];
    routines?: any[];
    seatingPlans?: any[];
    feeStructures?: any[];
    payrollRecords?: any[];
    guardians?: any[];
    attendanceRecords?: any[];
    dailyDiaries?: any[];
    studentPerformances?: any[];
    issuedDocuments?: any[];
  },
  userName: string,
  secretKey: string = DEFAULT_INSTITUTION_HMAC_SALT
) {
  const timestamp = new Date().toISOString();
  const instId = institutionData.institution?.id || 'inst-001';
  const instName = institutionData.institution?.name_bn || institutionData.institution?.name_en || 'শিক্ষা প্রতিষ্ঠান';

  const counts = {
    students: institutionData.students.length,
    teachers: institutionData.teachers.length,
    staff: institutionData.staff.length,
    classes: institutionData.classes.length,
    transactions: institutionData.transactions.length,
    invoices: institutionData.invoices.length,
    audit_logs: institutionData.auditLogs.length,
    recycle_bin: institutionData.recycleBin.length,
  };

  const payloadString = JSON.stringify(institutionData);
  const checksum = sha256Sync(`${instId}||${timestamp}||${payloadString}`);
  const signature = hmacSha256Sync(secretKey, checksum);

  const snapshotPackage = {
    header: 'CDHNMS_DISASTER_RECOVERY_SNAPSHOT',
    version: '2.4.0',
    institution_id: instId,
    institution_name: instName,
    created_at: timestamp,
    created_by: userName,
    record_counts: counts,
    checksum,
    signature,
    payload: institutionData,
  };

  return snapshotPackage;
}

/**
 * Database Snapshot Package Verifier
 */
export function verifySnapshotPackage(
  snapshotObj: any,
  secretKey: string = DEFAULT_INSTITUTION_HMAC_SALT
): {
  isValid: boolean;
  message: string;
  counts?: any;
  institution_name?: string;
  created_at?: string;
} {
  if (!snapshotObj || snapshotObj.header !== 'CDHNMS_DISASTER_RECOVERY_SNAPSHOT') {
    return {
      isValid: false,
      message: 'অবৈধ ব্যাকআপ ফাইল। ফাইল ফরম্যাট সমর্থিত নয় বা ফাইলের গঠন ক্ষতিগ্রস্ত।',
    };
  }

  const { institution_id, created_at, checksum, signature, payload, record_counts } = snapshotObj;

  const payloadString = JSON.stringify(payload);
  const calculatedChecksum = sha256Sync(`${institution_id}||${created_at}||${payloadString}`);

  if (!constantTimeEqual(calculatedChecksum, String(checksum || ''))) {
    return {
      isValid: false,
      message: 'ব্যাকআপ ফাইলের চেকসাম অমিল! ফাইলটি এডিট করা হয়েছে বা ডেটা নষ্ট হয়ে গেছে।',
    };
  }

  const candidateKeys = Array.from(
    new Set(
      [
        secretKey,
        DEFAULT_INSTITUTION_HMAC_SALT,
        payload?.securitySettings?.hmac_secret_salt,
      ].filter((k): k is string => typeof k === 'string' && k.trim().length >= 8)
    )
  );
  const sigStr = String(signature || '');
  const signatureValid = candidateKeys.some((key) =>
    constantTimeEqual(hmacSha256Sync(key, checksum), sigStr)
  );
  if (!signatureValid) {
    return {
      isValid: false,
      message: 'ব্যাকআপ প্যাকেজের ক্রিপ্টোগ্রাফিক স্বাক্ষর অসত্য। অন্য প্রতিষ্ঠানের বা অনুমোদনহীন কি দ্বারা তৈরি।',
    };
  }

  return {
    isValid: true,
    message: 'ব্যাকআপ ফাইলের ইনটেগ্রিটি ও সিগনেচার সফলভাবে যাচাইকৃত। পুনরুদ্ধার সম্পূর্ণ নিরাপদ।',
    counts: record_counts,
    institution_name: snapshotObj.institution_name,
    created_at: snapshotObj.created_at,
  };
}
