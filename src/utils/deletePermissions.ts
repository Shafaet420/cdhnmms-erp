import type { UserRole } from '../types';

export const DELETE_AUTHORITY_ROLES: ReadonlyArray<UserRole> = [
  'super_admin',
  'institution_admin',
  'principal',
];

export const PROTECTED_ROOT_SUPER_ADMIN_IDS = new Set<string>([
  'admin',
  'usr-admin-01',
  'admin@cdhnms.edu.bd',
  'shafaet1111@gmail.com',
]);

export const AUTO_LOGOUT_EXEMPT_ROLES = new Set<string>([
  'teacher',
  'student',
  'guardian',
]);

/**
 * Returns true ONLY when every non-guest role on an account belongs strictly to
 * general teacher, student, or guardian portals (no admin/principal/staff privileges).
 */
export const isAutoLogoutExemptRoles = (
  rolesInput: ReadonlyArray<string | undefined | null>
): boolean => {
  const normalized = rolesInput
    .map((r) => String(r ?? '').trim().toLowerCase())
    .filter((r) => r.length > 0 && r !== 'guest');
  if (normalized.length === 0) return false;
  return normalized.every((r) => AUTO_LOGOUT_EXEMPT_ROLES.has(r));
};

export interface DeleteActorContext {
  currentUserDetails?: {
    id?: string;
    username?: string;
    type?: string;
    role?: UserRole | string;
    roles?: Array<UserRole | string>;
    institution_id?: string;
    mobile?: string;
  } | null;
  currentUserRole?: UserRole | string;
  currentUserRoles?: Array<UserRole | string>;
  activeInstitutionId?: string;
}

export interface DeletableTargetRef {
  id?: string;
  username?: string;
  displayId?: string;
  student_id?: string;
  teacher_id?: string;
  employee_id?: string;
  email?: string;
  role?: UserRole | string;
  roles?: Array<UserRole | string>;
  institution_id?: string;
  type?: 'student' | 'teacher' | 'staff' | 'custom' | string;
}

const collectActorRoles = (actor: DeleteActorContext): Set<string> => {
  const roles = new Set<string>();
  if (actor.currentUserRole) roles.add(String(actor.currentUserRole));
  if (Array.isArray(actor.currentUserRoles)) {
    actor.currentUserRoles.forEach((r) => r && roles.add(String(r)));
  }
  if (actor.currentUserDetails?.role) roles.add(String(actor.currentUserDetails.role));
  if (Array.isArray(actor.currentUserDetails?.roles)) {
    actor.currentUserDetails.roles.forEach((r) => r && roles.add(String(r)));
  }
  return roles;
};

export const isSuperAdminActor = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  const roles = collectActorRoles(actor);
  if (roles.has('super_admin')) return true;
  if (
    actor.currentUserDetails?.type === 'admin' &&
    actor.currentUserDetails?.id &&
    PROTECTED_ROOT_SUPER_ADMIN_IDS.has(String(actor.currentUserDetails.id).toLowerCase())
  ) {
    return true;
  }
  return false;
};

export const isAutoLogoutExemptActor = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails?.id) return false;
  if (isSuperAdminActor(actor)) return false;
  const userType = String(actor.currentUserDetails.type || '').trim().toLowerCase();
  const userIdLower = String(actor.currentUserDetails.id || '').trim().toLowerCase();
  if (userType === 'admin' || userType === 'staff' || userIdLower.startsWith('usr-admin-')) {
    return false;
  }
  const roles = collectActorRoles(actor);
  if (roles.size === 0) return false;
  return isAutoLogoutExemptRoles(Array.from(roles));
};

export const STAFF_MANAGEMENT_ROLES: ReadonlyArray<UserRole> = [
  'super_admin',
  'institution_admin',
  'principal',
  'vice_principal',
  'office_staff',
  'admission_officer',
];

/**
 * Strictly limits student write, TC issuance, and admission review/approval authority to:
 * super_admin, institution_admin, principal, vice_principal, office_staff, admission_officer
 */
export const hasStaffManagementAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (isSuperAdminActor(actor)) return true;
  const roles = collectActorRoles(actor);
  return STAFF_MANAGEMENT_ROLES.some((allowed) => roles.has(allowed));
};

export const hasSensitiveHrAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (isSuperAdminActor(actor)) return true;
  const roles = collectActorRoles(actor);
  return (
    roles.has('accountant') ||
    ATTENDANCE_INSTITUTION_ADMIN_ROLES.some((allowed) => roles.has(allowed))
  );
};

