import {
  INSTITUTION_ADMIN_ROLES,
  DELETE_AUTHORITY_ROLES,
  type AuthRequest,
} from '../middleware/auth.ts';
import { hasRoleMatch } from './attendanceValidators.ts';
import {
  calculateCanonicalSubjectGrade,
  resolveFullMarks,
  resolvePassMarks,
} from '../utils/examGradingEngine.ts';
import { isMadrasaCategory } from '../utils/institutionCategory.ts';

export { isMadrasaCategory };

// Tiered Exam & Result RBAC Policy:
// - Teacher + Controller + Admins: enter/edit marks, remarks, question bank
// - Exam Controller + Admins: create/edit exam schedules, lock marks, manage seating plans
// - Principal / Institution Admin / Super Admin: publish results, unlock with reason, delete exams, execute batch promotions
export const EXAM_MARKS_WRITE_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'exam_controller',
  'teacher',
];

export const EXAM_CONTROLLER_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'exam_controller',
];

export const EXAM_FINAL_AUTHORITY_ROLES = [...DELETE_AUTHORITY_ROLES];

export const ALLOWED_EXAM_STATUSES = new Set([
  'Upcoming',
  'Ongoing',
  'Marks Locked',
  'Published',
]);

export const MIN_UNLOCK_REASON_LENGTH = 8;

export interface TeacherAssignmentScope {
  enforced: boolean;
  assignedClassTokens: Set<string>;
  assignedSubjectTokens: Set<string>;
}

const normalizeScopeToken = (val: unknown): string => String(val || '').trim().toLowerCase();

/**
 * Resolves class/subject assignment scope for a regular `teacher` caller.
 * - Exam Controllers / Principals / Institution Admins / Super Admins are unrestricted.
 * - If a teacher has assigned_classes or assigned_subjects configured, enforces them.
 * - If neither is configured on the teacher profile, allows all classes/subjects for backward compatibility.
 */
export function resolveTeacherAssignmentScope(params: {
  user: AuthRequest['user'];
  tenantTeachers: any[];
  tenantClasses?: any[];
  tenantSubjects?: any[];
}): TeacherAssignmentScope {
  const { user, tenantTeachers, tenantClasses = [], tenantSubjects = [] } = params;
  const empty: TeacherAssignmentScope = {
    enforced: false,
    assignedClassTokens: new Set(),
    assignedSubjectTokens: new Set(),
  };

  if (!user || user.is_super_admin || hasRoleMatch(user, EXAM_CONTROLLER_ROLES)) {
    return empty;
  }

  const uidCandidates = new Set(
    [user.uid, (user as any).email, (user as any).username, (user as any).teacher_id]
      .filter(Boolean)
      .map(normalizeScopeToken)
  );
  if (uidCandidates.size === 0) return empty;

  const matchedTeacher = (tenantTeachers || []).find((t: any) => {
    const meta = t?.metaPayload && typeof t.metaPayload === 'object' ? t.metaPayload : {};
    const keys = [
      t?.id,
      t?.teacher_id,
      t?.teacherId,
      t?.email,
      t?.mobile,
      meta.id,
      meta.teacher_id,
      meta.email,
      meta.mobile,
      meta.uid,
    ]
      .filter(Boolean)
      .map(normalizeScopeToken);
    return keys.some((k) => uidCandidates.has(k));
  });

  if (!matchedTeacher) return empty;
  const meta = matchedTeacher?.metaPayload && typeof matchedTeacher.metaPayload === 'object'
    ? matchedTeacher.metaPayload
    : {};
  const rawClasses: string[] = Array.isArray(matchedTeacher.assigned_classes)
    ? matchedTeacher.assigned_classes
    : Array.isArray(meta.assigned_classes)
    ? meta.assigned_classes
    : [];
  const rawSubjects: string[] = Array.isArray(matchedTeacher.assigned_subjects)
    ? matchedTeacher.assigned_subjects
    : Array.isArray(meta.assigned_subjects)
    ? meta.assigned_subjects
    : [];

  const assignedClassTokens = new Set<string>();
  rawClasses.map(normalizeScopeToken).filter(Boolean).forEach((tok) => {
    assignedClassTokens.add(tok);
    for (const cls of tenantClasses) {
      const clsTokens = [cls?.id, cls?.name, cls?.name_bn, cls?.name_en].map(normalizeScopeToken).filter(Boolean);
      if (clsTokens.includes(tok)) {
        clsTokens.forEach((ct) => assignedClassTokens.add(ct));
      }
    }
  });

  const assignedSubjectTokens = new Set<string>();
  rawSubjects.map(normalizeScopeToken).filter(Boolean).forEach((tok) => {
    assignedSubjectTokens.add(tok);
    for (const sub of tenantSubjects) {
      const subTokens = [sub?.id, sub?.code, sub?.name_bn, sub?.name_en].map(normalizeScopeToken).filter(Boolean);
      if (subTokens.includes(tok)) {
        subTokens.forEach((st) => assignedSubjectTokens.add(st));
      }
    }
  });

  const enforced = assignedClassTokens.size > 0 || assignedSubjectTokens.size > 0;
  return { enforced, assignedClassTokens, assignedSubjectTokens };
}

export function isClassAllowedForTeacher(
  scope: TeacherAssignmentScope | undefined,
  classId: string,
  classObj?: any
): boolean {
  if (!scope || !scope.enforced || scope.assignedClassTokens.size === 0) return true;
  const candidates = [classId, classObj?.id, classObj?.name, classObj?.name_bn, classObj?.name_en]
    .map(normalizeScopeToken)
    .filter(Boolean);
  return candidates.some((c) => scope.assignedClassTokens.has(c));
}

