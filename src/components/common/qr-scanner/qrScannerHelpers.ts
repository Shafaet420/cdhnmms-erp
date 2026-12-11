import {
  AcademicClass,
  FeeInvoice,
  Institution,
  IssuedDocument,
  Student,
  Teacher,
} from '../../../types';
import {
  verifySignedQRPayload,
  generateSignedQRPayload,
} from '../../../utils/securityCrypto';
import { parseBanglaQRPayload } from '../../../utils/banglaQR';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

function safePhotoUrl(url?: string): string | undefined {
  return url && isSafeClientUrl(url, false) ? url : undefined;
}

export interface QRVerificationResult {
  type: string;
  isValid: boolean;
  status: string;
  title: string;
  serialNo: string;
  recipient: string;
  recipientId: string;
  photoUrl?: string;
  issueDate: string;
  institution: string;
  details?: Record<string, any> | null;
  hasDigitalSignature: boolean;
  isCryptoVerified?: boolean;
  tamperReason?: string;
}

export interface VerifyQRTokenContext {
  currentHmacSalt: string;
  institution: Institution;
  students: Student[];
  teachers: Teacher[];
  staffList: any[];
  classes: AcademicClass[];
  issuedDocuments: IssuedDocument[];
  invoices: FeeInvoice[];
}

export interface VerifyQRTokenOutput {
  result: QRVerificationResult | null;
  tamperError: string | null;
}

