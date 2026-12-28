import {
  calculateCanonicalOverallGrade,
  calculateCanonicalSubjectGrade,
  compareMeritCandidates,
  deduplicateClassSubjects,
  deduplicateStudentMarksBySubject,
  doesMarkMatchStudent,
  evaluateStudentMarksAggregate,
  filterMarksToActiveCurriculum,
  findMarkForSubject,
  findSubjectMetaForMark,
  formatBengaliOrdinal,
  normalizeSubjectNameKey,
  resolveFullMarks,
  resolveHistoricalExamClassId,
  resolveObtainedMarks,
  resolvePassMarks,
  toBnDigits,
} from '../../../utils/examGradingEngine';

export interface FourSemSlotSummary {
  slotIndex: number;
  label_bn: string;
  label_en: string;
  short_bn: string;
  exam_id: string;
  exam_title: string;
  is_draft: boolean;
  has_marks: boolean;
  total_obtained: number;
  total_full: number;
  gpa: number;
  gpa_display: string;
  letter_grade: string;
  merit_position: number;
  merit_display: string;
  passed: boolean;
}

export interface FourSemSubjectCell {
  obtained: number | null;
  obtained_display: string;
  highest?: number | null;
  highest_display?: string;
  full_marks: number;
  grade: string;
  gpa: string;
  is_absent: boolean;
  is_failed: boolean;
  is_unpublished: boolean;
}

export interface FourSemSubjectRow {
  subject_key: string;
  subject_name: string;
  full_marks: number;
  highest_marks?: number | null;
  highest_marks_display?: string;
  cells: FourSemSubjectCell[];
  combined: {
    has_marks: boolean;
    total_obtained: number;
    total_full: number;
    avg_obtained: number;
    grade: string;
    gpa: string;
    is_failed: boolean;
  };
}

export interface FourSemFinalSummary {
  has_marks: boolean;
  has_any_draft: boolean;
  evaluated_semesters: number;
  grand_total_obtained: number;
  grand_total_full: number;
  percentage: number;
  cgpa: number;
  cgpa_display: string;
  final_letter_grade: string;
  final_grade_full: string;
  final_merit_position: number;
  final_merit_display: string;
  class_total_students: number;
  passed: boolean;
  status_bn: string;
  status_en: string;
  basis_text: string;
}

export interface FourSemesterEvaluationResult {
  semesters: FourSemSlotSummary[];
  subjects: FourSemSubjectRow[];
  finalSummary: FourSemFinalSummary;
}

const SLOT_META = [
  { label_bn: '১ম সেমিস্টার', label_en: '1st Semester', short_bn: '১ম সেমি.' },
  { label_bn: '২য় সেমিস্টার', label_en: '2nd Semester', short_bn: '২য় সেমি.' },
  { label_bn: '৩য় সেমিস্টার', label_en: '3rd Semester', short_bn: '৩য় সেমি.' },
  { label_bn: '৪র্থ সেমিস্টার', label_en: '4th Semester', short_bn: '৪র্থ সেমি.' },
];

const normalizeDigits = (val?: string | number): string =>
  String(val ?? '')
    .trim()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));

const isAnnualExamLike = (ex: any): boolean => {
  if (!ex) return false;
  const title = String(ex.title || '').toLowerCase();
  const titleBn = String(ex.title_bn || '');
  return (
    ex.exam_type === 'Annual' ||
    title.includes('annual') ||
    titleBn.includes('বার্ষিক') ||
    title.includes('বার্ষিক') ||
    String(ex.id || '').includes('annual')
  );
};

