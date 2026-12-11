import React, { useState, useMemo, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { getAuthorizedStudentsForViewer } from '../portals/student-guardian/studentGuardianHelpers';
import { isUserAuthorizedForView } from '../../utils/examRoleGuards';
import {
  Search,
  X,
  GraduationCap,
  Users,
  FileText,
  UserPlus,
  Receipt,
  ArrowRight,
  LayoutDashboard,
  CalendarCheck2,
  Award,
  Megaphone,
  Globe,
  Moon,
  Sun,
  Sparkles,
  Settings,
  Command,
  CornerDownLeft,
} from 'lucide-react';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const {
    issuedDocuments,
    setCurrentView,
    setSelectedStudentId,
    themeMode,
    toggleThemeMode,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
    institution,
  } = useERP();
  const { students, teachers, admissions } = useAcademic();
  const { invoices } = useFinance();

  const [query, setQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'commands' | 'students' | 'teachers' | 'admissions' | 'invoices' | 'documents'>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const currentInstId = institution?.id || 'inst-001';
  const isAuthenticatedUser = Boolean(currentUserDetails && String(currentUserRole) !== 'guest');
  const isStudentOrGuardian = currentUserRole === 'student' || currentUserRole === 'guardian';
  const isTeacher = currentUserRole === 'teacher';

  const canAccessView = (viewName: string) =>
    isAuthenticatedUser &&
    isUserAuthorizedForView(viewName, currentUserRole, currentUserRoles, currentUserDetails);

  const tenantStudents = useMemo(
    () => (students || []).filter((s) => (s?.institution_id || currentInstId) === currentInstId),
    [students, currentInstId]
  );
  const tenantTeachers = useMemo(
    () => (teachers || []).filter((t) => (t?.institution_id || currentInstId) === currentInstId),
    [teachers, currentInstId]
  );
  const tenantAdmissions = useMemo(
    () => (admissions || []).filter((a) => (a?.institution_id || currentInstId) === currentInstId),
    [admissions, currentInstId]
  );
  const tenantInvoices = useMemo(
    () => (invoices || []).filter((inv) => (inv?.institution_id || currentInstId) === currentInstId),
    [invoices, currentInstId]
  );
  const tenantDocuments = useMemo(
    () => (issuedDocuments || []).filter((doc) => (doc?.institution_id || currentInstId) === currentInstId),
    [issuedDocuments, currentInstId]
  );

  const authorizedViewerStudents = useMemo(() => {
    if (!isAuthenticatedUser || !isStudentOrGuardian) return [];
    return getAuthorizedStudentsForViewer(
      tenantStudents,
      currentUserDetails,
      currentUserRole,
      currentInstId
    );
  }, [isAuthenticatedUser, isStudentOrGuardian, tenantStudents, currentUserDetails, currentUserRole, currentInstId]);

  const canViewStudentsEntity =
    isAuthenticatedUser &&
    (isStudentOrGuardian ? authorizedViewerStudents.length > 0 : canAccessView('students'));
  const canViewTeachersEntity = isAuthenticatedUser && !isStudentOrGuardian && canAccessView('teachers');
  const canViewAdmissionsEntity = isAuthenticatedUser && !isStudentOrGuardian && canAccessView('admissions');
  const canViewInvoicesEntity =
    isAuthenticatedUser &&
    (isStudentOrGuardian ? authorizedViewerStudents.length > 0 : canAccessView('fees'));
  const canViewDocumentsEntity =
    isAuthenticatedUser &&
    (isStudentOrGuardian ? authorizedViewerStudents.length > 0 : canAccessView('documents'));

  const quickCommands = useMemo(() => {
    const allCommands = [
      {
        type: 'command' as const,
        id: 'cmd-dashboard',
        title: 'মূল ড্যাশবোর্ডে যান (Main Dashboard)',
        subtitle: `${institution?.name_bn || 'প্রতিষ্ঠান'} · সার্বিক ওভারভিউ ও অ্যানালিটিক্স`,
        icon: LayoutDashboard,
        keywords: 'dashboard home ড্যাশবোর্ড হোম',
        action: () => setCurrentView(isStudentOrGuardian ? 'student_portal' : isTeacher ? 'teacher_portal' : 'dashboard'),
        allowed: isAuthenticatedUser && canAccessView('dashboard'),
      },
      {
        type: 'command' as const,
        id: 'cmd-students',
        title: 'শিক্ষার্থী ব্যবস্থাপনা ও প্রোফাইল (Students)',
        subtitle: `মোট ${tenantStudents.length} জন নিবন্ধিত শিক্ষার্থী · ভর্তি ও প্রোফাইল`,
        icon: GraduationCap,
        keywords: 'student admission profile শিক্ষার্থী ছাত্র ভর্তি প্রোফাইল',
        action: () => setCurrentView('students'),
        allowed: !isStudentOrGuardian && canAccessView('students'),
      },
      {
        type: 'command' as const,
        id: 'cmd-attendance',
        title: 'দৈনিক ডিজিটাল হাজিরা ইঞ্জিন (Attendance)',
        subtitle: 'শিক্ষার্থী ও শিক্ষকদের উপস্থিতি গ্রহণ ও রিপোর্ট',
        icon: CalendarCheck2,
        keywords: 'attendance present absent হাজিরা উপস্থিতি অনুপস্থিত',
        action: () => setCurrentView('attendance'),
        allowed: !isStudentOrGuardian && canAccessView('attendance'),
      },
      {
        type: 'command' as const,
        id: 'cmd-fees',
        title: 'ফি আদায় ও মানি রসিদ (Fee Collection)',
        subtitle: 'টিউশন ফি গ্রহণ, বকেয়া তালিকা ও রশিদ প্রিন্ট',
        icon: Receipt,
        keywords: 'fee invoice payment receipt ফি বেতন রশিদ বকেয়া টাকা',
        action: () => setCurrentView('fees'),
        allowed: !isStudentOrGuardian && canAccessView('fees'),
      },
      {
        type: 'command' as const,
        id: 'cmd-admissions',
        title: 'অনলাইন ভর্তি আবেদন যাচাই (Admissions)',
        subtitle: `${tenantAdmissions.length} টি আবেদন · যাচাই ও চূড়ান্ত অনুমোদন`,
        icon: UserPlus,
        keywords: 'admission apply নতুন ভর্তি আবেদন অনুমোদন',
        action: () => setCurrentView('admissions'),
        allowed: !isStudentOrGuardian && canAccessView('admissions'),
      },
      {
        type: 'command' as const,
        id: 'cmd-exams',
        title: 'পরীক্ষা ও ফলাফল মূল্যায়ন (Exams & Results)',
        subtitle: 'নম্বর এন্ট্রি, গ্রেডিং, মেরিট লিস্ট ও মার্কশিট',
        icon: Award,
        keywords: 'exam result marksheet gpa পরীক্ষা ফলাফল রেজাল্ট মার্কশিট',
        action: () => setCurrentView('exams'),
        allowed: !isStudentOrGuardian && canAccessView('exams'),
      },
      {
        type: 'command' as const,
        id: 'cmd-ai-question',
        title: 'AI প্রশ্নপত্র জেনারেটর ও প্রশ্নব্যাংক',
        subtitle: 'সৃজনশীল (CQ), বহুনির্বাচনী (MCQ) ও বোর্ড স্ট্যান্ডার্ড প্রশ্ন তৈরি',
        icon: Sparkles,
        keywords: 'ai question paper exam প্রশ্ন প্রশ্নপত্র জেনারেটর',
        action: () => setCurrentView('ai_question_generator'),
        allowed: !isStudentOrGuardian && canAccessView('ai_question_generator'),
      },
      {
        type: 'command' as const,
        id: 'cmd-documents',
        title: 'ডকুমেন্ট, আইডি কার্ড ও সনদ ইঞ্জিন (Documents)',
        subtitle: 'প্রত্যয়নপত্র, ছাড়পত্র, অ্যাডমিট কার্ড ও স্মার্ট আইডি কার্ড',
        icon: FileText,
        keywords: 'document certificate id card সনদ প্রত্যয়ন আইডি কার্ড প্রবেশপত্র',
        action: () => setCurrentView('documents'),
        allowed: !isStudentOrGuardian && canAccessView('documents'),
      },
      {
        type: 'command' as const,
        id: 'cmd-notices',
        title: 'সর্বজনীন নোটিশ বোর্ড (Notice Hub)',
        subtitle: 'প্রাতিষ্ঠানিক নোটিশ প্রকাশ ও ব্রডকাস্ট',
        icon: Megaphone,
        keywords: 'notice announcement নোটিশ ঘোষণা বিজ্ঞপ্তি',
        action: () => setCurrentView('notice_board'),
        allowed: !isStudentOrGuardian && canAccessView('notice_board'),
      },
      {
        type: 'command' as const,
        id: 'cmd-public-web',
        title: 'পাবলিক ওয়েবসাইট প্রিভিউ দেখুন (Public Website)',
        subtitle: `${institution?.name_bn || 'প্রতিষ্ঠান'}-এর ওয়েবসাইটে প্রবেশ করুন`,
        icon: Globe,
        keywords: 'website public cms ওয়েবসাইট পাবলিক সাইট',
        action: () => setCurrentView('public_website'),
        allowed: true,
      },
      {
        type: 'command' as const,
        id: 'cmd-settings',
        title: 'প্রতিষ্ঠান সেটিংস ও ব্র্যান্ডিং (Settings)',
        subtitle: 'নাম, লোগো, সেশন, একাডেমিক কাঠামো ও থিম কালার',
        icon: Settings,
        keywords: 'settings branding logo theme সেটিংস লোগো সেশন কালার',
        action: () => setCurrentView('settings'),
        allowed: canAccessView('settings'),
      },
      {
        type: 'command' as const,
        id: 'cmd-theme',
        title: themeMode === 'dark' ? 'লাইট মোড চালু করুন (Switch to Light Mode)' : 'ডার্ক মোড চালু করুন (Switch to Dark Mode)',
        subtitle: 'ইন্টারফেসের রঙের মোড তাৎক্ষণিক পরিবর্তন করুন',
        icon: themeMode === 'dark' ? Sun : Moon,
        keywords: 'dark light mode theme ডার্ক লাইট থিম কালার',
        action: () => toggleThemeMode(),
        allowed: true,
      },
    ];
    return allCommands.filter((c) => c.allowed);
  }, [institution?.name_bn, tenantStudents.length, tenantAdmissions.length, isAuthenticatedUser, isStudentOrGuardian, isTeacher, currentUserRole, currentUserRoles, currentUserDetails, themeMode, setCurrentView, toggleThemeMode]);

  const filteredResults = useMemo(() => {
    const q = (query || '').toLowerCase().trim();

    if (!q) {
      if (filterType === 'all' || filterType === 'commands') {
        return quickCommands.slice(0, 8);
      }
      return [];
    }

    const commandMatches = quickCommands.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        c.keywords.toLowerCase().includes(q)
    );

    const authorizedStudentIdSet = new Set(
      authorizedViewerStudents.flatMap((s) => [s.id, s.student_id].filter(Boolean))
    );
    const authorizedStudentNameSet = new Set(
      authorizedViewerStudents.map((s) => s.name_bn).filter(Boolean)
    );

    const scopedStudents = !canViewStudentsEntity
      ? []
      : isStudentOrGuardian
      ? authorizedViewerStudents
      : tenantStudents;

    const studentMatches = scopedStudents
      .filter(
        (s) =>
          (s.name_bn || '').toLowerCase().includes(q) ||
          (s.name_en || '').toLowerCase().includes(q) ||
          (s.student_id || '').toLowerCase().includes(q) ||
          (s.roll_no || '').includes(q) ||
          (s.mobile || '').includes(q) ||
          (s.admission_no || '').toLowerCase().includes(q)
      )
      .map((s) => ({
        type: 'student' as const,
        id: s.id,
        title: s.name_bn,
        subtitle: `${s.student_id} · রোল: ${s.roll_no} · মোবাইল: ${s.mobile}`,
        extra: s.present_address,
        raw: s,
      }));

    const teacherMatches = !canViewTeachersEntity
      ? []
      : tenantTeachers
          .filter(
            (t) =>
              (t.name_bn || '').toLowerCase().includes(q) ||
              (t.name_en || '').toLowerCase().includes(q) ||
              (t.teacher_id || '').toLowerCase().includes(q) ||
              (t.mobile || '').includes(q) ||
              (t.designation || '').toLowerCase().includes(q)
          )
          .map((t) => ({
            type: 'teacher' as const,
            id: t.id,
            title: t.name_bn,
            subtitle: `${t.teacher_id} · ${t.designation} · মোবাইল: ${t.mobile}`,
            extra: t.department,
            raw: t,
          }));

    const admissionMatches = !canViewAdmissionsEntity
      ? []
      : tenantAdmissions
          .filter(
            (a) =>
              (a.applicant_name_bn || '').toLowerCase().includes(q) ||
              (a.applicant_name_en || '').toLowerCase().includes(q) ||
              (a.application_no || '').toLowerCase().includes(q) ||
              (a.guardian_mobile || '').includes(q)
          )
          .map((a) => ({
            type: 'admission' as const,
            id: a.id,
            title: a.applicant_name_bn,
            subtitle: `আবেদন নং: ${a.application_no} · স্ট্যাটাস: ${a.workflow_status} · অভিভাবক: ${a.guardian_mobile}`,
            extra: a.father_name,
            raw: a,
          }));

    const scopedInvoices = !canViewInvoicesEntity
      ? []
      : isStudentOrGuardian
      ? tenantInvoices.filter((inv) => authorizedStudentIdSet.has(inv.student_id))
      : tenantInvoices;

    const invoiceMatches = scopedInvoices
      .filter(
        (inv) =>
          (inv.invoice_no || '').toLowerCase().includes(q) ||
          (inv.student_name || '').toLowerCase().includes(q) ||
          (inv.student_id || '').toLowerCase().includes(q) ||
          (inv.month || '').toLowerCase().includes(q)
      )
      .map((inv) => ({
        type: 'invoice' as const,
        id: inv.id,
        title: `রশিদ: ${inv.invoice_no} (${inv.student_name})`,
        subtitle: `${inv.month} · মোট: ৳${inv.total_amount} · আদায়: ৳${inv.paid_amount} · অবস্থা: ${inv.status}`,
        extra: `সংগ্রাহক: ${inv.collected_by}`,
        raw: inv,
      }));

    const scopedDocuments = !canViewDocumentsEntity
      ? []
      : isStudentOrGuardian
      ? tenantDocuments.filter(
          (doc) =>
            authorizedStudentIdSet.has(doc.recipient_id) ||
            authorizedStudentNameSet.has(doc.recipient_name)
        )
      : tenantDocuments;

    const documentMatches = scopedDocuments
      .filter(
        (doc) =>
          (doc.serial_no || '').toLowerCase().includes(q) ||
          (doc.recipient_name || '').toLowerCase().includes(q) ||
          (doc.document_type || '').toLowerCase().includes(q) ||
          (doc.qr_token || '').toLowerCase().includes(q)
      )
      .map((doc) => ({
        type: 'document' as const,
        id: doc.id,
        title: `${doc.document_type}: ${doc.recipient_name}`,
        subtitle: `সিরিয়াল: ${doc.serial_no} · ইস্যু তারিখ: ${doc.issue_date}`,
        extra: `QR: ${doc.qr_token}`,
        raw: doc,
      }));

    const combined: any[] = [];
    if (filterType === 'all' || filterType === 'commands') combined.push(...commandMatches);
    if (filterType === 'all' || filterType === 'students') combined.push(...studentMatches);
    if (filterType === 'all' || filterType === 'teachers') combined.push(...teacherMatches);
    if (filterType === 'all' || filterType === 'admissions') combined.push(...admissionMatches);
    if (filterType === 'all' || filterType === 'invoices') combined.push(...invoiceMatches);
    if (filterType === 'all' || filterType === 'documents') combined.push(...documentMatches);

    return combined;
  }, [
    query,
    filterType,
    quickCommands,
    tenantStudents,
    tenantTeachers,
    tenantAdmissions,
    tenantInvoices,
    tenantDocuments,
    authorizedViewerStudents,
    canViewStudentsEntity,
    canViewTeachersEntity,
    canViewAdmissionsEntity,
    canViewInvoicesEntity,
    canViewDocumentsEntity,
    isStudentOrGuardian,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, filterType, isOpen]);

  const handleSelectResult = (item: any) => {
    if (!item) return;
    if (item.type === 'command' && typeof item.action === 'function') {
      item.action();
    } else if (isStudentOrGuardian) {
      if (canAccessView('student_portal')) {
        setCurrentView('student_portal');
      }
    } else if (item.type === 'student' && canAccessView('students')) {
      setSelectedStudentId(item.id);
      setCurrentView('students');
    } else if (item.type === 'teacher') {
      if (isTeacher && canAccessView('teacher_portal')) {
        setCurrentView('teacher_portal');
      } else if (canAccessView('teachers')) {
        setCurrentView('teachers');
      }
    } else if (item.type === 'admission' && canAccessView('admissions')) {
      setCurrentView('admissions');
    } else if (item.type === 'invoice' && canAccessView('fees')) {
      setCurrentView('fees');
    } else if (item.type === 'document' && canAccessView('documents')) {
      setCurrentView('documents');
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredResults.length > 0 ? (prev + 1) % filteredResults.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredResults.length > 0 ? (prev - 1 + filteredResults.length) % filteredResults.length : 0));
      } else if (e.key === 'Enter' && filteredResults.length > 0) {
        e.preventDefault();
        handleSelectResult(filteredResults[selectedIndex] || filteredResults[0]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredResults, selectedIndex, onClose]);

  if (!isOpen) return null;

  const typeLabelMap: Record<string, string> = {
    command: 'কমান্ড',
    student: 'শিক্ষার্থী',
    teacher: 'শিক্ষক',
    admission: 'ভর্তি আবেদন',
    invoice: 'রশিদ',
    document: 'সনদ',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-20 px-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header Search Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 shrink-0">
            <Command className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="যেকোনো মডিউল কমান্ড, শিক্ষার্থীর নাম, রোল, আইডি, রশিদ বা মোবাইল নম্বর লিখুন..."
            className="w-full bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"
            autoFocus
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={onClose}
            className="px-2 py-1 text-[11px] font-mono rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto text-xs bg-slate-50/60 dark:bg-slate-900/50">
          {(
            [
              { id: 'all', label: 'সকল ফলাফল', allowed: true },
              { id: 'commands', label: 'দ্রুত কমান্ড', allowed: true },
              { id: 'students', label: 'শিক্ষার্থী', allowed: canViewStudentsEntity },
              { id: 'teachers', label: 'শিক্ষক ও স্টাফ', allowed: canViewTeachersEntity },
              { id: 'admissions', label: 'ভর্তি আবেদন', allowed: canViewAdmissionsEntity },
              { id: 'invoices', label: 'ফি রশিদ', allowed: canViewInvoicesEntity },
              { id: 'documents', label: 'সনদ ও ডকুমেন্টস', allowed: canViewDocumentsEntity },
            ] as const
          )
            .filter((f) => f.allowed)
            .map((f) => (
            <button
              key={f.id}
              onClick={() => setFilterType(f.id)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filterType === f.id
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1.5 custom-scrollbar">
          {!query.trim() && (
            <div className="px-2 py-1 text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center justify-between">
              <span>দ্রুত নেভিগেশন ও অ্যাকশন কমান্ড</span>
              <span className="font-mono text-[10px]">↑↓ নির্বাচন · Enter প্রবেশ</span>
            </div>
          )}

          {filteredResults.length === 0 ? (
            <div className="text-center py-10 text-slate-400">
              <Search className="w-8 h-8 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">কোনো তথ্য বা কমান্ড পাওয়া যায়নি</p>
              <p className="text-xs mt-1">অনুগ্রহ করে সঠিক নাম, আইডি অথবা মোবাইল নম্বর দিয়ে পুনরায় চেষ্টা করুন।</p>
            </div>
          ) : (
            filteredResults.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              const CmdIcon = item.icon || Search;
              return (
                <div
                  key={`${item.type}-${item.id}-${idx}`}
                  onClick={() => handleSelectResult(item)}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between group ${
                    isSelected
                      ? 'border-emerald-500/60 bg-emerald-50/60 dark:bg-emerald-950/40 dark:border-emerald-700/70 shadow-2xs'
                      : 'border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-800/40 hover:border-slate-200 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center space-x-3 rtl:space-x-reverse min-w-0">
                    <div
                      className={`p-2 rounded-xl shrink-0 transition-colors ${
                        item.type === 'command'
                          ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                          : 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {item.type === 'command' && <CmdIcon className="w-4 h-4" />}
                      {item.type === 'student' && <GraduationCap className="w-4 h-4" />}
                      {item.type === 'teacher' && <Users className="w-4 h-4" />}
                      {item.type === 'admission' && <UserPlus className="w-4 h-4" />}
                      {item.type === 'invoice' && <Receipt className="w-4 h-4" />}
                      {item.type === 'document' && <FileText className="w-4 h-4" />}
                    </div>
                    <div className="truncate">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-semibold">
                      {typeLabelMap[item.type] || item.type}
                    </span>
                    {isSelected ? (
                      <CornerDownLeft className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 transition-transform group-hover:translate-x-0.5" />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Shortcut Help */}
        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-900/80 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
          <span>যেকোনো সময় খুলতে প্রেস করুন <kbd className="px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded font-mono text-[10px]">Ctrl + K</kbd></span>
          <span className="tabular-nums">{filteredResults.length} টি ফলাফল</span>
        </div>
      </div>
    </div>
  );
};

