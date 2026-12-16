import { INSTITUTION_ADMIN_ROLES } from '../middleware/auth.ts';

export const STUDENT_ATTENDANCE_WRITE_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'teacher',
  'office_staff',
];

export const STAFF_ATTENDANCE_WRITE_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'office_staff',
];

export const STAFF_ATTENDANCE_VIEW_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'office_staff',
  'accountant',
];

export const ATTENDANCE_BACKDATE_OVERRIDE_ROLES = [
  'super_admin',
  'institution_admin',
  'principal',
  'madrasa_admin',
  'nurani_admin',
  'hifz_admin',
  'school_admin',
  'cadet_admin',
  'coaching_admin',
  'branch_admin',
];

export const ALLOWED_ATTENDANCE_STATUSES = new Set(['present', 'absent', 'late', 'leave']);
export const ALLOWED_PERSON_TYPES = new Set(['student', 'teacher', 'staff']);
export const MAX_ATTENDANCE_BATCH_SIZE = 500;
export const BACKDATE_LOCK_DAYS = 7;

export interface NormalizedAttendanceItem {
  id?: string;
  institution_id: string;
  date: string;
  person_id: string;
  person_type: 'student' | 'teacher' | 'staff';
  status: 'present' | 'absent' | 'late' | 'leave';
  class_id?: string;
  section?: string;
  in_time?: string;
  out_time?: string;
  remarks?: string;
  sms_sent?: boolean;
  offline_logged?: boolean;
  synced_at?: string;
  marked_by_uid?: string;
  marked_by_name?: string;
  marked_by_role?: string;
  backdate_override?: boolean;
  override_reason?: string;
  updated_at: string;
}

/**
 * Computes current calendar date (YYYY-MM-DD) in Bangladesh Standard Time (Asia/Dhaka, UTC+6)
 * so client clock manipulation cannot bypass future-date or 7-day backdate locks.
 */
export function getTodayBangladeshISO(now: Date = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {
    // Fallback to fixed UTC+6 offset
  }
  const bdMs = now.getTime() + 6 * 60 * 60 * 1000;
  return new Date(bdMs).toISOString().split('T')[0];
}

export function isValidIsoDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (y < 2020 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function diffCalendarDaysISO(olderDateISO: string, newerDateISO: string): number {
  const [y1, m1, d1] = olderDateISO.split('-').map(Number);
  const [y2, m2, d2] = newerDateISO.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (24 * 60 * 60 * 1000));
}

export function hasRoleMatch(
  user: { role?: string; roles?: string[]; is_super_admin?: boolean } | undefined,
  allowedRoles: string[]
): boolean {
  if (!user) return false;
  if (user.is_super_admin || user.role === 'super_admin') return true;
  const userRoles = Array.isArray(user.roles) && user.roles.length > 0
    ? user.roles.map(String)
    : user.role
    ? [String(user.role)]
    : [];
  return userRoles.some((r) => allowedRoles.includes(r));
}

export type AttendanceBatchValidationResult =
  | {
      ok: true;
      records: NormalizedAttendanceItem[];
      distinctDates: string[];
      personTypes: Set<'student' | 'teacher' | 'staff'>;
      isBackdateOverride: boolean;
      overrideReason?: string;
      maxDaysOld: number;
    }
  | {
      ok: false;
      status: number;
      error: string;
      requires_backdate_override?: boolean;
      days_old?: number;
    };

