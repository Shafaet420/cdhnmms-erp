import { DailyDiaryItem, Student } from '../../../types';

export const MADRASA_DIARY_CATEGORIES = [
  'Qaumi_Madrasa',
  'Alia_Madrasa',
  'Noorani_Hafizia',
  'madrasa_nurani',
  'madrasa_qawmi',
  'madrasa_hifz',
  'islamic_academy',
];

export function getBengaliWeekday(dateStr: string): string {
  const days = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const parsed = new Date(`${dateStr}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? 'মঙ্গলবার' : days[parsed.getDay()];
}

export function getNextDateIso(dateStr: string, fallbackIso: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return fallbackIso;
  parsed.setDate(parsed.getDate() + 1);
  return parsed.toISOString().split('T')[0];
}

export function formatBengaliDateLabel(dateStr: string): string {
  const months = [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ];
  const toBnDigits = (val: string | number) =>
    String(val).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const monthIdx = parseInt(parts[1], 10) - 1;
  const dayNum = parseInt(parts[2], 10);
  return `${toBnDigits(dayNum)} ${months[monthIdx] || parts[1]}`;
}

export function checkDiaryCompletedForStudent(
  d: DailyDiaryItem,
  activeStudentKey?: string,
  student?: Student
): boolean {
  if (activeStudentKey && d.completed_by_students && d.completed_by_students[activeStudentKey]) {
    return Boolean(d.completed_by_students[activeStudentKey].is_completed);
  }
  if (student?.id && d.completed_by_students && d.completed_by_students[student.id]) {
    return Boolean(d.completed_by_students[student.id].is_completed);
  }
  return Boolean(d.is_completed);
}

export function resolveDiarySignatureForStudent(
  d: DailyDiaryItem,
  activeStudentKey?: string,
  student?: Student
) {
  if (activeStudentKey && d.signed_by_guardians && d.signed_by_guardians[activeStudentKey]) {
    return d.signed_by_guardians[activeStudentKey];
  }
  if (student?.id && d.signed_by_guardians && d.signed_by_guardians[student.id]) {
    return d.signed_by_guardians[student.id];
  }
  return {
    guardian_signed: Boolean(d.guardian_signed),
    guardian_remarks: d.guardian_remarks,
  };
}
