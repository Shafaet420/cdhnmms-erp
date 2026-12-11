import { Institution } from '../../types';

// Placeholder helper to convert numeric digits into Bengali numeral string
export const toBengaliDigits = (num: number | string | undefined | null): string => {
  if (num === undefined || num === null) return '';
  const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return num.toString().replace(/\d/g, (d) => bnDigits[parseInt(d, 10)]);
};

// Convert number to words in Bengali
export const numberToBengaliWords = (amount: number): string => {
  if (isNaN(amount) || amount === 0) return 'শূন্য';
  // simple readable string
  return `${toBengaliDigits(amount)} টাকা মাত্র`;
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

// Build comprehensive context object from system models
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

  return {
    // Institution
    institution_name: institution.name_bn,
    institution_name_bn: institution.name_bn,
    institution_name_en: institution.name_en,
    institution_name_ar: institution.name_ar,
    institution_address: institution.address_bn || institution.address || '',
    institution_phone: institution.phone,
    institution_email: institution.email,
    institution_eiin: institution.eiin || institution.eiin_or_reg_no || '১২৩৪৫৬',
    institution_code: institution.code,
    institution_logo: institution.logo_url,
    session: institution.current_session || today.getFullYear().toString(),
    academic_session: institution.current_session || today.getFullYear().toString(),
    current_date: todayFormattedBn,
    current_date_en: todayFormatted,
    issue_date: todayFormattedBn,
    print_date: todayFormattedBn,

    // Student (if applicable)
    student_name: student?.name_bn || student?.student_name || 'মুহাম্মদ আব্দুল্লাহ',
    student_name_bn: student?.name_bn || student?.student_name || 'মুহাম্মদ আব্দুল্লাহ',
    student_name_en: student?.name_en || 'Muhammad Abdullah',
    student_id: student?.student_id || student?.recipient_id || `${institution.code || 'INST'}-STD-001`,
    roll: toBengaliDigits(student?.roll_no || student?.roll || '০১'),
    roll_no: toBengaliDigits(student?.roll_no || student?.roll || '০১'),
    class: student?.class_name || student?.class_id || (institution.institution_type === 'polytechnic' ? 'কম্পিউটার সায়েন্স (১ম পর্ব)' : institution.institution_type === 'kindergarten_school' ? 'নার্সারি শ্রেণি' : '১ম শ্রেণি'),
    class_name: student?.class_name || student?.class_id || (institution.institution_type === 'polytechnic' ? 'কম্পিউটার সায়েন্স (১ম পর্ব)' : institution.institution_type === 'kindergarten_school' ? 'নার্সারি শ্রেণি' : '১ম শ্রেণি'),
    section: student?.section || 'ক',
    department: student?.department || (institution.institution_type === 'polytechnic' ? 'ইঞ্জিনিয়ারিং ও টেকনোলজি বিভাগ' : institution.institution_type === 'school_college_cadet' ? 'সাধারণ শিক্ষা ও ক্যাডেট বিভাগ' : 'একাডেমিক বিভাগ'),
    birth_date: student?.dob ? toBengaliDigits(student.dob) : '০১/০১/২০১৬',
    birth_registration: toBengaliDigits(student?.birth_reg_no || '২০১৬১২৩৪৫৬৭৮৯০১'),
    blood_group: student?.blood_group || 'A+',
    present_address: student?.present_address || guardian?.address || institution.address_bn || institution.address || 'প্রযোজ্য নয়',
    permanent_address: student?.permanent_address || institution.address_bn || institution.address || 'প্রযোজ্য নয়',
    guardian_mobile: student?.guardian_mobile || guardian?.mobile || student?.mobile || institution.phone || '০১৮১২৩৪৫৬৭৮',
    father_name: student?.father_name || guardian?.father_name_bn || 'মোঃ আব্দুর রহমান',
    mother_name: student?.mother_name || guardian?.mother_name_bn || 'আমেনা খাতুন',
    guardian_name: student?.guardian_name || guardian?.father_name_bn || student?.father_name || 'মোঃ আব্দুর রহমান',

    // Teacher / Staff (if applicable)
    teacher_name_bn: teacher?.name_bn || institution.principal_name || 'অধ্যক্ষ / প্রধান শিক্ষক',
    teacher_name_en: teacher?.name_en || 'Principal / Head Teacher',
    teacher_id: teacher?.teacher_id || `${institution.code || 'INST'}-TCH-001`,
    designation: teacher?.designation || 'সিনিয়র শিক্ষক ও বিভাগীয় প্রধান',
    joining_date: teacher?.joining_date || '০১/০১/২০২০',
    salary_amount: teacher?.salary_amount || '২৫,০০০',
    experience_years: teacher?.experience_years || '৫ বছর',
    mobile: teacher?.mobile || student?.mobile || institution.phone || '০১৭xxxxxxxx',

    // Academic & Result placeholders
    exam_name: extra?.exam_name || `বার্ষিক পরীক্ষা ${toBengaliDigits(institution.current_session || today.getFullYear())}`,
    total_marks: toBengaliDigits(extra?.total_marks || '৬৭০'),
    gpa: toBengaliDigits(extra?.gpa || '৫.০০'),
    grade: extra?.grade || 'A+',
    position: toBengaliDigits(extra?.position || '১ম'),
    attendance_percentage: toBengaliDigits(extra?.attendance_percentage || '৯৫'),
    leaving_reason: extra?.leaving_reason || 'পারিবারিক স্থানান্তর ও উচ্চশিক্ষা',
    conduct_character: extra?.conduct_character || 'উত্তম ও প্রশংসনীয়',

    // Finance placeholders
    invoice_number: extra?.invoice_number || `REC-${today.getFullYear()}-0881`,
    voucher_number: extra?.voucher_number || `VCH-${today.getFullYear()}-0104`,
    paid_amount: toBengaliDigits(extra?.paid_amount || '১,৫০০'),
    paid_amount_words: extra?.paid_amount_words || 'এক হাজার পাঁচশত টাকা মাত্র',
    due_amount: toBengaliDigits(extra?.due_amount || '০'),
    month: extra?.month || 'জানুয়ারি',
    year: toBengaliDigits(extra?.year || today.getFullYear()),

    // Administrative
    memo_number: extra?.memo_number || `স্মারক নং: ${institution.code || 'INST'}/${toBengaliDigits(institution.current_session || today.getFullYear())}/০৮৮`,
    notice_title: extra?.notice_title || 'বার্ষিক পরীক্ষা ও একাডেমিক কার্যক্রম উপলক্ষে জরুরি নোটিশ',
    notice_effective_date: extra?.notice_effective_date || todayFormattedBn,
    notice_body: extra?.notice_body || 'প্রতিষ্ঠান সাময়িক বন্ধ থাকিবে এবং নির্ধারিত তারিখে পুনরায় শ্রেণি কার্যক্রম শুরু হইবে',
    meeting_date: extra?.meeting_date || 'আগামী শনিবার সকাল ১০:০০ ঘটিকায়',
    letter_body: extra?.letter_body || 'আপনার সন্তানের পড়ালেখায় বিশেষ মনোযোগ আকর্ষণ করা যাইতেছে',

    ...extra
  };
};
