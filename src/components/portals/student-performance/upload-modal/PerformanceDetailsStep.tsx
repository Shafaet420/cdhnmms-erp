import React from 'react';
import { StudentPerformance } from '../../../../types';

interface PerformanceDetailsStepProps {
  isMadrasa: boolean;
  formTitle: string;
  setFormTitle: (val: string) => void;
  formCategory: StudentPerformance['category'];
  setFormCategory: (val: StudentPerformance['category']) => void;
  formBadge: StudentPerformance['appreciation_badge'];
  setFormBadge: (val: StudentPerformance['appreciation_badge']) => void;
  formDate: string;
  setFormDate: (val: string) => void;
  formScore: string;
  setFormScore: (val: string) => void;
  formTeacherName: string;
  setFormTeacherName: (val: string) => void;
  formRemarks: string;
  setFormRemarks: (val: string) => void;
}

export const PerformanceDetailsStep: React.FC<PerformanceDetailsStepProps> = ({
  isMadrasa,
  formTitle,
  setFormTitle,
  formCategory,
  setFormCategory,
  formBadge,
  setFormBadge,
  formDate,
  setFormDate,
  formScore,
  setFormScore,
  formTeacherName,
  setFormTeacherName,
  formRemarks,
  setFormRemarks,
}) => {
  return (
    <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 rounded-full bg-emerald-600 text-white font-bold flex items-center justify-center text-xs">
          ৩
        </div>
        <label className="font-black text-sm text-slate-900 dark:text-white">
          পারফরম্যান্স বিবরণ ও শিক্ষকের মূল্যায়ন
        </label>
      </div>

      <div>
        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
          পারফরম্যান্সের শিরোনাম <span className="text-rose-500">*</span>
        </label>
        <input
          type="text"
          required
          placeholder="উদা: বার্ষিক আন্তর্জাতিক কেরাত ও তাজবীদ প্রতিযোগিতায় ১ম স্থান অর্জন"
          value={formTitle}
          onChange={(e) => setFormTitle(e.target.value)}
          className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">ক্যাটাগরি</label>
          <select
            value={formCategory}
            onChange={(e) => setFormCategory(e.target.value as any)}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="Qiraat">কেরাত ও তাজবীদ</option>
            <option value="Hifz">হিফজুল কুরআন</option>
            <option value="Nasheed">হামদ, নাত ও সঙ্গীত</option>
            <option value="Speech">বক্তৃতা ও বিতর্ক</option>
            <option value="Handwriting">ক্যালিগ্রাফি ও হস্তলিপি</option>
            <option value="Sports">বার্ষিক ক্রীড়া ও কসরত</option>
            <option value="Academic">একাডেমিক মেধা ও কুইজ</option>
            <option value="General">অন্যান্য অর্জন</option>
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            সম্মাননা / স্বীকৃতি ব্যাজ
          </label>
          <select
            value={formBadge}
            onChange={(e) => setFormBadge(e.target.value as any)}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          >
            <option value="First_Prize">১ম স্থান (First Prize)</option>
            <option value="Second_Prize">২য় স্থান (2nd Place)</option>
            <option value="Third_Prize">৩য় স্থান (3rd Place)</option>
            <option value="Outstanding">অসাধারণ (Outstanding)</option>
            <option value="Excellent">চমৎকার (Excellent)</option>
            <option value="Good">খুব ভালো (Very Good)</option>
            <option value="Special_Award">বিশেষ সম্মাননা (Special Award)</option>
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">তারিখ</label>
          <input
            type="date"
            value={formDate}
            onChange={(e) => setFormDate(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            প্রাপ্ত স্কোর / নম্বর (ঐচ্ছিক)
          </label>
          <input
            type="number"
            max={100}
            min={0}
            placeholder="যেমন: ৯৫"
            value={formScore}
            onChange={(e) => setFormScore(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
            মূল্যায়নকারী শিক্ষক / কর্মকর্তা
          </label>
          <input
            type="text"
            placeholder={isMadrasa ? 'উস্তাদের নাম...' : 'শিক্ষকের নাম...'}
            value={formTeacherName}
            onChange={(e) => setFormTeacherName(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
          />
        </div>
      </div>

      <div>
        <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
          {isMadrasa ? 'শিক্ষকের প্রশংসাসূচক মন্তব্য ও নসিহত' : 'শিক্ষকের প্রশংসাসূচক মন্তব্য ও পরামর্শ'}
        </label>
        <textarea
          rows={3}
          placeholder={
            isMadrasa
              ? 'মাশাআল্লাহ! অত্যন্ত চমৎকার তেলাওয়াত হয়েছে। আল্লাহ ইলমে বরকত দান করুন...'
              : 'অত্যন্ত চমৎকার পারফরম্যান্স প্রদর্শন করেছে। উত্তরোত্তর সাফল্য কামনা করি...'
          }
          value={formRemarks}
          onChange={(e) => setFormRemarks(e.target.value)}
          className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 leading-relaxed"
        />
      </div>
    </div>
  );
};
