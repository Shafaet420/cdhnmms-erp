import { DocumentTemplate } from '../../types';

export const CERTIFICATE_TEMPLATES: DocumentTemplate[] = [
  // 3. CERTIFICATES & TESTIMONIALS
  {
    id: 'tmpl-promotion-cert',
    code: 'CERT-PROMO',
    name_bn: 'শিক্ষার্থী বার্ষিক প্রমোশন ও মেধা স্বীকৃতি সনদপত্র (Promotion Certificate)',
    name_en: 'Student Annual Promotion & Merit Certificate',
    category: 'certificate',
    layout_type: 'certificate',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'royal_gold',
    watermark_text: 'PROMOTION CERTIFICATE',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'শ্রেণি শিক্ষক', enabled: true, key: 'office' },
      { title: 'পরীক্ষা নিয়ন্ত্রক', enabled: true, key: 'controller' },
      { title: 'মুহতামিম / অধ্যক্ষ', enabled: true, key: 'principal' }
    ],
    body_template: `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, শিক্ষার্থী {{student_name_bn}} (আইডি: {{student_id}}), পিতা: {{father_name}}, মাতা: {{mother_name}} অত্র প্রতিষ্ঠানের {{previous_class}} থেকে {{session}} শিক্ষাবর্ষের বার্ষিক মূল্যায়নে মেধা স্থান {{merit_position}} ও জিপিএ {{gpa}} অর্জন করে সফলভাবে পরবর্তী {{promoted_class}}-এ উত্তীর্ণ (প্রমোশন) লাভ করেছে। পরবর্তী শিক্ষাবর্ষে তাহার নতুন নির্ধারিত শ্রেণি রোল নম্বর: {{new_roll}}।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-transfer-cert',
    code: 'CERT-TC',
    name_bn: 'ছাড়পত্র / ট্রান্সফার সার্টিফিকেট (Transfer Certificate - TC)',
    name_en: 'Transfer Certificate (TC)',
    category: 'certificate',
    layout_type: 'certificate',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'royal_gold',
    watermark_text: 'TRANSFER CERTIFICATE',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'অফিস সহকারী', enabled: true, key: 'office' },
      { title: 'মুহতামিম / অধ্যক্ষ', enabled: true, key: 'principal' }
    ],
    body_template: `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, শিক্ষার্থী {{student_name_bn}} (ইংরেজি: {{student_name_en}}), পিতা: {{father_name}}, মাতা: {{mother_name}}, গ্রাম: {{present_address}} অত্র মাদ্রাসার {{session}} শিক্ষাবর্ষে {{class}} শ্রেণিতে নিয়মিত অধ্যয়নরত ছিল। তাহার আইডি নম্বর: {{student_id}} এবং শ্রেণি রোল: {{roll}}।
অত্র প্রতিষ্ঠানে অধ্যয়নকালীন সময়ে তাহার চরিত্র ও আচরণ সন্তোষজনক ছিল। প্রতিষ্ঠানের যাবতীয় পাওনাদি সম্পূর্ণ পরিশোধিত হয়েছে।
ছাড়পত্র প্রদানের কারণ: {{leaving_reason}}।
আমি তাহার ভবিষ্যৎ জীবনের সর্বাঙ্গীন উন্নতি ও সাফল্য কামনা করি।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-testimonial',
    code: 'CERT-TST',
    name_bn: 'প্রশংসাপত্র (Testimonial)',
    name_en: 'Official Testimonial',
    category: 'certificate',
    layout_type: 'certificate',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'royal_gold',
    watermark_text: 'TESTIMONIAL',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'অফিস ইনচার্জ', enabled: true, key: 'office' },
      { title: 'মুহতামিম / অধ্যক্ষ', enabled: true, key: 'principal' }
    ],
    body_template: `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, শিক্ষার্থী {{student_name_bn}}, পিতা: {{father_name}}, মাতা: {{mother_name}} অত্র প্রতিষ্ঠানের একজন মেধাবী ও চরিত্রবান শিক্ষার্থী ছিল। সে {{session}} সেশনে {{class}} শ্রেণি থেকে অনুষ্ঠিত চূড়ান্ত পরীক্ষায় জিপিএ {{gpa}} পেয়ে কৃতিত্বের সহিত উত্তীর্ণ হয়েছে।
তাহার চারিত্রিক গুণাবলী প্রশংসনীয়। সে কোনো রাষ্ট্র বা সমাজবিরোধী কর্মকাণ্ডে লিপ্ত ছিল না।
আমি তাহার উজ্জ্বল ভবিষ্যৎ ও নেক হায়াত কামনা করি।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-character-cert',
    code: 'CERT-CHR',
    name_bn: 'চারিত্রিক সনদপত্র (Character Certificate)',
    name_en: 'Character Certificate',
    category: 'certificate',
    layout_type: 'certificate',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'islamic_ornamental',
    watermark_text: 'CHARACTER CERTIFICATE',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'মুহতামিম / প্রধান শিক্ষক', enabled: true, key: 'principal' }
    ],
    body_template: `এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, শিক্ষার্থী {{student_name_bn}}, পিতা: {{father_name}}, মাতা: {{mother_name}}, ঠিকানা: {{present_address}} কে আমি ব্যক্তিগতভাবে চিনি ও জানি। সে অত্র প্রতিষ্ঠানের একজন নিয়মিত শিক্ষার্থী।
