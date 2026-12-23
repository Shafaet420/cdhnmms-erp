/**
 * Unified Dynamic Entity ID Generator (Single Source of Truth)
 *
 * Canonical Formats:
 *   - Student: STD-<3-digit institute no>-<4-digit year>-<3-digit sequence> (e.g. STD-001-2026-001)
 *   - Teacher: TCH-<3-digit institute no>-<4-digit year>-<3-digit sequence> (e.g. TCH-001-2026-001)
 *   - Staff:   STF-<3-digit institute no>-<4-digit year>-<3-digit sequence> (e.g. STF-001-2026-001)
 *
 * Sequences >999 auto-expand safely via padStart(3, '0') (e.g. STD-001-2026-1000).
 */

export type DynamicEntityPrefix = 'STD' | 'TCH' | 'STF';

export function formatDynamicInstitutionCode3(
  tenantId?: string | number | null,
  numericInstId?: number | null
): string {
  if (typeof numericInstId === 'number' && Number.isFinite(numericInstId) && numericInstId > 0) {
    return String(Math.floor(numericInstId)).padStart(3, '0');
  }

  if (typeof tenantId === 'number' && Number.isFinite(tenantId) && tenantId > 0) {
    return String(Math.floor(tenantId)).padStart(3, '0');
  }

  const raw = String(tenantId || '').trim();
  if (!raw) return '001';

  // Standard canonical tenant IDs like 'inst-001', 'inst-006', 'inst-12', or pure numeric '2'
  const canonicalMatch = raw.match(/^(?:inst-)?0*(\d{1,5})$/i);
  if (canonicalMatch) {
    const parsed = parseInt(canonicalMatch[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return String(parsed).padStart(3, '0');
    }
  }

  // Fallback for timestamp-like offline dynamic tenant IDs (e.g. 'inst-1745123456')
  const trailingDigits = raw.match(/(\d+)$/);
  if (trailingDigits) {
    const last3 = trailingDigits[1].slice(-3);
    const parsed = parseInt(last3, 10);
    if (Number.isFinite(parsed) && parsed > 0) {
      return String(parsed).padStart(3, '0');
    }
  }

  return '001';
}

export function normalizeStudentIdYear(sessionOrYear?: string | number | null): string {
  const raw = String(sessionOrYear ?? '').trim();
  const yearMatch = raw.match(/\b(20\d{2}|19\d{2})\b/);
  if (yearMatch) {
    return yearMatch[1];
  }
  return String(new Date().getFullYear());
}

export function isCanonicalEntityIdForInstitution(
  entityPrefix: DynamicEntityPrefix,
  entityId?: string | null,
  tenantId?: string | number | null,
  numericInstId?: number | null
): boolean {
  const idStr = String(entityId || '').trim();
  if (!idStr) return false;
  const instCode3 = formatDynamicInstitutionCode3(tenantId, numericInstId);
  const pattern = new RegExp(`^${entityPrefix}-${instCode3}-\\d{4}-\\d{3,}$`);
  return pattern.test(idStr);
}

export function isCanonicalStudentIdForInstitution(
  studentId?: string | null,
  tenantId?: string | number | null,
  numericInstId?: number | null
): boolean {
  return isCanonicalEntityIdForInstitution('STD', studentId, tenantId, numericInstId);
}

export function isCanonicalTeacherIdForInstitution(
  teacherId?: string | null,
  tenantId?: string | number | null,
  numericInstId?: number | null
): boolean {
  return isCanonicalEntityIdForInstitution('TCH', teacherId, tenantId, numericInstId);
}

export function isCanonicalStaffIdForInstitution(
  staffId?: string | null,
  tenantId?: string | number | null,
  numericInstId?: number | null
): boolean {
  return isCanonicalEntityIdForInstitution('STF', staffId, tenantId, numericInstId);
}

function generateDynamicEntityId(params: {
  entityPrefix: DynamicEntityPrefix;
  existingRecords: Array<any>;
  extractId: (rec: any) => string;
  tenantId?: string | number | null;
  numericInstId?: number | null;
  sessionOrYear?: string | number | null;
}): string {
  const instCode3 = formatDynamicInstitutionCode3(params.tenantId, params.numericInstId);
  const year4 = normalizeStudentIdYear(params.sessionOrYear);
  const prefix = `${params.entityPrefix}-${instCode3}-${year4}-`;

  const usedIds = new Set<string>();
  let maxSeqForPrefix = 0;

  for (const rec of params.existingRecords || []) {
    if (!rec) continue;
    const idVal = params.extractId(rec).trim();
    if (!idVal) continue;
    usedIds.add(idVal);

    if (idVal.startsWith(prefix)) {
      const tail = idVal.slice(prefix.length);
      if (/^\d+$/.test(tail)) {
        const parsed = parseInt(tail, 10);
        if (Number.isFinite(parsed) && parsed > maxSeqForPrefix) {
          maxSeqForPrefix = parsed;
        }
      }
    }
  }

  let nextSeq = maxSeqForPrefix + 1;
  let candidate = `${prefix}${String(nextSeq).padStart(3, '0')}`;
  while (usedIds.has(candidate)) {
    nextSeq += 1;
    candidate = `${prefix}${String(nextSeq).padStart(3, '0')}`;
  }

  return candidate;
}

export function generateDynamicStudentId(params: {
  existingStudents: Array<any>;
  tenantId?: string | number | null;
  numericInstId?: number | null;
  sessionOrYear?: string | number | null;
}): string {
  return generateDynamicEntityId({
    entityPrefix: 'STD',
    existingRecords: params.existingStudents,
    extractId: (s) => String(s?.student_id || s?.studentId || s?.metaPayload?.student_id || ''),
    tenantId: params.tenantId,
    numericInstId: params.numericInstId,
    sessionOrYear: params.sessionOrYear,
  });
}

export function generateDynamicTeacherId(params: {
  existingTeachers: Array<any>;
  tenantId?: string | number | null;
  numericInstId?: number | null;
  sessionOrYear?: string | number | null;
}): string {
  return generateDynamicEntityId({
    entityPrefix: 'TCH',
    existingRecords: params.existingTeachers,
    extractId: (t) => String(t?.teacher_id || t?.teacherId || t?.metaPayload?.teacher_id || ''),
    tenantId: params.tenantId,
    numericInstId: params.numericInstId,
    sessionOrYear: params.sessionOrYear,
  });
}

export function generateDynamicStaffId(params: {
  existingStaff: Array<any>;
  tenantId?: string | number | null;
  numericInstId?: number | null;
  sessionOrYear?: string | number | null;
}): string {
  return generateDynamicEntityId({
    entityPrefix: 'STF',
    existingRecords: params.existingStaff,
    extractId: (s) =>
      String(
        s?.employee_id ||
          s?.staff_id ||
          s?.staffId ||
          s?.metaPayload?.employee_id ||
          s?.metaPayload?.staff_id ||
          ''
      ),
    tenantId: params.tenantId,
    numericInstId: params.numericInstId,
    sessionOrYear: params.sessionOrYear,
  });
}
