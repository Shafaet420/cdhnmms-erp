import {
  LayoutDashboard,
  Users,
  GraduationCap,
  UserPlus,
  BookOpen,
  CalendarCheck2,
  Award,
  CircleDollarSign,
  Receipt,
  FileCheck2,
  Globe2,
  MessageSquare,
  FileBarChart,
  Settings,
  ShieldCheck,
  Sparkles,
  Megaphone,
  DollarSign,
  QrCode,
} from 'lucide-react';

export interface SidebarMenuItem {
  id: string;
  targetView?: 'teacher_portal' | 'student_portal' | 'super_admin';
  targetTab?: string;
  labelBn: string;
  labelEn: string;
  icon: any;
  roles: string[];
  badge: string | number | null;
  badgeColor?: string;
}

export interface SidebarMenuGroup {
  groupKey: string;
  groupBn: string;
  groupEn: string;
  roles: string[];
  items: SidebarMenuItem[];
}

export interface SidebarMainCounts {
  studentsCount: number;
  pendingAdmissions: number;
  studentPerformancesCount: number;
  teachersCount: number;
  dueCount: number;
  issuedDocsCount: number;
}

export function buildSidebarMainGroups({
  studentsCount,
  pendingAdmissions,
  studentPerformancesCount,
  teachersCount,
  dueCount,
  issuedDocsCount,
}: SidebarMainCounts): SidebarMenuGroup[] {
  return [
    // 1. Core & Overview (শীর্ষে মূল ও নিয়ন্ত্রণ)
    {
      groupKey: 'core',
      groupBn: 'প্রধান ও নিয়ন্ত্রণ',
      groupEn: 'Core & Overview',
      roles: ['all'],
      items: [
        {
          id: 'dashboard',
          labelBn: 'মূল ড্যাশবোর্ড',
          labelEn: 'Main Dashboard',
          icon: LayoutDashboard,
          roles: ['all'],
          badge: null,
        },
        {
          id: 'notice_board',
          labelBn: 'সর্বজনীন নোটিশ হাব',
          labelEn: 'Universal Notice Hub',
          icon: Megaphone,
          roles: [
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
            'accountant',
            'exam_controller',
            'teacher',
            'librarian',
            'hostel_super',
          ],
          badge: 'লাইভ',
          badgeColor: 'bg-emerald-600 text-white',
        },
      ],
    },

    // 2. Students & Admissions (শিক্ষার্থী ও ভর্তি)
    {
      groupKey: 'students',
      groupBn: 'শিক্ষার্থী ও ভর্তি',
      groupEn: 'Students & Admissions',
      roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'office_staff', 'teacher'],
      items: [
        {
          id: 'students',
          labelBn: 'শিক্ষার্থী ব্যবস্থাপনা ও প্রোফাইল',
          labelEn: 'Students Management',
          icon: GraduationCap,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'office_staff', 'teacher'],
          badge: studentsCount,
        },
        {
          id: 'admissions',
          labelBn: 'ভর্তি ব্যবস্থাপনা ও ওয়ার্কফ্লো',
          labelEn: 'Admissions & Workflow',
          icon: UserPlus,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'admission_officer', 'office_staff'],
          badge: pendingAdmissions > 0 ? pendingAdmissions : null,
          badgeColor: 'bg-amber-500 text-white',
        },
        {
          id: 'attendance',
          labelBn: 'দৈনিক ও মাসিক হাজিরা ইঞ্জিন',
          labelEn: 'Attendance Engine',
          icon: CalendarCheck2,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'teacher', 'office_staff'],
          badge: null,
        },
        {
          id: 'student_performance',
          labelBn: 'শিক্ষার্থী পারফরম্যান্স ও অর্জন',
          labelEn: 'Student Performances',
          icon: Sparkles,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'teacher', 'office_staff'],
          badge: studentPerformancesCount > 0 ? `${studentPerformancesCount}` : 'NEW',
          badgeColor: 'bg-emerald-600 text-white',
        },
      ],
    },

    // 3. Academics & AI Suite (একাডেমিক ও এআই ইঞ্জিন)
    {
      groupKey: 'academics',
      groupBn: 'একাডেমিক ও এআই ইঞ্জিন',
      groupEn: 'Academics & AI Suite',
      roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'exam_controller', 'teacher', 'office_staff'],
      items: [
        {
          id: 'ai_question_generator',
          labelBn: 'AI প্রশ্নপত্র ও প্রশ্নব্যাংক',
          labelEn: 'AI Question Generator',
          icon: Sparkles,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'exam_controller', 'teacher'],
          badge: 'AI PRO',
          badgeColor: 'bg-purple-600 text-white',
        },
        {
          id: 'teacher_proxy',
          labelBn: 'বিকল্প ক্লাস অটো-ইঞ্জিন',
          labelEn: 'Proxy Class Engine',
          icon: Users,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'teacher', 'office_staff'],
          badge: 'অটো',
          badgeColor: 'bg-indigo-600 text-white',
        },
        {
          id: 'academics',
          labelBn: 'একাডেমিক কাঠামো ও রুটিন',
          labelEn: 'Academic Structure',
          icon: BookOpen,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'teacher'],
          badge: null,
        },
        {
          id: 'teachers',
          labelBn: 'শিক্ষক ও স্টাফ প্রোফাইল',
          labelEn: 'Teachers & Staff',
          icon: Users,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'office_staff'],
          badge: teachersCount,
        },
        {
          id: 'exams',
          labelBn: 'পরীক্ষা ও ফলাফল মূল্যায়ন',
          labelEn: 'Exams & Results',
          icon: Award,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'exam_controller', 'teacher'],
          badge: null,
        },
      ],
    },

    // 4. Finance & Payments (অর্থ ও পেমেন্ট গেটওয়ে)
    {
      groupKey: 'finance',
      groupBn: 'অর্থ ও পেমেন্ট গেটওয়ে',
      groupEn: 'Finance & Payments',
      roles: ['super_admin', 'institution_admin', 'principal', 'accountant', 'office_staff'],
      items: [
        {
          id: 'fees',
          labelBn: 'ফি ও অর্থ ব্যবস্থাপনা',
          labelEn: 'Fee Collection',
          icon: CircleDollarSign,
          roles: ['super_admin', 'institution_admin', 'principal', 'accountant', 'office_staff'],
          badge: dueCount > 0 ? dueCount : null,
          badgeColor: 'bg-rose-500 text-white',
        },
        {
          id: 'bangla_qr',
          labelBn: 'বাংলা কিউআর পেমেন্ট',
          labelEn: 'Bangla QR Payment',
          icon: QrCode,
          roles: ['super_admin', 'institution_admin', 'principal', 'accountant', 'office_staff'],
          badge: 'BQR',
          badgeColor: 'bg-emerald-600 text-white',
        },
        {
          id: 'payroll',
          labelBn: 'শিক্ষক-স্টাফ বেতন ও পে-স্লিপ',
          labelEn: 'Payroll & Payslips',
          icon: DollarSign,
          roles: ['super_admin', 'institution_admin', 'principal', 'accountant', 'office_staff'],
          badge: 'NEW',
          badgeColor: 'bg-emerald-600 text-white',
        },
        {
          id: 'accounting',
          labelBn: 'হিসাবরক্ষণ ও ভাউচার',
          labelEn: 'Accounting & Vouchers',
          icon: Receipt,
          roles: ['super_admin', 'institution_admin', 'principal', 'accountant'],
          badge: null,
        },
      ],
    },

    // 5. Communication & Automation (যোগাযোগ ও অটোমেশন)
    {
      groupKey: 'communication',
      groupBn: 'যোগাযোগ ও অটোমেশন',
      groupEn: 'Communication & Automation',
      roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'office_staff', 'teacher'],
      items: [
        {
          id: 'messaging',
          labelBn: 'শিক্ষক-অভিভাবক মেসেজিং',
          labelEn: 'Teacher-Parent Chat',
          icon: MessageSquare,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'office_staff', 'teacher'],
          badge: 'CHAT',
          badgeColor: 'bg-emerald-600 text-white',
        },
        {
          id: 'whatsapp_bot',
          labelBn: 'হোয়াটসঅ্যাপ বট ও নোটিফিকেশন',
          labelEn: 'WhatsApp Bot & Alerts',
          icon: MessageSquare,
          roles: ['super_admin', 'institution_admin', 'principal', 'office_staff'],
          badge: 'BOT',
          badgeColor: 'bg-emerald-600 text-white',
        },
        {
          id: 'communication',
          labelBn: 'এসএমএস ও ব্রডকাস্ট গেটওয়ে',
          labelEn: 'SMS & Broadcasts',
          icon: MessageSquare,
          roles: ['super_admin', 'institution_admin', 'principal', 'office_staff'],
          badge: null,
        },
        {
          id: 'documents',
          labelBn: 'ডকুমেন্ট ও সনদ ইঞ্জিন',
          labelEn: 'Document Engine',
          icon: FileCheck2,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'office_staff', 'exam_controller'],
          badge: issuedDocsCount,
        },
        {
          id: 'cms_builder',
          labelBn: 'ওয়েবসাইট CMS ও আপলোডার',
          labelEn: 'Website CMS & Hub',
          icon: Globe2,
          roles: ['super_admin', 'institution_admin', 'principal', 'vice_principal', 'office_staff'],
          badge: 'CMS',
          badgeColor: 'bg-emerald-600 text-white',
        },
      ],
    },

    // 6. Admin & Governance (প্রশাসন ও গভর্ন্যান্স)
    {
      groupKey: 'admin',
      groupBn: 'প্রশাসন ও গভর্ন্যান্স',
      groupEn: 'Admin & Governance',
      roles: ['super_admin', 'institution_admin', 'principal', 'accountant', 'exam_controller'],
      items: [
        {
          id: 'reports_audit',
          labelBn: 'প্রতিষ্ঠান অডিট হিস্ট্রি ও রিপোর্ট',
          labelEn: 'Audit Logs & Reports',
          icon: FileBarChart,
          roles: ['super_admin', 'institution_admin', 'principal', 'accountant', 'exam_controller'],
          badge: null,
        },
        {
          id: 'user_permissions',
          labelBn: 'ইউজার ও রোল পারমিশন',
          labelEn: 'User Permissions',
          icon: ShieldCheck,
          roles: ['super_admin', 'institution_admin', 'principal'],
          badge: 'RBAC',
          badgeColor: 'bg-indigo-600 text-white',
        },
        {
          id: 'future_modules',
          labelBn: 'ভবিষ্যৎ মডিউল (লাইব্রেরি/হোস্টেল)',
          labelEn: 'Future Modules Hub',
          icon: Sparkles,
          roles: ['super_admin', 'institution_admin', 'principal', 'office_staff'],
          badge: 'NEW',
          badgeColor: 'bg-emerald-600 text-white',
        },
        {
          id: 'settings',
          labelBn: 'প্রতিষ্ঠান সেটিংস ও ব্র্যান্ডিং',
          labelEn: 'Settings & Branding',
          icon: Settings,
          roles: ['super_admin', 'institution_admin', 'principal'],
          badge: null,
        },
      ],
    },
  ];
}