export function verifyQRToken(
  token: string,
  ctx: VerifyQRTokenContext
): VerifyQRTokenOutput {
  const trimmed = token.trim();
  const {
    currentHmacSalt,
    institution,
    students: rawStudents,
    teachers: rawTeachers,
    staffList: rawStaffList,
    classes,
    issuedDocuments: rawIssuedDocuments,
    invoices: rawInvoices,
  } = ctx;

  // Enforce tenant scoping defensively even if a caller passes broader arrays
  const tenantId = institution?.id || 'inst-001';
  const belongsToTenant = (item: any) => !item?.institution_id || item.institution_id === tenantId;
  const students = (rawStudents || []).filter(belongsToTenant);
  const teachers = (rawTeachers || []).filter(belongsToTenant);
  const staffList = (rawStaffList || []).filter(belongsToTenant);
  const issuedDocuments = (rawIssuedDocuments || []).filter(belongsToTenant);
  const invoices = (rawInvoices || []).filter(belongsToTenant);

  // 1. Check Cryptographic Signed QR Payload (HMAC-SHA256)
  if (trimmed.startsWith('CDH-SIG:v1:')) {
    const cryptoResult = verifySignedQRPayload(trimmed, currentHmacSalt);
    if (cryptoResult.isTampered) {
      const tamperReason =
        cryptoResult.errorReason ||
        'ডিজিটাল সিগনেচার অমিল! এই কিউআর কোডটি জাল বা এর ডাটা অননুমোদিতভাবে পরিবর্তন করা হয়েছে।';
      return {
        tamperError: tamperReason,
        result: {
          type: 'জাল বা বিকৃত কার্ড (Tampered / Counterfeit QR)',
          isValid: false,
          status: 'TAMPER_DETECTED',
          title: '🚨 জালিয়াতি শনাক্ত: ক্রিপ্টোগ্রাফিক সিগনেচার ব্যর্থ',
          serialNo: cryptoResult.payload?.s || 'UNKNOWN',
          recipient: cryptoResult.payload?.n || 'অজ্ঞাত / সংশোধিত',
          recipientId: cryptoResult.payload?.id || 'UNKNOWN',
          issueDate: cryptoResult.payload?.iss || 'N/A',
          institution: institution.name_bn,
          details: cryptoResult.payload,
          hasDigitalSignature: false,
          isCryptoVerified: false,
          tamperReason: cryptoResult.errorReason,
        },
      };
    }

    if (cryptoResult.isValid && cryptoResult.payload) {
      const payload = cryptoResult.payload;
      const isInstMatch = !payload.inst || payload.inst === institution.id;
      const matchedStudent = students.find((s) => s.student_id === payload.id || s.id === payload.id);
      const matchedDoc = issuedDocuments.find(
        (d) =>
          (payload.s && (d.serial_no === payload.s || d.qr_token === trimmed)) ||
          (payload.id && d.serial_no === payload.id)
      );
      const isDocRevokedOrPending = matchedDoc ? matchedDoc.status !== 'Valid' : false;
      const isStudentInactive = matchedStudent ? matchedStudent.status !== 'active' : false;
      const overallValid = isInstMatch && !isDocRevokedOrPending && !isStudentInactive;

      const resolvedClassName =
        payload.c ||
        (matchedStudent
          ? classes.find((c) => c.id === matchedStudent.class_id)?.name_bn || matchedStudent.class_id
          : undefined) ||
        'প্রযোজ্য শ্রেণি';
      const resolvedRoll = payload.r || matchedStudent?.roll_no || '—';

      const resolvedStatus = !isInstMatch
        ? 'ভুল প্রতিষ্ঠান (Wrong Institution)'
        : isDocRevokedOrPending
        ? `অকার্যকর সনদ (${matchedDoc?.status})`
        : isStudentInactive
        ? `নিষ্ক্রিয় শিক্ষার্থী (${matchedStudent?.status})`
        : 'বৈধ ও সুরক্ষিত (HMAC Verified)';

      return {
        tamperError: null,
        result: {
          type:
            payload.t === 'STUDENT_ID'
              ? 'শিক্ষার্থী ডিজিটাল পরিচয়পত্র'
              : payload.t === 'ADMIT_CARD'
              ? 'পরীক্ষার প্রবেশপত্র'
              : 'ডিজিটাল সরকারি সনদ',
          isValid: overallValid,
          status: resolvedStatus,
          title:
            payload.t === 'STUDENT_ID'
              ? 'ডিজিটাল স্টুডেন্ট আইডি কার্ড'
              : payload.t === 'ADMIT_CARD'
              ? 'এডমিট কার্ড (প্রবেশপত্র)'
              : matchedDoc?.document_type || 'সার্টিফিকেট',
          serialNo: payload.s || payload.id,
          recipient: payload.n || matchedStudent?.name_bn || matchedDoc?.recipient_name || 'শিক্ষার্থী',
          recipientId: payload.id,
          photoUrl: safePhotoUrl(matchedStudent?.photo_url),
          issueDate: payload.iss || matchedDoc?.issue_date || institution.current_session || String(new Date().getFullYear()),
          institution: institution.name_bn,
          details: {
            শ্রেণি: resolvedClassName,
            রোল: resolvedRoll,
            সেশন: payload.sess || institution.current_session || String(new Date().getFullYear()),
            পরীক্ষা: payload.ex || undefined,
            ডকুমেন্ট_স্ট্যাটাস: matchedDoc ? matchedDoc.status : matchedStudent ? matchedStudent.status : 'Valid',
            সিকিউরিটি: 'HMAC-SHA256 ডিজিটাল সিগনেচার দ্বারা সুরক্ষিত',
          },
          hasDigitalSignature: true,
          isCryptoVerified: true,
        },
      };
    }
  }

  // 2. Check Bangla QR EMVCo Payload
  if (trimmed.startsWith('000101') || trimmed.startsWith('000201') || trimmed.includes('com.bb.banglaqr')) {
    const parsedBQR = parseBanglaQRPayload(trimmed);
    if (parsedBQR.isValid) {
      const matchInv = invoices.find(
        (i) =>
          i.invoice_no === parsedBQR.referenceNo ||
          i.qr_token === parsedBQR.referenceNo ||
          (parsedBQR.referenceNo && (i.student_id === parsedBQR.referenceNo || i.id === parsedBQR.referenceNo))
      );

      return {
        tamperError: null,
        result: {
          type: 'বাংলা কিউআর ইন্টারঅপারেবল পেমেন্ট টোকেন (Bangla QR)',
          isValid: parsedBQR.crcValid !== false,
          status:
            parsedBQR.crcValid !== false
              ? matchInv
                ? matchInv.status === 'Paid'
                  ? 'পরিশোধিত (Paid)'
                  : 'বকেয়া / অপেক্ষমাণ (Due)'
                : 'সক্রিয় মার্চেন্ট কিউআর'
              : 'সিআরসি অমিল (Invalid CRC)',
          title: `বাংলা কিউআর (${parsedBQR.isDynamic ? 'ডাইনামিক ফি ইনভয়েস' : 'স্ট্যাটিক টেবিল স্ট্যান্ডি'})`,
          serialNo: parsedBQR.referenceNo || parsedBQR.merchantId || 'BQR-N/A',
          recipient: matchInv?.student_name || parsedBQR.merchantName || institution.name_bn,
          recipientId: matchInv?.student_id || parsedBQR.merchantId,
          issueDate: matchInv?.payment_date || new Date().toISOString().split('T')[0],
          institution: institution.name_bn,
          details: {
            মার্চেন্ট_নাম: parsedBQR.merchantName || institution.name_en,
            মার্চেন্ট_আইডি: parsedBQR.merchantId,
            নির্ধারিত_টাকা: parsedBQR.amount ? `৳${parsedBQR.amount}` : 'উন্মুক্ত (গ্রাহক টাইপ করবেন)',
            রেফারেন্স_বা_রশিদ: parsedBQR.referenceNo || 'স্ট্যান্ডি সাধারণ পেমেন্ট',
            টার্মিনাল_আইডি: parsedBQR.terminalId || 'TID-01',
            বাংলাদেশ_ব্যাংক_সিআরসি: parsedBQR.crcValid ? 'সঠিক ও অপরিবর্তিত (CRC16 Valid)' : 'অবৈধ / বিকৃত',
            অধিভুক্ত_নেটওয়ার্ক: 'বিকাশ, নগদ, রকেট, সেলফিন ও সকল এমএফএস/ব্যাংক',
          },
          hasDigitalSignature: true,
          isCryptoVerified: parsedBQR.crcValid === true,
        },
      };
    }
  }

  // 3. Check in Issued Documents
  const doc = issuedDocuments.find(
    (d) =>
      (d.qr_token || '').toLowerCase() === trimmed.toLowerCase() ||
      (d.serial_no || '').toLowerCase() === trimmed.toLowerCase()
  );
  if (doc) {
    const docStudent = students.find((s) => s.student_id === doc.recipient_id || s.id === doc.recipient_id);
    return {
      tamperError: null,
      result: {
        type: 'Official Document',
        isValid: doc.status === 'Valid',
        status: doc.status,
        title: doc.document_type,
        serialNo: doc.serial_no,
        recipient: doc.recipient_name,
        recipientId: doc.recipient_id,
        photoUrl: safePhotoUrl(docStudent?.photo_url),
        issueDate: doc.issue_date,
        institution: institution.name_bn,
        details: doc.meta_payload,
        hasDigitalSignature: doc.digital_signature_present,
      },
    };
  }

  // 4. Check in Students
  const std = students.find(
    (s) =>
      (s.qr_token || '').toLowerCase() === trimmed.toLowerCase() ||
      (s.student_id || '').toLowerCase() === trimmed.toLowerCase()
  );
  if (std) {
    const resolvedClassName =
      classes.find((c) => c.id === std.class_id)?.name_bn ||
      classes.find((c) => c.id === std.class_id)?.name ||
      std.class_id;
    return {
      tamperError: null,
      result: {
        type: 'Student Identity Card',
        isValid: std.status === 'active',
        status: std.status === 'active' ? 'Valid & Active' : 'Inactive',
        title: 'শিক্ষার্থী ডিজিটাল পরিচয়পত্র (Student Digital ID)',
        serialNo: std.student_id,
        recipient: std.name_bn,
        recipientId: std.student_id,
        photoUrl: safePhotoUrl(std.photo_url),
        issueDate: std.admission_date,
        institution: institution.name_bn,
        details: {
          রোল: std.roll_no,
          শ্রেণি: resolvedClassName,
          অভিভাবক_বা_পিতা: std.father_name || 'অভিভাবক',
          মোবাইল: std.guardian_mobile || std.mobile,
          রক্তের_গ্রুপ: std.blood_group,
        },
        hasDigitalSignature: true,
      },
    };
  }

  // 5. Check in Teachers
  const tch = teachers.find(
    (t) =>
      (t.qr_token || '').toLowerCase() === trimmed.toLowerCase() ||
      (t.teacher_id || '').toLowerCase() === trimmed.toLowerCase()
  );
  if (tch) {
    return {
      tamperError: null,
      result: {
        type: 'Teacher / Faculty Identity',
        isValid: tch.status === 'active',
        status: tch.status === 'active' ? 'Active & Verified' : 'On Leave / Inactive',
        title: 'শিক্ষক ও উস্তাদ পরিচিতিপত্র',
        serialNo: tch.teacher_id,
        recipient: tch.name_bn,
        recipientId: tch.teacher_id,
        photoUrl: safePhotoUrl(tch.photo_url),
        issueDate: tch.joining_date,
        institution: institution.name_bn,
        details: {
          পদবী: tch.designation,
          বিভাগ: tch.department,
          মোবাইল: tch.mobile,
        },
        hasDigitalSignature: true,
      },
    };
  }

  // 6. Check in Staff
  const stf = staffList.find(
    (s: any) =>
      (s.qr_token || '').toLowerCase() === trimmed.toLowerCase() ||
      (s.employee_id || s.staff_id || s.id || '').toLowerCase() === trimmed.toLowerCase()
  );
  if (stf) {
    const staffIdentifier = stf.employee_id || stf.staff_id || stf.id;
    return {
      tamperError: null,
      result: {
        type: 'Staff / Employee Identity',
        isValid: stf.status === 'active',
        status: stf.status,
        title: 'কর্মচারী ও অফিস স্টাফ কার্ড',
        serialNo: staffIdentifier,
        recipient: stf.name_bn,
        recipientId: staffIdentifier,
        issueDate: stf.joining_date || 'N/A',
        institution: institution.name_bn,
        details: {
          পদবী: stf.designation,
          বিভাগ: stf.department,
          মোবাইল: stf.mobile,
        },
        hasDigitalSignature: true,
      },
    };
  }

  return { result: null, tamperError: null };
}

