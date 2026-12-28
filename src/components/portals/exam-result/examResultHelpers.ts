import {
  calculateCanonicalSubjectGrade,
  calculateCanonicalOverallGrade,
  compareMeritCandidates,
  doesMarkMatchStudent,
  escapeSafeCsvCell,
  filterMarksToActiveCurriculum,
  findMarkForSubject,
  findSubjectMetaForMark,
  formatBengaliOrdinal,
  normalizeSubjectNameKey,
  resolveFullMarks,
  resolveObtainedMarks,
  resolvePassMarks,
} from '../../../utils/examGradingEngine';
import { normalizeBengaliDigits } from '../../../utils/numberValidation';

export type ExamResultTab =
  | 'exams'
  | 'marks_entry'
  | 'tabulation'
  | 'seating_plan'
  | 'promotion'
  | 'ai_remarks'
  | 'question_generator';

export interface MarkEntryRowState {
  written: number;
  mcq: number;
  viva: number;
  writtenText?: string;
  mcqText?: string;
  vivaText?: string;
  is_absent?: boolean;
  hasSavedRecord?: boolean;
}

export interface SubjectBreakdownItem {
  subject_id: string;
  subject_name: string;
  full_marks: number;
  obtained_marks: string | number;
  is_absent: boolean;
  is_unpublished: boolean;
  grade: string;
  letter: string;
  gpa: number;
}

export interface TabulationRowItem {
  student: any;
  subjectBreakdown: SubjectBreakdownItem[];
  enteredCount: number;
  requiredEnteredCount: number;
  requiredSubjectsCount: number;
  isFullyEvaluated: boolean;
  totalObtained: number;
  totalFull: number;
  failCount: number;
  absentCount: number;
  gpa: number;
  grade: string;
  letter: string;
  isPassed: boolean;
  meritPosition: number;
  meritPositionBn: string;
}

// Standard Bangladesh NCTB & Madrasah Grading Scale via canonical engine
export function calculateGradeAndPoint(
  total: number,
  isAbsent: boolean = false,
  fullMarks: number = 100,
  isMadrasa: boolean = false,
  passMarks?: number
) {
  return calculateCanonicalSubjectGrade({
    obtained: total,
    fullMarks,
    passMarks,
    isAbsent,
    isMadrasa,
  });
}

// Calculate Overall Grade based on Average GPA and absent count via canonical engine
export function getOverallGradeFromGpa(
  avgGpa: number,
  failCount: number,
  absentSubjectCount: number = 0,
  totalSubjects: number = 1,
  isMadrasa: boolean = false
) {
  return calculateCanonicalOverallGrade({
    avgGpa,
    failCount,
    absentSubjectCount,
    totalSubjects,
    isMadrasa,
  });
}

// Bengali ordinal numeral formatter (merit list)
export function formatMeritPositionBn(pos: number): string {
  return formatBengaliOrdinal(pos, 'with_en');
}

// Bengali ordinal numeral formatter (marksheet)
export function formatMarksheetPositionBn(n?: number): string {
  return formatBengaliOrdinal(n, 'short');
}

