import { getInstitutions, updateInstitutionDb } from '../db/institutions.ts';
import { getTeachers, updateTeacher } from '../db/teachers.ts';
import { resolveInstitutionStringId } from '../db/tenant.ts';

export const SERVER_DEMOTED_PRINCIPAL_DESIGNATION = 'সিনিয়র শিক্ষক';

const HEAD_DESIGNATION_PATTERN =
  /(মুহতামিম|অধ্যক্ষ|প্রধান\s*শিক্ষক|প্রধান\s*শিক্ষিকা|প্রিন্সিপাল|principal|headmaster|headmistress|head\s*teacher)/i;

const normalizeName = (val?: string): string =>
  String(val || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

export function isServerHeadTeacherDesignation(designation?: string): boolean {
  if (!designation) return false;
  return HEAD_DESIGNATION_PATTERN.test(String(designation).trim());
}

export function extractTeacherFields(raw: any, fallbackTenantId: string) {
  const meta = raw?.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
  const id = String(meta.id || raw?.id || '').trim();
  const teacher_id = String(raw?.teacher_id || raw?.teacherId || meta.teacher_id || meta.teacherId || '').trim();
  const institution_id = resolveInstitutionStringId(
    raw?.institution_id || meta.institution_id || raw?.institutionId || fallbackTenantId
  );
  const name_bn = String(
    meta.name_bn || raw?.name_bn || meta.fullNameBn || raw?.fullNameBn || raw?.fullNameEn || meta.name_en || ''
  ).trim();
  const name_en = String(meta.name_en || raw?.name_en || raw?.fullNameEn || meta.fullNameEn || '').trim();
  const designation = String(
    meta.designation || raw?.designation || meta.designation_bn || raw?.designation_bn || ''
  ).trim();
  const photo_url = String(meta.photo_url ?? raw?.photo_url ?? raw?.photoUrl ?? '').trim();
  const role = String(meta.role || raw?.role || 'teacher').trim();
  const roles: string[] = Array.isArray(meta.roles)
    ? meta.roles.map(String)
    : Array.isArray(raw?.roles)
    ? raw.roles.map(String)
    : [role];
  const status = String(meta.status || raw?.status || 'active').trim().toLowerCase();
  const hasPrincipalRole = role === 'principal' || roles.includes('principal');

  return {
    id,
    teacher_id,
    institution_id,
    name_bn,
    name_en,
    designation,
    photo_url,
    role,
    roles,
    status,
    hasPrincipalRole,
  };
}

function isSameTeacherIdentity(a: { id?: string; teacher_id?: string }, targetId: string): boolean {
  const clean = String(targetId || '').trim();
  if (!clean) return false;
  return a.id === clean || a.teacher_id === clean;
}

async function demoteOtherPrincipalsInTenant(tenantId: string, keepTeacherId: string, keepTeacherCode?: string) {
  const allTeachers = await getTeachers(tenantId);
  for (const raw of allTeachers || []) {
    const t = extractTeacherFields(raw, tenantId);
    if (!t.id && !t.teacher_id) continue;
    const isKept =
      (keepTeacherId && isSameTeacherIdentity(t, keepTeacherId)) ||
      (keepTeacherCode && isSameTeacherIdentity(t, keepTeacherCode));
    if (isKept) continue;

    const needsRoleDemotion = t.hasPrincipalRole;
    const needsDesigDemotion = isServerHeadTeacherDesignation(t.designation);
    if (!needsRoleDemotion && !needsDesigDemotion) continue;

    const nextRoles = t.roles.filter((r) => r !== 'principal');
    if (!nextRoles.includes('teacher')) nextRoles.unshift('teacher');
    const nextRole = t.role === 'principal' ? nextRoles[0] || 'teacher' : t.role;
    const nextDesignation = needsDesigDemotion
      ? SERVER_DEMOTED_PRINCIPAL_DESIGNATION
      : t.designation;

    await updateTeacher(
      t.id || t.teacher_id,
      {
        role: nextRole,
        roles: nextRoles,
        designation: nextDesignation,
      },
      tenantId
    );
  }
}

/**
 * Called after POST /api/teachers or PUT /api/teachers/:id.
 * Keeps `institution.principal_*` and single-principal role/designation in strict sync.
 */
export async function syncPrincipalAfterTeacherMutation(
  tenantId: string,
  mutatedTeacherRaw: any,
  options: {
    photoExplicitlyUpdated?: boolean;
    allowRoleSync?: boolean;
  } = {}
): Promise<void> {
  const t = extractTeacherFields(mutatedTeacherRaw, tenantId);
  if (!t.id && !t.teacher_id) return;

  const allInsts = await getInstitutions();
  const inst = (allInsts || []).find((i: any) => resolveInstitutionStringId(i.id) === tenantId);
  if (!inst) return;

  const linkedId = String(inst.principal_teacher_id || '').trim();
  const isLinkedPrincipal = Boolean(linkedId && isSameTeacherIdentity(t, linkedId));
  const promotedToPrincipal = t.hasPrincipalRole && (options.allowRoleSync !== false);

  // Case 1: Teacher was explicitly demoted from principal role
  if (isLinkedPrincipal && !t.hasPrincipalRole && options.allowRoleSync !== false) {
    if (isServerHeadTeacherDesignation(t.designation)) {
      await updateTeacher(
        t.id || t.teacher_id,
        { designation: SERVER_DEMOTED_PRINCIPAL_DESIGNATION },
        tenantId
      );
    }
    const remaining = await getTeachers(tenantId);
    const nextPrincipal = (remaining || [])
      .map((row: any) => extractTeacherFields(row, tenantId))
      .find(
        (cand) =>
          cand.status === 'active' &&
          cand.hasPrincipalRole &&
          !isSameTeacherIdentity(cand, t.id || t.teacher_id)
      );
    if (nextPrincipal) {
      await updateInstitutionDb(tenantId, {
        principal_teacher_id: nextPrincipal.id || nextPrincipal.teacher_id,
        principal_name: nextPrincipal.name_bn || nextPrincipal.name_en,
        principal_designation: nextPrincipal.designation || inst.principal_designation,
        ...(nextPrincipal.photo_url ? { principal_photo: nextPrincipal.photo_url } : {}),
      });
    } else {
      await updateInstitutionDb(tenantId, { principal_teacher_id: '' });
    }
    return;
  }

  // Case 2: Teacher is linked principal or newly promoted to principal
  if (isLinkedPrincipal || promotedToPrincipal) {
    if (promotedToPrincipal) {
      await demoteOtherPrincipalsInTenant(tenantId, t.id, t.teacher_id);
    }

    const nextInstPatch: Record<string, any> = {};
    const canonicalId = t.id || t.teacher_id;
    if (linkedId !== canonicalId) nextInstPatch.principal_teacher_id = canonicalId;
    if (t.name_bn && String(inst.principal_name || '').trim() !== t.name_bn) {
      nextInstPatch.principal_name = t.name_bn;
    }
    if (t.designation && String(inst.principal_designation || '').trim() !== t.designation) {
      nextInstPatch.principal_designation = t.designation;
    }
    if (options.photoExplicitlyUpdated) {
      if (String(inst.principal_photo || '').trim() !== t.photo_url) {
        nextInstPatch.principal_photo = t.photo_url;
      }
    } else if (t.photo_url && String(inst.principal_photo || '').trim() !== t.photo_url) {
      nextInstPatch.principal_photo = t.photo_url;
    }

    if (Object.keys(nextInstPatch).length > 0) {
      await updateInstitutionDb(tenantId, nextInstPatch);
    }
  }
}

/**
 * Called after DELETE /api/teachers/:id.
 * Prevents deleted principal's stale name/photo from lingering on the public website.
 */
export async function syncPrincipalAfterTeacherDeletion(
  tenantId: string,
  deletedIds: string[]
): Promise<void> {
  const idSet = new Set(deletedIds.map((v) => String(v || '').trim()).filter(Boolean));
  if (idSet.size === 0) return;

  const allInsts = await getInstitutions();
  const inst = (allInsts || []).find((i: any) => resolveInstitutionStringId(i.id) === tenantId);
  if (!inst) return;

  const linkedId = String(inst.principal_teacher_id || '').trim();
  if (!linkedId || !idSet.has(linkedId)) return;

  const remaining = await getTeachers(tenantId);
  const replacement = (remaining || [])
    .map((row: any) => extractTeacherFields(row, tenantId))
    .find((cand) => cand.status === 'active' && cand.hasPrincipalRole);

  if (replacement) {
    await updateInstitutionDb(tenantId, {
      principal_teacher_id: replacement.id || replacement.teacher_id,
      principal_name: replacement.name_bn || replacement.name_en,
      principal_designation: replacement.designation || inst.principal_designation,
      principal_photo: replacement.photo_url || '',
    });
  } else {
    await updateInstitutionDb(tenantId, {
      principal_teacher_id: '',
      principal_name: '',
      principal_photo: '',
    });
  }
}

/**
 * Called after PUT /api/institutions/:id when principal fields changed.
 * Keeps the linked teacher profile aligned with Settings (Settings-First)
 * and demotes any other principal in the same tenant to "সিনিয়র শিক্ষক".
 */
export async function syncTeachersAfterInstitutionPrincipalUpdate(
  tenantId: string,
  updatedInstitution: any,
  sanitizedPayload: Record<string, any>,
  canManagePrincipalRole: boolean
): Promise<void> {
  if (!canManagePrincipalRole || !updatedInstitution) return;

  const touchedPrincipalFields =
    sanitizedPayload.principal_teacher_id !== undefined ||
    sanitizedPayload.principal_name !== undefined ||
    sanitizedPayload.principal_designation !== undefined ||
    sanitizedPayload.principal_photo !== undefined;
  if (!touchedPrincipalFields) return;

  const allTeachers = await getTeachers(tenantId);
  const parsedTeachers = (allTeachers || []).map((row: any) => extractTeacherFields(row, tenantId));
  if (parsedTeachers.length === 0) return;

  const explicitlyClearedLink =
    Object.prototype.hasOwnProperty.call(sanitizedPayload, 'principal_teacher_id') &&
    String(sanitizedPayload.principal_teacher_id || '').trim() === '';

  const linkedId = String(updatedInstitution.principal_teacher_id || '').trim();
  const settingsName = String(updatedInstitution.principal_name || '').trim();
  const settingsNameNorm = normalizeName(settingsName);
  const settingsDesignation = String(updatedInstitution.principal_designation || '').trim();
  const settingsPhoto = String(updatedInstitution.principal_photo || '').trim();
  const photoWasUpdated = Object.prototype.hasOwnProperty.call(sanitizedPayload, 'principal_photo');

  let target =
    (linkedId ? parsedTeachers.find((t) => isSameTeacherIdentity(t, linkedId)) : undefined) ||
    (settingsNameNorm
      ? parsedTeachers.find(
          (t) => normalizeName(t.name_bn) === settingsNameNorm || normalizeName(t.name_en) === settingsNameNorm
        )
      : undefined);

  // Settings-First reconciliation: if Settings updated name/photo/designation without explicitly unlinking,
  // align the existing tenant principal profile so Teacher List matches Settings immediately.
  if (!target && !explicitlyClearedLink) {
    target =
      parsedTeachers.find((t) => t.status === 'active' && t.hasPrincipalRole) ||
      parsedTeachers.find((t) => t.status === 'active' && isServerHeadTeacherDesignation(t.designation));
  }

  if (!target) return;

  const nextRoles = target.roles.includes('principal')
    ? target.roles
    : ['principal', ...target.roles.filter((r) => r !== 'principal')];

  const teacherPatch: Record<string, any> = {
    role: 'principal',
    roles: nextRoles,
  };
  if (settingsName && target.name_bn !== settingsName) {
    teacherPatch.name_bn = settingsName;
  }
  if (settingsDesignation && target.designation !== settingsDesignation) {
    teacherPatch.designation = settingsDesignation;
  }
  if (photoWasUpdated) {
    if (target.photo_url !== settingsPhoto) {
      teacherPatch.photo_url = settingsPhoto;
    }
  } else if (settingsPhoto && target.photo_url !== settingsPhoto) {
    teacherPatch.photo_url = settingsPhoto;
  }

  await updateTeacher(target.id || target.teacher_id, teacherPatch, tenantId);
  await demoteOtherPrincipalsInTenant(tenantId, target.id, target.teacher_id);

  // Persist resolved link back to institution if it was missing/outdated
  const canonicalId = target.id || target.teacher_id;
  if (canonicalId && linkedId !== canonicalId) {
    await updateInstitutionDb(tenantId, { principal_teacher_id: canonicalId });
  }
}

/**
 * Projects privacy-safe public teachers with `is_principal`, Settings-First alignment
 * for any legacy mismatch, deduplicated head designation, and Principal sorted to index 0.
 */
export function alignPublicTeachersWithInstitution(
  publicTeachers: any[],
  rawTeachers: any[],
  institution: any,
  tenantId: string
): any[] {
  if (!Array.isArray(publicTeachers) || publicTeachers.length === 0) return [];

  const rawByKey = new Map<string, ReturnType<typeof extractTeacherFields>>();
  for (const row of rawTeachers || []) {
    const extracted = extractTeacherFields(row, tenantId);
    if (extracted.id) rawByKey.set(extracted.id, extracted);
    if (extracted.teacher_id) rawByKey.set(extracted.teacher_id, extracted);
  }

  const linkedId = String(institution?.principal_teacher_id || '').trim();
  const settingsName = String(institution?.principal_name || '').trim();
  const settingsNameNorm = normalizeName(settingsName);
  const settingsDesignation = String(institution?.principal_designation || '').trim();
  const settingsPhoto = String(institution?.principal_photo || '').trim();

  const matchRaw = (t: any) => rawByKey.get(String(t?.id || '')) || rawByKey.get(String(t?.teacher_id || ''));

  const principalCandidate =
    (linkedId && publicTeachers.find((t) => t.id === linkedId || t.teacher_id === linkedId)) ||
    (settingsNameNorm &&
      publicTeachers.find(
        (t) => normalizeName(t.name_bn) === settingsNameNorm || normalizeName(t.name_en) === settingsNameNorm
      )) ||
    publicTeachers.find((t) => Boolean(matchRaw(t)?.hasPrincipalRole)) ||
    publicTeachers.find((t) => isServerHeadTeacherDesignation(t.designation));

  const principalKey = String(principalCandidate?.id || principalCandidate?.teacher_id || '');

  const aligned = publicTeachers.map((t) => {
    const isThisPrincipal = Boolean(
      principalKey && (t.id === principalKey || (t.teacher_id && t.teacher_id === principalKey))
    );
    if (isThisPrincipal) {
      return {
        ...t,
        name_bn: settingsName || t.name_bn,
        designation: settingsDesignation || t.designation,
        photo_url: settingsPhoto || t.photo_url || '',
        is_principal: true,
      };
    }
    const safeDesignation =
      principalKey && isServerHeadTeacherDesignation(t.designation)
        ? SERVER_DEMOTED_PRINCIPAL_DESIGNATION
        : t.designation;
    return {
      ...t,
      designation: safeDesignation,
      is_principal: false,
    };
  });

  return aligned.sort((a, b) => {
    if (a.is_principal && !b.is_principal) return -1;
    if (!a.is_principal && b.is_principal) return 1;
    return 0;
  });
}
