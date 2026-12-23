import React from 'react';
import {
  Sparkles,
  ChevronRight,
  MessageSquare,
  QrCode,
  Layers,
  Activity,
} from 'lucide-react';
import { useERP } from '../../../context/ERPContext';

export interface FlagshipEngineItem {
  id: string;
  title: string;
  tagline: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  gradient: string;
  badgeText: string;
  view: string;
}

export interface QuickActionItem {
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  view: string;
  color: string;
}

interface AdminHealthEnginesAndLaunchpadProps {
  teachersPresent: number;
  totalTeachers: number;
  flagshipEngines: FlagshipEngineItem[];
  quickActions: QuickActionItem[];
  onNavigate: (view: string) => void;
}

export const AdminHealthEnginesAndLaunchpad: React.FC<AdminHealthEnginesAndLaunchpadProps> = ({
  teachersPresent,
  totalTeachers,
  flagshipEngines,
  quickActions,
  onNavigate,
}) => {
  const { tenantMessagingSummary, isOnline = true, paymentGateways = [] } = useERP();
  const smsQuota = tenantMessagingSummary?.quota;
  const smsConfigured = Boolean(tenantMessagingSummary?.sms_configured);
  const smsActive = Boolean(
    smsConfigured &&
      (tenantMessagingSummary?.global_sms_enabled ?? false) &&
      (smsQuota?.sms_enabled ?? false)
  );
  const smsStatusText = !smsConfigured
    ? 'এসএমএস: সেট নেই'
    : !smsActive
    ? 'এসএমএস: বন্ধ'
    : `এসএমএস বাকি: ${Number(smsQuota?.sms_remaining ?? 0).toLocaleString('en-US')} টি`;
  const qrGateway = paymentGateways.find(
    (g: any) => String(g?.provider || '').toLowerCase() === 'banglaqr'
  );
  const anyPaymentActive = paymentGateways.some((g: any) => Boolean(g?.is_enabled || g?.is_active));
  const qrEnabled = qrGateway ? Boolean(qrGateway.is_enabled || qrGateway.is_active) : anyPaymentActive;
  const qrStatusText = qrEnabled ? 'কিউআর পেমেন্ট: সক্রিয়' : 'কিউআর পেমেন্ট: নিষ্ক্রিয়';

  return (
    <>
      {/* 2. INSTITUTIONAL HEALTH & INTEGRATION PULSE */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-5 border border-slate-800 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              isOnline ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'
            }`}>
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>প্রাতিষ্ঠানিক সার্বিক স্ট্যাটাস ও কানেক্টিভিটি</span>
                <span className={`text-xs font-semibold ${isOnline ? 'text-emerald-400' : 'text-amber-400'}`}>
                  {isOnline ? 'অনলাইন ও সচল' : 'অফলাইন মোড সক্রিয়'}
                </span>
              </h3>
              <p className="text-xs text-slate-400 tabular-nums">
                শিক্ষক উপস্থিতি: {teachersPresent}/{totalTeachers} জন · {smsStatusText} · {qrStatusText}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onNavigate('messaging')}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>অভিভাবক মেসেজিং হাব</span>
            </button>
            <button
              onClick={() => onNavigate('bangla_qr')}
              className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-bold rounded-xl transition-all border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>বাংলা কিউআর</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. FLAGSHIP AI & AUTOMATION ENGINES */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              <span>স্মার্ট এআই ও অটোমেশন স্যুট (Smart AI & Automation Suite)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              আধুনিক শিক্ষা ব্যবস্থাপনার স্বয়ংক্রিয় ইঞ্জিন ও এআই সেবা সমূহ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {flagshipEngines.map((engine) => {
            const EngineIcon = engine.icon;
            return (
              <div
                key={engine.id}
                onClick={() => onNavigate(engine.view)}
                className={`bg-gradient-to-br ${engine.gradient} p-5 rounded-2xl shadow-md border border-white/10 hover:border-white/30 transition-all cursor-pointer group flex flex-col justify-between hover:-translate-y-1`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3 text-white/80">
                    <span className="text-[11px] font-bold text-white/90">
                      {engine.badgeText}
                    </span>
                    <EngineIcon className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  </div>

                  <h3 className="text-sm font-bold text-white group-hover:text-emerald-300 transition-colors leading-snug">
                    {engine.title}
                  </h3>
                  <p className="text-[11px] text-white/60 mt-0.5 font-medium">
                    {engine.tagline}
                  </p>

                  <p className="text-xs text-white/80 mt-2.5 line-clamp-3 leading-relaxed">
                    {engine.desc}
                  </p>
                </div>

                <div className="pt-4 mt-3 border-t border-white/10 flex items-center justify-between text-xs font-bold text-white">
                  <span>ওপেন করুন</span>
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. QUICK ACTION LAUNCHPAD */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-600" />
            <span>দ্রুত অ্যাকশন হাব (Quick Action Hub)</span>
          </h3>
          <span className="text-xs text-slate-400">১-ক্লিকে মডিউলে প্রবেশ</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {quickActions.map((action, idx) => {
            const ActionIcon = action.icon;
            return (
              <button
                key={idx}
                onClick={() => onNavigate(action.view)}
                className="flex flex-col items-center justify-center p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200 dark:border-slate-700/80 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all group text-center cursor-pointer"
              >
                <div className={`p-2.5 rounded-xl ${action.color} text-white mb-2 shadow-xs group-hover:scale-110 transition-transform`}>
                  <ActionIcon className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-tight">
                  {action.label}
                </span>
                <span className="text-[10px] text-slate-400 mt-0.5">
                  {action.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