export function validateAndNormalizeAttendanceBatch(
  rawBody: unknown,
  options: {
    tenantId: string;
    canWriteStudent: boolean;
    canWriteStaff: boolean;
    canOverrideBackdate: boolean;
    actorUid: string;
    actorName: string;
    actorRole: string;
    todayISO?: string;
  }
): AttendanceBatchValidationResult {
  const isEnvelope =
    rawBody !== null &&
    typeof rawBody === 'object' &&
    !Array.isArray(rawBody) &&
    Array.isArray((rawBody as any).records);

  const rawItems: unknown[] = Array.isArray(rawBody)
    ? rawBody
    : isEnvelope
    ? (rawBody as any).records
    : [];

  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'সংরক্ষণের জন্য কমপক্ষে ১টি বৈধ হাজিরা রেকর্ড প্রদান করতে হবে।',
    };
  }

  if (rawItems.length > MAX_ATTENDANCE_BATCH_SIZE) {
    return {
      ok: false,
      status: 400,
      error: `একবারে সর্বোচ্চ ${MAX_ATTENDANCE_BATCH_SIZE}টি হাজিরা রেকর্ড সংরক্ষণ করা যাবে।`,
    };
  }

  const envelopeOverride = isEnvelope ? Boolean((rawBody as any).backdate_override) : false;
  const envelopeReason = isEnvelope ? String((rawBody as any).override_reason || '').trim().slice(0, 300) : '';
  const todayISO = options.todayISO || getTodayBangladeshISO();
  const nowIso = new Date().toISOString();

  const normalized: NormalizedAttendanceItem[] = [];
  const distinctDatesSet = new Set<string>();
  const personTypes = new Set<'student' | 'teacher' | 'staff'>();
  let requiresBackdateOverride = false;
  let maxDaysOld = 0;
  let effectiveOverrideFlag = envelopeOverride;
  let effectiveOverrideReason = envelopeReason;

  for (let i = 0; i < rawItems.length; i++) {
    const raw = rawItems[i];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, status: 400, error: `রেকর্ড #${i + 1} অবৈধ ফরম্যাটে রয়েছে।` };
    }
    const item = raw as Record<string, any>;

    const personTypeRaw = String(item.person_type || 'student').trim().toLowerCase();
    if (!ALLOWED_PERSON_TYPES.has(personTypeRaw)) {
      return {
        ok: false,
        status: 400,
        error: `রেকর্ড #${i + 1}: অবৈধ সদস্যের ধরন (${personTypeRaw})। কেবল student, teacher বা staff অনুমোদিত।`,
      };
    }
    const personType = personTypeRaw as 'student' | 'teacher' | 'staff';

    if (personType === 'student' && !options.canWriteStudent) {
      return {
        ok: false,
        status: 403,
        error: 'শিক্ষার্থীর হাজিরা সংরক্ষণ বা সংশোধনের অনুমতি আপনার রোলের জন্য অনুমোদিত নয়।',
      };
    }
    if ((personType === 'teacher' || personType === 'staff') && !options.canWriteStaff) {
      return {
        ok: false,
        status: 403,
        error: 'শিক্ষক ও স্টাফদের হাজিরা কেবল অ্যাডমিন, অধ্যক্ষ, উপাধ্যক্ষ ও অফিস স্টাফ সংরক্ষণ করতে পারবেন।',
      };
    }

    const personId = String(
      item.person_id ||
        item.student_id ||
        item.teacher_id ||
        item.staff_id ||
        item.employee_id ||
        ''
    )
      .trim()
      .slice(0, 120);
    if (!personId || !/^[a-zA-Z0-9_.\-@]+$/.test(personId)) {
      return {
        ok: false,
        status: 400,
        error: `রেকর্ড #${i + 1}: বৈধ সদস্যের আইডি (person_id) প্রদান করা আবশ্যক।`,
      };
    }

    const statusRaw = String(item.status || '').trim().toLowerCase();
    if (!ALLOWED_ATTENDANCE_STATUSES.has(statusRaw)) {
      return {
        ok: false,
        status: 400,
        error: `রেকর্ড #${i + 1}: অবৈধ উপস্থিতি স্ট্যাটাস (${statusRaw || 'খালি'})।`,
      };
    }
    const status = statusRaw as 'present' | 'absent' | 'late' | 'leave';

    const dateStr = String(item.date || '').trim().slice(0, 10);
    if (!isValidIsoDateString(dateStr)) {
      return {
        ok: false,
        status: 400,
        error: `রেকর্ড #${i + 1}: অবৈধ তারিখ (${dateStr || 'খালি'})। YYYY-MM-DD ফরম্যাট ব্যবহার করুন।`,
      };
    }

    const daysOld = diffCalendarDaysISO(dateStr, todayISO);
    if (daysOld < 0) {
      return {
        ok: false,
        status: 400,
        error: `ভবিষ্যৎ তারিখে (${dateStr}) হাজিরা প্রদান সম্পূর্ণ নিষিদ্ধ। আজকের তারিখ: ${todayISO}।`,
      };
    }

    if (daysOld > BACKDATE_LOCK_DAYS) {
      requiresBackdateOverride = true;
      if (daysOld > maxDaysOld) maxDaysOld = daysOld;
      if (item.backdate_override === true) effectiveOverrideFlag = true;
      if (!effectiveOverrideReason && typeof item.override_reason === 'string' && item.override_reason.trim()) {
        effectiveOverrideReason = item.override_reason.trim().slice(0, 300);
      }
    }

    const rawId = typeof item.id === 'string' && /^[a-zA-Z0-9_\-:.]{3,128}$/.test(item.id.trim())
      ? item.id.trim()
      : undefined;

    const cleanClassId = typeof item.class_id === 'string' ? item.class_id.trim().slice(0, 80) : undefined;
    const cleanSection = typeof item.section === 'string' ? item.section.trim().slice(0, 40) : undefined;
    const cleanInTime = typeof item.in_time === 'string' ? item.in_time.trim().slice(0, 32) : undefined;
    const cleanOutTime = typeof item.out_time === 'string' ? item.out_time.trim().slice(0, 32) : undefined;
    const cleanRemarks = typeof item.remarks === 'string' ? item.remarks.trim().slice(0, 300) : '';

    personTypes.add(personType);
    distinctDatesSet.add(dateStr);

    normalized.push({
      ...(rawId ? { id: rawId } : {}),
      institution_id: options.tenantId,
      date: dateStr,
      person_id: personId,
      person_type: personType,
      status,
      ...(cleanClassId ? { class_id: cleanClassId } : {}),
      ...(cleanSection ? { section: cleanSection } : {}),
      ...(cleanInTime ? { in_time: cleanInTime } : {}),
      ...(cleanOutTime ? { out_time: cleanOutTime } : {}),
      remarks: cleanRemarks,
      sms_sent: Boolean(item.sms_sent),
      offline_logged: Boolean(item.offline_logged),
      synced_at: nowIso,
      marked_by_uid: options.actorUid,
      marked_by_name: options.actorName,
      marked_by_role: options.actorRole,
      ...(daysOld > BACKDATE_LOCK_DAYS
        ? {
            backdate_override: true,
            override_reason: effectiveOverrideReason,
          }
        : {}),
      updated_at: nowIso,
    });
  }

  if (requiresBackdateOverride) {
    if (!options.canOverrideBackdate) {
      return {
        ok: false,
        status: 403,
        days_old: maxDaysOld,
        error: `${BACKDATE_LOCK_DAYS} দিনের বেশি পুরোনো তারিখের হাজিরা লক করা আছে। কেবল প্রতিষ্ঠান অ্যাডমিন বা অধ্যক্ষ কারণ উল্লেখ করে সংশোধন করতে পারবেন।`,
      };
    }
    if (!effectiveOverrideFlag || effectiveOverrideReason.length < 5) {
      return {
        ok: false,
        status: 409,
        requires_backdate_override: true,
        days_old: maxDaysOld,
        error: `${BACKDATE_LOCK_DAYS} দিনের বেশি পুরোনো তারিখের হাজিরা সংশোধনের জন্য অ্যাডমিন ওভাররাইড নিশ্চিতকরণ ও কমপক্ষে ৫ অক্ষরের কারণ উল্লেখ করা বাধ্যতামূলক।`,
      };
    }
    // Stamp validated override reason onto every backdated item
    for (const rec of normalized) {
      if (diffCalendarDaysISO(rec.date, todayISO) > BACKDATE_LOCK_DAYS) {
        rec.backdate_override = true;
        rec.override_reason = effectiveOverrideReason;
      }
    }
  }

  return {
    ok: true,
    records: normalized,
    distinctDates: Array.from(distinctDatesSet).sort(),
    personTypes,
    isBackdateOverride: requiresBackdateOverride,
    overrideReason: requiresBackdateOverride ? effectiveOverrideReason : undefined,
    maxDaysOld,
  };
}

