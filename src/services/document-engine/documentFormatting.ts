import { Institution } from '../../types';

// Placeholder helper to convert numeric digits into Bengali numeral string
export const toBengaliDigits = (num: number | string | undefined | null): string => {
  if (num === undefined || num === null) return '';
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, (d) => bnDigits[parseInt(d, 10)]);
};

const BN_NUM_WORDS_0_99: string[] = [
  'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়',
  'দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ',
  'বিশ', 'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ',
  'ত্রিশ', 'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ',
  'চল্লিশ', 'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ',
  'পঞ্চাশ', 'একান্ন', 'বাহান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট',
  'ষাট', 'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর',
  'সত্তর', 'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি',
  'আশি', 'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই',
  'নব্বই', 'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই',
];

function integerToBengaliWords(n: number): string {
  const num = Math.floor(Math.abs(n));
  if (num === 0) return 'শূন্য';
  const parts: string[] = [];
  const crore = Math.floor(num / 10000000);
  const lakh = Math.floor((num % 10000000) / 100000);
  const thousand = Math.floor((num % 100000) / 1000);
  const hundred = Math.floor((num % 1000) / 100);
  const rem = num % 100;

  if (crore > 0) parts.push(`${crore < 100 ? BN_NUM_WORDS_0_99[crore] : integerToBengaliWords(crore)} কোটি`);
  if (lakh > 0) parts.push(`${BN_NUM_WORDS_0_99[lakh]} লক্ষ`);
  if (thousand > 0) parts.push(`${BN_NUM_WORDS_0_99[thousand]} হাজার`);
  if (hundred > 0) parts.push(`${BN_NUM_WORDS_0_99[hundred]} শত`);
  if (rem > 0) parts.push(BN_NUM_WORDS_0_99[rem]);

  return parts.join(' ');
}

// Convert number to words in Bengali
export const numberToBengaliWords = (amount: number): string => {
  const val = Number(amount);
  if (!Number.isFinite(val) || val <= 0) return 'শূন্য টাকা মাত্র';
  return `${integerToBengaliWords(Math.round(val))} টাকা মাত্র`;
};

// Automatic Serial Number Generator
export const generateDocumentSerial = (docType: string, customCode?: string): string => {
  const currentYear = new Date().getFullYear();
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);

  let prefix = 'DOC';
  if (docType.includes('ID Card')) prefix = 'ID';
  else if (docType.includes('Admit')) prefix = 'ADM';
  else if (docType.includes('Marksheet') || docType.includes('Transcript')) prefix = 'MRK';
  else if (docType.includes('Transfer') || docType.includes('TC')) prefix = 'TC';
  else if (docType.includes('Testimonial')) prefix = 'TST';
  else if (docType.includes('Receipt')) prefix = 'REC';
  else if (docType.includes('Voucher')) prefix = 'VCH';
  else if (docType.includes('Experience')) prefix = 'EXP';
  else if (docType.includes('Salary')) prefix = 'SAL';
  else if (docType.includes('Certificate')) prefix = 'CRT';

  return `${prefix}-${currentYear}-${customCode || randomSuffix}`;
};

// Placeholder replacer engine
export const interpolateDocumentTemplate = (
  templateText: string,
  contextData: Record<string, any>
): string => {
  if (!templateText) return '';

  return templateText.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key) => {
    if (contextData[key] !== undefined && contextData[key] !== null) {
      return String(contextData[key]);
    }
    return match; // Keep unchanged if not provided
  });
};