function matchExamSlotIndex(ex: any): number {
  if (!ex) return -1;
  const type = String(ex.exam_type || '').trim().toLowerCase();

  // 1. Explicit canonical exam_type always takes precedence
  if (type === 'term-1') return 0;
  if (type === 'term-2') return 1;
  if (type === 'term-3') return 2;
  if (type === 'term-4' || type === 'annual') return 3;

  // 2. Fallback to normalized ID or Bengali/English title keywords
  const id = String(ex.id || '').toLowerCase();
  const titleText = `${ex.title_bn || ''} ${ex.title || ''}`.toLowerCase();

  if (
    /(?:^|[^a-z0-9])(sem|term)[-_ ]?1(?:$|[^0-9])/.test(id) ||
    /(১ম|প্রথম|1st|first)\s*(সেমিস্টার|সাময়িক|সাময়িক|টার্ম|semester|term|exam)/.test(titleText) ||
    /(অর্ধবার্ষিক|half[- ]?yearly)/.test(titleText)
  ) {
    return 0;
  }
  if (
    /(?:^|[^a-z0-9])(sem|term)[-_ ]?2(?:$|[^0-9])/.test(id) ||
    /(২য়|২য়|দ্বিতীয়|দ্বিতীয়|2nd|second)\s*(সেমিস্টার|সাময়িক|সাময়িক|টার্ম|semester|term|exam)/.test(titleText)
  ) {
    return 1;
  }
  if (
    /(?:^|[^a-z0-9])(sem|term)[-_ ]?3(?:$|[^0-9])/.test(id) ||
    /(৩য়|৩য়|তৃতীয়|তৃতীয়|3rd|third)\s*(সেমিস্টার|সাময়িক|সাময়িক|টার্ম|semester|term|exam)/.test(titleText)
  ) {
    return 2;
  }
  if (
    /(?:^|[^a-z0-9])(sem|term)[-_ ]?4(?:$|[^0-9])/.test(id) ||
    /(৪র্থ|চতুর্থ|4th|fourth)\s*(সেমিস্টার|সাময়িক|সাময়িক|টার্ম|semester|term|exam)/.test(titleText) ||
    isAnnualExamLike(ex)
  ) {
    return 3;
  }
  return -1;
}

function resolveFourSemesterExams(exams: any[], currentSession?: string): Array<any | null> {
  const safeExams = Array.isArray(exams) ? exams.filter(Boolean) : [];
  const normSession = normalizeDigits(currentSession);
  const sessionExams = normSession
    ? safeExams.filter((ex) => normalizeDigits(ex?.academic_session) === normSession)
    : [];
  const pool = sessionExams.length > 0 ? sessionExams : safeExams;

  const slots: Array<any | null> = [null, null, null, null];
  const usedIds = new Set<string>();

  for (const ex of pool) {
    const idx = matchExamSlotIndex(ex);
    if (idx >= 0 && idx < 4 && !slots[idx]) {
      slots[idx] = ex;
      if (ex?.id) usedIds.add(String(ex.id));
    }
  }

  // Fill any empty slots chronologically with remaining exams in the same session pool
  const remaining = pool
    .filter((ex) => ex?.id && !usedIds.has(String(ex.id)))
    .slice()
    .sort((a, b) => String(a?.start_date || '').localeCompare(String(b?.start_date || '')));

  for (let i = 0; i < 4 && remaining.length > 0; i++) {
    if (!slots[i]) {
      slots[i] = remaining.shift() || null;
    }
  }

  return slots;
}

function collectStudentSlotMarks(
  student: any,
  slotIndex: number,
  slotExam: any | null,
  examMarks: any[],
  marksByExamId: Map<string, any[]>,
  examById: Map<string, any>
): any[] {
  const targetExamId = slotExam?.id ? String(slotExam.id) : '';
  const sourceMarks = targetExamId ? marksByExamId.get(targetExamId) || [] : examMarks || [];
  const raw = sourceMarks.filter((m) => {
    if (!m || !doesMarkMatchStudent(m, student)) return false;
    if (targetExamId) return true;
    const ex = examById.get(String(m.exam_id || ''));
    return matchExamSlotIndex(ex || { id: m.exam_id }) === slotIndex;
  });
  return deduplicateStudentMarksBySubject(raw);
}

interface CachedClassCohortState {
  classCohort: any[];
  baseCurriculum: any[];
  cohortEvalByKey: Map<string, any>;
  slotRankByKey: Array<Map<string, number>>;
  finalRankByKey: Map<string, number>;
  slotHighestBySubId: Array<Map<string, number>>;
  slotHighestBySubName: Array<Map<string, number>>;
  scopeMarksToClass: (rawMarks: any[], slotExam: any | null) => any[];
}

interface CachedTenantEvaluationScope {
  scopedExams: any[];
  scopedExamMarks: any[];
  scopedSubjects: any[];
  scopedResultSummaries: any[];
  safeStudents: any[];
  slotExams: Array<any | null>;
  examById: Map<string, any>;
  marksByExamId: Map<string, any[]>;
  subjectById: Map<string, any>;
  classCache: Map<string, CachedClassCohortState>;
}

interface SnapshotCacheEntry {
  studentsRef: any[];
  examsRef: any[];
  examMarksRef: any[];
  subjectsRef: any[];
  resultSummariesRef: any[];
  currentSession: string;
  isMadrasa: boolean;
  tenants: Map<string, CachedTenantEvaluationScope>;
}

let latestSnapshotCache: SnapshotCacheEntry | null = null;

