import {
  INSTITUTION_ADMIN_ROLES,
  ACADEMIC_WRITE_ROLES,
  FINANCE_WRITE_ROLES,
  type AuthRequest,
} from '../middleware/auth.ts';
import { getStudents } from '../db/students.ts';
import { getTeachers, getStaff } from '../db/teachers.ts';
import { extractTenantId, resolveInstitutionStringId } from '../db/tenant.ts';

export { extractTenantId, resolveInstitutionStringId };
export const ADMIN_INSTITUTION_ROLES = INSTITUTION_ADMIN_ROLES;
export const FINANCE_PORTAL_ROLES = [...FINANCE_WRITE_ROLES, 'student', 'guardian'];

/**
 * Resolves the authoritative tenant ID for write operations.
 * Non-super-admin users are strictly pinned to their authenticated session institution_id,
 * preventing cross-tenant overwrite via req.body.institution_id.
 */
export function resolveAuthorizedTenantId(req: AuthRequest): string {
  const isSuper = Boolean(
    req.user?.is_super_admin ||
      req.user?.role === 'super_admin' ||
      (Array.isArray((req.user as any)?.roles) && (req.user as any).roles.includes('super_admin'))
  );
  const firstItem = Array.isArray(req.body) ? req.body[0] : req.body;
  if (isSuper) {
    return resolveInstitutionStringId(
      firstItem?.institution_id || firstItem?.institutionId || extractTenantId(req) || 'inst-001'
    );
  }
  return resolveInstitutionStringId(req.user?.institution_id || extractTenantId(req) || 'inst-001');
}

export function matchesGuardianMobileIdentity(callerUid: string, guardianMobileRaw: string): boolean {
  const uid = String(callerUid || '').trim();
  const gMob = String(guardianMobileRaw || '').trim();
  if (!uid || !gMob) return false;
  if (uid === gMob) return true;
  const uidDigits = uid.replace(/\D/g, '');
  const gMobDigits = gMob.replace(/\D/g, '');
  if (!uidDigits || !gMobDigits) return false;
  if (uidDigits.length >= 10 && gMobDigits.length >= 10 && gMobDigits.slice(-10) === uidDigits.slice(-10)) {
    return true;
  }
  if (/^g-\d{6,}$/i.test(uid) && uidDigits.length >= 6 && gMobDigits.length >= 6 && gMobDigits.endsWith(uidDigits)) {
    return true;
  }
  return false;
}

export function getTodayBangladeshIsoDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
  }
}

export function resolveEffectiveLearnerRole(user?: { role?: string; roles?: string[] } | null): string {
  const roles = Array.isArray(user?.roles) && user.roles.length > 0
    ? user.roles.map((r) => String(r).toLowerCase())
    : user?.role
    ? [String(user.role).toLowerCase()]
    : [];
  if (roles.includes('guardian')) return 'guardian';
  if (roles.includes('student')) return 'student';
  return String(user?.role || '').toLowerCase();
}

