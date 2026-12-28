import {
  calculateCanonicalOverallGrade,
  evaluateStudentMarksAggregate,
} from '../../../utils/examGradingEngine';

export const BANGLA_DAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

export const WORKING_DAYS = [
  'শনিবার',
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
];

export interface UnifiedExamStats {
  gpa: string;
  avgMarks: number;
  grade: string;
  totalSubjects: number;
}

export const computeStudentExamStats = (
  studentMarks: any[],
  matchedResultSummary: any | null,
  subjects: any[] = [],
  isMadrasa = false
): UnifiedExamStats => {
  if (!studentMarks || studentMarks.length === 0) {
    if (matchedResultSummary) {
      const rs = matchedResultSummary as any;
      const totalMaxVal = Number(rs.total_max ?? rs.total_marks ?? 0);
      const totalObtVal = Number(rs.total_obtained ?? rs.obtained_marks ?? 0);
      const pct =
        rs.percentage ??
        (totalMaxVal > 0 ? Math.round((totalObtVal / totalMaxVal) * 100) : 0);
      const gpaVal = Number(rs.gpa ?? 0);
      const computedGrade =
        rs.letter_grade ||
        rs.final_grade ||
        rs.grade ||
        calculateCanonicalOverallGrade({
          avgGpa: gpaVal,
          failCount: gpaVal === 0 ? 1 : 0,
          isMadrasa,
        }).letter;
      return {
        gpa: gpaVal.toFixed(2),
        avgMarks: Math.round(Number(pct || 0)),
        grade: computedGrade,
        totalSubjects: Number(rs.total_subjects || 0),
      };
    }
    return { gpa: '0.00', avgMarks: 0, grade: 'N/A', totalSubjects: 0 };
  }

  const agg = evaluateStudentMarksAggregate({ marks: studentMarks, subjects, isMadrasa });
  const pct = agg.totalFull > 0 ? Math.round((agg.totalObtained / agg.totalFull) * 100) : 0;
  return {
    gpa: agg.gpa.toFixed(2),
    avgMarks: pct,
    grade: agg.letter,
    totalSubjects: agg.enteredCount,
  };
};

export const isDiaryCompletedForStudent = (
  diary: any,
  activeStudentKey?: string,
  activeStudentId?: string
): boolean => {
  if (activeStudentKey && diary?.completed_by_students?.[activeStudentKey]) {
    return Boolean(diary.completed_by_students[activeStudentKey].is_completed);
  }
  if (activeStudentId && diary?.completed_by_students?.[activeStudentId]) {
    return Boolean(diary.completed_by_students[activeStudentId].is_completed);
  }
  return Boolean(diary?.is_completed);
};

export const getDiarySignatureForStudent = (
  diary: any,
  activeStudentKey?: string,
  activeStudentId?: string
): { guardian_signed: boolean; guardian_remarks?: string } => {
  if (activeStudentKey && diary?.signed_by_guardians?.[activeStudentKey]) {
    return diary.signed_by_guardians[activeStudentKey];
  }
  if (activeStudentId && diary?.signed_by_guardians?.[activeStudentId]) {
    return diary.signed_by_guardians[activeStudentId];
  }
  return {
    guardian_signed: Boolean(diary?.guardian_signed),
    guardian_remarks: diary?.guardian_remarks,
  };
};