export const hasPayrollViewAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (hasSensitiveHrAuthority(actor)) return true;
  const roles = collectActorRoles(actor);
  return roles.has('office_staff');
};

export const hasFinanceWriteAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (hasSensitiveHrAuthority(actor)) return true;
  const roles = collectActorRoles(actor);
  return roles.has('office_staff');
};

export const hasInstitutionAdminAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (isSuperAdminActor(actor)) return true;
  const roles = collectActorRoles(actor);
  return ATTENDANCE_INSTITUTION_ADMIN_ROLES.some((allowed) => roles.has(allowed));
};

export const ATTENDANCE_INSTITUTION_ADMIN_ROLES: ReadonlyArray<string> = [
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
];

export const STUDENT_ATTENDANCE_ROLES: ReadonlyArray<string> = [
  ...ATTENDANCE_INSTITUTION_ADMIN_ROLES,
  'teacher',
  'office_staff',
];

export const STAFF_ATTENDANCE_ROLES: ReadonlyArray<string> = [
  ...ATTENDANCE_INSTITUTION_ADMIN_ROLES,
  'office_staff',
];

export const STAFF_ATTENDANCE_VIEW_ROLES: ReadonlyArray<string> = [
  ...STAFF_ATTENDANCE_ROLES,
  'accountant',
];

export const ATTENDANCE_BACKDATE_OVERRIDE_ROLES: ReadonlyArray<string> = [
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

export const hasStudentAttendanceAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (isSuperAdminActor(actor)) return true;
  const roles = collectActorRoles(actor);
  return STUDENT_ATTENDANCE_ROLES.some((allowed) => roles.has(allowed));
};

export const hasStaffAttendanceAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (isSuperAdminActor(actor)) return true;
  const roles = collectActorRoles(actor);
  return STAFF_ATTENDANCE_ROLES.some((allowed) => roles.has(allowed));
};

export const hasStaffAttendanceViewAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (isSuperAdminActor(actor)) return true;
  const roles = collectActorRoles(actor);
  return STAFF_ATTENDANCE_VIEW_ROLES.some((allowed) => roles.has(allowed));
};

export const hasAttendanceBackdateOverrideAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails && !actor.currentUserRole) return false;
  if (isSuperAdminActor(actor)) return true;
  const roles = collectActorRoles(actor);
  return ATTENDANCE_BACKDATE_OVERRIDE_ROLES.some((allowed) => roles.has(allowed));
};

/**
 * Strictly limits deletion authority to:
 * 1. super_admin (platform-wide)
 * 2. institution_admin (own institution only)
 * 3. principal (own institution only)
 */
export const hasDeleteAuthority = (actor: DeleteActorContext): boolean => {
  if (!actor.currentUserDetails?.id) return false;
  if (isSuperAdminActor(actor)) return true;
  const roles = collectActorRoles(actor);
  return DELETE_AUTHORITY_ROLES.some((allowed) => roles.has(allowed));
};

export const isTargetSuperAdmin = (target: DeletableTargetRef): boolean => {
  if (target.role === 'super_admin') return true;
  if (Array.isArray(target.roles) && target.roles.includes('super_admin')) return true;
  const keys = [target.id, target.username, target.displayId, target.email]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return keys.some((k) => PROTECTED_ROOT_SUPER_ADMIN_IDS.has(k));
};

export const isProtectedRootAccount = (target: DeletableTargetRef): boolean => {
  const keys = [target.id, target.username, target.displayId, target.email]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return keys.some((k) => PROTECTED_ROOT_SUPER_ADMIN_IDS.has(k));
};

export const isSelfTarget = (actor: DeleteActorContext, target: DeletableTargetRef): boolean => {
  const actorIds = new Set<string>(
    [actor.currentUserDetails?.id, actor.currentUserDetails?.username]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase())
  );
  if (actorIds.size === 0) return false;
  const targetIds = [
    target.id,
    target.username,
    target.displayId,
    target.student_id,
    target.teacher_id,
    target.employee_id,
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return targetIds.some((tid) => actorIds.has(tid));
};

