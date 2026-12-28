// Canonical Exam Grading, Evaluation, Merit Ranking & Safe CSV Engine
// Shared across Express backend routes, Tabulation, Student/Guardian Portal, Public Portal, Document Engine & Promotion Engine.

export interface SubjectGradeResult {
  grade: string;
  letter: string;
  gpa: number;
  color: string;
  isAbsent: boolean;
  isPassed: boolean;
}

export interface OverallGradeResult {
  grade: string;
  letter: string;
  color: string;
  isPassed: boolean;
}

export interface EvaluatedMarkEntry {
  raw: any;
  subjectId: string;
  subjectName: string;
  fullMarks: number;
  passMarks?: number;
  obtainedMarks: number;
  isAbsent: boolean;
  grade: string;
  letter: string;
  gpa: number;
  isPassed: boolean;
}

export interface StudentAggregateEvaluation {
  totalObtained: number;
  totalFull: number;
  enteredCount: number;
  failCount: number;
  absentCount: number;
  gpa: number;
  grade: string;
  letter: string;
  isPassed: boolean;
  evaluatedMarks: EvaluatedMarkEntry[];
}

export interface MeritSortable {
  isPassed: boolean;
  hasMarks?: boolean;
  isFullyEvaluated?: boolean;
  gpa: number;
  totalObtained: number;
  rollNo?: string | number;
}

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(value: number | string): string {
  return String(value ?? '').replace(/\d/g, (d) => BN_DIGITS[Number(d)] ?? d);
}

/**
 * Neutralizes spreadsheet formula-injection characters (=, +, @, \t, \r, or '-' followed by expression)
 * while preserving clean '-' placeholder cells, and RFC-4180 escapes double quotes.
 */
export function escapeSafeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^([=+@\t\r]|-.+)/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * ID-first safe mark-to-student matching.
 * Prevents roll-number reuse after annual promotion from mis-attaching historical marks to a different student.
 */
export function doesMarkMatchStudent(mark: any, student: any): boolean {
  if (!mark || !student) return false;
  const markSid = String(mark.student_id ?? '').trim();
  const markRecId = String(mark.student_record_id ?? '').trim();
  const stdId = String(student.id ?? '').trim();
  const stdCode = String(student.student_id ?? '').trim();

  if (markSid || markRecId) {
    if (stdId && (markSid === stdId || markRecId === stdId)) return true;
    if (stdCode && (markSid === stdCode || markRecId === stdCode)) return true;
    return false;
  }

  // Legacy fallback only when mark has no student_id at all
  const stdRoll = String(student.roll_no ?? '').trim();
  const markRoll = String(mark.roll_no ?? '').trim();
  if (!stdRoll || !markRoll) return false;
  const classMatches = !mark.class_id || !student.class_id || mark.class_id === student.class_id;
  return classMatches && markRoll === stdRoll;
}

export function resolveObtainedMarks(mark: any): number {
  if (!mark || Boolean(mark.is_absent)) return 0;
  const direct = mark.obtained_marks ?? mark.total_marks ?? mark.marks;
  if (direct !== undefined && direct !== null && direct !== '') {
    const parsed = Number(direct);
    return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) / 100 : 0;
  }
  const sum =
    (Number(mark.written_marks) || 0) +
    (Number(mark.mcq_marks) || 0) +
    (Number(mark.practical_marks ?? mark.viva_or_practical) || 0);
  return Number.isFinite(sum) && sum >= 0 ? Math.round(sum * 100) / 100 : 0;
}

export function resolveFullMarks(subject?: any, mark?: any, fallbackFull: number = 100): number {
  const candidates = [
    subject?.full_marks,
    subject?.total_marks,
    mark?.max_marks,
    mark?.full_marks,
    fallbackFull,
  ];
  for (const val of candidates) {
    const num = Number(val);
    if (Number.isFinite(num) && num > 0) return num;
  }
  return 100;
}