export async function resolveCallerStudentIds(
  tenantId: string,
  callerUid: string,
  callerRole?: string
): Promise<Set<string>> {
  const ids = new Set<string>();
  if (!callerUid) return ids;
  ids.add(callerUid);
  const isStrictStudentOnly = String(callerRole || '').toLowerCase() === 'student';
  try {
    const rawStudents = await getStudents(tenantId);
    if (isStrictStudentOnly) {
      let matchedDirect = false;
      for (const s of rawStudents || []) {
        const meta = s.metaPayload || {};
        const ownKeys = [
          s.id ? String(s.id) : '',
          s.studentId ? String(s.studentId) : '',
          s.student_id ? String(s.student_id) : '',
          s.legacy_student_id ? String(s.legacy_student_id) : '',
          meta.id ? String(meta.id) : '',
          meta.student_id ? String(meta.student_id) : '',
          meta.legacy_student_id ? String(meta.legacy_student_id) : '',
          s.admission_no ? String(s.admission_no) : '',
          meta.admission_no ? String(meta.admission_no) : '',
          s.mobile ? String(s.mobile) : '',
          meta.mobile ? String(meta.mobile) : '',
        ].filter(Boolean);
        const ownMobile = String(s.mobile || meta.mobile || '').trim();
        if (ownKeys.includes(callerUid) || (ownMobile && matchesGuardianMobileIdentity(callerUid, ownMobile))) {
          ownKeys.forEach((c) => ids.add(c));
          matchedDirect = true;
          break;
        }
      }
      // Fallback only if a student account logged in via guardian_mobile with no personal mobile: bind strictly to the single matching active record (never siblings)
      if (!matchedDirect) {
        for (const s of rawStudents || []) {
          const meta = s.metaPayload || {};
          if (Boolean(s.login_disabled || meta.login_disabled)) continue;
          const gMob = String(s.guardian_mobile || meta.guardian_mobile || '').trim();
          if (gMob && matchesGuardianMobileIdentity(callerUid, gMob)) {
            [
              s.id ? String(s.id) : '',
              s.studentId ? String(s.studentId) : '',
              s.student_id ? String(s.student_id) : '',
              meta.id ? String(meta.id) : '',
              meta.student_id ? String(meta.student_id) : '',
            ]
              .filter(Boolean)
              .forEach((c) => ids.add(c));
            break;
          }
        }
      }
      return ids;
    }

    for (const s of rawStudents || []) {
      const meta = s.metaPayload || {};
      const gMob = String(
        s.guardian_mobile || meta.guardian_mobile || s.mobile || meta.mobile || ''
      ).trim();
      const candidates = [
        s.id ? String(s.id) : '',
        s.studentId ? String(s.studentId) : '',
        s.student_id ? String(s.student_id) : '',
        s.legacy_student_id ? String(s.legacy_student_id) : '',
        meta.id ? String(meta.id) : '',
        meta.student_id ? String(meta.student_id) : '',
        meta.legacy_student_id ? String(meta.legacy_student_id) : '',
        s.guardian_id ? String(s.guardian_id) : '',
        meta.guardian_id ? String(meta.guardian_id) : '',
        s.mobile ? String(s.mobile) : '',
        meta.mobile ? String(meta.mobile) : '',
        s.guardian_mobile ? String(s.guardian_mobile) : '',
        meta.guardian_mobile ? String(meta.guardian_mobile) : '',
      ].filter(Boolean);
      if (candidates.includes(callerUid) || matchesGuardianMobileIdentity(callerUid, gMob)) {
        candidates.forEach((c) => ids.add(c));
        const stdCode = s.student_id || s.studentId || meta.student_id;
        if (stdCode) ids.add(`grd-${stdCode}`);
        if (s.id) ids.add(`grd-${s.id}`);
      }
    }
  } catch {
    // ignore lookup error
  }
  return ids;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Checks whether an accounting transaction belongs to a student/guardian caller.
 * Never matches short numeric DB primary keys (e.g. "1", "2") against free-text descriptions.
 */
export function isTransactionOwnedByStudent(
  tx: any,
  allowedIds: Set<string>,
  allowedInvoiceNos?: Set<string>
): boolean {
  if (!tx || allowedIds.size === 0) return false;
  const meta = tx.metaPayload || {};
  const txStudentIds = [tx.student_id, tx.studentId, meta.student_id, meta.studentId]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  if (txStudentIds.some((sid) => allowedIds.has(sid))) return true;

  const refInvNo = String(tx.reference_invoice_no || meta.reference_invoice_no || '').trim();
  if (refInvNo && allowedInvoiceNos && allowedInvoiceNos.has(refInvNo)) return true;

  const desc = String(tx.description || meta.description || '');
  if (!desc) return false;

  if (allowedInvoiceNos) {
    for (const invNo of allowedInvoiceNos) {
      if (invNo && invNo.length >= 5) {
        const re = new RegExp(`(^|[^A-Za-z0-9_-])${escapeRegExp(invNo)}($|[^A-Za-z0-9_-])`);
        if (re.test(desc)) return true;
      }
    }
  }

  // Only allow structured non-numeric student codes (e.g., STD-2026-0001) in legacy description fallback
  for (const aid of allowedIds) {
    const cleanAid = String(aid || '').trim();
    if (!cleanAid || cleanAid.length < 5 || /^\d+$/.test(cleanAid) || /^grd-/i.test(cleanAid)) {
      continue;
    }
    const re = new RegExp(`(^|[^A-Za-z0-9_-])${escapeRegExp(cleanAid)}($|[^A-Za-z0-9_-])`);
    if (re.test(desc)) return true;
  }

  return false;
}

export async function resolveCallerMessagingIds(
  tenantId: string,
  callerUid: string,
  callerRole: string
): Promise<Set<string>> {
  const ids = await resolveCallerStudentIds(tenantId, callerUid, callerRole);
  if (!callerUid) return ids;
  if (
    callerRole === 'teacher' ||
    callerRole === 'staff' ||
    callerRole === 'office_staff' ||
    callerRole === 'accountant' ||
    callerRole === 'admission_officer' ||
    callerRole === 'exam_controller' ||
    ACADEMIC_WRITE_ROLES.includes(callerRole) ||
    FINANCE_WRITE_ROLES.includes(callerRole)
  ) {
    try {
      const rawTeachers = await getTeachers(tenantId);
      for (const t of rawTeachers || []) {
        const meta = t.metaPayload || {};
        const candidates = [
          t.id ? String(t.id) : '',
          t.teacherId ? String(t.teacherId) : '',
          t.teacher_id ? String(t.teacher_id) : '',
          meta.id ? String(meta.id) : '',
          meta.teacher_id ? String(meta.teacher_id) : '',
          t.mobile ? String(t.mobile) : '',
          meta.mobile ? String(meta.mobile) : '',
          t.email ? String(t.email) : '',
          meta.email ? String(meta.email) : '',
        ].filter(Boolean);
        if (candidates.includes(callerUid)) {
          candidates.forEach((c) => ids.add(c));
        }
      }
    } catch {
      // ignore teacher lookup error
    }
    try {
      const rawStaff = await getStaff(tenantId);
      for (const st of rawStaff || []) {
        const meta = st.metaPayload || {};
        const candidates = [
          st.id ? String(st.id) : '',
          st.staffId ? String(st.staffId) : '',
          st.staff_id ? String(st.staff_id) : '',
          st.employee_id ? String(st.employee_id) : '',
          meta.id ? String(meta.id) : '',
          meta.staff_id ? String(meta.staff_id) : '',
          meta.employee_id ? String(meta.employee_id) : '',
          st.mobile ? String(st.mobile) : '',
          meta.mobile ? String(meta.mobile) : '',
          st.email ? String(st.email) : '',
          meta.email ? String(meta.email) : '',
        ].filter(Boolean);
        if (candidates.includes(callerUid)) {
          candidates.forEach((c) => ids.add(c));
        }
      }
    } catch {
      // ignore staff lookup error
    }
  }
  return ids;
}

export const sanitizeEmployeePayrollFields = (record: any) => {
  if (!record || typeof record !== 'object') return record;
  const copy = { ...record };
  const sensitiveKeys = [
    'salary',
    'salary_amount',
    'basic_salary',
    'house_rent',
    'medical_allowance',
    'bank_account',
    'bank_account_no',
    'nid',
    'nid_no',
    'national_id',
    'password',
  ];
  for (const key of sensitiveKeys) {
    delete copy[key];
  }
  if (copy.metaPayload && typeof copy.metaPayload === 'object') {
    const metaCopy = { ...copy.metaPayload };
    for (const key of sensitiveKeys) {
      delete metaCopy[key];
    }
    copy.metaPayload = metaCopy;
  }
  return copy;
};

/**
 * Strips personal PII (NID, home address, private email/mobile, salary, bank details)
 * when students or guardians view the institutional teacher/staff directory.
 */
export const sanitizeEmployeeForLearnerView = (record: any) => {
  if (!record || typeof record !== 'object') return record;
  const base = sanitizeEmployeePayrollFields(record);
  const piiKeys = [
    'email',
    'mobile',
    'phone',
    'personal_mobile',
    'address',
    'present_address',
    'permanent_address',
    'emergency_contact',
    'blood_group',
    'date_of_birth',
    'dob',
    'father_name',
    'mother_name',
    'joining_date',
  ];
  for (const key of piiKeys) {
    delete base[key];
  }
  if (base.metaPayload && typeof base.metaPayload === 'object') {
    const metaCopy = { ...base.metaPayload };
    for (const key of piiKeys) {
      delete metaCopy[key];
    }
    base.metaPayload = metaCopy;
  }
  return base;
};

/**
 * Validates that a user-supplied URL uses a safe scheme (http/https, root-relative path,
 * or safe non-executable base64 data URI) to block javascript:/vbscript:/text/html injection.
 */
export function isSafeMediaUrl(rawUrl: unknown, allowEmpty = true): boolean {
  if (rawUrl === undefined || rawUrl === null || rawUrl === '') return allowEmpty;
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return allowEmpty;
  if (/[\x00-\x1f\x7f]/.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) return true;
  if (
    /^data:(image\/(png|jpe?g|webp|gif)|video\/(mp4|webm|quicktime|ogg)|audio\/(mpeg|mp3|wav|ogg|webm)|application\/(pdf|msword|vnd\.openxmlformats-officedocument\.[^\s;,]+)|text\/plain);base64,[a-z0-9+/=\s]+$/i.test(
      trimmed
    )
  ) {
    return true;
  }
  return false;
}

