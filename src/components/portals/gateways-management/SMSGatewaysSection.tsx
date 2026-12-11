import React, { useState, useEffect } from 'react';
import { Institution, SMSGatewayConfig } from '../../../types';
import { RefreshCw, Send, Save } from 'lucide-react';

interface SMSGatewaysSectionProps {
  smsGateways: SMSGatewayConfig[];
  editingSMS: Record<string, Partial<SMSGatewayConfig>>;
  activeSMSGateway: SMSGatewayConfig;
  selectedInstitution: Institution;
  effectiveInstId: string;
  testingProvider: string | null;
  onSMSChange: (provider: string, field: keyof SMSGatewayConfig, value: any) => void;
  onSaveSMS: (provider: string) => void;
  onSetDefaultSMS: (provider: string, instId: string) => void;
  onTestSMSConnection: (provider: string) => void;
  onSendSMSNotification: (mobile: string, recipient: string, template: any, message: string) => void;
  showToast: (msg: string, type?: any) => void;
}

export const SMSGatewaysSection: React.FC<SMSGatewaysSectionProps> = ({
  smsGateways,
  editingSMS,
  activeSMSGateway,
  selectedInstitution,
  effectiveInstId,
  testingProvider,
  onSMSChange,
  onSaveSMS,
  onSetDefaultSMS,
  onTestSMSConnection,
  onSendSMSNotification,
  showToast,
}) => {
  const [testSmsMobile, setTestSmsMobile] = useState(selectedInstitution.phone || '');
  const [testSmsMessage, setTestSmsMessage] = useState(
    `আসসালামু আলাইকুম, এটি ${selectedInstitution.name_bn}-এর লাইভ এসএমএস গেটওয়ে টেস্ট বার্তা।`
  );
  const [isSendingTestSms, setIsSendingTestSms] = useState(false);

  useEffect(() => {
    setTestSmsMobile(selectedInstitution.phone || '');
    setTestSmsMessage(
      `আসসালামু আলাইকুম, এটি ${selectedInstitution.name_bn}-এর লাইভ এসএমএস গেটওয়ে টেস্ট বার্তা।`
    );
  }, [selectedInstitution.id, selectedInstitution.phone, selectedInstitution.name_bn]);

  const handleSendTestSMS = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMobile = testSmsMobile.trim();
    const cleanMsg = testSmsMessage.trim();
    if (!cleanMobile || !/^[0-9+\-\s]{7,20}$/.test(cleanMobile)) {
      showToast('অনুগ্রহ করে একটি বৈধ মোবাইল নম্বর প্রদান করুন।', 'warning');
      return;
    }
    if (!cleanMsg) {
      showToast('অনুগ্রহ করে টেস্ট এসএমএস বার্তা লিখুন।', 'warning');
      return;
    }
    setIsSendingTestSms(true);
    setTimeout(() => {
      onSendSMSNotification(cleanMobile, 'টেস্ট গ্রাহক', 'System Test', cleanMsg);
      setIsSendingTestSms(false);
      showToast(`টেস্ট এসএমএস সফলভাবে ${cleanMobile} নম্বরে পাঠানো হয়েছে!`, 'success');
    }, 800);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {smsGateways.map((gw) => {
          const currentValues: SMSGatewayConfig = {
            ...gw,
            ...(editingSMS[gw.provider] || {}),
          };

          const isDefault = gw.is_active_default;

          return (
            <div
              key={gw.provider}
              className={`bg-white dark:bg-slate-800 rounded-3xl border p-6 shadow-xs flex flex-col justify-between transition-all ${
                isDefault
                  ? 'border-emerald-500 dark:border-emerald-600 ring-2 ring-emerald-500/20'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="space-y-5">
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-black text-sm shadow-xs">
                      SMS
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          {gw.title_bn}
                        </h3>
                        {isDefault && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300">
                            ডিফল্ট গেটওয়ে
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {gw.provider} Telecom Direct Routing
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    {!isDefault && (
                      <button
                        type="button"
                        onClick={() => onSetDefaultSMS(gw.provider, effectiveInstId)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold border border-emerald-300 dark:border-emerald-800 transition-colors"
                      >
                        ডিফল্ট করুন
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Balance Banner */}
                <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-300 uppercase">
                      বর্তমান ব্যালেন্স ও কোটা
                    </span>
                    <div className="text-xl font-black text-emerald-950 dark:text-white font-mono mt-0.5">
                      ৳{(Number(currentValues.balance) || 0).toFixed(2)}{' '}
                      <span className="text-xs font-normal text-emerald-700 dark:text-emerald-400">
                        (প্রায় {Math.round((Number(currentValues.balance) || 0) / 0.35)} টি এসএমএস)
                      </span>
                    </div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                      সর্বশেষ চেক: {currentValues.last_checked || 'এখনই'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onTestSMSConnection(gw.provider)}
                    disabled={testingProvider === gw.provider}
                    className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold shadow-2xs border border-emerald-200 dark:border-emerald-700 flex items-center gap-1.5 hover:bg-emerald-50 transition-colors cursor-pointer"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        testingProvider === gw.provider ? 'animate-spin' : ''
                      }`}
                    />
                    <span>ব্যালেন্স রিফ্রেশ</span>
                  </button>
                </div>

                {/* Inputs */}
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      এপিআই কী (API Key / Auth Token):
                    </label>
                    <input
                      type="password"
                      value={currentValues.api_key}
                      onChange={(e) => onSMSChange(gw.provider, 'api_key', e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        অনুমোদিত প্রেরক আইডি (Sender ID):
                      </label>
                      <input
                        type="text"
                        value={currentValues.sender_id}
                        onChange={(e) => onSMSChange(gw.provider, 'sender_id', e.target.value)}
                        className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-bold"
                        placeholder={`e.g. ${selectedInstitution.code || 'INST'}`}
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                        এসএমএস রেট (প্রতি মেসেজ):
                      </label>
                      <input
                        type="text"
                        readOnly
                        value="৳০.৩৫ / SMS (নন-মাস্কিং)"
                        className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900/70 text-slate-500 font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                      এপিআই এন্ডপয়েন্ট (API Endpoint):
                    </label>
                    <input
                      type="text"
                      value={currentValues.api_endpoint}
                      onChange={(e) => onSMSChange(gw.provider, 'api_endpoint', e.target.value)}
                      className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 pt-5 mt-5 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => onSaveSMS(gw.provider)}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>সেটিংস সংরক্ষণ</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Test SMS Quick Broadcast Console */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <Send className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              তাৎক্ষণিক টেস্ট এসএমএস কনসোল (Live SMS Dispatch Test)
            </h3>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            সক্রিয় গেটওয়ে:{' '}
            <strong className="text-emerald-600 font-bold">
              {activeSMSGateway.title_bn}
            </strong>
          </span>
        </div>

        <form onSubmit={handleSendTestSMS} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                প্রাপকের মোবাইল নম্বর:
              </label>
              <input
                type="text"
                value={testSmsMobile}
                onChange={(e) => setTestSmsMobile(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold"
                placeholder="018XXXXXXXX"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                এসএমএস বার্তা (বার্তা প্রিভিউ):
              </label>
              <input
                type="text"
                value={testSmsMessage}
                onChange={(e) => setTestSmsMessage(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
                required
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSendingTestSms}
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>{isSendingTestSms ? 'পাঠানো হচ্ছে...' : 'টেস্ট এসএমএস পাঠান'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
