import { AcademicRoutine, Teacher } from '../../../types';
import { normalizeBdMobile10 } from '../student-guardian/studentGuardianHelpers';
import { MADRASA_CATEGORY_SET } from '../../../utils/institutionCategory';

export const TEACHER_PORTAL_ADMIN_ROLES = new Set([
  'super_admin',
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
  'office_staff',
]);

export const MADRASA_INSTITUTION_CATEGORIES = MADRASA_CATEGORY_SET;

export const ROUTINE_WEEKDAYS_BN = [
  'শনিবার',
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
] as const;

export const ROUTINE_DAY_ORDER: Record<string, number> = {
  শনিবার: 0,
  Saturday: 0,
  রবিবার: 1,
  Sunday: 1,
  সোমবার: 2,
  Monday: 2,
  মঙ্গলবার: 3,
  Tuesday: 3,
  বুধবার: 4,
  Wednesday: 4,
  বৃহস্পতিবার: 5,
  Thursday: 5,
  শুক্রবার: 6,
  Friday: 6,
};

export function isTeacherPortalAdminViewer(
  currentUserRole?: string | null,
  currentUserDetails?: any,
  currentUserRoles?: string[] | null
): boolean {
  if (!currentUserRole && !currentUserDetails && (!currentUserRoles || currentUserRoles.length === 0)) {
    return false;
  }
  if (currentUserDetails?.is_super_admin) return true;
  if (currentUserRole && TEACHER_PORTAL_ADMIN_ROLES.has(String(currentUserRole))) {
    return true;
  }
  if (
    Array.isArray(currentUserRoles) &&
    currentUserRoles.some((r) => TEACHER_PORTAL_ADMIN_ROLES.has(String(r)))
  ) {
    return true;
  }
  const detailRole = String(currentUserDetails?.role || '');
  if (detailRole && TEACHER_PORTAL_ADMIN_ROLES.has(detailRole)) {
    return true;
  }
  if (Array.isArray(currentUserDetails?.roles)) {
    return currentUserDetails.roles.some((r: any) =>
      TEACHER_PORTAL_ADMIN_ROLES.has(String(r))
    );
  }
  return false;
}

export function getAuthorizedTeachersForViewer(
  teachers: Teacher[],
  activeInstId: string,
  currentUserRole?: string | null,
  currentUserDetails?: any,
  currentUserRoles?: string[] | null
): Teacher[] {
  const tenantTeachers = (teachers || []).filter(
    (t) => !t?.institution_id || t.institution_id === activeInstId
  );

  if (isTeacherPortalAdminViewer(currentUserRole, currentUserDetails, currentUserRoles)) {
    return tenantTeachers;
  }

  if (!currentUserDetails) return [];

  const u = currentUserDetails as any;
  const candidateIds = new Set(
    [u.id, u.uid, u.username, u.teacher_id, u.staff_id]
      .filter(Boolean)
      .map((val) => String(val).trim().toLowerCase())
  );
  const candidateEmail = String(u.email || '').trim().toLowerCase();
  const candidateMobiles = new Set(
    [u.mobile, u.phone, u.username, u.id]
      .map((val) => normalizeBdMobile10(val))
      .filter(Boolean)
  );

  const matched = tenantTeachers.filter((t) => {
    const tIds = [t.id, t.teacher_id]
      .filter(Boolean)
      .map((val) => String(val).trim().toLowerCase());
    if (tIds.some((id) => candidateIds.has(id))) return true;

    const tEmail = String(t.email || '').trim().toLowerCase();
    if (candidateEmail && tEmail && tEmail === candidateEmail) return true;

    const tMob = normalizeBdMobile10(t.mobile);
    if (tMob && candidateMobiles.has(tMob)) return true;

    return false;
  });

  return matched.slice(0, 1);
}

