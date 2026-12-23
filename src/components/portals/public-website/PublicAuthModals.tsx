import React, { useState, useEffect } from 'react';
import { ShieldCheck } from 'lucide-react';
import { isSafeClientUrl, isSafeHexColor } from '../../../utils/urlSanitizer';

interface LoginAccountChoice {
  key: string;
  displayId: string;
  name: string;
  role: string;
  roleLabelBn: string;
  subtitle: string;
  accountType: string;
}

interface PublicAuthModalsProps {
  institution: any;
  students: any[];
  teachers: any[];
  staffList: any[];
  showLoginModal: boolean;
  setShowLoginModal: (show: boolean) => void;
  showForgotPasswordModal: boolean;
  setShowForgotPasswordModal: (show: boolean) => void;
  login: (
    userId: string,
    pass: string,
    students: any[],
    teachers: any[],
    staff: any[],
    selection?: { selectionToken: string; selectedAccountKey: string }
  ) => Promise<{
    success: boolean;
    message: string;
    requiresAccountSelection?: boolean;
    selectionToken?: string;
    accounts?: LoginAccountChoice[];
  }>;
  addPortalNotification?: (payload: any) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PublicAuthModals: React.FC<PublicAuthModalsProps> = ({
  institution,
  students,
  teachers,
  staffList,
  showLoginModal,
  setShowLoginModal,
  showForgotPasswordModal,
  setShowForgotPasswordModal,
  login,
  addPortalNotification,
  showToast,
}) => {
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSubmittingReset, setIsSubmittingReset] = useState(false);
  const [loginForm, setLoginForm] = useState({ userId: '', password: '' });
  const [accountPicker, setAccountPicker] = useState<{
    selectionToken: string;
    accounts: LoginAccountChoice[];
  } | null>(null);
  const [forgotPasswordForm, setForgotPasswordForm] = useState({ userId: '', contact: '' });

  useEffect(() => {
    setLoginForm({ userId: '', password: '' });
    setAccountPicker(null);
  }, [institution?.id]);

