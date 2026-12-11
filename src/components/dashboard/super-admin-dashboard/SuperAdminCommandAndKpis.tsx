import React from 'react';
import {
  Building2,
  Users,
  ShieldCheck,
  Database,
  ChevronRight,
  Server,
  Plus,
  FolderSync,
} from 'lucide-react';

interface SuperAdminCommandAndKpisProps {
  totalInstitutionsCount: number;
  activeInstitutionsCount: number;
  suspendedInstitutionsCount: number;
  totalPlatformStudents: number;
  totalPlatformFaculty: number;
  databaseSnapshotsCount: number;
  auditLogsCount: number;
  onOpenCreateModal: () => void;
  onCreateSnapshot: () => void;
  onVerifyIntegrity: () => void;
  onNavigateView: (view: any) => void;
}

export const SuperAdminCommandAndKpis: React.FC<SuperAdminCommandAndKpisProps> = ({
  totalInstitutionsCount,
  activeInstitutionsCount,
  suspendedInstitutionsCount,
  totalPlatformStudents,
  totalPlatformFaculty,
  databaseSnapshotsCount,
  auditLogsCount,
  onOpenCreateModal,
  onCreateSnapshot,
  onVerifyIntegrity,
  onNavigateView,
}) => {
  return (
    <>
      {/* 1. TOP COMMAND BAR */}
      <div className="bg-slate-900 dark:bg-slate-950 text-white rounded-3xl p-6 sm:p-7 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-80 bg-gradient-to-l from-indigo-500/10 via-transparent to-transparent pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span className="flex items-center gap-1.5 font-medium text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>PostgreSQL Cloud SQL সক্রিয়</span>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>মাল্টি-টেন্যান্ট আইসোলেশন সুরক্ষিত</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>ইমিউটেবল অডিট ট্রেইল সচল</span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                সুপার অ্যাডমিন প্ল্যাটফর্ম ও ক্লাউড কমান্ড হাব
              </h1>
              <p className="text-sm text-slate-400 mt-1 max-w-2xl">
                সকল শিক্ষা প্রতিষ্ঠান, ডাটাবেজ ব্যাকআপ, সিকিউরিটি পলিসি ও মাল্টি-টেন্যান্ট ক্লাউড নেটওয়ার্কের কেন্দ্রীয় নিয়ন্ত্রণ ব্যবস্থা।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={onOpenCreateModal}
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন প্রতিষ্ঠান অনবোর্ডিং</span>
            </button>
            <button
              onClick={onCreateSnapshot}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
            >
              <Database className="w-4 h-4 text-emerald-400" />
              <span>ডাটাবেজ স্ন্যাপশট</span>
            </button>
            <button
              onClick={() => onNavigateView('super_admin')}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/10 text-xs font-bold flex items-center gap-2 transition-all cursor-pointer"
            >
              <Server className="w-4 h-4 text-indigo-300" />
              <span>পূর্ণাঙ্গ সুপার এডমিন পোর্টাল</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. PLATFORM SAAS KPIS (WORLD-CLASS CARD GRID) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Tenants */}
        <div
          onClick={() => onNavigateView('super_admin')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-indigo-500/60 dark:hover:border-indigo-500/60 transition-all shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                মোট প্রতিষ্ঠান ও ক্যাম্পাস
              </span>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                {totalInstitutionsCount} <span className="text-sm font-semibold text-slate-500">টি</span>
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{activeInstitutionsCount} টি সক্রিয় · {suspendedInstitutionsCount} টি স্থগিত</span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>

        {/* Metric 2: Global Platform Population */}
        <div
          onClick={() => onNavigateView('students')}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 dark:hover:border-emerald-500/60 transition-all shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                প্ল্যাটফর্ম শিক্ষার্থী ও শিক্ষক
              </span>
              <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                {totalPlatformStudents} <span className="text-sm font-semibold text-slate-500">জন</span>
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{totalPlatformFaculty} জন শিক্ষক মণ্ডলী</span>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>

        {/* Metric 3: Cloud Database & Backup */}
        <div
          onClick={onCreateSnapshot}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-500/60 dark:hover:border-blue-500/60 transition-all shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                ক্লাউড ডাটাবেজ ব্যাকআপ
              </span>
              <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <Database className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                সুরক্ষিত
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{databaseSnapshotsCount} টি ক্লাউড স্ন্যাপশট প্রস্তুত</span>
            <FolderSync className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:rotate-45" />
          </div>
        </div>

        {/* Metric 4: Security & Audit Chain */}
        <div
          onClick={onVerifyIntegrity}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-purple-500/60 dark:hover:border-purple-500/60 transition-all shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                সিকিউরিটি অডিট চেইন
              </span>
              <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <ShieldCheck className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3">
              <p className="text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                ১০০% <span className="text-sm font-semibold text-purple-600 dark:text-purple-400">অক্ষত</span>
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{auditLogsCount} টি অডিট লগ সুরক্ষিত</span>
            <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400">যাচাই করুন</span>
          </div>
        </div>
      </div>
    </>
  );
};