export function isSubjectAllowedForTeacher(
  scope: TeacherAssignmentScope | undefined,
  subjectId: string,
  subjectObj?: any,
  subjectNameFallback?: string
): boolean {
  if (!scope || !scope.enforced || scope.assignedSubjectTokens.size === 0) return true;
  const candidates = [
    subjectId,
    subjectNameFallback,
    subjectObj?.id,
    subjectObj?.code,
    subjectObj?.name_bn,
    subjectObj?.name_en,
  ]
    .map(normalizeScopeToken)
    .filter(Boolean);
  return candidates.some((c) => scope.assignedSubjectTokens.has(c));
}

export function normalizeExamRecord(raw: any, tenantId: string): any {
  const meta = raw?.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
  const id = String(raw?.examId || meta.id || raw?.id || '');
  const status = String(meta.status || raw?.status || 'Upcoming');
  const approved = Boolean(meta.approved_by_principal ?? raw?.approved_by_principal ?? status === 'Published');
  return {
    ...meta,
    ...raw,
    id,
    examId: id,
    institution_id: tenantId,
    title: String(raw?.title || meta.title || meta.title_bn || 'সাময়িক পরীক্ষা'),
    title_bn: String(meta.title_bn || raw?.title_bn || raw?.title || 'সাময়িক পরীক্ষা'),
    status,
    approved_by_principal: approved,
  };
}

export function isExamPublishedRecord(exam: any): boolean {
  if (!exam) return false;
  const status = String(exam.metaPayload?.status || exam.status || '').trim();
  const approved = Boolean(exam.metaPayload?.approved_by_principal ?? exam.approved_by_principal);
  return status === 'Published' || approved;
}

export function isExamLockedOrPublishedRecord(exam: any): boolean {
  if (!exam) return false;
  const status = String(exam.metaPayload?.status || exam.status || '').trim();
  return status === 'Marks Locked' || status === 'Published' || isExamPublishedRecord(exam);
}

const EXAM_DANGEROUS_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'metaPayload',
  'institution_id',
  'institutionId',
  'published_by',
  'published_at',
  'locked_by',
  'locked_at',
  'unlock_history',
  'last_unlock_reason',
  'last_unlocked_at',
  'last_unlocked_by',
  'created_by_uid',
]);

function stripExamDangerousFields(raw: any): Record<string, any> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean: Record<string, any> = {};
  for (const key of Object.keys(raw)) {
    if (EXAM_DANGEROUS_KEYS.has(key)) continue;
    const val = raw[key];
    if (typeof val === 'string') {
      clean[key] = val.slice(0, 1000);
    } else {
      clean[key] = val;
    }
  }
  return clean;
}

