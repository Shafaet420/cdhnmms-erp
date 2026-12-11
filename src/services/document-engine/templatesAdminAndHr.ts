import { DocumentTemplate } from '../../types';

export const ADMIN_AND_HR_TEMPLATES: DocumentTemplate[] = [
  // 4. HR & EMPLOYMENT
  {
    id: 'tmpl-exp-cert',
    code: 'HR-EXP',
    name_bn: 'কর্ম অভিজ্ঞতা সনদপত্র (Experience Certificate)',
    name_en: 'Work Experience Certificate',
    category: 'hr_employment',
    layout_type: 'letter',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'double_line',
    watermark_text: 'EXPERIENCE CERTIFICATE',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'মুহতামিম / অধ্যক্ষ', enabled: true, key: 'principal' }
    ],
    body_template: `TO WHOM IT MAY CONCERN
This is to certify that {{teacher_name_bn}} (English: {{teacher_name_en}}), Teacher ID: {{teacher_id}}, has served in {{institution_name_bn}} as a {{designation}} in {{department}} from {{joining_date}} to {{current_date}}.
During his tenure of {{experience_years}}, we found him sincere, dedicated, honest and hardworking with an excellent moral character.
We wish him grand success in all his future endeavors.`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-salary-cert',
    code: 'HR-SAL',
    name_bn: 'বেতন সনদপত্র (Salary Certificate)',
    name_en: 'Salary Certificate',
    category: 'hr_employment',
    layout_type: 'letter',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'minimal',
    watermark_text: 'SALARY CERTIFICATE',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'হিসাব কর্মকর্তা', enabled: true, key: 'accountant' },
      { title: 'মুহতামিম / প্রধান', enabled: true, key: 'principal' }
    ],
    body_template: `প্রত্যয়ন করা যাচ্ছে যে, জনাব {{teacher_name_bn}}, পদবী: {{designation}}, অত্র প্রতিষ্ঠানে নিয়মিত কর্মরত আছেন। তাহার মাসিক সর্বমোট বেতন স্কেল {{salary_amount}}/- টাকা।
উক্ত বেতন প্রতি মাসের শুরুতে নিয়মিত পরিশোধ করা হয়। তাহার নিকট প্রতিষ্ঠানের কোনো আর্থিক দায়দেনা অবশিষ্ট নেই।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-appointment-letter',
    code: 'HR-APP',
    name_bn: 'নিয়োগপত্র (Appointment Letter)',
    name_en: 'Official Appointment Letter',
    category: 'hr_employment',
    layout_type: 'letter',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'minimal',
    watermark_text: 'APPOINTMENT LETTER',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'সভাপতি / মুহতামিম', enabled: true, key: 'principal' }
    ],
    body_template: `বরাবর,
{{teacher_name_bn}}
মোবাইল: {{mobile}}
বিষয়: '{{designation}}' পদে নিয়োগ প্রদান প্রসঙ্গে।

জনাব,
আপনার আবেদনের প্রেক্ষিতে এবং মাদ্রাসা পরিচালনা কমিটির সিদ্ধান্ত মোতাবেক আনন্দের সাথে জানানো যাচ্ছে যে, আপনাকে অত্র প্রতিষ্ঠানের {{department}} বিভাগে '{{designation}}' পদে নিয়োগ প্রদান করা হলো। আপনার মাসিক প্রাথমিক বেতন নির্ধারিত হয়েছে {{salary_amount}}/- টাকা।
আপনাকে আগামী {{joining_date}} তারিখের মধ্যে দাপ্তরিকভাবে যোগদানপত্র পেশ করার অনুরোধ করা হলো।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-joining-letter',
    code: 'HR-JOIN',
    name_bn: 'যোগদানপত্র (Joining Letter / Report)',
    name_en: 'Joining Letter / Acceptance',
    category: 'hr_employment',
    layout_type: 'letter',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'minimal',
    has_qr_code: true,
    has_barcode: false,
    has_official_seal: true,
    signatures: [
      { title: 'শিক্ষক / কর্মচারীর স্বাক্ষর', enabled: true, key: 'office' },
      { title: 'গ্রহণকারী (মুহতামিম)', enabled: true, key: 'principal' }
    ],
    body_template: `বরাবর,
মুহতামিম / অধ্যক্ষ
{{institution_name_bn}}

বিষয়: '{{designation}}' পদে যোগদান প্রসঙ্গে।

মহোদয়,
বিনীত নিবেদন এই যে, আপনার প্রতিষ্ঠানের নিয়োগপত্রের আলোকে আমি অদ্য {{current_date}} তারিখ পূর্বাহ্ণে '{{designation}}' পদে আমার দায়িত্বভার গ্রহণপূর্বক যোগদান করিলাম।
অতএব, মহোদয়ের নিকট আবেদন, আমার যোগদানপত্রটি গ্রহণ করিয়া বাধিত করিবেন।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },

  // 5. FINANCE & VOUCHERS
  {
    id: 'tmpl-fee-receipt',
    code: 'FIN-REC',
    name_bn: 'শিক্ষার্থী বেতন ও ফি আদায় রসিদ (Fee Receipt - 3 Part)',
    name_en: 'Tuition & Fee Money Receipt',
    category: 'finance_voucher',
    layout_type: 'receipt',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'double_line',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'আদায়কারী / হিসাবরক্ষক', enabled: true, key: 'accountant' },
      { title: 'অভিভাবক / শিক্ষার্থী', enabled: true, key: 'office' }
    ],
    body_template: `রসিদ নং: {{invoice_number}} | তারিখ: {{issue_date}}
