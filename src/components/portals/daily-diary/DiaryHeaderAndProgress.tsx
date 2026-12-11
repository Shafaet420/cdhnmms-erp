import React from 'react';
import {
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  PenTool,
  Plus,
  Printer,
  Sparkles,
  Users,
  Bookmark,
  ChevronDown,
} from 'lucide-react';
import { AcademicClass, Student } from '../../../types';
import { formatBengaliDateLabel, getBengaliWeekday } from './dailyDiaryHelpers';

interface DiaryHeaderAndProgressProps {
  student?: Student;
  classes: AcademicClass[];
  currentClass?: AcademicClass;
  isStudentMode: boolean;
  canAddOrEditDiary: boolean;
  isStudentEnrolledClass: boolean;
  isHifzClass: boolean;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  primaryDate: string;
  secondaryDate: string;
  handleSetToday: () => void;
  handleSetYesterday: () => void;
  onOpenPrintModal: () => void;
  onOpenAddModal: () => void;
  totalTasks: number;
  completedTasks: number;
  completionPercentage: number;
  allGuardianSigned: boolean;
}

export const DiaryHeaderAndProgress: React.FC<DiaryHeaderAndProgressProps> = ({
  student,
  classes,
  currentClass,
  isStudentMode,
  canAddOrEditDiary,
  isStudentEnrolledClass,
  isHifzClass,
  selectedClassId,
  setSelectedClassId,
  selectedDate,
  setSelectedDate,
  primaryDate,
  secondaryDate,
  handleSetToday,
  handleSetYesterday,
  onOpenPrintModal,
  onOpenAddModal,
  totalTasks,
  completedTasks,
  completionPercentage,
  allGuardianSigned,
}) => {
  return (
    <>
      {/* 1. TOP HEADER & CLASS/DATE CONTROLS */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700/80">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 rounded-xl border border-emerald-100 dark:border-emerald-800/50 shadow-2xs">
              <BookOpen size={24} className="stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-lg text-slate-900 dark:text-white">
                  {canAddOrEditDiary ? 'দৈনিক পাঠ ও বাড়ির কাজ এন্ট্রি (Teacher Daily Diary)' : 'দৈনিক পাঠ ও বাড়ির কাজ (Student Daily Diary)'}
                </h3>
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  canAddOrEditDiary
                    ? 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-800 dark:text-indigo-300'
                    : 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300'
                }`}>
                  {canAddOrEditDiary ? 'শিক্ষক এন্ট্রি মোড' : 'তদারকি ও পড়ার খাতা'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {canAddOrEditDiary
                  ? 'শ্রেণিকক্ষে পঠিত পাঠ ও আগামীকালের হোমওয়ার্ক এন্ট্রি করুন এবং শিক্ষার্থীদের জন্য প্রকাশ করুন'
                  : 'শিক্ষক কর্তৃক নির্ধারিত দৈনিক পঠিত পাঠ, আগামীকালের হোমওয়ার্ক ও অভিভাবক তদারকি খাতা'}
              </p>
            </div>
          </div>

          {/* Action buttons: Print & Add */}
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenPrintModal}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-2xs"
              title="দৈনিক ডাইরী প্রিন্ট ও ডাউনলোড"
            >
              <Printer size={15} />
              <span>ডাইরী প্রিন্ট / শিট</span>
            </button>
            {canAddOrEditDiary && (
              <button
                onClick={onOpenAddModal}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-xs"
                title="নতুন পাঠ ও হোমওয়ার্ক যুক্ত করুন"
              >
                <Plus size={15} />
                <span>নতুন পাঠ যোগ</span>
              </button>
            )}
          </div>
        </div>

        {/* Role-specific Notice Banner */}
        {isStudentMode ? (
          <div className="p-3 bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200/60 dark:border-blue-900/40 rounded-xl text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-blue-600 dark:text-blue-400 shrink-0" />
              <span>
                <strong>শিক্ষার্থী ও অভিভাবক নির্দেশিকা:</strong> এই পাঠ ও বাড়ির কাজ শিক্ষক কর্তৃক নির্ধারিত। পড়া শেষ হলে নিচের &quot;কাজ সম্পন্ন ✓&quot; বোতামে ক্লিক করুন এবং অভিভাবকের স্বাক্ষর গ্রহণ করুন।
              </span>
            </div>
            <span className="px-2.5 py-0.5 bg-blue-100 dark:bg-blue-900/60 text-blue-900 dark:text-blue-200 rounded-md font-bold text-[10px] uppercase shrink-0">
              ভিউ ও সম্পন্নকরণ মোড
            </span>
          </div>
        ) : (
          <div className="p-3 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-900/40 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3 shadow-2xs">
            <div className="flex items-center gap-2">
              <BookOpen size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                <strong>শিক্ষক নির্দেশিকা:</strong> শ্রেণি ও বিষয় নির্বাচন করে আজকের শ্রেণি পাঠ ও আগামীকালের বাড়ির কাজ যুক্ত করুন। প্রকাশ করার সাথে সাথে শিক্ষার্থী পোর্টালে তা প্রদর্শিত হবে।
              </span>
            </div>
            <span className="px-2.5 py-0.5 bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 rounded-md font-bold text-[10px] uppercase shrink-0">
              শিক্ষক ইনপুট মোড
            </span>
          </div>
        )}

        {/* Filters: Class Selector & Date Navigation */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Class Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
              <Users size={14} className="text-emerald-600" /> {isStudentMode && student && !canAddOrEditDiary ? 'নির্ধারিত শ্রেণি:' : 'শ্রেণি নির্বাচন:'}
            </span>
            {isStudentMode && student && !canAddOrEditDiary ? (
              <span className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
                <Bookmark size={13} />
                {currentClass?.name_bn || 'শিক্ষার্থীর নিজস্ব শ্রেণি'}
              </span>
            ) : (
              <>
                <div className="relative">
                  <select
                    value={selectedClassId}
                    onChange={(e) => setSelectedClassId(e.target.value)}
                    className="appearance-none pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-2xs"
                  >
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name_bn} {student && cls.id === student.class_id ? '(আমার শ্রেণি)' : ''}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                </div>

                {isStudentEnrolledClass ? (
                  <span className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/60 rounded-lg text-[11px] font-bold inline-flex items-center gap-1">
                    <Bookmark size={12} />
                    শিক্ষার্থীর নিজস্ব শ্রেণি
                  </span>
                ) : student ? (
                  <button
                    onClick={() => setSelectedClassId(student.class_id || classes[0]?.id || 'cls-01')}
                    className="px-2.5 py-1 text-slate-500 hover:text-emerald-600 dark:text-slate-400 text-[11px] font-semibold underline"
                  >
                    আমার শ্রেণিতে ফিরুন
                  </button>
                ) : null}
              </>
            )}
          </div>

          {/* Date Selector Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={handleSetToday}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
                selectedDate === primaryDate
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              <Calendar size={13} />
              <span>সর্বশেষ পাঠ ({formatBengaliDateLabel(primaryDate)})</span>
            </button>
            <button
              onClick={handleSetYesterday}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
                selectedDate === secondaryDate
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              <CalendarDays size={13} />
              <span>পূর্ববর্তী পাঠ ({formatBengaliDateLabel(secondaryDate)})</span>
            </button>

            {/* Custom Date Input */}
            <div className="flex items-center gap-1.5 pl-1">
              <span className="text-xs text-slate-400">তারিখ:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-2.5 py-1 text-xs font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. PROGRESS & METRICS BANNER */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Metric 1: Total Subjects */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/40">
            <BookOpen size={20} />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">মোট নির্ধারিত বিষয়</p>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {totalTasks} <span className="text-xs font-normal text-slate-400">টি বিষয়</span>
            </p>
          </div>
        </div>

        {/* Metric 2: Completed Homework */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-100 dark:border-emerald-900/40">
            <CheckCircle2 size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">হোমওয়ার্ক সম্পন্ন</p>
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{completionPercentage}%</span>
            </div>
            <p className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {completedTasks} / {totalTasks} <span className="text-xs font-normal text-slate-400">টি</span>
            </p>
            {/* Progress bar */}
            <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full mt-1.5 overflow-hidden">
              <div
                className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                style={{ width: `${completionPercentage}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Metric 3: Guardian Signature Status */}
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-3">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border ${
            allGuardianSigned
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 border-emerald-100 dark:border-emerald-900/40'
              : 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 border-amber-100 dark:border-amber-900/40'
          }`}>
            <PenTool size={20} />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">অভিভাবকের স্বাক্ষর</p>
            <p className={`text-xs font-bold mt-1 px-2 py-0.5 rounded-full inline-block ${
              allGuardianSigned
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300'
            }`}>
              {allGuardianSigned ? '✓ সকল বিষয় স্বাক্ষরিত' : 'অপেক্ষমান স্বাক্ষর'}
            </p>
          </div>
        </div>

        {/* Metric 4: Class & Date Badge */}
        <div className="bg-gradient-to-br from-emerald-900 to-emerald-950 p-4 rounded-2xl text-white shadow-2xs flex flex-col justify-center">
          <p className="text-[11px] font-medium text-emerald-200/80">নির্বাচিত ডাইরী সূচি</p>
          <p className="text-sm font-bold text-white truncate mt-0.5">{currentClass?.name_bn}</p>
          <p className="text-xs text-emerald-300 font-mono mt-1">
            {formatBengaliDateLabel(selectedDate)} ({getBengaliWeekday(selectedDate)})
          </p>
        </div>
      </div>

      {/* 3. HIFZ SPECIALIZED NOTICE (IF HIFZ CLASS) */}
      {isHifzClass && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-2xl p-4 flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <strong className="block text-sm font-bold text-amber-950 dark:text-amber-100">
              হিফজুল কুরআন বিভাগ - দৈনিক তিন স্তর বিশিষ্ট রুটিন (সবক, সাবকি, আমুখতা)
            </strong>
            <p>
              পবিত্র কুরআনের হিফজ দৃঢ় করার জন্য শিক্ষার্থীদের প্রতিদিন নতুন সবক, গত কয়েক দিনের সাবকি এবং পেছনের পূর্ণ পারার দাওর (আমুখতা) শোনানো আবশ্যক। বাড়িতে মাগরিব ও ফজরের পর অভিভাবকগণ রিয়াযত তদারকি করবেন।
            </p>
          </div>
        </div>
      )}
    </>
  );
};
