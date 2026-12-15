import {
  compareMeritCandidates,
  doesMarkMatchStudent,
  escapeSafeCsvCell,
  evaluateStudentMarksAggregate,
  toBnDigits,
} from '../../../utils/examGradingEngine';

export interface EvaluatedPromotionStudent {
  student: any;
  s1Total: number;
  s1Gpa: number;
  s2Total: number;
  s2Gpa: number;
  s3Total: number;
  s3Gpa: number;
  s4Total: number;
  s4Gpa: number;
  finalExamTotal: number;
  finalExamGpa: number;
  evaluatedTotal: number;
  evaluatedGpa: number;
  grade: string;
  isPassed: boolean;
  basisText: string;
  meritPosition: number;
  meritPositionBn: string;
  proposedRoll: string;
  targetClassId: string;
  status: 'promoted' | 'retained' | 'conditional';
}

export interface PromotionMetrics {
  total: number;
  promotedCount: number;
  retainedCount: number;
  highestMarks: number;
  avgGpa: string;
}

export interface ExecutionSummary {
  total: number;
  promoted: number;
  retained: number;
  sourceClassTitle?: string;
  targetClassTitle?: string;
  targetSession: string;
  mode: string;
}

export function findDefaultTargetClass(classes: any[], sourceClass: any): any {
  if (!sourceClass) return classes[1] || classes[0];
  const sourceNum = sourceClass.numeric_code ?? 0;

  const nextInDept = classes.find(
    (c) =>
      c.department === sourceClass.department &&
      c.numeric_code === sourceNum + 1 &&
      c.id !== sourceClass.id
  );
  if (nextInDept) return nextInDept;

  const nextAny = classes.find((c) => c.numeric_code === sourceNum + 1 && c.id !== sourceClass.id);
  if (nextAny) return nextAny;

  const idx = classes.findIndex((c) => c.id === sourceClass.id);
  if (idx !== -1 && idx + 1 < classes.length) {
    return classes[idx + 1];
  }
  return sourceClass;
}

const toBnNum = (n: number | string) => toBnDigits(n);

const calcSemesterResult = (marksList: any[], isMadrasa: boolean) => {
  if (marksList.length === 0) return { total: 0, gpa: 0, hasFailed: false };
  const agg = evaluateStudentMarksAggregate({ marks: marksList, isMadrasa });
  return { total: agg.totalObtained, gpa: agg.gpa, hasFailed: agg.failCount > 0 };
};

