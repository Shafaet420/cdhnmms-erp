import React, { useState } from 'react';
import { Send, MessageSquare, MessageCircle, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import type { GlobalMessagingConfigPublic } from '../../../types';
import { fetchWithAuthRetry, getApiHeaders } from '../../../utils/safeStorage';

interface SuperAdminLiveTestConsoleProps {
  config: GlobalMessagingConfigPublic | null;
  onConfigUpdated: (cfg: GlobalMessagingConfigPublic) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

interface TestOutcome {
  ok: boolean;
  message: string;
  detail?: string;
}

export const SuperAdminLiveTestConsole: React.FC<SuperAdminLiveTestConsoleProps> = ({
  config,
  onConfigUpdated,
  showToast,
}) => {
  const [smsTo, setSmsTo] = useState('');
  const [smsMsg, setSmsMsg] = useState('');
  const [sendingSms, setSendingSms] = useState(false);
  const [smsOutcome, setSmsOutcome] = useState<TestOutcome | null>(null);

  const [waTo, setWaTo] = useState('');
  const [waMsg, setWaMsg] = useState('');
  const [waTemplateName, setWaTemplateName] = useState('');
  const [waTemplateLang, setWaTemplateLang] = useState('en_US');
  const [sendingWa, setSendingWa] = useState(false);
  const [waOutcome, setWaOutcome] = useState<TestOutcome | null>(null);

  const handleSendTestSms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!smsTo.trim()) {
      showToast('টেস্ট SMS পাঠাতে একটি মোবাইল নম্বর লিখুন।', 'warning');
      return;
    }
    setSendingSms(true);
    setSmsOutcome(null);
    try {
      const res = await fetchWithAuthRetry('/api/super-admin/messaging/test-send', {
        method: 'POST',
        headers: getApiHeaders('inst-001', { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          channel: 'sms',
          to: smsTo.trim(),
          ...(smsMsg.trim() ? { message: smsMsg.trim() } : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (json?.data) onConfigUpdated(json.data);
      if (!res.ok || !json?.success) {
        const errText = json?.error || 'লাইভ টেস্ট SMS পাঠানো যায়নি।';
        setSmsOutcome({ ok: false, message: errText, detail: json?.delivery_status });
        showToast(errText, 'error');
        return;
      }
      setSmsOutcome({
        ok: true,
        message: json.message || 'লাইভ টেস্ট SMS সফলভাবে পাঠানো হয়েছে।',
        detail: json.units_estimated ? `আনুমানিক ইউনিট: ${json.units_estimated}` : undefined,
      });
      showToast(json.message || 'লাইভ টেস্ট SMS সফল!', 'success');
    } catch {
      setSmsOutcome({ ok: false, message: 'নেটওয়ার্ক ত্রুটির কারণে টেস্ট SMS পাঠানো যায়নি।' });
      showToast('নেটওয়ার্ক ত্রুটির কারণে টেস্ট SMS পাঠানো যায়নি।', 'error');
    } finally {
      setSendingSms(false);
    }
  };

  const handleSendTestWa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waTo.trim()) {
      showToast('টেস্ট WhatsApp পাঠাতে একটি মোবাইল নম্বর লিখুন।', 'warning');
      return;
    }
    setSendingWa(true);
    setWaOutcome(null);
    try {
      const res = await fetchWithAuthRetry('/api/super-admin/messaging/test-send', {
        method: 'POST',
        headers: getApiHeaders('inst-001', { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          channel: 'whatsapp',
          to: waTo.trim(),
          ...(waMsg.trim() ? { message: waMsg.trim() } : {}),
          ...(waTemplateName.trim()
            ? { template_name: waTemplateName.trim(), template_lang: waTemplateLang.trim() || 'en_US' }
            : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (json?.data) onConfigUpdated(json.data);
      if (!res.ok || !json?.success) {
        const errText = json?.error || 'লাইভ টেস্ট WhatsApp পাঠানো যায়নি।';
        setWaOutcome({ ok: false, message: errText });
        showToast(errText, 'error');
        return;
      }
      setWaOutcome({
        ok: true,
        message: json.message || 'লাইভ টেস্ট WhatsApp সফলভাবে পাঠানো হয়েছে।',
        detail: json.meta_message_id ? `Meta ID: ${json.meta_message_id}` : undefined,
      });
      showToast(json.message || 'লাইভ টেস্ট WhatsApp সফল!', 'success');
    } catch {
      setWaOutcome({ ok: false, message: 'নেটওয়ার্ক ত্রুটির কারণে টেস্ট WhatsApp পাঠানো যায়নি।' });
      showToast('নেটওয়ার্ক ত্রুটির কারণে টেস্ট WhatsApp পাঠানো যায়নি।', 'error');
    } finally {
      setSendingWa(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
        <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          লাইভ টেস্ট বার্তা যাচাই কনসোল (সুপার অ্যাডমিন)
        </h4>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
          সংরক্ষিত মাস্টার API দিয়ে সরাসরি আপনার নিজস্ব নম্বরে ১টি লাইভ টেস্ট SMS বা WhatsApp পাঠিয়ে ডেলিভারি নিশ্চিত করুন। এতে কোনো প্রতিষ্ঠানের কোটা কাটা হবে না।
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Live Test SMS */}
        <form
          onSubmit={handleSendTestSms}
          className="space-y-3 lg:pr-5 lg:border-r lg:border-slate-200 dark:lg:border-slate-800"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              লাইভ টেস্ট SMS
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {config?.sms.has_api_key ? config.sms.provider : 'API Key সেট নেই'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="tel"
              value={smsTo}
              onChange={(e) => setSmsTo(e.target.value)}
              placeholder="017XXXXXXXX"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={smsMsg}
              onChange={(e) => setSmsMsg(e.target.value)}
              placeholder="ঐচ্ছিক বার্তা (খালি রাখলে ডিফল্ট বাংলা টেস্ট)"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          {smsOutcome && (
            <div
              className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                smsOutcome.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
              }`}
            >
              {smsOutcome.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="font-semibold">{smsOutcome.message}</div>
                {smsOutcome.detail && <div className="font-mono text-[10px] opacity-80 mt-0.5">{smsOutcome.detail}</div>}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={sendingSms || !config?.sms.has_api_key}
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {sendingSms ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            ১টি লাইভ টেস্ট SMS পাঠান
          </button>
        </form>

        {/* Live Test WhatsApp */}
        <form onSubmit={handleSendTestWa} className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
              <MessageCircle className="w-3.5 h-3.5 text-teal-600" />
              লাইভ টেস্ট WhatsApp
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {config?.whatsapp.has_access_token ? config.whatsapp.api_version : 'Token সেট নেই'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="tel"
              value={waTo}
              onChange={(e) => setWaTo(e.target.value)}
              placeholder="017XXXXXXXX বা 88017XXXXXXXX"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={waMsg}
              onChange={(e) => setWaMsg(e.target.value)}
              placeholder="ঐচ্ছিক বার্তা (টেমপ্লেট না দিলে টেক্সট যাবে)"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <input
              type="text"
              value={waTemplateName}
              onChange={(e) => setWaTemplateName(e.target.value)}
              placeholder="ঐচ্ছিক Meta Template (যেমন hello_world)"
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={waTemplateLang}
              onChange={(e) => setWaTemplateLang(e.target.value)}
              placeholder="en_US / bn"
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-slate-100"
            />
          </div>

          {waOutcome && (
            <div
              className={`p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                waOutcome.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-300'
              }`}
            >
              {waOutcome.ok ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="font-semibold">{waOutcome.message}</div>
                {waOutcome.detail && <div className="font-mono text-[10px] opacity-80 mt-0.5 break-all">{waOutcome.detail}</div>}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={sendingWa || !config?.whatsapp.has_access_token}
            className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            {sendingWa ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            ১টি লাইভ টেস্ট WhatsApp পাঠান
          </button>
        </form>
      </div>
    </div>
  );
};