export function computeTabulationData(params: {
  classStudents: any[];
  examMarks: any[];
  selectedExamId: string;
  selectedClassId?: string;
  classSubjects: any[];
  allSubjects?: any[];
  requiredSubjectsCountOverride?: number;
  requiredSubjectIds?: string[];
  includeArchivedSubjects?: boolean;
  marksState: Record<string, MarkEntryRowState>;
  dirtyMarksMap: Record<string, boolean>;
  selectedSubjectId: string;
  isMadrasa: boolean;
}): TabulationRowItem[] {
  const {
    classStudents,
    examMarks,
    selectedExamId,
    selectedClassId,
    classSubjects,
    allSubjects,
    requiredSubjectsCountOverride,
    requiredSubjectIds,
    includeArchivedSubjects = true,
    marksState,
    dirtyMarksMap,
    selectedSubjectId,
    isMadrasa,
  } = params;

  const subjectLookupPool = allSubjects && allSubjects.length > 0 ? allSubjects : classSubjects;
  const requiredSubjectsCount =
    typeof requiredSubjectsCountOverride === 'number'
      ? requiredSubjectsCountOverride
      : classSubjects.length;
  const requiredSubjectIdSet = new Set<string>(
    Array.isArray(requiredSubjectIds) && requiredSubjectIds.length > 0
      ? requiredSubjectIds.map(String)
      : classSubjects.slice(0, requiredSubjectsCount).map((sub) => String(sub?.id || ''))
  );

  const list = classStudents.map((std) => {
    const rawStdMarks = examMarks.filter(
      (m) =>
        m.exam_id === selectedExamId &&
        doesMarkMatchStudent(m, std) &&
        (!selectedClassId || !m.class_id || m.class_id === selectedClassId)
    );
    const stdMarks = filterMarksToActiveCurriculum(
      rawStdMarks,
      subjectLookupPool,
      selectedClassId || undefined
    );

    let totalObtained = 0;
    let totalFull = 0;
    let failCount = 0;
    let totalGpaPoints = 0;
    let absentCount = 0;
    let enteredCount = 0;
    let requiredEnteredCount = 0;

    const usedMarkIds = new Set<string>();
    const mappedSubjectIds = new Set<string>();
    const mappedSubjectNames = new Set<string>();

    const subjectBreakdown: SubjectBreakdownItem[] = classSubjects.map((sub) => {
      const found = findMarkForSubject(stdMarks, sub);
      if (sub?.id) mappedSubjectIds.add(String(sub.id));
      const subBn = normalizeSubjectNameKey(sub?.name_bn);
      const subEn = normalizeSubjectNameKey(sub?.name_en);
      if (subBn) mappedSubjectNames.add(subBn);
      if (subEn) mappedSubjectNames.add(subEn);
      if (found) {
        if (found.id) usedMarkIds.add(found.id);
        if (found.subject_id) mappedSubjectIds.add(String(found.subject_id));
        const foundName = normalizeSubjectNameKey(found.subject_name);
        if (foundName) mappedSubjectNames.add(foundName);
      }
      const isDirtyLive = selectedSubjectId === sub.id && Boolean(dirtyMarksMap[std.id]);
      const rawActiveInput = isDirtyLive ? marksState[std.id] : undefined;
      const isLiveCleared = Boolean(
        rawActiveInput &&
          !rawActiveInput.is_absent &&
          (rawActiveInput.writtenText ?? '') === '' &&
          (rawActiveInput.mcqText ?? '') === '' &&
          (rawActiveInput.vivaText ?? '') === ''
      );
      const activeInputHasValue = Boolean(
        rawActiveInput &&
          !isLiveCleared &&
          (rawActiveInput.is_absent ||
            (rawActiveInput.writtenText !== undefined ? rawActiveInput.writtenText !== '' : true) ||
            (rawActiveInput.mcqText !== undefined && rawActiveInput.mcqText !== '') ||
            (rawActiveInput.vivaText !== undefined ? rawActiveInput.vivaText !== '' : true))
      );
      const activeInput = activeInputHasValue ? rawActiveInput : undefined;
      const effectiveFound = isLiveCleared ? undefined : found;
      const full = resolveFullMarks(sub, effectiveFound, 100);
      const passMarks = resolvePassMarks(full, sub.pass_marks, effectiveFound?.pass_marks);

      if (!effectiveFound && !activeInput) {
        return {
          subject_id: sub.id,
          subject_name: sub.name_bn || sub.name_en || 'বিষয়',
          full_marks: full,
          obtained_marks: 'অপ্রকাশিত' as string | number,
          is_absent: false,
          is_unpublished: true,
          grade: '-',
          letter: '-',
          gpa: 0,
        };
      }

      let ob = 0;
      let isSubAbsent = false;
      if (activeInput) {
        isSubAbsent = Boolean(activeInput.is_absent);
        ob = isSubAbsent
          ? 0
          : Math.round(
              ((Number(activeInput.written) || 0) +
                (Number(activeInput.mcq) || 0) +
                (Number(activeInput.viva) || 0)) *
                100
            ) / 100;
      } else if (effectiveFound) {
        isSubAbsent = Boolean(effectiveFound.is_absent);
        ob = resolveObtainedMarks(effectiveFound);
      }

      enteredCount += 1;
      if (requiredSubjectIdSet.has(String(sub.id))) {
        requiredEnteredCount += 1;
      }
      totalObtained += ob;
      totalFull += full;

      const subEval = calculateGradeAndPoint(ob, isSubAbsent, full, isMadrasa, passMarks);
      if (isSubAbsent) {
        absentCount++;
        failCount++;
      } else if (subEval.gpa === 0) {
        failCount++;
      } else {
        totalGpaPoints += subEval.gpa;
      }

      return {
        subject_id: sub.id,
        subject_name: sub.name_bn || sub.name_en || 'বিষয়',
        full_marks: full,
        obtained_marks: (isSubAbsent ? 'অনুপস্থিত' : ob) as string | number,
        is_absent: isSubAbsent,
        is_unpublished: false,
        grade: subEval.grade,
        letter: subEval.letter,
        gpa: subEval.gpa,
      };
    });

    const seenExtraSubjects = new Set<string>();
    for (const extraMark of stdMarks) {
      const extraSubId = String(extraMark?.subject_id || '');
      const extraSubMeta = findSubjectMetaForMark(
        extraMark,
        subjectLookupPool,
        classSubjects.length > 0 ? selectedClassId || undefined : undefined
      );
      const extraNameKey = normalizeSubjectNameKey(
        extraSubMeta?.name_bn || extraSubMeta?.name_en || extraMark?.subject_name
      );
      if (
        (extraMark?.id && usedMarkIds.has(extraMark.id)) ||
        (extraSubId && (mappedSubjectIds.has(extraSubId) || seenExtraSubjects.has(extraSubId))) ||
        (extraNameKey && mappedSubjectNames.has(extraNameKey))
      ) {
        continue;
      }
      if (subjectLookupPool.length > 0 && !extraSubMeta && !includeArchivedSubjects) {
        continue;
      }
      if (extraSubId) seenExtraSubjects.add(extraSubId);
      if (extraNameKey) mappedSubjectNames.add(extraNameKey);
      const extraFull = resolveFullMarks(extraSubMeta, extraMark, 100);
      const extraPass = resolvePassMarks(extraFull, extraSubMeta?.pass_marks, extraMark?.pass_marks);
      const isExtraAbsent = Boolean(extraMark?.is_absent);
      const extraOb = resolveObtainedMarks(extraMark);
      enteredCount += 1;
      totalObtained += extraOb;
      totalFull += extraFull;
      const extraEval = calculateGradeAndPoint(extraOb, isExtraAbsent, extraFull, isMadrasa, extraPass);
      if (isExtraAbsent) {
        absentCount++;
        failCount++;
      } else if (extraEval.gpa === 0) {
        failCount++;
      } else {
        totalGpaPoints += extraEval.gpa;
      }
    }

    totalObtained = Math.round(totalObtained * 100) / 100;
    const avgGpa =
      enteredCount > 0 ? (failCount > 0 ? 0.0 : Number((totalGpaPoints / enteredCount).toFixed(2))) : 0;

    const overallEval =
      enteredCount === 0
        ? { grade: 'অপ্রকাশিত', letter: 'অপ্রকাশিত', color: 'text-slate-400' }
        : getOverallGradeFromGpa(avgGpa, failCount, absentCount, enteredCount, isMadrasa);
    const isPassed = enteredCount > 0 && failCount === 0 && avgGpa >= 1.0;
    const isFullyEvaluated =
      requiredSubjectsCount > 0 ? requiredEnteredCount >= requiredSubjectsCount : enteredCount > 0;

    return {
      student: std,
      subjectBreakdown,
      enteredCount,
      requiredEnteredCount,
      requiredSubjectsCount,
      isFullyEvaluated,
      totalObtained,
      totalFull,
      failCount,
      absentCount,
      gpa: avgGpa,
      grade: overallEval.grade,
      letter: overallEval.letter,
      isPassed,
    };
  });

  // Sort identically to resultSummaries via canonical tie-breaker
  list.sort((a, b) =>
    compareMeritCandidates(
      {
        isPassed: a.isPassed,
        hasMarks: a.enteredCount > 0,
        isFullyEvaluated: a.isFullyEvaluated,
        gpa: a.gpa,
        totalObtained: a.totalObtained,
        rollNo: a.student?.roll_no,
      },
      {
        isPassed: b.isPassed,
        hasMarks: b.enteredCount > 0,
        isFullyEvaluated: b.isFullyEvaluated,
        gpa: b.gpa,
        totalObtained: b.totalObtained,
        rollNo: b.student?.roll_no,
      }
    )
  );

  let passedRank = 0;
  return list.map((item) => {
    if (item.isPassed) passedRank += 1;
    const rank = item.isPassed ? passedRank : 0;
    return {
      ...item,
      meritPosition: rank,
      meritPositionBn: rank > 0 ? formatMeritPositionBn(rank) : '-',
    };
  });
}