/**
 * Enforces intra-tenant attendance privacy:
 * - Super admin, Institution Admin, Principal, Vice Principal, Office Staff, Accountant: full tenant attendance
 * - Teacher (student attendance write role): all student attendance + ONLY their own personal attendance
 * - Student / Guardian: strictly own student records
 * - Other non-management staff roles (librarian, hostel_super, admission_officer, etc.): ONLY own personal attendance
 */
export function filterAttendanceRecordsForCaller(
  records: any[],
  params: {
    user?: { role?: string; roles?: string[]; is_super_admin?: boolean; uid?: string };
    allowedStudentIds?: Set<string>;
    allowedSelfEmployeeIds?: Set<string>;
  }
): any[] {
  const list = Array.isArray(records) ? records : [];
  if (!params.user) return [];

  const isStaffViewer = hasRoleMatch(params.user, STAFF_ATTENDANCE_VIEW_ROLES);
  if (isStaffViewer) {
    return list;
  }

  const canViewAllStudents = hasRoleMatch(params.user, STUDENT_ATTENDANCE_WRITE_ROLES);
  const isLearner = hasRoleMatch(params.user, ['student', 'guardian']);

  if (!canViewAllStudents && isLearner) {
    const allowed = params.allowedStudentIds || new Set<string>();
    if (allowed.size === 0) return [];
    return list.filter((a: any) => {
      const meta = a?.metaPayload || {};
      const pType = String(a?.person_type || meta.person_type || 'student').toLowerCase();
      if (pType !== 'student') return false;
      const pid = String(a?.person_id || a?.student_id || a?.studentId || meta.person_id || meta.student_id || '');
      return Boolean(pid && allowed.has(pid));
    });
  }

  const selfIds = params.allowedSelfEmployeeIds || new Set<string>();
  return list.filter((a: any) => {
    const meta = a?.metaPayload || {};
    const pType = String(a?.person_type || meta.person_type || 'student').toLowerCase();
    if (pType === 'student') {
      return canViewAllStudents;
    }
    const pid = String(
      a?.person_id ||
        a?.teacher_id ||
        a?.staff_id ||
        a?.employee_id ||
        a?.studentId ||
        meta.person_id ||
        ''
    );
    return Boolean(pid && selfIds.has(pid));
  });
}