export function resolveActiveTeacher(
  authorizedTeachers: Teacher[],
  selectedTeacherId?: string | null,
  isAdminViewer?: boolean
): Teacher | null {
  if (!Array.isArray(authorizedTeachers) || authorizedTeachers.length === 0) {
    return null;
  }
  if (isAdminViewer && selectedTeacherId) {
    const found = authorizedTeachers.find(
      (t) => t.id === selectedTeacherId || t.teacher_id === selectedTeacherId
    );
    if (found) return found;
  }
  return authorizedTeachers[0] || null;
}

export function doesRoutineMatchTeacher(
  routine: AcademicRoutine,
  teacher: Teacher | null
): boolean {
  if (!routine || !teacher) return false;
  const rTeacherId = String((routine as any).teacher_id || '').trim();
  const tIds = [teacher.id, teacher.teacher_id].filter(Boolean).map((v) => String(v).trim());

  if (rTeacherId) {
    return tIds.includes(rTeacherId);
  }

  const rName = String(routine.teacher_name || '').trim().toLowerCase();
  const tNameBn = String(teacher.name_bn || '').trim().toLowerCase();
  const tNameEn = String(teacher.name_en || '').trim().toLowerCase();

  if (rName) {
    return (Boolean(tNameBn) && rName === tNameBn) || (Boolean(tNameEn) && rName === tNameEn);
  }

  const assignedSubjects = Array.isArray(teacher.assigned_subjects)
    ? teacher.assigned_subjects.map((s) => String(s || '').trim().toLowerCase())
    : [];
  const subName = String(routine.subject_name || '').trim().toLowerCase();
  return Boolean(subName && assignedSubjects.includes(subName));
}

export function getDefaultRoutineWeekdayBn(): string {
  const bnDays = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const today = bnDays[new Date().getDay()] || 'শনিবার';
  return today === 'শুক্রবার' ? 'শনিবার' : today;
}

export function sortTeacherRoutines(routines: AcademicRoutine[]): AcademicRoutine[] {
  return [...(routines || [])].sort((a, b) => {
    const dayDiff =
      (ROUTINE_DAY_ORDER[a.day_of_week || ''] ?? 99) -
      (ROUTINE_DAY_ORDER[b.day_of_week || ''] ?? 99);
    if (dayDiff !== 0) return dayDiff;
    return (Number(a.period_no) || 0) - (Number(b.period_no) || 0);
  });
}

export function maskNidNumber(nid?: string | null): string {
  const clean = String(nid || '').trim();
  if (!clean) return 'প্রযোজ্য নয়';
  if (clean.length <= 4) return '••••';
  return `${'•'.repeat(Math.min(10, clean.length - 4))}${clean.slice(-4)}`;
}

export function formatSafeDateGb(rawDate?: string | null): string {
  if (!rawDate) return 'নির্ধারিত নয়';
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) return String(rawDate);
  return parsed.toLocaleDateString('en-GB');
}

export function getTeacherStatusBadge(status?: string | null): {
  label: string;
  badgeText: string;
  isActive: boolean;
  bannerClasses: string;
  pillClasses: string;
} {
  const normalized = String(status || 'active').trim().toLowerCase();
  if (normalized === 'on_leave' || normalized === 'leave') {
    return {
      label: 'ছুটিতে আছেন',
      badgeText: 'ছুটিতে',
      isActive: false,
      bannerClasses:
        'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50 text-amber-900 dark:text-amber-300',
      pillClasses: 'bg-amber-500 text-white',
    };
  }
  if (normalized === 'inactive' || normalized === 'resigned' || normalized === 'suspended') {
    return {
      label: normalized === 'resigned' ? 'অব্যাহতিপ্রাপ্ত' : 'নিষ্ক্রিয়',
      badgeText: 'নিষ্ক্রিয়',
      isActive: false,
      bannerClasses:
        'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50 text-rose-900 dark:text-rose-300',
      pillClasses: 'bg-rose-600 text-white',
    };
  }
  return {
    label: 'সক্রিয় ও নিবন্ধিত',
    badgeText: 'ভেরিফায়েড',
    isActive: true,
    bannerClasses:
      'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50 text-emerald-900 dark:text-emerald-300',
    pillClasses: 'bg-emerald-600 text-white',
  };
}