export function normalizeSubjectNameKey(name?: unknown): string {
  return String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Returns active curriculum subjects for a class (or institution if classId omitted),
 * deduplicating by exact subject ID and normalized subject name (preferring class-specific over 'all').
 */
export function deduplicateClassSubjects<T = any>(
  subjects: T[] | undefined,
  classId?: string | null
): T[] {
  if (!Array.isArray(subjects) || subjects.length === 0) return [];
  const normClassId = String(classId ?? '').trim();
  const filtered = normClassId
    ? subjects.filter(
        (s: any) =>
          !s?.class_id ||
          s.class_id === 'all' ||
          String(s.class_id).trim() === normClassId
      )
    : subjects.slice();

  const result: T[] = [];
  const seenIds = new Set<string>();
  const nameToIdx = new Map<string, number>();

  for (const sub of filtered as any[]) {
    if (!sub) continue;
    const subId = String(sub.id ?? '').trim();
    if (subId && seenIds.has(subId)) continue;

    const nameKey =
      normalizeSubjectNameKey(sub.name_bn) || normalizeSubjectNameKey(sub.name_en);
    const existingIdx = nameKey ? nameToIdx.get(nameKey) : undefined;

    if (existingIdx !== undefined) {
      const existing: any = result[existingIdx];
      const existingIsExact = Boolean(
        normClassId && String(existing?.class_id ?? '').trim() === normClassId
      );
      const currentIsExact = Boolean(
        normClassId && String(sub.class_id ?? '').trim() === normClassId
      );
      // Prefer class-specific subject definition over global 'all' subject with the same name
      if (currentIsExact && !existingIsExact) {
        result[existingIdx] = sub;
        if (subId) seenIds.add(subId);
      }
      continue;
    }

    if (subId) seenIds.add(subId);
    if (nameKey) nameToIdx.set(nameKey, result.length);
    result.push(sub);
  }

  return result;
}

/**
 * Matches a student's mark to a curriculum subject: exact subject_id first, then normalized subject name.
 */
export function findMarkForSubject<T = any>(
  marks: T[] | undefined,
  subject: any
): T | undefined {
  if (!Array.isArray(marks) || marks.length === 0 || !subject) return undefined;
  const subId = String(subject.id ?? '').trim();
  if (subId) {
    const exact = marks.find((m: any) => String(m?.subject_id ?? '').trim() === subId);
    if (exact) return exact;
  }
  const subNameBn = normalizeSubjectNameKey(subject.name_bn);
  const subNameEn = normalizeSubjectNameKey(subject.name_en);
  if (!subNameBn && !subNameEn) return undefined;
  return marks.find((m: any) => {
    const markName = normalizeSubjectNameKey(m?.subject_name);
    return Boolean(
      markName &&
        ((subNameBn && markName === subNameBn) || (subNameEn && markName === subNameEn))
    );
  });
}

/**
 * Deduplicates a student's marks for a single exam by canonical subject key.
 * When activeSubjects is provided, marks with legacy/recreated subject IDs for the same
 * subject name merge into the single canonical subject (exact subject_id match wins over name-only match).
 */
export function deduplicateStudentMarksBySubject<T = any>(
  marks: T[],
  activeSubjects?: any[],
  preferredClassId?: string | null
): T[] {
  const deduped: T[] = [];
  const keyToMeta = new Map<string, { idx: number; isExactId: boolean }>();
  const hasActiveSubjects = Array.isArray(activeSubjects) && activeSubjects.length > 0;

  (marks || []).forEach((m: any, idx) => {
    if (!m) return;
    const matchedSub = hasActiveSubjects
      ? findSubjectMetaForMark(m, activeSubjects, preferredClassId)
      : undefined;
    const isExactId = Boolean(
      matchedSub?.id && String(m.subject_id ?? '').trim() === String(matchedSub.id).trim()
    );
    const key = matchedSub?.id
      ? `sub:${String(matchedSub.id).trim()}`
      : normalizeSubjectNameKey(m.subject_name)
      ? `name:${normalizeSubjectNameKey(m.subject_name)}`
      : String(m.subject_id || `row-${idx}`);

    const existing = keyToMeta.get(key);
    if (existing !== undefined) {
      // Never let a name-only fallback overwrite an exact subject_id match
      if (existing.isExactId && !isExactId) return;
      deduped[existing.idx] = m;
      existing.isExactId = isExactId;
    } else {
      keyToMeta.set(key, { idx: deduped.length, isExactId });
      deduped.push(m);
    }
  });
  return deduped;
}

/**
 * Filters a student's marks to only active curriculum subjects (excluding deleted subjects
 * and subjects from unrelated classes) and deduplicates merged legacy IDs cleanly.
 * Historical DB rows remain untouched; this operates purely in evaluation/rendering logic.
 */
export function filterMarksToActiveCurriculum<T = any>(
  marks: T[] | undefined,
  allSubjects?: any[],
  classId?: string | null
): T[] {
  const safeMarks = Array.isArray(marks) ? marks : [];
  if (safeMarks.length === 0) return [];
  const safeSubjects = Array.isArray(allSubjects) ? allSubjects : [];
  if (safeSubjects.length === 0) {
    return deduplicateStudentMarksBySubject(safeMarks);
  }

  const normClassId = String(classId ?? '').trim();
  const classSubjects = normClassId
    ? deduplicateClassSubjects(safeSubjects, normClassId)
    : deduplicateClassSubjects(safeSubjects);

  // When this class has active curriculum subjects configured, strictly scope to them.
  // When the class has 0 subjects configured yet, still exclude deleted subjects not in institution subjects.
  const useClassScope = Boolean(normClassId && classSubjects.length > 0);
  const lookupPool = useClassScope ? classSubjects : deduplicateClassSubjects(safeSubjects);
  const scopeClassArg = useClassScope ? normClassId : undefined;

  const filtered = safeMarks.filter((m: any) =>
    Boolean(findSubjectMetaForMark(m, lookupPool, scopeClassArg))
  );
  return deduplicateStudentMarksBySubject(filtered, lookupPool, scopeClassArg);
}

/**
 * Resolves the historical class_id for a student's exam marks so promoted students
 * still render and rank against the class they sat the exam in.
 */
export function resolveHistoricalExamClassId(
  studentMarks: any[],
  student?: any,
  explicitClassId?: string | null
): string {
  const explicit = String(explicitClassId || '').trim();
  if (explicit) return explicit;
  const markClass = (studentMarks || []).find((m) => Boolean(m?.class_id))?.class_id;
  if (markClass) return String(markClass).trim();
  return String(student?.class_id || '').trim();
}

/**
 * Resolves the peer cohort for an exam & class, keeping historical classmates intact even after promotion.
 */
export function resolveExamClassCohort(
  allStudents: any[],
  examMarksForExam: any[],
  targetClassId: string,
  targetStudent?: any
): any[] {
  const safeStudents = Array.isArray(allStudents) ? allStudents : [];
  const safeMarks = Array.isArray(examMarksForExam) ? examMarksForExam : [];
  const normClassId = String(targetClassId || '').trim();

  const cohort = safeStudents.filter((s) => {
    const sMarks = safeMarks.filter((m) => doesMarkMatchStudent(m, s));
    if (normClassId) {
      if (sMarks.some((m) => String(m?.class_id || '').trim() === normClassId)) return true;
      if (sMarks.some((m) => Boolean(m?.class_id) && String(m.class_id).trim() !== normClassId)) {
        return false;
      }
      return String(s?.class_id || '').trim() === normClassId;
    }
    return true;
  });

  if (targetStudent && !cohort.some((s) => String(s?.id || '') === String(targetStudent?.id || ''))) {
    cohort.push(targetStudent);
  }
  return cohort;
}

export function resolvePassMarks(
  fullMarks: number,
  subjectPassMarks?: unknown,
  markPassMarks?: unknown
): number | undefined {
  for (const raw of [subjectPassMarks, markPassMarks]) {
    if (raw === undefined || raw === null || raw === '') continue;
    const num = Number(raw);
    if (Number.isFinite(num) && num > 0) {
      return Math.min(fullMarks, num);
    }
  }
  return undefined;
}

export interface GradingScaleRow {
  range: string;
  letter: string;
  gpa: string;
  minPct: number;
  maxPct: number;
}

export const CANONICAL_GRADING_SCALE_ROWS: ReadonlyArray<GradingScaleRow> = [
  { range: '80-100', letter: 'A+', gpa: '5.00', minPct: 80, maxPct: 100 },
  { range: '70-79', letter: 'A', gpa: '4.00', minPct: 70, maxPct: 79 },
  { range: '60-69', letter: 'A-', gpa: '3.50', minPct: 60, maxPct: 69 },
  { range: '50-59', letter: 'B', gpa: '3.00', minPct: 50, maxPct: 59 },
  { range: '40-49', letter: 'C', gpa: '2.00', minPct: 40, maxPct: 49 },
  { range: '33-39', letter: 'D', gpa: '1.00', minPct: 33, maxPct: 39 },
  { range: '0-32', letter: 'F', gpa: '0.00', minPct: 0, maxPct: 32 },
];

export function calculateCanonicalSubjectGrade(params: {
  obtained: number;
  fullMarks?: number;
  passMarks?: number;
  isAbsent?: boolean;
  isMadrasa?: boolean;
}): SubjectGradeResult {
  const { obtained, fullMarks = 100, passMarks, isAbsent = false, isMadrasa = false } = params;

  if (isAbsent) {
    return {
      grade: 'অনুপস্থিত (Absent)',
      letter: 'অনুপস্থিত',
      gpa: 0.0,
      color: 'text-amber-600 dark:text-amber-400',
      isAbsent: true,
      isPassed: false,
    };
  }

  const maxM = Number(fullMarks) > 0 ? Number(fullMarks) : 100;
  const safeObtained = Number.isFinite(Number(obtained)) ? Math.max(0, Number(obtained)) : 0;
  const customPass = resolvePassMarks(maxM, passMarks);

  // Enforce custom subject pass_marks first when configured
  if (customPass !== undefined && safeObtained < customPass) {
    return {
      grade: isMadrasa ? 'F (রাসব/অকৃতকার্য)' : 'F (অকৃতকার্য)',
      letter: 'F',
      gpa: 0.0,
      color: 'text-rose-600',
      isAbsent: false,
      isPassed: false,
    };
  }

  const pct = (safeObtained / maxM) * 100;
  if (pct >= 80) {
    return {
      grade: isMadrasa ? 'A+ (ممتاز)' : 'A+ (অতি উত্তম)',
      letter: 'A+',
      gpa: 5.0,
      color: 'text-emerald-700',
      isAbsent: false,
      isPassed: true,
    };
  }
  if (pct >= 70) {
    return {
      grade: isMadrasa ? 'A (جيد جدا)' : 'A (উত্তম)',
      letter: 'A',
      gpa: 4.0,
      color: 'text-emerald-600',
      isAbsent: false,
      isPassed: true,
    };
  }
  if (pct >= 60) {
    return {
      grade: isMadrasa ? 'A- (جيد)' : 'A- (ভালো)',
      letter: 'A-',
      gpa: 3.5,
      color: 'text-blue-600',
      isAbsent: false,
      isPassed: true,
    };
  }
  if (pct >= 50) {
    return {
      grade: isMadrasa ? 'B (مقبول)' : 'B (সন্তোষজনক)',
      letter: 'B',
      gpa: 3.0,
      color: 'text-amber-600',
      isAbsent: false,
      isPassed: true,
    };
  }
  if (pct >= 40) {
    return {
      grade: 'C (উত্তীর্ণ)',
      letter: 'C',
      gpa: 2.0,
      color: 'text-slate-600',
      isAbsent: false,
      isPassed: true,
    };
  }
  if (customPass !== undefined ? safeObtained >= customPass : pct >= 33) {
    return {
      grade: 'D (উত্তীর্ণ)',
      letter: 'D',
      gpa: 1.0,
      color: 'text-orange-600',
      isAbsent: false,
      isPassed: true,
    };
  }
  return {
    grade: isMadrasa ? 'F (রাসব/অকৃতকার্য)' : 'F (অকৃতকার্য)',
    letter: 'F',
    gpa: 0.0,
    color: 'text-rose-600',
    isAbsent: false,
    isPassed: false,
  };
}

export function calculateCanonicalOverallGrade(params: {
  avgGpa: number;
  failCount: number;
  absentSubjectCount?: number;
  totalSubjects?: number;
  isMadrasa?: boolean;
}): OverallGradeResult {
  const { avgGpa, failCount, absentSubjectCount = 0, totalSubjects = 1, isMadrasa = false } = params;

  if (absentSubjectCount >= totalSubjects && totalSubjects > 0) {
    return {
      grade: 'অনুপস্থিত (সকল পরীক্ষা)',
      letter: 'অনুপস্থিত',
      color: 'text-amber-600',
      isPassed: false,
    };
  }
  if (failCount > 0 || avgGpa < 1.0) {
    if (absentSubjectCount > 0) {
      return {
        grade: `F (${absentSubjectCount}টিতে অনুপস্থিত)`,
        letter: 'F (অনুপস্থিত)',
        color: 'text-rose-600',
        isPassed: false,
      };
    }
    return {
      grade: isMadrasa ? 'F (রাসব/অকৃতকার্য)' : 'F (অকৃতকার্য)',
      letter: 'F',
      color: 'text-rose-600',
      isPassed: false,
    };
  }
  if (avgGpa >= 5.0) {
    return { grade: isMadrasa ? 'A+ (ممتاز)' : 'A+ (অতি উত্তম)', letter: 'A+', color: 'text-emerald-700', isPassed: true };
  }
  if (avgGpa >= 4.0) {
    return { grade: isMadrasa ? 'A (جيد جدا)' : 'A (উত্তম)', letter: 'A', color: 'text-emerald-600', isPassed: true };
  }
  if (avgGpa >= 3.5) {
    return { grade: isMadrasa ? 'A- (جيد)' : 'A- (ভালো)', letter: 'A-', color: 'text-blue-600', isPassed: true };
  }
  if (avgGpa >= 3.0) {
    return { grade: isMadrasa ? 'B (مقبول)' : 'B (সন্তোষজনক)', letter: 'B', color: 'text-amber-600', isPassed: true };
  }
  if (avgGpa >= 2.0) {
    return { grade: 'C (উত্তীর্ণ)', letter: 'C', color: 'text-slate-600', isPassed: true };
  }
  return { grade: 'D (উত্তীর্ণ)', letter: 'D', color: 'text-orange-600', isPassed: true };
}

export function findSubjectMetaForMark(
  mark: any,
  subjects?: any[],
  preferredClassId?: string | null
): any | undefined {
  if (!mark || !Array.isArray(subjects) || subjects.length === 0) return undefined;
  const normClassId = String(preferredClassId ?? '').trim();
  const markSubId = String(mark.subject_id ?? '').trim();
  const markName = normalizeSubjectNameKey(mark.subject_name);

  const isExactClass = (s: any) =>
    Boolean(normClassId && String(s?.class_id ?? '').trim() === normClassId);
  const isClassCompatible = (s: any) =>
    !normClassId ||
    !s?.class_id ||
    s.class_id === 'all' ||
    String(s.class_id).trim() === normClassId;
  const nameMatches = (s: any) => {
    if (!markName) return false;
    const bn = normalizeSubjectNameKey(s?.name_bn);
    const en = normalizeSubjectNameKey(s?.name_en);
    return Boolean((bn && bn === markName) || (en && en === markName));
  };

  if (normClassId) {
    // 1. Exact subject_id match within exact class, then class-compatible ('all')
    if (markSubId) {
      const exactClassId = subjects.find(
        (s) => isExactClass(s) && String(s?.id ?? '').trim() === markSubId
      );
      if (exactClassId) return exactClassId;
      const compatId = subjects.find(
        (s) => isClassCompatible(s) && String(s?.id ?? '').trim() === markSubId
      );
      if (compatId) return compatId;
    }
    // 2. Normalized subject_name match within exact class, then class-compatible ('all')
    if (markName) {
      const exactClassName = subjects.find((s) => isExactClass(s) && nameMatches(s));
      if (exactClassName) return exactClassName;
      const compatName = subjects.find((s) => isClassCompatible(s) && nameMatches(s));
      if (compatName) return compatName;
    }
    return undefined;
  }

  // Without preferredClassId: exact subject_id match first, then normalized subject_name match
  if (markSubId) {
    const exactId = subjects.find((s) => String(s?.id ?? '').trim() === markSubId);
    if (exactId) return exactId;
  }
  if (markName) {
    return subjects.find((s) => nameMatches(s));
  }
  return undefined;
}

export function evaluateStudentMarksAggregate(params: {
  marks: any[];
  subjects?: any[];
  classId?: string | null;
  isMadrasa?: boolean;
}): StudentAggregateEvaluation {
  const { marks, subjects, classId, isMadrasa = false } = params;
  let totalObtained = 0;
  let totalFull = 0;
  let failCount = 0;
  let absentCount = 0;
  let totalGpaPoints = 0;

  const inferredClassId =
    String(classId ?? '').trim() ||
    String((marks || []).find((m: any) => Boolean(m?.class_id))?.class_id ?? '').trim();
  const hasSubjects = Array.isArray(subjects) && subjects.length > 0;
  const dedupedMarks = hasSubjects
    ? filterMarksToActiveCurriculum(marks || [], subjects, inferredClassId || undefined)
    : deduplicateStudentMarksBySubject(marks || []);

  const activeLookup = hasSubjects
    ? inferredClassId && deduplicateClassSubjects(subjects, inferredClassId).length > 0
      ? deduplicateClassSubjects(subjects, inferredClassId)
      : deduplicateClassSubjects(subjects)
    : undefined;
  const lookupClassArg =
    inferredClassId && hasSubjects && deduplicateClassSubjects(subjects, inferredClassId).length > 0
      ? inferredClassId
      : undefined;

  const evaluatedMarks: EvaluatedMarkEntry[] = dedupedMarks.map((m, idx) => {
    const subMeta = findSubjectMetaForMark(m, activeLookup || subjects, lookupClassArg);
    const isAbsent = Boolean(m.is_absent);
    const fullMarks = resolveFullMarks(subMeta, m, 100);
    const passMarks = resolvePassMarks(fullMarks, subMeta?.pass_marks, m.pass_marks);
    const obtainedMarks = resolveObtainedMarks(m);
    const subEval = calculateCanonicalSubjectGrade({
      obtained: obtainedMarks,
      fullMarks,
      passMarks,
      isAbsent,
      isMadrasa,
    });

    totalObtained += obtainedMarks;
    totalFull += fullMarks;
    if (isAbsent) {
      absentCount += 1;
      failCount += 1;
    } else if (!subEval.isPassed) {
      failCount += 1;
    } else {
      totalGpaPoints += subEval.gpa;
    }

    return {
      raw: m,
      subjectId: String(subMeta?.id || m.subject_id || `sub-${idx}`),
      subjectName: String(subMeta?.name_bn || subMeta?.name_en || m.subject_name || `বিষয় ${idx + 1}`),
      fullMarks,
      passMarks,
      obtainedMarks,
      isAbsent,
      grade: subEval.grade,
      letter: subEval.letter,
      gpa: subEval.gpa,
      isPassed: subEval.isPassed,
    };
  });

  const enteredCount = evaluatedMarks.length;
  const avgGpa =
    enteredCount > 0 ? (failCount > 0 ? 0.0 : Number((totalGpaPoints / enteredCount).toFixed(2))) : 0.0;
  const overall =
    enteredCount === 0
      ? { grade: 'অপ্রকাশিত', letter: 'অপ্রকাশিত', color: 'text-slate-400', isPassed: false }
      : calculateCanonicalOverallGrade({
          avgGpa,
          failCount,
          absentSubjectCount: absentCount,
          totalSubjects: enteredCount,
          isMadrasa,
        });

  return {
    totalObtained: Math.round(totalObtained * 100) / 100,
    totalFull,
    enteredCount,
    failCount,
    absentCount,
    gpa: avgGpa,
    grade: overall.grade,
    letter: overall.letter,
    isPassed: overall.isPassed,
    evaluatedMarks,
  };
}

export function compareMeritCandidates(a: MeritSortable, b: MeritSortable): number {
  if (a.isPassed !== b.isPassed) return a.isPassed ? -1 : 1;
  if (a.hasMarks !== undefined && b.hasMarks !== undefined && a.hasMarks !== b.hasMarks) {
    return a.hasMarks ? -1 : 1;
  }
  if (
    a.isFullyEvaluated !== undefined &&
    b.isFullyEvaluated !== undefined &&
    a.isFullyEvaluated !== b.isFullyEvaluated
  ) {
    return a.isFullyEvaluated ? -1 : 1;
  }
  if (Math.abs(b.gpa - a.gpa) > 0.001) return b.gpa - a.gpa;
  if (b.totalObtained !== a.totalObtained) return b.totalObtained - a.totalObtained;
  return String(a.rollNo ?? '9999').localeCompare(String(b.rollNo ?? '9999'), undefined, {
    numeric: true,
  });
}

export function formatBengaliOrdinal(
  pos?: number,
  style: 'short' | 'with_en' | 'with_sthan' = 'short'
): string {
  if (!pos || pos <= 0) return '-';
  const bn = toBnDigits(pos);
  let shortLabel = `${bn}তম`;
  if (pos === 1) shortLabel = `${bn}ম`;
  else if (pos === 2 || pos === 3) shortLabel = `${bn}য়`;
  else if (pos === 4) shortLabel = `${bn}র্থ`;
  else if (pos === 6) shortLabel = `${bn}ষ্ঠ`;
  else if (pos <= 10) shortLabel = `${bn}ম`;

  if (style === 'with_sthan') return `${shortLabel} স্থান`;
  if (style === 'with_en') {
    const enMap: Record<number, string> = {
      1: '1st',
      2: '2nd',
      3: '3rd',
      4: '4th',
      5: '5th',
      6: '6th',
      7: '7th',
      8: '8th',
      9: '9th',
      10: '10th',
    };
    return enMap[pos] ? `${shortLabel} (${enMap[pos]})` : shortLabel;
  }
  return shortLabel;
}
