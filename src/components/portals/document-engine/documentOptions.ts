import { toBengaliDigits } from '../../../services/documentEngine';

export type DocCategory = 'id_card' | 'exam_result' | 'certificate' | 'finance' | 'hr';

export interface DocTypeOption {
  id: string;
  name_bn: string;
  name_en: string;
  rendererDocType: string;
  category: DocCategory;
  recipientType: 'student' | 'teacher';
  description: string;
  badge: string;
}

export const DOCUMENT_OPTIONS: DocTypeOption[] = [
  // 1. ID Cards
  {
    id: 'student-id',
    name_bn: 'শিক্ষার্থী পরিচয়পত্র (Student ID Card)',
    name_en: 'Student ID Card',
    rendererDocType: 'Student ID Card',
    category: 'id_card',
    recipientType: 'student',
    description: 'উভয়পিঠ সহ বারকোড ও কিউআর যুক্ত প্লাস্টিক কার্ড সাইজ',
    badge: 'CR80 Card',
  },
  {
    id: 'teacher-id',
    name_bn: 'শিক্ষক পরিচয়পত্র (Teacher ID Card)',
    name_en: 'Teacher ID Card',
    rendererDocType: 'Teacher ID Card',
    category: 'id_card',
    recipientType: 'teacher',
    description: 'শিক্ষক ও বিভাগীয় প্রধানগণের প্রাতিষ্ঠানিক ডিজিটাল আইডি',
    badge: 'CR80 Card',
  },
  {
    id: 'staff-id',
    name_bn: 'কর্মচারী পরিচয়পত্র (Staff ID Card)',
    name_en: 'Staff ID Card',
    rendererDocType: 'Staff ID Card',
    category: 'id_card',
    recipientType: 'teacher',
    description: 'কর্মচারী ও অফিস স্টাফদের অফিশিয়াল আইডি কার্ড',
    badge: 'CR80 Card',
  },

  // 2. Exam & Results
  {
    id: 'admit-card',
    name_bn: 'পরীক্ষার প্রবেশপত্র (Admit Card)',
    name_en: 'Admit Card',
    rendererDocType: 'Admit Card',
    category: 'exam_result',
    recipientType: 'student',
    description: 'বার্ষিক/সাময়িক পরীক্ষার বিষয়সূচি ও আসন বিবরণী',
    badge: 'A4 Sheet',
  },
  {
    id: 'marksheet',
    name_bn: 'একাডেমিক নম্বরপত্র (Marksheet / Grade Sheet)',
    name_en: 'Marksheet',
    rendererDocType: 'Marksheet',
    category: 'exam_result',
    recipientType: 'student',
    description: 'বিষয়ভিত্তিক প্রাপ্ত নম্বর, জিপিএ ও মেধা অবস্থান সহ',
    badge: 'A4 Sheet',
  },
  {
    id: 'four-semester-result',
    name_bn: '৪-সেমিস্টার সমন্বিত ফলাফলপত্র (4-Semester Transcript)',
    name_en: '4-Semester Combined Transcript',
    rendererDocType: '4-Semester Result Sheet',
    category: 'exam_result',
    recipientType: 'student',
    description: 'একটি A4 পেপারে ৪ সেমিস্টারের গ্রেড, পয়েন্ট, CGPA ও চূড়ান্ত মেধাক্রম',
    badge: 'A4 Landscape',
  },

  // 3. Certificates
  {
    id: 'testimonial',
    name_bn: 'প্রশংসাপত্র (Testimonial)',
    name_en: 'Testimonial',
    rendererDocType: 'Testimonial',
    category: 'certificate',
    recipientType: 'student',
    description: 'চারিত্রিক ও প্রাতিষ্ঠানিক কৃতিত্বের সনদপত্র',
    badge: 'A4 Royal',
  },
  {
    id: 'transfer-cert',
    name_bn: 'ছাড়পত্র / টিসি (Transfer Certificate)',
    name_en: 'Transfer Certificate',
    rendererDocType: 'Transfer Certificate',
    category: 'certificate',
    recipientType: 'student',
    description: 'অন্য প্রতিষ্ঠানে ভর্তির জন্য অফিসিয়াল ছাড়পত্র',
    badge: 'A4 Border',
  },
  {
    id: 'character-cert',
    name_bn: 'চারিত্রিক সনদপত্র (Character Certificate)',
    name_en: 'Character Certificate',
    rendererDocType: 'Character Certificate',
    category: 'certificate',
    recipientType: 'student',
    description: 'উত্তম চরিত্র ও নিয়মশৃঙ্খলার প্রত্যয়নপত্র',
    badge: 'A4 Islamic',
  },
  {
    id: 'bonafide-cert',
    name_bn: 'অধ্যয়নরত প্রত্যয়নপত্র (Bonafide / Study Certificate)',
    name_en: 'Bonafide Certificate',
    rendererDocType: 'Bonafide Certificate',
    category: 'certificate',
    recipientType: 'student',
    description: 'পাসপোর্ট, বৃত্তি বা ব্যাংক কাজের জন্য প্রত্যয়নপত্র',
    badge: 'A4 Official',
  },

  // 4. Finance
  {
    id: 'fee-receipt',
    name_bn: 'বেতন ও ফি আদায় রসিদ (Fee Money Receipt)',
    name_en: 'Fee Receipt',
    rendererDocType: 'Fee Receipt',
    category: 'finance',
    recipientType: 'student',
    description: 'অফিস কপি ও গ্রাহক কপি সহ ৩-অংশের ক্যাশ রসিদ',
    badge: '3-Part Receipt',
  },

  // 5. HR & Employment
  {
    id: 'experience-cert',
    name_bn: 'শিক্ষক অভিজ্ঞতাপত্র (Experience Certificate)',
    name_en: 'Experience Certificate',
    rendererDocType: 'Experience Certificate',
    category: 'hr',
    recipientType: 'teacher',
    description: 'শিক্ষকতার কর্মকাল ও দক্ষতার অফিসিয়াল প্রত্যয়ন',
    badge: 'A4 Letterhead',
  },
  {
    id: 'salary-cert',
    name_bn: 'বেতন সনদপত্র (Salary Certificate)',
    name_en: 'Salary Certificate',
    rendererDocType: 'Salary Certificate',
    category: 'hr',
    recipientType: 'teacher',
    description: 'মাসিক ও বাৎসরিক বেতন কাঠামো সত্যায়ন পত্র',
    badge: 'A4 Letterhead',
  },
  {
    id: 'salary-payslip',
    name_bn: 'বেতন পে-স্লিপ (Monthly Salary Payslip)',
    name_en: 'Salary Payslip',
    rendererDocType: 'Salary Payslip',
    category: 'hr',
    recipientType: 'teacher',
    description: 'শিক্ষক ও স্টাফদের মাসিক বেতন ও ভাতা প্রদানের পে-স্লিপ',
    badge: 'Official Payslip',
  },
  {
    id: 'admission-form',
    name_bn: 'ভর্তি আবেদন ফরম (Admission Form)',
    name_en: 'Admission Form',
    rendererDocType: 'Admission Form',
    category: 'exam_result',
    recipientType: 'student',
    description: 'শিক্ষার্থী ভর্তি আবেদন ও অঙ্গীকারনামা ফরম',
    badge: 'A4 Official',
  },
  {
    id: 'promotion-cert',
    name_bn: 'প্রমোশন ও মেধা স্বীকৃতিপত্র (Promotion Certificate)',
    name_en: 'Promotion Certificate',
    rendererDocType: 'Promotion Certificate',
    category: 'certificate',
    recipientType: 'student',
    description: 'পরবর্তী শ্রেণিতে উত্তীর্ণ ও মেধা স্বীকৃতির সনদপত্র',
    badge: 'A4 Royal',
  },
];

export const formatMeritOrdinalBn = (pos?: number): string => {
  if (!pos || pos <= 0) return '-';
  const bn = toBengaliDigits(pos);
  if (pos === 1) return `${bn}ম`;
  if (pos === 2 || pos === 3) return `${bn}য়`;
  if (pos === 4) return `${bn}র্থ`;
  if (pos === 6) return `${bn}ষ্ঠ`;
  if (pos <= 10) return `${bn}ম`;
  return `${bn}তম`;
};
