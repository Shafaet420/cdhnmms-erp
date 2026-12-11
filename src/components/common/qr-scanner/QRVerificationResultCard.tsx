import React from 'react';
import {
  CheckCircle2,
  AlertOctagon,
  ShieldCheck,
  Building,
  ShieldAlert,
} from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { QRVerificationResult } from './qrScannerHelpers';

interface QRVerificationResultCardProps {
  hasSearched: boolean;
  verificationResult: QRVerificationResult | null;
  tamperError: string | null;
  institutionNameBn: string;
  tokenInput: string;
  isFullScreenPage: boolean;
  setIsFullScreenPage: React.Dispatch<React.SetStateAction<boolean>>;
  copiedLiveUrl: boolean;
  setCopiedLiveUrl: (val: boolean) => void;
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const QRVerificationResultCard: React.FC<QRVerificationResultCardProps> = ({
  hasSearched,
  verificationResult,
  tamperError,
  institutionNameBn,
  tokenInput,
  isFullScreenPage,
  setIsFullScreenPage,
  copiedLiveUrl,
  setCopiedLiveUrl,
  showToast,
}) => {
  if (!hasSearched) return null;

  return (
    <div className="pt-2 animate-in fade-in zoom-in-95">
      {verificationResult ? (
        verificationResult.status === 'TAMPER_DETECTED' ? (
          /* TAMPER / COUNTERFEIT ALERT */
          <div className="p-4 rounded-2xl border-2 border-rose-400 bg-rose-50 dark:bg-rose-950/40 dark:border-rose-800 space-y-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-rose-800 dark:text-rose-200">
              <div className="p-2 bg-rose-200 dark:bg-rose-900 rounded-xl">
                <ShieldAlert className="w-6 h-6 text-rose-700 dark:text-rose-300 animate-bounce" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm sm:text-base text-rose-900 dark:text-rose-100">
                  সতর্কতা: জাল বা পরিবর্তিত কিউআর কোড!
                </h4>
                <p className="text-xs text-rose-700 dark:text-rose-300">
                  {verificationResult.tamperReason || 'ক্রিপ্টোগ্রাফিক ডিজিটাল সিগনেচার মেলেনি।'}
                </p>
              </div>
            </div>

            <div className="bg-white/80 dark:bg-slate-900/80 p-3 rounded-xl border border-rose-200 dark:border-rose-800 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
              <p className="font-bold text-rose-800 dark:text-rose-400">ফরেনসিক বিশ্লেষণ:</p>
              <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                কার্ডটিতে থাকা আইডি বা রোল পরিবর্তন করা হয়েছে অথবা অনুমোদনহীন কি ব্যবহার করে কিউআর তৈরি করা হয়েছে। প্রতিষ্ঠানের ডিজিটাল সিগনেচার যাচাই ব্যর্থ হয়েছে।
              </p>
              <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 flex justify-between text-[10px] text-slate-500 font-mono">
                <span>স্ট্যাটাস: INVALID_HMAC_SIGNATURE</span>
                <span>নিরাপত্তা অ্যালার্ট: লগভুক্ত</span>
              </div>
            </div>
          </div>
        ) : (
          /* AUTHENTIC VERIFIED CARD */
          <div
            id="qr-verified-certificate-card"
            className="p-4 rounded-2xl border-2 border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-800 space-y-3 shadow-xs print-area erp-a4-single-page"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                {verificationResult.isCryptoVerified
                  ? '✅ ক্রিপ্টোগ্রাফিক সিগনেচার যাচাইকৃত আসল ডকুমেন্ট!'
                  : 'অফিসিয়ালভাবে অনুমোদিত ও আসল ডকুমেন্ট (VERIFIED)'}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-700 text-white shadow-xs shrink-0">
                {verificationResult.status}
              </span>
            </div>

            <div className="bg-white dark:bg-slate-800/90 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center gap-3 pb-2.5 border-b border-slate-100 dark:border-slate-700">
                {verificationResult.photoUrl ? (
                  <img
                    src={verificationResult.photoUrl}
                    alt={verificationResult.recipient}
                    className="w-14 h-14 rounded-2xl object-cover border-2 border-emerald-500 shrink-0 bg-slate-100"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/80 border-2 border-emerald-500 flex items-center justify-center text-emerald-700 dark:text-emerald-300 font-black text-lg shrink-0">
                    {(verificationResult.recipient || 'V').charAt(0)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 block">
                    {verificationResult.title}
                  </span>
                  <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {verificationResult.recipient}
                  </h4>
                  <p className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    আইডি / সিরিয়াল: {verificationResult.serialNo}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 dark:text-slate-300">
                <div>
                  <span className="text-slate-400 block text-[10px]">ডকুমেন্ট টাইপ</span>
                  <span className="font-bold text-slate-900 dark:text-white">{verificationResult.type}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px]">ইস্যু তারিখ / সেশন</span>
                  <span className="font-semibold">{verificationResult.issueDate}</span>
                </div>

                {verificationResult.details && (
                  <div className="col-span-2 pt-2 border-t border-slate-100 dark:border-slate-700 grid grid-cols-2 gap-2">
                    {Object.entries(verificationResult.details)
                      .filter(([, v]) => v !== undefined && v !== null && v !== '')
                      .map(([k, v]: [string, any], i) => (
                        <div key={i}>
                          <span className="text-slate-400 block text-[10px] capitalize">{k.replace(/_/g, ' ')}</span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">{String(v)}</span>
                        </div>
                      ))}
                  </div>
                )}

                <div className="col-span-2 pt-2 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <span className="text-slate-500 flex items-center gap-1">
                    <Building className="w-3.5 h-3.5 text-slate-400" /> {verificationResult.institution}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 no-print">
                    <button
                      type="button"
                      onClick={() => setIsFullScreenPage((prev) => !prev)}
                      className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold hover:bg-slate-200 transition-colors cursor-pointer"
                    >
                      {isFullScreenPage ? 'সংক্ষিপ্ত মোড' : '🖥️ ফুল-স্ক্রিন ভেরিফায়েড প্রোফাইল'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        printElement(
                          document.getElementById('qr-verified-certificate-card'),
                          `ভেরিফিকেশন সনদ - ${verificationResult.recipient}`
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 font-bold hover:bg-indigo-200 transition-colors cursor-pointer"
                    >
                      🖨️ ভেরিফিকেশন সনদ প্রিন্ট
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const verifyKey = verificationResult.serialNo || verificationResult.recipientId || tokenInput;
                        const verifyUrl = `${window.location.origin}${window.location.pathname}?verify=${encodeURIComponent(verifyKey)}`;
                        navigator.clipboard?.writeText(verifyUrl);
                        setCopiedLiveUrl(true);
                        if (showToast) {
                          showToast('লাইভ ভেরিফিকেশন লিংক কপি হয়েছে!', 'success');
                        }
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold hover:bg-emerald-200 transition-colors cursor-pointer"
                    >
                      {copiedLiveUrl ? '✓ লিংক কপি হয়েছে' : '🔗 লাইভ ভেরিফিকেশন লিংক (?verify=...)'}
                    </button>
                    {verificationResult.hasDigitalSignature && (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" /> HMAC সুরক্ষিত
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )
      ) : (
        <div className="p-5 rounded-2xl border border-rose-300 bg-rose-50/50 dark:bg-rose-950/20 dark:border-rose-800 text-center space-y-2">
          <AlertOctagon className="w-8 h-8 text-rose-600 mx-auto" />
          <p className="text-xs font-bold text-rose-800 dark:text-rose-300">
            কোনো তথ্য মেলেনি অথবা কিউআর কোডটি জাল/অকার্যকর!
          </p>
          <p className="text-[11px] text-rose-600 dark:text-rose-400">
            {tamperError || `এই টোকেনটি ${institutionNameBn} এর সেন্ট্রাল সিকিউরিটি ডাটাবেজে নথিভুক্ত নয়।`}
          </p>
        </div>
      )}
    </div>
  );
};
