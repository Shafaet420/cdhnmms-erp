import { toBengaliDigits } from '../../../services/documentEngine';
import { formatMeritOrdinalBn } from './documentOptions';
import {
  calculateCanonicalOverallGrade,
  calculateCanonicalSubjectGrade,
  deduplicateClassSubjects,
  doesMarkMatchStudent,
  filterMarksToActiveCurriculum,
  findMarkForSubject,
  findSubjectMetaForMark,
  normalizeSubjectNameKey,
  resolveFullMarks,
  resolveHistoricalExamClassId,
  resolveObtainedMarks,
  resolvePassMarks,
} from '../../../utils/examGradingEngine';

export interface EvaluatedStudentResult {
  liveSubjects: any[];
  liveGPA: string;
  liveGrade: string;
  liveTotalMarks: string;
  liveMerit: string;
  isDraftExam: boolean;
}

export function evaluateStudentExamResult(params: {
  student: any;
  activeExam: any;
  subjects: any[];
  examMarks: any[];
  resultSummary: any;
  sessionBn: string;
  isMadrasa?: boolean;
}): EvaluatedStudentResult {
  const { student, activeExam, subjects, examMarks, resultSummary, isMadrasa = false } = params;

  const isDraftExam = Boolean(
    activeExam && activeExam.status !== 'Published' && !activeExam.approved_by_principal
  );

  const rawStudentExamMarks = (examMarks || []).filter(
    (m) => (!activeExam?.id || m.exam_id === activeExam.id) && doesMarkMatchStudent(m, student)
  );
  const effectiveClassId = resolveHistoricalExamClassId(rawStudentExamMarks, student);
  const studentExamMarks = filterMarksToActiveCurriculum(
    rawStudentExamMarks,
    subjects || [],
    effectiveClassId || undefined
  );

  const classCurriculumSubjects = deduplicateClassSubjects(subjects || [], effectiveClassId || undefined);
  const baseCurriculum = effectiveClassId
    ? classCurriculumSubjects
    : deduplicateClassSubjects(subjects || []);

  let calcTotalObtained = 0;
  let calcTotalFull = 0;
  let calcFailCount = 0;
  let calcAbsentCount = 0;
  let calcTotalGpaPoints = 0;
  let enteredSubjectCount = 0;

  const evaluateMark = (m: any, subjectMeta: any, idx: number) => {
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

    enteredSubjectCount += 1;
    calcTotalObtained += ob;
    calcTotalFull += maxM;

    if (isAbsent) {
      calcAbsentCount += 1;
      calcFailCount += 1;
    } else if (!subEval.isPassed) {
      calcFailCount += 1;
    } else {
      calcTotalGpaPoints += subEval.gpa;
    }

    return {
      subject_name: subjectMeta?.name_bn || subjectMeta?.name_en || m.subject_name || `বিষয় ${idx + 1}`,
      full_marks: maxM,
      obtained_marks: isAbsent ? 'অনুপস্থিত' : ob,
      grade: subEval.letter,
      gpa: subEval.gpa.toFixed(2),
      is_unpublished: false,
      exam_date: activeExam?.start_date ? toBengaliDigits(activeExam.start_date) : 'নির্ধারিত নয়',
      exam_time: 'নির্ধারিত নয়',
    };
  };

  const usedMarkIds = new Set<string>();
  const usedSubjectKeys = new Set<string>();
  const usedSubjectNames = new Set<string>();
  const liveSubjects: any[] = baseCurriculum.map((sub, idx) => {
    const matchedMark = findMarkForSubject(studentExamMarks, sub);
    if (sub?.id) usedSubjectKeys.add(String(sub.id));
    const subNameBn = normalizeSubjectNameKey(sub?.name_bn);
    const subNameEn = normalizeSubjectNameKey(sub?.name_en);
    if (subNameBn) usedSubjectNames.add(subNameBn);
    if (subNameEn) usedSubjectNames.add(subNameEn);
    if (matchedMark) {
      if (matchedMark.id) usedMarkIds.add(matchedMark.id);
      if (matchedMark.subject_id) usedSubjectKeys.add(String(matchedMark.subject_id));
      const matchedName = normalizeSubjectNameKey(matchedMark.subject_name);
      if (matchedName) usedSubjectNames.add(matchedName);
      return evaluateMark(matchedMark, sub, idx);
    }
    return {
      subject_name: sub.name_bn || sub.name_en || `বিষয় ${idx + 1}`,
      full_marks: resolveFullMarks(sub, undefined, 100),
      obtained_marks: 'অপ্রকাশিত',
      grade: '-',
      gpa: '-',
      is_unpublished: true,
      exam_date: activeExam?.start_date ? toBengaliDigits(activeExam.start_date) : 'নির্ধারিত নয়',
      exam_time: 'নির্ধারিত নয়',
    };
  });

  studentExamMarks.forEach((m, idx) => {
    const subKey = String(m.subject_id || '');
    const meta = findSubjectMetaForMark(m, subjects || [], baseCurriculum.length > 0 ? effectiveClassId || undefined : undefined);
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
    liveSubjects.push(evaluateMark(m, meta, idx));
  });

  const computedAvgGpa =
    enteredSubjectCount > 0 && calcFailCount === 0
      ? Number((calcTotalGpaPoints / enteredSubjectCount).toFixed(2))
      : 0;
  const overall =
    enteredSubjectCount === 0
      ? { letter: 'অপ্রকাশিত', isPassed: false }
      : calculateCanonicalOverallGrade({
          avgGpa: computedAvgGpa,
          failCount: calcFailCount,
          absentSubjectCount: calcAbsentCount,
          totalSubjects: enteredSubjectCount,
          isMadrasa,
        });

  const hasPublishedMarks = enteredSubjectCount > 0;
  const liveGPA = hasPublishedMarks ? computedAvgGpa.toFixed(2) : '-';
  const liveGrade = hasPublishedMarks ? overall.letter : 'অপ্রকাশিত';
  const liveTotalMarks = hasPublishedMarks
    ? `${toBengaliDigits(Math.round(calcTotalObtained * 100) / 100)} / ${toBengaliDigits(calcTotalFull || 100)}`
    : 'অপ্রকাশিত';
  const liveMerit = !hasPublishedMarks
    ? '-'
    : resultSummary
    ? resultSummary.passed && overall.isPassed
      ? formatMeritOrdinalBn(resultSummary.merit_position)
      : 'অনুত্তীর্ণ'
    : !overall.isPassed
    ? 'অনুত্তীর্ণ'
    : '-';

  return {
    liveSubjects,
    liveGPA,
    liveGrade,
    liveTotalMarks,
    liveMerit,
    isDraftExam,
  };
}
