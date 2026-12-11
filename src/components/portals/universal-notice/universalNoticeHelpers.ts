import { Institution } from '../../../types';

export const NOTICE_AUTHORITY_ROLES = [
  'super_admin',
  'institution_admin',
  'principal',
  'vice_principal',
  'madrasa_admin',
  'nurani_admin',
  'hifz_admin',
  'school_admin',
  'cadet_admin',
  'coaching_admin',
  'branch_admin',
  'office_staff',
  'admission_officer',
  'exam_controller',
];

export const MADRASA_NOTICE_CATEGORIES = [
  'Qaumi_Madrasa',
  'Alia_Madrasa',
  'Noorani_Hafizia',
  'madrasa_nurani',
  'madrasa_qawmi',
  'madrasa_hifz',
  'islamic_academy',
];

export const NOTICE_CATEGORIES = [
  { id: 'all', label: 'সকল ক্যাটাগরি' },
  { id: 'Holiday', label: 'ছুটি ও অবকাশ' },
  { id: 'Exam', label: 'পরীক্ষা ও ফলাফল' },
  { id: 'Admission', label: 'ভর্তি সংক্রান্ত' },
  { id: 'Academic', label: 'ক্লাস ও একাডেমিক' },
  { id: 'Urgent', label: 'জরুরি প্রশাসনিক' },
  { id: 'General', label: 'সাধারণ নোটিশ' },
];

export type NoticeChannelFilter = 'all' | 'web' | 'student' | 'teacher' | 'urgent';

export interface NoticeFormState {
  title_bn: string;
  title_en: string;
  notice_no: string;
  category: string;
  priority: 'normal' | 'important' | 'emergency';
  publish_date: string;
  effective_date: string;
  content_bn: string;
  signed_by: string;
  attachment_name: string;
  distribute_to_web: boolean;
  distribute_to_student_portal: boolean;
  distribute_to_teacher_portal: boolean;
  distribute_to_admin_portal: boolean;
  send_in_app_notification: boolean;
  send_sms_alert: boolean;
}

export interface NoticeFormErrors {
  title_bn?: string;
  content_bn?: string;
}

export interface NoticePreset {
  label: string;
  title: string;
  category: string;
  priority: 'normal' | 'important' | 'emergency';
  content: string;
}

export function generateNoticeMemoNo(institutionCode: string | undefined, noticesCount: number): string {
  const year = new Date().getFullYear();
  const memoNum = (noticesCount + 1).toString().padStart(3, '0');
  const prefix = institutionCode || 'বিজ্ঞপ্তি';
  return `${prefix}/বিজ্ঞপ্তি/${year}/${memoNum}`;
}

export function buildInitialNoticeForm(
  institution: Institution,
  noticesCount: number,
  headTitle: string
): NoticeFormState {
  const today = new Date().toISOString().split('T')[0];
  return {
    title_bn: '',
    title_en: '',
    notice_no: generateNoticeMemoNo(institution.code, noticesCount),
    category: 'Holiday',
    priority: 'normal',
    publish_date: today,
    effective_date: today,
    content_bn: '',
    signed_by: `${institution.principal_name} (${headTitle})`,
    attachment_name: '',
    distribute_to_web: true,
    distribute_to_student_portal: true,
    distribute_to_teacher_portal: true,
    distribute_to_admin_portal: true,
    send_in_app_notification: true,
    send_sms_alert: false,
  };
}

