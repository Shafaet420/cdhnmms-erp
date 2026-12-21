import React from 'react';
import { Fingerprint } from 'lucide-react';

interface HeaderSecurityModalProps {
  isOpen: boolean;
  onClose: () => void;
  pwdForm: { oldPass: string; newPass: string };
  setPwdForm: React.Dispatch<React.SetStateAction<{ oldPass: string; newPass: string }>>;
  onSubmit: (e: React.FormEvent) => void;
  isSupported: boolean;
  isRegistered: boolean;
  userId: string;
  registerBiometrics: (userId: string) => Promise<{ success: boolean; message: string }>;
  clearRegistration: () => void;
  showToast: (msg: string, type?: any) => void;
}

export const HeaderSecurityModal: React.FC<HeaderSecurityModalProps> = ({
  isOpen,
  onClose,
  pwdForm,
  setPwdForm,
  onSubmit,
  isSupported,
  isRegistered,
  userId,
  registerBiometrics,
  clearRegistration,
  showToast,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-sm overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50 dark:bg-slate-800/50">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">অ্যাকাউন্ট ও নিরাপত্তা সেটিংস</h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer font-bold text-lg px-1"
          >
            ×
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5 space-y-4">
          <div className="flex items-center justify-between p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200/60 dark:border-slate-700/60">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                <Fingerprint className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">বায়োমেট্রিক লগইন</h4>
                <p className="text-[10px] text-slate-400">ফিঙ্গারপ্রিন্ট বা ফেস আইডি</p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={isRegistered}
                disabled={!isSupported}
                onChange={async (e) => {
                  if (e.target.checked) {
                    if (!userId) {
                      showToast('বায়োমেট্রিক নিবন্ধনের জন্য অনুগ্রহ করে পুনরায় লগইন করুন।', 'warning');
                      return;
                    }
                    const res = await registerBiometrics(userId);
                    if (res.success) {
                      showToast(res.message, 'success');
                    } else {
                      showToast(res.message, 'error');
                    }
                  } else {
                    clearRegistration();
                    showToast('বায়োমেট্রিক লগইন বন্ধ করা হয়েছে।', 'info');
                  }
                }}
              />
              <div className="w-9 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-emerald-500"></div>
            </label>
          </div>

          <div className="space-y-3 pt-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                বর্তমান পাসওয়ার্ড *
              </label>
              <input
                type="password"
                placeholder="বর্তমান পাসওয়ার্ড দিন"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs outline-hidden focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                value={pwdForm.oldPass}
                onChange={(e) => setPwdForm({ ...pwdForm, oldPass: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                নতুন পাসওয়ার্ড *
              </label>
              <input
                type="password"
                placeholder="নতুন পাসওয়ার্ড দিন (কমপক্ষে ৬ অক্ষর)"
                className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs outline-hidden focus:ring-2 focus:ring-indigo-500 text-slate-900 dark:text-white"
                value={pwdForm.newPass}
                onChange={(e) => setPwdForm({ ...pwdForm, newPass: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="w-full bg-indigo-600 text-white rounded-xl py-2.5 font-bold text-xs hover:bg-indigo-700 transition-colors shadow-xs cursor-pointer"
            >
              পাসওয়ার্ড পরিবর্তন করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
