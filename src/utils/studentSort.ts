import { normalizeBengaliDigits } from './numberValidation';

export type StudentSortMode = 'roll' | 'id';
export type TabulationSortMode = 'merit' | 'roll' | 'id';

interface SortableStudentLike {
  id?: string;
  roll_no?: string | number | null;
  student_id?: string | null;
  name_bn?: string | null;
}

function extractRollOrder(raw: unknown): { hasNum: boolean; num: number; text: string } {
  const normalized = normalizeBengaliDigits(raw as any).trim();
  if (!normalized) {
    return { hasNum: false, num: Number.POSITIVE_INFINITY, text: '' };
  }
  if (/^\d+(\.\d+)?$/.test(normalized)) {
    return { hasNum: true, num: Number(normalized), text: normalized };
  }
  const match = normalized.match(/\d+/);
  if (match) {
    return { hasNum: true, num: Number(match[0]), text: normalized };
  }
  return { hasNum: false, num: Number.POSITIVE_INFINITY, text: normalized };
}

export function compareStudentsByRollOrId(
  a: SortableStudentLike | null | undefined,
  b: SortableStudentLike | null | undefined,
  mode: StudentSortMode = 'roll'
): number {
  const sidA = normalizeBengaliDigits(a?.student_id || a?.id || '').trim();
  const sidB = normalizeBengaliDigits(b?.student_id || b?.id || '').trim();

  if (mode === 'id') {
    if (sidA && !sidB) return -1;
    if (!sidA && sidB) return 1;
    const idCmp = sidA.localeCompare(sidB, undefined, { numeric: true, sensitivity: 'base' });
    if (idCmp !== 0) return idCmp;
  }

  const rollA = extractRollOrder(a?.roll_no);
  const rollB = extractRollOrder(b?.roll_no);
  if (rollA.hasNum && rollB.hasNum && rollA.num !== rollB.num) {
    return rollA.num - rollB.num;
  }
  if (rollA.hasNum !== rollB.hasNum) {
    return rollA.hasNum ? -1 : 1;
  }
  const rollTextCmp = rollA.text.localeCompare(rollB.text, undefined, {
    numeric: true,
    sensitivity: 'base',
  });
  if (rollTextCmp !== 0) return rollTextCmp;

  const fallbackIdCmp = sidA.localeCompare(sidB, undefined, { numeric: true, sensitivity: 'base' });
  if (fallbackIdCmp !== 0) return fallbackIdCmp;

  return String(a?.name_bn || '').localeCompare(String(b?.name_bn || ''), 'bn');
}

export function sortStudentsList<T extends SortableStudentLike>(
  list: T[],
  mode: StudentSortMode = 'roll'
): T[] {
  return [...(list || [])].sort((a, b) => compareStudentsByRollOrId(a, b, mode));
}
