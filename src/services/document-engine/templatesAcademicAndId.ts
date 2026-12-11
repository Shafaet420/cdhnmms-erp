import { DocumentTemplate } from '../../types';

export const ACADEMIC_AND_ID_TEMPLATES: DocumentTemplate[] = [
  // 1. ID CARDS
  {
    id: 'tmpl-id-student',
    code: 'ID-STD',
    name_bn: 'শিক্ষার্থী পরিচয়পত্র (Student ID Card)',
    name_en: 'Student ID Card (Front & Back)',
    category: 'id_card',
    layout_type: 'id_card',
    paper_size: 'CR80_ID',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'islamic_ornamental',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'অধ্যক্ষ / মুহতামিম', enabled: true, key: 'principal' },
      { title: 'অফিস ইনচার্জ', enabled: true, key: 'office' }
    ],
    body_template: `শিক্ষার্থী নাম: {{student_name_bn}}
ইংরেজি নাম: {{student_name_en}}
আইডি নম্বর: {{student_id}}
শ্রেণি: {{class}} | রোল: {{roll}} | শাখা: {{section}}
পিতা: {{father_name}} | মাতা: {{mother_name}}
জরুরি যোগাযোগ: {{guardian_mobile}}
রক্তের গ্রুপ: {{blood_group}}`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-id-teacher',
    code: 'ID-TCH',
    name_bn: 'শিক্ষক পরিচয়পত্র (Teacher ID Card)',
    name_en: 'Teacher ID Card',
    category: 'id_card',
    layout_type: 'id_card',
    paper_size: 'CR80_ID',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'islamic_ornamental',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'মুহতামিম / প্রধান', enabled: true, key: 'principal' }
    ],
    body_template: `শিক্ষকের নাম: {{teacher_name_bn}}
English Name: {{teacher_name_en}}
পদবী: {{designation}}
বিভাগ: {{department}}
আইডি: {{teacher_id}}
রক্তের গ্রুপ: {{blood_group}}
মোবাইল: {{mobile}}`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-id-employee',
    code: 'ID-EMP',
    name_bn: 'কর্মকর্তা ও কর্মচারী পরিচয়পত্র (Employee ID Card)',
    name_en: 'Staff / Employee ID Card',
    category: 'id_card',
    layout_type: 'id_card',
    paper_size: 'CR80_ID',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'minimal',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'মুহতামিম / সভাপতি', enabled: true, key: 'principal' }
    ],
    body_template: `কর্মচারীর নাম: {{staff_name_bn}}
পদবী: {{designation}}
আইডি: {{staff_id}}
মোবাইল: {{mobile}}`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },

  // 2. ACADEMIC & ADMISSION
  {
    id: 'tmpl-admit-card',
    code: 'ADM-CRD',
    name_bn: 'পরীক্ষার প্রবেশপত্র (Admit Card)',
    name_en: 'Examination Admit Card',
    category: 'academic_exam',
    layout_type: 'admit_card',
    paper_size: 'A5',
    orientation: 'landscape',
    header_style: 'standard_islamic',
    border_style: 'islamic_ornamental',
    watermark_text: 'OFFICIAL ADMIT CARD',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'পরীক্ষা নিয়ন্ত্রক', enabled: true, key: 'controller' },
      { title: 'মুহতামিম / অধ্যক্ষ', enabled: true, key: 'principal' }
    ],
    body_template: `এই মর্মে প্রবেশপত্র প্রদান করা যাচ্ছে যে, শিক্ষার্থী {{student_name_bn}} (আইডি: {{student_id}}, রোল: {{roll}}), শ্রেণি: {{class}}, সেশন: {{session}} অত্র প্রতিষ্ঠানের আসন্ন {{exam_name}} পরীক্ষায় অংশগ্রহণের অনুমতিপ্রাপ্ত হয়েছে।
পরীক্ষার্থীকে অবশ্যই পরীক্ষার হলে প্রবেশপত্র প্রদর্শন করতে হবে।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-marksheet',
    code: 'MRK-SHT',
    name_bn: 'একাডেমিক নম্বরপত্র / গ্রেড শিট (Marksheet / Grade Sheet)',
    name_en: 'Official Academic Transcript / Marksheet',
    category: 'academic_exam',
    layout_type: 'marksheet',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'royal_gold',
    watermark_text: 'OFFICIAL TRANSCRIPT',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'শ্রেণি শিক্ষক', enabled: true, key: 'office' },
      { title: 'পরীক্ষা নিয়ন্ত্রক', enabled: true, key: 'controller' },
      { title: 'মুহতামিম / অধ্যক্ষ', enabled: true, key: 'principal' }
    ],
    body_template: `অত্র প্রতিষ্ঠানের {{academic_session}} শিক্ষাবর্ষের {{exam_name}} পরীক্ষার ফলাফল বিবরণী।
