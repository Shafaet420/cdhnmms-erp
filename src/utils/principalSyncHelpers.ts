import type { Institution, Teacher } from '../types';

export const DEMOTED_PRINCIPAL_DESIGNATION = 'সিনিয়র শিক্ষক';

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

export function hasExplicitPrincipalRole(teacher?: (Partial<Teacher> & { is_principal?: boolean }) | null): boolean {
  if (!teacher) return false;
  if (teacher.is_principal === true) return true;
  return teacher.role === 'principal' || (Array.isArray(teacher.roles) && teacher.roles.includes('principal'));
}

export function isPrincipalTeacherRecord(teacher?: (Partial<Teacher> & { is_principal?: boolean }) | null): boolean {
  if (!teacher) return false;
  if (hasExplicitPrincipalRole(teacher)) return true;
  return isHeadTeacherDesignation(teacher.designation);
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
 * Safely removes the `principal` role from a previous head teacher and updates
 * any head-teacher designation (মুহতামিম/অধ্যক্ষ/প্রধান শিক্ষক) to "সিনিয়র শিক্ষক"
 * while keeping their profile, classes, salary, and regular `teacher` role intact.
 */
export function demotePrincipalRole(teacher: Teacher): Teacher {
  const nextRoles = Array.isArray(teacher.roles)
    ? teacher.roles.filter((r) => r !== 'principal')
    : [];
  if (!nextRoles.includes('teacher')) {
    nextRoles.unshift('teacher');
  }
  const nextRole = teacher.role === 'principal' ? (nextRoles[0] || 'teacher') : teacher.role;
  const nextDesignation = isHeadTeacherDesignation(teacher.designation)
    ? DEMOTED_PRINCIPAL_DESIGNATION
    : teacher.designation;

  return {
    ...teacher,
    role: nextRole,
    roles: nextRoles,
    designation: nextDesignation,
    ...(Object.prototype.hasOwnProperty.call(teacher, 'is_principal') ? { is_principal: false } : {}),
  };
}

export interface ResolvedPrincipalProfile {
  teacher?: Teacher;
  name: string;
  designation: string;
  photo: string;
  speech: string;
}

/**
 * Resolves the single authoritative Principal/Muhtamim profile for public website
 * sections (Message, Footer, etc.). Uses Settings-First reconciliation when legacy
 * mismatches exist so customized institution settings are never overwritten.
 */
export function resolveInstitutionPrincipal(
  institution: Partial<Institution> | null | undefined,
  teachers: Teacher[],
  isMadrasa = true,
  websitePrincipalMessage?: string
): ResolvedPrincipalProfile {
  const tenantId = String(institution?.id || 'inst-001');
  const linked =
    findLinkedPrincipalTeacher(teachers, institution, tenantId) ||
    findExistingPrincipalInTenant(teachers, tenantId);

  const settingsName = String(institution?.principal_name || '').trim();
  const settingsDesignation = String(institution?.principal_designation || '').trim();
  const settingsPhoto = String(institution?.principal_photo || '').trim();
  const defaultTitle = isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক';

  const name = settingsName || linked?.name_bn || linked?.name_en || settingsDesignation || defaultTitle;
  const designation = settingsDesignation || linked?.designation || defaultTitle;
  const photo = settingsPhoto || linked?.photo_url || '';
  const speech =
    String(websitePrincipalMessage || '').trim() ||
    String(institution?.principal_speech || '').trim();

  return {
    teacher: linked,
    name,
    designation,
    photo,
    speech,
  };
}

/**
 * Aligns public teacher cards using Settings-First reconciliation, guarantees only
 * one Principal badge/title in the tenant, and places the Principal at index 0.
 */
export function alignAndSortPublicTeachers<T extends Record<string, any>>(
  teachers: T[],
  institution: Partial<Institution> | null | undefined,
  isMadrasa = true
): (T & { is_principal: boolean })[] {
  const list = Array.isArray(teachers) ? teachers : [];
  if (list.length === 0) return [];

  const linkedId = String(institution?.principal_teacher_id || '').trim();
  const settingsName = String(institution?.principal_name || '').trim();
  const settingsNameNorm = normalizeName(settingsName);
  const settingsDesignation = String(institution?.principal_designation || '').trim();
  const settingsPhoto = String(institution?.principal_photo || '').trim();

  // Pick single canonical principal teacher:
  // 1. Exact principal_teacher_id match
  // 2. Exact principal_name match
  // 3. Explicit principal role / is_principal flag
  // 4. Head teacher designation
  const principalCandidate =
    (linkedId && list.find((t) => t.id === linkedId || t.teacher_id === linkedId)) ||
    (settingsNameNorm &&
      list.find(
        (t) => normalizeName(t.name_bn) === settingsNameNorm || normalizeName(t.name_en) === settingsNameNorm
      )) ||
    list.find((t) => hasExplicitPrincipalRole(t as any)) ||
    list.find((t) => isHeadTeacherDesignation(t.designation));

  const principalId = principalCandidate?.id || principalCandidate?.teacher_id || '';
  const defaultHeadTitle = isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক';

  const aligned = list.map((t) => {
    const isThisPrincipal = Boolean(
      principalId && (t.id === principalId || (t.teacher_id && t.teacher_id === principalId))
    );

    if (isThisPrincipal) {
      return {
        ...t,
        name_bn: settingsName || t.name_bn,
        designation: settingsDesignation || t.designation || defaultHeadTitle,
        photo_url: settingsPhoto || t.photo_url || '',
        is_principal: true,
      };
    }

    // Prevent any duplicate head-teacher title on non-principal cards
    const safeDesignation =
      principalId && isHeadTeacherDesignation(t.designation)
        ? DEMOTED_PRINCIPAL_DESIGNATION
        : t.designation;

    return {
      ...t,
      designation: safeDesignation,
      is_principal: false,
    };
  });

  // Always sort the active Principal/Muhtamim to the very first card (#1)
  return aligned.sort((a, b) => {
    if (a.is_principal && !b.is_principal) return -1;
    if (!a.is_principal && b.is_principal) return 1;
    return 0;
  });
}

