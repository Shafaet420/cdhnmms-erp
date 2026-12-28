import { AcademicSubject, ExamMarkItem, Student } from '../../../types';
import { calculateGradeAndPoint, MarkEntryRowState } from './examResultHelpers';
import { doesMarkMatchStudent, normalizeSubjectNameKey } from '../../../utils/examGradingEngine';

export function buildMarksHydrationMap(params: {
  classStudents: Student[];
  examMarks: ExamMarkItem[];
  selectedExamId: string;
  selectedClassId?: string;
  selectedSubjectId: string;
  activeSubject?: AcademicSubject;
  isScopeChanged: boolean;
  dirtyMarks: Record<string, boolean>;
  prevMarks: Record<string, MarkEntryRowState>;
}): Record<string, MarkEntryRowState> {
  const {
    classStudents,
    examMarks,
    selectedExamId,
    selectedClassId,
    selectedSubjectId,
    activeSubject,
    isScopeChanged,
    dirtyMarks,
    prevMarks,
  } = params;
  const next: Record<string, MarkEntryRowState> = {};
  const targetNameBn = normalizeSubjectNameKey(activeSubject?.name_bn);
  const targetNameEn = normalizeSubjectNameKey(activeSubject?.name_en);

  classStudents.forEach((s) => {
    if (!isScopeChanged && dirtyMarks[s.id] && prevMarks[s.id]) {
      next[s.id] = prevMarks[s.id];
      return;
    }
    let existing: ExamMarkItem | undefined;
    for (let i = examMarks.length - 1; i >= 0; i--) {
      const m = examMarks[i];
      if (
        m &&
        m.exam_id === selectedExamId &&
        m.subject_id === selectedSubjectId &&
        (!selectedClassId || !m.class_id || m.class_id === selectedClassId) &&
        doesMarkMatchStudent(m, s)
      ) {
        existing = m;
        break;
      }
    }
    if (!existing && (targetNameBn || targetNameEn)) {
      for (let i = examMarks.length - 1; i >= 0; i--) {
        const m = examMarks[i];
        if (
          !m ||
          m.exam_id !== selectedExamId ||
          (selectedClassId && m.class_id && m.class_id !== selectedClassId) ||
          !doesMarkMatchStudent(m, s)
        ) {
          continue;
        }
        const mName = normalizeSubjectNameKey(m.subject_name);
        if (mName && ((targetNameBn && mName === targetNameBn) || (targetNameEn && mName === targetNameEn))) {
          existing = m;
          break;
        }
      }
    }
    if (existing) {
      const w = Math.round((Number(existing.written_marks) || 0) * 100) / 100;
      const m = Math.round((Number(existing.mcq_marks) || 0) * 100) / 100;
      const v = Math.round((Number(existing.viva_or_practical) || 0) * 100) / 100;
      const abs = Boolean(existing.is_absent);
      next[s.id] = {
        written: abs ? 0 : w,
        mcq: abs ? 0 : m,
        viva: abs ? 0 : v,
        writtenText: abs ? '' : String(w),
        mcqText: abs ? '' : (m > 0 ? String(m) : ''),
        vivaText: abs ? '' : String(v),
        is_absent: abs,
        hasSavedRecord: true,
      };
    } else {
      next[s.id] = {
        written: 0,
        mcq: 0,
        viva: 0,
        writtenText: '',
        mcqText: '',
        vivaText: '',
        is_absent: false,
        hasSavedRecord: false,
      };
    }
  });

  return next;
}

export function buildAutoFillMarksState(
  classStudents: Student[],
  activeSubjFull: number,
  marksState: Record<string, MarkEntryRowState>
): { next: Record<string, MarkEntryRowState>; nextDirty: Record<string, boolean> } {
  const maxWritten = Math.round(activeSubjFull * 0.6);
  const maxViva = Math.max(0, activeSubjFull - maxWritten);
  const next: Record<string, MarkEntryRowState> = {};
  const nextDirty: Record<string, boolean> = {};

  classStudents.forEach((s, idx) => {
    const isAbsent = classStudents.length > 5 && idx === 4;
    const wFactor = Math.max(0.55, 0.96 - (idx % 5) * 0.08);
    const vFactor = Math.max(0.6, 0.94 - (idx % 4) * 0.07);
    const w = isAbsent ? 0 : Math.min(maxWritten, Math.round(maxWritten * wFactor));
    const v = isAbsent ? 0 : Math.min(maxViva, Math.round(maxViva * vFactor));
    next[s.id] = {
      written: w,
      mcq: 0,
      viva: v,
      writtenText: isAbsent ? '' : String(w),
      mcqText: '',
      vivaText: isAbsent ? '' : String(v),
      is_absent: isAbsent,
      hasSavedRecord: marksState[s.id]?.hasSavedRecord ?? false,
    };
    nextDirty[s.id] = true;
  });

  return { next, nextDirty };
}