export function validateExamCreatePayload(
  body: any,
  user: AuthRequest['user'],
  tenantId: string,
  options?: { preserveAuditMetadata?: boolean }
): { ok: true; payload: any } | { ok: false; status: number; error: string } {
  const titleBn = String(body?.title_bn || '').trim().slice(0, 200);
  const titleEn = String(body?.title || '').trim().slice(0, 200);
  if (!titleBn && !titleEn) {
    return { ok: false, status: 400, error: 'পরীক্ষার শিরোনাম প্রদান করা আবশ্যক।' };
  }

  const startDate = body?.start_date ? String(body.start_date).trim() : '';
  const endDate = body?.end_date ? String(body.end_date).trim() : '';
  if (
    /^\d{4}-\d{2}-\d{2}$/.test(startDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(endDate) &&
    startDate > endDate
  ) {
    return {
      ok: false,
      status: 400,
      error: 'পরীক্ষার শেষ তারিখ শুরুর তারিখের আগে হতে পারবে না।',
    };
  }

  const requestedStatus = String(body?.status || 'Upcoming').trim();
  if (!ALLOWED_EXAM_STATUSES.has(requestedStatus)) {
    return { ok: false, status: 400, error: 'পরীক্ষার স্ট্যাটাস সঠিক নয়।' };
  }

  const isFinalAuthority = hasRoleMatch(user, EXAM_FINAL_AUTHORITY_ROLES);
  if ((requestedStatus === 'Published' || body?.approved_by_principal === true) && !isFinalAuthority) {
    return {
      ok: false,
      status: 403,
      error: 'শুধুমাত্র অধ্যক্ষ, প্রতিষ্ঠান অ্যাডমিন অথবা সুপার অ্যাডমিন সরাসরি প্রকাশিত (Published) পরীক্ষা তৈরি করতে পারবেন।',
    };
  }

  const safeStatus = requestedStatus === 'Published' && isFinalAuthority ? 'Published' : requestedStatus;
  const safeApproved = safeStatus === 'Published' && isFinalAuthority;
  const cleanBody = stripExamDangerousFields(body);

  const preservedAuditMeta: Record<string, any> = {};
  if (options?.preserveAuditMetadata && isFinalAuthority && body && typeof body === 'object') {
    if (Array.isArray(body.unlock_history)) {
      preservedAuditMeta.unlock_history = body.unlock_history.slice(-25);
    }
    for (const field of [
      'published_at',
      'published_by',
      'locked_at',
      'locked_by',
      'last_unlocked_at',
      'last_unlocked_by',
      'last_unlock_reason',
    ]) {
      if (typeof body[field] === 'string' && body[field].trim()) {
        preservedAuditMeta[field] = body[field].trim().slice(0, 400);
      }
    }
  }

  return {
    ok: true,
    payload: {
      ...cleanBody,
      ...preservedAuditMeta,
      title: titleEn || titleBn,
      title_bn: titleBn || titleEn,
      status: safeStatus,
      approved_by_principal: safeApproved,
      institution_id: tenantId,
      created_by_uid: String(user?.uid || 'unknown'),
      created_at:
        options?.preserveAuditMetadata && typeof body?.created_at === 'string' && body.created_at.trim()
          ? body.created_at.trim()
          : new Date().toISOString(),
    },
  };
}

export function validateExamUpdateTransition(params: {
  existing: any;
  body: any;
  user: AuthRequest['user'];
}):
  | {
      ok: true;
      patch: any;
      actionTag: string;
      auditAction: 'UPDATE' | 'APPROVE' | 'OVERRIDE';
      auditSeverity: 'info' | 'high';
      auditDetails: string;
    }
  | { ok: false; status: number; error: string } {
  const { existing, body, user } = params;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, status: 400, error: 'হালনাগাদের তথ্য সঠিক নয়।' };
  }

  const prevStatus = String(existing.metaPayload?.status || existing.status || 'Upcoming');
  const prevApproved = Boolean(
    existing.metaPayload?.approved_by_principal ?? existing.approved_by_principal ?? prevStatus === 'Published'
  );
  const nextStatus = body.status !== undefined ? String(body.status).trim() : prevStatus;

  if (!ALLOWED_EXAM_STATUSES.has(nextStatus)) {
    return { ok: false, status: 400, error: 'অবৈধ পরীক্ষার স্ট্যাটাস প্রদান করা হয়েছে।' };
  }

  const startDate = String(body.start_date ?? existing.start_date ?? '').trim();
  const endDate = String(body.end_date ?? existing.end_date ?? '').trim();
  if (
    /^\d{4}-\d{2}-\d{2}$/.test(startDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(endDate) &&
    startDate > endDate
  ) {
    return {
      ok: false,
      status: 400,
      error: 'পরীক্ষার শেষ তারিখ শুরুর তারিখের আগে হতে পারবে না।',
    };
  }

  const isFinalAuthority = hasRoleMatch(user, EXAM_FINAL_AUTHORITY_ROLES);
  const isController = hasRoleMatch(user, EXAM_CONTROLLER_ROLES);
  const examLabel = String(body.title_bn || existing.title_bn || existing.title || existing.id);

  if (prevStatus === 'Published' && nextStatus === 'Marks Locked') {
    return {
      ok: false,
      status: 409,
      error: 'প্রকাশিত পরীক্ষাকে সরাসরি লকড অবস্থায় নেওয়া যাবে না। পরিবর্তন করতে চাইলে সুনির্দিষ্ট কারণসহ ফলাফল আনলক করুন।',
    };
  }

  const isPublishing =
    (nextStatus === 'Published' && prevStatus !== 'Published') ||
    (body.approved_by_principal === true && !prevApproved);

  const isUnlocking =
    ((prevStatus === 'Marks Locked' || prevStatus === 'Published' || prevApproved) &&
      (nextStatus === 'Ongoing' || nextStatus === 'Upcoming')) ||
    (prevApproved && body.approved_by_principal === false);

  const isLocking =
    nextStatus === 'Marks Locked' && prevStatus !== 'Marks Locked' && prevStatus !== 'Published';

  // Strip untrusted approval/audit/prototype fields from raw body before applying validated patch
  const sanitizedPatch: any = stripExamDangerousFields(body);

  const nowIso = new Date().toISOString();
  const actorUid = String(user?.uid || 'unknown');
  const actorName = String(user?.name || actorUid);
  const actorRole = String(user?.role || 'staff');

  if (isPublishing) {
    if (!isFinalAuthority) {
      return {
        ok: false,
        status: 403,
        error: 'শুধুমাত্র অধ্যক্ষ, প্রতিষ্ঠান অ্যাডমিন বা সুপার অ্যাডমিন পরীক্ষার ফলাফল চূড়ান্ত অনুমোদন ও প্রকাশ করতে পারবেন।',
      };
    }
    sanitizedPatch.status = 'Published';
    sanitizedPatch.approved_by_principal = true;
    sanitizedPatch.published_at = nowIso;
    sanitizedPatch.published_by = actorUid;
    return {
      ok: true,
      patch: sanitizedPatch,
      actionTag: 'EXAM_PUBLISHED',
      auditAction: 'APPROVE',
      auditSeverity: 'high',
      auditDetails: `পরীক্ষার ফলাফল চূড়ান্ত অনুমোদন ও প্রকাশ করা হয়েছে: ${examLabel} (পূর্ববর্তী অবস্থা: ${prevStatus})।`,
    };
  }

  if (isUnlocking) {
    if (!isFinalAuthority) {
      return {
        ok: false,
        status: 403,
        error: 'শুধুমাত্র অধ্যক্ষ, প্রতিষ্ঠান অ্যাডমিন বা সুপার অ্যাডমিন লকড বা প্রকাশিত ফলাফল আনলক করতে পারবেন।',
      };
    }
    const unlockReason = String(body.unlock_reason || body.reason || '').trim();
    if (unlockReason.length < MIN_UNLOCK_REASON_LENGTH) {
      return {
        ok: false,
        status: 400,
        error: `ফলাফল আনলক করতে ন্যূনতম ${MIN_UNLOCK_REASON_LENGTH} অক্ষরের সুনির্দিষ্ট কারণ উল্লেখ করা বাধ্যতামূলক।`,
      };
    }
    const existingHistory = Array.isArray(existing.metaPayload?.unlock_history || existing.unlock_history)
      ? [...(existing.metaPayload?.unlock_history || existing.unlock_history)]
      : [];
    existingHistory.unshift({
      unlocked_at: nowIso,
      unlocked_by_uid: actorUid,
      unlocked_by_name: actorName,
      unlocked_by_role: actorRole,
      previous_status: prevStatus,
      reason: unlockReason,
    });
    sanitizedPatch.status = nextStatus === 'Upcoming' ? 'Upcoming' : 'Ongoing';
    sanitizedPatch.approved_by_principal = false;
    sanitizedPatch.last_unlock_reason = unlockReason;
    sanitizedPatch.last_unlocked_at = nowIso;
    sanitizedPatch.last_unlocked_by = actorUid;
    sanitizedPatch.unlock_history = existingHistory.slice(0, 50);
    return {
      ok: true,
      patch: sanitizedPatch,
      actionTag: 'EXAM_UNLOCKED',
      auditAction: 'OVERRIDE',
      auditSeverity: 'high',
      auditDetails: `পরীক্ষার ফলাফল আনলক করা হয়েছে: ${examLabel} (${prevStatus} → ${sanitizedPatch.status})। বাধ্যতামূলক কারণ: ${unlockReason}`,
    };
  }

  if (isLocking) {
    if (!isController) {
      return {
        ok: false,
        status: 403,
        error: 'শুধুমাত্র পরীক্ষা নিয়ন্ত্রক বা প্রশাসনিক কর্মকর্তারা নম্বর এন্ট্রি লক করতে পারবেন।',
      };
    }
    sanitizedPatch.status = 'Marks Locked';
    sanitizedPatch.approved_by_principal = false;
    sanitizedPatch.locked_at = nowIso;
    sanitizedPatch.locked_by = actorUid;
    return {
      ok: true,
      patch: sanitizedPatch,
      actionTag: 'EXAM_LOCKED',
      auditAction: 'UPDATE',
      auditSeverity: 'info',
      auditDetails: `পরীক্ষার নম্বর এন্ট্রি লক করা হয়েছে: ${examLabel}।`,
    };
  }

  // Regular metadata update
  if (!isController) {
    return {
      ok: false,
      status: 403,
      error: 'পরীক্ষার তথ্য ও সময়সূচি সম্পাদনার অনুমতি শুধুমাত্র পরীক্ষা নিয়ন্ত্রক বা অ্যাডমিনের রয়েছে।',
    };
  }
  if (prevStatus === 'Published' && !isFinalAuthority) {
    return {
      ok: false,
      status: 409,
      error: 'প্রকাশিত পরীক্ষার তথ্য পরিবর্তন করতে আগে অধ্যক্ষের অনুমোদনে আনলক করুন।',
    };
  }
  sanitizedPatch.status = prevStatus;
  sanitizedPatch.approved_by_principal = prevApproved;

  return {
    ok: true,
    patch: sanitizedPatch,
    actionTag: 'EXAM_UPDATED',
    auditAction: 'UPDATE',
    auditSeverity: 'info',
    auditDetails: `পরীক্ষার সময়সূচি ও তথ্য হালনাগাদ করা হয়েছে: ${examLabel}।`,
  };
}

