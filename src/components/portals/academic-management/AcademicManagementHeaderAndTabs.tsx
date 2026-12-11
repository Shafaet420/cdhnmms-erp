import React from 'react';
import { BookOpen, Clock, GraduationCap, Sparkles } from 'lucide-react';
import { AcademicManagementTab } from './useAcademicManagementState';

interface AcademicManagementHeaderAndTabsProps {
  institution: any;
  activeTab: AcademicManagementTab;
  setActiveTab: (tab: AcademicManagementTab) => void;
  routinesCount: number;
  departmentsCount: number;
  classesCount: number;
  subjectsCount: number;
  syllabusCount: number;
  dailyDiariesCount: number;
}

export const AcademicManagementHeaderAndTabs: React.FC<AcademicManagementHeaderAndTabsProps> = ({
  institution,
  activeTab,
  setActiveTab,
  routinesCount,
  departmentsCount,
  classesCount,
  subjectsCount,
  syllabusCount,
  dailyDiariesCount,
}) => {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
      <div>
        <div className="flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            একাডেমিক সেটআপ ও ডায়নামিক ক্লাস রুটিন
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
          <span>বিভাগ, শ্রেণি, শাখা ও কেন্দ্রীয় সাপ্তাহিক ক্লাস রুটিন ইঞ্জিন</span>
          <span className="inline-flex items-center gap-1 font-bold text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200">
            <GraduationCap className="w-3 h-3" />
            {institution.semester_mode === '2-semester'
              ? '২ সেমিস্টার মোড (অর্ধ-বার্ষিক ও বার্ষিক)'
              : institution.semester_mode === '4-semester'
              ? '৪ সেমিস্টার মোড (১ম, ২য়, ৩য় ও ৪র্থ সেমিস্টার)'
              : '৩ সেমিস্টার মোড (১ম, ২য় ও বার্ষিক)'}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap p-1 bg-slate-100 dark:bg-slate-700 rounded-xl gap-1">
        <button
          onClick={() => setActiveTab('routine')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
            activeTab === 'routine'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>ক্লাস রুটিন ({routinesCount})</span>
        </button>
        <button
          onClick={() => setActiveTab('departments')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            activeTab === 'departments'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          বিভাগসমূহ ({departmentsCount})
        </button>
        <button
          onClick={() => setActiveTab('classes')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            activeTab === 'classes'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          শ্রেণি ও শাখা ({classesCount})
        </button>
        <button
          onClick={() => setActiveTab('subjects')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
            activeTab === 'subjects'
              ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          পাঠ্য বিষয়াবলী ({subjectsCount})
        </button>
        <button
          onClick={() => setActiveTab('syllabus')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'syllabus'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-xs'
              : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>সিলেবাস ও লেসন প্ল্যান ({syllabusCount})</span>
        </button>
        <button
          onClick={() => setActiveTab('diary')}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'diary'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-xs'
              : 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-slate-800'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>দৈনিক পাঠ ও ডাইরী ({dailyDiariesCount})</span>
        </button>
      </div>
    </div>
  );
};
