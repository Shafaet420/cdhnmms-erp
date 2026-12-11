import React from 'react';
import {
  ShieldCheck,
  Database,
  ChevronRight,
  Lock,
  Plus,
  Download,
  Layers,
} from 'lucide-react';
import { AuditLog } from '../../../types';

interface SuperAdminOpsAndAuditPanelProps {
  auditLogs: AuditLog[];
  onCreateSnapshot: () => void;
  onExportBackup: () => void;
  onNavigateView: (view: any) => void;
}

export const SuperAdminOpsAndAuditPanel: React.FC<SuperAdminOpsAndAuditPanelProps> = ({
  auditLogs,
  onCreateSnapshot,
  onExportBackup,
  onNavigateView,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Left Column: Disaster Recovery & Snapshots (2 cols) */}
      <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-blue-600" />
              <span>ক্লাউড ডাটাবেজ, স্ন্যাপশট ও রিকভারি কনসোল</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              জরুরি দুর্যোগ মোকাবেলা এবং ব্যাকআপ ফাইল ডাউনলোড
            </p>
          </div>
          <button
            onClick={onCreateSnapshot}
            className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/60 dark:hover:bg-blue-900/60 text-blue-700 dark:text-blue-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>নতুন স্ন্যাপশট</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Action 1: 1-Click Instant Snapshot */}
          <div
            onClick={onCreateSnapshot}
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 hover:border-blue-500 transition-all cursor-pointer group space-y-2"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/80 text-blue-600 flex items-center justify-center font-bold">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">১-ক্লিক ক্লাউড স্ন্যাপশট</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                সম্পূর্ণ সিস্টেম স্টেট মেমোরিতে সিল করুন
              </p>
            </div>
          </div>

          {/* Action 2: Export JSON Full Backup */}
          <div
            onClick={onExportBackup}
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 hover:border-emerald-500 transition-all cursor-pointer group space-y-2"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 flex items-center justify-center font-bold">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">ফুল ব্যাকআপ (.JSON)</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                সকল প্রতিষ্ঠান ও ডাটাবেজ ব্যাকআপ ফাইল
              </p>
            </div>
          </div>

          {/* Action 3: Project ZIP Download */}
          <a
            href="/cdhnms-erp-project.zip"
            download="cdhnms-erp-project.zip"
            className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 hover:border-indigo-500 transition-all cursor-pointer group space-y-2 block"
          >
            <div className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/80 text-indigo-600 flex items-center justify-center font-bold">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-slate-900 dark:text-white">প্রজেক্ট জিপ প্যাকেজ (.ZIP)</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                সম্পূর্ণ সোর্স কোড ও অ্যাসেট ডাউনলোড
              </p>
            </div>
          </a>
        </div>

        {/* Infrastructure Health Status Matrix */}
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
            ইনফ্রাস্ট্রাকচার ও সার্ভার টেলিমেট্রি
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block text-[10px]">প্রাইমারি ডাটাবেজ</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">PostgreSQL (Drizzle ORM)</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">ফলব্যাক স্টোর</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">মেমোরি সিঙ্ক সচল</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">অডিট এনক্রিপশন</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">SHA-256 HMAC চেইন</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">লাইসেন্স মেয়াদ</span>
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">আজীবন (Lifetime)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Live Immutable Audit Trail Feed */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col justify-between space-y-4">
        <div>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-purple-600" />
              <span>সিস্টেম অডিট ট্রেইল</span>
            </h2>
            <button
              onClick={() => onNavigateView('reports_audit')}
              className="text-xs font-bold text-purple-600 hover:text-purple-700 cursor-pointer flex items-center gap-1"
            >
              <span>সব দেখুন</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 mt-4">
            {auditLogs.slice(0, 5).map((log) => {
              const actionColor =
                log.action_type === 'CREATE'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : log.action_type === 'UPDATE'
                  ? 'text-blue-600 dark:text-blue-400'
                  : log.action_type === 'DELETE'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-purple-600 dark:text-purple-400';

              return (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={`font-mono font-bold ${actionColor}`}>{log.action_type}</span>
                    <span className="text-slate-400">
                      {(() => {
                        const parsed = new Date(log.timestamp);
                        return isNaN(parsed.getTime())
                          ? log.timestamp
                          : parsed.toLocaleTimeString('bn-BD', {
                              hour: '2-digit',
                              minute: '2-digit',
                            });
                      })()}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">
                    {log.details || `${log.module} এন্ট্রি আপডেট`}
                  </p>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500">
                    <span>{log.user_name || 'সুপার এডমিন'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{log.module}</span>
                  </div>
                </div>
              );
            })}

            {auditLogs.length === 0 && (
              <div className="p-6 text-center text-slate-400 text-xs">
                কোনো অডিট লগ রেকর্ড নেই
              </div>
            )}
          </div>
        </div>

        <button
          onClick={() => onNavigateView('user_permissions')}
          className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Lock className="w-4 h-4 text-purple-600" />
          <span>ইউজার রোল ও অ্যাক্সেস পলিসি কনসোল</span>
        </button>
      </div>
    </div>
  );
};
