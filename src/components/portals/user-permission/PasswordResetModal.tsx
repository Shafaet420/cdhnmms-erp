import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Key, RefreshCw, Send, X } from 'lucide-react';
import { generateRandomPassword } from './rbacMetadata';

interface PasswordResetModalProps {
  isOpen: boolean;
  resetTargetUser: any | null;
  onClose: () => void;
  institution: any;
  isMadrasa: boolean;
  resetUserPassword: (userId: string, pass: string, opts?: { silent?: boolean }) => void;
  sendSMSNotification: (mobile: string, name: string, category: any, msg: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PasswordResetModal: React.FC<PasswordResetModalProps> = ({
  isOpen,
  resetTargetUser,
  onClose,
  institution,
  isMadrasa,
  resetUserPassword,
  sendSMSNotification,
  showToast,
}) => {
  const [newPasswordInput, setNewPasswordInput] = useState<string>('123456');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [sendSMSOnReset, setSendSMSOnReset] = useState<boolean>(true);

  useEffect(() => {
    if (isOpen && resetTargetUser) {
      setNewPasswordInput('123456');
      setShowNewPassword(false);
      setSendSMSOnReset(true);
    }
  }, [isOpen, resetTargetUser]);

  if (!isOpen || !resetTargetUser) return null;

  const handleGenerateRandomPassword = () => {
    const result = generateRandomPassword(8);
    setNewPasswordInput(result);
    setShowNewPassword(true);
    showToast('র‍্যান্ডম নিরাপদ পাসওয়ার্ড তৈরি হয়ে ইনপুট বক্সে বসানো হয়েছে।', 'info');
  };

  const handleConfirmPasswordReset = () => {
    if (!newPasswordInput.trim()) {
      showToast('অনুগ্রহ করে সঠিক পাসওয়ার্ড প্রদান করুন।', 'error');
      return;
    }

    const pass = newPasswordInput.trim();
    const uid = resetTargetUser.displayId;
    const internalId = resetTargetUser.id;

    resetUserPassword(uid, pass, { silent: true });
    if (internalId && internalId !== uid) {
      resetUserPassword(internalId, pass, { silent: true });
    }

    if (sendSMSOnReset && resetTargetUser.mobile) {
      sendSMSNotification(
        resetTargetUser.mobile,
        resetTargetUser.name,
        'Credentials',
        `${isMadrasa ? 'মুহতারাম' : 'শ্রদ্ধেয়'} ${resetTargetUser.name}, আপনার ${institution.name_bn} একাউন্টের (আইডি: ${uid}) পাসওয়ার্ড রিসেট করা হয়েছে। অফিস থেকে প্রাপ্ত পাসওয়ার্ড দিয়ে লগইন করে দ্রুত পাসওয়ার্ড পরিবর্তন করুন।`
      );
    }

    showToast(`ইউজার ${resetTargetUser.name}-এর পাসওয়ার্ড সফলভাবে রিসেট করা হয়েছে!`, 'success');
    onClose();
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
              <h3 className="font-bold text-base text-slate-900 dark:text-white">পাসওয়ার্ড রিসেট অপশন</h3>
              <p className="text-xs text-slate-500">ইউজার একাউন্টের লগইন পাসওয়ার্ড পরিবর্তন</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Target Card */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center gap-3">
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

        {/* Quick Action Presets */}
        <div className="space-y-3">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            পাসওয়ার্ড রিসেট মোড ও নতুন পাসওয়ার্ড
          </label>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setNewPasswordInput('123456')}
              className={`p-2 rounded-xl text-xs font-bold border transition-all text-center ${
                newPasswordInput === '123456'
                  ? 'bg-amber-50 border-amber-500 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              ডিফল্ট: 123456
            </button>

            <button
              type="button"
              onClick={handleGenerateRandomPassword}
              className="p-2 rounded-xl text-xs font-bold border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition-all text-center flex items-center justify-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>র‍্যান্ডম পাসওয়ার্ড</span>
            </button>
          </div>

          {/* Password Input */}
          <div className="relative">
            <input
              type={showNewPassword ? 'text' : 'password'}
              value={newPasswordInput}
              onChange={(e) => setNewPasswordInput(e.target.value)}
              placeholder="নতুন পাসওয়ার্ড ইনপুট দিন..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-sm outline-none focus:ring-2 focus:ring-amber-500"
            />
            <button
              type="button"
              onClick={() => setShowNewPassword(!showNewPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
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
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            বাতিল
          </button>
          <button
            type="button"
            onClick={handleConfirmPasswordReset}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs flex items-center gap-1.5"
          >
            <Key className="w-4 h-4" />
            <span>পাসওয়ার্ড রিসেট করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
};
