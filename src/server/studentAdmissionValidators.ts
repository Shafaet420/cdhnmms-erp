import {
  normalizeBdMobile,
  isValidBdMobile,
  normalizeDigitsOnly,
  isValidBirthRegNo,
  isValidNid,
  isFutureDate,
} from '../utils/numberValidation.ts';
import { isSafeMediaUrl } from './serverHelpers.ts';

export const ALLOWED_STUDENT_STATUSES = new Set([
  'active',
  'inactive',
  'transferred',
  'passed_out',
  'suspended',
  'archived',
  'graduated',
]);

export const ALLOWED_STUDENT_WRITE_FIELDS = new Set([
  'id',
  'student_id',
  'name_bn',
  'name_en',
  'name_ar',
  'roll_no',
  'class_id',
  'section_id',
  'shift',
  'gender',
  'dob',
  'blood_group',
  'religion',
  'nationality',
  'birth_reg_no',
  'birth_registration_number',
  'present_address',
  'permanent_address',
  'admission_no',
  'admission_date',
  'father_name',
  'father_occupation',
  'father_nid',
  'mother_name',
  'mother_occupation',
  'mother_nid',
  'guardian_name',
  'guardian_relation',
  'guardian_mobile',
  'guardian_id',
  'mobile',
  'email',
  'photo_url',
  'qr_token',
  'status',
  'session_id',
  'department_id',
  'previous_school',
  'previous_institution',
  'fee_category',
  'waiver_percentage',
  'monthly_fee',
  'residential_status',
  'hostel_seat',
  'tc_issue_date',
  'tc_reason',
  'tc_document_no',
  'tc_due_acknowledged',
  'tc_unpaid_amount_at_issue',
  'login_disabled',
  'legacy_student_id',
  '_auto_roll',
  '_preserve_student_id',
]);

export const ALLOWED_ADMISSION_TRANSITIONS: Record<string, string[]> = {
  Submitted: ['Submitted', 'Verified', 'Under Review', 'Need Correction', 'Rejected'],
  Verified: ['Verified', 'Under Review', 'Need Correction', 'Rejected'],
  'Under Review': ['Under Review', 'Verified', 'Need Correction', 'Rejected'],
  'Need Correction': ['Need Correction', 'Submitted', 'Verified', 'Under Review', 'Rejected'],
  Rejected: ['Rejected', 'Under Review'],
  Approved: ['Approved'],
};

export const APPROVABLE_ADMISSION_STATUSES = new Set([
  'Submitted',
  'Verified',
  'Under Review',
  'Need Correction',
]);

export function parseRollNumeric(roll?: unknown): number {
  if (roll === undefined || roll === null) return 0;
  const ascii = String(roll).replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  return parseInt(ascii.replace(/\D/g, ''), 10) || 0;
}

export function normalizeSectionKey(section?: unknown): string {
  const s = String(section || 'ক').trim().toLowerCase();
  return s || 'ক';
}