আমার জানা মতে তাহার স্বভাব-চরিত্র অত্যন্ত উত্তম, ভদ্র ও অমায়িক। সে কখনো কোনো অনৈতিক বা শৃঙ্খলাবিরোধী কাজে জড়িত ছিল না।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-bonafide-cert',
    code: 'CERT-BNF',
    name_bn: 'অধ্যয়নরত প্রত্যয়নপত্র (Bonafide / Study Certificate)',
    name_en: 'Bonafide Student Certificate',
    category: 'certificate',
    layout_type: 'certificate',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'double_line',
    watermark_text: 'BONAFIDE CERTIFICATE',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'অধ্যক্ষ / মুহতামিম', enabled: true, key: 'principal' }
    ],
    body_template: `এই মর্মে প্রত্যায়ন করা যাচ্ছে যে, শিক্ষার্থী {{student_name_bn}} (আইডি: {{student_id}}), পিতা: {{father_name}}, মাতা: {{mother_name}} অত্র প্রতিষ্ঠানে বর্তমানে {{session}} শিক্ষাবর্ষে {{class}} শ্রেণিতে নিয়মিতভাবে অধ্যয়ন করিতেছে। তাহার রোল নম্বর: {{roll}}।
তাহার শিক্ষা ও চারিত্রিক অগ্রগতি সন্তোষজনক।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-attendance-cert',
    code: 'CERT-ATT',
    name_bn: 'উপস্থিতি প্রত্যয়নপত্র (Attendance Certificate)',
    name_en: 'Student Attendance Certificate',
    category: 'certificate',
    layout_type: 'certificate',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'minimal',
    has_qr_code: true,
    has_barcode: false,
    has_official_seal: true,
    signatures: [
      { title: 'শ্রেণি শিক্ষক', enabled: true, key: 'office' },
      { title: 'মুহতামিম', enabled: true, key: 'principal' }
    ],
    body_template: `প্রত্যয়ন করা যাচ্ছে যে, শিক্ষার্থী {{student_name_bn}} (রোল: {{roll}}, শ্রেণি: {{class}})-এর চলতি শিক্ষাবর্ষে ক্লাসে উপস্থিতির হার {{attendance_percentage}}%, যা অত্যন্ত সন্তোষজনক।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-promotion-cert',
    code: 'CERT-PRM',
    name_bn: 'পরবর্তী শ্রেণিতে উত্তীর্ণের সনদ (Promotion Certificate)',
    name_en: 'Class Promotion Certificate',
    category: 'certificate',
    layout_type: 'certificate',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'royal_gold',
    watermark_text: 'PROMOTION CERTIFICATE',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'পরীক্ষা নিয়ন্ত্রক', enabled: true, key: 'controller' },
      { title: 'মুহতামিম', enabled: true, key: 'principal' }
    ],
    body_template: `এই মর্মে সনদ প্রদান করা যাচ্ছে যে, শিক্ষার্থী {{student_name_bn}} (আইডি: {{student_id}}) {{session}} শিক্ষাবর্ষে {{class}} শ্রেণি থেকে অনুষ্ঠিত বার্ষিক পরীক্ষায় সফলতার সাথে উত্তীর্ণ হয়ে পরবর্তী শ্রেণিতে প্রমোশন লাভ করিয়াছে।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-completion-cert',
    code: 'CERT-CMP',
    name_bn: 'হিফজুল কুরআন সমাপন সনদ (Hifz Completion Certificate)',
    name_en: 'Course / Hifz Completion Certificate',
    category: 'certificate',
    layout_type: 'certificate',
    paper_size: 'A4',
    orientation: 'landscape',
    header_style: 'standard_islamic',
    border_style: 'islamic_ornamental',
    watermark_text: 'AL-QURAN AL-KAREEM',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'উস্তাদুল হিফজ', enabled: true, key: 'office' },
      { title: 'প্রধান মুহতামিম', enabled: true, key: 'principal' }
    ],
    body_template: `الحمد لله رب العالمين، وصلى الله على نبينا محمد وعلى آله وصحبه أجمعين.
এই মর্মে অত্যন্ত আনন্দের সাথে সনদপত্র প্রদান করা যাইতেছে যে, শিক্ষার্থী {{student_name_bn}}, পিতা: {{father_name}}, ঠিকানা: {{present_address}} অত্র মাদ্রাসার হিফজ বিভাগ হইতে পবিত্র মহাগ্রন্থ আল-কুরআনুল কারীমের সম্পূর্ণ ৩০ পারা তাজবীদ ও হুসনে সাওত সহকারে মুখস্থ সম্পন্ন করিয়া হাফেজে কুরআন হওয়ার গৌরব অর্জন করিয়াছে।
আমরা তাহার নেক আমল, খেদমতে দ্বীন এবং ইহকালীন ও পরকালীন কামিয়াবি কামনা করি।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  }
];
