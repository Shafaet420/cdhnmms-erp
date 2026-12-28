import {
  calculateCanonicalSubjectGrade,
  compareMeritCandidates,
  deduplicateClassSubjects,
  doesMarkMatchStudent,
  evaluateStudentMarksAggregate,
  filterMarksToActiveCurriculum,
  findMarkForSubject,
  findSubjectMetaForMark,
  formatBengaliOrdinal,
  normalizeSubjectNameKey,
  resolveExamClassCohort,
  resolveFullMarks,
  resolveHistoricalExamClassId,
  resolveObtainedMarks,
  resolvePassMarks,
} from '../../../utils/examGradingEngine';

export interface PublicMarksheetDisplayRow {
  subject_name: string;
  max_marks: number;
  written_marks: number | string;
  viva_or_practical: number | string;
  total_marks: number | string;
  grade: string;
  gpa: string;
  is_absent: boolean;
  is_unpublished: boolean;
}

export interface ComputedPublicMarksheet {
  studentClass: any;
  activeExam: any;
  isExamPublished: boolean;
  marksList: any[];
  displayRows: PublicMarksheetDisplayRow[];
  totalObtained: number;
  maxPossible: number;
  isPassed: boolean;
  avgGpa: string;
  finalGrade: string;
  meritLabel: string;
}