শিক্ষার্থী: {{student_name_bn}} (রোল: {{roll}}, শ্রেণি: {{class}}, আইডি: {{student_id}})
মাস: {{month}} | বছর: {{year}}
আদায়কৃত খাত: মাসিক বেতন, পরীক্ষা ফি ও উন্নয়ন ফি।
সর্বমোট টাকা: {{paid_amount}}/- (কথায়: {{paid_amount_words}})। বকেয়া: {{due_amount}}/-।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-payment-voucher',
    code: 'FIN-VCH',
    name_bn: 'আয় / ব্যয় ভাউচার (Accounting Cash Voucher)',
    name_en: 'Payment & Expense Voucher',
    category: 'finance_voucher',
    layout_type: 'voucher',
    paper_size: 'A5',
    orientation: 'landscape',
    header_style: 'standard_islamic',
    border_style: 'minimal',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'প্রস্তুতকারী', enabled: true, key: 'office' },
      { title: 'হিসাবরক্ষক', enabled: true, key: 'accountant' },
      { title: 'অনুমোদনকারী (মুহতামিম)', enabled: true, key: 'principal' }
    ],
    body_template: `ভাউচার নং: {{voucher_number}} | তারিখ: {{issue_date}}
ভাউচার প্রকার: {{voucher_type}} (খাত: {{account_head}})
প্রাপক / প্রদানকারী: {{recipient_name}}
বিবরণ: {{description}}
সর্বমোট টাকার অংক: {{amount}}/- (কথায়: {{amount_words}})।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },

  // 6. ADMINISTRATIVE & NOTICES
  {
    id: 'tmpl-official-notice',
    code: 'ADM-NTC',
    name_bn: 'প্রাতিষ্ঠানিক জরুরি নোটিশ / সার্কুলার (Official Notice)',
    name_en: 'Institutional Notice / Circular',
    category: 'administrative',
    layout_type: 'letter',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'minimal',
    watermark_text: 'OFFICIAL NOTICE',
    has_qr_code: true,
    has_barcode: false,
    has_official_seal: true,
    signatures: [
      { title: 'মুহতামিম / প্রধান শিক্ষক', enabled: true, key: 'principal' }
    ],
    body_template: `স্মারক নং: {{memo_number}} | তারিখ: {{current_date}}
বিষয়: {{notice_title}}

অত্র মাদ্রাসার সকল শিক্ষক, শিক্ষার্থী ও অভিভাবকবৃন্দের অবগতির জন্য জানানো যাচ্ছে যে, আগামী {{notice_effective_date}} তারিখ হইতে {{notice_body}}।
সকলকে যথাযথভাবে নিয়ম অনুসরণের জন্য নির্দেশ প্রদান করা হলো।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-guardian-letter',
    code: 'ADM-GRD',
    name_bn: 'অভিভাবক পত্র (Letter to Guardian)',
    name_en: 'Official Letter to Guardian',
    category: 'administrative',
    layout_type: 'letter',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'standard_islamic',
    border_style: 'double_line',
    watermark_text: 'CONFIDENTIAL',
    has_qr_code: true,
    has_barcode: false,
    has_official_seal: true,
    signatures: [
      { title: 'মুহতামিম', enabled: true, key: 'principal' }
    ],
    body_template: `সম্মানিত অভিভাবক (পিতা/অভিভাবক: {{guardian_name}}),
আসসালামু আলাইকুম ওয়া রাহমাতুল্লাহ।
আপনার সন্তান {{student_name_bn}} (রোল: {{roll}}, শ্রেণি: {{class}})-এর লেখাপড়া ও সার্বিক উন্নতির স্বার্থে বিশেষ চিঠি প্রেরিত হলো।
বিবরণ: {{letter_body}}।
আগামী {{meeting_date}} তারিখ মাদ্রাসা অফিসে উপস্থিত হয়ে মুহতামিম সাহেবের সাথে সাক্ষাতের অনুরোধ করা যাচ্ছে।`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  },
  {
    id: 'tmpl-recommendation',
    code: 'ADM-REC',
    name_bn: 'সুপারিশপত্র (Recommendation Letter)',
    name_en: 'Letter of Recommendation',
    category: 'administrative',
    layout_type: 'letter',
    paper_size: 'A4',
    orientation: 'portrait',
    header_style: 'classic_board',
    border_style: 'royal_gold',
    watermark_text: 'RECOMMENDATION',
    has_qr_code: true,
    has_barcode: true,
    has_official_seal: true,
    signatures: [
      { title: 'মুহতামিম / অধ্যক্ষ', enabled: true, key: 'principal' }
    ],
    body_template: `TO WHOM IT MAY CONCERN
I have immense pleasure in recommending {{student_name_bn}} (English: {{student_name_en}}), who studied at our institution in {{class}}.
During this period, I found him extraordinarily polite, morally upright, diligent in his religious duties and intellectually sharp.
I strongly recommend him for admission / scholarship in your prestigious institution and wish him Allah's blessings.`,
    is_system_default: true,
    is_active: true,
    updated_at: '2026-01-01'
  }
];