export function getNoticePresets(
  institution: Institution,
  isMadrasa: boolean,
  instTypeWord: string
): NoticePreset[] {
  return [
    {
      label: '🌙 মাহে রমজান ও ঈদ ছুটি',
      title: `পবিত্র মাহে রমজান ও ঈদুল ফিতর উপলক্ষে ${isMadrasa ? 'মাদ্রাসা' : 'প্রতিষ্ঠান'} ছুটি সংক্রান্ত বিজ্ঞপ্তি`,
      category: 'Holiday',
      priority: 'normal',
      content: `এতদ্বারা অত্র ${instTypeWord} সকল শিক্ষক, শিক্ষার্থী ও অভিভাবকদের অবগতির জন্য জানানো যাচ্ছে যে, পবিত্র মাহে রমজান ও ঈদুল ফিতর উপলক্ষে ${instTypeWord} সকল শ্রেণির পাঠদান কার্যক্রম বন্ধ থাকবে।\n\nছুটি শেষে যথারীতি নিয়মিত শ্রেণি কার্যক্রম শুরু হবে। সকল শিক্ষার্থীকে নির্ধারিত তারিখে যথাসময়ে উপস্থিত থাকার নির্দেশ প্রদান করা হলো।`,
    },
    {
      label: '📝 পরীক্ষা ও প্রবেশপত্র',
      title: `আসন্ন সাময়িক/বার্ষিক পরীক্ষা ${institution.current_session || '২০২৬'} এর সময়সূচি ও প্রবেশপত্র গ্রহণ বিজ্ঞপ্তি`,
      category: 'Exam',
      priority: 'important',
      content: `সকল অভিভাবক ও শিক্ষার্থীদের দৃষ্টি আকর্ষণ করা যাচ্ছে যে, আগামী মাসের প্রথম সপ্তাহ থেকে অত্র প্রতিষ্ঠানের পরীক্ষা অনুষ্ঠিত হবে।\n\nপরীক্ষার পূর্ণাঙ্গ রুটিন নোটিশ বোর্ডে ও অনলাইন পোর্টালে প্রকাশ করা হয়েছে। সকল বকেয়া বেতন পরিশোধপূর্বক আগামী ৫ তারিখের মধ্যে অফিস কক্ষ অথবা পোর্টাল থেকে ডিজিটাল প্রবেশপত্র (Admit Card) সংগ্রহ করার জন্য অনুরোধ করা হলো।`,
    },
    {
      label: '📢 নতুন শিক্ষাবর্ষে ভর্তি',
      title: `নতুন শিক্ষাবর্ষ ${institution.current_session || '২০২৬'}-এ সকল শ্রেণি ও বিভাগে নতুন শিক্ষার্থী ভর্তি বিজ্ঞপ্তি`,
      category: 'Admission',
      priority: 'normal',
      content: `${institution.name_bn}-এ নতুন শিক্ষাবর্ষে সকল শ্রেণি ও বিভাগে সীমিত আসনে শিক্ষার্থী ভর্তি কার্যক্রম শুরু হয়েছে।\n\nআগ্রহী অভিভাবকগণ সরাসরি প্রতিষ্ঠান অফিস থেকে অথবা প্রতিষ্ঠানের অফিশিয়াল ওয়েবসাইটের মাধ্যমে অনলাইন আবেদন ফরম পূরণ করে ভর্তি নিশ্চিত করতে পারবেন।`,
    },
    {
      label: '🚨 দুর্যোগ/আকস্মিক ছুটি',
      title: 'বৈরী আবহাওয়া ও সার্বিক নিরাপত্তা বিবেচনায় শ্রেণি কার্যক্রম স্থগিত বিজ্ঞপ্তি',
      category: 'Urgent',
      priority: 'emergency',
      content: `বৈরী আবহাওয়া ও প্রাকৃতিক দুর্যোগের কারণে শিক্ষার্থীদের সার্বিক নিরাপত্তা বিবেচনা করে আগামীকাল ${instTypeWord} সকল শ্রেণির নিয়মিত পাঠদান স্থগিত ঘোষণা করা হলো।\n\nপরিস্থিতি স্বাভাবিক হলে পরবর্তী বিজ্ঞপ্তির মাধ্যমে পুনরায় ক্লাস শুরুর তারিখ জানিয়ে দেয়া হবে। শিক্ষার্থীদের বাসায় থেকে পড়াশোনা চালিয়ে যাওয়ার পরামর্শ দেওয়া হলো।`,
    },
  ];
}