export function validateAndNormalizeStudentInput(
  rawBody: unknown,
  mode: 'create' | 'update'
): { ok: true; data: Record<string, any> } | { ok: false; error: string } {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'অবৈধ শিক্ষার্থী ডাটা প্রদান করা হয়েছে।' };
  }

  const body = rawBody as Record<string, any>;
  const cleaned: Record<string, any> = {};

  for (const [key, value] of Object.entries(body)) {
    if (!ALLOWED_STUDENT_WRITE_FIELDS.has(key)) continue;
    if (
      mode === 'update' &&
      (key === 'id' ||
        key === 'student_id' ||
        key === 'legacy_student_id' ||
        key === '_auto_roll' ||
        key === '_preserve_student_id')
    ) {
      continue;
    }
    cleaned[key] = value;
  }

  if (mode === 'create') {
    const nameBn = String(cleaned.name_bn || '').trim();
    if (!nameBn || nameBn.length > 200) {
      return { ok: false, error: 'শিক্ষার্থীর বাংলা নাম (সর্বোচ্চ ২০০ অক্ষর) প্রদান করা আবশ্যক।' };
    }
    cleaned.name_bn = nameBn;
    cleaned.name_en = String(cleaned.name_en || nameBn).trim().slice(0, 200);
  } else {
    if (cleaned.name_bn !== undefined) {
      const nameBn = String(cleaned.name_bn || '').trim();
      if (!nameBn || nameBn.length > 200) {
        return { ok: false, error: 'শিক্ষার্থীর বাংলা নাম খালি বা ২০০ অক্ষরের বেশি হতে পারবে না।' };
      }
      cleaned.name_bn = nameBn;
    }
    if (cleaned.name_en !== undefined) {
      cleaned.name_en = String(cleaned.name_en || '').trim().slice(0, 200);
    }
  }

  const rawGuardianMobile = cleaned.guardian_mobile !== undefined ? String(cleaned.guardian_mobile || '').trim() : undefined;
  const rawMobile = cleaned.mobile !== undefined ? String(cleaned.mobile || '').trim() : undefined;

  if (rawGuardianMobile !== undefined && rawGuardianMobile !== '') {
    const norm = normalizeBdMobile(rawGuardianMobile);
    if (!isValidBdMobile(norm)) {
      return { ok: false, error: 'অভিভাবকের মোবাইল নম্বর সঠিক ১১ ডিজিটের হতে হবে (যেমন: 017XXXXXXXX)।' };
    }
    cleaned.guardian_mobile = norm;
  } else if (mode === 'create' && !rawMobile) {
    return { ok: false, error: 'অভিভাবকের ১১ ডিজিটের মোবাইল নম্বর প্রদান করা আবশ্যক।' };
  }

  if (rawMobile !== undefined && rawMobile !== '') {
    const norm = normalizeBdMobile(rawMobile);
    if (!isValidBdMobile(norm)) {
      return { ok: false, error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করুন (যেমন: 017XXXXXXXX)।' };
    }
    cleaned.mobile = norm;
  } else if (mode === 'create' && cleaned.guardian_mobile) {
    cleaned.mobile = cleaned.guardian_mobile;
  }

  if (cleaned.birth_reg_no !== undefined || cleaned.birth_registration_number !== undefined) {
    const rawBrn = String(cleaned.birth_reg_no ?? cleaned.birth_registration_number ?? '').trim();
    if (rawBrn) {
      const normBrn = normalizeDigitsOnly(rawBrn);
      if (!isValidBirthRegNo(normBrn)) {
        return { ok: false, error: 'জন্ম নিবন্ধন নম্বর অবশ্যই সঠিক ১৭ ডিজিটের হতে হবে।' };
      }
      cleaned.birth_reg_no = normBrn;
      cleaned.birth_registration_number = normBrn;
    } else {
      cleaned.birth_reg_no = '';
      cleaned.birth_registration_number = '';
    }
  }

  if (cleaned.father_nid !== undefined && String(cleaned.father_nid || '').trim()) {
    const norm = normalizeDigitsOnly(String(cleaned.father_nid));
    if (!isValidNid(norm)) {
      return { ok: false, error: 'পিতার এনআইডি নম্বর ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।' };
    }
    cleaned.father_nid = norm;
  }

  if (cleaned.mother_nid !== undefined && String(cleaned.mother_nid || '').trim()) {
    const norm = normalizeDigitsOnly(String(cleaned.mother_nid));
    if (!isValidNid(norm)) {
      return { ok: false, error: 'মাতার এনআইডি নম্বর ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।' };
    }
    cleaned.mother_nid = norm;
  }

  if (cleaned.dob !== undefined && String(cleaned.dob || '').trim()) {
    if (isFutureDate(String(cleaned.dob))) {
      return { ok: false, error: 'জন্ম তারিখ ভবিষ্যতের কোনো তারিখ হতে পারবে না।' };
    }
  }

  if (cleaned.photo_url !== undefined && !isSafeMediaUrl(cleaned.photo_url, true)) {
    return { ok: false, error: 'অবৈধ ছবির লিংক (Photo URL) প্রদান করা হয়েছে।' };
  }

  if (cleaned.status !== undefined) {
    const statusStr = String(cleaned.status || '').trim().toLowerCase();
    if (!ALLOWED_STUDENT_STATUSES.has(statusStr)) {
      return { ok: false, error: 'অবৈধ শিক্ষার্থী স্ট্যাটাস প্রদান করা হয়েছে।' };
    }
    cleaned.status = statusStr;
  }

  if (cleaned.roll_no !== undefined) {
    cleaned.roll_no = String(cleaned.roll_no || '').trim().slice(0, 20);
  }

  if (cleaned.legacy_student_id !== undefined) {
    cleaned.legacy_student_id = String(cleaned.legacy_student_id || '').trim().slice(0, 64);
  }

  if (cleaned.email !== undefined) {
    const email = String(cleaned.email || '').trim().slice(0, 180);
    if (email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, error: 'সঠিক ইমেইল ঠিকানা প্রদান করুন।' };
      }
      cleaned.email = email;
    } else {
      cleaned.email = '';
    }
  }

  return { ok: true, data: cleaned };
}

const DANGEROUS_META_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'is_super_admin',
  'metaPayload',
  'role',
  'roles',
  'permissions',
]);

