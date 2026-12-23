import {
  Award,
  BookOpen,
  DollarSign,
  FileText,
  MessageSquare,
  Settings,
  Users,
} from 'lucide-react';
import { UserRole } from '../../../types';

export interface RoleMeta {
  role: UserRole;
  labelBn: string;
  labelEn: string;
  icon: string;
  badgeBg: string;
  badgeText: string;
  badgeBorder: string;
  defaultPermissions: string[];
}

export const ROLE_METAS: Record<UserRole, RoleMeta> = {
  super_admin: {
    role: 'super_admin',
    labelBn: 'সুপার অ্যাডমিন',
    labelEn: 'Super Admin',
    icon: '👑',
    badgeBg: 'bg-purple-100 dark:bg-purple-950/50',
    badgeText: 'text-purple-800 dark:text-purple-300',
    badgeBorder: 'border-purple-200 dark:border-purple-800',
    defaultPermissions: ['all'],
  },
  institution_admin: {
    role: 'institution_admin',
    labelBn: 'প্রতিষ্ঠান অ্যাডমিন',
    labelEn: 'Institution Admin',
    icon: '🏛️',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/50',
    badgeText: 'text-indigo-800 dark:text-indigo-300',
    badgeBorder: 'border-indigo-200 dark:border-indigo-800',
    defaultPermissions: [
      'students_view',
      'students_manage',
      'admissions_manage',
      'attendance_mark',
      'attendance_reports',
      'marks_entry',
      'tabulation_view',
      'result_publish',
      'admit_card_issue',
      'fees_collect',
      'vouchers_manage',
      'financial_reports',
      'documents_issue',
      'qr_verify',
      'sms_send',
      'notice_publish',
      'audit_view',
      'settings_manage',
      'users_manage',
    ],
  },
  principal: {
    role: 'principal',
    labelBn: 'মুহতামিম / অধ্যক্ষ',
    labelEn: 'Principal / Muhtamim',
    icon: '👳‍♂️',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/50',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    badgeBorder: 'border-emerald-200 dark:border-emerald-800',
    defaultPermissions: [
      'students_view',
      'students_manage',
      'admissions_manage',
      'attendance_reports',
      'tabulation_view',
      'result_publish',
      'financial_reports',
      'documents_issue',
      'sms_send',
      'notice_publish',
      'audit_view',
    ],
  },
  vice_principal: {
    role: 'vice_principal',
    labelBn: 'সহ-মুহতামিম / উপাধ্যক্ষ',
    labelEn: 'Vice Principal',
    icon: '📜',
    badgeBg: 'bg-teal-100 dark:bg-teal-950/50',
    badgeText: 'text-teal-800 dark:text-teal-300',
    badgeBorder: 'border-teal-200 dark:border-teal-800',
    defaultPermissions: [
      'students_view',
      'students_manage',
      'admissions_manage',
      'attendance_mark',
      'attendance_reports',
      'tabulation_view',
      'documents_issue',
      'sms_send',
      'notice_publish',
    ],
  },
  teacher: {
    role: 'teacher',
    labelBn: 'শিক্ষক / উস্তাদ',
    labelEn: 'Teacher',
    icon: '📚',
    badgeBg: 'bg-blue-100 dark:bg-blue-950/50',
    badgeText: 'text-blue-800 dark:text-blue-300',
    badgeBorder: 'border-blue-200 dark:border-blue-800',
    defaultPermissions: ['students_view', 'attendance_mark', 'marks_entry', 'diary_manage', 'notice_publish'],
  },
  exam_controller: {
    role: 'exam_controller',
    labelBn: 'পরীক্ষা নিয়ন্ত্রক',
    labelEn: 'Exam Controller',
    icon: '📝',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/50',
    badgeText: 'text-amber-800 dark:text-amber-300',
    badgeBorder: 'border-amber-200 dark:border-amber-800',
    defaultPermissions: ['students_view', 'marks_entry', 'tabulation_view', 'result_publish', 'admit_card_issue'],
  },
  admission_officer: {
    role: 'admission_officer',
    labelBn: 'ভর্তি কর্মকর্তা',
    labelEn: 'Admission Officer',
    icon: '✍️',
    badgeBg: 'bg-orange-100 dark:bg-orange-950/50',
    badgeText: 'text-orange-800 dark:text-orange-300',
    badgeBorder: 'border-orange-200 dark:border-orange-800',
    defaultPermissions: [
      'students_view',
      'students_manage',
      'admissions_manage',
      'fees_collect',
      'documents_issue',
      'sms_send',
    ],
  },
  accountant: {
    role: 'accountant',
    labelBn: 'হিসাবরক্ষক',
    labelEn: 'Accountant',
    icon: '💰',
    badgeBg: 'bg-green-100 dark:bg-green-950/50',
    badgeText: 'text-green-800 dark:text-green-300',
    badgeBorder: 'border-green-200 dark:border-green-800',
    defaultPermissions: ['students_view', 'fees_collect', 'vouchers_manage', 'financial_reports'],
  },
  office_staff: {
    role: 'office_staff',
    labelBn: 'অফিস সহকারী',
    labelEn: 'Office Staff',
    icon: '🗂️',
    badgeBg: 'bg-slate-100 dark:bg-slate-800',
    badgeText: 'text-slate-800 dark:text-slate-300',
    badgeBorder: 'border-slate-300 dark:border-slate-700',
    defaultPermissions: ['students_view', 'attendance_mark', 'documents_issue', 'qr_verify', 'sms_send'],
  },
  student: {
    role: 'student',
    labelBn: 'শিক্ষার্থী',
    labelEn: 'Student',
    icon: '🎓',
    badgeBg: 'bg-sky-100 dark:bg-sky-950/50',
    badgeText: 'text-sky-800 dark:text-sky-300',
    badgeBorder: 'border-sky-200 dark:border-sky-800',
    defaultPermissions: ['student_portal_access'],
  },
  guardian: {
    role: 'guardian',
    labelBn: 'অভিভাবক',
    labelEn: 'Guardian',
    icon: '👨‍👩‍👦',
    badgeBg: 'bg-rose-100 dark:bg-rose-950/50',
    badgeText: 'text-rose-800 dark:text-rose-300',
    badgeBorder: 'border-rose-200 dark:border-rose-800',
    defaultPermissions: ['guardian_portal_access'],
  },
  madrasa_admin: {
    role: 'madrasa_admin',
    labelBn: 'মাদ্রাসা অ্যাডমিন',
    labelEn: 'Madrasa Admin',
    icon: '🕌',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/50',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    badgeBorder: 'border-emerald-200 dark:border-emerald-800',
    defaultPermissions: [
      'students_view',
      'students_manage',
      'attendance_mark',
      'attendance_reports',
      'marks_entry',
      'fees_collect',
    ],
  },
  nurani_admin: {
    role: 'nurani_admin',
    labelBn: 'নূরানী বিভাগ অ্যাডমিন',
    labelEn: 'Nurani Admin',
    icon: '📖',
    badgeBg: 'bg-teal-100 dark:bg-teal-950/50',
    badgeText: 'text-teal-800 dark:text-teal-300',
    badgeBorder: 'border-teal-200 dark:border-teal-800',
    defaultPermissions: ['students_view', 'students_manage', 'attendance_mark', 'marks_entry'],
  },
  hifz_admin: {
    role: 'hifz_admin',
    labelBn: 'হিফজ বিভাগ অ্যাডমিন',
    labelEn: 'Hifz Admin',
    icon: '🌙',
    badgeBg: 'bg-emerald-100 dark:bg-emerald-950/50',
    badgeText: 'text-emerald-800 dark:text-emerald-300',
    badgeBorder: 'border-emerald-200 dark:border-emerald-800',
    defaultPermissions: ['students_view', 'students_manage', 'attendance_mark', 'marks_entry'],
  },
  school_admin: {
    role: 'school_admin',
    labelBn: 'স্কুল অ্যাডমিন',
    labelEn: 'School Admin',
    icon: '🏫',
    badgeBg: 'bg-indigo-100 dark:bg-indigo-950/50',
    badgeText: 'text-indigo-800 dark:text-indigo-300',
    badgeBorder: 'border-indigo-200 dark:border-indigo-800',
    defaultPermissions: ['students_view', 'students_manage', 'attendance_mark', 'marks_entry', 'fees_collect'],
  },
  cadet_admin: {
    role: 'cadet_admin',
    labelBn: 'ক্যাডেট শাখা অ্যাডমিন',
    labelEn: 'Cadet Admin',
    icon: '🎖️',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/50',
    badgeText: 'text-amber-800 dark:text-amber-300',
    badgeBorder: 'border-amber-200 dark:border-amber-800',
    defaultPermissions: ['students_view', 'students_manage', 'attendance_mark', 'marks_entry'],
  },
  coaching_admin: {
    role: 'coaching_admin',
    labelBn: 'কোচিং শাখা অ্যাডমিন',
    labelEn: 'Coaching Admin',
    icon: '🎯',
    badgeBg: 'bg-cyan-100 dark:bg-cyan-950/50',
    badgeText: 'text-cyan-800 dark:text-cyan-300',
    badgeBorder: 'border-cyan-200 dark:border-cyan-800',
    defaultPermissions: ['students_view', 'attendance_mark', 'marks_entry', 'fees_collect'],
  },
  branch_admin: {
    role: 'branch_admin',
    labelBn: 'শাখা অ্যাডমিন',
    labelEn: 'Branch Admin',
    icon: '🏢',
    badgeBg: 'bg-blue-100 dark:bg-blue-950/50',
    badgeText: 'text-blue-800 dark:text-blue-300',
    badgeBorder: 'border-blue-200 dark:border-blue-800',
    defaultPermissions: ['students_view', 'students_manage', 'attendance_mark', 'fees_collect'],
  },
  librarian: {
    role: 'librarian',
    labelBn: 'গ্রন্থাগারিক',
    labelEn: 'Librarian',
    icon: '📚',
    badgeBg: 'bg-amber-100 dark:bg-amber-950/50',
    badgeText: 'text-amber-800 dark:text-amber-300',
    badgeBorder: 'border-amber-200 dark:border-amber-800',
    defaultPermissions: ['students_view'],
  },
  hostel_super: {
    role: 'hostel_super',
    labelBn: 'হোস্টেল সুপার',
    labelEn: 'Hostel Super',
    icon: '🏠',
    badgeBg: 'bg-purple-100 dark:bg-purple-950/50',
    badgeText: 'text-purple-800 dark:text-purple-300',
    badgeBorder: 'border-purple-200 dark:border-purple-800',
    defaultPermissions: ['students_view', 'attendance_mark'],
  },
};

