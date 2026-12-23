import React from 'react';
import { Send, Settings, ShieldCheck, Lock, RefreshCw, ExternalLink, History } from 'lucide-react';
import type { TenantMessagingSummary } from '../../../types';
import { BotConfigState, BotTriggerItem } from './whatsappBotEngine';

interface WhatsAppTriggersTabProps {
  triggers: BotTriggerItem[];
  canManageBotSettings?: boolean;
  onSimulateTrigger: (triggerId: string) => void;
  onToggleTrigger?: (triggerId: string) => void;
  onUpdateTriggerTemplate?: (triggerId: string, patch: { metaTemplateName?: string; metaTemplateLang?: string }) => void;
}

export const WhatsAppTriggersTab: React.FC<WhatsAppTriggersTabProps> = ({
  triggers,
  canManageBotSettings = false,
  onSimulateTrigger,
  onToggleTrigger,
  onUpdateTriggerTemplate,
}) => {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {triggers.map((trg) => (
          <div
            key={trg.id}
            className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`w-2.5 h-2.5 rounded-full ${trg.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  {trg.name}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onToggleTrigger?.(trg.id)}
                className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full transition-colors cursor-pointer shrink-0 ${
                  trg.isActive
                    ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                    : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-600 hover:bg-slate-200'
                }`}
                title="ক্লিক করে অটোমেশন চালু বা স্থগিত করুন"
              >
                {trg.isActive ? 'সক্রিয় অটোমেশন' : 'স্থগিত'}
              </button>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              {trg.description}
            </p>

            <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-100 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
              <div className="text-[10px] text-slate-400 font-semibold mb-1">বার্তা টেমপ্লেট:</div>
              "{trg.template}"
            </div>

            {onUpdateTriggerTemplate && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    Meta Template Name (ঐচ্ছিক)
                  </label>
                  <input
                    type="text"
                    disabled={!canManageBotSettings}
                    value={trg.metaTemplateName || ''}
                    onChange={(e) =>
                      onUpdateTriggerTemplate(trg.id, { metaTemplateName: e.target.value.trim() })
                    }
                    placeholder="খালি থাকলে সাধারণ টেক্সট হিসেবে যাবে"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-mono text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                    ভাষা কোড
                  </label>
                  <select
                    disabled={!canManageBotSettings}
                    value={trg.metaTemplateLang || 'bn'}
                    onChange={(e) =>
                      onUpdateTriggerTemplate(trg.id, { metaTemplateLang: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-mono text-slate-900 dark:text-slate-100 disabled:opacity-60"
                  >
                    <option value="bn">bn</option>
                    <option value="en_US">en_US</option>
                    <option value="en">en</option>
                  </select>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
              <div>আজ প্রেরিত: <strong className="tabular-nums">{trg.sentToday} টি</strong></div>
              <div>সর্বশেষ ব্রডকাস্ট: {trg.lastRun}</div>
            </div>

            <div className="pt-2 flex items-center gap-2">
              <button
                onClick={() => onSimulateTrigger(trg.id)}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm transition-all"
              >
                <Send className="w-3.5 h-3.5" />
                এখনই স্বয়ংক্রিয় ব্রডকাস্ট টেস্ট করুন
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

interface WhatsAppBotSettingsTabProps {
  botConfig: BotConfigState;
  setBotConfig: React.Dispatch<React.SetStateAction<BotConfigState>>;
  messagingSummary?: TenantMessagingSummary | null;
  isSuperAdmin?: boolean;
  onRefreshQuota?: () => void;
  onOpenSuperAdminConsole?: () => void;
  onSaveSettings: () => void;
}

export const WhatsAppBotSettingsTab: React.FC<WhatsAppBotSettingsTabProps> = ({
  botConfig,
  setBotConfig,
  messagingSummary,
  isSuperAdmin = false,
  onRefreshQuota,
  onOpenSuperAdminConsole,
  onSaveSettings,
}) => {
  const quota = messagingSummary?.quota;
  const waConfigured = Boolean(messagingSummary?.whatsapp_configured);
  const globalWaOn = messagingSummary?.global_whatsapp_enabled ?? false;
  const waEnabled = Boolean(waConfigured && globalWaOn && (quota?.whatsapp_enabled ?? false));
  const waRemaining = Number(quota?.whatsapp_remaining ?? 0);
  const waAllocated = Number(quota?.whatsapp_total_allocated ?? 0);
  const waUsed = Number(quota?.whatsapp_used ?? 0);
  const waLedger = (messagingSummary?.ledger || []).filter((e) => e.channel === 'whatsapp');

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Read-Only Centralized WhatsApp Quota & Status */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-teal-600 mt-0.5 shrink-0" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                কেন্দ্রীয় হোয়াটসঅ্যাপ কোটা ও স্ট্যাটাস (সুপার এডমিন নিয়ন্ত্রিত)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                হোয়াটসঅ্যাপ ক্লাউড API কেন্দ্রীয়ভাবে সুপার এডমিন পরিচালনা করেন। এখান থেকে আপনার প্রতিষ্ঠানের অবশিষ্ট ব্যালেন্স ও প্যাক হিস্ট্রি দেখুন।
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onRefreshQuota && (
              <button
                type="button"
                onClick={onRefreshQuota}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                রিফ্রেশ
              </button>
            )}
            {isSuperAdmin && onOpenSuperAdminConsole && (
              <button
                type="button"
                onClick={onOpenSuperAdminConsole}
                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                মাস্টার API কন্ট্রোল
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">বাকি WhatsApp</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {waRemaining.toLocaleString('en-US')}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">মোট কেনা / বরাদ্দ</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {waAllocated.toLocaleString('en-US')}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">মোট ব্যবহৃত</div>
            <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {waUsed.toLocaleString('en-US')}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">সার্ভিস স্ট্যাটাস</div>
            <div
              className={`text-sm font-bold mt-1.5 flex items-center gap-1.5 ${
                waEnabled
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : !waConfigured
                  ? 'text-slate-500 dark:text-slate-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              {!waConfigured ? 'গেটওয়ে সেট নেই' : waEnabled ? 'সচল আছে' : 'বন্ধ রয়েছে'}
            </div>
          </div>
        </div>

        {/* WhatsApp Purchase / Allocation Ledger */}
        {waLedger.length > 0 && (
          <div className="pt-2">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 mb-2">
              <History className="w-3.5 h-3.5 text-teal-600" />
              WhatsApp প্যাক ক্রয় ও বরাদ্দ হিস্ট্রি
            </div>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300">
                    <th className="py-2 px-3 font-semibold">তারিখ</th>
                    <th className="py-2 px-3 font-semibold text-right">পরিমাণ</th>
                    <th className="py-2 px-3 font-semibold text-right">মূল্য (৳)</th>
                    <th className="py-2 px-3 font-semibold">নোট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {waLedger.slice(0, 10).map((entry) => (
                    <tr key={entry.id}>
                      <td className="py-2 px-3 whitespace-nowrap tabular-nums text-slate-600 dark:text-slate-300">
                        {new Date(entry.created_at).toLocaleDateString('bn-BD')}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-bold tabular-nums ${
                          entry.quantity < 0 ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {entry.quantity < 0 ? '' : '+'}
                        {entry.quantity.toLocaleString('en-US')}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {entry.total_price_bdt && entry.total_price_bdt > 0
                          ? `৳ ${entry.total_price_bdt.toLocaleString('en-US')}`
                          : '—'}
                      </td>
                      <td className="py-2 px-3 text-slate-700 dark:text-slate-300">{entry.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Safe Institution Display Settings (No Master API Secrets) */}
      <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Settings className="w-4 h-4 text-emerald-600" />
            প্রতিষ্ঠানের বট প্রোফাইল ও প্রদর্শনী সেটিংস
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            অভিভাবকদের কাছে প্রদর্শিত নাম ও রেসপন্স ভাষা পরিবর্তন করতে পারবেন।
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-semibold block text-slate-700 dark:text-slate-300 mb-1">
              প্রতিষ্ঠানের প্রদর্শিত নাম
            </label>
            <input
              type="text"
              value={botConfig.verifiedName}
              onChange={(e) => setBotConfig({ ...botConfig, verifiedName: e.target.value })}
              className="w-full text-xs p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="text-xs font-semibold block text-slate-700 dark:text-slate-300 mb-1">
              অফিসিয়াল যোগাযোগ নম্বর
            </label>
            <input
              type="text"
              value={botConfig.phoneNumber}
              onChange={(e) => setBotConfig({ ...botConfig, phoneNumber: e.target.value })}
              className="w-full text-xs p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-600 dark:text-slate-300 font-semibold">
            Meta Cloud API ও ওয়েবহুক স্ট্যাটাস:
          </span>
          <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
            {botConfig.webhookStatus || 'যাচাই চলছে...'} ({botConfig.cloudApiVersion || 'v21.0'})
          </span>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onSaveSettings}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer transition-colors"
          >
            প্রোফাইল সেটিংস সংরক্ষণ করুন
          </button>
        </div>
      </div>
    </div>
  );
};