export const ALLOWED_ADMISSION_SUBMIT_FIELDS = new Set([
  'id',
  'institution_id',
  'institutionId',
  'application_no',
  'applicationNo',
  'applicant_name_bn',
  'applicant_name_en',
  'applicant_name_ar',
  'applicantNameBn',
  'applicantNameEn',
  'gender',
  'dob',
  'blood_group',
  'religion',
  'nationality',
  'birth_reg_no',
  'birth_registration_number',
  'father_name',
  'father_name_bn',
  'father_name_en',
  'father_occupation',
  'father_nid',
  'mother_name',
  'mother_name_bn',
  'mother_name_en',
  'mother_occupation',
  'mother_nid',
  'guardian_name',
  'guardian_relation',
  'guardian_mobile',
  'guardianMobile',
  'mobile',
  'email',
  'present_address',
  'permanent_address',
  'class_id',
  'applied_class_id',
  'classApplied',
  'class_name',
  'applying_class',
  'section',
  'section_id',
  'shift',
  'session_id',
  'session',
  'department_id',
  'department_name',
  'previous_school',
  'previous_institution',
  'last_exam_result',
  'photo_url',
  'birth_cert_url',
  'previous_marksheet_url',
  'uploaded_documents',
  'residential_preference',
  'residential_status',
  'scholarship_requested',
  'application_fee',
  'admission_fee_paid',
  'payment_status',
  'payment_method',
  'transaction_id',
  'submission_date',
  'submitted_at',
  'workflow_status',
  'status',
  'review_notes',
  'interview_date',
  'interview_time',
  'interview_venue',
  'rejection_reason',
  'remarks',
]);

export function sanitizeUploadedDocumentsList(value: unknown): Array<{ name: string; url: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .slice(0, 15)
    .filter((d) => Boolean(d) && typeof d === 'object')
    .map((d: any) => ({
      name: String(d.name || 'Document').trim().slice(0, 150),
      url: typeof d.url === 'string' ? d.url.trim() : '',
    }))
    .filter((d) => Boolean(d.url) && isSafeMediaUrl(d.url, true));
}

export function sanitizeAdmissionSubmitBody(
  rawBody: unknown,
  options?: { allowClientIdentifiers?: boolean }
): Record<string, any> {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {};
  }
  const allowClientIdentifiers = Boolean(options?.allowClientIdentifiers);
  const cleaned: Record<string, any> = {};
  for (const [key, value] of Object.entries(rawBody as Record<string, any>)) {
    if (DANGEROUS_META_KEYS.has(key) || !ALLOWED_ADMISSION_SUBMIT_FIELDS.has(key)) continue;
    if (
      !allowClientIdentifiers &&
      (key === 'id' || key === 'application_no' || key === 'applicationNo')
    ) {
      continue;
    }
    if (key === 'uploaded_documents') {
      if (Array.isArray(value)) {
        cleaned.uploaded_documents = sanitizeUploadedDocumentsList(value);
      }
      continue;
    }
    cleaned[key] = typeof value === 'string' && !key.endsWith('_url') ? value.slice(0, 1000) : value;
  }
  return cleaned;
}

export const ALLOWED_ADMISSION_UPDATE_FIELDS = new Set([
  'applicant_name_bn',
  'applicant_name_en',
  'applicant_name_ar',
  'gender',
  'dob',
  'blood_group',
  'religion',
  'nationality',
  'birth_reg_no',
  'father_name',
  'father_name_bn',
  'father_name_en',
  'father_occupation',
  'father_nid',
  'mother_name',
  'mother_name_bn',
  'mother_name_en',
  'mother_occupation',
  'mother_nid',
  'guardian_name',
  'guardian_relation',
  'guardian_mobile',
  'guardian_email',
  'email',
  'present_address',
  'permanent_address',
  'class_id',
  'applied_class_id',
  'applying_class',
  'class_name',
  'department',
  'department_id',
  'department_name',
  'section',
  'section_id',
  'shift',
  'session_id',
  'session',
  'previous_school',
  'previous_institution',
  'last_exam_result',
  'photo_url',
  'birth_cert_url',
  'previous_marksheet_url',
  'uploaded_documents',
  'residential_preference',
  'residential_status',
  'scholarship_requested',
  'application_fee',
  'official_admission_fee',
  'admission_fee_paid',
  'payment_status',
  'payment_method',
  'transaction_id',
  'workflow_status',
  'status',
  'review_notes',
  'notes',
  'interview_date',
  'interview_time',
  'interview_venue',
  'rejection_reason',
  'remarks',
  'verified_by',
]);

