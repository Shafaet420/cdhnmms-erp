import React from 'react';
import { Award, Printer, X } from 'lucide-react';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import {
  calculateGradeAndPoint,
  formatMarksheetPositionBn,
  getOverallGradeFromGpa,
  MarkEntryRowState,
  TabulationRowItem,
} from './examResultHelpers';
import {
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

interface ExamMarksheetPreviewModalProps {
  showMarksheetModal: boolean;
  onClose: () => void;
  selectedStudentForMarksheet: any;
  selectedExamId: string;
  selectedClassId?: string;
  selectedSubjectId: string;
  exams: any[];
  classes: any[];
  subjects: any[];
  examMarks: any[];
  resultSummaries: any[];
  tabulationData?: TabulationRowItem[];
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
  selectedClassId,
  selectedSubjectId,
  exams,
  classes,
  subjects,
  examMarks,
  resultSummaries,
  tabulationData,
  marksState,
  dirtyMarksMap,
  isMadrasa,
  getActiveRemarkValue,
}) => {
  if (!showMarksheetModal || !selectedStudentForMarksheet) return null;

  const selectedExam = exams.find((e) => e.id === selectedExamId);

  const rawStdMarks = examMarks.filter(
    (m) =>
      doesMarkMatchStudent(m, selectedStudentForMarksheet) &&
      m.exam_id === selectedExamId &&
      (!selectedClassId || !m.class_id || m.class_id === selectedClassId)
  );

  const effectiveClassId =
    selectedClassId ||
    resolveHistoricalExamClassId(rawStdMarks, selectedStudentForMarksheet, selectedClassId);

  const stdMarks = filterMarksToActiveCurriculum(
    rawStdMarks,
    subjects,
    effectiveClassId || undefined
  );

  const classSubs = deduplicateClassSubjects(subjects, effectiveClassId || undefined);
  const currentSubjs = effectiveClassId ? classSubs : deduplicateClassSubjects(subjects);

  let totalObtained = 0;
  let totalFull = 0;
  let failCount = 0;
  let absentCount = 0;
  let totalGpaPoints = 0;
  let enteredCount = 0;

  const usedMarkIds = new Set<string>();
  const mappedSubjectIds = new Set<string>();
  const mappedSubjectNames = new Set<string>();

  const subjectsData = currentSubjs.map((sub) => {
    const found = findMarkForSubject(stdMarks, sub);
    if (sub?.id) mappedSubjectIds.add(String(sub.id));
    const subNameBn = normalizeSubjectNameKey(sub?.name_bn);
    const subNameEn = normalizeSubjectNameKey(sub?.name_en);
    if (subNameBn) mappedSubjectNames.add(subNameBn);
    if (subNameEn) mappedSubjectNames.add(subNameEn);
    if (found) {
      if (found.id) usedMarkIds.add(found.id);
      if (found.subject_id) mappedSubjectIds.add(String(found.subject_id));
      const foundName = normalizeSubjectNameKey(found.subject_name);
      if (foundName) mappedSubjectNames.add(foundName);
    }
    const isDirtyLive =
      selectedSubjectId === sub.id && Boolean(dirtyMarksMap[selectedStudentForMarksheet.id]);
    const rawLiveEntry = isDirtyLive ? marksState[selectedStudentForMarksheet.id] : undefined;
    const isLiveCleared = Boolean(
      rawLiveEntry &&
        !rawLiveEntry.is_absent &&
        (rawLiveEntry.writtenText ?? '') === '' &&
        (rawLiveEntry.mcqText ?? '') === '' &&
        (rawLiveEntry.vivaText ?? '') === ''
    );
    const liveHasValue = Boolean(
      rawLiveEntry &&
        !isLiveCleared &&
        (rawLiveEntry.is_absent ||
          (rawLiveEntry.writtenText !== undefined ? rawLiveEntry.writtenText !== '' : true) ||
          (rawLiveEntry.mcqText !== undefined && rawLiveEntry.mcqText !== '') ||
          (rawLiveEntry.vivaText !== undefined ? rawLiveEntry.vivaText !== '' : true))
    );
    const liveEntry = liveHasValue ? rawLiveEntry : undefined;
    const effectiveFound = isLiveCleared ? undefined : found;
    const subFull = resolveFullMarks(sub, effectiveFound, 100);
    const subPass = resolvePassMarks(subFull, sub.pass_marks, effectiveFound?.pass_marks);

    if (!effectiveFound && !liveEntry) {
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
      ob = isSubAbsent
        ? 0
        : Math.round(
            ((Number(liveEntry.written) || 0) +
              (Number(liveEntry.mcq) || 0) +
              (Number(liveEntry.viva) || 0)) *
              100
          ) / 100;
    } else if (effectiveFound) {
      isSubAbsent = Boolean(effectiveFound.is_absent);
      ob = resolveObtainedMarks(effectiveFound);
    }

    enteredCount += 1;
    totalObtained += ob;
    totalFull += subFull;

    const evalSub = calculateGradeAndPoint(ob, isSubAbsent, subFull, isMadrasa, subPass);
    const grade = evalSub.letter;
    const gpa = evalSub.gpa.toFixed(2);
    if (isSubAbsent) {
      absentCount++;
      failCount++;
    } else if (evalSub.gpa === 0) {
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

  // Only include remaining active marks when class has no configured curriculum yet (deleted subjects are already excluded by filterMarksToActiveCurriculum)
  const seenExtraSubjects = new Set<string>();
  for (const extraMark of stdMarks) {
    const extraSubId = String(extraMark?.subject_id || '');
    const matchedSubMeta = findSubjectMetaForMark(
      extraMark,
      subjects,
      currentSubjs.length > 0 ? effectiveClassId || undefined : undefined
    );
    const extraNameKey = normalizeSubjectNameKey(
      matchedSubMeta?.name_bn || matchedSubMeta?.name_en || extraMark?.subject_name
    );
    if (
      (extraMark?.id && usedMarkIds.has(extraMark.id)) ||
      (extraSubId && (mappedSubjectIds.has(extraSubId) || seenExtraSubjects.has(extraSubId))) ||
      (extraNameKey && mappedSubjectNames.has(extraNameKey))
    ) {
      continue;
    }
    if (subjects.length > 0 && !matchedSubMeta) {
      continue;
    }
    if (extraSubId) seenExtraSubjects.add(extraSubId);
    if (extraNameKey) mappedSubjectNames.add(extraNameKey);
    const extraFull = resolveFullMarks(matchedSubMeta, extraMark, 100);
    const extraPass = resolvePassMarks(extraFull, matchedSubMeta?.pass_marks, extraMark?.pass_marks);
    const isExtraAbsent = Boolean(extraMark?.is_absent);
    const extraOb = resolveObtainedMarks(extraMark);
    enteredCount += 1;
    totalObtained += extraOb;
    totalFull += extraFull;

    const evalExtra = calculateGradeAndPoint(extraOb, isExtraAbsent, extraFull, isMadrasa, extraPass);
    if (isExtraAbsent) {
      absentCount++;
      failCount++;
    } else if (evalExtra.gpa === 0) {
      failCount++;
    } else {
      totalGpaPoints += evalExtra.gpa;
    }

    subjectsData.push({
      subject_name:
        matchedSubMeta?.name_bn ||
        matchedSubMeta?.name_en ||
        extraMark?.subject_name ||
        'অতিরিক্ত বিষয়',
      full_marks: extraFull,
      obtained_marks: isExtraAbsent ? 'অনুপস্থিত' : extraOb,
      grade: evalExtra.letter,
      gpa: evalExtra.gpa.toFixed(2),
      is_unpublished: false,
    });
  }

  totalObtained = Math.round(totalObtained * 100) / 100;
  const avg = enteredCount > 0 && failCount === 0 ? Number((totalGpaPoints / enteredCount).toFixed(2)) : 0;
  const overallEval =
    enteredCount === 0
      ? { letter: 'অপ্রকাশিত' }
      : getOverallGradeFromGpa(avg, failCount, absentCount, enteredCount, isMadrasa);
  const finalGpa = enteredCount === 0 ? '-' : avg.toFixed(2);
  const finalGrade = overallEval.letter;

  const liveTabRow = (tabulationData || []).find(
    (row) =>
      row.student?.id === selectedStudentForMarksheet.id ||
      (selectedStudentForMarksheet.student_id &&
        row.student?.student_id === selectedStudentForMarksheet.student_id)
  );
  const summaryRecord = (resultSummaries || []).find(
    (r) =>
      r.exam_id === selectedExamId &&
      (r.student_id === selectedStudentForMarksheet.student_id ||
        r.student_id === selectedStudentForMarksheet.id)
  );
  const hasAnyUnsavedLiveEdit = Object.values(dirtyMarksMap || {}).some(Boolean);
  const hasUnsavedLiveEdit = Boolean(dirtyMarksMap?.[selectedStudentForMarksheet.id]);
  const livePosition =
    enteredCount === 0
      ? '-'
      : failCount > 0
      ? 'অনুত্তীর্ণ'
      : hasUnsavedLiveEdit
      ? 'অসংরক্ষিত'
      : liveTabRow && liveTabRow.meritPosition > 0
      ? hasAnyUnsavedLiveEdit
        ? `${formatMarksheetPositionBn(liveTabRow.meritPosition)} (খসড়া)`
        : formatMarksheetPositionBn(liveTabRow.meritPosition)
      : summaryRecord
      ? summaryRecord.passed
        ? formatMarksheetPositionBn(summaryRecord.merit_position)
        : 'অনুত্তীর্ণ'
      : '-';

  const isDraftExam = Boolean(
    selectedExam && selectedExam.status !== 'Published' && !selectedExam.approved_by_principal
  );
  const classObj = classes.find((c) => c.id === effectiveClassId);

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
