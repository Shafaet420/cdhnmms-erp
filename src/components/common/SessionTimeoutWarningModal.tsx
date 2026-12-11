import React from 'react';
import { useERP } from '../../context/ERPContext';
import { Clock, ShieldAlert, CheckCircle, LogOut } from 'lucide-react';

export const SessionTimeoutWarningModal: React.FC = () => {
  const { isIdleWarningOpen, idleSecondsRemaining, resetInactivityTimer, logout } = useERP();

  if (!isIdleWarningOpen) return null;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/75 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border-2 border-amber-300 max-w-md w-full overflow-hidden text-slate-800">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-6 py-5 text-white flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center flex-shrink-0 animate-bounce">
            <ShieldAlert className="w-7 h-7 text-white" />
          </div>
          <div>
            <h3 className="text-lg font-bold">সেশন নিষ্ক্রিয়তা সতর্কতা</h3>
            <p className="text-xs text-amber-100 font-medium">Session Inactivity Auto-Logout Warning</p>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 text-center space-y-5">
          <div className="relative inline-flex items-center justify-center">
            {/* Circular Timer Ring */}
            <div className="w-24 h-24 rounded-full border-4 border-amber-200 flex items-center justify-center bg-amber-50">
              <span className="text-3xl font-extrabold font-mono text-amber-700 animate-pulse">
                {idleSecondsRemaining}s
              </span>
            </div>
            <div className="absolute -top-1 -right-1 bg-amber-500 text-white p-1.5 rounded-full shadow-md">
              <Clock className="w-4 h-4" />
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-sm font-semibold text-slate-800">
              মাদ্রাসার শেয়ার্ড কম্পিউটার সুরক্ষার্থে গত বেশ কিছুক্ষণ কোনো কার্যক্রম লক্ষ্য করা যায়নি।
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              আর <span className="font-bold text-amber-600">{idleSecondsRemaining} সেকেন্ডের</span> মধ্যে কোনো অ্যাক্টিভিটি না থাকলে নিরাপত্তার স্বার্থে আপনার অ্যাকাউন্টটি স্বয়ংক্রিয়ভাবে লগআউট করা হবে।
            </p>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              onClick={resetInactivityTimer}
              className="py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle className="w-4 h-4" />
              সচল রাখুন
            </button>
            <button
              onClick={logout}
              className="py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-all flex items-center justify-center gap-2 border border-slate-300"
            >
              <LogOut className="w-4 h-4 text-slate-500" />
              লগআউট করুন
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