export function exportTabulationCSV(params: {
  tabulationData: TabulationRowItem[];
  classSubjects: any[];
  selectedExam?: any;
  selectedClass?: any;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}) {
  const { tabulationData, classSubjects, selectedExam, selectedClass, showToast } = params;
  if (!tabulationData || tabulationData.length === 0) {
    showToast('এক্সপোর্ট করার জন্য কোনো ট্যাবুলেশন ডাটা পাওয়া যায়নি।', 'warning');
    return;
  }
  const csvEsc = escapeSafeCsvCell;
  const headerCells = [
    'মেধাক্রম',
    'রোল',
    'নাম',
    'আইডি',
    ...classSubjects.map((sub) => sub.name_bn || sub.name_en || 'বিষয়'),
    'সর্বমোট প্রাপ্ত নম্বর',
    'মোট পূর্ণমান',
    'গড় জিপিএ',
    'লেটার গ্রেড',
    'ফলাফল',
  ];
  const headers = headerCells.map(csvEsc).join(',') + '\n';

  const rows = tabulationData
    .map((item) => {
      const cells: unknown[] = [
        item.meritPosition > 0 ? item.meritPosition : '-',
        item.student.roll_no,
        item.student.name_bn,
        item.student.student_id,
        ...item.subjectBreakdown.map((s) => s.obtained_marks),
        item.enteredCount === 0 ? 'অপ্রকাশিত' : item.totalObtained,
        item.totalFull,
        item.enteredCount === 0 ? '-' : item.gpa.toFixed(2),
        item.grade,
        item.enteredCount === 0 ? 'অপ্রকাশিত' : item.isPassed ? 'উত্তীর্ণ (Passed)' : 'অনুত্তীর্ণ (Failed)',
      ];
      return cells.map(csvEsc).join(',');
    })
    .join('\n');

  const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tabulation_${selectedClass?.name_bn || 'class'}_${selectedExam?.title_bn || 'exam'}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('ট্যাবুলেশন শিট CSV এক্সপোর্ট সম্পন্ন হয়েছে।', 'success');
}