  const closeLoginModal = () => {
    setAccountPicker(null);
    setShowLoginModal(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;
    const cleanId = loginForm.userId.trim();
    if (!cleanId || !loginForm.password) {
      showToast('অনুগ্রহ করে আপনার ইউজার আইডি/মোবাইল নম্বর ও পাসওয়ার্ড দিন।', 'warning');
      return;
    }
    setIsLoggingIn(true);
    try {
      const [result] = await Promise.all([
        login(cleanId, loginForm.password, students, teachers, staffList),
        new Promise((resolve) => setTimeout(resolve, 250)),
      ]);
      if (result.requiresAccountSelection && result.selectionToken && result.accounts && result.accounts.length > 0) {
        setAccountPicker({
          selectionToken: result.selectionToken,
          accounts: result.accounts,
        });
        return;
      }
      if (result.success) {
        showToast(result.message, 'success');
        setLoginForm({ userId: '', password: '' });
        setAccountPicker(null);
        setShowLoginModal(false);
      } else {
        showToast(result.message, 'error');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleAccountSelect = async (accountKey: string) => {
    if (isLoggingIn || !accountPicker) return;
    setIsLoggingIn(true);
    try {
      const result = await login(
        loginForm.userId.trim(),
        loginForm.password,
        students,
        teachers,
        staffList,
        {
          selectionToken: accountPicker.selectionToken,
          selectedAccountKey: accountKey,
        }
      );
      if (result.success) {
        showToast(result.message, 'success');
        setLoginForm({ userId: '', password: '' });
        setAccountPicker(null);
        setShowLoginModal(false);
      } else {
        showToast(result.message, 'error');
        setAccountPicker(null);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingReset) return;
    const qId = forgotPasswordForm.userId.trim();
    const qContact = forgotPasswordForm.contact.trim();
    if (!qId || !qContact) {
      showToast('দয়া করে আইডি এবং ফোন/ইমেইল দিন', 'warning');
      return;
    }

    setIsSubmittingReset(true);
    try {
      const res = await fetch('/api/public/password-reset-request', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-institution-id': institution?.id || 'inst-001',
        },
        body: JSON.stringify({ userId: qId, contact: qContact }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(json?.error || json?.message || 'অনুরোধ পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।', 'error');
        return;
      }

      if (addPortalNotification) {
        addPortalNotification({
          institution_id: institution?.id || 'inst-001',
          target_portal: 'admin',
          title: `পাসওয়ার্ড রিসেট আবেদন (${qId})`,
          message: `ইউজার আইডি: ${qId} • যোগাযোগ: ${qContact} (${institution?.name_bn || 'প্রতিষ্ঠান'})`,
          type: 'system',
        });
      }

      showToast(
        json?.message ||
          'আপনার অনুরোধটি প্রতিষ্ঠানের প্রশাসনিক দপ্তরে গৃহীত হয়েছে। তথ্য সঠিক হলে শীঘ্রই নিবন্ধিত মাধ্যমে যোগাযোগ করা হবে।',
        'success'
      );
      setShowForgotPasswordModal(false);
      setForgotPasswordForm({ userId: '', contact: '' });
    } catch {
      showToast('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। অনুগ্রহ করে পরে আবার চেষ্টা করুন।', 'error');
    } finally {
      setIsSubmittingReset(false);
    }
  };

  const safeLogoUrl = isSafeClientUrl(institution?.logo_url, false) ? institution.logo_url : '';

  return (
    <>
      {/* Login Modal */}
      {showLoginModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-8 w-full max-w-sm max-h-[90dvh] overflow-y-auto shadow-2xl relative border border-slate-200 dark:border-slate-800">
            <button
              onClick={closeLoginModal}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-full transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
            <div className="text-center mb-5">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-2.5 text-white font-bold text-lg shadow-md"
                style={{ backgroundColor: isSafeHexColor(institution?.theme_color, '#047857') }}
              >
                {safeLogoUrl ? (
                  <img src={safeLogoUrl} alt="Logo" className="w-full h-full object-cover rounded-2xl" />
                ) : (
                  <ShieldCheck className="w-6 h-6 text-white" />
                )}
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                {institution?.name_bn}
              </h3>
              <p className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                প্রতিষ্ঠানের কোড: {institution?.code}
              </p>
              <div className="mt-2.5 p-2.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-left">
                <p className="text-[10px] text-emerald-800 dark:text-emerald-300 font-medium leading-relaxed">
                  {accountPicker
                    ? 'এই মোবাইল নম্বরে একাধিক অ্যাকাউন্ট নিবন্ধিত রয়েছে। যে পোর্টালে প্রবেশ করতে চান সেটি নির্বাচন করুন।'
                    : 'অনুমোদিত শিক্ষার্থী, অভিভাবক, শিক্ষক ও কর্মকর্তাদের সুরক্ষিত পোর্টাল। আপনার ইউজার আইডি অথবা মোবাইল নম্বর এবং ৬-অঙ্কের পিন/পাসওয়ার্ড দিয়ে লগইন করুন।'}
                </p>
              </div>
            </div>

            {accountPicker ? (
              <div className="space-y-3">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  অ্যাকাউন্ট নির্বাচন করুন ({accountPicker.accounts.length}টি)
                </div>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {accountPicker.accounts.map((acc) => (
                    <button
                      key={acc.key}
                      type="button"
                      disabled={isLoggingIn}
                      onClick={() => handleAccountSelect(acc.key)}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-emerald-500 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30 transition-all cursor-pointer disabled:opacity-60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                          {acc.name}
                        </span>
                        <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                          {acc.roleLabelBn}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1 truncate">
                        {acc.subtitle || acc.displayId}
                      </div>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={isLoggingIn}
                  onClick={() => setAccountPicker(null)}
                  className="w-full py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors cursor-pointer"
                >
                  ← পিছনে ফিরে যান
                </button>
              </div>
            ) : (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    ইউজার আইডি / মোবাইল নম্বর
                  </label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    placeholder="যেমন: TCH-001-2026-001 অথবা 017XXXXXXXX"
                    value={loginForm.userId}
                    onChange={(e) => setLoginForm({ ...loginForm, userId: e.target.value })}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all text-sm"
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      পাসওয়ার্ড / ৬-অঙ্কের পিন
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAccountPicker(null);
                        setShowLoginModal(false);
                        setShowForgotPasswordModal(true);
                      }}
                      className="text-[10px] text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      পাসওয়ার্ড ভুলে গেছেন?
                    </button>
                  </div>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="৬-অঙ্কের গোপন পিন বা পাসওয়ার্ড দিন"
                    value={loginForm.password}
                    onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 outline-none transition-all text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className={`w-full py-3.5 text-white font-bold rounded-xl text-sm shadow-md transition-all duration-150 flex items-center justify-center gap-2.5 cursor-pointer select-none ${
                    isLoggingIn
                      ? 'bg-emerald-800 ring-4 ring-emerald-500/30 scale-[0.99] cursor-wait'
                      : 'bg-emerald-700 hover:bg-emerald-800 active:scale-[0.97] active:bg-emerald-900'
                  } disabled:opacity-85`}
                >
                  {isLoggingIn ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>লগইন যাচাই করা হচ্ছে...</span>
                    </>
                  ) : (
                    <span>পোর্টালে লগইন করুন</span>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Forgot Password Modal */}
      {showForgotPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 sm:p-8 w-full max-w-sm max-h-[90dvh] overflow-y-auto shadow-2xl relative border border-slate-200 dark:border-slate-800">
            <button
              onClick={() => setShowForgotPasswordModal(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-full transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-rose-100 dark:bg-rose-900/50 rounded-2xl flex items-center justify-center mx-auto mb-3">
                <ShieldCheck className="w-6 h-6 text-rose-600 dark:text-rose-400" />
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">পাসওয়ার্ড পুনরুদ্ধার</h3>
              <p className="text-xs text-slate-500 mt-1">আপনার নিবন্ধিত ফোন নম্বর বা ইমেইল দিন</p>
            </div>

            <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">ইউজার আইডি</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="আপনার ইউজার আইডি দিন"
                  value={forgotPasswordForm.userId}
                  onChange={(e) => setForgotPasswordForm({ ...forgotPasswordForm, userId: e.target.value })}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 outline-none transition-all text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">ফোন নম্বর / ইমেইল</label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  placeholder="নিবন্ধিত মোবাইল বা ইমেইল দিন"
                  value={forgotPasswordForm.contact}
                  onChange={(e) => setForgotPasswordForm({ ...forgotPasswordForm, contact: e.target.value })}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 outline-none transition-all text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={isSubmittingReset}
                className="w-full py-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-70 text-white font-bold rounded-xl text-sm shadow-md transition-colors cursor-pointer"
              >
                {isSubmittingReset ? 'অনুরোধ পাঠানো হচ্ছে...' : 'পাসওয়ার্ড রিসেট আবেদন পাঠান'}
              </button>
              <div className="text-center mt-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotPasswordModal(false);
                    setShowLoginModal(true);
                  }}
                  className="text-xs text-slate-500 hover:text-emerald-600 hover:underline"
                >
                  লগইন পেজে ফিরে যান
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
