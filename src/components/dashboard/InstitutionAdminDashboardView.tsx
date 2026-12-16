import React, { useMemo, useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import {
  Users,
  CalendarCheck2,
  CircleDollarSign,
  UserPlus,
  Sparkles,
  MessageSquare,
  QrCode,
  FileText,
  Megaphone,
  Briefcase,
} from 'lucide-react';
import {
  computeMonthlyFinanceSeries,
  computeClassBreakdown,
  computePendingDueTotal,
  getPendingAdmissions,
} from './institution-admin/institutionAdminHelpers';
import { AdminKpiAndSmartActionsSection } from './institution-admin/AdminKpiAndSmartActionsSection';
import { AdminAnalyticsSection } from './institution-admin/AdminAnalyticsSection';
import { AdminHealthEnginesAndLaunchpad } from './institution-admin/AdminHealthEnginesAndLaunchpad';
import { AdminAdmissionsAndAuditSection } from './institution-admin/AdminAdmissionsAndAuditSection';
import { getLocalIsoDate } from '../../utils/deletePermissions';

export const InstitutionAdminDashboardView: React.FC = () => {
  const { institution, setCurrentView, auditLogs = [] } = useERP();
  const { students = [], teachers = [], admissions = [], attendanceRecords = [], classes = [] } = useAcademic();
  const { invoices = [], transactions = [] } = useFinance();
  const [analyticsTab, setAnalyticsTab] = useState<'finance' | 'classes' | 'heatmap'>('finance');
  const [financeChartMode, setFinanceChartMode] = useState<'area' | 'bar'>('area');

  const totalStudents = students.length;
  const activeStudents = students.filter(
    (s) => !s.status || String(s.status).toLowerCase() === 'active'
  ).length;

  const isMadrasa = !institution?.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);
  const tenantAuditLogs = useMemo(
    () => auditLogs.filter((l) => (l.institution_id || 'inst-001') === (institution?.id || 'inst-001')),
    [auditLogs, institution?.id]
  );

  const today = getLocalIsoDate();
  const studentAttRecords = attendanceRecords.filter((r) => r.person_type === 'student');
  const todayAttendance = studentAttRecords.filter((r) => r.date === today);
  const presentToday = todayAttendance.filter((r) => {
    const st = String(r.status || '').toLowerCase();
    return st === 'present' || st === 'late';
  }).length;
  const baseStudentCount = activeStudents > 0 ? activeStudents : totalStudents;
  const attendanceDenominator =
    todayAttendance.length > 0 ? Math.max(baseStudentCount, todayAttendance.length) : baseStudentCount;
  const attendanceRate = attendanceDenominator > 0 && todayAttendance.length > 0
    ? Math.min(100, Math.round((presentToday / attendanceDenominator) * 100))
    : 0;

  const teacherAttRecords = attendanceRecords.filter((r) => r.person_type === 'teacher');
  const todayTeacherAtt = teacherAttRecords.filter((r) => r.date === today);
  const teachersPresent = todayTeacherAtt.filter((r) => {
    const st = String(r.status || '').toLowerCase();
    return st === 'present' || st === 'late';
  }).length;
  const teachersAbsent = todayTeacherAtt.filter(
    (r) => String(r.status || '').toLowerCase() === 'absent'
  ).length;

  const todayInvoices = invoices.filter(
    (i) =>
      i.status !== 'Cancelled' &&
      i.status !== 'Refunded' &&
      (i.status as string) !== 'Void' &&
      i.payment_date === today &&
      (i.paid_amount || 0) > 0
  );
  const totalCollectedToday = todayInvoices.reduce((sum, inv) => sum + (Number(inv.paid_amount) || 0), 0);

  const { pendingDueInvoices, totalDueAmount } = computePendingDueTotal(invoices);
  const pendingAdmissions = getPendingAdmissions(admissions);

  const monthlyFinanceSeries = useMemo(
    () => computeMonthlyFinanceSeries(invoices, transactions),
    [invoices, transactions]
  );

  const maxMonthlyVal = useMemo(
    () => Math.max(...monthlyFinanceSeries.map((d) => Math.max(d.income, d.expense, d.due)), 1),
    [monthlyFinanceSeries]
  );

  const classBreakdown = useMemo(
    () => computeClassBreakdown(classes, students, todayAttendance),
    [classes, students, todayAttendance]
  );

  const statCards = [
    {
      title: 'মোট শিক্ষার্থী',
      value: totalStudents,
      subtitle: `${activeStudents} জন নিয়মিত অধ্যয়নরত`,
      meta: `${classes.length} টি শ্রেণিতে বিন্যস্ত`,
      icon: Users,
      borderHover: 'hover:border-emerald-500',
      iconBg: 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400',
      view: 'students',
    },
    {
      title: 'আজকের ডিজিটাল হাজিরা',
      value: `${attendanceRate}%`,
      subtitle: `${presentToday} জন ক্লাসে উপস্থিত`,
      meta: 'বায়োমেট্রিক ও ম্যানুয়াল সিঙ্ক',
      icon: CalendarCheck2,
      borderHover: 'hover:border-teal-500',
      iconBg: 'bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400',
      view: 'attendance',
    },
    {
      title: 'আজকের ফি আদায়',
      value: `৳${totalCollectedToday.toLocaleString('en-IN')}`,
      subtitle: `${pendingDueInvoices.length} টি চলতি বকেয়া চালান`,
      meta: `মোট বকেয়া: ৳${totalDueAmount.toLocaleString('en-IN')}`,
      icon: CircleDollarSign,
      borderHover: 'hover:border-amber-500',
      iconBg: 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400',
      view: 'fees',
    },
    {
      title: 'ভর্তি আবেদন পাইপলাইন',
      value: pendingAdmissions.length,
      subtitle: 'অনুমোদনের অপেক্ষায় ওয়ার্কফ্লো',
      meta: `মোট দাখিল: ${admissions.length} টি`,
      icon: UserPlus,
      borderHover: 'hover:border-indigo-500',
      iconBg: 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400',
      view: 'admissions',
    },
  ];

  const flagshipEngines = [
    {
      id: 'ai_question_generator',
      title: 'AI প্রশ্নপত্র জেনারেটর ও প্রশ্নব্যাংক',
      tagline: isMadrasa ? 'বোর্ড ও তাহফিজ স্ট্যান্ডার্ড প্রশ্নপ্রণালী' : 'জাতীয় শিক্ষাক্রম ও বোর্ড স্ট্যান্ডার্ড প্রশ্নপ্রণালী',
      desc: isMadrasa
        ? 'ব্লুমস ট্যাক্সোনমি অনুযায়ী সৃজনশীল (CQ), বহুনির্বাচনী (MCQ) ও কিতাব বিভাগের আরবি প্রশ্ন তৈরি এবং তাৎক্ষণিক প্রিন্ট।'
        : 'ব্লুমস ট্যাক্সোনমি অনুযায়ী সৃজনশীল (CQ), বহুনির্বাচনী (MCQ) ও সংক্ষিপ্ত প্রশ্ন তৈরি এবং তাৎক্ষণিক প্রিন্ট।',
      icon: Sparkles,
      gradient: 'from-purple-900/90 to-indigo-900/90',
      badgeText: 'AI Pro Engine',
      view: 'ai_question_generator',
    },
    {
      id: 'teacher_proxy',
      title: 'বিকল্প ক্লাস অটো-অ্যাসাইনমেন্ট ইঞ্জিন',
      tagline: 'ওয়ার্কলোড ব্যালেন্সড প্রক্সি শিডিউলার',
      desc: 'অনুপস্থিত শিক্ষকদের পিরিয়ড স্বয়ংক্রিয়ভাবে শনাক্ত করে ফ্রি শিক্ষক খোঁজা ও এক ক্লিকে বিকল্প দায়িত্ব বণ্টন।',
      icon: Briefcase,
      gradient: 'from-indigo-900/90 to-blue-900/90',
      badgeText: 'Smart Scheduler',
      view: 'teacher_proxy',
    },
    {
      id: 'messaging',
      title: 'শিক্ষক ও অভিভাবক সরাসরি বার্তা হাব',
      tagline: 'সুরক্ষিত ও তাৎক্ষণিক দ্বিমুখী যোগাযোগ',
      desc: 'শিক্ষার্থীর পড়ালেখা, ডায়েরি ও স্বাস্থ্য সংক্রান্ত যেকোনো বিষয়ে সংশ্লিষ্ট শিক্ষক ও অভিভাবকের মধ্যে সরাসরি মেসেজিং।',
      icon: MessageSquare,
      gradient: 'from-emerald-950/90 to-teal-900/90',
      badgeText: 'Live Direct Chat',
      view: 'messaging',
    },
    {
      id: 'bangla_qr',
      title: 'বাংলা কিউআর ও স্মার্ট পেমেন্ট গেটওয়ে',
      tagline: 'বাংলাদেশ ব্যাংক অনুমোদিত EMVCo স্ট্যান্ডার্ড',
      desc: 'বিকাশ, নগদ, উপায় ও যেকোনো ব্যাংক অ্যাপ দিয়ে কিউআর স্ক্যানে ফি পরিশোধ ও স্বয়ংক্রিয় মানি রসিদ জেনারেশন।',
      icon: QrCode,
      gradient: 'from-slate-900/90 to-teal-950/90',
      badgeText: 'Interoperable QR',
      view: 'bangla_qr',
    },
  ];

  const quickActions = [
    { label: 'শিক্ষার্থী ভর্তি', sub: 'নতুন রেজিস্ট্রেশন', icon: UserPlus, view: 'students', color: 'bg-emerald-600 hover:bg-emerald-700' },
    { label: 'দৈনিক হাজিরা', sub: 'ডিজিটাল উপস্থিতি', icon: CalendarCheck2, view: 'attendance', color: 'bg-teal-600 hover:bg-teal-700' },
    { label: 'ফি আদায় ও রসিদ', sub: 'ইনভয়েস গ্রহণ', icon: CircleDollarSign, view: 'fees', color: 'bg-amber-600 hover:bg-amber-700' },
    { label: 'অভিভাবক বার্তা', sub: 'শিক্ষক-প্যারেন্ট চ্যাট', icon: MessageSquare, view: 'messaging', color: 'bg-emerald-700 hover:bg-emerald-800' },
    { label: 'AI প্রশ্ন তৈরি', sub: isMadrasa ? 'সৃজনশীল ও তাহফিজ' : 'সৃজনশীল ও বোর্ড', icon: Sparkles, view: 'ai_question_generator', color: 'bg-purple-600 hover:bg-purple-700' },
    { label: 'বিকল্প ক্লাস বণ্টন', sub: 'টিচার প্রক্সি ইঞ্জিন', icon: Briefcase, view: 'teacher_proxy', color: 'bg-indigo-600 hover:bg-indigo-700' },
    { label: 'সনদ ও ডকুমেন্টস', sub: 'ডিজিটাল আইডি ও প্রত্যয়ন', icon: FileText, view: 'documents', color: 'bg-slate-700 hover:bg-slate-800' },
    { label: 'নোটিশ ও এসএমএস', sub: 'বাল্ক ব্রডকাস্ট বার্তা', icon: Megaphone, view: 'notice_board', color: 'bg-rose-600 hover:bg-rose-700' },
  ];

  const actionableTasks = [
    {
      id: 'task-admission',
      title: pendingAdmissions.length > 0 ? `${pendingAdmissions.length} টি ভর্তি আবেদন যাচাইয়ের অপেক্ষায়` : 'সকল ভর্তি আবেদন যাচাইকৃত',
      desc: pendingAdmissions.length > 0 ? 'নতুন আবেদনগুলো পর্যালোচনা ও অনুমোদন করুন' : 'নতুন অনলাইন ভর্তির পাইপলাইন হালনাগাদ আছে',
      urgent: pendingAdmissions.length > 0,
      cta: 'আবেদন দেখুন',
      view: 'admissions',
    },
    {
      id: 'task-attendance',
      title: todayAttendance.length > 0 ? `আজকের হাজিরা সম্পন্ন (${attendanceRate}%)` : 'আজকের দৈনিক হাজিরা গ্রহণ বাকি',
      desc: todayAttendance.length > 0 ? `${presentToday} জন শিক্ষার্থী উপস্থিত রেকর্ড করা হয়েছে` : 'শ্রেণিভিত্তিক ডিজিটাল হাজিরা ও অনুপস্থিতি এসএমএস পাঠান',
      urgent: todayAttendance.length === 0,
      cta: 'হাজিরা নিন',
      view: 'attendance',
    },
    {
      id: 'task-dues',
      title: pendingDueInvoices.length > 0 ? `${pendingDueInvoices.length} টি রশিদে ৳${totalDueAmount.toLocaleString('en-IN')} বকেয়া` : 'কোনো বকেয়া রশিদ নেই',
      desc: pendingDueInvoices.length > 0 ? 'বকেয়া টিউশন ফি আদায় ও তাগাদা বার্তা প্রেরণ করুন' : 'সকল শিক্ষার্থীর টিউশন ফি পরিশোধিত',
      urgent: pendingDueInvoices.length > 0,
      cta: 'ফি আদায়',
      view: 'fees',
    },
    {
      id: 'task-proxy',
      title: teachersAbsent > 0
        ? `${teachersAbsent} জন শিক্ষক অনুপস্থিত (প্রক্সি প্রয়োজন)`
        : todayTeacherAtt.length > 0
        ? `সকল শিক্ষক উপস্থিত (${teachersPresent}/${teachers.length})`
        : `আজকের শিক্ষক হাজিরা (${teachersPresent}/${teachers.length})`,
      desc: teachersAbsent > 0 ? 'ফাঁকা পিরিয়ডে স্বয়ংক্রিয়ভাবে বিকল্প শিক্ষক বণ্টন করুন' : 'নির্ধারিত ক্লাস রুটিন অনুযায়ী পাঠদান চলছে',
      urgent: teachersAbsent > 0,
      cta: 'প্রক্সি রুটিন',
      view: 'teacher_proxy',
    },
  ];

  return (
    <div className="space-y-6">
      <AdminKpiAndSmartActionsSection
        statCards={statCards}
        actionableTasks={actionableTasks}
        onNavigate={setCurrentView}
      />

      <AdminAnalyticsSection
        analyticsTab={analyticsTab}
        onChangeAnalyticsTab={setAnalyticsTab}
        financeChartMode={financeChartMode}
        onChangeFinanceChartMode={setFinanceChartMode}
        monthlyFinanceSeries={monthlyFinanceSeries}
        maxMonthlyVal={maxMonthlyVal}
        classBreakdown={classBreakdown}
        classesCount={classes.length}
        onNavigate={setCurrentView}
      />

      <AdminHealthEnginesAndLaunchpad
        teachersPresent={teachersPresent}
        totalTeachers={teachers.length}
        flagshipEngines={flagshipEngines}
        quickActions={quickActions}
        onNavigate={setCurrentView}
      />

      <AdminAdmissionsAndAuditSection
        admissions={admissions}
        classes={classes}
        tenantAuditLogs={tenantAuditLogs}
        onNavigate={setCurrentView}
      />
    </div>
  );
};