export function collectCallerSelfEmployeeIds(
  callerUid: string,
  rawTeachers: any[],
  rawStaff: any[]
): Set<string> {
  const ids = new Set<string>();
  const cleanUid = String(callerUid || '').trim();
  if (!cleanUid) return ids;
  ids.add(cleanUid);
  const lowerUid = cleanUid.toLowerCase();

  for (const t of rawTeachers || []) {
    const meta = t?.metaPayload || {};
    const candidates = [
      t?.id,
      t?.teacher_id,
      t?.teacherId,
      meta.id,
      meta.teacher_id,
      t?.mobile,
      meta.mobile,
      t?.email,
      meta.email,
    ]
      .filter(Boolean)
      .map((v) => String(v).trim());
    if (candidates.some((c) => c === cleanUid || c.toLowerCase() === lowerUid)) {
      candidates.forEach((c) => ids.add(c));
    }
  }

  for (const st of rawStaff || []) {
    const meta = st?.metaPayload || {};
    const candidates = [
      st?.id,
      st?.staff_id,
      st?.staffId,
      st?.employee_id,
      meta.id,
      meta.staff_id,
      meta.employee_id,
      st?.mobile,
      meta.mobile,
      st?.email,
      meta.email,
    ]
      .filter(Boolean)
      .map((v) => String(v).trim());
    if (candidates.some((c) => c === cleanUid || c.toLowerCase() === lowerUid)) {
      candidates.forEach((c) => ids.add(c));
    }
  }

  return ids;
}

export function verifyAttendanceMembersExist(
  records: NormalizedAttendanceItem[],
  tenantStudents: any[],
  tenantTeachers: any[],
  tenantStaff: any[]
): string | null {
  const studentIdSet = new Set<string>();
  for (const s of tenantStudents || []) {
    const meta = s?.metaPayload || {};
    [s?.id, s?.student_id, s?.studentId, meta.id, meta.student_id]
      .filter(Boolean)
      .forEach((v) => studentIdSet.add(String(v).trim()));
  }

  const teacherIdSet = new Set<string>();
  for (const t of tenantTeachers || []) {
    const meta = t?.metaPayload || {};
    [t?.id, t?.teacher_id, t?.teacherId, meta.id, meta.teacher_id]
      .filter(Boolean)
      .forEach((v) => teacherIdSet.add(String(v).trim()));
  }

  const staffIdSet = new Set<string>();
  for (const st of tenantStaff || []) {
    const meta = st?.metaPayload || {};
    [st?.id, st?.staff_id, st?.staffId, st?.employee_id, meta.id, meta.staff_id, meta.employee_id]
      .filter(Boolean)
      .forEach((v) => staffIdSet.add(String(v).trim()));
  }

  for (const rec of records) {
    if (rec.person_type === 'student' && !studentIdSet.has(rec.person_id)) {
      return `শিক্ষার্থী আইডি (${rec.person_id}) এই প্রতিষ্ঠানের সক্রিয় তালিকায় পাওয়া যায়নি।`;
    }
    if (rec.person_type === 'teacher' && !teacherIdSet.has(rec.person_id)) {
      return `শিক্ষক আইডি (${rec.person_id}) এই প্রতিষ্ঠানের তালিকায় পাওয়া যায়নি।`;
    }
    if (rec.person_type === 'staff' && !staffIdSet.has(rec.person_id)) {
      return `স্টাফ আইডি (${rec.person_id}) এই প্রতিষ্ঠানের তালিকায় পাওয়া যায়নি।`;
    }
  }

  return null;
}

