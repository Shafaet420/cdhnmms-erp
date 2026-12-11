import type { Institution, Teacher } from '../types';

const HEAD_DESIGNATION_PATTERN =
  /(মুহতামিম|অধ্যক্ষ|প্রধান\s*শিক্ষক|প্রধান\s*শিক্ষিকা|প্রিন্সিপাল|principal|headmaster|headmistress|head\s*teacher)/i;

const normalizeName = (val?: string): string =>
  String(val || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

export function isHeadTeacherDesignation(designation?: string): boolean {
  if (!designation) return false;
  return HEAD_DESIGNATION_PATTERN.test(designation.trim());
}

export function isPrincipalTeacherRecord(teacher?: Partial<Teacher> | null): boolean {
  if (!teacher) return false;
  if (teacher.role === 'principal') return true;
  if (Array.isArray(teacher.roles) && teacher.roles.includes('principal')) return true;
  return isHeadTeacherDesignation(teacher.designation);
}

export function hasExplicitPrincipalRole(teacher?: Partial<Teacher> | null): boolean {
  if (!teacher) return false;
  return teacher.role === 'principal' || (Array.isArray(teacher.roles) && teacher.roles.includes('principal'));
}

/**
 * Finds the teacher strictly linked to the institution's principal settings:
 * 1. Exact `principal_teacher_id` match within the same tenant
 * 2. Exact normalized `principal_name` match within the same tenant
 */
export function findLinkedPrincipalTeacher(
  teachers: Teacher[],
  institution: Partial<Institution> | null | undefined,
  tenantId: string
): Teacher | undefined {
  const scoped = (teachers || []).filter((t) => (t.institution_id || 'inst-001') === tenantId);
  if (scoped.length === 0) return undefined;

  const linkedId = String(institution?.principal_teacher_id || '').trim();
  if (linkedId) {
    const byId = scoped.find((t) => t.id === linkedId || t.teacher_id === linkedId);
    if (byId) return byId;
  }

  const targetName = normalizeName(institution?.principal_name);
  if (targetName) {
    const byName = scoped.find(
      (t) => normalizeName(t.name_bn) === targetName || normalizeName(t.name_en) === targetName
    );
    if (byName) return byName;
  }

  return undefined;
}

/**
 * Finds any teacher currently marked as principal inside the tenant (even if their
 * name differs from `institution.principal_name`), used to detect mismatches safely.
 */
export function findExistingPrincipalInTenant(teachers: Teacher[], tenantId: string): Teacher | undefined {
  const scoped = (teachers || []).filter((t) => (t.institution_id || 'inst-001') === tenantId);
  return (
    scoped.find((t) => hasExplicitPrincipalRole(t)) ||
    scoped.find((t) => isHeadTeacherDesignation(t.designation))
  );
}

/**
 * Safely removes the `principal` role from a previous head teacher while keeping
 * their profile, classes, salary, and regular `teacher` role completely intact.
 */
export function demotePrincipalRole(teacher: Teacher): Teacher {
  const nextRoles = Array.isArray(teacher.roles)
    ? teacher.roles.filter((r) => r !== 'principal')
    : [];
  if (!nextRoles.includes('teacher')) {
    nextRoles.unshift('teacher');
  }
  const nextRole = teacher.role === 'principal' ? (nextRoles[0] || 'teacher') : teacher.role;
  return {
    ...teacher,
    role: nextRole,
    roles: nextRoles,
  };
}