export function validateAdmissionUpdatePayload(
  existingStatusRaw: string,
  rawBody: unknown,
  options?: {
    canManageFinance?: boolean;
    existingFee?: unknown;
    existingPaymentStatus?: unknown;
  }
): { ok: true; data: Record<string, any> } | { ok: false; error: string; statusCode?: number } {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return { ok: false, error: 'অবৈধ আপডেট তথ্য প্রদান করা হয়েছে।', statusCode: 400 };
  }

  const body = rawBody as Record<string, any>;
  const existingStatus = String(existingStatusRaw || 'Submitted').trim() || 'Submitted';

  // Terminal Approved applications are immutable audit records
  if (existingStatus === 'Approved') {
    return {
      ok: false,
      error: 'চূড়ান্তভাবে অনুমোদিত (Approved) ভর্তি আবেদনের তথ্য আর পরিবর্তন করা যাবে না। এটি স্থায়ী অডিট রেকর্ড।',
      statusCode: 409,
    };
  }

  const nextStatus = String(body.workflow_status || body.status || existingStatus).trim();

  if (nextStatus === 'Approved') {
    return {
      ok: false,
      error: 'ভর্তি চূড়ান্ত অনুমোদনের জন্য নিরাপদ অ্যাটমিক অনুমোদন প্রক্রিয়া (/approve) ব্যবহার করুন।',
      statusCode: 400,
    };
  }

  const allowedNext = ALLOWED_ADMISSION_TRANSITIONS[existingStatus] || ['Submitted', 'Verified', 'Under Review', 'Rejected'];
  if (!allowedNext.includes(nextStatus)) {
    return {
      ok: false,
      error: `বর্তমান অবস্থা (${existingStatus}) থেকে সরাসরি "${nextStatus}" অবস্থায় পরিবর্তন অনুমোদিত নয়।`,
      statusCode: 409,
    };
  }

  if (
    !isSafeMediaUrl(body.photo_url, true) ||
    !isSafeMediaUrl(body.birth_cert_url, true) ||
    !isSafeMediaUrl(body.previous_marksheet_url, true)
  ) {
    return { ok: false, error: 'অবৈধ সংযুক্তি বা ছবির লিংক প্রদান করা হয়েছে।', statusCode: 400 };
  }

  if (Array.isArray(body.uploaded_documents)) {
    for (const docItem of body.uploaded_documents) {
      if (docItem && typeof docItem === 'object' && !isSafeMediaUrl(docItem.url, true)) {
        return { ok: false, error: 'আপলোডকৃত ডকুমেন্টের লিংক নিরাপদ নয়।', statusCode: 400 };
      }
    }
  }

  const canManageFinance = options?.canManageFinance !== false;
  const existingPaymentStatus = String(options?.existingPaymentStatus || 'Unpaid').trim() || 'Unpaid';
  const hasExistingFee =
    options?.existingFee !== undefined &&
    options?.existingFee !== null &&
    String(options.existingFee).trim() !== '' &&
    Number.isFinite(Number(options.existingFee));

  if (!canManageFinance) {
    if (body.payment_status !== undefined) {
      const reqPayStatus = String(body.payment_status || '').trim();
      if (reqPayStatus && reqPayStatus !== existingPaymentStatus) {
        return {
          ok: false,
          error: 'ভর্তি ফি পেমেন্ট স্ট্যাটাস পরিবর্তনের অনুমতি কেবল হিসাবরক্ষক বা অ্যাডমিনের রয়েছে।',
          statusCode: 403,
        };
      }
    }
    if (body.admission_fee_paid !== undefined && Number(body.admission_fee_paid) > 0) {
      return {
        ok: false,
        error: 'ভর্তি ফি নগদ আদায় এন্ট্রির অনুমতি কেবল হিসাবরক্ষক বা অ্যাডমিনের রয়েছে।',
        statusCode: 403,
      };
    }
    if (
      body.official_admission_fee !== undefined &&
      body.official_admission_fee !== null &&
      String(body.official_admission_fee).trim() !== '' &&
      hasExistingFee &&
      Math.round(Number(body.official_admission_fee)) !== Math.round(Number(options?.existingFee))
    ) {
      return {
        ok: false,
        error: 'অফিশিয়াল ভর্তি ফি পরিবর্তনের অনুমতি কেবল হিসাবরক্ষক বা অ্যাডমিনের রয়েছে।',
        statusCode: 403,
      };
    }
  }

  const sanitized: Record<string, any> = {};
  for (const [key, value] of Object.entries(body)) {
    if (DANGEROUS_META_KEYS.has(key) || !ALLOWED_ADMISSION_UPDATE_FIELDS.has(key)) continue;
    if (
      !canManageFinance &&
      (key === 'official_admission_fee' ||
        key === 'payment_status' ||
        key === 'admission_fee_paid' ||
        key === 'payment_method' ||
        key === 'transaction_id')
    ) {
      continue;
    }
    if (key === 'uploaded_documents') {
      if (Array.isArray(value)) {
        sanitized.uploaded_documents = sanitizeUploadedDocumentsList(value);
      }
      continue;
    }
    sanitized[key] = typeof value === 'string' && !key.endsWith('_url') ? value.slice(0, 1000) : value;
  }

  if (sanitized.guardian_mobile) {
    const norm = normalizeBdMobile(String(sanitized.guardian_mobile));
    if (!isValidBdMobile(norm)) {
      return { ok: false, error: 'অভিভাবকের মোবাইল নম্বর সঠিক ১১ ডিজিটের হতে হবে।', statusCode: 400 };
    }
    sanitized.guardian_mobile = norm;
  }

  if (sanitized.birth_reg_no) {
    const normBrn = normalizeDigitsOnly(String(sanitized.birth_reg_no));
    if (!isValidBirthRegNo(normBrn)) {
      return { ok: false, error: 'জন্ম নিবন্ধন নম্বর সঠিক ১৭ ডিজিটের হতে হবে।', statusCode: 400 };
    }
    sanitized.birth_reg_no = normBrn;
  }

  if (sanitized.father_nid !== undefined && String(sanitized.father_nid || '').trim()) {
    const normNid = normalizeDigitsOnly(String(sanitized.father_nid));
    if (!isValidNid(normNid)) {
      return { ok: false, error: 'পিতার এনআইডি নম্বর ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।', statusCode: 400 };
    }
    sanitized.father_nid = normNid;
  }

  if (sanitized.mother_nid !== undefined && String(sanitized.mother_nid || '').trim()) {
    const normNid = normalizeDigitsOnly(String(sanitized.mother_nid));
    if (!isValidNid(normNid)) {
      return { ok: false, error: 'মাতার এনআইডি নম্বর ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।', statusCode: 400 };
    }
    sanitized.mother_nid = normNid;
  }

  if (sanitized.dob !== undefined && String(sanitized.dob || '').trim()) {
    if (isFutureDate(String(sanitized.dob))) {
      return { ok: false, error: 'জন্ম তারিখ ভবিষ্যতের কোনো তারিখ হতে পারবে না।', statusCode: 400 };
    }
  }

  if (sanitized.payment_status !== undefined) {
    const ps = String(sanitized.payment_status || '').trim();
    if (!['Unpaid', 'Partial', 'Paid'].includes(ps)) {
      return { ok: false, error: 'অবৈধ পেমেন্ট স্ট্যাটাস প্রদান করা হয়েছে।', statusCode: 400 };
    }
    sanitized.payment_status = ps;
  }

  if (sanitized.official_admission_fee !== undefined && sanitized.official_admission_fee !== null && String(sanitized.official_admission_fee).trim() !== '') {
    const fee = Number(sanitized.official_admission_fee);
    if (!Number.isFinite(fee) || fee < 0 || fee > 500_000) {
      return { ok: false, error: 'অফিশিয়াল ভর্তি ফি ০ থেকে ৫,০০,০০০ টাকার মধ্যে হতে হবে।', statusCode: 400 };
    }
    sanitized.official_admission_fee = Math.round(fee);
  }

  if (sanitized.application_fee !== undefined && sanitized.application_fee !== null && String(sanitized.application_fee).trim() !== '') {
    const fee = Number(sanitized.application_fee);
    if (!Number.isFinite(fee) || fee < 0 || fee > 500_000) {
      return { ok: false, error: 'আবেদন ফি ০ থেকে ৫,০০,০০০ টাকার মধ্যে হতে হবে।', statusCode: 400 };
    }
    sanitized.application_fee = Math.round(fee);
  }

  if (sanitized.section_id && !sanitized.section) {
    sanitized.section = String(sanitized.section_id).trim().slice(0, 64);
  } else if (sanitized.section && !sanitized.section_id) {
    sanitized.section_id = String(sanitized.section).trim().slice(0, 64);
  }

  if (sanitized.workflow_status || sanitized.status) {
    sanitized.workflow_status = nextStatus;
    sanitized.status = nextStatus;
  }

  return { ok: true, data: sanitized };
}

