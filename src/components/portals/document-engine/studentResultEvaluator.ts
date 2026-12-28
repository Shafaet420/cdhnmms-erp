import { toBengaliDigits } from '../../../services/documentEngine';
import { formatMeritOrdinalBn } from './documentOptions';
import {
  calculateCanonicalOverallGrade,
  calculateCanonicalSubjectGrade,
  deduplicateStudentMarksBySubject,
  doesMarkMatchStudent,
  findSubjectMetaForMark,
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

  const studentExamMarks = deduplicateStudentMarksBySubject(
    (examMarks || []).filter(
      (m) => (!activeExam?.id || m.exam_id === activeExam.id) && doesMarkMatchStudent(m, student)
    )
  );

  const effectiveClassId = resolveHistoricalExamClassId(studentExamMarks, student);
  const classCurriculumSubjects = (subjects || []).filter(
    (s) => !s.class_id || s.class_id === effectiveClassId || s.class_id === 'all'
  );
  const baseCurriculum = classCurriculumSubjects.length > 0 ? classCurriculumSubjects : (subjects || []);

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
      subject_name: m.subject_name || subjectMeta?.name_bn || subjectMeta?.name_en || `বিষয় ${idx + 1}`,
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
  const liveSubjects: any[] = baseCurriculum.map((sub, idx) => {
    const matchedMark = studentExamMarks.find(
      (m) =>
        m.subject_id === sub.id ||
        (m.subject_name && (m.subject_name === sub.name_bn || m.subject_name === sub.name_en))
    );
    if (matchedMark) {
      usedMarkIds.add(matchedMark.id);
      if (matchedMark.subject_id) usedSubjectKeys.add(String(matchedMark.subject_id));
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
    if (!usedMarkIds.has(m.id) && (!subKey || !usedSubjectKeys.has(subKey))) {
      if (subKey) usedSubjectKeys.add(subKey);
      liveSubjects.push(evaluateMark(m, findSubjectMetaForMark(m, subjects), idx));
    }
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