export interface PermissionItem {
  key: string;
  labelBn: string;
  labelEn: string;
  desc: string;
}

export interface PermissionGroup {
  id: string;
  titleBn: string;
  icon: any;
  permissions: PermissionItem[];
}

export const PERMISSION_GROUPS: PermissionGroup[] = [
  {
    id: 'students',
    titleBn: 'শিক্ষার্থী ও ভর্তি ব্যবস্থাপনা',
    icon: Users,
    permissions: [
      { key: 'students_view', labelBn: 'শিক্ষার্থী প্রোফাইল দর্শন', labelEn: 'View Students', desc: 'সকল শিক্ষার্থীর তালিকা ও তথ্য দেখা' },
      { key: 'students_manage', labelBn: 'শিক্ষার্থী তথ্য সংযোজন ও সংশোধন', labelEn: 'Manage Students', desc: 'নতুন শিক্ষার্থী ভর্তি ও তথ্য এডিট' },
      { key: 'admissions_manage', labelBn: 'অনলাইন ভর্তি আবেদন অনুমোদন ও যাচাই', labelEn: 'Manage Admissions', desc: 'আবেদন অনুমোদন ও ওয়ার্কফ্লো পরিবর্তন' },
    ],
  },
  {
    id: 'academic',
    titleBn: 'একাডেমিক ও হাজিরা ব্যবস্থাপনা',
    icon: BookOpen,
    permissions: [
      { key: 'attendance_mark', labelBn: 'দৈনিক ক্লাস হাজিরা প্রদান ও বাল্ক এন্ট্রি', labelEn: 'Mark Attendance', desc: 'উপস্থিতি ও অনুপস্থিতি মার্ক করা' },
      { key: 'attendance_reports', labelBn: 'হাজিরা রিপোর্ট ও মাসিক বিবরণী দর্শন', labelEn: 'Attendance Reports', desc: 'মাসিক উপস্থিতি ও পারসেন্টেজ অ্যানালিটিক্স' },
      { key: 'diary_manage', labelBn: 'দৈনিক পাঠ ও বাড়ির কাজ (ডাইরী) এন্ট্রি', labelEn: 'Daily Diary', desc: 'হোমওয়ার্ক ও দৈনিক পড়া আপলোড' },
    ],
  },
  {
    id: 'exams',
    titleBn: 'পরীক্ষা ও ফলাফল মূল্যায়ন',
    icon: Award,
    permissions: [
      { key: 'marks_entry', labelBn: 'পরীক্ষার প্রাপ্ত নম্বর এন্ট্রি ও ড্রাফট', labelEn: 'Marks Entry', desc: 'বিষয়ভিত্তিক নম্বর ইনপুট দেওয়া' },
      { key: 'tabulation_view', labelBn: 'ট্যাবুলেশন শিট ও ফলাফল পর্যালোচনা', labelEn: 'View Tabulation', desc: 'শ্রেণিভিত্তিক মেধা তালিকা নিরীক্ষা' },
      { key: 'result_publish', labelBn: 'চূড়ান্ত ফলাফল অনুমোদন ও প্রকাশ', labelEn: 'Publish Results', desc: 'পাস-ফেল ও জিপিএ ফলাফল প্রকাশ' },
      { key: 'admit_card_issue', labelBn: 'পরীক্ষার প্রবেশপত্র (Admit Card) প্রস্তুত', labelEn: 'Issue Admit Cards', desc: 'ডিজিটাল প্রবেশপত্র ইস্যু' },
    ],
  },
  {
    id: 'finance',
    titleBn: 'ফি ও অর্থ ব্যবস্থাপনা',
    icon: DollarSign,
    permissions: [
      { key: 'fees_collect', labelBn: 'মাসিক ফি ও পাওনা আদায় এবং রসিদ প্রদান', labelEn: 'Collect Fees', desc: 'মানি রিসিট প্রস্তুত ও ক্যাশ গ্রহণ' },
      { key: 'vouchers_manage', labelBn: 'আয় ও ব্যয়ের ভাউচার তৈরি ও যাচাই', labelEn: 'Manage Vouchers', desc: 'ক্যাশ বুক ও খরচ অনুমোদন' },
      { key: 'financial_reports', labelBn: 'আর্থিক বিবরণী, উদ্বৃত্ত ও লেজার দর্শন', labelEn: 'Financial Reports', desc: 'মাসিক ও বার্ষিক হিসাব নিরীক্ষা' },
    ],
  },
  {
    id: 'documents',
    titleBn: 'সনদ ও প্রাতিষ্ঠানিক ডকুমেন্টস',
    icon: FileText,
    permissions: [
      { key: 'documents_issue', labelBn: 'প্রত্যয়নপত্র, সনদ ও প্রশংসাপত্র ইস্যু', labelEn: 'Issue Certificates', desc: 'ডিজিটাল সিল ও স্বাক্ষরযুক্ত ডকুমেন্ট' },
      { key: 'qr_verify', labelBn: 'কিউআর কোড স্ক্যান ও প্রমাণীকরণ', labelEn: 'QR Verification', desc: 'আইডি ও রসিদের সত্যতা যাচাই' },
    ],
  },
  {
    id: 'communication',
    titleBn: 'যোগাযোগ ও নোটিশ বোর্ড',
    icon: MessageSquare,
    permissions: [
      { key: 'sms_send', labelBn: 'বাল্ক এসএমএস ও জরুরি নোটিফিকেশন প্রেরণ', labelEn: 'Send SMS', desc: 'অভিভাবক ও শিক্ষকদের বার্তা পাঠানো' },
      { key: 'notice_publish', labelBn: 'পাবলিক ওয়েবসাইট ও অ্যাপে নোটিশ প্রকাশ', labelEn: 'Publish Notices', desc: 'ডিজিটাল নোটিশ বোর্ডে পোস্ট' },
    ],
  },
  {
    id: 'system',
    titleBn: 'সিস্টেম ও নিরাপত্তা কন্ট্রোল',
    icon: Settings,
    permissions: [
      { key: 'settings_manage', labelBn: 'প্রতিষ্ঠান সেটিংস, সেশন ও ব্র্যান্ডিং কনফিগারেশন', labelEn: 'Settings Access', desc: 'লোগো, থিম কালার ও প্রতিষ্ঠানের মূল সেটিংস' },
      { key: 'audit_view', labelBn: 'সিস্টেম অডিট ট্রেইল ও নিরাপত্তা লগ দর্শন', labelEn: 'View Audit Logs', desc: 'ইউজারদের অ্যাক্টিভিটি হিস্ট্রি মনিটর' },
      { key: 'users_manage', labelBn: 'ইউজারদের রোল ও পারমিশন অ্যাসাইনমেন্ট', labelEn: 'Manage User Roles', desc: 'অন্যান্য ব্যবহারকারীদের পারমিশন নিয়ন্ত্রণ' },
    ],
  },
];

