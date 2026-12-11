import React from 'react';
import { Activity, CheckCircle2, Hash, Layers, Lock, ShieldAlert } from 'lucide-react';

interface AuditAnalyticsTabProps {
  isSuper: boolean;
  totalLogs: number;
  moduleBreakdown: [string, number][];
  actionBreakdown: [string, number][];
}

export const AuditAnalyticsTab: React.FC<AuditAnalyticsTabProps> = ({
  isSuper,
  totalLogs,
  moduleBreakdown,
  actionBreakdown,
}) => {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Module Activity Breakdown */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-600" />
              মডিউলভিত্তিক অ্যাকশন বণ্টন (Activity Distribution)
            </h3>
            <span className="text-xs text-slate-400 font-mono">{moduleBreakdown.length} টি মডিউল</span>
          </div>

          <div className="space-y-3">
            {moduleBreakdown.map(([modName, count]) => {
              const percentage = Math.round((count / totalLogs) * 100) || 0;
              return (
                <div key={modName} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-300">{modName}</span>
                    <span className="text-slate-500 font-mono">{count} ইভেন্ট ({percentage}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Type Breakdown */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-600" />
              অ্যাকশন টাইপ ও অপারেশনাল প্রোফাইল
            </h3>
            <span className="text-xs text-slate-400 font-mono">{actionBreakdown.length} টি টাইপ</span>
          </div>

          <div className="space-y-3">
            {actionBreakdown.map(([actionName, count]) => {
              const percentage = Math.round((count / totalLogs) * 100) || 0;
              return (
                <div key={actionName} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-700 dark:text-slate-300">{actionName}</span>
                    <span className="text-slate-500 font-mono">{count} বার ({percentage}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-600 h-full rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Security Risk Oversight Card */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-amber-600" />
          সিকিউরিটি ও কমপ্লায়েন্স নজরদারি প্রটোকল (Security Governance)
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          সিস্টেমে কোনো ডেটা বা রেজাল্ট মুছে ফেলা হলে তা সরাসরি পার্মানেন্ট অডিট ট্রেইলে রেড ফ্ল্যাগ হিসেবে সংরক্ষিত হয়। {isSuper ? 'সুপার এডমিন' : 'প্রধান প্রশাসক'} কর্তৃক পরিচালিত যে কোনো ওভাররাইড বা সেটিংস পরিবর্তন অডিট কমিটির গোচরীভূত।
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-2">
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
              <CheckCircle2 className="w-4 h-4" />
              রো-লেভেল ইনডেক্সিং
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
              প্রতিটি ট্রানজেকশনে সেশন আইডি ও টাইমস্ট্যাম্প যুক্ত।
            </p>
          </div>

          <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-200 dark:border-blue-800">
            <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300 font-bold text-xs">
              <Hash className="w-4 h-4" />
              SHA-256 হ্যাশিং
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
              ট্যাম্পার-প্রুফ হ্যাশ ডাইজেস্ট দ্বারা সুরক্ষিত।
            </p>
          </div>

          <div className="p-3.5 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800">
            <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300 font-bold text-xs">
              <Lock className="w-4 h-4" />
              RBAC অনুমোদন
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1">
              রোল অনুযায়ী প্রিভিলেজ ও পারমিশন ভ্যালিডেশন সক্রিয়।
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
