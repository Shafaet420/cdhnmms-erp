import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Download,
  Smartphone,
  WifiOff,
  X,
  Share,
  PlusSquare,
  CheckCircle2,
  RefreshCw,
  ChevronUp,
  ChevronDown,
  CloudUpload,
} from 'lucide-react';
import { useERP } from '../../context/ERPContext';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIOSDevice);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export const OfflineIndicator: React.FC = () => {
  const browserOnline = useOnlineStatus();
  const {
    isOnline: erpOnline,
    offlineSyncQueue = [],
    syncOfflineQueue,
    activeInstitutionId,
    institution,
    currentUserRole,
    currentUserRoles = [],
  } = useERP();

  const [isSyncingNow, setIsSyncingNow] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const effectiveOnline = browserOnline && erpOnline !== false;
  const isSuperAdmin =
    currentUserRole === 'super_admin' ||
    (Array.isArray(currentUserRoles) && currentUserRoles.includes('super_admin'));
  const currentInstId = activeInstitutionId || institution?.id || 'inst-001';

  const pendingItems = useMemo(() => {
    return (offlineSyncQueue || []).filter((item: any) => {
      if (!item || item.synced) return false;
      if (isSuperAdmin) return true;
      const itemInstId =
        item.institution_id ||
        item.payload?.institution_id ||
        (Array.isArray(item.payload) ? item.payload[0]?.institution_id : undefined) ||
        (Array.isArray(item.payload?.records) ? item.payload.records[0]?.institution_id : undefined) ||
        currentInstId;
      return itemInstId === currentInstId;
    });
  }, [offlineSyncQueue, isSuperAdmin, currentInstId]);

  if (effectiveOnline && pendingItems.length === 0) return null;

  const handleManualSync = async () => {
    if (!effectiveOnline || isSyncingNow || !syncOfflineQueue) return;
    setIsSyncingNow(true);
    try {
      await syncOfflineQueue(true);
    } finally {
      setIsSyncingNow(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 max-w-[calc(100vw-2rem)] no-print">
      {isExpanded && pendingItems.length > 0 && (
        <div className="w-80 max-w-full rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              সিঙ্কের অপেক্ষায় ({pendingItems.length}টি)
            </span>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="p-1 rounded-md text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
              aria-label="বন্ধ করুন"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {pendingItems.slice(0, 15).map((item) => (
              <div key={item.id} className="px-3.5 py-2 text-[11px]">
                <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {item.summary_bn || item.entity_type}
                </div>
                {item.last_error ? (
                  <div className="text-[10px] text-amber-600 dark:text-amber-400 mt-0.5 truncate">
                    অপেক্ষমাণ: {item.last_error}
                  </div>
                ) : (
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                    অনলাইনে এলে অটো সিঙ্ক হবে
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {!effectiveOnline ? (
        <div className="flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-xl border border-amber-400 animate-in fade-in slide-in-from-bottom-3">
          <WifiOff className="w-4 h-4 shrink-0 animate-pulse" />
          <span>
            অফলাইন মোড সক্রিয়
            {pendingItems.length > 0
              ? ` — ${pendingItems.length}টি তথ্য জমা আছে, অনলাইনে এলে অটো সিঙ্ক হবে`
              : ' — ক্যাশকৃত ডেটা ব্যবহৃত হচ্ছে'}
          </span>
          {pendingItems.length > 0 && (
            <button
              type="button"
              onClick={() => setIsExpanded((v) => !v)}
              className="ml-1 p-1 rounded-lg bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
              title="অপেক্ষমাণ তালিকা দেখুন"
            >
              {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white shadow-xl border border-emerald-500 animate-in fade-in slide-in-from-bottom-3">
          <CloudUpload className="w-4 h-4 shrink-0" />
          <span>{pendingItems.length}টি অফলাইন তথ্য সিঙ্ক বাকি</span>
          <button
            type="button"
            onClick={handleManualSync}
            disabled={isSyncingNow}
            className="flex items-center gap-1 rounded-lg bg-white text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isSyncingNow ? 'animate-spin' : ''}`} />
            <span>{isSyncingNow ? 'সিঙ্ক হচ্ছে...' : 'এখনই সিঙ্ক করুন'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded((v) => !v)}
            className="p-1 rounded-lg bg-white/15 hover:bg-white/25 transition-colors cursor-pointer"
            title="অপেক্ষমাণ তালিকা দেখুন"
          >
            {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>
      )}
    </div>
  );
};

interface PWAInstallButtonProps {
  variant?: 'header' | 'portal';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'header' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { institution, showToast } = useERP();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) {
        showToast(`${institution.name_bn} অ্যাপটি সফলভাবে আপনার ডিভাইসে ইনস্টল হয়েছে!`, 'success');
      }
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      {variant === 'portal' ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/25 flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
          title="প্লে-স্টোর ছাড়াই মোবাইল বা কম্পিউটারে অ্যাপ হিসেবে ইনস্টল করুন (Add to Home Screen)"
        >
          <Smartphone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          <span>অ্যাপ ইনস্টল (হোম স্ক্রিন)</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleInstallClick}
          className="p-2 sm:px-2.5 sm:py-1.5 rounded-xl text-emerald-700 dark:text-emerald-300 bg-emerald-50/80 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800/70 transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
          title="মোবাইল বা কম্পিউটারে অ্যাপ হিসেবে ইনস্টল করুন (Install PWA App)"
          aria-label="Install App"
        >
          <Download className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="hidden lg:inline text-xs font-bold">অ্যাপ ইনস্টল</span>
        </button>
      )}

      {showGuideModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in"
            onClick={() => setShowGuideModal(false)}
          >
            <div
              className="w-full max-w-md max-h-[90dvh] overflow-y-auto my-auto rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      মোবাইল ও কম্পিউটারে অ্যাপ ইনস্টল গাইড
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {institution.name_bn} — অফলাইন পিডব্লিউএ (PWA)
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowGuideModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {isIOS ? (
                <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                    iPhone / iPad (Safari ব্রাউজার) থেকে ইনস্টল করার নিয়ম:
                  </p>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <Share className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>১. নিচের টুলবারে থাকা <strong>Share (শেয়ার)</strong> আইকনে ট্যাপ করুন।</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <PlusSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>২. নিচে স্ক্রল করে <strong>Add to Home Screen</strong> বাটনে ট্যাপ করুন।</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>৩. ডান কোণায় <strong>Add</strong> চাপলেই আপনার হোম স্ক্রিনে অ্যাপটি যুক্ত হয়ে যাবে!</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
                  <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Android / Chrome / Edge ব্রাউজার থেকে সরাসরি ইনস্টল করুন:
                  </p>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>১. ব্রাউজারের অ্যাড্রেস বারের ডান পাশে থাকা <strong>Install (ইনস্টল)</strong> আইকনে অথবা তিন-ডট মেনুতে ক্লিক করুন।</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>২. <strong>"Install App"</strong> বা <strong>"Add to Home Screen"</strong> সিলেক্ট করুন।</span>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>৩. প্লে-স্টোর ছাড়াই এটি আপনার মোবাইল বা ডেক্সটপে নিজস্ব অ্যাপ হিসেবে ওপেন হবে এবং অফলাইনেও কাজ করবে।</span>
                    </div>
                  </div>
                </div>
              )}

              <button
                onClick={() => setShowGuideModal(false)}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
              >
                বুঝতে পেরেছি
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