function maskMobileNumber(raw?: string): string {
  const norm = normalizeBdMobile(String(raw || ''));
  if (norm.length >= 11) {
    return `${norm.slice(0, 3)}****${norm.slice(-4)}`;
  }
  if (norm.length >= 6) {
    return `${norm.slice(0, 2)}***${norm.slice(-2)}`;
  }
  return '***';
}

function maskDisplayName(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  return trimmed
    .split(/\s+/)
    .map((part, idx) => {
      const chars = Array.from(part);
      if (chars.length <= 2) return part;
      if (idx === 0) {
        return `${chars.slice(0, Math.min(3, chars.length - 1)).join('')}${'*'.repeat(Math.max(2, chars.length - 3))}`;
      }
      return `${chars[0]}${'*'.repeat(Math.max(2, chars.length - 2))}${chars[chars.length - 1]}`;
    })
    .join(' ');
}

/**
 * Produces a strictly allowlisted, PII-masked admission record for unauthenticated
 * public status tracking after verifying both Application No + Guardian Mobile.
 */
export function maskPublicAdmissionRecord(raw: any): Record<string, any> {
  const meta = raw?.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
  const merged = { ...meta, ...raw };
  const appNo = String(merged.application_no || merged.applicationNo || '').trim();
  const status = String(merged.workflow_status || merged.status || 'Submitted').trim();
  const guardianMob = String(merged.guardian_mobile || merged.guardianMobile || '').trim();

  return {
    id: String(meta.id || raw?.id || appNo),
    institution_id: String(merged.institution_id || 'inst-001'),
    application_no: appNo,
    tracking_id: appNo,
    applicant_name_bn: maskDisplayName(merged.applicant_name_bn || merged.applicantNameBn),
    applicant_name_en: maskDisplayName(merged.applicant_name_en || merged.applicantNameEn),
    father_name: maskDisplayName(merged.father_name || merged.father_name_bn || merged.guardianName),
    guardian_mobile: maskMobileNumber(guardianMob),
    class_id: merged.class_id || merged.applied_class_id || merged.classApplied || '',
    applied_class_id: merged.applied_class_id || merged.class_id || merged.classApplied || '',
    class_name: merged.class_name || merged.applying_class || '',
    session_id: merged.session_id || merged.session || String(new Date().getFullYear()),
    shift: merged.shift || 'Morning',
    workflow_status: status,
    status,
    payment_status: merged.payment_status || merged.paymentStatus || 'Unpaid',
    application_fee:
      merged.application_fee !== undefined && Number.isFinite(Number(merged.application_fee))
        ? Number(merged.application_fee)
        : 0,
    official_admission_fee:
      merged.official_admission_fee !== undefined && Number.isFinite(Number(merged.official_admission_fee))
        ? Number(merged.official_admission_fee)
        : undefined,
    submitted_at: merged.submitted_at || merged.submission_date || merged.created_at || merged.createdAt || '',
    submission_date: merged.submission_date || merged.submitted_at || merged.created_at || merged.createdAt || '',
    created_at: merged.created_at || merged.createdAt || '',
    updated_at: merged.updated_at || merged.updatedAt || '',
    interview_date: merged.interview_date || undefined,
    interview_time: merged.interview_time || undefined,
    interview_venue: merged.interview_venue || undefined,
    verified_by: merged.verified_by || undefined,
    approved_by: status === 'Approved' ? (merged.approved_by || undefined) : undefined,
    review_notes:
      status === 'Need Correction' || status === 'Approved'
        ? String(merged.review_notes || '').slice(0, 300)
        : undefined,
    rejection_reason: status === 'Rejected' ? (merged.rejection_reason || '') : undefined,
    admitted_student_id: status === 'Approved' ? (merged.admitted_student_id || undefined) : undefined,
    admitted_roll_no: status === 'Approved' ? (merged.admitted_roll_no || undefined) : undefined,
    admission_invoice_no: status === 'Approved' ? (merged.admission_invoice_no || undefined) : undefined,
    is_masked_public: true,
  };
}