export function evaluatePromotionStudents(params: {
  classStudents: any[];
  currentMode: string;
  currentSession?: string;
  exams: any[];
  examMarks: any[];
  minGpaPass: number;
  statusOverrides: Record<string, 'promoted' | 'retained' | 'conditional'>;
  targetClassOverrides: Record<string, string>;
  rollOverrides: Record<string, string>;
  activeDefaultTargetClass: any;
  sourceClass: any;
  isMadrasa: boolean;
}): EvaluatedPromotionStudent[] {
  const {
    classStudents,
    currentMode,
    currentSession,
    exams,
    examMarks,
    minGpaPass,
    statusOverrides,
    targetClassOverrides,
    rollOverrides,
    activeDefaultTargetClass,
    sourceClass,
    isMadrasa,
  } = params;

  const is4Semester = currentMode === '4-semester';
  const normSession = String(currentSession || '')
    .trim()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));

  // Filter exams to active session when session-matched exams exist so prior years don't bleed in
  const matchedSessionExams = normSession
    ? exams.filter((ex) => {
        const exSess = String(ex?.academic_session || '')
          .trim()
          .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
        return exSess === normSession;
      })
    : [];
  const activeExams = matchedSessionExams.length > 0 ? matchedSessionExams : exams;
  const activeExamIds = new Set(activeExams.map((ex) => ex?.id).filter(Boolean));

  const examById = new Map<string, any>();
  activeExams.forEach((ex) => {
    if (ex?.id) examById.set(ex.id, ex);
  });

  const annualExam = activeExams.find(
    (e) =>
      e.exam_type === 'Annual' ||
      e.title?.includes('বার্ষিক') ||
      e.title_bn?.includes('বার্ষিক') ||
      e.title?.toLowerCase().includes('annual')
  );

  const isAnnualMark = (m: any) => {
    const ex = examById.get(m.exam_id);
    if (annualExam) return m.exam_id === annualExam.id || ex?.exam_type === 'Annual';
    return (
      ex?.exam_type === 'Annual' ||
      m.exam_id === 'ex-02' ||
      m.exam_id === 'ex-qwm-02' ||
      m.exam_id === 'ex-cdt-02' ||
      Boolean(m.exam_id?.includes('annual'))
    );
  };

  const calculated = classStudents.map((std) => {
    const stdMarks = examMarks.filter(
      (m) =>
        doesMarkMatchStudent(m, std) &&
        (activeExamIds.size === 0 || activeExamIds.has(m.exam_id))
    );

    const s1Marks = stdMarks.filter((m) => {
      const ex = examById.get(m.exam_id);
      if (ex?.exam_type) return ex.exam_type === 'Term-1';
      return (
        m.exam_id?.includes('sem1') ||
        m.exam_id === 'ex-01' ||
        m.exam_id === 'ex-tec-01' ||
        m.exam_id === 'ex-qwm-01' ||
        m.exam_id === 'ex-cdt-01' ||
        m.exam_id === 'ex-kg-01'
      );
    });
    const s1Res = calcSemesterResult(s1Marks, isMadrasa);
    const s1Total = s1Res.total;
    const s1Gpa = s1Res.gpa;

    const hasAnnualMarks = stdMarks.some(isAnnualMark);
    const s2Marks = stdMarks.filter((m) => {
      if (currentMode === '2-semester' && hasAnnualMarks) {
        return isAnnualMark(m);
      }
      const ex = examById.get(m.exam_id);
      if (ex?.exam_type) {
        return ex.exam_type === 'Term-2' || (currentMode === '2-semester' && ex.exam_type === 'Annual');
      }
      return (
        m.exam_id?.includes('sem2') ||
        (currentMode === '2-semester' && isAnnualMark(m)) ||
        m.exam_id === 'ex-tec-02'
      );
    });
    const s2Res = calcSemesterResult(s2Marks, isMadrasa);
    const s2Total = s2Res.total;
    const s2Gpa = s2Res.gpa;

    const s3Marks = stdMarks.filter((m) => {
      if (currentMode === '3-semester' && hasAnnualMarks) {
        return isAnnualMark(m);
      }
      const ex = examById.get(m.exam_id);
      if (ex?.exam_type) {
        return ex.exam_type === 'Term-3' || (currentMode === '3-semester' && ex.exam_type === 'Annual');
      }
      return (
        m.exam_id?.includes('sem3') ||
        (currentMode === '3-semester' && isAnnualMark(m)) ||
        m.exam_id === 'ex-tec-03'
      );
    });
    const s3Res = calcSemesterResult(s3Marks, isMadrasa);
    const s3Total = s3Res.total;
    const s3Gpa = s3Res.gpa;

    const s4Marks = stdMarks.filter((m) => {
      return (
        m.exam_id?.includes('sem4') ||
        (currentMode === '4-semester' && (isAnnualMark(m) || m.exam_id === 'ex-tec-04'))
      );
    });
    const s4Res = calcSemesterResult(s4Marks, isMadrasa);
    const s4Total = s4Res.total;
    const s4Gpa = s4Res.gpa;

    const finalExamTotal = currentMode === '2-semester' ? s2Total : currentMode === '3-semester' ? s3Total : s4Total;
    const finalExamGpa = currentMode === '2-semester' ? s2Gpa : currentMode === '3-semester' ? s3Gpa : s4Gpa;

    let evaluatedTotal = 0;
    let evaluatedGpa = 0;
    let basisText = '';

    if (is4Semester) {
      evaluatedTotal = s1Total + s2Total + s3Total + s4Total;
      const anySemesterFailed = s1Res.hasFailed || s2Res.hasFailed || s3Res.hasFailed || s4Res.hasFailed;
      const completedSemestersCount = [s1Marks, s2Marks, s3Marks, s4Marks].filter((m) => m.length > 0).length;
      evaluatedGpa =
        anySemesterFailed || completedSemestersCount === 0
          ? 0
          : Number(((s1Gpa + s2Gpa + s3Gpa + s4Gpa) / completedSemestersCount).toFixed(2));
      basisText =
        completedSemestersCount > 0 && completedSemestersCount < 4
          ? `${toBnNum(completedSemestersCount)}টি সম্পন্ন সেমিস্টারের প্রাপ্ত নম্বর ও গড় জিপিএ অনুযায়ী`
          : '৪টি সেমিস্টারের প্রাপ্ত নম্বর যোগ করে';
    } else {
      evaluatedTotal = finalExamTotal;
      evaluatedGpa = Number(finalExamGpa.toFixed(2));
      basisText =
        currentMode === '2-semester'
          ? '২ সেমিস্টার মোড: শুধু বার্ষিক/ফাইনাল পরীক্ষার ভিত্তিতে (টার্ম-১ বাদ)'
          : '৩ সেমিস্টার মোড: শুধু বার্ষিক/ফাইনাল পরীক্ষার ভিত্তিতে (টার্ম-১ ও ২ বাদ)';
    }

    const isPassed = evaluatedTotal > 0 && evaluatedGpa >= minGpaPass;

    let grade = 'F';
    if (evaluatedGpa >= 5.0) grade = isMadrasa ? 'A+ (ممتاز)' : 'A+ (অতি উত্তম)';
    else if (evaluatedGpa >= 4.0) grade = isMadrasa ? 'A (جيد جدا)' : 'A (উত্তম)';
    else if (evaluatedGpa >= 3.5) grade = isMadrasa ? 'A- (جيد)' : 'A- (ভালো)';
    else if (evaluatedGpa >= 3.0) grade = isMadrasa ? 'B (مقبول)' : 'B (সন্তোষজনক)';
    else if (evaluatedGpa >= 2.0) grade = 'C (উত্তীর্ণ)';
    else if (evaluatedGpa >= 1.0) grade = 'D (উত্তীর্ণ)';
    else grade = isMadrasa ? 'F (راسب)' : 'F (অকৃতকার্য)';

    return {
      student: std,
      s1Total,
      s1Gpa,
      s2Total,
      s2Gpa,
      s3Total,
      s3Gpa,
      s4Total,
      s4Gpa,
      finalExamTotal,
      finalExamGpa,
      evaluatedTotal,
      evaluatedGpa,
      grade,
      isPassed,
      basisText,
    };
  });

  calculated.sort((a, b) =>
    compareMeritCandidates(
      { isPassed: a.isPassed, gpa: a.evaluatedGpa, totalObtained: a.evaluatedTotal, rollNo: a.student?.roll_no },
      { isPassed: b.isPassed, gpa: b.evaluatedGpa, totalObtained: b.evaluatedTotal, rollNo: b.student?.roll_no }
    )
  );

  let passedRankCounter = 0;
  let promotedRollCounter = 0;

  return calculated.map((item) => {
    const meritPosition = item.isPassed ? ++passedRankCounter : 0;
    const formattedMerit = item.isPassed ? toBnNum(meritPosition) : '-';

    const studentId = item.student.id;
    const currentStatus = statusOverrides[studentId] || (item.isPassed ? 'promoted' : 'retained');
    const currentTargetClass =
      targetClassOverrides[studentId] || (currentStatus === 'retained' ? sourceClass?.id : activeDefaultTargetClass?.id);
    const defaultRoll =
      currentStatus === 'retained'
        ? item.student.roll_no
        : toBnNum(String(++promotedRollCounter).padStart(2, '0'));
    const currentRoll = rollOverrides[studentId] || defaultRoll;

    return {
      ...item,
      meritPosition,
      meritPositionBn: formattedMerit,
      proposedRoll: currentRoll,
      targetClassId: currentTargetClass,
      status: currentStatus,
    };
  });
}

