import React from 'react';
import { ArrowUpRight, Check, PenTool, ShieldCheck } from 'lucide-react';
import {
  WORKING_DAYS,
  getDiarySignatureForStudent,
  isDiaryCompletedForStudent,
} from './unifiedDashboardHelpers';

interface UnifiedDiaryAndRoutineColumnProps {
  visible: boolean;
  isGuardianMode: boolean;
  studentDiaries: any[];
  activeStudentKey?: string;
  activeStudentId?: string;
  signingDiaryId: string | null;
  setSigningDiaryId: (id: string | null) => void;
  guardianNoteInput: string;
  setGuardianNoteInput: (note: string) => void;
  onToggleHomework: (diaryId: string, isCompleted: boolean) => void;
  onGuardianSignSubmit: (diaryId: string) => void;
  className: string;
  selectedRoutineDay: string;
  setSelectedRoutineDay: (day: string) => void;
  dayRoutines: any[];
  navigateToStudentTab: (tab: any) => void;
}

export const UnifiedDiaryAndRoutineColumn: React.FC<UnifiedDiaryAndRoutineColumnProps> = ({
  visible,
  isGuardianMode,
  studentDiaries,
  activeStudentKey,
  activeStudentId,
  signingDiaryId,
  setSigningDiaryId,
  guardianNoteInput,
  setGuardianNoteInput,
  onToggleHomework,
  onGuardianSignSubmit,
  className,
  selectedRoutineDay,
  setSelectedRoutineDay,
  dayRoutines,
  navigateToStudentTab,
}) => {
  return (
    <div className="lg:col-span-7 space-y-6">
      {visible && (
        <>
      {/* SECTION A: INTERACTIVE DAILY DIARY, HOMEWORK & GUARDIAN DIGITAL SIGNATURE */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              আজকের ডায়েরি, হোমওয়ার্ক ও অভিভাবক স্বাক্ষর
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isGuardianMode
                ? 'সন্তানের প্রতিদিনের ক্লাসওয়ার্ক যাচাই করুন এবং ডিজিটাল স্বাক্ষর প্রদান করুন'
                : 'প্রতিদিনের বাড়ির কাজ সম্পন্ন করে টিক চিহ্ন দাও'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateToStudentTab('diary')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>সকল ডায়েরি</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {studentDiaries.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            আজকের জন্য এখনো কোনো ডায়েরি বা হোমওয়ার্ক যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="space-y-3">
            {studentDiaries.map((diary) => {
              const isCompleted = isDiaryCompletedForStudent(diary, activeStudentKey, activeStudentId);
              const sigInfo = getDiarySignatureForStudent(diary, activeStudentKey, activeStudentId);
              return (
                <div
                  key={diary.id}
                  className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {diary.subject_name}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>শিক্ষক: {diary.teacher_name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{diary.date}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-1">
                        ক্লাসের পাঠ: {diary.classwork}
                      </h4>
                    </div>

                    {/* Interactive Student Completion Toggle */}
                    <button
                      type="button"
                      onClick={() => onToggleHomework(diary.id, !isCompleted)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{isCompleted ? 'হোমওয়ার্ক সম্পন্ন' : 'সম্পন্ন চিহ্নিত করুন'}</span>
                    </button>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    <strong className="text-slate-800 dark:text-slate-200">বাড়ির কাজ (Homework):</strong>{' '}
                    {diary.homework}
                  </p>

                  {/* Guardian Signature Row */}
                  <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    {sigInfo.guardian_signed ? (
                      <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>
                          অভিভাবক কর্তৃক স্বাক্ষরিত ({sigInfo.guardian_remarks || 'যাচাইকৃত'})
                        </span>
                      </div>
                    ) : signingDiaryId === diary.id ? (
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full">
                        <input
                          type="text"
                          value={guardianNoteInput}
                          onChange={(e) => setGuardianNoteInput(e.target.value)}
                          placeholder="অভিভাবকের মন্তব্য (ঐচ্ছিক, যেমন: বাড়িতে পড়া সম্পন্ন করেছে)..."
                          className="flex-1 px-3 py-1.5 rounded-lg text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 outline-none focus:border-emerald-500"
                        />
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onGuardianSignSubmit(diary.id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            স্বাক্ষর নিশ্চিত করুন
                          </button>
                          <button
                            type="button"
                            onClick={() => setSigningDiaryId(null)}
                            className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                          >
                            বাতিল
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between w-full gap-2">
                        <span className="text-xs text-amber-600 dark:text-amber-400">
                          অভিভাবকের স্বাক্ষর বাকি রয়েছে
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSigningDiaryId(diary.id);
                            setGuardianNoteInput('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          <span>অভিভাবক স্বাক্ষর দিন</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION B: 6-DAY WORKING WEEK CLASS ROUTINE (শনিবার - বৃহস্পতিবার) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              সাপ্তাহিক ক্লাস ও দারস রুটিন ({className})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              সপ্তাহের ৬ কার্যদিবসের (শনিবার – বৃহস্পতিবার) নির্ধারিত সময়সূচি
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateToStudentTab('routine')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <span>রুটিন প্রিন্ট</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 6-Day Selector */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {WORKING_DAYS.map((day) => (
            <button
              key={day}
              type="button"
              onClick={() => setSelectedRoutineDay(day)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                selectedRoutineDay === day
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {day}
            </button>
          ))}
        </div>

        {/* Routine Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3">সময়</th>
                <th className="py-2.5 px-3">বিষয় / কিতাব</th>
                <th className="py-2.5 px-3">শিক্ষক / উস্তাদ</th>
                <th className="py-2.5 px-3 text-right">কক্ষ নং</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
              {dayRoutines.map((rt, idx) => (
                <tr
                  key={rt.id || idx}
                  className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-3 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {rt.start_time} - {rt.end_time}
                  </td>
                  <td className="py-3 px-3 font-bold text-slate-900 dark:text-white">
                    {rt.subject_name}
                  </td>
                  <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                    {rt.teacher_name}
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {rt.room_no || '১০১'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
