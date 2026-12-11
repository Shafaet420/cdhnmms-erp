import React from 'react';
import { CheckCircle2, Printer, Search } from 'lucide-react';

interface PublicApplySuccessCardProps {
  appliedAppNo: string;
  onTrackLiveStatus: () => void;
  onOpenAdmissionDocModal: () => void;
  onApplyAnother: () => void;
}

export const PublicApplySuccessCard: React.FC<PublicApplySuccessCardProps> = ({
  appliedAppNo,
  onTrackLiveStatus,
  onOpenAdmissionDocModal,
  onApplyAnother,
}) => {
  return (
    <div className="p-6 text-center space-y-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 mt-6 animate-in zoom-in-95">
      <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
      <h3 className="text-base sm:text-lg font-bold text-emerald-900 dark:text-emerald-200">
        আপনার ভর্তি আবেদন সফলভাবে গৃহীত হয়েছে!
      </h3>
      <p className="text-xs text-emerald-800 dark:text-emerald-300">
        আপনার আবেদন ট্র্যাকিং নম্বর:{' '}
        <strong className="font-mono text-sm px-2 py-0.5 bg-emerald-100 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-100 rounded border border-emerald-300 dark:border-emerald-700">
          {appliedAppNo}
        </strong>
      </p>
      <p className="text-[11px] text-slate-600 dark:text-slate-400 max-w-md mx-auto">
        আবেদনটি কেন্দ্রীয় ডকুমেন্ট আর্কাইভে সংরক্ষিত হয়েছে। এখনই প্রাতিষ্ঠানিক ভর্তি আবেদন ফরম ডাউনলোড বা প্রিন্ট করে রাখুন।
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={onTrackLiveStatus}
          className="px-5 py-2.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md transition-all hover:scale-105"
        >
          <Search className="w-4 h-4" />
          <span>ভর্তি ট্র্যাকিং লাইভ স্ট্যাটাস দেখুন</span>
        </button>
        <button
          type="button"
          onClick={onOpenAdmissionDocModal}
          className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-md transition-all hover:scale-105"
        >
          <Printer className="w-4 h-4" />
          <span>ভর্তি আবেদন ফরম ডাউনলোড ও প্রিন্ট</span>
        </button>
        <button
          type="button"
          onClick={onApplyAnother}
          className="px-4 py-2.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
        >
          আরেকটি আবেদন করুন
        </button>
      </div>
    </div>
  );
};
