import React from 'react';
import { Institution, PaymentGatewayConfig } from '../../../types';
import { Sparkles, Save, Copy, Printer, QrCode } from 'lucide-react';

interface PaymentGatewayCardProps {
  gateway: PaymentGatewayConfig;
  draftChanges?: Partial<PaymentGatewayConfig>;
  selectedInstitution: Institution;
  canManage?: boolean;
  onChange: (provider: string, field: keyof PaymentGatewayConfig, value: any) => void;
  onSave: (provider: string) => void;
  onOpenStandee: () => void;
  onSimulateCheckout: (gw: PaymentGatewayConfig) => void;
  showToast: (msg: string, type?: any) => void;
}

export const PaymentGatewayCard: React.FC<PaymentGatewayCardProps> = ({
  gateway: gw,
  draftChanges,
  selectedInstitution,
  canManage = true,
  onChange,
  onSave,
  onOpenStandee,
  onSimulateCheckout,
  showToast,
}) => {
  const currentValues: PaymentGatewayConfig = {
    ...gw,
    ...(draftChanges || {}),
  };

  const isBKash = gw.provider === 'bKash';
  const isNagad = gw.provider === 'Nagad';
  const isSSL = gw.provider === 'SSLCommerz';
  const isBanglaQR = gw.provider === 'BanglaQR';

  const resolvedWebhookUrl =
    currentValues.webhook_url ||
    `https://${selectedInstitution.domain || `${(selectedInstitution.code || 'erp').toLowerCase()}.edu.bd`}/api/payment/${gw.provider.toLowerCase()}/callback`;

  return (
    <div
      className={`bg-white dark:bg-slate-800 rounded-3xl border p-6 shadow-xs flex flex-col justify-between transition-all ${
        isBanglaQR
          ? 'border-emerald-500 dark:border-emerald-600 ring-2 ring-emerald-500/20 bg-gradient-to-br from-white via-white to-emerald-50/20 dark:from-slate-800 dark:via-slate-800 dark:to-emerald-950/20'
          : currentValues.is_enabled
          ? 'border-emerald-300 dark:border-emerald-800 ring-1 ring-emerald-500/20'
          : 'border-slate-200 dark:border-slate-700 opacity-90'
      }`}
    >
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-white text-base shadow-xs ${
                isBanglaQR
                  ? 'bg-gradient-to-br from-emerald-800 via-teal-800 to-rose-700 border border-emerald-400/30'
                  : isBKash
                  ? 'bg-rose-600'
                  : isNagad
                  ? 'bg-amber-600'
                  : isSSL
                  ? 'bg-blue-600'
                  : 'bg-indigo-600'
              }`}
            >
              {isBanglaQR ? (
                <div className="flex flex-col items-center justify-center text-center">
                  <span className="text-[7px] font-black uppercase text-amber-300">BANGLA</span>
                  <span className="text-[10px] font-black text-white">কিউআর</span>
                </div>
              ) : isBKash ? (
                'bKash'
              ) : isNagad ? (
                'নগদ'
              ) : isSSL ? (
                'SSL'
              ) : (
                'SP'
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {gw.title_bn}
                </h3>
                {isBanglaQR && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 border border-rose-300">
                    অল-ইন-ওয়ান
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isBanglaQR
                  ? 'বাংলাদেশ ব্যাংক অনুমোদিত সর্বজনীন ইন্টারঅপারেবল কিউআর'
                  : `${gw.provider} Official Merchant Direct API`}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <label className={`relative inline-flex items-center ${canManage ? 'cursor-pointer' : 'opacity-60 cursor-not-allowed'}`}>
              <input
                type="checkbox"
                disabled={!canManage}
                checked={currentValues.is_enabled}
                onChange={(e) => onChange(gw.provider, 'is_enabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
            <span
              className={`text-[10px] font-bold ${
                currentValues.is_enabled ? 'text-emerald-600' : 'text-slate-400'
              }`}
            >
              {currentValues.is_enabled ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
            </span>
          </div>
        </div>

        {/* Environment Switcher */}
        <div className="flex items-center justify-between p-2.5 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
          <span className="font-bold text-slate-700 dark:text-slate-300">
            পরিবেশ (Environment Mode):
          </span>
          <div className="flex bg-white dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
            <button
              type="button"
              disabled={!canManage}
              onClick={() => onChange(gw.provider, 'mode', 'sandbox')}
              className={`px-3 py-1 rounded-md transition-all disabled:opacity-60 ${
                currentValues.mode === 'sandbox'
                  ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                  : 'text-slate-500'
              }`}
            >
              🧪 Sandbox (টেস্ট)
            </button>
            <button
              type="button"
              disabled={!canManage}
              onClick={() => onChange(gw.provider, 'mode', 'live')}
              className={`px-3 py-1 rounded-md transition-all disabled:opacity-60 ${
                currentValues.mode === 'live'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-500'
              }`}
            >
              🚀 Live (প্রোডাকশন)
            </button>
          </div>
        </div>

        {/* Bangla QR Special Ecosystem Notice */}
        {isBanglaQR && (
          <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 text-xs space-y-1">
            <div className="flex items-center justify-between font-bold text-emerald-900 dark:text-emerald-300">
              <span>সাপোর্টেড অ্যাপস ও ওয়ালেট:</span>
              <span className="text-[10px] bg-emerald-200 dark:bg-emerald-900 px-2 py-0.5 rounded">১০+ ব্যাংক ও এমএফএস</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              বিকাশ, নগদ, সেলফিন, রকেট, সিটিটাচ, আস্থা, সোনালী ই-ওয়ালেট ও উপায় ব্যবহারকারী সকল অভিভাবক একটি মাত্র কিউআর স্ক্যান করে ফি জমা দিতে পারবেন।
            </p>
          </div>
        )}

        {/* Inputs */}
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              {isBanglaQR ? 'মার্চেন্ট আইডি / MID:' : 'মার্চেন্ট আইডি / একাউন্ট নম্বর:'}
            </label>
            <input
              type="text"
              disabled={!canManage}
              value={currentValues.merchant_id}
              onChange={(e) => onChange(gw.provider, 'merchant_id', e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono disabled:opacity-60"
              placeholder={isBanglaQR ? `BANGLA-QR-${selectedInstitution.code || 'INST'}` : 'e.g. 01712345678'}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  {isBanglaQR ? 'টার্মিনাল আইডি (TID):' : 'অ্যাপ কী (App Key):'}
                </label>
                {!isBanglaQR && gw.has_app_key && !currentValues.clear_app_key && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                      {gw.app_key_masked || '••••'}
                    </span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onChange(gw.provider, 'clear_app_key', true)}
                        className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        মুছুন
                      </button>
                    )}
                  </div>
                )}
                {!isBanglaQR && currentValues.clear_app_key && (
                  <span className="text-[10px] font-bold text-amber-600">সেভে মুছে যাবে</span>
                )}
              </div>
              <input
                type={isBanglaQR ? 'text' : 'password'}
                disabled={!canManage}
                value={isBanglaQR ? (currentValues.terminal_id ?? '') : currentValues.app_key}
                onChange={(e) => onChange(gw.provider, isBanglaQR ? 'terminal_id' : 'app_key', e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono disabled:opacity-60"
                placeholder={
                  isBanglaQR
                    ? 'TID-01'
                    : gw.has_app_key && !currentValues.clear_app_key
                    ? 'সার্ভারে সুরক্ষিত (নতুন লিখলে আপডেট হবে)'
                    : 'অ্যাপ কী লিখুন'
                }
              />
            </div>
            <div>
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  {isBanglaQR ? 'মার্চেন্ট ক্যাটাগরি কোড (MCC):' : 'অ্যাপ সিক্রেট (App Secret):'}
                </label>
                {!isBanglaQR && gw.has_app_secret && !currentValues.clear_app_secret && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 font-bold">
                      {gw.app_secret_masked || '••••'}
                    </span>
                    {canManage && (
                      <button
                        type="button"
                        onClick={() => onChange(gw.provider, 'clear_app_secret', true)}
                        className="text-[10px] font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        মুছুন
                      </button>
                    )}
                  </div>
                )}
                {!isBanglaQR && currentValues.clear_app_secret && (
                  <span className="text-[10px] font-bold text-amber-600">সেভে মুছে যাবে</span>
                )}
              </div>
              <input
                type={isBanglaQR ? 'text' : 'password'}
                disabled={!canManage && !isBanglaQR}
                value={isBanglaQR ? '8211 (স্কুল ও শিক্ষা প্রতিষ্ঠান)' : currentValues.app_secret}
                readOnly={isBanglaQR}
                onChange={(e) => onChange(gw.provider, 'app_secret', e.target.value)}
                placeholder={
                  !isBanglaQR
                    ? gw.has_app_secret && !currentValues.clear_app_secret
                      ? 'সার্ভারে সুরক্ষিত (নতুন লিখলে আপডেট হবে)'
                      : 'অ্যাপ সিক্রেট লিখুন'
                    : undefined
                }
                className={`w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono disabled:opacity-60 ${
                  isBanglaQR ? 'bg-slate-100 dark:bg-slate-950 font-bold text-emerald-800 dark:text-emerald-300' : ''
                }`}
              />
            </div>
          </div>

          {isBanglaQR && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  সেটেলমেন্ট ব্যাংকের নাম:
                </label>
                <input
                  type="text"
                  disabled={!canManage}
                  value={currentValues.bank_name ?? ''}
                  onChange={(e) => onChange(gw.provider, 'bank_name', e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white disabled:opacity-60"
                  placeholder="যেমন: Islami Bank Bangladesh PLC"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ব্যাংক হিসাব নম্বর (Account No):
                </label>
                <input
                  type="text"
                  disabled={!canManage}
                  value={currentValues.bank_account_no ?? ''}
                  onChange={(e) => onChange(gw.provider, 'bank_account_no', e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono disabled:opacity-60"
                  placeholder="যেমন: 20501234567890"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              আইপিএন / ওয়েবহুক কলব্যাক ইউআরএল:
            </label>
            <div className="relative">
              <input
                type="text"
                readOnly
                value={resolvedWebhookUrl}
                className="w-full p-2.5 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 font-mono text-[11px]"
              />
              <button
                type="button"
                onClick={() => {
                  if (navigator.clipboard?.writeText) {
                    navigator.clipboard.writeText(resolvedWebhookUrl).then(
                      () => showToast('কলব্যাক URL কপি করা হয়েছে।', 'success'),
                      () => showToast('কলব্যাক URL কপি করা যায়নি, অনুগ্রহ করে ইনপুট থেকে সিলেক্ট করে কপি করুন।', 'warning')
                    );
                  } else {
                    showToast('ব্রাউজার ক্লিপবোর্ড পাওয়া যায়নি, অনুগ্রহ করে ইনপুট থেকে কপি করুন।', 'info');
                  }
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600"
                title="কপি করুন"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Card Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-5 mt-5 border-t border-slate-100 dark:border-slate-700">
        <button
          type="button"
          disabled={!canManage}
          onClick={() => onSave(gw.provider)}
          className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>সেটিংস সংরক্ষণ</span>
        </button>

        {isBanglaQR && (
          <button
            type="button"
            onClick={onOpenStandee}
            className="px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 dark:bg-teal-950/60 dark:hover:bg-teal-900 border border-teal-300 dark:border-teal-700 text-teal-800 dark:text-teal-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="কাউন্টার অ্যাক্রিলিক স্ট্যান্ডি প্রিন্ট করুন"
          >
            <Printer className="w-3.5 h-3.5 text-teal-600" />
            <span>কাউন্টার স্ট্যান্ডি</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onSimulateCheckout(currentValues)}
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          title={isBanglaQR ? 'লাইভ বাংলা কিউআর ও স্ক্যান টেস্ট' : 'স্যান্ডবক্স পেমেন্ট পরীক্ষা করুন'}
        >
          {isBanglaQR ? (
            <QrCode className="w-3.5 h-3.5 text-emerald-600" />
          ) : (
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          )}
          <span>{isBanglaQR ? 'লাইভ কিউআর টেস্ট' : 'টেস্ট চেকআউট'}</span>
        </button>
      </div>
    </div>
  );
};
