import React from 'react';
import { AlertTriangle, Award, GraduationCap, Layers, Sparkles } from 'lucide-react';
import { ExamResultTab } from './examResultHelpers';
import { toBengaliDigits } from '../../../utils/numberValidation';

interface ExamPortalHeaderProps {
  isMadrasa: boolean;
  activeTab: ExamResultTab;
  setActiveTab: (tab: ExamResultTab) => void;
  examsCount: number;
}

export const ExamPortalHeader: React.FC<ExamPortalHeaderProps> = ({
  isMadrasa,
  activeTab,
  setActiveTab,
  examsCount,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
    <div>
      <div className="flex items-center gap-2">
        <Award className="w-6 h-6 text-purple-600 dark:text-purple-400" />
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          পরীক্ষা ও ফলাফল মূল্যায়ন ইঞ্জিন (Examination & Result Processing)
        </h2>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
        {isMadrasa
          ? 'নম্বর এন্ট্রি, স্বয়ংক্রিয় গ্রেডিং (A+/ممتاز) ও জিপিএ ক্যালকুলেটর, মেধা তালিকা ও ট্রান্সক্রিপ্ট'
          : 'নম্বর এন্ট্রি, স্বয়ংক্রিয় গ্রেডিং (A+/GPA 5.00) ও জিপিএ ক্যালকুলেটর, মেধা তালিকা ও ট্রান্সক্রিপ্ট'}
      </p>
    </div>

    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-700 rounded-xl overflow-x-auto no-scrollbar max-w-full">
      <button
        onClick={() => setActiveTab('marks_entry')}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
          activeTab === 'marks_entry'
            ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-2xs'
            : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        নম্বর এন্ট্রি শিট
      </button>
      <button
        onClick={() => setActiveTab('tabulation')}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
          activeTab === 'tabulation'
            ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-2xs'
            : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        ট্যাবুলেশন শিট ও মেধাক্রম
      </button>
      <button
        onClick={() => setActiveTab('exams')}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
          activeTab === 'exams'
            ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-2xs'
            : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        পরীক্ষা সিডিউল ({examsCount})
      </button>
      <button
        onClick={() => setActiveTab('seating_plan')}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
          activeTab === 'seating_plan'
            ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 shadow-2xs'
            : 'text-slate-600 dark:text-slate-300'
        }`}
      >
        <Layers className="w-3.5 h-3.5 text-purple-600 shrink-0" />
        <span>সিটিং প্ল্যান ও হল</span>
      </button>
      <button
        onClick={() => setActiveTab('promotion')}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
          activeTab === 'promotion'
            ? 'bg-purple-600 text-white shadow-md font-extrabold'
            : 'text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-slate-800'
        }`}
      >
        <GraduationCap className="w-3.5 h-3.5 shrink-0" />
        <span>প্রমোশন ও রোল ইঞ্জিন</span>
      </button>
      <button
        onClick={() => setActiveTab('ai_remarks')}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
          activeTab === 'ai_remarks'
            ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-md font-extrabold'
            : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        <span>এআই মন্তব্য ও মূল্যায়ন</span>
      </button>
      <button
        onClick={() => setActiveTab('question_generator')}
        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
          activeTab === 'question_generator'
            ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md font-extrabold'
            : 'text-purple-700 dark:text-purple-300 hover:bg-purple-50 dark:hover:bg-slate-800'
        }`}
      >
        <Sparkles className="w-3.5 h-3.5 shrink-0" />
        <span>AI প্রশ্নপত্র জেনারেটর</span>
      </button>
    </div>
  </div>
);

interface UnsavedMarksSwitchModalProps {
  dirtyCount: number;
  isSavingMarks: boolean;
  onCancel: () => void;
  onDiscardAndProceed: () => void;
  onSaveAndProceed: () => void;
}

export const UnsavedMarksSwitchModal: React.FC<UnsavedMarksSwitchModalProps> = ({
  dirtyCount,
  isSavingMarks,
  onCancel,
  onDiscardAndProceed,
  onSaveAndProceed,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
    <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
      <div className="flex items-start gap-3">
        <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </span>
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            অসংরক্ষিত নম্বর রয়েছে ({toBengaliDigits(dirtyCount)} জন শিক্ষার্থী)
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            আপনি এখনো পরিবর্তিত নম্বরগুলো সংরক্ষণ করেননি। অন্য পরীক্ষা, শ্রেণি বা বিষয়ে গেলে অসংরক্ষিত নম্বরগুলো হারিয়ে যাবে।
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          বাতিল
        </button>
        <button
          type="button"
          onClick={onDiscardAndProceed}
          className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-400 border border-rose-200 dark:border-rose-800"
        >
          বাদ দিয়ে এগিয়ে যান
        </button>
        <button
          type="button"
          disabled={isSavingMarks}
          onClick={onSaveAndProceed}
          className="px-4 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-xs disabled:opacity-60"
        >
          {isSavingMarks ? 'সংরক্ষণ হচ্ছে...' : 'আগে সেভ করে যান'}
        </button>
      </div>
    </div>
  </div>
);

interface ExamUnlockReasonModalProps {
  examTitle: string;
  examStatus: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export const ExamUnlockReasonModal: React.FC<ExamUnlockReasonModalProps> = ({
  examTitle,
  examStatus,
  isSubmitting,
  onCancel,
  onConfirm,
}) => {
  const [reason, setReason] = React.useState('');
  const trimmed = reason.trim();
  const isValid = trimmed.length >= 8;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-amber-200 dark:border-amber-800/60 p-5 space-y-4">
        <div className="flex items-start gap-3">
          <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </span>
          <div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              পরীক্ষার ফলাফল আনলক নিশ্চিতকরণ (বাধ্যতামূলক কারণ)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              <strong>{examTitle}</strong> ({examStatus === 'Published' ? 'প্রকাশিত' : 'লকড'}) আনলক করলে পুনরায় নম্বর পরিবর্তন করা যাবে এবং অডিট লগে আপনার নাম ও কারণ স্থায়ীভাবে সংরক্ষিত হবে।
            </p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
            আনলক করার সুনির্দিষ্ট কারণ (ন্যূনতম ৮ অক্ষর) <span className="text-rose-500">*</span>
          </label>
          <textarea
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="যেমন: পুনঃনিরীক্ষণ আবেদনের ভিত্তিতে গণিত ও আরবি বিষয়ের নম্বর সংশোধন।"
            className="w-full p-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-amber-500"
          />
          <div className="flex items-center justify-between mt-1 text-[11px]">
            <span className={isValid ? 'text-emerald-600 font-semibold' : 'text-amber-600 font-medium'}>
              {isValid ? '✓ বৈধ কারণ প্রদান করা হয়েছে' : 'আরও বিস্তারিত কারণ লিখুন (ন্যূনতম ৮ অক্ষর)'}
            </span>
            <span className="font-mono text-slate-400">{trimmed.length}/৮+</span>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={!isValid || isSubmitting}
            onClick={() => onConfirm(trimmed)}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white shadow-xs cursor-pointer"
          >
            {isSubmitting ? 'আনলক হচ্ছে...' : 'কারণসহ আনলক করুন'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface AutoFillConfirmModalProps {
  studentCount: number;
  subjectName: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const AutoFillConfirmModal: React.FC<AutoFillConfirmModalProps> = ({
  studentCount,
  subjectName,
  onCancel,
  onConfirm,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
    <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
      <div className="flex items-start gap-3">
        <span className="p-2 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 shrink-0">
          <AlertTriangle className="w-5 h-5" />
        </span>
        <div>
          <h3 className="font-bold text-sm text-slate-900 dark:text-white">
            নমুনা নম্বর দিয়ে পূরণ করবেন?
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            এতে <strong>{subjectName}</strong> বিষয়ের {toBengaliDigits(studentCount)} জন শিক্ষার্থীর বর্তমান ইনপুট ঘরগুলোতে ডেমো/নমুনা নম্বর বসে যাবে। সংরক্ষণ বাটনে ক্লিক না করা পর্যন্ত ডাটাবেজে পরিবর্তন হবে না।
          </p>
        </div>
      </div>
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
        <button
          type="button"
          onClick={onCancel}
          className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          বাতিল
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs cursor-pointer"
        >
          হ্যাঁ, নমুনা নম্বর লোড করুন
        </button>
      </div>
    </div>
  </div>
);
