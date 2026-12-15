import React, { useEffect, useState } from 'react';
import { BellRing, Loader2, Share, Smartphone, X } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { useWebPushNotifications } from '../../hooks/useWebPushNotifications';
import { safeStorage } from '../../utils/safeStorage';

export const PushNotificationBanner: React.FC = () => {
  const { institution, currentUserRole, currentUserDetails, showToast } = useERP();
  const isAuthenticated = Boolean(currentUserRole && String(currentUserRole) !== 'guest');
  const userKey = `${institution?.id || 'inst-001'}_${currentUserRole || 'guest'}_${currentUserDetails?.id || 'anon'}`;
  const dismissKey = `cdhnms_push_banner_dismissed_${userKey}`;

  const [dismissed, setDismissed] = useState<boolean>(() => safeStorage.getItem(dismissKey) === '1');
  const [showIOSGuide, setShowIOSGuide] = useState<boolean>(false);

  useEffect(() => {
    setDismissed(safeStorage.getItem(dismissKey) === '1');
  }, [dismissKey]);

  const {
    isSupported,
    needsIOSInstall,
    permission,
    isSubscribed,
    isLoading,
    enablePush,
  } = useWebPushNotifications({
    institutionId: institution?.id,
    userRole: currentUserRole,
    userUid: currentUserDetails?.id,
    isAuthenticated,
    showToast,
  });

  if (!isAuthenticated || dismissed || isSubscribed || !isSupported || permission === 'denied') {
    return null;
  }

  const handleDismiss = () => {
    safeStorage.setItem(dismissKey, '1');
    setDismissed(true);
  };

  return (
    <>
      <div className="mb-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
            {needsIOSInstall ? <Smartphone className="w-4 h-4" /> : <BellRing className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
              ফোন, ট্যাব ও কম্পিউটারের নোটিফিকেশন বারে তাৎক্ষণিক অ্যালার্ট পান
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
              {needsIOSInstall
                ? 'iPhone বা iPad-এ লক-স্ক্রিন নোটিফিকেশন পেতে অ্যাপটি Safari থেকে হোম স্ক্রিনে যুক্ত করুন।'
                : 'হাজিরা, ফি, দৈনিক ডায়েরি, রেজাল্ট ও জরুরি নোটিশ অ্যাপ বন্ধ থাকলেও সরাসরি ডিভাইসে পৌঁছাবে।'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          {needsIOSInstall ? (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              ইনস্টল নির্দেশনা
            </button>
          ) : (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => void enablePush()}
              className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>চালু করুন</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            className="px-2.5 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            পরে করব
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="ব্যানার বন্ধ করুন"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                iPhone / iPad-এ পুশ নোটিফিকেশন চালু করুন
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-sm text-slate-600 dark:text-slate-300 list-decimal list-inside">
              <li className="leading-relaxed">
                Safari ব্রাউজারের নিচের <strong className="inline-flex items-center gap-1 text-slate-900 dark:text-white"><Share className="w-3.5 h-3.5 inline" /> Share</strong> বাটনে ট্যাপ করুন।
              </li>
              <li className="leading-relaxed">
                নিচে স্ক্রল করে <strong className="text-slate-900 dark:text-white">Add to Home Screen</strong> নির্বাচন করুন এবং <strong className="text-slate-900 dark:text-white">Add</strong> চাপুন।
              </li>
              <li className="leading-relaxed">
                হোম স্ক্রিন থেকে অ্যাপটি খুলে বেল আইকনের ভেতরে থাকা <strong className="text-slate-900 dark:text-white">পুশ নোটিফিকেশন সুইচ</strong> চালু করুন।
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              বুঝেছি
            </button>
          </div>
        </div>
      )}
    </>
  );
};