export const ALLOWED_EMPLOYEE_STATUSES = new Set([
  'active',
  'inactive',
  'leave',
  'resigned',
  'archived',
]);

const ALLOWED_EMPLOYEE_WRITE_FIELDS = new Set([
  'id',
  'teacher_id',
  'teacherId',
  'legacy_teacher_id',
  'staff_id',
  'staffId',
  'employee_id',
  'legacy_employee_id',
  'session_id',
  'academic_year',
  '_preserve_teacher_id',
  '_preserve_staff_id',
  'name_bn',
  'name_en',
  'name_ar',
  'designation',
  'designation_bn',
  'department',
  'qualification',
  'educational_qualification',
  'experience_years',
  'joining_date',
  'salary_amount',
  'basic_salary',
  'house_rent',
  'medical_allowance',
  'bank_account',
  'bank_account_no',
  'mobile',
  'email',
  'gender',
  'blood_group',
  'nid',
  'nid_no',
  'national_id',
  'address',
  'photo_url',
  'qr_token',
  'assigned_classes',
  'assigned_subjects',
  'status',
  'role',
  'roles',
  'login_disabled',
]);

const HR_SENSITIVE_EMPLOYEE_FIELDS = new Set([
  'salary_amount',
  'basic_salary',
  'house_rent',
  'medical_allowance',
  'bank_account',
  'bank_account_no',
  'nid',
  'nid_no',
  'national_id',
]);

