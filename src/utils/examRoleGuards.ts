import { UserRole } from '../types';

// Client-side RBAC mirrors for Exam & Result module UI gating
// Always enforced authoritatively on the server in src/server/examValidators.ts

export const CLIENT_SUB_ADMIN_ROLES: UserRole[] = [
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
];

export const CLIENT_INSTITUTION_ADMIN_ROLES: UserRole[] = [
  'super_admin',
  ...CLIENT_SUB_ADMIN_ROLES,
];

export const CLIENT_EXAM_MARKS_WRITE_ROLES = [
  ...CLIENT_INSTITUTION_ADMIN_ROLES,
  'exam_controller',
  'teacher',
];

export const CLIENT_EXAM_CONTROLLER_ROLES = [
  ...CLIENT_INSTITUTION_ADMIN_ROLES,
  'exam_controller',
];

export const CLIENT_EXAM_FINAL_AUTHORITY_ROLES = [
  'super_admin',
  'institution_admin',
  'principal',
];

export const CLIENT_VIEW_ALLOWED_ROLES: Record<string, UserRole[]> = {
  super_admin: ['super_admin'],
  settings: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES],
  user_permissions: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES],
  reports_audit: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'accountant'],
  accounting: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'accountant'],
  fees: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'accountant', 'office_staff'],
  payroll: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'accountant', 'office_staff'],
  teachers: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'office_staff'],
  admissions: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'office_staff', 'admission_officer'],
  cms_builder: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'office_staff'],
  exams: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'exam_controller', 'teacher'],
  academics: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'librarian'],
  attendance: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'office_staff', 'hostel_super'],
  teacher_portal: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher'],
  teacher_proxy: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'office_staff'],
  student_portal: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'student', 'guardian'],
  student_performance: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'office_staff', 'student', 'guardian'],
  students: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'office_staff', 'librarian', 'hostel_super'],
  bangla_qr: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'accountant', 'office_staff', 'student', 'guardian', 'teacher'],
  notice_board: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'office_staff', 'admission_officer', 'accountant', 'exam_controller', 'librarian', 'hostel_super'],
  communication: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'office_staff', 'accountant'],
  messaging: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'office_staff', 'student', 'guardian'],
  documents: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'exam_controller', 'teacher', 'office_staff', 'admission_officer', 'accountant', 'librarian', 'hostel_super'],
  dashboard: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'office_staff', 'admission_officer', 'accountant', 'exam_controller', 'librarian', 'hostel_super', 'teacher', 'student', 'guardian'],
  future_modules: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'teacher', 'accountant', 'office_staff', 'librarian', 'hostel_super'],
  ai_question_generator: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'exam_controller', 'teacher'],
  whatsapp_bot: ['super_admin', ...CLIENT_SUB_ADMIN_ROLES, 'office_staff'],
};

export function isAuthenticSuperAdmin(currentUserDetails: any): boolean {
  return Boolean(
    currentUserDetails &&
      ((Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
        currentUserDetails.role === 'super_admin' ||
        (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin'))
  );
}

export function isUserAuthorizedForView(
  viewName: string,
  currentUserRole?: UserRole | string | null,
  currentUserRoles?: Array<UserRole | string> | null,
  currentUserDetails?: any
): boolean {
  if (viewName === 'public_website') return true;
  if (isAuthenticSuperAdmin(currentUserDetails)) return true;
  const allowed = CLIENT_VIEW_ALLOWED_ROLES[viewName];
  if (!allowed) return false; // fail-CLOSED for unrecognized views
  const activeRole = String(currentUserRole || '').trim();
  if (activeRole) {
    return allowed.includes(activeRole as UserRole);
  }
  return hasAnyRole(currentUserRole, currentUserRoles, allowed);
}

export function hasAnyRole(
  currentRole?: string | null,
  currentRoles?: string[] | null,
  allowedRoles: string[] = []
): boolean {
  const roleSet = new Set<string>();
  if (currentRole) roleSet.add(String(currentRole).trim());
  if (Array.isArray(currentRoles)) {
    currentRoles.forEach((r) => {
      if (r) roleSet.add(String(r).trim());
    });
  }
  return allowedRoles.some((r) => roleSet.has(r));
}

export function getExamPermissions(currentRole?: string | null, currentRoles?: string[] | null) {
  return {
    canEnterMarks: hasAnyRole(currentRole, currentRoles, CLIENT_EXAM_MARKS_WRITE_ROLES),
    canManageExamsAndLock: hasAnyRole(currentRole, currentRoles, CLIENT_EXAM_CONTROLLER_ROLES),
    canPublishUnlockDeletePromote: hasAnyRole(currentRole, currentRoles, CLIENT_EXAM_FINAL_AUTHORITY_ROLES),
    canManageSeatingPlans: hasAnyRole(currentRole, currentRoles, CLIENT_EXAM_CONTROLLER_ROLES),
    canManageQuestionBank: hasAnyRole(currentRole, currentRoles, CLIENT_EXAM_MARKS_WRITE_ROLES),
  };
}