export function calculatePromotionMetrics(evaluatedStudents: EvaluatedPromotionStudent[]): PromotionMetrics {
  const total = evaluatedStudents.length;
  const promotedCount = evaluatedStudents.filter((s) => s.status === 'promoted' || s.status === 'conditional').length;
  const retainedCount = evaluatedStudents.filter((s) => s.status === 'retained').length;
  const highestMarks = evaluatedStudents.reduce((max, s) => Math.max(max, Number(s.evaluatedTotal) || 0), 0);
  const avgGpa =
    total > 0 ? (evaluatedStudents.reduce((acc, cur) => acc + cur.evaluatedGpa, 0) / total).toFixed(2) : '0.00';

  return { total, promotedCount, retainedCount, highestMarks, avgGpa };
}

export function exportPromotionCSV(params: {
  evaluatedStudents: EvaluatedPromotionStudent[];
  classes: any[];
  currentMode: string;
  selectedClassId: string;
  targetSession: string;
  showToast: (msg: string, type?: any) => void;
}) {
  const { evaluatedStudents, classes, currentMode, selectedClassId, targetSession, showToast } = params;
  if (!evaluatedStudents || evaluatedStudents.length === 0) {
    showToast('এক্সপোর্ট করার জন্য কোনো শিক্ষার্থীর তথ্য নেই।', 'warning');
    return;
  }

  const esc = escapeSafeCsvCell;
  const is4Semester = currentMode === '4-semester';
  const headers = is4Semester
    ? 'Position,Old Roll,New Roll,Student ID,Student Name,Sem-1,Sem-2,Sem-3,Sem-4,Total (4 Sem),GPA,Grade,Status,Target Class\n'
    : 'Position,Old Roll,New Roll,Student ID,Student Name,Final Exam Marks,GPA,Grade,Status,Target Class\n';

  const rows = evaluatedStudents
    .map((item) => {
      const std = item.student;
      const targetClassObj = classes.find((c) => c.id === item.targetClassId);
      const rankLabel = item.meritPosition > 0 ? item.meritPosition : '-';
      if (is4Semester) {
        return [
          rankLabel,
          std.roll_no,
          item.proposedRoll,
          std.student_id,
          std.name_bn,
          item.s1Total,
          item.s2Total,
          item.s3Total,
          item.s4Total,
          item.evaluatedTotal,
          item.evaluatedGpa,
          item.grade,
          item.status,
          targetClassObj?.name_bn || '',
        ]
          .map(esc)
          .join(',');
      }
      return [
        rankLabel,
        std.roll_no,
        item.proposedRoll,
        std.student_id,
        std.name_bn,
        item.evaluatedTotal,
        item.evaluatedGpa,
        item.grade,
        item.status,
        targetClassObj?.name_bn || '',
      ]
        .map(esc)
        .join(',');
    })
    .join('\n');

  const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `promotion_merit_register_${selectedClassId}_${targetSession}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('প্রমোশন ও রোল রেজিস্টার CSV এক্সপোর্ট সম্পন্ন হয়েছে।', 'success');
}

export function exportPromotionPDF(params: {
  evaluatedStudents: EvaluatedPromotionStudent[];
  sourceClass: any;
  currentMode: string;
  currentSession: string;
  selectedClassId: string;
  targetSession: string;
  showToast: (msg: string, type?: any) => void;
}) {
  const { evaluatedStudents, sourceClass, currentMode, currentSession, selectedClassId, targetSession, showToast } =
    params;

  if (!evaluatedStudents || evaluatedStudents.length === 0) {
    showToast('PDF তৈরির জন্য কোনো শিক্ষার্থীর তথ্য নেই।', 'warning');
    return;
  }

  import('jspdf')
    .then(({ default: jsPDF }) =>
      import('jspdf-autotable').then(({ default: autoTable }) => {
        const doc = new jsPDF('landscape');
        const is4Semester = currentMode === '4-semester';

        doc.text(`Promotion & Merit Register (${currentSession} - ${targetSession})`, 14, 15);
        doc.setFontSize(10);
        doc.text(
          `Class: ${sourceClass?.name_bn || sourceClass?.name || 'Class'} | Evaluation Mode: ${
            is4Semester ? '4-Semester Cumulative Evaluation' : 'Final/Annual Examination Only'
          }`,
          14,
          22
        );

        const tableHead = is4Semester
          ? [
              [
                'Rank',
                'Old Roll',
                'New Roll',
                'Student ID',
                'Student Name',
                'Sem-1',
                'Sem-2',
                'Sem-3',
                'Sem-4',
                'Total',
                'GPA',
                'Grade',
                'Status',
              ],
            ]
          : [['Rank', 'Old Roll', 'New Roll', 'Student ID', 'Student Name', 'Final Exam Marks', 'GPA', 'Grade', 'Status']];

        const tableBody = evaluatedStudents.map((item) => {
          const statusText =
            item.status === 'promoted' ? 'Promoted' : item.status === 'conditional' ? 'Conditional' : 'Retained';
          const studentName = item.student.name_en || item.student.name_bn || 'Student';
          const rankLabel = item.meritPosition > 0 ? item.meritPosition : '-';
          if (is4Semester) {
            return [
              rankLabel,
              item.student.roll_no,
              item.proposedRoll,
              item.student.student_id,
              studentName,
              item.s1Total,
              item.s2Total,
              item.s3Total,
              item.s4Total,
              item.evaluatedTotal,
              item.evaluatedGpa.toFixed(2),
              item.grade.split(' ')[0],
              statusText,
            ];
          }
          return [
            rankLabel,
            item.student.roll_no,
            item.proposedRoll,
            item.student.student_id,
            studentName,
            item.evaluatedTotal,
            item.evaluatedGpa.toFixed(2),
            item.grade.split(' ')[0],
            statusText,
          ];
        });

        autoTable(doc, {
          head: tableHead,
          body: tableBody,
          startY: 28,
          styles: { fontSize: 8 },
        });

        doc.save(`promotion_merit_register_${selectedClassId}_${targetSession}.pdf`);
        showToast('প্রমোশন ও রোল রেজিস্টার PDF এক্সপোর্ট সম্পন্ন হয়েছে।', 'success');
      })
    )
    .catch((err) => {
      console.error('Promotion PDF export failed:', err);
      showToast('PDF এক্সপোর্ট করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 'error');
    });
}