export function validateAndNormalizeEmployeeInput(
  rawBody: unknown,
  entityType: 'teacher' | 'staff',
  mode: 'create' | 'update',
  options: {
    allowSensitiveHrFields: boolean;
    allowRoleChanges: boolean;
    allowSuperAdminRole?: boolean;
    allowTopAdminRoles?: boolean;
  }
): { ok: true; data: Record<string, any> } | { ok: false; error: string } {
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      ok: false,
      error: entityType === 'teacher' ? 'অবৈধ শিক্ষক তথ্য প্রদান করা হয়েছে।' : 'অবৈধ স্টাফ তথ্য প্রদান করা হয়েছে।',
    };
  }

  const body = rawBody as Record<string, any>;
  const cleaned: Record<string, any> = {};

  for (const [key, value] of Object.entries(body)) {
    if (DANGEROUS_META_KEYS.has(key) && key !== 'role' && key !== 'roles') continue;
    if (!ALLOWED_EMPLOYEE_WRITE_FIELDS.has(key)) continue;
    if (
      mode === 'update' &&
      (key === 'id' ||
        key === 'teacher_id' ||
        key === 'teacherId' ||
        key === 'legacy_teacher_id' ||
        key === 'staff_id' ||
        key === 'staffId' ||
        key === 'employee_id' ||
        key === 'legacy_employee_id' ||
        key === '_preserve_teacher_id' ||
        key === '_preserve_staff_id')
    ) {
      continue;
    }
    if (!options.allowSensitiveHrFields && HR_SENSITIVE_EMPLOYEE_FIELDS.has(key)) {
      continue;
    }
    if (!options.allowRoleChanges && (key === 'role' || key === 'roles')) {
      continue;
    }
    cleaned[key] = value;
  }

  if (mode === 'create') {
    const nameBn = String(cleaned.name_bn || '').trim();
    if (!nameBn || nameBn.length > 200) {
      return {
        ok: false,
        error: `${entityType === 'teacher' ? 'শিক্ষকের' : 'কর্মকর্তার'} বাংলা নাম (সর্বোচ্চ ২০০ অক্ষর) প্রদান করা আবশ্যক।`,
      };
    }
    cleaned.name_bn = nameBn;
    cleaned.name_en = String(cleaned.name_en || nameBn).trim().slice(0, 200);
  } else {
    if (cleaned.name_bn !== undefined) {
      const nameBn = String(cleaned.name_bn || '').trim();
      if (!nameBn || nameBn.length > 200) {
        return {
          ok: false,
          error: `${entityType === 'teacher' ? 'শিক্ষকের' : 'কর্মকর্তার'} নাম খালি বা ২০০ অক্ষরের বেশি হতে পারবে না।`,
        };
      }
      cleaned.name_bn = nameBn;
    }
    if (cleaned.name_en !== undefined) {
      cleaned.name_en = String(cleaned.name_en || '').trim().slice(0, 200);
    }
  }

  if (cleaned.mobile !== undefined && String(cleaned.mobile || '').trim()) {
    const normMob = normalizeBdMobile(String(cleaned.mobile));
    if (!isValidBdMobile(normMob)) {
      return { ok: false, error: 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর প্রদান করুন (যেমন: 017XXXXXXXX)।' };
    }
    cleaned.mobile = normMob;
  } else if (mode === 'create') {
    return { ok: false, error: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর প্রদান করা আবশ্যক।' };
  }

  if (cleaned.email !== undefined) {
    const email = String(cleaned.email || '').trim().slice(0, 180);
    if (email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { ok: false, error: 'সঠিক ইমেইল ঠিকানা প্রদান করুন।' };
      }
      cleaned.email = email;
    } else {
      cleaned.email = '';
    }
  }

  if (cleaned.session_id !== undefined) {
    cleaned.session_id = String(cleaned.session_id || '').trim().slice(0, 32);
  }
  if (cleaned.academic_year !== undefined) {
    cleaned.academic_year = String(cleaned.academic_year || '').trim().slice(0, 32);
  }
  if (cleaned.legacy_teacher_id !== undefined) {
    cleaned.legacy_teacher_id = String(cleaned.legacy_teacher_id || '').trim().slice(0, 64);
  }
  if (cleaned.legacy_employee_id !== undefined) {
    cleaned.legacy_employee_id = String(cleaned.legacy_employee_id || '').trim().slice(0, 64);
  }
  if (cleaned._preserve_teacher_id !== undefined) {
    cleaned._preserve_teacher_id = Boolean(cleaned._preserve_teacher_id);
  }
  if (cleaned._preserve_staff_id !== undefined) {
    cleaned._preserve_staff_id = Boolean(cleaned._preserve_staff_id);
  }

  const rawNid = cleaned.nid ?? cleaned.nid_no ?? cleaned.national_id;
  if (rawNid !== undefined && String(rawNid || '').trim()) {
    const normNid = normalizeDigitsOnly(String(rawNid));
    if (!isValidNid(normNid)) {
      return { ok: false, error: 'এনআইডি (NID) নম্বর ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।' };
    }
    cleaned.nid = normNid;
    delete cleaned.nid_no;
    delete cleaned.national_id;
  } else if (rawNid !== undefined) {
    cleaned.nid = '';
  }

  if (cleaned.photo_url !== undefined) {
    const trimmedPhoto = typeof cleaned.photo_url === 'string' ? cleaned.photo_url.trim() : '';
    if (typeof cleaned.photo_url !== 'string' || !isSafeMediaUrl(trimmedPhoto, true)) {
      return { ok: false, error: 'অবৈধ ছবির লিংক (Photo URL) প্রদান করা হয়েছে।' };
    }
    cleaned.photo_url = trimmedPhoto;
  }

  if (cleaned.gender !== undefined) {
    const g = String(cleaned.gender || '').trim().toLowerCase();
    cleaned.gender = g === 'female' ? 'Female' : 'Male';
  }

  if (cleaned.blood_group !== undefined) {
    cleaned.blood_group = String(cleaned.blood_group || '').trim().slice(0, 16);
  }

  if (cleaned.salary_amount !== undefined) {
    const sal = Number(cleaned.salary_amount);
    if (!Number.isFinite(sal) || sal < 0 || sal > 10_000_000) {
      return { ok: false, error: 'মাসিক বেতন একটি বৈধ অঋণাত্মক সংখ্যা হতে হবে।' };
    }
    cleaned.salary_amount = Math.round(sal);
  }

  if (cleaned.experience_years !== undefined) {
    const exp = Number(cleaned.experience_years);
    if (!Number.isFinite(exp) || exp < 0 || exp > 80) {
      return { ok: false, error: 'অভিজ্ঞতার বছর ০ থেকে ৮০-এর মধ্যে হতে হবে।' };
    }
    cleaned.experience_years = Math.round(exp);
  }

  if (cleaned.status !== undefined) {
    const st = String(cleaned.status || '').trim().toLowerCase();
    if (!ALLOWED_EMPLOYEE_STATUSES.has(st)) {
      return { ok: false, error: 'অবৈধ স্ট্যাটাস প্রদান করা হয়েছে।' };
    }
    cleaned.status = st;
  }

  if (cleaned.designation !== undefined) {
    cleaned.designation = String(cleaned.designation || '').trim().slice(0, 120);
  }
  if (cleaned.department !== undefined) {
    cleaned.department = String(cleaned.department || '').trim().slice(0, 120);
  }
  if (cleaned.qualification !== undefined) {
    cleaned.qualification = String(cleaned.qualification || '').trim().slice(0, 200);
  }
  if (cleaned.address !== undefined) {
    cleaned.address = String(cleaned.address || '').trim().slice(0, 400);
  }

  if (Array.isArray(cleaned.assigned_classes)) {
    cleaned.assigned_classes = cleaned.assigned_classes
      .slice(0, 50)
      .map((c: unknown) => String(c || '').trim().slice(0, 64))
      .filter(Boolean);
  }
  if (Array.isArray(cleaned.assigned_subjects)) {
    cleaned.assigned_subjects = cleaned.assigned_subjects
      .slice(0, 50)
      .map((s: unknown) => String(s || '').trim().slice(0, 100))
      .filter(Boolean);
  }

  if (options.allowRoleChanges) {
    const defaultRole = entityType === 'teacher' ? 'teacher' : 'office_staff';
    const isBlockedTopRole = (r: string) =>
      !options.allowTopAdminRoles && (r === 'institution_admin' || r === 'principal');
    const isValidEmployeeRole = (r: string) =>
      ALLOWED_EMPLOYEE_ROLES.has(r) || (r === 'super_admin' && Boolean(options.allowSuperAdminRole));
    const sanitizeRole = (r: string) => {
      if (r === 'super_admin' && !options.allowSuperAdminRole) return defaultRole;
      if (isBlockedTopRole(r)) return defaultRole;
      return r;
    };
    if (cleaned.role !== undefined) {
      const reqRole = String(cleaned.role || defaultRole).trim() || defaultRole;
      if (reqRole === 'student' || reqRole === 'guardian' || (!isValidEmployeeRole(reqRole) && reqRole !== 'super_admin')) {
        return {
          ok: false,
          error: 'শিক্ষক বা স্টাফের জন্য শিক্ষার্থী/অভিভাবক বা অবৈধ সিস্টেম রোল নির্ধারণ করা যাবে না।',
        };
      }
      if (isBlockedTopRole(reqRole)) {
        return {
          ok: false,
          error: 'প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষক রোল নির্ধারণের অনুমতি শুধুমাত্র শীর্ষ প্রশাসকের।',
        };
      }
      cleaned.role = sanitizeRole(reqRole);
    }
    if (Array.isArray(cleaned.roles)) {
      const rawRoles = cleaned.roles.map((r: unknown) => String(r || '').trim()).filter(Boolean);
      if (rawRoles.some((r) => r === 'student' || r === 'guardian' || (!isValidEmployeeRole(r) && r !== 'super_admin'))) {
        return {
          ok: false,
          error: 'শিক্ষক বা স্টাফের জন্য শিক্ষার্থী/অভিভাবক বা অবৈধ সিস্টেম রোল নির্ধারণ করা যাবে না।',
        };
      }
      if (rawRoles.some((r) => isBlockedTopRole(r))) {
        return {
          ok: false,
          error: 'প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষক রোল নির্ধারণের অনুমতি শুধুমাত্র শীর্ষ প্রশাসকের।',
        };
      }
      cleaned.roles = Array.from(new Set(rawRoles.map(sanitizeRole)));
    }
  }

  return { ok: true, data: cleaned };
}

export const ALLOWED_EMPLOYEE_ROLES = new Set([
  'institution_admin',
  'principal',
  'vice_principal',
  'madrasa_admin',
  'nurani_admin',
  'hifz_admin',
  'school_admin',
  'cadet_admin',
  'coaching_admin',
  'branch_admin',
  'academic_incharge',
  'office_staff',
  'admission_officer',
  'teacher',
  'accountant',
  'exam_controller',
  'librarian',
  'hostel_super',
]);

export const ALLOWED_SYSTEM_ROLES = new Set([
  'super_admin',
  ...ALLOWED_EMPLOYEE_ROLES,
  'student',
  'guardian',
]);

