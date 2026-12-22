import React from 'react';
import {
  Building2,
  Users,
  ShieldCheck,
  ShieldAlert,
  Database,
  ChevronRight,
  Server,
  Plus,
  FolderSync,
  RefreshCw,
} from 'lucide-react';
import type { ServerHealthSnapshot } from '../../../hooks/useServerHealth';

interface SuperAdminCommandAndKpisProps {
  totalInstitutionsCount: number;
  activeInstitutionsCount: number;
  suspendedInstitutionsCount: number;
  totalPlatformStudents: number;
  totalPlatformFaculty: number;
  databaseSnapshotsCount: number;
  auditLogsCount: number;
  serverHealth?: ServerHealthSnapshot | null;
  healthLoading?: boolean;
  onRefreshHealth?: () => void;
  auditIntegrity?: { isValid: boolean; brokenIndex: number; totalChecked: number; message: string };
  onOpenCreateModal: () => void;
  onCreateSnapshot: () => void;
  onVerifyIntegrity: () => void;
  onNavigateView: (view: any) => void;
}

function getDbStatusLabel(mode?: string): { text: string; healthy: boolean } {
  if (mode === 'postgres-healthy') {
    return { text: 'PostgreSQL Cloud SQL সচল', healthy: true };
  }
  if (mode === 'postgres-schema-missing') {
    return { text: 'PostgreSQL টেবিল অসম্পূর্ণ (db:push প্রয়োজন)', healthy: false };
  }
  if (mode === 'in-memory-failover') {
    return { text: 'ফাইল/লোকাল স্টোর মোড সচল', healthy: true };
  }
  if (mode === 'postgres-unreachable-fallback-active') {
    return { text: 'ফলব্যাক স্টোর মোড সক্রিয়', healthy: false };
  }
  return { text: 'সার্ভার হেলথ যাচাই হচ্ছে...', healthy: true };
}

export const SuperAdminCommandAndKpis: React.FC<SuperAdminCommandAndKpisProps> = ({
  totalInstitutionsCount,
  activeInstitutionsCount,
  suspendedInstitutionsCount,
  totalPlatformStudents,
  totalPlatformFaculty,
  databaseSnapshotsCount,
  auditLogsCount,
  serverHealth,
  healthLoading,
  onRefreshHealth,
  auditIntegrity,
  onOpenCreateModal,
  onCreateSnapshot,
  onVerifyIntegrity,
  onNavigateView,
}) => {
  const dbLabel = getDbStatusLabel(serverHealth?.database?.mode);
  const isAuditHealthy = auditIntegrity ? auditIntegrity.isValid : true;

  return (
    <>
      {/* 1. TOP COMMAND BAR */}
      <div className="bg-slate-900 dark:bg-slate-950 text-white rounded-3xl p-6 sm:p-7 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-80 bg-gradient-to-l from-indigo-500/10 via-transparent to-transparent pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              <span
                className={`flex items-center gap-1.5 font-medium ${
                  dbLabel.healthy ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    dbLabel.healthy ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                  }`}
                />
                <span>{dbLabel.text}</span>
              </span>
              {serverHealth?.database?.pingMs !== undefined && serverHealth.database.pingMs > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="font-mono text-slate-300">{serverHealth.database.pingMs} ms</span>
                </>
              )}
              {serverHealth?.system?.rssMb !== undefined && (
                <>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="font-mono text-slate-300">RAM {serverHealth.system.rssMb} MB</span>
                </>
              )}
              {onRefreshHealth && (
                <button
                  type="button"
                  onClick={onRefreshHealth}
                  disabled={healthLoading}
                  className="ml-1 inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white transition-colors cursor-pointer disabled:opacity-50"
                  title="লাইভ সার্ভার হেলথ রিফ্রেশ করুন"
                >
                  <RefreshCw className={`w-3 h-3 ${healthLoading ? 'animate-spin' : ''}`} />
                </button>
              )}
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

      {/* 2. PLATFORM SAAS KPIS */}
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
              <p className="text-3xl font-black text-slate-900 dark:text-white tabular-nums tracking-tight">
                {databaseSnapshotsCount}{' '}
                <span className="text-sm font-semibold text-slate-500">স্ন্যাপশট</span>
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{databaseSnapshotsCount > 0 ? 'নতুন স্ন্যাপশট তৈরি করুন' : 'প্রথম স্ন্যাপশট তৈরি করুন'}</span>
            <FolderSync className="w-4 h-4 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:rotate-45" />
          </div>
        </div>

        {/* Metric 4: Live Security & Audit Chain */}
        <div
          onClick={onVerifyIntegrity}
          className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-purple-500/60 dark:hover:border-purple-500/60 transition-all shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                সিকিউরিটি অডিট চেইন
              </span>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  isAuditHealthy
                    ? 'bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400'
                    : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400'
                }`}
              >
                {isAuditHealthy ? <ShieldCheck className="w-4 h-4" /> : <ShieldAlert className="w-4 h-4" />}
              </div>
            </div>
            <div className="mt-3">
              <p className="text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {isAuditHealthy ? (
                  <>
                    ভেরিফাইড{' '}
                    <span className="text-sm font-semibold text-purple-600 dark:text-purple-400">
                      ({auditIntegrity?.totalChecked ?? auditLogsCount})
                    </span>
                  </>
                ) : (
                  <span className="text-rose-600 dark:text-rose-400">সতর্কতা পাওয়া গেছে</span>
                )}
              </p>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>{auditLogsCount} টি অডিট লগ রেকর্ড</span>
            <span className="text-[11px] font-bold text-purple-600 dark:text-purple-400">পুনরায় যাচাই</span>
          </div>
        </div>
      </div>
    </>
  );
};
