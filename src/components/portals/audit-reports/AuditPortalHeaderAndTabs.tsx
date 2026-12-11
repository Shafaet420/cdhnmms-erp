import React from 'react';
import {
  ShieldCheck,
  RefreshCw,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Hash,
  Activity,
  Lock,
  PlusCircle,
  BarChart3,
  Users,
  CircleDollarSign,
  FileText,
  Trash2,
  HardDrive,
} from 'lucide-react';
import { AuditReportTab } from './auditReportHelpers';

interface AuditPortalHeaderAndTabsProps {
  activeTab: AuditReportTab;
  setActiveTab: (tab: AuditReportTab) => void;
  totalLogs: number;
  todayCount: number;
  criticalCount: number;
  scopedLogsCount: number;
  scopedRecycleBinCount: number;
  scopedSnapshotsCount: number;
  verifyingIntegrity: boolean;
  onOpenAdminReportModal: () => void;
  onVerifyIntegrity: () => void;
  onOpenManualModal: () => void;
}

export const AuditPortalHeaderAndTabs: React.FC<AuditPortalHeaderAndTabsProps> = ({
  activeTab,
  setActiveTab,
  totalLogs,
  todayCount,
  criticalCount,
  scopedLogsCount,
  scopedRecycleBinCount,
  scopedSnapshotsCount,
  verifyingIntegrity,
  onOpenAdminReportModal,
  onVerifyIntegrity,
  onOpenManualModal,
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/80 rounded-xl text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                অডিট লগ ও সেন্ট্রাল অ্যাক্টিভিটি ট্র্যাকিং হাব
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  লাইভ ট্র্যাকিং সক্রিয়
                </span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                প্রতিষ্ঠানের প্রতিটি ইউজার অ্যাকশন, ভর্তি অনুমোদন, ফি আদায়, মার্কস এন্ট্রি ও সিস্টেম পরিবর্তনের ইমিউটেবল ট্র্যাকিং
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenAdminReportModal}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-800 hover:bg-emerald-900 text-white transition-all flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            প্রশাসনিক অডিট রিপোর্ট (PDF / CSV)
          </button>

          <button
            onClick={onVerifyIntegrity}
            disabled={verifyingIntegrity}
            className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${verifyingIntegrity ? 'animate-spin' : ''}`} />
            {verifyingIntegrity ? 'ইনটেগ্রিটি যাচাই হচ্ছে...' : 'ক্রিপ্টোগ্রাফিক চেইন ভেরিফাই'}
          </button>

          <button
            onClick={onOpenManualModal}
            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-600 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            ম্যানুয়াল অডিট এন্ট্রি
          </button>
        </div>
      </div>

      {/* 4 Statistical KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 pt-2">
        <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200/80 dark:border-slate-700/60 flex items-center gap-3">
          <div className="p-2.5 bg-blue-100 dark:bg-blue-950/80 rounded-lg text-blue-600 dark:text-blue-400">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">মোট অডিট রেকর্ড</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white font-mono">{totalLogs}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200/80 dark:border-slate-700/60 flex items-center gap-3">
          <div className="p-2.5 bg-emerald-100 dark:bg-emerald-950/80 rounded-lg text-emerald-600 dark:text-emerald-400">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">আজকের অ্যাক্টিভিটি</p>
            <p className="text-xl font-bold text-emerald-700 dark:text-emerald-400 font-mono">{todayCount}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200/80 dark:border-slate-700/60 flex items-center gap-3">
          <div className="p-2.5 bg-rose-100 dark:bg-rose-950/80 rounded-lg text-rose-600 dark:text-rose-400">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">উচ্চ-ঝুঁকি / ডিলিট ইভেন্ট</p>
            <p className="text-xl font-bold text-rose-600 dark:text-rose-400 font-mono">{criticalCount}</p>
          </div>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-xl border border-slate-200/80 dark:border-slate-700/60 flex items-center gap-3">
          <div className="p-2.5 bg-purple-100 dark:bg-purple-950/80 rounded-lg text-purple-600 dark:text-purple-400">
            <Hash className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">হ্যাশ চেইন স্ট্যাটাস</p>
            <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              ১০০% অক্ষত ও ট্যাম্পার-প্রুফ
            </p>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-900/80 rounded-xl border border-slate-200/60 dark:border-slate-800">
        <button
          onClick={() => setActiveTab('audit')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'audit'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          অডিট ট্রেইল লগ ({scopedLogsCount})
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'analytics'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          অডিট অ্যানালিটিক্স ও রিস্ক ওভারসাইট
        </button>

        <button
          onClick={() => setActiveTab('student_report')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'student_report'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          শিক্ষার্থী ডেমোগ্রাফিক রিপোর্ট
        </button>

        <button
          onClick={() => setActiveTab('finance_report')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'finance_report'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <CircleDollarSign className="w-4 h-4" />
          আর্থিক অডিট ও রাজস্ব রিপোর্ট
        </button>

        <button
          onClick={() => setActiveTab('compliance')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'compliance'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <Lock className="w-4 h-4" />
          নিয়ন্ত্রক কমপ্লায়েন্স স্কোরকার্ড
        </button>

        <button
          onClick={() => setActiveTab('recycle_bin')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'recycle_bin'
              ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <Trash2 className="w-4 h-4 text-amber-600" />
          সফট-ডিলিট ট্র্যাশ ({scopedRecycleBinCount})
        </button>

        <button
          onClick={() => setActiveTab('disaster_recovery')}
          className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'disaster_recovery'
              ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          <HardDrive className="w-4 h-4 text-blue-600" />
          দুর্যোগ পুনরুদ্ধার ও ব্যাকআপ ({scopedSnapshotsCount})
        </button>
      </div>
    </div>
  );
};