function getOrCreateTenantScope(params: {
  students: any[];
  exams: any[];
  examMarks: any[];
  subjects: any[];
  resultSummaries: any[];
  currentSession?: string;
  isMadrasa: boolean;
  targetInstId: string;
}): CachedTenantEvaluationScope {
  const {
    students,
    exams,
    examMarks,
    subjects,
    resultSummaries,
    currentSession = '',
    isMadrasa,
    targetInstId,
  } = params;

  if (
    !latestSnapshotCache ||
    latestSnapshotCache.studentsRef !== students ||
    latestSnapshotCache.examsRef !== exams ||
    latestSnapshotCache.examMarksRef !== examMarks ||
    latestSnapshotCache.subjectsRef !== subjects ||
    latestSnapshotCache.resultSummariesRef !== resultSummaries ||
    latestSnapshotCache.currentSession !== currentSession ||
    latestSnapshotCache.isMadrasa !== isMadrasa
  ) {
    latestSnapshotCache = {
      studentsRef: students,
      examsRef: exams,
      examMarksRef: examMarks,
      subjectsRef: subjects,
      resultSummariesRef: resultSummaries,
      currentSession,
      isMadrasa,
      tenants: new Map(),
    };
  }

  const cached = latestSnapshotCache.tenants.get(targetInstId);
  if (cached) return cached;

  const matchesTenant = (rec: any): boolean =>
    Boolean(rec) && (!targetInstId || !rec?.institution_id || String(rec.institution_id).trim() === targetInstId);

  const scopedExams = (Array.isArray(exams) ? exams : []).filter(matchesTenant);
  const scopedExamMarks = (Array.isArray(examMarks) ? examMarks : []).filter(matchesTenant);
  const scopedSubjects = (Array.isArray(subjects) ? subjects : []).filter(matchesTenant);
  const scopedResultSummaries = (Array.isArray(resultSummaries) ? resultSummaries : []).filter(matchesTenant);
  const safeStudents = (Array.isArray(students) ? students : []).filter(matchesTenant);

  const slotExams = resolveFourSemesterExams(scopedExams, currentSession);
  const examById = new Map<string, any>();
  scopedExams.forEach((ex) => {
    if (ex?.id) examById.set(String(ex.id), ex);
  });

  const marksByExamId = new Map<string, any[]>();
  scopedExamMarks.forEach((m) => {
    const eid = String(m?.exam_id || '');
    if (!eid) return;
    const list = marksByExamId.get(eid);
    if (list) list.push(m);
    else marksByExamId.set(eid, [m]);
  });

  const subjectById = new Map<string, any>();
  scopedSubjects.forEach((sub) => {
    if (sub?.id) subjectById.set(String(sub.id), sub);
  });

  const scope: CachedTenantEvaluationScope = {
    scopedExams,
    scopedExamMarks,
    scopedSubjects,
    scopedResultSummaries,
    safeStudents,
    slotExams,
    examById,
    marksByExamId,
    subjectById,
    classCache: new Map(),
  };

  latestSnapshotCache.tenants.set(targetInstId, scope);
  return scope;
}

