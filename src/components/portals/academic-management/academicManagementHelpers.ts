export interface SyllabusItem {
  id: string;
  institution_id?: string;
  class_id: string;
  subject_id: string;
  chapter_title: string;
  topics: string;
  target_date: string;
  status: 'Completed' | 'In Progress' | 'Upcoming';
  teacher_name: string;
  notes?: string;
}

export const DAYS_OF_WEEK = [
  'শনিবার',
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
];

export const STANDARD_PERIOD_PRESETS = [
  { period: 1, start: '০৮:০০ AM', end: '০৮:৪৫ AM', label: '১ম পিরিয়ড' },
  { period: 2, start: '০৮:৪৫ AM', end: '০৯:৩০ AM', label: '২য় পিরিয়ড' },
  { period: 3, start: '০৯:৪৫ AM', end: '১০:৩০ AM', label: '৩য় পিরিয়ড' },
  { period: 4, start: '১০:৩০ AM', end: '১১:১৫ AM', label: '৪র্থ পিরিয়ড' },
  { period: 5, start: '১১:৩০ AM', end: '১২:১৫ PM', label: '৫ম পিরিয়ড' },
  { period: 6, start: '১২:১৫ PM', end: '০১:০০ PM', label: '৬ষ্ঠ পিরিয়ড' },
];

export const buildDefaultSyllabusForTenant = (
  instId: string,
  sessionLabel: string,
  classes: any[],
  subjects: any[],
  teachers: any[],
  principalName?: string
): SyllabusItem[] => [
  {
    id: `syl-${instId}-01`,
    institution_id: instId,
    class_id: classes[0]?.id || '',
    subject_id: subjects[0]?.id || 'sub-01',
    chapter_title: '১ম অধ্যায়: প্রারম্ভিক পাঠ ও মৌলিক ধারণা',
    topics: 'প্রাথমিক পাঠ্যসূচি, শুদ্ধ উচ্চারণ ও তাত্ত্বিক অনুশীলন',
    target_date: `${sessionLabel}-০৩-১৫`,
    status: 'Completed',
    teacher_name: teachers[0]?.name_bn || principalName || 'সিনিয়র শিক্ষক',
    notes: 'সকল শিক্ষার্থী সফলভাবে ১ম অধ্যায়ের মূল্যায়ন সম্পন্ন করেছে।',
  },
  {
    id: `syl-${instId}-02`,
    institution_id: instId,
    class_id: classes[0]?.id || '',
    subject_id: subjects[0]?.id || 'sub-01',
    chapter_title: '২য় অধ্যায়: ব্যবহারিক ও সমন্বিত অনুশীলন',
    topics: 'পাঠ্যবইয়ের দ্বিতীয় অধ্যায়ের বিস্তারিত আলোচনা ও শ্রেণি মূল্যায়ন',
    target_date: `${sessionLabel}-০৪-২০`,
    status: 'In Progress',
    teacher_name: teachers[0]?.name_bn || principalName || 'সিনিয়র শিক্ষক',
    notes: '৮০% শিক্ষার্থী অনুশীলনী পাঠে উত্তীর্ণ।',
  },
  {
    id: `syl-${instId}-03`,
    institution_id: instId,
    class_id: classes[0]?.id || '',
    subject_id: subjects[1]?.id || 'sub-02',
    chapter_title: '১ম অধ্যায়: মৌলিক নীতিমালা ও পাঠ',
    topics: 'নির্ধারিত পাঠ্যসূচির প্রথম অংশ ও মৌখিক অনুশীলন',
    target_date: `${sessionLabel}-০৩-৩০`,
    status: 'Completed',
    teacher_name: teachers[1]?.name_bn || teachers[0]?.name_bn || 'সহকারী শিক্ষক',
    notes: 'মৌখিক মূল্যায়ন সম্পন্ন হয়েছে।',
  },
  {
    id: `syl-${instId}-04`,
    institution_id: instId,
    class_id: classes[0]?.id || '',
    subject_id: subjects[2]?.id || 'sub-03',
    chapter_title: '১ম অধ্যায়: গাণিতিক ও সাধারণ দক্ষতা',
    topics: 'মৌলিক গাণিতিক সমস্যা সমাধান এবং সৃজনশীল অনুশীলন',
    target_date: `${sessionLabel}-০৫-১০`,
    status: 'Upcoming',
    teacher_name: teachers[2]?.name_bn || teachers[0]?.name_bn || 'বিষয় শিক্ষক',
    notes: 'পরবর্তী সেমিস্টার পরীক্ষার সিলেবাসের অংশ।',
  },
];