export const canDeleteTarget = (
  actor: DeleteActorContext,
  target: DeletableTargetRef
): { allowed: boolean; reason?: string } => {
  if (!hasDeleteAuthority(actor)) {
    return {
      allowed: false,
      reason: 'শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন এবং প্রধান শিক্ষক ডিলিট করার ক্ষমতা রাখেন।',
    };
  }

  if (isProtectedRootAccount(target)) {
    return {
      allowed: false,
      reason: 'মূল সিস্টেম সুপার অ্যাডমিন অ্যাকাউন্ট নিরাপত্তার স্বার্থে ডিলিট করা যাবে না।',
    };
  }

  if (isSelfTarget(actor, target)) {
    return {
      allowed: false,
      reason: 'নিরাপত্তার স্বার্থে নিজের বর্তমানে লগইন করা অ্যাকাউন্ট ডিলিট করা যাবে না।',
    };
  }

  const isSuper = isSuperAdminActor(actor);
  if (isSuper) {
    return { allowed: true };
  }

  if (isTargetSuperAdmin(target)) {
    return {
      allowed: false,
      reason: 'সুপার অ্যাডমিন অ্যাকাউন্ট শুধুমাত্র সুপার অ্যাডমিন ডিলিট করতে পারেন।',
    };
  }

  const actorInst = String(
    actor.currentUserDetails?.institution_id || actor.activeInstitutionId || 'inst-001'
  ).trim();
  const targetInst = String(target.institution_id || actorInst).trim();

  if (targetInst !== actorInst) {
    return {
      allowed: false,
      reason: 'অন্য প্রতিষ্ঠানের ইউজার বা প্রোফাইল ডিলিট করার অনুমতি আপনার নেই।',
    };
  }

  return { allowed: true };
};

export const TOP_ADMIN_ROLES: ReadonlyArray<string> = [
  'super_admin',
  'institution_admin',
  'principal',
];

export const isTargetTopAdmin = (target: DeletableTargetRef): boolean => {
  if (isTargetSuperAdmin(target)) return true;
  if (target.role && TOP_ADMIN_ROLES.includes(String(target.role))) return true;
  if (Array.isArray(target.roles) && target.roles.some((r) => TOP_ADMIN_ROLES.includes(String(r)))) {
    return true;
  }
  return false;
};

/**
 * Shared RBAC check for editing roles, toggling status, or resetting passwords of a target user.
 * Enforces:
 * - Only super_admin can manage super_admin or root accounts, or cross-tenant targets.
 * - Only delete-authority admins (super_admin, institution_admin, principal) can manage
 *   institution_admin / principal accounts or assign those roles.
 * - Self-deactivation is blocked when options.forDeactivate is true.
 */
export const canManageUserTarget = (
  actor: DeleteActorContext,
  target: DeletableTargetRef,
  options?: { forDeactivate?: boolean }
): { allowed: boolean; reason?: string } => {
  const isSuper = isSuperAdminActor(actor);

  if (options?.forDeactivate && isSelfTarget(actor, target)) {
    return {
      allowed: false,
      reason: 'নিরাপত্তার স্বার্থে নিজের বর্তমানে লগইন করা অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না।',
    };
  }

  if (options?.forDeactivate && isProtectedRootAccount(target)) {
    return {
      allowed: false,
      reason: 'মূল সিস্টেম সুপার অ্যাডমিন অ্যাকাউন্ট নিষ্ক্রিয় করা যাবে না।',
    };
  }

  if (isSuper) {
    return { allowed: true };
  }

  if (isTargetSuperAdmin(target) || isProtectedRootAccount(target)) {
    return {
      allowed: false,
      reason: 'সুপার অ্যাডমিন অ্যাকাউন্ট শুধুমাত্র সুপার অ্যাডমিন পরিবর্তন করতে পারেন।',
    };
  }

  const actorInst = String(
    actor.currentUserDetails?.institution_id || actor.activeInstitutionId || 'inst-001'
  ).trim();
  const targetInst = String(target.institution_id || actorInst).trim();
  if (targetInst !== actorInst) {
    return {
      allowed: false,
      reason: 'অন্য প্রতিষ্ঠানের ইউজার পরিবর্তন করার অনুমতি আপনার নেই।',
    };
  }

  if (isTargetTopAdmin(target) && !hasDeleteAuthority(actor)) {
    return {
      allowed: false,
      reason: 'প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষকের অ্যাকাউন্ট পরিবর্তনের অনুমতি শুধুমাত্র শীর্ষ প্রশাসকের।',
    };
  }

  return { allowed: true };
};

/**
 * Returns YYYY-MM-DD in local timezone (avoiding UTC midnight shift in Asia/Dhaka UTC+6).
 */
export const getLocalIsoDate = (date: Date = new Date()): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