export function computePublicMarksheetData(params: {
  searchedStudent: any;
  resultSelectedExamId: string;
  students: any[];
  classes: any[];
  instClasses: any[];
  subjects: any[];
  exams: any[];
  examMarks: any[];
  resultSummaries: any[];
  isMadrasa?: boolean;
}): ComputedPublicMarksheet {
  const {
    searchedStudent,
    resultSelectedExamId,
    students,
    classes,
    instClasses,
    subjects,
    exams,
    examMarks,
    resultSummaries,
    isMadrasa = false,
  } = params;

  const allStudentMarks = examMarks.filter((m) => doesMarkMatchStudent(m, searchedStudent));
  const publishedExams = exams.filter((e) => e.status === 'Published' || Boolean(e.approved_by_principal));
  const activeExam = resultSelectedExamId
    ? exams.find((e) => e.id === resultSelectedExamId)
    : publishedExams[publishedExams.length - 1];
  const effectiveExamId = activeExam?.id || '';
  const isExamPublished = Boolean(
    activeExam && (activeExam.status === 'Published' || activeExam.approved_by_principal)
  );

  const rawMarksList = effectiveExamId
    ? allStudentMarks.filter((m) => m.exam_id === effectiveExamId)
    : [];
  const effectiveClassId = resolveHistoricalExamClassId(rawMarksList, searchedStudent);
  const marksList = filterMarksToActiveCurriculum(
    rawMarksList,
    subjects || [],
    effectiveClassId || undefined
  );
  const studentClass =
    instClasses.find((c) => c.id === effectiveClassId) ||
    classes.find((c) => c.id === effectiveClassId) ||
    instClasses.find((c) => c.id === searchedStudent.class_id) ||
    classes.find((c) => c.id === searchedStudent.class_id);

  if (!activeExam || !isExamPublished || marksList.length === 0) {
    return {
      studentClass,
      activeExam,
      isExamPublished,
      marksList,
      displayRows: [],
      totalObtained: 0,
      maxPossible: 100,
      isPassed: false,
      avgGpa: '0.00',
      finalGrade: 'F',
      meritLabel: '-',
    };
  }

  const classCurriculum = deduplicateClassSubjects(subjects || [], effectiveClassId || undefined);
  const usedMarkIds = new Set<string>();
  const usedSubjectKeys = new Set<string>();
  const usedSubjectNames = new Set<string>();
  const displayRows: PublicMarksheetDisplayRow[] = [];

  const toDisplayRow = (m: any, subjectMeta?: any): PublicMarksheetDisplayRow => {
    const isAbsent = Boolean(m.is_absent);
    const maxM = resolveFullMarks(subjectMeta, m, 100);
    const passMarks = resolvePassMarks(maxM, subjectMeta?.pass_marks, m.pass_marks);
    const ob = resolveObtainedMarks(m);
    const subEval = calculateCanonicalSubjectGrade({
      obtained: ob,
      fullMarks: maxM,
      passMarks,
      isAbsent,
      isMadrasa,
    });
    const writtenVal = Number(m.written_marks ?? 0) || 0;
    const mcqVal = Number(m.mcq_marks ?? 0) || 0;
    return {
      subject_name: subjectMeta?.name_bn || subjectMeta?.name_en || m.subject_name || 'বিষয়',
      max_marks: maxM,
      written_marks: isAbsent ? '-' : mcqVal > 0 ? `${writtenVal} + ${mcqVal}` : writtenVal,
      viva_or_practical: isAbsent ? '-' : (m.viva_or_practical ?? m.practical_marks ?? 0),
      total_marks: isAbsent ? 'অনুপস্থিত' : ob,
      grade: subEval.letter,
      gpa: subEval.gpa.toFixed(2),
      is_absent: isAbsent,
      is_unpublished: false,
    };
  };

  classCurriculum.forEach((sub) => {
    const matched = findMarkForSubject(marksList, sub);
    if (sub?.id) usedSubjectKeys.add(String(sub.id));
    const subBn = normalizeSubjectNameKey(sub?.name_bn);
    const subEn = normalizeSubjectNameKey(sub?.name_en);
    if (subBn) usedSubjectNames.add(subBn);
    if (subEn) usedSubjectNames.add(subEn);
    if (matched) {
      if (matched.id) usedMarkIds.add(matched.id);
      if (matched.subject_id) usedSubjectKeys.add(String(matched.subject_id));
      const matchedName = normalizeSubjectNameKey(matched.subject_name);
      if (matchedName) usedSubjectNames.add(matchedName);
      displayRows.push(toDisplayRow(matched, sub));
    } else {
      displayRows.push({
        subject_name: sub.name_bn || sub.name_en || 'বিষয়',
        max_marks: resolveFullMarks(sub, undefined, 100),
        written_marks: '-',
        viva_or_practical: '-',
        total_marks: 'অপ্রকাশিত',
        grade: '-',
        gpa: '-',
        is_absent: false,
        is_unpublished: true,
      });
    }
  });

  marksList.forEach((m) => {
    const subKey = String(m.subject_id || '');
    const meta = findSubjectMetaForMark(
      m,
      subjects,
      classCurriculum.length > 0 ? effectiveClassId || undefined : undefined
    );
    const nameKey = normalizeSubjectNameKey(meta?.name_bn || meta?.name_en || m.subject_name);
    if (
      (m.id && usedMarkIds.has(m.id)) ||
      (subKey && usedSubjectKeys.has(subKey)) ||
      (nameKey && usedSubjectNames.has(nameKey))
    ) {
      return;
    }
    if (subKey) usedSubjectKeys.add(subKey);
    if (nameKey) usedSubjectNames.add(nameKey);
    displayRows.push(toDisplayRow(m, meta));
  });

  const agg = evaluateStudentMarksAggregate({
    marks: marksList,
    subjects,
    classId: effectiveClassId || undefined,
    isMadrasa,
  });

  const matchedSummary = (resultSummaries || []).find(
    (r) =>
      r.exam_id === effectiveExamId &&
      (r.student_id === searchedStudent.student_id || r.student_id === searchedStudent.id)
  );

  const totalObtained = agg.totalObtained;
  const maxPossible = agg.totalFull || 100;
  const isPassed = agg.isPassed;
  const avgGpa = agg.gpa.toFixed(2);
  const finalGrade = agg.letter;

  let meritPosNum = matchedSummary?.merit_position || 0;
  if (!matchedSummary) {
    const examMarksForExam = (examMarks || []).filter((m) => m.exam_id === effectiveExamId);
    const classmates = resolveExamClassCohort(
      students,
      examMarksForExam,
      effectiveClassId,
      searchedStudent
    );
    const requiredSubjectsCount = classCurriculum.length;
    const rankedTotals = classmates
      .map((cm) => {
        const cmMarks = filterMarksToActiveCurriculum(
          examMarksForExam.filter((m) => doesMarkMatchStudent(m, cm)),
          subjects || [],
          effectiveClassId || undefined
        );
        if (cmMarks.length > 0) {
          const cmAgg = evaluateStudentMarksAggregate({
            marks: cmMarks,
            subjects,
            classId: effectiveClassId || undefined,
            isMadrasa,
          });
          return {
            id: cm.id,
            rollNo: cm.roll_no || '9999',
            isPassed: cmAgg.isPassed,
            isFullyEvaluated:
              requiredSubjectsCount > 0
                ? cmAgg.enteredCount >= requiredSubjectsCount
                : cmAgg.enteredCount > 0,
            gpa: cmAgg.gpa,
            totalObtained: cmAgg.totalObtained,
          };
        }
        return {
          id: cm.id,
          rollNo: cm.roll_no || '9999',
          isPassed: false,
          isFullyEvaluated: false,
          gpa: 0,
          totalObtained: -1,
        };
      })
      .filter((r) => r.totalObtained >= 0)
      .sort(compareMeritCandidates);
    const passedRanked = rankedTotals.filter((r) => r.isPassed);
    const meritIndex = passedRanked.findIndex((r) => r.id === searchedStudent.id);
    meritPosNum = meritIndex >= 0 ? meritIndex + 1 : 0;
  }

  const meritLabel = !isPassed
    ? 'অনুত্তীর্ণ'
    : meritPosNum <= 0
    ? '-'
    : formatBengaliOrdinal(meritPosNum, 'with_sthan');

  return {
    studentClass,
    activeExam,
    isExamPublished,
    marksList,
    displayRows,
    totalObtained,
    maxPossible,
    isPassed,
    avgGpa,
    finalGrade,
    meritLabel,
  };
}
