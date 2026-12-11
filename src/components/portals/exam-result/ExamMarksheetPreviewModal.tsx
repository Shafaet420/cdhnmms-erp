import React from 'react';
import { Award, Printer, X } from 'lucide-react';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import {
  calculateGradeAndPoint,
  formatMarksheetPositionBn,
  MarkEntryRowState,
} from './examResultHelpers';
import { doesMarkMatchStudent } from '../../../utils/examGradingEngine';

interface ExamMarksheetPreviewModalProps {
  showMarksheetModal: boolean;
  onClose: () => void;
  selectedStudentForMarksheet: any;
  selectedExamId: string;
  selectedSubjectId: string;
  exams: any[];
  classes: any[];
  subjects: any[];
  examMarks: any[];
  resultSummaries: any[];
  marksState: Record<string, MarkEntryRowState>;
  dirtyMarksMap: Record<string, boolean>;
  isMadrasa: boolean;
  getActiveRemarkValue: (studentId: string, altStudentId?: string) => string;
}

export const ExamMarksheetPreviewModal: React.FC<ExamMarksheetPreviewModalProps> = ({
  showMarksheetModal,
  onClose,
  selectedStudentForMarksheet,
  selectedExamId,
  selectedSubjectId,
  exams,
  classes,
  subjects,
  examMarks,
  resultSummaries,
  marksState,
  dirtyMarksMap,
  isMadrasa,
  getActiveRemarkValue,
}) => {
  if (!showMarksheetModal || !selectedStudentForMarksheet) return null;

  const stdMarks = examMarks.filter(
    (m) => doesMarkMatchStudent(m, selectedStudentForMarksheet) && m.exam_id === selectedExamId
  );

  const classSubs = subjects.filter(
    (s) => !s.class_id || s.class_id === 'all' || s.class_id === selectedStudentForMarksheet.class_id
  );
  const currentSubjs = classSubs.length > 0 ? classSubs : subjects;

  let totalObtained = 0;
  let totalFull = 0;
  let failCount = 0;
  let totalGpaPoints = 0;
  let enteredCount = 0;

  const subjectsData = currentSubjs.map((sub) => {
    const found = stdMarks.find((m) => m.subject_id === sub.id);
    const subFull = Number(sub.full_marks || found?.max_marks || 100) || 100;
    const subPass =
      sub.pass_marks !== undefined && Number(sub.pass_marks) > 0
        ? Number(sub.pass_marks)
        : found?.pass_marks !== undefined && Number(found.pass_marks) > 0
        ? Number(found.pass_marks)
        : undefined;
    const isDirtyLive =
      selectedSubjectId === sub.id && Boolean(dirtyMarksMap[selectedStudentForMarksheet.id]);
    const rawLiveEntry = isDirtyLive ? marksState[selectedStudentForMarksheet.id] : undefined;
    const liveHasValue = Boolean(
      rawLiveEntry &&
        (rawLiveEntry.is_absent ||
          (rawLiveEntry.writtenText !== undefined ? rawLiveEntry.writtenText !== '' : true) ||
          (rawLiveEntry.vivaText !== undefined ? rawLiveEntry.vivaText !== '' : true))
    );
    const liveEntry = liveHasValue ? rawLiveEntry : undefined;

    if (!found && !liveEntry) {
      return {
        subject_name: sub.name_bn || sub.name_en || 'বিষয়',
        full_marks: subFull,
        obtained_marks: 'অপ্রকাশিত',
        grade: '-',
        gpa: '-',
        is_unpublished: true,
      };
    }

    let ob = 0;
    let isSubAbsent = false;
    if (liveEntry) {
      isSubAbsent = Boolean(liveEntry.is_absent);
      ob = isSubAbsent ? 0 : (Number(liveEntry.written) || 0) + (Number(liveEntry.viva) || 0);
    } else if (found) {
      isSubAbsent = Boolean(found.is_absent);
      ob = isSubAbsent
        ? 0
        : Number(
            found.obtained_marks ??
              found.total_marks ??
              found.marks ??
              (found.written_marks || 0) + (found.viva_or_practical || 0)
          ) || 0;
    }

    enteredCount += 1;
    totalObtained += ob;
    totalFull += subFull;

    const evalSub = calculateGradeAndPoint(ob, isSubAbsent, subFull, isMadrasa, subPass);
    const grade = evalSub.letter;
    const gpa = evalSub.gpa.toFixed(2);
    if (isSubAbsent || evalSub.gpa === 0) {
      failCount++;
    } else {
      totalGpaPoints += evalSub.gpa;
    }

    return {
      subject_name: sub.name_bn || sub.name_en || 'বিষয়',
      full_marks: subFull,
      obtained_marks: isSubAbsent ? 'অনুপস্থিত' : ob,
      grade,
      gpa,
      is_unpublished: false,
    };
  });

  let finalGpa = enteredCount === 0 ? '-' : '0.00';
  let finalGrade = enteredCount === 0 ? 'অপ্রকাশিত' : 'F';

  if (failCount === 0 && enteredCount > 0) {
    const avg = totalGpaPoints / enteredCount;
    finalGpa = avg.toFixed(2);
    if (avg >= 5) finalGrade = 'A+';
    else if (avg >= 4) finalGrade = 'A';
    else if (avg >= 3.5) finalGrade = 'A-';
    else if (avg >= 3) finalGrade = 'B';
    else if (avg >= 2) finalGrade = 'C';
    else finalGrade = 'D';
  }

  const summaryRecord = (resultSummaries || []).find(
    (r) =>
      r.exam_id === selectedExamId &&
      (r.student_id === selectedStudentForMarksheet.student_id ||
        r.student_id === selectedStudentForMarksheet.id)
  );
  const livePosition =
    enteredCount === 0
      ? '-'
      : summaryRecord
      ? summaryRecord.passed
        ? formatMarksheetPositionBn(summaryRecord.merit_position)
        : 'অনুত্তীর্ণ'
      : failCount > 0
      ? 'অনুত্তীর্ণ'
      : '-';

  const selectedExam = exams.find((e) => e.id === selectedExamId);
  const isDraftExam = Boolean(
    selectedExam && selectedExam.status !== 'Published' && !selectedExam.approved_by_principal
  );
  const classObj = classes.find((c) => c.id === selectedStudentForMarksheet.class_id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-4xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        <div className="p-3 sm:p-4 bg-emerald-800 text-white flex items-center justify-between gap-2 shrink-0 no-print">
          <h3 className="font-bold text-xs sm:text-base flex items-center gap-2 truncate">
            <Award className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <span className="truncate">অফিসিয়াল একাডেমিক ট্রান্সক্রিপ্ট ও নম্বরপত্র (Official Marksheet)</span>
          </h3>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                printElement(
                  (document.querySelector('#marksheet-modal-print-area .print-area') as HTMLElement) ||
                    document.getElementById('marksheet-modal-print-area'),
                  `Marksheet - ${selectedStudentForMarksheet.name_bn}`
                )
              }
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
              title="মার্কশিট প্রিন্ট / ডাউনলোড"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div id="marksheet-modal-print-area" className="flex-1 overflow-y-auto overflow-x-auto p-2 sm:p-6">
          <DocumentRenderer
            documentType="Marksheet"
            data={{
              student_name: selectedStudentForMarksheet.name_bn,
              name_bn: selectedStudentForMarksheet.name_bn,
              student_id: selectedStudentForMarksheet.student_id,
              roll_no: selectedStudentForMarksheet.roll_no,
              father_name: selectedStudentForMarksheet.father_name,
              mother_name: selectedStudentForMarksheet.mother_name,
              class_name: classObj?.name_bn || classObj?.name || 'অজানা শ্রেণি',
              exam_name: selectedExam?.title_bn || selectedExam?.title || 'একাডেমিক ট্রান্সক্রিপ্ট',
              exam_title: selectedExam?.title_bn || selectedExam?.title || 'একাডেমিক ট্রান্সক্রিপ্ট',
              subjects: subjectsData,
              total_marks: enteredCount === 0 ? 'অপ্রকাশিত' : `${totalObtained} / ${totalFull}`,
              final_grade: finalGrade,
              final_gpa: finalGpa,
              position: livePosition,
              teacher_remarks: getActiveRemarkValue(
                selectedStudentForMarksheet.id,
                selectedStudentForMarksheet.student_id
              ),
              is_draft_exam: isDraftExam,
            }}
          />
        </div>
      </div>
    </div>
  );
};
