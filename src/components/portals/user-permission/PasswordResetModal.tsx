import React, { useEffect, useState } from 'react';
import { Copy, Eye, EyeOff, Key, RefreshCw, Send, X } from 'lucide-react';
import { generateRandom6DigitPin } from './rbacMetadata';

interface PasswordResetModalProps {
  isOpen: boolean;
  resetTargetUser: any | null;
  onClose: () => void;
  institution: any;
  isMadrasa: boolean;
  resetUserPassword: (
    userId: string,
    pass: string,
    opts?: { silent?: boolean; institutionId?: string; displayId?: string; email?: string }
  ) => Promise<boolean> | void;
  onRevealCurrentPin?: (user: any) => Promise<string | null>;
  onPasswordUpdated?: (user: any, newPin: string) => void;
  sendSMSNotification: (
    mobile: string,
    name: string,
    category: any,
    msg: string,
    options?: { institution_id?: string; silent?: boolean }
  ) => Promise<any> | void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PasswordResetModal: React.FC<PasswordResetModalProps> = ({
  isOpen,
  resetTargetUser,
  onClose,
  institution,
  isMadrasa,
  resetUserPassword,
  onRevealCurrentPin,
  onPasswordUpdated,
  sendSMSNotification,
  showToast,
}) => {
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(true);
  const [sendSMSOnReset, setSendSMSOnReset] = useState<boolean>(true);
  const [currentPin, setCurrentPin] = useState<string | null>(null);
  const [loadingCurrentPin, setLoadingCurrentPin] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen && resetTargetUser) {
      setNewPasswordInput(generateRandom6DigitPin());
      setShowNewPassword(true);
      setSendSMSOnReset(true);
      setCurrentPin(null);
      setIsSaving(false);
    }
  }, [isOpen, resetTargetUser]);

  if (!isOpen || !resetTargetUser) return null;

  const handleGenerateRandomPin = () => {
    const result = generateRandom6DigitPin();
    setNewPasswordInput(result);
    setShowNewPassword(true);
    showToast('নতুন ৬-অঙ্কের র‍্যান্ডম পিন তৈরি হয়ে ইনপুট বক্সে বসানো হয়েছে।', 'info');
  };

  const handleLoadCurrentPin = async () => {
    if (!onRevealCurrentPin || loadingCurrentPin) return;
    setLoadingCurrentPin(true);
    try {
      const pin = await onRevealCurrentPin(resetTargetUser);
      if (pin) setCurrentPin(pin);
    } finally {
      setLoadingCurrentPin(false);
    }
  };

  const handleCopyText = async (text: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        showToast('পিন/পাসওয়ার্ড কপি করা হয়েছে।', 'success');
      }
    } catch {
      // ignore clipboard errors
    }
  };

  const handleConfirmPasswordReset = async () => {
    if (isSaving) return;
    const pass = newPasswordInput.trim();
    if (!pass || pass.length < 6) {
      showToast('অনুগ্রহ করে ন্যূনতম ৬ অক্ষরের পিন বা পাসওয়ার্ড প্রদান করুন।', 'error');
      return;
    }

    const uid = resetTargetUser.displayId;
    const internalId = resetTargetUser.id;
    const targetInst = resetTargetUser.institution_id || institution?.id || 'inst-001';

    setIsSaving(true);
    try {
      const ok = await resetUserPassword(internalId || uid, pass, {
        silent: true,
        institutionId: targetInst,
        displayId: uid,
        email: resetTargetUser.email,
      });
      if (ok === false) {
        showToast('সার্ভারে পাসওয়ার্ড সংরক্ষণ করা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।', 'error');
        return;
      }

      if (onPasswordUpdated) {
        onPasswordUpdated(resetTargetUser, pass);
      }

      if (sendSMSOnReset && resetTargetUser.mobile) {
        void sendSMSNotification(
          resetTargetUser.mobile,
          resetTargetUser.name,
          'Credentials',
          `${isMadrasa ? 'মুহতারাম' : 'শ্রদ্ধেয়'} ${resetTargetUser.name}, আপনার ${institution.name_bn} একাউন্টের (আইডি: ${uid}) পাসওয়ার্ড/পিন পরিবর্তন করা হয়েছে। লগইন আইডি বা মোবাইল নম্বর এবং অফিস থেকে প্রাপ্ত নতুন পিন দিয়ে লগইন করুন।`,
          { institution_id: targetInst }
        );
      }

      showToast(`ইউজার ${resetTargetUser.name}-এর পিন/পাসওয়ার্ড (${pass}) সফলভাবে সংরক্ষিত হয়েছে!`, 'success');
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-6 space-y-5 animate-in zoom-in-95">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-base text-slate-900 dark:text-white">পিন / পাসওয়ার্ড দেখুন ও পরিবর্তন করুন</h3>
              <p className="text-xs text-slate-500">৬-অঙ্কের র‍্যান্ডম পিন অথবা নিজস্ব পাসওয়ার্ড নির্ধারণ</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Target Card */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-sm shrink-0">
              {(resetTargetUser.name || '?').charAt(0)}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-slate-900 dark:text-white text-sm truncate">{resetTargetUser.name}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                আইডি: <strong>{resetTargetUser.displayId}</strong> • 📱 {resetTargetUser.mobile || 'মোবাইল নেই'}
              </p>
            </div>
          </div>

          {onRevealCurrentPin && resetTargetUser.role !== 'super_admin' && (
            <div className="pt-2 border-t border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">বর্তমান পিন / পাসওয়ার্ড:</span>
              {currentPin ? (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800">
                  <span className="font-mono text-xs font-extrabold text-indigo-700 dark:text-indigo-200 tracking-wider">
                    {currentPin}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyText(currentPin)}
                    className="p-0.5 text-indigo-600 dark:text-indigo-300 hover:opacity-80 cursor-pointer"
                    title="কপি করুন"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={loadingCurrentPin}
                  onClick={() => void handleLoadCurrentPin()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 cursor-pointer disabled:opacity-60"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{loadingCurrentPin ? 'লোড হচ্ছে...' : 'বর্তমান পিন দেখুন'}</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* New 6-Digit PIN / Password */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              নতুন ৬-অঙ্কের পিন বা পাসওয়ার্ড
            </label>
            <button
              type="button"
              onClick={handleGenerateRandomPin}
              className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition-all inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>নতুন ৬-অঙ্কের পিন</span>
            </button>
          </div>

          <div className="relative">
            <input
              type={showNewPassword ? 'text' : 'password'}
              value={newPasswordInput}
              onChange={(e) => setNewPasswordInput(e.target.value)}
              placeholder="৬ সংখ্যার পিন অথবা পাসওয়ার্ড লিখুন..."
              className="w-full pl-3.5 pr-20 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono font-bold tracking-wider text-sm outline-none focus:ring-2 focus:ring-amber-500"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyText(newPasswordInput)}
                className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                title="কপি করুন"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Optional SMS Send */}
        {resetTargetUser.mobile && (
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 cursor-pointer text-xs">
            <input
              type="checkbox"
              checked={sendSMSOnReset}
              onChange={(e) => setSendSMSOnReset(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            <div className="flex items-center gap-1.5 text-slate-700 dark:text-slate-300 font-medium">
              <Send className="w-3.5 h-3.5 text-emerald-600" />
              <span>ইউজারের মোবাইলে ({resetTargetUser.mobile}) এসএমএস নোটিফিকেশন পাঠান</span>
            </div>
          </label>
        )}

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleConfirmPasswordReset()}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Key className="w-4 h-4" />
            <span>{isSaving ? 'সংরক্ষণ হচ্ছে...' : 'পিন / পাসওয়ার্ড পরিবর্তন করুন'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
