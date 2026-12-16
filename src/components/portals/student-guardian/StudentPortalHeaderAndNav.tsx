import React from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CalendarCheck2,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  CreditCard,
  FileCheck2,
  FileText,
  GraduationCap,
  MessageSquare,
  Trophy,
  User,
} from 'lucide-react';
import { PWAInstallButton } from '../../common/PWAInstallButton';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import {
  getAuthorizedStudentsForViewer,
  isStaffOrAdminViewer,
} from './studentGuardianHelpers';
import { sortNoticesPinnedNewest } from './StudentNoticesTab';

interface StudentPortalHeaderAndNavProps {
  student: any;
  students: any[];
  authorizedStudents?: any[];
  isAdminViewer?: boolean;
  currentUserRole?: string | null;
  institution: any;
  className: string;
  guardianMobile: string;
  currentUserDetails: any;
  setSelectedStudentId: (id: string) => void;
  studentAttendance: any[];
  attPercentage: number;
  isFeeCleared: boolean;
  totalDueAmount: number;
  dueInvoicesCount: number;
  activeTab: string;
  setActiveTab: (tab: any) => void;
  setCurrentView: (view: any) => void;
  latestPunchNotification: any;
  notices: any[];
}

export const StudentPortalHeaderAndNav: React.FC<StudentPortalHeaderAndNavProps> = ({
  student,
  students,
  authorizedStudents,
  isAdminViewer: isAdminViewerProp,
  currentUserRole,
  institution,
  className,
  currentUserDetails,
  setSelectedStudentId,
  studentAttendance,
  attPercentage,
  isFeeCleared,
  totalDueAmount,
  dueInvoicesCount,
  activeTab,
  setActiveTab,
  setCurrentView,
  latestPunchNotification,
  notices,
}) => {
  const isAdminViewer =
    typeof isAdminViewerProp === 'boolean'
      ? isAdminViewerProp
      : isStaffOrAdminViewer(currentUserDetails, currentUserRole);

  const activeStudentInstId = student?.institution_id || institution?.id || 'inst-001';
  const siblingStudents = Array.isArray(authorizedStudents)
    ? authorizedStudents
    : getAuthorizedStudentsForViewer(students, currentUserDetails, currentUserRole, activeStudentInstId);

  const isPureStudentRole =
    !isAdminViewer &&
    String(currentUserRole || currentUserDetails?.role || currentUserDetails?.type || '').toLowerCase() === 'student';

  const canSwitchStudents = !isPureStudentRole && siblingStudents.length > 1;

  const fallbackAvatar =
    student?.gender === 'Female'
      ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'
      : 'https://images.unsplash.com/photo-1543332164-6e82f355badc?w=200&auto=format&fit=crop&q=80';
  const safePhotoUrl = isSafeClientUrl(student?.photo_url, false) ? student.photo_url : fallbackAvatar;

  const activeAlert = sortNoticesPinnedNewest(
    (notices || []).filter((n) => (n.institution_id ? n.institution_id === activeStudentInstId : true))
  ).find((n) => n.priority === 'emergency' || n.priority === 'important');

  return (
    <>
      {/* Student Banner */}
      <div className="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <img
            src={safePhotoUrl}
            alt={student?.name_bn || 'Student'}
            className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-400 shadow-md bg-white shrink-0"
            onError={(e) => {
              (e.target as HTMLImageElement).src = fallbackAvatar;
            }}
          />
          <div>
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-emerald-100 text-[10px] font-bold">
              শিক্ষার্থী ও অভিভাবক সেলফ-সার্ভিস পোর্টাল
            </span>
            <h2 className="text-2xl font-bold mt-1">{student?.name_bn || 'শিক্ষার্থীর নাম'}</h2>
            <p className="text-sm text-emerald-100 opacity-90">
              আইডি:{' '}
              <span className="font-mono font-bold">
                {student?.student_id || `${institution?.code || 'INST'}-STD-${institution?.current_session || new Date().getFullYear()}-001`}
              </span>{' '}
              • রোল: {student?.roll_no || '০১'} • শ্রেণি: {className}
            </p>
          </div>
        </div>

        {/* Role-aware Student Switcher + Quick Status Badges */}
        <div className="flex flex-col items-stretch sm:items-end gap-2.5">
          {canSwitchStudents && (
            <div className="flex items-center gap-2 bg-white/10 px-3 py-2 rounded-2xl border border-white/20">
              <span className="text-xs text-emerald-100 font-medium shrink-0">
                {isAdminViewer ? 'শিক্ষার্থী প্রিভিউ:' : 'সন্তান নির্বাচন:'}
              </span>
              <select
                value={student?.id || ''}
                onChange={(e) => setSelectedStudentId(e.target.value)}
                className="bg-emerald-950 text-white text-xs font-bold px-3 py-1.5 rounded-xl border-0 outline-none cursor-pointer"
              >
                {siblingStudents.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name_bn || s.name_en || s.student_id} ({s.roll_no || 'রোল নাই'})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5 bg-white/10 p-3 rounded-2xl border border-white/20 text-xs">
            <div className="px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-400/30">
              <span className="text-emerald-200 block text-[10px]">উপস্থিতির হার</span>
              <span className="font-black text-white">{studentAttendance.length > 0 ? `${attPercentage}%` : 'নিয়মিত'}</span>
            </div>
            <div className="px-3 py-1.5 rounded-xl bg-emerald-950/70 border border-emerald-400/30">
              <span className="text-emerald-200 block text-[10px]">ফি স্ট্যাটাস</span>
              <span className={`font-black ${isFeeCleared ? 'text-emerald-300' : 'text-amber-300'}`}>
                {isFeeCleared ? 'পরিশোধিত' : `বকেয়া ৳${totalDueAmount}`}
              </span>
            </div>
            <PWAInstallButton variant="portal" />
            <button
              type="button"
              onClick={() => setActiveTab('id_card')}
              className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>আইডি কার্ড</span>
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Quick Navigation Bar */}
      <div className="bg-white dark:bg-slate-800 p-2 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {isAdminViewer && (
            <button
              type="button"
              onClick={() => setCurrentView('dashboard')}
              className="px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer bg-slate-100 hover:bg-emerald-50 dark:bg-slate-900 dark:hover:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/70"
            >
              <GraduationCap size={15} />
              <span>মূল ড্যাশবোর্ড</span>
            </button>
          )}
          {[
            { id: 'diary', label: 'ডায়েরি ও হোমওয়ার্ক', icon: BookOpen },
            { id: 'routine', label: 'ক্লাস রুটিন', icon: Clock },
            { id: 'attendance', label: 'উপস্থিতি লগ', icon: CalendarCheck2 },
            { id: 'results', label: 'ফলাফল ও মার্কশিট', icon: Award },
            {
              id: 'fees',
              label: 'বেতন ও অনলাইন পেমেন্ট',
              icon: CircleDollarSign,
              badge: dueInvoicesCount > 0 ? `${dueInvoicesCount}` : undefined,
            },
            { id: 'id_card', label: 'ডিজিটাল আইডি কার্ড', icon: CreditCard },
            { id: 'admit_card', label: 'প্রবেশপত্র', icon: FileCheck2 },
            { id: 'documents', label: 'সনদ ও ডকুমেন্টস', icon: FileText },
            { id: 'performance', label: 'প্রতিভা গ্যালারি', icon: Trophy },
            { id: 'notices', label: 'নোটিশ বোর্ড', icon: Bell },
            { id: 'messages', label: 'শিক্ষকের সাথে বার্তা', icon: MessageSquare },
            { id: 'profile', label: 'প্রোফাইল', icon: User },
          ].map((tabItem) => {
            const IconComp = tabItem.icon;
            const isTabActive = activeTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => setActiveTab(tabItem.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  isTabActive
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/60'
                }`}
              >
                <IconComp className="w-3.5 h-3.5" />
                <span>{tabItem.label}</span>
                {tabItem.badge && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                      isTabActive
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                    }`}
                  >
                    {tabItem.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-time Attendance & Punch Notification Banner */}
      {latestPunchNotification && (
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-emerald-100 dark:from-emerald-950/40 dark:via-teal-950/30 dark:to-emerald-900/40 border-2 border-emerald-500/40 rounded-3xl p-4 sm:p-5 shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in slide-in-from-top-2">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
              <Bell className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-600 text-white">
                  🟢 {latestPunchNotification.title}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                  {latestPunchNotification.created_at
                    ? new Date(latestPunchNotification.created_at).toLocaleTimeString('bn-BD', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : latestPunchNotification.timestamp || 'সদ্য'}
                </span>
                {latestPunchNotification.meta?.method && (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                    {latestPunchNotification.meta.method === 'Card Punch'
                      ? '💳 RFID কার্ড পাঞ্চ'
                      : latestPunchNotification.meta.method === 'Fingerprint'
                      ? '👆 ফিঙ্গারপ্রিন্ট'
                      : latestPunchNotification.meta.method}
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-100 mt-1">
                {latestPunchNotification.message}
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                <span className="flex items-center gap-1 font-medium">
                  <CheckCircle2 size={13} className="text-emerald-600" />
                  হাজিরা ডিভাইসে পাঞ্চ হওয়ার সাথে সাথে এই পোর্টালে নোটিফিকেশন যুক্ত হয়েছে
                </span>
                {latestPunchNotification.meta?.device_name && (
                  <span className="font-mono text-slate-500">ডিভাইস: {latestPunchNotification.meta.device_name}</span>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('attendance')}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 transition-colors shadow-xs"
          >
            উপস্থিতি বিস্তারিত দেখুন
          </button>
        </div>
      )}

      {/* Universal Notice Top Alert */}
      {activeAlert && (
        <div className="bg-gradient-to-r from-amber-500 via-rose-500 to-amber-600 rounded-2xl p-4 text-white shadow-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-white/30 uppercase tracking-wide">
                {activeAlert.priority === 'emergency' ? '🚨 জরুরি নোটিশ' : '⚠️ গুরুত্বপূর্ণ প্রাতিষ্ঠানিক বিজ্ঞপ্তি'}
              </span>
              <h4 className="font-bold text-sm text-white mt-0.5">{activeAlert.title_bn || activeAlert.title}</h4>
              <p className="text-xs text-white/90 line-clamp-1">{activeAlert.content_bn || activeAlert.content}</p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('notices')}
            className="px-3.5 py-1.5 bg-white text-slate-900 rounded-xl text-xs font-bold hover:bg-white/90 shrink-0 shadow-xs"
          >
            পুরো নোটিশ পড়ুন
          </button>
        </div>
      )}
    </>
  );
};