function buildClassCohortState(params: {
  scope: CachedTenantEvaluationScope;
  effectiveClassId: string;
  isMadrasa: boolean;
  extraStudent?: any;
}): CachedClassCohortState {
  const { scope, effectiveClassId, isMadrasa, extraStudent } = params;
  const {
    scopedExamMarks,
    scopedSubjects,
    safeStudents,
    slotExams,
    examById,
    marksByExamId,
  } = scope;

  // Build peer cohort strictly for this class & tenant (including historical classmates with marks in these 4 slots)
  const slotExamIds = new Set(slotExams.map((e) => String(e?.id || '')).filter(Boolean));
  const candidateMarks =
    slotExamIds.size > 0
      ? Array.from(slotExamIds).flatMap((eid) => marksByExamId.get(eid) || [])
      : scopedExamMarks;
  const cohortMap = new Map<string, any>();

  safeStudents.forEach((s) => {
    const sKey = String(s?.id || s?.student_id || '');
    if (!sKey) return;
    if (!effectiveClassId) {
      cohortMap.set(sKey, s);
      return;
    }
    const sSlotMarks = candidateMarks.filter((m) => doesMarkMatchStudent(m, s));
    const hasMarkInTargetClass = sSlotMarks.some(
      (m) => String(m?.class_id || '').trim() === effectiveClassId
    );
    const hasMarkInOtherClass = sSlotMarks.some(
      (m) => Boolean(m?.class_id) && String(m.class_id).trim() !== effectiveClassId
    );
    if (hasMarkInTargetClass || (!hasMarkInOtherClass && String(s?.class_id || '').trim() === effectiveClassId)) {
      cohortMap.set(sKey, s);
    }
  });

  if (extraStudent) {
    const extraKey = String(extraStudent?.id || extraStudent?.student_id || 'target-student');
    if (!cohortMap.has(extraKey)) {
      cohortMap.set(extraKey, extraStudent);
    }
  }
  const classCohort = Array.from(cohortMap.values());

  const classCurriculumSubjects = deduplicateClassSubjects(scopedSubjects, effectiveClassId || undefined);
  const baseCurriculum = effectiveClassId
    ? classCurriculumSubjects
    : deduplicateClassSubjects(scopedSubjects);
  const requiredCount = baseCurriculum.length;

  const scopeMarksToClass = (rawMarks: any[], _slotExam: any | null): any[] => {
    if (scopedSubjects.length === 0) return deduplicateStudentMarksBySubject(rawMarks);
    return filterMarksToActiveCurriculum(rawMarks, scopedSubjects, effectiveClassId || undefined);
  };

  // Evaluate every cohort student across all 4 slots using canonical engine + existing promotion engine rules
  const cohortEvaluations = classCohort.map((std) => {
    const perSlot = SLOT_META.map((_, idx) => {
      const rawMarks = collectStudentSlotMarks(std, idx, slotExams[idx], scopedExamMarks, marksByExamId, examById);
      const sMarks = scopeMarksToClass(rawMarks, slotExams[idx]);
      const agg = evaluateStudentMarksAggregate({
        marks: sMarks,
        subjects: scopedSubjects,
        classId: effectiveClassId || undefined,
        isMadrasa,
      });
      const requiredEntered =
        requiredCount > 0
          ? baseCurriculum.filter((sub) => Boolean(findMarkForSubject(sMarks, sub))).length
          : agg.enteredCount;
      const isFullyEvaluated = requiredCount > 0 ? requiredEntered >= requiredCount : agg.enteredCount > 0;
      return {
        marks: sMarks,
        agg,
        hasMarks: agg.enteredCount > 0,
        isFullyEvaluated,
      };
    });

    const completedSlots = perSlot.filter((s) => s.hasMarks);
    const evaluatedSemesters = completedSlots.length;
    const grandTotalObtained =
      Math.round(perSlot.reduce((acc, s) => acc + s.agg.totalObtained, 0) * 100) / 100;
    const grandTotalFull = perSlot.reduce((acc, s) => acc + s.agg.totalFull, 0);
    const hasAnyFailure = completedSlots.some((s) => s.agg.failCount > 0 || !s.agg.isPassed);
    const cgpa =
      hasAnyFailure || evaluatedSemesters === 0
        ? 0
        : Number(
            (completedSlots.reduce((acc, s) => acc + s.agg.gpa, 0) / evaluatedSemesters).toFixed(2)
          );
    const isPassed = grandTotalObtained > 0 && !hasAnyFailure && cgpa >= 1.0;

    return {
      student: std,
      studentKey: String(std?.id || std?.student_id || ''),
      perSlot,
      evaluatedSemesters,
      grandTotalObtained,
      grandTotalFull,
      hasAnyFailure,
      hasMarks: evaluatedSemesters > 0,
      cgpa,
      isPassed,
    };
  });

  const cohortEvalByKey = new Map<string, any>();
  cohortEvaluations.forEach((ev) => {
    cohortEvalByKey.set(ev.studentKey, ev);
  });

  // Precompute per-semester merit ranks for every student in this class
  const slotRankByKey: Array<Map<string, number>> = SLOT_META.map((_, slotIdx) => {
    const rankMap = new Map<string, number>();
    const rankedSlot = cohortEvaluations
      .filter((c) => c.perSlot[slotIdx]?.hasMarks)
      .slice()
      .sort((a, b) =>
        compareMeritCandidates(
          {
            isPassed: a.perSlot[slotIdx].agg.isPassed,
            hasMarks: a.perSlot[slotIdx].hasMarks,
            isFullyEvaluated: a.perSlot[slotIdx].isFullyEvaluated,
            gpa: a.perSlot[slotIdx].agg.gpa,
            totalObtained: a.perSlot[slotIdx].agg.totalObtained,
            rollNo: a.student?.roll_no,
          },
          {
            isPassed: b.perSlot[slotIdx].agg.isPassed,
            hasMarks: b.perSlot[slotIdx].hasMarks,
            isFullyEvaluated: b.perSlot[slotIdx].isFullyEvaluated,
            gpa: b.perSlot[slotIdx].agg.gpa,
            totalObtained: b.perSlot[slotIdx].agg.totalObtained,
            rollNo: b.student?.roll_no,
          }
        )
      );

    let passRank = 0;
    for (const candidate of rankedSlot) {
      if (candidate.perSlot[slotIdx].agg.isPassed) {
        passRank += 1;
        rankMap.set(candidate.studentKey, passRank);
      } else {
        rankMap.set(candidate.studentKey, 0);
      }
    }
    return rankMap;
  });

  // Precompute final combined 4-semester merit ranks for every student in this class
  const finalRankByKey = new Map<string, number>();
  const finalSorted = cohortEvaluations.slice().sort((a, b) =>
    compareMeritCandidates(
      {
        isPassed: a.isPassed,
        hasMarks: a.hasMarks,
        gpa: a.cgpa,
        totalObtained: a.grandTotalObtained,
        rollNo: a.student?.roll_no,
      },
      {
        isPassed: b.isPassed,
        hasMarks: b.hasMarks,
        gpa: b.cgpa,
        totalObtained: b.grandTotalObtained,
        rollNo: b.student?.roll_no,
      }
    )
  );
  let finalRankCounter = 0;
  for (const item of finalSorted) {
    if (item.isPassed) {
      finalRankCounter += 1;
      finalRankByKey.set(item.studentKey, finalRankCounter);
    } else {
      finalRankByKey.set(item.studentKey, 0);
    }
  }

  // Single-pass precomputation of per-semester class highest obtained mark by canonical subject ID & normalized name
  const slotHighestBySubId: Array<Map<string, number>> = SLOT_META.map(() => new Map<string, number>());
  const slotHighestBySubName: Array<Map<string, number>> = SLOT_META.map(() => new Map<string, number>());

  const activeSubjectLookup = baseCurriculum.length > 0 ? baseCurriculum : scopedSubjects;
  const activeLookupClassId = baseCurriculum.length > 0 ? effectiveClassId || undefined : undefined;

  for (const peer of cohortEvaluations) {
    for (let slotIdx = 0; slotIdx < SLOT_META.length; slotIdx++) {
      const idMap = slotHighestBySubId[slotIdx];
      const nameMap = slotHighestBySubName[slotIdx];
      for (const m of peer.perSlot[slotIdx]?.marks || []) {
        if (!m || Boolean(m.is_absent)) continue;
        const peerOb = resolveObtainedMarks(m);
        const meta = findSubjectMetaForMark(m, activeSubjectLookup, activeLookupClassId);
        const idKeys = [m.subject_id, meta?.id].map((v) => String(v ?? '').trim()).filter(Boolean);
        for (const sid of idKeys) {
          const prev = idMap.get(sid);
          if (prev === undefined || peerOb > prev) idMap.set(sid, peerOb);
        }
        const nameKeys = [m.subject_name, meta?.name_bn, meta?.name_en]
          .map((v) => normalizeSubjectNameKey(v))
          .filter(Boolean);
        for (const sname of nameKeys) {
          const prev = nameMap.get(sname);
          if (prev === undefined || peerOb > prev) nameMap.set(sname, peerOb);
        }
      }
    }
  }

  return {
    classCohort,
    baseCurriculum,
    cohortEvalByKey,
    slotRankByKey,
    finalRankByKey,
    slotHighestBySubId,
    slotHighestBySubName,
    scopeMarksToClass,
  };
}