const toPdfSafeAscii = (raw: unknown, fallback: string = '-'): string => {
  const normalized = normalizeBengaliDigits(String(raw ?? '')).trim();
  const ascii = normalized.replace(/[^\x20-\x7E]/g, '').replace(/\s+/g, ' ').trim();
  return ascii || fallback;
};

const toPdfSafeGrade = (item: TabulationRowItem): string => {
  if (item.enteredCount === 0) return '-';
  if (item.absentCount >= item.enteredCount) return 'AB';
  const letterAscii = toPdfSafeAscii(item.letter || item.grade.split(' ')[0], '');
  if (letterAscii) return letterAscii;
  return item.isPassed ? 'PASS' : 'F';
};

export function exportTabulationPDF(params: {
  tabulationData: TabulationRowItem[];
  selectedExam?: any;
  selectedClass?: any;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}) {
  const { tabulationData, selectedExam, selectedClass, showToast } = params;
  if (!tabulationData || tabulationData.length === 0) {
    showToast('PDF তৈরির জন্য কোনো ট্যাবুলেশন ডাটা পাওয়া যায়নি।', 'warning');
    return;
  }
  import('jspdf')
    .then(({ default: jsPDF }) =>
      import('jspdf-autotable').then(({ default: autoTable }) => {
        const sampleSubjects = tabulationData[0]?.subjectBreakdown || [];
        const useWidePaper = sampleSubjects.length > 10;
        const doc = new jsPDF({
          orientation: 'landscape',
          format: useWidePaper ? 'a3' : 'a4',
        });
        const classLabel = toPdfSafeAscii(
          selectedClass?.name_en || selectedClass?.name || selectedClass?.id,
          'Class'
        );
        const examLabel = toPdfSafeAscii(
          selectedExam?.title || selectedExam?.exam_type || selectedExam?.id,
          'Exam'
        );
        const subjectHeaders = sampleSubjects.map((sub, idx) =>
          toPdfSafeAscii(sub.subject_name, `S${idx + 1}`).slice(0, useWidePaper ? 8 : 10)
        );

        doc.setFontSize(12);
        doc.text(`Tabulation Sheet - ${classLabel} (${examLabel})`, 14, 15);
        autoTable(doc, {
          head: [['Rank', 'Roll', 'Student', ...subjectHeaders, 'Total', 'GPA', 'Grade', 'Status']],
          body: tabulationData.map((item) => {
            const studentIdAscii = toPdfSafeAscii(item.student?.student_id || item.student?.id, '');
            const studentLabel = toPdfSafeAscii(
              item.student?.name_en,
              studentIdAscii ? `ID ${studentIdAscii}` : `Roll ${toPdfSafeAscii(item.student?.roll_no, '-')}`
            );
            const subCells = sampleSubjects.map((_, idx) => {
              const s = item.subjectBreakdown?.[idx];
              if (!s || s.is_unpublished) return '-';
              if (s.is_absent) return 'AB';
              return toPdfSafeAscii(s.obtained_marks, '-');
            });
            return [
              item.meritPosition > 0 ? String(item.meritPosition) : '-',
              toPdfSafeAscii(item.student?.roll_no, '-'),
              studentLabel,
              ...subCells,
              item.enteredCount === 0 ? 'Pending' : `${item.totalObtained}/${item.totalFull}`,
              item.enteredCount === 0 ? '-' : item.gpa.toFixed(2),
              toPdfSafeGrade(item),
              item.enteredCount === 0 ? 'Pending' : item.isPassed ? 'Passed' : 'Failed',
            ];
          }),
          startY: 20,
          styles: {
            fontSize: sampleSubjects.length > 12 ? 6.5 : sampleSubjects.length > 8 ? 7 : 8,
            cellPadding: useWidePaper ? 1.5 : 2,
          },
        });
        doc.save(`tabulation_${classLabel.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
        showToast('ট্যাবুলেশন শিট PDF এক্সপোর্ট সম্পন্ন হয়েছে।', 'success');
      })
    )
    .catch((err) => {
      console.error('Tabulation PDF export failed:', err);
      showToast('ট্যাবুলেশন PDF তৈরি করতে সমস্যা হয়েছে।', 'error');
    });
}
