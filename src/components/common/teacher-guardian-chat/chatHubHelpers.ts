import { ConversationThread } from '../../../types';

export const MADRASA_CHAT_CATEGORIES = [
  'Qaumi_Madrasa',
  'Alia_Madrasa',
  'Noorani_Hafizia',
  'madrasa_nurani',
  'madrasa_qawmi',
  'madrasa_hifz',
  'islamic_academy',
];

export function getGuardianDetailsForThread(
  thread: ConversationThread,
  students: any[],
  guardians: any[]
): { name: string; mobile: string } {
  const studentObj = students.find(
    (s) => s.student_id === thread.student_id || s.id === thread.student_id || s.name_bn === thread.student_name
  );
  const guardianObj = guardians.find(
    (g) => (studentObj?.guardian_id && g.id === studentObj.guardian_id) || g.id === thread.guardian_id
  );
  const mobile =
    studentObj?.guardian_mobile || guardianObj?.mobile || guardianObj?.phone || studentObj?.mobile || '';
  const name =
    thread.guardian_name ||
    guardianObj?.father_name_bn ||
    studentObj?.father_name ||
    guardianObj?.local_guardian_name ||
    'অভিভাবক';
  return { name, mobile };
}

export function getTeacherDetailsForThread(
  thread: ConversationThread,
  teachers: any[]
): { name: string; designation: string; department: string } {
  const teacherObj = teachers.find(
    (t) => t.teacher_id === thread.teacher_id || t.id === thread.teacher_id || t.name_bn === thread.teacher_name
  );
  const name = thread.teacher_name || teacherObj?.name_bn || 'শ্রেণি শিক্ষক';
  const designation = teacherObj?.designation || 'শিক্ষক';
  const department = teacherObj?.department || '';
  return { name, designation, department };
}

export function getQuickPresets(isTeacherOrAdmin: boolean, isMadrasa: boolean): string[] {
  if (isTeacherOrAdmin) {
    return [
      isMadrasa
        ? 'মাশাআল্লাহ, কুরআন তিলাওয়াতের মাখরাজ ও তাজবীদে বেশ অগ্রগতি হচ্ছে।'
        : 'মাশাআল্লাহ, শ্রেণির পাঠদান ও হাতের লেখায় বেশ অগ্রগতি হচ্ছে।',
      'আসসালামু আলাইকুম। আজকের নির্ধারিত বাড়ির কাজ ও ডায়েরিতে অভিভাবকের স্বাক্ষর নিশ্চিত করার অনুরোধ করা হচ্ছে।',
      'সম্মানিত অভিভাবক, আজ আপনার সন্তান শ্রেণিতে অনুপস্থিত ছিল। অনুগ্রহ করে অনুপস্থিতির কারণ জানাবেন।',
      'সন্তানের পড়াশোনা ও আচরণের অগ্রগতি বিষয়ে আলোচনার জন্য সুবিধাজনক সময়ে প্রতিষ্ঠানে সাক্ষাতের অনুরোধ করা হচ্ছে।',
    ];
  }
  return [
    'আসসালামু আলাইকুম। আজকের পড়া ও ডায়েরির কাজ ঠিকমতো বুঝে নিয়েছে।',
    'সম্মানিত শিক্ষক, জরুরি পারিবারিক/অসুস্থতার কারণে আগামীকাল আমার সন্তান উপস্থিত থাকতে পারবে না। ছুটি মঞ্জুর করার অনুরোধ করছি।',
    'সম্মানিত শিক্ষক, আজকের বাড়ির কাজ ও পাঠদান বিষয়ে কিছু পরামর্শ জানতে চাচ্ছি।',
    'সম্মানিত শিক্ষক, সন্তানের পড়াশোনার অগ্রগতি বিষয়ে আপনার সাথে সাক্ষাতের সময় জানতে চাচ্ছি।',
  ];
}

export function getSubjectQuickTags(isTeacherOrAdmin: boolean): string[] {
  if (isTeacherOrAdmin) {
    return [
      'পড়া ও ডায়েরি রিপোর্ট',
      'হাজিরা ও অনুপস্থিতি সতর্কতা',
      'আচরণ ও শৃঙ্খলা',
      'পরীক্ষার ফলাফল ও অগ্রগতি',
      'জরুরি অভিভাবক সাক্ষাৎ',
    ];
  }
  return [
    'ছুটির আবেদন',
    'পড়া সংক্রান্ত জিজ্ঞাসা',
    'সাক্ষাতের অনুরোধ',
    'স্বাস্থ্যগত অবহিতকরণ',
    'পরীক্ষা ও ফলাফল জিজ্ঞাসা',
  ];
}