export { generateRandom6DigitPin } from '../../../utils/securityCrypto';

export const generateRandomPassword = (length = 6): string => {
  if (length === 6) {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return String(100000 + (arr[0] % 900000));
    }
    return String(100000 + Math.floor(Math.random() * 900000));
  }
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#%';
  let result = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const randomBytes = new Uint32Array(length);
    crypto.getRandomValues(randomBytes);
    for (let i = 0; i < length; i++) {
      result += chars.charAt(randomBytes[i] % chars.length);
    }
    return result;
  }
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

export const buildUnifiedUserList = (params: {
  teachers: any[];
  staffList: any[];
  students: any[];
  classes: any[];
  customUsers: any[];
  isSuperAdmin: boolean;
  currentInstId: string;
  institutions?: Array<{ id: string; name_bn?: string; name_en?: string }>;
}) => {
  const { teachers, staffList, students, classes, customUsers, isSuperAdmin, currentInstId, institutions = [] } = params;
  const list: any[] = [];
  const seenUids = new Set<string>();
  const instNameMap = new Map<string, string>();
  institutions.forEach((inst) => {
    if (inst?.id) {
      instNameMap.set(inst.id, inst.name_bn || inst.name_en || inst.id);
    }
  });

  const pushUser = (u: any, fallbackPrefix: string, index: number) => {
    let uid = `${fallbackPrefix}-${u.id || index}-${u.displayId || index}`;
    if (seenUids.has(uid)) {
      uid = `${uid}-${index}`;
    }
    seenUids.add(uid);
    const resolvedInstId = u.institution_id || (currentInstId === 'all' ? 'inst-001' : currentInstId);
    list.push({
      ...u,
      uid,
      institution_id: resolvedInstId,
      institutionName: instNameMap.get(resolvedInstId) || '',
    });
  };

  teachers.forEach((t, idx) => {
    const primaryRole = t.role || 'teacher';
    const assignedRoles = t.roles && t.roles.length > 0 ? Array.from(new Set(t.roles)) : [primaryRole];
    pushUser(
      {
        id: t.id,
        displayId: t.teacher_id,
        name: t.name_bn || t.name_en,
        nameEn: t.name_en,
        email: t.email,
        mobile: t.mobile,
        designation: t.designation || 'শিক্ষক',
        role: primaryRole,
        roles: assignedRoles,
        permissions: t.permissions || [],
        status: t.status || 'active',
        login_disabled: Boolean(t.login_disabled),
        institution_id: t.institution_id || 'inst-001',
        type: 'teacher',
        photo: t.photo_url,
        ref: t,
      },
      'teacher',
      idx
    );
  });

  staffList.forEach((s, idx) => {
    const primaryRole = s.role || 'office_staff';
    const assignedRoles = s.roles && s.roles.length > 0 ? Array.from(new Set(s.roles)) : [primaryRole];
    pushUser(
      {
        id: s.id,
        displayId: s.employee_id,
        name: s.name_bn || s.name_en,
        nameEn: s.name_en,
        email: s.email,
        mobile: s.mobile,
        designation: s.designation || 'কর্মকর্তা',
        role: primaryRole,
        roles: assignedRoles,
        permissions: s.permissions || [],
        status: s.status || 'active',
        login_disabled: Boolean(s.login_disabled),
        institution_id: s.institution_id || 'inst-001',
        type: 'staff',
        photo: s.photo_url || '',
        ref: s,
      },
      'staff',
      idx
    );
  });

  students.forEach((s, idx) => {
    const primaryRole = s.role || 'student';
    const assignedRoles = s.roles && s.roles.length > 0 ? Array.from(new Set(s.roles)) : [primaryRole];
    pushUser(
      {
        id: s.id,
        displayId: s.student_id,
        name: s.name_bn || s.name_en,
        nameEn: s.name_en,
        email: s.email,
        mobile: s.mobile,
        designation: `শ্রেণি: ${classes.find((c) => c.id === s.class_id)?.name_bn || s.class_id || 'প্রযোজ্য শ্রেণি'} (রোল: ${s.roll_no})`,
        role: primaryRole,
        roles: assignedRoles,
        permissions: s.permissions || [],
        status: s.status || 'active',
        login_disabled: Boolean(s.login_disabled),
        institution_id: s.institution_id || 'inst-001',
        type: 'student',
        photo: s.photo_url,
        ref: s,
      },
      'student',
      idx
    );
  });

  (customUsers || [])
    .filter((u) => {
      if (!isSuperAdmin && (u.role === 'super_admin' || u.roles?.includes('super_admin'))) return false;
      if (isSuperAdmin && currentInstId === 'all') return true;
      return (!u.institution_id && currentInstId === 'inst-001') || u.institution_id === currentInstId;
    })
    .forEach((u, idx) => {
      const primaryRole = u.role || 'institution_admin';
      const assignedRoles = u.roles && u.roles.length > 0 ? Array.from(new Set(u.roles)) : [primaryRole];
      pushUser(
        {
          id: u.id,
          displayId: u.username || u.id,
          username: u.username,
          name: u.name,
          nameEn: u.email,
          email: u.email,
          mobile: u.mobile,
          designation:
            u.role === 'super_admin' ? 'সুপার অ্যাডমিন' : u.role === 'accountant' ? 'হিসাব কর্মকর্তা' : 'সিস্টেম ইউজার',
          role: primaryRole,
          roles: assignedRoles,
          permissions: u.permissions || [],
          status: u.status || 'active',
          login_disabled: false,
          institution_id: u.institution_id || 'inst-001',
          type: 'custom',
          photo: u.avatar || '',
          ref: u,
        },
        'custom',
        idx
      );
    });

  return list;
};
