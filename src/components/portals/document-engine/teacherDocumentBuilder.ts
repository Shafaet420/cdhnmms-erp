import { generateDocumentSerial, toBengaliDigits } from '../../../services/documentEngine';
import { Institution, IssuedDocument } from '../../../types';
import { DocTypeOption } from './documentOptions';
import { formatDynamicInstitutionCode3, normalizeStudentIdYear } from '../../../utils/studentIdGenerator';

export function buildTeacherDocumentPayload(params: {
  selectedDocOption: DocTypeOption;
  selectedTeacherId: string;
  teachers: any[];
  staffList: any[];
  payrollRecords: any[];
  institution: Institution;
  customMemoNo: string;
  userSignature: string;
  controllerSignature: string;
  viewingArchivedDoc: IssuedDocument | null;
}) {
  const {
    selectedDocOption,
    selectedTeacherId,
    teachers,
    staffList,
    payrollRecords,
    institution,
    customMemoNo,
    userSignature,
    controllerSignature,
    viewingArchivedDoc,
  } = params;

  const today = new Date();
  const todayFormattedBn = `${toBengaliDigits(today.getDate())}/${toBengaliDigits(today.getMonth() + 1)}/${toBengaliDigits(today.getFullYear())}`;

  const teacher = teachers.find((t) => t.id === selectedTeacherId);
  const staff = staffList.find((s) => s.id === selectedTeacherId);
  const person = teacher || staff || teachers[0] || staffList[0];

  const personIds = [
    person?.id,
    (person as any)?.teacher_id,
    (person as any)?.employee_id,
    (person as any)?.staff_id,
  ]
    .filter(Boolean)
    .map(String);

  // Strict ID-based payroll matching only (never match by name to prevent same-name collisions)
  const matchingPayroll = (payrollRecords || [])
    .filter((p) => {
      const pids = [p?.person_id, p?.teacher_id, p?.staff_id, p?.employee_id].filter(Boolean).map(String);
      return pids.some((idVal) => personIds.includes(idVal));
    })
    .slice()
    .sort((a, b) => {
      const tA = new Date(a.payment_date || (a as any).created_at || a.month || 0).getTime() || 0;
      const tB = new Date(b.payment_date || (b as any).created_at || b.month || 0).getTime() || 0;
      return tB - tA;
    })[0];

  const rawBaseSalary = Number((person as any)?.salary_amount ?? (person as any)?.salary ?? 0) || 0;
  const basicSalary = matchingPayroll ? Number(matchingPayroll.basic_salary ?? 0) : rawBaseSalary;
  const housingAllowance = matchingPayroll ? Number(matchingPayroll.housing_allowance ?? 0) : 0;
  const medicalAllowance = matchingPayroll ? Number(matchingPayroll.medical_allowance ?? 0) : 0;
  const specialBonus = matchingPayroll ? Number(matchingPayroll.special_bonus ?? 0) : 0;
  const providentFund = matchingPayroll ? Number(matchingPayroll.provident_fund ?? 0) : 0;
  const attendanceDeduction = matchingPayroll ? Number(matchingPayroll.attendance_deduction ?? 0) : 0;
  const advanceDeduction = matchingPayroll ? Number(matchingPayroll.advance_deduction ?? 0) : 0;
  const grossSalary = basicSalary + housingAllowance + medicalAllowance + specialBonus;
  const netSalary = matchingPayroll
    ? Number(matchingPayroll.net_salary ?? Math.max(0, grossSalary - providentFund - attendanceDeduction - advanceDeduction))
    : Math.max(0, grossSalary - providentFund - attendanceDeduction - advanceDeduction);

  const currentMonthBn = new Date().toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' });
  const payrollMonth = matchingPayroll?.month || currentMonthBn;
  const payrollPaymentMethod = matchingPayroll?.payment_method || (matchingPayroll ? 'ব্যাংক ট্রান্সফার / ক্যাশ' : 'নির্ধারিত নয়');

  const serial =
    customMemoNo ||
    (selectedDocOption.id === 'salary-payslip' && matchingPayroll?.payslip_no) ||
    generateDocumentSerial(
      selectedDocOption.name_en,
      (person as any)?.teacher_id || (person as any)?.employee_id || 'TCH'
    );
  const qrToken = `VERIFY-TCH-${(person as any)?.teacher_id || (person as any)?.employee_id || person?.id || '01'}-${serial}`;

  const fallbackTeacherId = `TCH-${formatDynamicInstitutionCode3(institution.id)}-${normalizeStudentIdYear(institution.current_session)}-001`;
  const resolvedPersonCode = (person as any)?.teacher_id || (person as any)?.employee_id || fallbackTeacherId;

  const baseTeacherData = {
    institution_name: institution.name_bn,
    institution_name_bn: institution.name_bn,
    institution_name_en: institution.name_en,
    institution_address: institution.address_bn || institution.address,
    institution_phone: institution.phone,
    institution_email: institution.email,
    institution_eiin: institution.eiin || institution.eiin_or_reg_no || institution.code || 'N/A',
    institution_logo: institution.logo_url,

    name_bn: person?.name_bn || institution.principal_name || 'অধ্যক্ষ / প্রধান শিক্ষক',
    name_en: person?.name_en || 'Principal / Head Teacher',
    person_name: person?.name_bn || institution.principal_name || 'অধ্যক্ষ / প্রধান শিক্ষক',
    person_id: resolvedPersonCode,
    teacher_name_bn: person?.name_bn || institution.principal_name || 'অধ্যক্ষ / প্রধান শিক্ষক',
    teacher_name_en: person?.name_en || 'Principal / Head Teacher',
    teacher_id: resolvedPersonCode,
    designation: person?.designation || 'সিনিয়র শিক্ষক ও বিভাগীয় প্রধান',
    department: person?.department || 'একাডেমিক বিভাগ',
    joining_date: (person as any)?.joining_date ? toBengaliDigits((person as any).joining_date) : '-',
    salary_amount: `${toBengaliDigits(netSalary || basicSalary)}/-`,
    basic_salary: basicSalary,
    housing_allowance: housingAllowance,
    medical_allowance: medicalAllowance,
    special_bonus: specialBonus,
    provident_fund: providentFund,
    attendance_deduction: attendanceDeduction,
    advance_deduction: advanceDeduction,
    gross_salary: grossSalary,
    total_salary: grossSalary,
    net_salary: netSalary,
    payslip_no: matchingPayroll?.payslip_no || serial,
    payment_method: payrollPaymentMethod,
    experience_years: `${toBengaliDigits(
      (person as any)?.experience_years ??
        ((person as any)?.joining_date
          ? Math.max(1, new Date().getFullYear() - new Date((person as any).joining_date).getFullYear())
          : 1)
    )} বছর`,
    mobile: person?.mobile || institution.phone || '',
    blood_group: (person as any)?.blood_group || '-',
    gender: (person as any)?.gender || 'Male',
    employee_id: (person as any)?.employee_id || (person as any)?.teacher_id || '',
    photo_url: (person as any)?.photo_url || '',

    recipient_id: resolvedPersonCode,
    recipient_name: person?.name_bn || institution.principal_name || 'অধ্যক্ষ / প্রধান শিক্ষক',
    student_id: resolvedPersonCode,
    student_name_bn: person?.name_bn || institution.principal_name || 'অধ্যক্ষ / প্রধান শিক্ষক',
    class_name: person?.department || 'অনুষদ',
    roll_no: '',
    session: institution.current_session || toBengaliDigits(new Date().getFullYear()),
    father_name: (person as any)?.father_name || '',
    mother_name: (person as any)?.mother_name || '',
    guardian_mobile: person?.mobile || institution.phone || '',
    exam_name: '',
    final_gpa: '',
    final_grade: '',
    position: '',
    invoice_number: '',
    paid_amount: '',
    month: payrollMonth,

    meta_payload: {
      document_code: selectedDocOption.id,
      has_payroll_record: Boolean(matchingPayroll),
      status: matchingPayroll?.status || (selectedDocOption.id === 'salary-payslip' && !matchingPayroll ? 'Pending' : undefined),
      basic_salary: basicSalary,
      housing_allowance: housingAllowance,
      medical_allowance: medicalAllowance,
      special_bonus: specialBonus,
      provident_fund: providentFund,
      attendance_deduction: attendanceDeduction,
      advance_deduction: advanceDeduction,
      gross_salary: grossSalary,
      total_salary: grossSalary,
      net_salary: netSalary,
      month: payrollMonth,
      payment_method: payrollPaymentMethod,
      voucher_no: matchingPayroll?.voucher_no || matchingPayroll?.payslip_no || serial,
      designation: person?.designation || 'সিনিয়র শিক্ষক',
      department: person?.department || 'একাডেমিক বিভাগ',
      joining_date: (person as any)?.joining_date ? toBengaliDigits((person as any).joining_date) : '-',
      father_name: (person as any)?.father_name || '',
      mother_name: (person as any)?.mother_name || '',
    },

    document_code: selectedDocOption.id,
    status: matchingPayroll?.status || (selectedDocOption.id === 'salary-payslip' && !matchingPayroll ? 'Pending' : undefined),
    serial_no: serial,
    qr_token: qrToken,
    issue_date: todayFormattedBn,
    user_signature: userSignature,
    controller_signature: controllerSignature,
  };

  if (viewingArchivedDoc) {
    return {
      ...baseTeacherData,
      ...(viewingArchivedDoc.meta_payload || {}),
      meta_payload: {
        ...baseTeacherData.meta_payload,
        ...(viewingArchivedDoc.meta_payload || {}),
      },
      serial_no: customMemoNo || viewingArchivedDoc.serial_no || baseTeacherData.serial_no,
      issue_date: viewingArchivedDoc.issue_date || baseTeacherData.issue_date,
      qr_token: viewingArchivedDoc.qr_token || baseTeacherData.qr_token,
      user_signature: userSignature,
      controller_signature: controllerSignature,
    };
  }

  return baseTeacherData;
}
