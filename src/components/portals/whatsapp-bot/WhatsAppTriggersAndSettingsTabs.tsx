import React from 'react';
import { Send, Settings, ShieldCheck } from 'lucide-react';
import { BotConfigState, BotTriggerItem } from './whatsappBotEngine';

interface WhatsAppTriggersTabProps {
  triggers: BotTriggerItem[];
  onSimulateTrigger: (triggerId: string) => void;
  onToggleTrigger?: (triggerId: string) => void;
}

export const WhatsAppTriggersTab: React.FC<WhatsAppTriggersTabProps> = ({
  triggers,
  onSimulateTrigger,
  onToggleTrigger,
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

            <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
              <div>আজ প্রেরিত: <strong>{trg.sentToday} টি</strong></div>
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
  institutionDomain?: string;
  institutionCode?: string;
  onSaveSettings: () => void;
}

export const WhatsAppBotSettingsTab: React.FC<WhatsAppBotSettingsTabProps> = ({
  botConfig,
  setBotConfig,
  institutionDomain,
  institutionCode,
  onSaveSettings,
}) => {
  const dynamicWebhookUrl = `https://${
    institutionDomain || `${(institutionCode || 'institution').toLowerCase()}.edu.bd`
  }/api/whatsapp/webhook`;

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-700">
        <div>
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Settings className="w-5 h-5 text-emerald-600" />
            Meta WhatsApp Business Cloud API কনফিগারেশন
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            অফিসিয়াল হোয়াটসঅ্যাপ বিজনেস ভেরিফাইড অ্যাকাউন্ট ও স্বয়ংক্রিয় রেসপন্ডার সেটিংস
          </p>
        </div>

        <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950 px-3 py-1.5 rounded-full border border-emerald-200">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
            API স্ট্যাটাস: সচল
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold block text-slate-700 dark:text-slate-300 mb-1">
            ভেরিফাইড ব্যবসায়িক নাম (Verified Sender Name)
          </label>
          <input
            type="text"
            value={botConfig.verifiedName}
            onChange={(e) => setBotConfig({ ...botConfig, verifiedName: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          />
        </div>

        <div>
          <label className="text-xs font-semibold block text-slate-700 dark:text-slate-300 mb-1">
            অফিসিয়াল হোয়াটসঅ্যাপ নম্বর
          </label>
          <input
            type="text"
            value={botConfig.phoneNumber}
            onChange={(e) => setBotConfig({ ...botConfig, phoneNumber: e.target.value })}
            className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono"
          />
        </div>

        <div>
          <label className="text-xs font-semibold block text-slate-700 dark:text-slate-300 mb-1">
            Webhook কলব্যাক এন্ডপয়েন্ট
          </label>
          <input
            type="text"
            readOnly
            value={dynamicWebhookUrl}
            className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/60 font-mono text-slate-600 cursor-not-allowed"
          />
        </div>

        <div>
          <label className="text-xs font-semibold block text-slate-700 dark:text-slate-300 mb-1">
            ক্লাউড এপিআই সংস্করণ
          </label>
          <input
            type="text"
            readOnly
            value={botConfig.cloudApiVersion}
            className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/60 font-mono text-slate-600 cursor-not-allowed"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-slate-100 dark:border-slate-700 flex justify-end">
        <button
          onClick={onSaveSettings}
          className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-all shadow-md shadow-emerald-600/30"
        >
          সেটিংস সংরক্ষণ করুন
        </button>
      </div>
    </div>
  );
};
