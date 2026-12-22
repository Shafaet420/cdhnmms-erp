import React from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Database,
  Download,
  Key,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import { getCategoryLabel } from './superAdminHelpers';
import { InstitutionLogoBadge } from '../../common/InstitutionLogoBadge';
import type { ServerHealthSnapshot } from '../../../hooks/useServerHealth';

interface SuperAdminDashboardTabProps {
  institution: any;
  institutions: any[];
  allStudents: any[];
  allTeachers: any[];
  allStaff: any[];
  invoicesCount: number;
  serverHealth?: ServerHealthSnapshot | null;
  healthLoading?: boolean;
  onRefreshHealth?: () => void;
  onExportBackup: () => void;
  onRequestReset: () => void;
}

function formatUptime(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds)) return '—';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hrs > 0) return `${hrs} ঘ. ${mins} মি.`;
  return `${mins} মিনিট`;
}

export const SuperAdminDashboardTab: React.FC<SuperAdminDashboardTabProps> = ({
  institution,
  institutions,
  allStudents,
  allTeachers,
  allStaff,
  invoicesCount,
  serverHealth,
  healthLoading,
  onRefreshHealth,
  onExportBackup,
  onRequestReset,
}) => {
  const dbMode = serverHealth?.database?.mode;
  const isDbHealthy = dbMode === 'postgres-healthy' || dbMode === 'in-memory-failover';
  const dbModeLabel =
    dbMode === 'postgres-healthy'
      ? 'PostgreSQL (সচল)'
      : dbMode === 'postgres-schema-missing'
      ? `PostgreSQL (টেবিল অসম্পূর্ণ${serverHealth?.database?.missingTablesCount ? ` · ${serverHealth.database.missingTablesCount}টি বাকি` : ''})`
      : dbMode === 'in-memory-failover'
      ? 'ফাইল/ডিস্ক স্টোর'
      : dbMode === 'postgres-unreachable-fallback-active'
      ? 'ফলব্যাক সক্রিয়'
      : 'যাচাই হচ্ছে...';

  const activeCount = institutions.filter((i) => i.status === 'active').length;
  const suspendedCount = institutions.filter((i) => i.status === 'suspended').length;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* Live System Health */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase">লাইভ সার্ভার ও ডাটাবেজ হেলথ</span>
          <div className="flex items-center gap-2">
            {onRefreshHealth && (
              <button
                type="button"
                onClick={onRefreshHealth}
                disabled={healthLoading}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
                title="হেলথ রিফ্রেশ করুন"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${healthLoading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <Activity className={`w-4 h-4 ${isDbHealthy ? 'text-emerald-500' : 'text-amber-500'}`} />
          </div>
        </div>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">ডাটাবেজ ইঞ্জিন:</span>
            <strong
              className={`font-bold flex items-center gap-1 ${
                isDbHealthy ? 'text-emerald-600' : 'text-amber-600'
              }`}
            >
              {isDbHealthy ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
              {dbModeLabel}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">আপটাইম / পিং:</span>
            <strong className="font-mono text-slate-800 dark:text-slate-200">
              {formatUptime(serverHealth?.uptimeSeconds)}
              {serverHealth?.database?.pingMs ? ` · ${serverHealth.database.pingMs}ms` : ''}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">মেমরি (RSS / Heap):</span>
            <strong className="font-mono text-slate-800 dark:text-slate-200">
              {serverHealth?.system
                ? `${serverHealth.system.rssMb} / ${serverHealth.system.heapUsedMb} MB`
                : '—'}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">মোট রেকর্ডস:</span>
            <strong className="font-mono text-slate-800 dark:text-slate-200">
              {allStudents.length + allTeachers.length + allStaff.length + invoicesCount} এন্ট্রি
            </strong>
          </div>
        </div>
      </div>

      {/* Live Tenant Governance Summary */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase">সক্রিয় টেন্যান্ট ও প্ল্যান</span>
          <Key className="w-4 h-4 text-amber-500" />
        </div>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">নির্বাচিত টেন্যান্ট:</span>
            <strong className="text-slate-900 dark:text-white truncate max-w-[160px]">
              {institution?.name_bn || 'প্রতিষ্ঠান'}
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">সাবস্ক্রিপশন প্ল্যান:</span>
            <strong className="text-indigo-600 dark:text-indigo-400 font-bold uppercase">
              {institution?.subscription_plan || 'Standard'} ({institution?.subscription_status || 'active'})
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">প্ল্যাটফর্ম স্ট্যাটাস:</span>
            <strong className="font-mono text-slate-800 dark:text-slate-200">
              {activeCount} সক্রিয় · {suspendedCount} স্থগিত
            </strong>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">বর্তমান সেশন:</span>
            <strong className="text-emerald-600 dark:text-emerald-400 font-mono">
              {institution?.current_session || new Date().getFullYear()}
            </strong>
          </div>
        </div>
      </div>

      {/* Database Backup & Factory Reset */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase">ডাটাবেজ কন্ট্রোল</span>
            <Database className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xs text-slate-500 mt-1">সম্পূর্ণ ক্লাউড ডাটাবেজ ব্যাকআপ ও সুরক্ষিত ফ্যাক্টরি রিসেট</p>
        </div>
        <div className="flex flex-col gap-2 pt-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ফুল ব্যাকআপ ডাউনলোড (JSON)</span>
          </button>
          <button
            type="button"
            onClick={onRequestReset}
            className="w-full py-2 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 border bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>ফ্যাক্টরি ডাটাবেজ রিসেট</span>
          </button>
        </div>
      </div>

      {/* Institution Headcounts */}
      <div className="md:col-span-3 space-y-3 pt-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700/80 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              প্রতিষ্ঠানভিত্তিক সদস্য ও জনবল পরিসংখ্যান
            </h3>
            <p className="text-xs text-slate-500">প্রতিটি প্রতিষ্ঠানের ছাত্র-ছাত্রী, শিক্ষক ও কর্মচারী সংখ্যা আলাদা আলাদা কার্ডে</p>
          </div>
          <span className="text-xs font-bold px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/60 dark:border-emerald-800/60">
            মোট নিবন্ধিত প্রতিষ্ঠান: {institutions.length} টি
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {institutions.map((inst) => {
            const instStudents = allStudents.filter((s) => (s.institution_id || 'inst-001') === inst.id);
            const instTeachers = allTeachers.filter((t) => (t.institution_id || 'inst-001') === inst.id);
            const instStaff = allStaff.filter((st) => (st.institution_id || 'inst-001') === inst.id);
            const isCurrent = inst.id === (institution?.id || 'inst-001');

            return (
              <div
                key={inst.id}
                className={`p-4 rounded-2xl bg-white dark:bg-slate-800 border transition-all ${
                  isCurrent
                    ? 'border-emerald-500/60 shadow-sm ring-1 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <InstitutionLogoBadge
                      logoUrl={inst.logo_url}
                      name={inst.name_bn}
                      themeColor={inst.theme_color}
                      sizeClass="w-9 h-9"
                      roundedClass="rounded-xl"
                      textClass="text-sm"
                    />
                    <div className="min-w-0">
                      <h4 className="font-bold text-xs text-slate-900 dark:text-white truncate">{inst?.name_bn || 'প্রতিষ্ঠান'}</h4>
                      <span className="text-[10px] text-slate-400 font-mono block">
                        {inst.code} • {getCategoryLabel(inst?.category)}
                      </span>
                    </div>
                  </div>
                  {isCurrent && (
                    <span className="px-2 py-0.5 rounded-md text-[9px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300 shrink-0">
                      সক্রিয় মোড
                    </span>
                  )}
                </div>

                {/* Headcount Breakdown Badges */}
                <div className="grid grid-cols-3 gap-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800 text-center">
                  <div className="p-1 rounded-lg bg-white dark:bg-slate-800 shadow-2xs">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">ছাত্র-ছাত্রী</span>
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                      {instStudents.length}
                    </span>
                  </div>
                  <div className="p-1 rounded-lg bg-white dark:bg-slate-800 shadow-2xs">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">শিক্ষক</span>
                    <span className="text-sm font-black text-indigo-600 dark:text-indigo-400">
                      {instTeachers.length}
                    </span>
                  </div>
                  <div className="p-1 rounded-lg bg-white dark:bg-slate-800 shadow-2xs">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block font-medium">কর্মচারী</span>
                    <span className="text-sm font-black text-amber-600 dark:text-amber-400">{instStaff.length}</span>
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-slate-500">
                  <span>মোট জনবল ও সদস্য:</span>
                  <strong className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                    {instStudents.length + instTeachers.length + instStaff.length} জন
                  </strong>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