function buildTenantExamMarkLookups(
  tenantExams: any[],
  tenantStudents: any[],
  tenantSubjects: any[]
) {
  const examById = new Map<string, any>();
  (tenantExams || []).forEach((ex: any) => {
    const candidates = [ex?.examId, ex?.metaPayload?.id, ex?.id]
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
      .map((v) => String(v).trim());
    candidates.forEach((cid) => examById.set(cid, ex));
  });

  // Build lookup map of valid tenant students across numeric PK, stable string metaPayload.id, student_id code, and legacy code
  const studentByKey = new Map<string, any>();
  (tenantStudents || []).forEach((s: any) => {
    const numId = s?.id !== undefined && s?.id !== null ? String(s.id).trim() : '';
    const metaId = String(s?.metaPayload?.id || '').trim();
    const code = String(s?.student_id || s?.studentId || s?.metaPayload?.student_id || '').trim();
    const legacyCode = String(s?.metaPayload?.legacy_student_id || s?.legacy_student_id || '').trim();
    if (numId) studentByKey.set(numId, s);
    if (metaId) studentByKey.set(metaId, s);
    if (code) studentByKey.set(code, s);
    if (legacyCode) studentByKey.set(legacyCode, s);
  });

  const subjectById = new Map<string, any>();
  (tenantSubjects || []).forEach((sub: any) => {
    if (sub?.id) subjectById.set(String(sub.id), sub);
  });

  return { examById, studentByKey, subjectById };
}