export interface SampleQRTokenItem {
  label: string;
  token: string;
}

export function buildSampleQRTokens(
  institution: Institution,
  students: Student[],
  teachers: Teacher[],
  classes: AcademicClass[],
  issuedDocuments: IssuedDocument[],
  currentHmacSalt: string
): SampleQRTokenItem[] {
  const validSampleStudent = students[0] || {
    student_id: `${institution.code || 'INST'}-STD-001`,
    qr_token: `${institution.code || 'INST'}-STD-001`,
    name_bn: 'শিক্ষার্থী',
    roll_no: '০১',
    class_id: classes[0]?.name_bn || '১ম শ্রেণি',
  };

  const authenticSignedQR = generateSignedQRPayload(
    {
      type: 'STUDENT_ID',
      id: validSampleStudent.student_id,
      serial_no: validSampleStudent.student_id,
      institution_id: institution.id || 'inst-001',
      session: institution.current_session || String(new Date().getFullYear()),
      roll: validSampleStudent.roll_no || '০১',
      class_name:
        classes.find((c) => c.id === validSampleStudent.class_id)?.name_bn ||
        validSampleStudent.class_id ||
        classes[0]?.name_bn ||
        '১ম শ্রেণি',
      name: validSampleStudent.name_bn,
    },
    currentHmacSalt
  ).token;

  const fakeTamperedQR = authenticSignedQR.replace(/:[a-f0-9]{16}$/, ':0000deadbeef9999');
  const validSampleTeacher = teachers[0];
  const validSampleDoc = issuedDocuments.find(
    (d) => (d.institution_id || 'inst-001') === (institution.id || 'inst-001')
  );

  return [
    { label: '🛡️ খাঁটি ক্রিপ্টোগ্রাফিক কিউআর (HMAC Signed)', token: authenticSignedQR },
    { label: '🚨 নকল/জাল কিউআর সিমুলেশন (Tampered Signature)', token: fakeTamperedQR },
    {
      label: `স্টুডেন্ট আইডি (${validSampleStudent.student_id})`,
      token: validSampleStudent.qr_token || validSampleStudent.student_id,
    },
    ...(validSampleTeacher
      ? [
          {
            label: `শিক্ষক আইডি (${validSampleTeacher.teacher_id})`,
            token: validSampleTeacher.qr_token || validSampleTeacher.teacher_id,
          },
        ]
      : []),
    ...(validSampleDoc
      ? [
          {
            label: `${validSampleDoc.document_type} (${validSampleDoc.serial_no})`,
            token: validSampleDoc.qr_token || validSampleDoc.serial_no,
          },
        ]
      : []),
  ];
}
