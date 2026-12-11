import React from 'react';
import { Activity, Building2, CheckCircle2, Database, Download, Key, RotateCcw } from 'lucide-react';
import { getCategoryLabel } from './superAdminHelpers';

interface SuperAdminDashboardTabProps {
  institution: any;
  institutions: any[];
  allStudents: any[];
  allTeachers: any[];
  allStaff: any[];
  invoicesCount: number;
  confirmReset: boolean;
  setConfirmReset: (val: boolean) => void;
  onExportBackup: () => void;
  onReset: () => void;
}

export const SuperAdminDashboardTab: React.FC<SuperAdminDashboardTabProps> = ({
  institution,
  institutions,
  allStudents,
  allTeachers,
  allStaff,
  invoicesCount,
  confirmReset,
  setConfirmReset,
  onExportBackup,
  onReset,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {/* System Health */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase">সার্ভার ও ডাটাবেজ হেলথ</span>
          <Activity className="w-4 h-4 text-emerald-500" />
        </div>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">স্ট্যাটাস:</span>
            <strong className="text-emerald-600 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> 100% সচল ও নিরাপদ
            </strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">সক্রিয় টেন্যান্ট:</span>
            <strong className="font-mono">{institution?.name_bn || 'প্রতিষ্ঠান'}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">মোট রেকর্ডস:</span>
            <strong className="font-mono">
              {allStudents.length + allTeachers.length + allStaff.length + invoicesCount} এন্ট্রি
            </strong>
          </div>
        </div>
      </div>

      {/* License */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase">লাইসেন্স সাবস্ক্রিপশন</span>
          <Key className="w-4 h-4 text-amber-500" />
        </div>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">প্ল্যান:</span>
            <strong className="text-indigo-600 font-bold">Enterprise Lifetime ERP</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">মেয়াদ:</span>
            <strong className="font-mono">৩১ ডিসেম্বর ২০৯৯</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">QR ভেরিফিকেশন API:</span>
            <strong className="text-emerald-600 font-mono">আনলিমিটেড সক্রিয়</strong>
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
          <p className="text-xs text-slate-500 mt-1">সম্পূর্ণ ক্লাউড ডাটাবেজ ব্যাকআপ ও ফ্যাক্টরি রিসেট ইঞ্জিন</p>
        </div>
        <div className="flex flex-col gap-2 pt-2">
          <button
            onClick={onExportBackup}
            className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ফুল ব্যাকআপ ডাউনলোড (JSON)</span>
          </button>
          <button
            onClick={onReset}
            onBlur={() => setConfirmReset(false)}
            className={`w-full py-2 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 border transition-colors ${
              confirmReset
                ? 'bg-rose-600 text-white border-rose-700 hover:bg-rose-700'
                : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{confirmReset ? 'নিশ্চিত রিসেট করুন (ক্লিক)' : 'ফ্যাক্টরি ডাটাবেজ রিসেট'}</span>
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
                    <div
                      className="w-9 h-9 rounded-xl text-white font-bold flex items-center justify-center shrink-0 shadow-xs text-sm"
                      style={{ backgroundColor: inst.theme_color || '#047857' }}
                    >
                      {(inst?.name_bn || 'প').charAt(0)}
                    </div>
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