export function validateAndRecalculateMarksBatch(params: {
  items: any[];
  tenantId: string;
  tenantExams: any[];
  tenantStudents: any[];
  tenantSubjects: any[];
  tenantClasses?: any[];
  existingExamMarks?: any[];
  isMadrasa: boolean;
  actorUid: string;
  actorRole: string;
  teacherScope?: TeacherAssignmentScope;
  bypassLockCheck?: boolean;
}):
  | { ok: true; items: any[]; examIds: string[] }
  | { ok: false; status: number; error: string } {
  const {
    items,
    tenantId,
    tenantExams,
    tenantStudents,
    tenantSubjects,
    tenantClasses = [],
    existingExamMarks = [],
    isMadrasa,
    actorUid,
    actorRole,
    teacherScope,
    bypassLockCheck = false,
  } = params;

  if (!Array.isArray(items) || items.length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'সংরক্ষণের জন্য অন্তত একটি শিক্ষার্থীর নম্বর প্রদান করুন।',
    };
  }
  if (items.length > 500) {
    return {
      ok: false,
      status: 400,
      error: 'একবারে সর্বোচ্চ ৫০০টি নম্বর রেকর্ড সংরক্ষণ করা যাবে।',
    };
  }

  const { examById, studentByKey, subjectById } = buildTenantExamMarkLookups(
    tenantExams,
    tenantStudents,
    tenantSubjects
  );

  const validClassIds = new Set<string>(
    (tenantClasses || [])
      .map((c: any) => String(c?.id || '').trim())
      .filter(Boolean)
  );
  const historicalClassByExamStudent = new Map<string, Set<string>>();
  (existingExamMarks || []).forEach((em: any) => {
    const emExamId = String(em?.examId || em?.exam_id || em?.metaPayload?.exam_id || '').trim();
    const emClassId = String(em?.class_id || em?.metaPayload?.class_id || '').trim();
    if (!emExamId || !emClassId) return;
    const sidCandidates = [
      em?.studentId,
      em?.student_id,
      em?.student_record_id,
      em?.metaPayload?.student_id,
      em?.metaPayload?.student_record_id,
    ]
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
      .map((v) => String(v).trim());
    sidCandidates.forEach((sid) => {
      const key = `${emExamId}|${sid}`;
      const set = historicalClassByExamStudent.get(key) || new Set<string>();
      set.add(emClassId);
      historicalClassByExamStudent.set(key, set);
    });
  });

  const examIds = new Set<string>();
  const recalculated: any[] = [];
  const nowIso = new Date().toISOString();

  for (const raw of items) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, status: 400, error: 'অবৈধ নম্বর ডেটা ফরম্যাট।' };
    }
    const examId = String(raw.exam_id || raw.examId || '').trim();
    if (!examId) {
      return { ok: false, status: 400, error: 'প্রতিটি নম্বরের সাথে বৈধ পরীক্ষার আইডি থাকা আবশ্যক।' };
    }
    const targetExam = examById.get(examId);
    if (!targetExam) {
      return {
        ok: false,
        status: 404,
        error: `সংশ্লিষ্ট পরীক্ষা (${examId}) এই প্রতিষ্ঠানে পাওয়া যায়নি।`,
      };
    }
    if (!bypassLockCheck && isExamLockedOrPublishedRecord(targetExam)) {
      return {
        ok: false,
        status: 409,
        error: 'এই পরীক্ষার ফলাফল লকড বা প্রকাশিত আছে। নম্বর পরিবর্তনের আগে পরীক্ষাটি আনলক করুন।',
      };
    }
    const canonicalExamId = String(
      targetExam?.examId || targetExam?.metaPayload?.id || examId
    ).trim();
    examIds.add(canonicalExamId);

    const rawSid = String(raw.student_id || raw.studentId || '').trim();
    const rawRecId = String(raw.student_record_id || raw.alt_student_id || '').trim();
    const matchedStudent = (rawRecId && studentByKey.get(rawRecId)) || (rawSid && studentByKey.get(rawSid));
    if (!matchedStudent && studentByKey.size > 0) {
      return {
        ok: false,
        status: 400,
        error: `শিক্ষার্থী (${rawSid || rawRecId || 'অজানা'}) এই প্রতিষ্ঠানের বৈধ তালিকাভুক্ত নয়।`,
      };
    }

    const subjectId = String(raw.subject_id || raw.subjectId || '').trim();
    if (!subjectId) {
      return { ok: false, status: 400, error: 'প্রতিটি নম্বরের সাথে বৈধ বিষয়ের আইডি থাকা আবশ্যক।' };
    }
    const subjectMeta = subjectById.get(subjectId);

    const rawClassId = String(raw.class_id || '').trim();
    const currentStudentClassId = String(
      matchedStudent?.class_id || matchedStudent?.metaPayload?.class_id || ''
    ).trim();
    const studentLookupKeys = [
      rawSid,
      rawRecId,
      matchedStudent?.student_id,
      matchedStudent?.studentId,
      matchedStudent?.metaPayload?.student_id,
      matchedStudent?.metaPayload?.id,
      matchedStudent?.id !== undefined && matchedStudent?.id !== null ? String(matchedStudent.id) : '',
    ]
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
      .map((v) => String(v).trim());
    const historicalClasses = new Set<string>();
    for (const sk of studentLookupKeys) {
      const foundSet =
        historicalClassByExamStudent.get(`${canonicalExamId}|${sk}`) ||
        historicalClassByExamStudent.get(`${examId}|${sk}`);
      if (foundSet) foundSet.forEach((cid) => historicalClasses.add(cid));
    }

    let authoritativeClassId = currentStudentClassId || rawClassId;
    if (rawClassId && historicalClasses.has(rawClassId)) {
      authoritativeClassId = rawClassId;
    } else if (historicalClasses.size === 1) {
      authoritativeClassId = Array.from(historicalClasses)[0];
    } else if (
      rawClassId &&
      validClassIds.has(rawClassId) &&
      subjectMeta?.class_id &&
      subjectMeta.class_id !== 'all' &&
      String(subjectMeta.class_id) === rawClassId
    ) {
      authoritativeClassId = rawClassId;
    }

    if (teacherScope?.enforced) {
      const classObj = tenantClasses.find((c: any) => String(c?.id) === authoritativeClassId);
      const hasClassRestriction = teacherScope.assignedClassTokens.size > 0;
      if (
        hasClassRestriction &&
        (!authoritativeClassId || !isClassAllowedForTeacher(teacherScope, authoritativeClassId, classObj))
      ) {
        return {
          ok: false,
          status: 403,
          error: 'আপনি কেবল আপনার অ্যাসাইন্ড শ্রেণির শিক্ষার্থীদের নম্বর এন্ট্রি করতে পারবেন।',
        };
      }
      if (!isSubjectAllowedForTeacher(teacherScope, subjectId, subjectMeta, raw.subject_name)) {
        return {
          ok: false,
          status: 403,
          error: 'আপনি কেবল আপনার অ্যাসাইন্ড বিষয়ের নম্বর এন্ট্রি করতে পারবেন।',
        };
      }
    }

    const fullMarks = resolveFullMarks(subjectMeta, raw, 100);
    const passMarks = resolvePassMarks(fullMarks, subjectMeta?.pass_marks, raw.pass_marks);

    const isAbsent = Boolean(raw.is_absent);
    const written = isAbsent ? 0 : Number(raw.written_marks ?? 0);
    const viva = isAbsent ? 0 : Number(raw.viva_or_practical ?? raw.practical_marks ?? 0);
    const mcq = isAbsent ? 0 : Number(raw.mcq_marks ?? 0);

    if (!Number.isFinite(written) || !Number.isFinite(viva) || !Number.isFinite(mcq)) {
      return {
        ok: false,
        status: 400,
        error: 'অবৈধ সংখ্যা ফরম্যাট পাওয়া গেছে। অনুগ্রহ করে সঠিক নম্বর প্রদান করুন।',
      };
    }
    if (written < 0 || viva < 0 || mcq < 0) {
      return {
        ok: false,
        status: 400,
        error: 'পরীক্ষার নম্বর ঋণাত্মক (০-এর কম) হতে পারবে না।',
      };
    }

    // Authoritative sum from components when written/viva/mcq provided, else direct obtained_marks
    const hasComponentMarks =
      raw.written_marks !== undefined ||
      raw.viva_or_practical !== undefined ||
      raw.practical_marks !== undefined ||
      raw.mcq_marks !== undefined;
    const rawDirect = Number(raw.obtained_marks ?? raw.total_marks ?? raw.marks ?? 0);
    if (!Number.isFinite(rawDirect) || rawDirect < 0) {
      return {
        ok: false,
        status: 400,
        error: 'প্রাপ্ত নম্বর সঠিক নয়।',
      };
    }

    const obtained = isAbsent
      ? 0
      : Math.round((hasComponentMarks ? written + viva + mcq : rawDirect) * 100) / 100;

    if (!isAbsent && obtained > fullMarks) {
      return {
        ok: false,
        status: 400,
        error: `প্রাপ্ত নম্বর (${obtained}) বিষয়ের পূর্ণমান (${fullMarks}) অতিক্রম করতে পারবে না।`,
      };
    }

    const gradeEval = calculateCanonicalSubjectGrade({
      obtained,
      fullMarks,
      passMarks,
      isAbsent,
      isMadrasa,
    });

    const canonicalStudentCode =
      matchedStudent?.student_id ||
      matchedStudent?.studentId ||
      matchedStudent?.metaPayload?.student_id ||
      rawSid ||
      rawRecId;
    const canonicalRecordId = String(
      matchedStudent?.metaPayload?.id || rawRecId || matchedStudent?.id || rawSid
    );

    recalculated.push({
      ...raw,
      id: raw.id || `mrk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      institution_id: tenantId,
      exam_id: canonicalExamId,
      student_id: String(canonicalStudentCode),
      student_record_id: canonicalRecordId,
      student_name:
        matchedStudent?.name_bn ||
        matchedStudent?.metaPayload?.name_bn ||
        raw.student_name ||
        'শিক্ষার্থী',
      roll_no:
        matchedStudent?.roll_no ||
        matchedStudent?.metaPayload?.roll_no ||
        raw.roll_no ||
        '',
      class_id: authoritativeClassId,
      subject_id: subjectId,
      subject_name:
        subjectMeta?.name_bn ||
        subjectMeta?.name_en ||
        raw.subject_name ||
        'বিষয়',
      written_marks: Math.round(written * 100) / 100,
      viva_or_practical: Math.round(viva * 100) / 100,
      mcq_marks: Math.round(mcq * 100) / 100,
      marks: obtained,
      total_marks: obtained,
      obtained_marks: obtained,
      full_marks: fullMarks,
      max_marks: fullMarks,
      pass_marks: passMarks,
      grade: gradeEval.grade,
      letter_grade: gradeEval.letter,
      gpa: gradeEval.gpa,
      is_absent: isAbsent,
      is_locked: false,
      updated_by_uid: actorUid,
      updated_by_role: actorRole,
      updated_at: nowIso,
    });
  }

  return { ok: true, items: recalculated, examIds: Array.from(examIds) };
}

export interface ValidatedMarkDeleteTarget {
  exam_id: string;
  subject_id: string;
  student_id: string;
  student_record_id?: string;
  alt_student_id?: string;
}

export function validateMarksDeleteBatch(params: {
  items: any[];
  tenantExams: any[];
  tenantStudents: any[];
  tenantSubjects: any[];
  tenantClasses?: any[];
  existingExamMarks?: any[];
  teacherScope?: TeacherAssignmentScope;
}):
  | { ok: true; targets: ValidatedMarkDeleteTarget[]; examIds: string[] }
  | { ok: false; status: number; error: string } {
  const {
    items,
    tenantExams,
    tenantStudents,
    tenantSubjects,
    tenantClasses = [],
    existingExamMarks = [],
    teacherScope,
  } = params;

  if (!Array.isArray(items) || items.length === 0) {
    return {
      ok: false,
      status: 400,
      error: 'মুছে ফেলার জন্য অন্তত একটি নম্বর রেকর্ড নির্বাচন করুন।',
    };
  }
  if (items.length > 500) {
    return {
      ok: false,
      status: 400,
      error: 'একবারে সর্বোচ্চ ৫০০টি নম্বর রেকর্ড মোছা যাবে।',
    };
  }

  const { examById, studentByKey, subjectById } = buildTenantExamMarkLookups(
    tenantExams,
    tenantStudents,
    tenantSubjects
  );

  const targets: ValidatedMarkDeleteTarget[] = [];
  const touchedExamIds = new Set<string>();

  for (const raw of items) {
    if (!raw || typeof raw !== 'object') {
      return { ok: false, status: 400, error: 'অবৈধ নম্বর ডেটা ফরম্যাট।' };
    }
    const examId = String(raw.exam_id || raw.examId || '').trim();
    const subjectId = String(raw.subject_id || raw.subjectId || '').trim();
    const rawSid = String(raw.student_id || raw.studentId || '').trim();
    const rawRecId = String(raw.student_record_id || raw.alt_student_id || '').trim();
    if (!examId || !subjectId || (!rawSid && !rawRecId)) {
      return {
        ok: false,
        status: 400,
        error: 'নম্বর মোছার জন্য পরীক্ষা, বিষয় ও শিক্ষার্থীর আইডি আবশ্যক।',
      };
    }
    const targetExam = examById.get(examId);
    if (!targetExam) {
      return {
        ok: false,
        status: 404,
        error: `সংশ্লিষ্ট পরীক্ষা (${examId}) এই প্রতিষ্ঠানে পাওয়া যায়নি।`,
      };
    }
    if (isExamLockedOrPublishedRecord(targetExam)) {
      return {
        ok: false,
        status: 409,
        error: 'এই পরীক্ষার ফলাফল লকড বা প্রকাশিত আছে। নম্বর মোছার আগে পরীক্ষাটি আনলক করুন।',
      };
    }
    const canonicalExamId = String(
      targetExam?.examId || targetExam?.metaPayload?.id || examId
    ).trim();
    touchedExamIds.add(canonicalExamId);

    const matchedStudent =
      (rawRecId && studentByKey.get(rawRecId)) || (rawSid && studentByKey.get(rawSid));
    const subjectMeta = subjectById.get(subjectId);

    if (teacherScope?.enforced) {
      const matchedExisting = (existingExamMarks || []).find((m: any) => {
        const mEx = String(m?.examId || m?.exam_id || m?.metaPayload?.exam_id || '').trim();
        const mSub = String(m?.subjectId || m?.subject_id || m?.metaPayload?.subject_id || '').trim();
        if ((mEx !== canonicalExamId && mEx !== examId) || mSub !== subjectId) return false;
        const mSids = [
          m?.studentId,
          m?.student_id,
          m?.student_record_id,
          m?.metaPayload?.student_id,
          m?.metaPayload?.student_record_id,
        ]
          .filter(Boolean)
          .map(String);
        return mSids.includes(rawSid) || (Boolean(rawRecId) && mSids.includes(rawRecId));
      });
      const targetClassId = String(
        matchedExisting?.class_id ||
          matchedExisting?.metaPayload?.class_id ||
          raw.class_id ||
          matchedStudent?.class_id ||
          matchedStudent?.metaPayload?.class_id ||
          ''
      ).trim();
      const classObj = tenantClasses.find((c: any) => String(c?.id) === targetClassId);
      if (
        teacherScope.assignedClassTokens.size > 0 &&
        (!targetClassId || !isClassAllowedForTeacher(teacherScope, targetClassId, classObj))
      ) {
        return {
          ok: false,
          status: 403,
          error: 'আপনি কেবল আপনার অ্যাসাইন্ড শ্রেণির নম্বর পরিবর্তন বা মুছতে পারবেন।',
        };
      }
      if (!isSubjectAllowedForTeacher(teacherScope, subjectId, subjectMeta, raw.subject_name)) {
        return {
          ok: false,
          status: 403,
          error: 'আপনি কেবল আপনার অ্যাসাইন্ড বিষয়ের নম্বর পরিবর্তন বা মুছতে পারবেন।',
        };
      }
    }

    const canonicalSid = String(
      matchedStudent?.student_id ||
        matchedStudent?.studentId ||
        matchedStudent?.metaPayload?.student_id ||
        rawSid ||
        rawRecId
    );
    const canonicalRecId = String(
      matchedStudent?.metaPayload?.id || rawRecId || matchedStudent?.id || ''
    );

    targets.push({
      exam_id: canonicalExamId,
      subject_id: subjectId,
      student_id: canonicalSid,
      ...(canonicalRecId ? { student_record_id: canonicalRecId } : {}),
      ...(rawSid && rawSid !== canonicalSid ? { alt_student_id: rawSid } : {}),
    });
    if (examId !== canonicalExamId) {
      targets.push({
        exam_id: examId,
        subject_id: subjectId,
        student_id: canonicalSid,
        ...(canonicalRecId ? { student_record_id: canonicalRecId } : {}),
      });
    }
  }

  return { ok: true, targets, examIds: Array.from(touchedExamIds) };
}

const ALLOWED_Q_TYPES = new Set(['CQ', 'MCQ', 'Short', 'Tahfiz', 'Descriptive']);

export function sanitizeCustomQuestionItem(raw: any, tenantId: string): Record<string, any> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const qType = ALLOWED_Q_TYPES.has(String(raw.type || '')) ? String(raw.type) : 'CQ';
  const questionText = String(raw.question_text || '').trim().slice(0, 2000);
  if (!questionText) return null;
  const parsedMarks = Number(raw.marks);
  const safeMarks = Number.isFinite(parsedMarks) && parsedMarks > 0 ? Math.min(200, parsedMarks) : 10;

  return {
    id: String(raw.id || `qb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`).slice(0, 80),
    institution_id: tenantId,
    class_id: String(raw.class_id || '').trim().slice(0, 80),
    subject_id: String(raw.subject_id || '').trim().slice(0, 80),
    chapter: String(raw.chapter || '১ম অধ্যায়').trim().slice(0, 180),
    type: qType,
    difficulty: String(raw.difficulty || 'মাঝারি').trim().slice(0, 40),
    bloom: String(raw.bloom || 'প্রয়োগমূলক').trim().slice(0, 60),
    marks: safeMarks,
    question_text: questionText,
    ...(raw.stimulus ? { stimulus: String(raw.stimulus).trim().slice(0, 2500) } : {}),
    ...(raw.model_answer ? { model_answer: String(raw.model_answer).trim().slice(0, 2500) } : {}),
    ...(Array.isArray(raw.options)
      ? {
          options: raw.options.slice(0, 6).map((opt: any, idx: number) => ({
            key: String(opt?.key || ['ক', 'খ', 'গ', 'ঘ'][idx] || idx + 1).slice(0, 10),
            text: String(opt?.text || '').trim().slice(0, 500),
            isCorrect: Boolean(opt?.isCorrect),
          })),
        }
      : {}),
    ...(Array.isArray(raw.sub_questions)
      ? {
          sub_questions: raw.sub_questions.slice(0, 8).map((sq: any, idx: number) => ({
            label: String(sq?.label || ['ক', 'খ', 'গ', 'ঘ'][idx] || idx + 1).slice(0, 10),
            text: String(sq?.text || '').trim().slice(0, 600),
            marks: Math.max(0, Math.min(50, Number(sq?.marks) || 1)),
          })),
        }
      : {}),
  };
}

export function sanitizeSavedQuestionPaper(raw: any, tenantId: string): Record<string, any> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const title = String(raw.title || raw.exam_name || '').trim().slice(0, 240);
  if (!title) return null;
  const sanitizeList = (arr: unknown, cap: number) =>
    Array.isArray(arr)
      ? arr
          .slice(0, cap)
          .map((q) => sanitizeCustomQuestionItem(q, tenantId))
          .filter(Boolean)
      : [];
  const parsedFull = Number(raw.full_marks);
  return {
    id: String(raw.id || `paper-${Date.now()}`).slice(0, 80),
    institution_id: tenantId,
    title,
    class_name: String(raw.class_name || '').trim().slice(0, 120),
    subject_name: String(raw.subject_name || '').trim().slice(0, 120),
    subject_code: String(raw.subject_code || '').trim().slice(0, 30),
    exam_name: String(raw.exam_name || title).trim().slice(0, 180),
    duration: String(raw.duration || '').trim().slice(0, 80),
    full_marks: Number.isFinite(parsedFull) && parsedFull > 0 ? Math.min(500, parsedFull) : 100,
    general_instructions: Array.isArray(raw.general_instructions)
      ? raw.general_instructions.slice(0, 15).map((line: unknown) => String(line || '').trim().slice(0, 300)).filter(Boolean)
      : [],
    cq_questions: sanitizeList(raw.cq_questions, 30),
    mcq_questions: sanitizeList(raw.mcq_questions, 100),
    short_questions: sanitizeList(raw.short_questions, 40),
    ...(raw.answer_rubric ? { answer_rubric: String(raw.answer_rubric).trim().slice(0, 2000) } : {}),
    created_at: String(raw.created_at || new Date().toISOString().split('T')[0]).slice(0, 40),
  };
}

export function sanitizeSeatingPlanEntry(raw: any, tenantId: string): Record<string, any> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const allocated = Array.isArray(raw.allocated_students)
    ? raw.allocated_students
        .slice(0, 500)
        .filter((s: any) => s && typeof s === 'object' && !Array.isArray(s))
        .map((s: any) => ({
          id: s.id ? String(s.id).slice(0, 80) : undefined,
          student_id: String(s.student_id || '').trim().slice(0, 80),
          roll_no: String(s.roll_no || '').trim().slice(0, 30),
          student_name: String(s.student_name || '').trim().slice(0, 140),
          class_id: String(s.class_id || '').trim().slice(0, 80),
          class_name: String(s.class_name || '').trim().slice(0, 120),
          bench_no: Math.max(1, Math.min(500, Math.floor(Number(s.bench_no) || 1))),
          seat_position: String(s.seat_position || '').trim().slice(0, 80),
        }))
    : [];
  const benches = Math.max(1, Math.min(500, Math.floor(Number(raw.total_benches) || 1)));
  const perBench = Math.max(1, Math.min(10, Math.floor(Number(raw.capacity_per_bench) || 2)));
  return {
    id: String(raw.id || `seat-plan-${Date.now()}`).slice(0, 80),
    institution_id: tenantId,
    exam_id: String(raw.exam_id || '').trim().slice(0, 80),
    exam_title: String(raw.exam_title || '').trim().slice(0, 200),
    room_no: String(raw.room_no || 'হল রুম').trim().slice(0, 120),
    invigilator_name: String(raw.invigilator_name || '').trim().slice(0, 140),
    ...(raw.invigilator_id ? { invigilator_id: String(raw.invigilator_id).trim().slice(0, 80) } : {}),
    total_benches: benches,
    capacity_per_bench: perBench,
    total_capacity: benches * perBench,
    allocated_students: allocated,
    created_at: String(raw.created_at || new Date().toISOString().split('T')[0]).slice(0, 40),
  };
}

