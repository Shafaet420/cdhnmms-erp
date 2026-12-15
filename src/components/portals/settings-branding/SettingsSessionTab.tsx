import React from 'react';
import { Calendar, CheckCircle } from 'lucide-react';

interface SettingsSessionTabProps {
  currentSession: string;
  setCurrentSession: (val: string) => void;
  hijriSession: string;
  setHijriSession: (val: string) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  validationErrors?: Record<string, string>;
}

export const SettingsSessionTab: React.FC<SettingsSessionTabProps> = ({
  currentSession,
  setCurrentSession,
  hijriSession,
  setHijriSession,
  showToast,
  validationErrors = {},
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-600" />
            সেশন ও শিক্ষাবর্ষ ব্যবস্থাপনা (Academic Session & Calendar)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            প্রতিষ্ঠানের বর্তমান সক্রিয় শিক্ষাবর্ষ নির্ধারণ করুন (ভর্তি, ফি ও পরীক্ষার নথিতে সরাসরি প্রযোজ্য)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
        <div className="space-y-4">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              বর্তমান সক্রিয় শিক্ষাবর্ষ / সেশন *
            </label>
            <input
              type="text"
              required
              value={currentSession}
              onChange={(e) => setCurrentSession(e.target.value)}
              placeholder="যেমন: ২০২৬ অথবা 2026-2027"
              className={`w-full p-3 rounded-xl border bg-slate-50/70 dark:bg-slate-900 font-bold text-base text-emerald-800 dark:text-emerald-400 focus:ring-2 outline-hidden ${
                validationErrors.current_session
                  ? 'border-rose-500 dark:border-rose-500 focus:ring-rose-500/20 focus:border-rose-500'
                  : 'border-slate-300 dark:border-slate-600 focus:ring-emerald-500/20 focus:border-emerald-500'
              }`}
            />
            {validationErrors.current_session && (
              <p className="mt-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                {validationErrors.current_session}
              </p>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              দ্রুত সেশন প্রিসেট নির্বাচন করুন:
            </label>
            <div className="flex flex-wrap gap-2">
              {['২০২৬', '২০২৬-২০২৭', '২০২৫-২০২৬', '২০২৭', '2026', '2026-2027'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    setCurrentSession(s);
                    showToast(`সেশন "${s}" নির্ধারিত হয়েছে।`, 'info');
                  }}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs border transition-all ${
                    currentSession === s
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1.5">
              হিজরি শিক্ষাবর্ষ (মাদ্রাসা ও দ্বীনি শিক্ষার জন্য)
            </label>
            <input
              type="text"
              value={hijriSession}
              onChange={(e) => setHijriSession(e.target.value)}
              placeholder="যেমন: ১৪৪৭-১৪৪৮ হিজরী"
              className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50/70 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        {/* Right: Where is session used notice box */}
        <div className="p-5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 space-y-3">
          <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            সেশন কাস্টমাইজেশন স্বয়ংক্রিয়ভাবে যেখানে প্রভাব ফেলবে:
          </div>
          <ul className="text-[11px] text-slate-700 dark:text-slate-300 space-y-2 list-disc pl-4 leading-relaxed">
            <li><strong>ভর্তি ফরম ও আবেদনপত্র:</strong> নতুন শিক্ষার্থীদের ভর্তি আবেদন নম্বরে ও ফরমে সেশন <strong>{currentSession}</strong> অন্তর্ভুক্ত হবে।</li>
            <li><strong>ডিজিটাল আইডি কার্ড:</strong> শিক্ষার্থীদের আইডি কার্ডে সেশন ও মেয়াদকাল হিসেবে প্রদর্শিত হবে।</li>
            <li><strong>মাসিক বেতন ও ফি ইনভয়েস:</strong> বার্ষিক ও সেশন ভিত্তিক ফি স্ট্রাকচারে এই সেশন কার্যকর থাকবে।</li>
            <li><strong>পরীক্ষার ফলাফল ও নম্বরপত্র (Marksheet):</strong> সাময়িক ও বার্ষিক পরীক্ষার ট্রান্সক্রিপ্টে সেশন নাম ছাপা হবে।</li>
            <li><strong>সফটওয়্যার টপবার ব্যাজ:</strong> সফটওয়্যারের শীর্ষ হেডারে সক্রিয় সেশন হিসেবে ব্যাজে দেখানো হবে।</li>
          </ul>
        </div>
      </div>
    </div>
  );
};
