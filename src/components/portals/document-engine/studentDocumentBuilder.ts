import { normalizeStudent } from '../../../context/AcademicContext';
import { generateDocumentSerial, numberToBengaliWords, toBengaliDigits } from '../../../services/documentEngine';
import { Institution } from '../../../types';
import { DocTypeOption } from './documentOptions';
import { evaluateStudentExamResult } from './studentResultEvaluator';

export interface StudentDocBuilderContext {
  institution: Institution;
  isMadrasa: boolean;
  classes: any[];
  subjects: any[];
  guardians: any[];
  exams: any[];
  examMarks: any[];
  resultSummaries: any[];
  seatingPlans: any[];
  invoices: any[];
  selectedExamId: string;
  customLeavingReason: string;
  customConduct: string;
  userSignature: string;
  controllerSignature: string;
  getExamRemark: (examId: string, studentId: string, altStudentId?: string) => string;
}

export function buildStudentDocumentPayload(
  rawStudent: any,
  targetDoc: DocTypeOption,
  ctx: StudentDocBuilderContext,
  customSerialOverride?: string,
  examIdOverride?: string,
  invoiceIdOverride?: string
) {
  const {
    institution,
    isMadrasa,
    classes,
    subjects,
    guardians,
    exams,
    examMarks,
    resultSummaries,
    seatingPlans,
    invoices,
    selectedExamId,
    customLeavingReason,
    customConduct,
    userSignature,
    controllerSignature,
    getExamRemark,
  } = ctx;

  const today = new Date();
  const todayFormattedBn = `${toBengaliDigits(today.getDate())}/${toBengaliDigits(today.getMonth() + 1)}/${toBengaliDigits(today.getFullYear())}`;
  const student = normalizeStudent(rawStudent);

  const studentClass = classes.find((c) => c.id === student?.class_id);
  const classNameBn = studentClass ? (studentClass.name_bn || studentClass.name) : 'প্রযোজ্য শ্রেণি';

  const guardian = (guardians || []).find(
    (g) => g.id === student?.guardian_id || (student?.guardian_mobile && g.mobile === student?.guardian_mobile)
  );

  const effectiveExamId = examIdOverride || selectedExamId || exams[exams.length - 1]?.id || exams[0]?.id || '';
  const activeExam = (exams || []).find((e) => e.id === effectiveExamId) || exams[0];

  const resultSummary = (resultSummaries || []).find(
    (r) =>
      (!activeExam?.id || r.exam_id === activeExam.id) &&
      (r.student_id === student?.student_id || r.student_id === student?.id)
  );

  const sessionBn = toBengaliDigits(institution.current_session || new Date().getFullYear());
  const { liveSubjects, liveGPA, liveGrade, liveTotalMarks, liveMerit, isDraftExam } = evaluateStudentExamResult({
    student,
    activeExam,
    subjects,
    examMarks,
    resultSummary,
    sessionBn,
    isMadrasa,
  });

  const teacherRemarks =
    getExamRemark(activeExam?.id || '', student?.id || '', student?.student_id) || '';

  const matchingSeatingPlan = (seatingPlans || []).find(
    (plan) =>
      (!activeExam?.id || plan.exam_id === activeExam.id) &&
      (plan.allocated_students || []).some(
        (a: any) => a.student_id === student?.id || a.student_id === student?.student_id
      )
  );
  const seatAllocation = matchingSeatingPlan?.allocated_students?.find(
    (a: any) => a.student_id === student?.id || a.student_id === student?.student_id
  );

  const studentInvoices = (invoices || [])
    .filter((inv) => inv.student_id === student?.student_id || inv.student_id === student?.id)
    .slice()
    .sort((a, b) => {
      const tA = new Date(a.payment_date || (a as any).created_at || `${a.year || 2000}-01-01`).getTime() || 0;
      const tB = new Date(b.payment_date || (b as any).created_at || `${b.year || 2000}-01-01`).getTime() || 0;
      return tB - tA;
    });
  const studentInvoice =
    (invoiceIdOverride
      ? studentInvoices.find((inv) => inv.id === invoiceIdOverride || inv.invoice_no === invoiceIdOverride)
      : null) ||
    studentInvoices.find((inv) => inv.status === 'Paid') ||
    studentInvoices[0] ||
    null;

  const invoiceNo = studentInvoice?.invoice_no || 'কোনো রশিদ পাওয়া যায়নি';
  const totalAmt = studentInvoice ? Number(studentInvoice.total_amount ?? 0) : 0;
  const paidAmt = studentInvoice ? Number(studentInvoice.paid_amount ?? 0) : 0;
  const dueAmt = studentInvoice ? Number(studentInvoice.due_amount ?? 0) : 0;
  const feeMonth = studentInvoice?.month || 'চলতি সেশন';
  const feeYear = studentInvoice?.year || new Date().getFullYear();
  const receiptItems = studentInvoice?.items
    ? studentInvoice.items.map((it: any) => ({
        description: it.description || it.head_name || 'টিউশন ও অন্যান্য ফি',
        head_name: it.head_name || it.description || 'টিউশন ও অন্যান্য ফি',
        amount: Number(it.amount ?? 0),
      }))
    : [];

  const serial = customSerialOverride || generateDocumentSerial(targetDoc.name_en, student?.roll_no || '01');
  const qrToken = `VERIFY-${student?.student_id || 'STD'}-${serial}`;
  const currentYearBn = toBengaliDigits(today.getFullYear());
  const examTitleDisplay =
    activeExam?.title_bn || activeExam?.title || `বার্ষিক পরীক্ষা ${institution.current_session || currentYearBn}`;

  return {
    institution_name: institution.name_bn,
    institution_name_bn: institution.name_bn,
    institution_name_en: institution.name_en,
    institution_address: institution.address_bn || institution.address,
    institution_phone: institution.phone,
    institution_email: institution.email,
    institution_eiin: institution.eiin || institution.eiin_or_reg_no || institution.code || 'N/A',
    institution_logo: institution.logo_url,

    student_name: student?.name_bn || 'শিক্ষার্থী',
    student_name_bn: student?.name_bn || 'শিক্ষার্থী',
    student_name_en: student?.name_en || 'Student',
    name_bn: student?.name_bn || 'শিক্ষার্থী',
    name_en: student?.name_en || 'Student',
    recipient_name: student?.name_bn || 'শিক্ষার্থী',
    student_id: student?.student_id || `${institution.code || 'INST'}-STD-001`,
    recipient_id: student?.student_id || `${institution.code || 'INST'}-STD-001`,
    roll: toBengaliDigits(student?.roll_no || '০১'),
    roll_no: toBengaliDigits(student?.roll_no || '০১'),
    class: classNameBn,
    class_name: classNameBn,
    section: (student as any)?.section || 'ক',
    session: institution.current_session || currentYearBn,
    academic_session: institution.current_session || currentYearBn,
    department: (studentClass as any)?.department || (isMadrasa ? 'কুরআন ও ইসলামিক স্টাডিজ' : 'সাধারণ শিক্ষা বিভাগ'),
    blood_group: student?.blood_group || '-',
    birth_date: student?.dob ? toBengaliDigits(student.dob) : '-',
    dob: student?.dob ? toBengaliDigits(student.dob) : '-',
    admission_date: student?.admission_date ? toBengaliDigits(student.admission_date) : '-',
    photo_url: student?.photo_url || '',

    father_name: student?.father_name || guardian?.father_name_bn || 'অভিভাবক',
    mother_name: student?.mother_name || guardian?.mother_name_bn || 'মাতা',
    guardian_name: (student as any)?.guardian_name || guardian?.father_name_bn || student?.father_name || 'অভিভাবক',
    guardian_mobile: student?.guardian_mobile || guardian?.mobile || institution.phone || '',
    present_address: student?.present_address || guardian?.address || institution.address_bn || institution.address || 'বাংলাদেশ',
    permanent_address: student?.permanent_address || guardian?.address || institution.address_bn || institution.address || 'বাংলাদেশ',

    exam_id: activeExam?.id || '',
    exam_name: examTitleDisplay,
    exam_title: examTitleDisplay,
    total_marks: liveTotalMarks,
    final_gpa: liveGPA,
    gpa: liveGPA,
    final_grade: liveGrade,
    grade: liveGrade,
    position: liveMerit,
    subjects: liveSubjects,
    teacher_remarks: teacherRemarks,
    is_draft_exam: isDraftExam,
    hall_room: matchingSeatingPlan?.room_no || '',
    seat_bench: seatAllocation?.seat_position || '',
    leaving_reason: customLeavingReason || 'পারিবারিক স্থানান্তর ও জেলা পরিবর্তন',
    conduct_character: customConduct || (isMadrasa ? 'উত্তম, দ্বীনদার ও প্রশংসনীয়' : 'উত্তম, সুশৃঙ্খল ও প্রশংসনীয়'),

    has_invoice: Boolean(studentInvoice),
    invoice_id: studentInvoice?.id || '',
    invoice_no: invoiceNo,
    invoice_number: invoiceNo,
    status: studentInvoice?.status || undefined,
    waiver_discount: Number(studentInvoice?.waiver_discount ?? studentInvoice?.discount_amount ?? 0),
    transaction_id: studentInvoice?.transaction_id || '',
    refund_reason: studentInvoice?.refund_reason || '',
    cancel_reason: studentInvoice?.cancel_reason || '',
    contra_voucher_no: studentInvoice?.contra_voucher_no || '',
    items: receiptItems,
    total_amount: totalAmt,
    paid_amount: paidAmt,
    paid_amount_words: numberToBengaliWords(paidAmt),
    due_amount: dueAmt,
    payment_method: studentInvoice?.payment_method || 'ক্যাশ',
    payment_date: studentInvoice?.payment_date || todayFormattedBn,
    collected_by: studentInvoice?.collected_by || 'হিসাবরক্ষক',
    month: feeMonth,
    year: toBengaliDigits(feeYear),

    document_code: targetDoc.id,
    serial_no: serial,
    qr_token: qrToken,
    issue_date: todayFormattedBn,
    user_signature: userSignature,
    controller_signature: controllerSignature,
  };
}
