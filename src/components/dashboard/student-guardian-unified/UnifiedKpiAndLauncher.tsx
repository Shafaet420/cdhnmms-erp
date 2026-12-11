import React from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck2,
  ChevronRight,
  CircleDollarSign,
  Clock,
  Megaphone,
  Receipt,
  Sparkles,
  User,
} from 'lucide-react';
import { UnifiedExamStats } from './unifiedDashboardHelpers';

interface UnifiedKpiAndLauncherProps {
  attendancePercent: number;
  presentAttDays: number;
  totalAttDays: number;
  totalDueAmount: number;
  paidInvoicesCount: number;
  unpaidInvoices: any[];
  examStats: UnifiedExamStats;
  completedDiaryCount: number;
  signedDiaryCount: number;
  totalDiaryCount: number;
  activeWorkspaceFilter: 'all' | 'academic' | 'finance' | 'results' | 'notices';
  setActiveWorkspaceFilter: (filter: 'all' | 'academic' | 'finance' | 'results' | 'notices') => void;
  onOpenGatewayModal: (invoice: any) => void;
  navigateToStudentTab: (tab: any) => void;
}

export const UnifiedKpiAndLauncher: React.FC<UnifiedKpiAndLauncherProps> = ({
  attendancePercent,
  presentAttDays,
  totalAttDays,
  totalDueAmount,
  paidInvoicesCount,
  unpaidInvoices,
  examStats,
  completedDiaryCount,
  signedDiaryCount,
  totalDiaryCount,
  activeWorkspaceFilter,
  setActiveWorkspaceFilter,
  onOpenGatewayModal,
  navigateToStudentTab,
}) => {
  return (
    <>
      {/* 3. 4-COLUMN EXECUTIVE KPI METRICS GRID (TABULAR NUMERALS + DIRECT ACTIONS) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Attendance */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                উপস্থিতির হার ও হাজিরা
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {attendancePercent}%
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CalendarCheck2 className="w-5 h-5" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full"
                style={{ width: `${Math.min(100, Math.max(0, attendancePercent))}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-mono tabular-nums">
                উপস্থিত: {presentAttDays} / {totalAttDays} দিন
              </span>
              <button
                type="button"
                onClick={() => navigateToStudentTab('attendance')}
                className="font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>হাজিরা খাতা</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* KPI 2: Fees & Dues */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                টিউশন ফি ও আর্থিক হিসাব
              </span>
              <div
                className={`text-2xl sm:text-3xl font-black font-mono tabular-nums mt-1 ${
                  totalDueAmount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {totalDueAmount > 0 ? `৳${totalDueAmount.toLocaleString('bn-BD')}` : '৳০ (পরিশোধিত)'}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <CircleDollarSign className="w-5 h-5" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              পরিশোধিত রসিদ: {paidInvoicesCount} টি
            </span>
            {unpaidInvoices.length > 0 ? (
              <button
                type="button"
                onClick={() => onOpenGatewayModal(unpaidInvoices[0])}
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                এখনই পরিশোধ করুন
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigateToStudentTab('fees')}
                className="font-bold text-xs text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>পেমেন্ট রসিদ</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* KPI 3: Exam Results & GPA */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                সর্বশেষ পরীক্ষার ফলাফল
              </span>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white">
                  GPA {examStats.gpa}
                </span>
                <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 font-mono">
                  ({examStats.grade})
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="font-mono tabular-nums">গড় নম্বর: {examStats.avgMarks}%</span>
            <button
              type="button"
              onClick={() => navigateToStudentTab('results')}
              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>পূর্ণাঙ্গ মার্কশিট</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* KPI 4: Daily Diary & Guardian Sign */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                ডায়েরি ও হোমওয়ার্ক প্রোগ্রেস
              </span>
              <div className="text-2xl sm:text-3xl font-black font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                {completedDiaryCount} / {totalDiaryCount || 1}
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800">
            <span className="font-mono tabular-nums">
              অভিভাবক স্বাক্ষর: {signedDiaryCount}/{totalDiaryCount || 1}
            </span>
            <button
              type="button"
              onClick={() => navigateToStudentTab('diary')}
              className="font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>ডায়েরি খুলুন</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* 4. QUICK PORTAL MODULE LAUNCHER STRIP (ALL 11 PORTAL TABS IN ONE CLICK) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
            দ্রুত পোর্টাল মডিউল নেভিগেশন (এক ক্লিকে বিস্তারিত ও অফিশিয়াল A4 প্রিন্ট)
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {[
              { id: 'all', label: 'সব সেকশন' },
              { id: 'academic', label: 'রুটিন ও ডায়েরি' },
              { id: 'finance', label: 'ফি ও পেমেন্ট' },
              { id: 'results', label: 'ফলাফল ও অর্জন' },
              { id: 'notices', label: 'নোটিশ বোর্ড' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveWorkspaceFilter(tab.id as any)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 hidden md:inline-block ${
                  activeWorkspaceFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {[
            { id: 'profile', label: 'পূর্ণাঙ্গ প্রোফাইল', icon: User },
            { id: 'diary', label: 'ডায়েরি ও সবক', icon: BookOpen },
            { id: 'routine', label: 'ক্লাস রুটিন', icon: Clock },
            { id: 'attendance', label: 'হাজিরা রিপোর্ট', icon: CalendarCheck2 },
            { id: 'results', label: 'মার্কশিট ও ফল', icon: Award },
            { id: 'fees', label: 'ফি ও মানি রসিদ', icon: Receipt },
            { id: 'notices', label: 'নোটিশ বোর্ড', icon: Megaphone },
            { id: 'performance', label: 'অর্জন ও প্রতিভা', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToStudentTab(item.id as any)}
                className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 dark:bg-slate-800/70 dark:hover:bg-emerald-950/40 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 text-slate-700 dark:text-slate-200 hover:text-emerald-800 dark:hover:text-emerald-300 text-xs font-bold transition-colors cursor-pointer"
              >
                <Icon className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