export function evaluateFourSemesterResult(params: {
  student: any;
  students?: any[];
  exams: any[];
  examMarks: any[];
  subjects: any[];
  resultSummaries: any[];
  currentSession?: string;
  isMadrasa?: boolean;
}): FourSemesterEvaluationResult {
  const {
    student,
    students = [],
    exams = [],
    examMarks = [],
    subjects = [],
    resultSummaries = [],
    currentSession,
    isMadrasa = false,
  } = params;

  const targetInstId = String(student?.institution_id || '').trim();
  const scope = getOrCreateTenantScope({
    students,
    exams,
    examMarks,
    subjects,
    resultSummaries,
    currentSession,
    isMadrasa,
    targetInstId,
  });

  const {
    scopedExamMarks,
    scopedSubjects,
    scopedResultSummaries,
    slotExams,
    examById,
    marksByExamId,
  } = scope;

  // Collect all marks of target student across the 4 resolved slots
  const targetSlotMarks = SLOT_META.map((_, idx) =>
    collectStudentSlotMarks(student, idx, slotExams[idx], scopedExamMarks, marksByExamId, examById)
  );
  const allTargetMarks = targetSlotMarks.flat();
  const effectiveClassId = resolveHistoricalExamClassId(allTargetMarks, student);
  const targetKey = String(student?.id || student?.student_id || 'target-student');

  let cohortState = scope.classCache.get(effectiveClassId);
  if (!cohortState) {
    cohortState = buildClassCohortState({ scope, effectiveClassId, isMadrasa });
    scope.classCache.set(effectiveClassId, cohortState);
  }
  if (student && !cohortState.cohortEvalByKey.has(targetKey)) {
    cohortState = buildClassCohortState({
      scope,
      effectiveClassId,
      isMadrasa,
      extraStudent: student,
    });
  }

  const {
    classCohort,
    baseCurriculum,
    cohortEvalByKey,
    slotRankByKey,
    finalRankByKey,
    slotHighestBySubId,
    slotHighestBySubName,
    scopeMarksToClass,
  } = cohortState;

  const targetCohortEval = cohortEvalByKey.get(targetKey);

  // 1. Per-semester merit positions (reuses existing resultSummaries first with class & tenant match, fallback to cached canonical rank)
  const semesterMeritRanks: number[] = SLOT_META.map((_, slotIdx) => {
    const slotExam = slotExams[slotIdx];
    const targetSlot = targetCohortEval?.perSlot[slotIdx];
    if (!targetSlot?.hasMarks || !targetSlot.agg.isPassed) return 0;

    if (slotExam?.id) {
      const existingSummary = scopedResultSummaries.find(
        (r) =>
          String(r?.exam_id || '') === String(slotExam.id) &&
          (!effectiveClassId || !r?.class_id || String(r.class_id) === effectiveClassId) &&
          (String(r?.student_id || '') === String(student?.student_id || '') ||
            String(r?.student_id || '') === String(student?.id || ''))
      );
      if (existingSummary && existingSummary.passed && Number(existingSummary.merit_position) > 0) {
        return Number(existingSummary.merit_position);
      }
    }

    return slotRankByKey[slotIdx]?.get(targetKey) || 0;
  });

  // 2. Final combined 4-semester merit position (exact match with promotionEngineHelpers.ts)
  const targetFinalMerit = finalRankByKey.get(targetKey) || 0;

  // Build semester slot summary objects
  const semesters: FourSemSlotSummary[] = SLOT_META.map((meta, idx) => {
    const ex = slotExams[idx];
    const slotEval = targetCohortEval?.perSlot[idx];
    const agg = slotEval?.agg;
    const hasMarks = Boolean(slotEval?.hasMarks);
    const isDraft = Boolean(ex && ex.status !== 'Published' && !ex.approved_by_principal);
    const meritPos = semesterMeritRanks[idx] || 0;
    const passed = Boolean(hasMarks && agg?.isPassed);

    return {
      slotIndex: idx,
      label_bn: meta.label_bn,
      label_en: meta.label_en,
      short_bn: meta.short_bn,
      exam_id: String(ex?.id || ''),
      exam_title: ex?.title_bn || ex?.title || meta.label_bn,
      is_draft: isDraft,
      has_marks: hasMarks,
      total_obtained: agg?.totalObtained ?? 0,
      total_full: agg?.totalFull ?? 0,
      gpa: agg?.gpa ?? 0,
      gpa_display: hasMarks ? (agg?.gpa ?? 0).toFixed(2) : '—',
      letter_grade: hasMarks ? agg?.letter || '—' : '—',
      merit_position: meritPos,
      merit_display: !hasMarks
        ? '—'
        : passed && meritPos > 0
        ? formatBengaliOrdinal(meritPos, 'short')
        : 'অনুত্তীর্ণ',
      passed,
    };
  });

  // Build unified subject matrix across all 4 semesters (strictly deduplicated by ID & normalized name)
  const subjectEntries: Array<{ key: string; name: string; fullMarks: number; meta?: any }> = [];
  const seenKeys = new Set<string>();
  const seenNames = new Set<string>();

  const registerSubject = (key: string, name: string, fullMarks: number, meta?: any) => {
    const normName = normalizeSubjectNameKey(name);
    const normKey = String(key || '').trim() || normName;
    if (!normKey || seenKeys.has(normKey) || (normName && seenNames.has(normName))) return;
    seenKeys.add(normKey);
    if (normName) seenNames.add(normName);
    const altNameEn = normalizeSubjectNameKey(meta?.name_en);
    if (altNameEn) seenNames.add(altNameEn);
    subjectEntries.push({ key: normKey, name, fullMarks, meta });
  };

  baseCurriculum.forEach((sub, idx) => {
    const key = String(sub?.id || sub?.name_bn || sub?.name_en || `sub-${idx}`);
    const name = String(sub?.name_bn || sub?.name_en || `বিষয় ${toBnDigits(idx + 1)}`);
    registerSubject(key, name, resolveFullMarks(sub, undefined, 100), sub);
  });

  const targetScopedMarks = SLOT_META.map((_, idx) => scopeMarksToClass(targetSlotMarks[idx] || [], slotExams[idx]));
  const markLookupPool = baseCurriculum.length > 0 ? baseCurriculum : scopedSubjects;
  const markLookupClass = baseCurriculum.length > 0 ? effectiveClassId || undefined : undefined;
  targetScopedMarks.flat().forEach((m, idx) => {
    const meta = findSubjectMetaForMark(m, markLookupPool, markLookupClass);
    const key = String(meta?.id || m?.subject_id || m?.subject_name || `extra-${idx}`);
    const name = String(meta?.name_bn || meta?.name_en || m?.subject_name || `বিষয় ${toBnDigits(idx + 1)}`);
    registerSubject(key, name, resolveFullMarks(meta, m, 100), meta);
  });

  const resolveSlotHighestForEntry = (
    slotIdx: number,
    entry: { key: string; name: string; meta?: any }
  ): number | null => {
    const idMap = slotHighestBySubId[slotIdx];
    const nameMap = slotHighestBySubName[slotIdx];
    const candidates: number[] = [];
    const byKey = idMap.get(entry.key);
    if (byKey !== undefined) candidates.push(byKey);
    if (entry.meta?.id) {
      const byMetaId = idMap.get(String(entry.meta.id));
      if (byMetaId !== undefined) candidates.push(byMetaId);
    }
    const normEntryName = normalizeSubjectNameKey(entry.name);
    if (normEntryName) {
      const byName = nameMap.get(normEntryName);
      if (byName !== undefined) candidates.push(byName);
    }
    const normEntryNameEn = normalizeSubjectNameKey(entry.meta?.name_en);
    if (normEntryNameEn) {
      const byNameEn = nameMap.get(normEntryNameEn);
      if (byNameEn !== undefined) candidates.push(byNameEn);
    }
    return candidates.length > 0 ? Math.max(...candidates) : null;
  };

  const subjectRows: FourSemSubjectRow[] = subjectEntries.map((entry) => {
    let subTotalObtained = 0;
    let subTotalFull = 0;
    let subGpaSum = 0;
    let subEnteredCount = 0;
    let subFailCount = 0;
    let subAbsentCount = 0;
    let overallHighestMark: number | null = null;

    const cells: FourSemSubjectCell[] = SLOT_META.map((_, slotIdx) => {
      const slotHighest = resolveSlotHighestForEntry(slotIdx, entry);
      if (slotHighest !== null && (overallHighestMark === null || slotHighest > overallHighestMark)) {
        overallHighestMark = slotHighest;
      }
      const slotHighestDisplay = slotHighest !== null ? toBnDigits(slotHighest) : '—';

      const slotMarks = targetScopedMarks[slotIdx] || [];
      const matchedMark = findMarkForSubject(
        slotMarks,
        entry.meta || { id: entry.key, name_bn: entry.name }
      );

      if (!matchedMark) {
        return {
          obtained: null,
          obtained_display: '—',
          highest: slotHighest,
          highest_display: slotHighestDisplay,
          full_marks: entry.fullMarks,
          grade: '—',
          gpa: '—',
          is_absent: false,
          is_failed: false,
          is_unpublished: true,
        };
      }

      const isAbsent = Boolean(matchedMark.is_absent);
      const maxM = resolveFullMarks(entry.meta, matchedMark, entry.fullMarks);
      const passMarks = resolvePassMarks(maxM, entry.meta?.pass_marks, matchedMark.pass_marks);
      const ob = resolveObtainedMarks(matchedMark);
      const subEval = calculateCanonicalSubjectGrade({
        obtained: ob,
        fullMarks: maxM,
        passMarks,
        isAbsent,
        isMadrasa,
      });

      subEnteredCount += 1;
      subTotalObtained += ob;
      subTotalFull += maxM;
      if (isAbsent) {
        subAbsentCount += 1;
        subFailCount += 1;
      } else if (!subEval.isPassed) {
        subFailCount += 1;
      } else {
        subGpaSum += subEval.gpa;
      }

      return {
        obtained: ob,
        obtained_display: isAbsent ? 'অনু.' : toBnDigits(ob),
        highest: slotHighest,
        highest_display: slotHighestDisplay,
        full_marks: maxM,
        grade: isAbsent ? 'অনু.' : subEval.letter,
        gpa: subEval.gpa.toFixed(2),
        is_absent: isAbsent,
        is_failed: !subEval.isPassed,
        is_unpublished: false,
      };
    });

    const combinedAvgGpa =
      subEnteredCount > 0 && subFailCount === 0
        ? Number((subGpaSum / subEnteredCount).toFixed(2))
        : 0;
    const combinedOverall =
      subEnteredCount === 0
        ? { letter: '—', isPassed: false }
        : calculateCanonicalOverallGrade({
            avgGpa: combinedAvgGpa,
            failCount: subFailCount,
            absentSubjectCount: subAbsentCount,
            totalSubjects: subEnteredCount,
            isMadrasa,
          });

    return {
      subject_key: entry.key,
      subject_name: entry.name,
      full_marks: entry.fullMarks,
      highest_marks: overallHighestMark,
      highest_marks_display: overallHighestMark !== null ? toBnDigits(overallHighestMark) : '—',
      cells,
      combined: {
        has_marks: subEnteredCount > 0,
        total_obtained: Math.round(subTotalObtained * 100) / 100,
        total_full: subTotalFull,
        avg_obtained: subEnteredCount > 0 ? Math.round((subTotalObtained / subEnteredCount) * 100) / 100 : 0,
        grade: combinedOverall.letter,
        gpa: subEnteredCount > 0 ? combinedAvgGpa.toFixed(2) : '—',
        is_failed: subEnteredCount > 0 && subFailCount > 0,
      },
    };
  });

  // Final executive summary
  const grandTotalObtained = targetCohortEval?.grandTotalObtained ?? 0;
  const grandTotalFull = targetCohortEval?.grandTotalFull ?? 0;
  const evaluatedSemesters = targetCohortEval?.evaluatedSemesters ?? 0;
  const hasMarks = evaluatedSemesters > 0;
  const cgpa = targetCohortEval?.cgpa ?? 0;
  const passed = Boolean(targetCohortEval?.isPassed);
  const hasAnyFailure = Boolean(targetCohortEval?.hasAnyFailure);
  const percentage =
    grandTotalFull > 0 ? Math.round((grandTotalObtained / grandTotalFull) * 10000) / 100 : 0;

  const finalOverallGrade = !hasMarks
    ? { grade: 'অপ্রকাশিত', letter: 'অপ্রকাশিত', isPassed: false }
    : calculateCanonicalOverallGrade({
        avgGpa: cgpa,
        failCount: hasAnyFailure ? 1 : 0,
        totalSubjects: Math.max(1, evaluatedSemesters),
        isMadrasa,
      });

  const hasAnyDraft = semesters.some((s) => s.has_marks && s.is_draft);
  const basisText =
    evaluatedSemesters > 0 && evaluatedSemesters < 4
      ? `${toBnDigits(evaluatedSemesters)}টি সম্পন্ন সেমিস্টারের প্রাপ্ত নম্বর ও গড় জিপিএ অনুযায়ী`
      : '৪টি সেমিস্টারের সমন্বিত প্রাপ্ত নম্বর ও গড় জিপিএ অনুযায়ী';

  return {
    semesters,
    subjects: subjectRows,
    finalSummary: {
      has_marks: hasMarks,
      has_any_draft: hasAnyDraft,
      evaluated_semesters: evaluatedSemesters,
      grand_total_obtained: grandTotalObtained,
      grand_total_full: grandTotalFull,
      percentage,
      cgpa,
      cgpa_display: hasMarks ? cgpa.toFixed(2) : '—',
      final_letter_grade: finalOverallGrade.letter,
      final_grade_full: finalOverallGrade.grade,
      final_merit_position: targetFinalMerit,
      final_merit_display: !hasMarks
        ? '—'
        : passed && targetFinalMerit > 0
        ? formatBengaliOrdinal(targetFinalMerit, 'short')
        : 'অনুত্তীর্ণ',
      class_total_students: classCohort.length,
      passed,
      status_bn: !hasMarks ? 'ফলাফল অপ্রকাশিত' : passed ? 'উত্তীর্ণ (Promoted)' : 'অকৃতকার্য / পুনঃপরীক্ষা',
      status_en: !hasMarks ? 'Unpublished' : passed ? 'Passed' : 'Failed',
      basis_text: basisText,
    },
  };
}