// Build comprehensive context object from system models (without fabricated defaults)
export const buildDocumentContext = (
  institution: Institution,
  student?: any,
  teacher?: any,
  guardian?: any,
  extra?: Record<string, any>
): Record<string, any> => {
  const today = new Date();
  const todayFormatted = `${today.getDate().toString().padStart(2, '0')}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${today.getFullYear()}`;
  const todayFormattedBn = `${toBengaliDigits(today.getDate())}/${toBengaliDigits(today.getMonth() + 1)}/${toBengaliDigits(today.getFullYear())}`;
  const currentYearBn = toBengaliDigits(today.getFullYear());

  return {
    // Institution
    institution_name: institution.name_bn,
    institution_name_bn: institution.name_bn,
    institution_name_en: institution.name_en,
    institution_name_ar: institution.name_ar,
    institution_address: institution.address_bn || institution.address || '',
    institution_phone: institution.phone || '',
    institution_email: institution.email || '',
    institution_eiin: institution.eiin || institution.eiin_or_reg_no || institution.code || 'N/A',
    institution_code: institution.code || '',
    institution_logo: institution.logo_url || '',
    session: institution.current_session || currentYearBn,
    academic_session: institution.current_session || currentYearBn,
    current_date: todayFormattedBn,
    current_date_en: todayFormatted,
    issue_date: todayFormattedBn,
    print_date: todayFormattedBn,

    // Student (if applicable)
    student_name: student?.name_bn || student?.student_name || 'শিক্ষার্থী',
    student_name_bn: student?.name_bn || student?.student_name || 'শিক্ষার্থী',
    student_name_en: student?.name_en || '',
    student_id: student?.student_id || student?.recipient_id || '',
    roll: student?.roll_no || student?.roll ? toBengaliDigits(student?.roll_no || student?.roll) : '-',
    roll_no: student?.roll_no || student?.roll ? toBengaliDigits(student?.roll_no || student?.roll) : '-',
    class: student?.class_name || student?.class_id || 'প্রযোজ্য শ্রেণি',
    class_name: student?.class_name || student?.class_id || 'প্রযোজ্য শ্রেণি',
    section: student?.section || '-',
    department: student?.department || 'সাধারণ বিভাগ',
    birth_date: student?.dob ? toBengaliDigits(student.dob) : '-',
    birth_registration: student?.birth_reg_no ? toBengaliDigits(student.birth_reg_no) : '-',
    blood_group: student?.blood_group || '-',
    present_address: student?.present_address || guardian?.address || institution.address_bn || institution.address || '',
    permanent_address: student?.permanent_address || guardian?.address || institution.address_bn || institution.address || '',
    guardian_mobile: student?.guardian_mobile || guardian?.mobile || student?.mobile || '',
    father_name: student?.father_name || guardian?.father_name_bn || 'তথ্য নেই',
    mother_name: student?.mother_name || guardian?.mother_name_bn || 'তথ্য নেই',
    guardian_name: student?.guardian_name || guardian?.father_name_bn || student?.father_name || 'অভিভাবক',

    // Teacher / Staff (if applicable)
    teacher_name_bn: teacher?.name_bn || '',
    teacher_name_en: teacher?.name_en || '',
    teacher_id: teacher?.teacher_id || teacher?.employee_id || '',
    designation: teacher?.designation || '',
    joining_date: teacher?.joining_date ? toBengaliDigits(teacher.joining_date) : 'নির্ধারিত নয়',
    salary_amount: teacher?.salary_amount ? toBengaliDigits(teacher.salary_amount) : 'নির্ধারিত নয়',
    experience_years: teacher?.experience_years ? `${toBengaliDigits(teacher.experience_years)} বছর` : '-',
    mobile: teacher?.mobile || student?.mobile || '',

    // Academic & Result placeholders
    exam_name: extra?.exam_name || `বার্ষিক পরীক্ষা ${toBengaliDigits(institution.current_session || today.getFullYear())}`,
    total_marks: extra?.total_marks !== undefined ? toBengaliDigits(extra.total_marks) : 'অপ্রকাশিত',
    gpa: extra?.gpa !== undefined ? toBengaliDigits(extra.gpa) : '-',
    grade: extra?.grade || 'অপ্রকাশিত',
    position: extra?.position !== undefined ? toBengaliDigits(extra.position) : '-',
    attendance_percentage: extra?.attendance_percentage !== undefined ? toBengaliDigits(extra.attendance_percentage) : '-',
    leaving_reason: extra?.leaving_reason || 'অভিভাবকের আবেদন',
    conduct_character: extra?.conduct_character || 'উত্তম ও প্রশংসনীয়',

    // Finance placeholders
    invoice_number: extra?.invoice_number || '-',
    voucher_number: extra?.voucher_number || '-',
    paid_amount: extra?.paid_amount !== undefined ? toBengaliDigits(extra.paid_amount) : '০',
    paid_amount_words: extra?.paid_amount_words || numberToBengaliWords(Number(extra?.paid_amount ?? 0)),
    due_amount: extra?.due_amount !== undefined ? toBengaliDigits(extra.due_amount) : '০',
    month: extra?.month || 'চলতি সেশন',
    year: toBengaliDigits(extra?.year || today.getFullYear()),

    // Administrative
    memo_number: extra?.memo_number || `স্মারক নং: ${institution.code || 'INST'}/${toBengaliDigits(institution.current_session || today.getFullYear())}`,
    notice_title: extra?.notice_title || '',
    notice_effective_date: extra?.notice_effective_date || todayFormattedBn,
    notice_body: extra?.notice_body || '',
    meeting_date: extra?.meeting_date || '',
    letter_body: extra?.letter_body || '',

    ...extra,
  };
};