export function buildClearedMarksState(params: {
  classStudents: Student[];
  examMarks: ExamMarkItem[];
  selectedExamId: string;
  selectedClassId?: string;
  selectedSubjectId: string;
  activeSubject?: AcademicSubject;
}): { next: Record<string, MarkEntryRowState>; nextDirty: Record<string, boolean> } {
  const next = buildMarksHydrationMap({
    classStudents: params.classStudents,
    examMarks: params.examMarks,
    selectedExamId: params.selectedExamId,
    selectedClassId: params.selectedClassId,
    selectedSubjectId: params.selectedSubjectId,
    activeSubject: params.activeSubject,
    isScopeChanged: true,
    dirtyMarks: {},
    prevMarks: {},
  });
  return { next, nextDirty: {} };
}

export function buildMarksSavePayload(params: {
  studentsToSave: Student[];
  marksState: Record<string, MarkEntryRowState>;
  curSubj: AcademicSubject | undefined;
  curSubjFullMarks: number;
  activeSubjPass: number | undefined;
  institutionId: string;
  selectedExamId: string;
  selectedClassId: string;
  selectedSubjectId?: string;
  isMadrasa: boolean;
}): { ok: true; items: any[] } | { ok: false; error: string } {
  const {
    studentsToSave,
    marksState,
    curSubj,
    curSubjFullMarks,
    activeSubjPass,
    institutionId,
    selectedExamId,
    selectedClassId,
    selectedSubjectId,
    isMadrasa,
  } = params;

  const newItems: any[] = [];
  for (const s of studentsToSave) {
    const state = marksState[s.id] || { written: 0, mcq: 0, viva: 0, is_absent: false };
    const isAbsent = Boolean(state.is_absent);
    const writtenVal = isAbsent ? 0 : Math.max(0, Math.round((Number(state.written) || 0) * 100) / 100);
    const mcqVal = isAbsent ? 0 : Math.max(0, Math.round((Number(state.mcq) || 0) * 100) / 100);
    const vivaVal = isAbsent ? 0 : Math.max(0, Math.round((Number(state.viva) || 0) * 100) / 100);
    const total = isAbsent ? 0 : Math.round((writtenVal + mcqVal + vivaVal) * 100) / 100;

    if (!isAbsent && total > curSubjFullMarks) {
      return {
        ok: false,
        error: `${s.name_bn}-এর মোট নম্বর (${total}) বিষয়ের পূর্ণমান (${curSubjFullMarks}) অতিক্রম করেছে।`,
      };
    }

    const evalRes = calculateGradeAndPoint(total, isAbsent, curSubjFullMarks, isMadrasa, activeSubjPass);
    newItems.push({
      institution_id: institutionId,
      exam_id: selectedExamId,
      student_id: s.student_id || s.id,
      student_record_id: s.id,
      student_name: s.name_bn,
      roll_no: s.roll_no,
      class_id: selectedClassId,
      subject_id: curSubj?.id || selectedSubjectId || 'sub-1',
      subject_name: curSubj?.name_bn || 'বিষয়',
      written_marks: writtenVal,
      mcq_marks: mcqVal,
      viva_or_practical: vivaVal,
      marks: total,
      total_marks: total,
      obtained_marks: total,
      full_marks: curSubjFullMarks,
      max_marks: curSubjFullMarks,
      pass_marks: activeSubjPass,
      grade: evalRes.grade,
      gpa: evalRes.gpa,
      is_absent: isAbsent,
      is_locked: false,
    });
  }

  return { ok: true, items: newItems };
}
