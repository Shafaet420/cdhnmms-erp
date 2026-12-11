import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArchiveRestore, KeyRound, Loader2, ShieldAlert, Trash2, X } from 'lucide-react';

export type DeleteModeOption = 'profile_and_login' | 'login_only';

interface DeleteConfirmModalProps {
  isOpen: boolean;
  title: string;
  targetName: string;
  targetId?: string;
  targetSubtitle?: string;
  entityLabel: string;
  /** When true (e.g., Teacher/Staff/Student inside User Manager), lets admin choose between deleting full profile+login or revoking login access only. */
  allowLoginOnlyChoice?: boolean;
  defaultMode?: DeleteModeOption;
  isLoginAlreadyDisabled?: boolean;
  onClose: () => void;
  onConfirm: (options: { mode: DeleteModeOption; reason: string }) => Promise<void> | void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  isOpen,
  title,
  targetName,
  targetId,
  targetSubtitle,
  entityLabel,
  allowLoginOnlyChoice = false,
  defaultMode = 'profile_and_login',
  isLoginAlreadyDisabled = false,
  onClose,
  onConfirm,
}) => {
  const [mode, setMode] = useState<DeleteModeOption>(defaultMode);
  const [reason, setReason] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setMode(isLoginAlreadyDisabled ? 'profile_and_login' : defaultMode);
      setReason('');
      setIsSubmitting(false);
    }
  }, [isOpen, defaultMode, isLoginAlreadyDisabled]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    try {
      await onConfirm({ mode, reason: reason.trim() });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-confirm-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="delete-confirm-modal-title"
                className="text-sm font-bold text-slate-900 dark:text-white truncate"
              >
                {title}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {entityLabel}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Target Summary */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-1">
            <p className="text-sm font-bold text-slate-900 dark:text-white">{targetName}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
              {targetId && <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">ID: {targetId}</span>}
              {targetId && targetSubtitle && <span aria-hidden="true">·</span>}
              {targetSubtitle && <span>{targetSubtitle}</span>}
            </div>
          </div>

          {/* Dual-Mode Choice for Teacher/Staff/Student inside User Manager */}
          {allowLoginOnlyChoice && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                ডিলিটের ধরন নির্বাচন করুন:
              </p>

              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  mode === 'profile_and_login'
                    ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-950/30'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <input
                  type="radio"
                  name="delete-mode"
                  value="profile_and_login"
                  checked={mode === 'profile_and_login'}
                  onChange={() => setMode('profile_and_login')}
                  className="mt-1 accent-rose-600"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <Trash2 className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>লগইন এক্সেস ও মূল প্রোফাইল দুটোই ডিলিট করুন</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                    সক্রিয় সেশন বাতিল হবে এবং প্রোফাইল ৩০ দিনের রিসাইকেল বিনে চলে যাবে। অতীতের ফি, ফলাফল ও হাজিরা রেকর্ড অক্ষত থাকবে।
                  </p>
                </div>
              </label>

              {!isLoginAlreadyDisabled && (
                <label
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                    mode === 'login_only'
                      ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/30'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <input
                    type="radio"
                    name="delete-mode"
                    value="login_only"
                    checked={mode === 'login_only'}
                    onChange={() => setMode('login_only')}
                    className="mt-1 accent-amber-600"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <KeyRound className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>শুধু লগইন এক্সেস বাতিল করুন (প্রোফাইল অক্ষত থাকবে)</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      পোর্টাল লগইন ও পাসওয়ার্ড বাতিল হয়ে রিসাইকেল বিনে জমা হবে, কিন্তু প্রতিষ্ঠানের মূল তালিকায় প্রোফাইল থাকবে।
                    </p>
                  </div>
                </label>
              )}
            </div>
          )}

          {/* Optional Reason Input */}
          <div>
            <label
              htmlFor="delete-confirm-reason"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              ডিলিটের কারণ (ঐচ্ছিক — অডিট লগে সংরক্ষিত হবে)
            </label>
            <input
              id="delete-confirm-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              placeholder="যেমন: ডুপ্লিকেট এন্ট্রি / প্রতিষ্ঠান ত্যাগ / দায়িত্ব শেষ..."
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {/* 30-day Recycle Bin Protection Notice */}
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2.5">
            <ArchiveRestore className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <p className="text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong>নিরাপদ রিসাইকেল বিন সুরক্ষা:</strong> এই রেকর্ডটি <span className="font-mono tabular-nums font-bold">৩০ দিন</span> রিসাইকেল বিনে সংরক্ষিত থাকবে এবং ১ ক্লিকে পুনরুদ্ধার করা যাবে। পুরনো ফি রসিদ, পরীক্ষার নম্বর বা হাজিরার কোনো ক্ষতি হবে না।
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            বাতিল করুন
          </button>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleConfirm}
            className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60 ${
              mode === 'login_only'
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {isSubmitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : mode === 'login_only' ? (
              <ShieldAlert className="w-3.5 h-3.5" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            <span>
              {isSubmitting
                ? 'প্রক্রিয়াধীন...'
                : mode === 'login_only'
                ? 'লগইন এক্সেস বাতিল করুন'
                : 'রিসাইকেল বিনে পাঠান'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