শিক্ষার্থীর নাম: {{student_name_bn}} (রোল: {{roll}}, শ্রেণি: {{class}}, আইডি: {{student_id}})।
সর্বমোট প্রাপ্ত নম্বর: {{total_marks}}, জিপিএ: {{gpa}}, লেটার গ্রেড: {{grade}}, মেধা স্থান: {{position}}।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-progress-report',
    code: 'PRG-RPT',
    name_bn: 'শিক্ষার্থীর সামগ্রিক মূল্যায়ন রিপোর্ট (Progress Report)',
    name_en: 'Comprehensive Student Progress Report',
    category: 'academic_exam',
    layout_type: 'marksheet',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'double_line',
    watermark_text: 'PROGRESS REPORT',
    has_qr_code: true,
    has_barcode: false,
    has_official_seal: true,
    signatures: [
      { title: 'শ্রেণি শিক্ষক', enabled: true, key: 'office' },
      { title: 'অভিভাবকের স্বাক্ষর', enabled: true, key: 'accountant' },
      { title: 'মুহতামিম', enabled: true, key: 'principal' }
    ],
    body_template: `শিক্ষার্থীর একাডেমিক অগ্রগতি, উপস্থিতি হার ({{attendance_percentage}}%), আদব-আখলাক ও হিফজ সবক মূল্যায়ন প্রতিবেদন।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-admission-form',
    code: 'ADM-FRM',
    name_bn: 'ভর্তি আবেদন ফরম (Admission Application Form)',
    name_en: 'Student Admission Form',
    category: 'academic_exam',
    layout_type: 'form',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'minimal',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: false,
    signatures: [
      { title: 'অভিভাবকের স্বাক্ষর', enabled: true, key: 'office' },
      { title: 'ভর্তি কর্মকর্তা', enabled: true, key: 'principal' }
    ],
    body_template: `শিক্ষার্থী নাম: {{student_name_bn}} (English: {{student_name_en}})
আবেদিত শ্রেণি: {{class}}, সেশন: {{session}}
পিতার নাম: {{father_name}} | মাতার নাম: {{mother_name}}
জন্ম তারিখ: {{birth_date}} | জন্ম নিবন্ধন নং: {{birth_registration}}
স্থায়ী ঠিকানা: {{permanent_address}}
বর্তমান ঠিকানা: {{present_address}}`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-admission-slip',
    code: 'ADM-SLP',
    name_bn: 'ভর্তি নিশ্চিতকরণ স্লিপ ও মানি রসিদ (Admission Slip / Receipt)',
    name_en: 'Admission Confirmation Slip',
    category: 'academic_exam',
    layout_type: 'receipt',
    paper_size: 'A5',
    orientation: 'landscape',
    header_style: 'standard_islamic',
    border_style: 'minimal',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'আদায়কারী', enabled: true, key: 'accountant' },
      { title: 'অধ্যক্ষ / মুহতামিম', enabled: true, key: 'principal' }
    ],
    body_template: `ভর্তি আবেদন সফলভাবে গৃহীত হয়েছে।
শিক্ষার্থীর নাম: {{student_name_bn}} | রোল: {{roll}} | শ্রেণি: {{class}}
ভর্তি ফি বাবদ মোট পরিশোধিত টাকা: {{paid_amount}}/- (কথায়: {{paid_amount_words}})।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  }
];
