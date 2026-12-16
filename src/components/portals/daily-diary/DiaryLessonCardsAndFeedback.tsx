import React from 'react';
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Home,
  MessageSquare,
  PenTool,
  User,
  CheckSquare,
  Square,
  Bookmark,
  Award,
  AlertTriangle,
  Trash2,
} from 'lucide-react';
import { DailyDiaryItem, Student } from '../../../types';
import { formatBengaliDateLabel } from './dailyDiaryHelpers';

interface DiaryLessonCardsAndFeedbackProps {
  dateDiaries: DailyDiaryItem[];
  classStudents?: Student[];
  primaryDate: string;
  secondaryDate: string;
  allGuardianSigned: boolean;
  canStudentOrGuardianInteract: boolean;
  canSignAsGuardian?: boolean;
  canAddOrEditDiary: boolean;
  isStudentMode: boolean;
  activeStudentKey?: string;
  isDiaryCompletedForStudent: (d: DailyDiaryItem) => boolean;
  getDiarySignatureForStudent: (d: DailyDiaryItem) => {
    guardian_signed: boolean;
    guardian_remarks?: string;
  };
  handleSetToday: () => void;
  handleBatchSign: () => void;
  toggleDiaryHomeworkStatus: (diaryId: string, isCompleted: boolean, studentKey?: string) => void;
  signDiaryAsGuardian: (diaryId: string, remarks?: string, studentKey?: string) => void;
  deleteDailyDiary: (diaryId: string) => void;
  guardianNoteInput: string;
  setGuardianNoteInput: (val: string) => void;
}

export const DiaryLessonCardsAndFeedback: React.FC<DiaryLessonCardsAndFeedbackProps> = ({
  dateDiaries,
  classStudents = [],
  primaryDate,
  secondaryDate,
  allGuardianSigned,
  canStudentOrGuardianInteract,
  canSignAsGuardian = canStudentOrGuardianInteract,
  canAddOrEditDiary,
  isStudentMode,
  activeStudentKey,
  isDiaryCompletedForStudent,
  getDiarySignatureForStudent,
  handleSetToday,
  handleBatchSign,
  toggleDiaryHomeworkStatus,
  signDiaryAsGuardian,
  deleteDailyDiary,
  guardianNoteInput,
  setGuardianNoteInput,
}) => {
  return (
    <>
      {/* 4. SUBJECT-WISE DAILY LESSON CARDS */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <span>আজকের পঠিত পাঠ ও বাড়ির কাজের তালিকা</span>
            <span className="text-xs font-normal text-slate-400">({dateDiaries.length} টি পাঠ)</span>
          </h4>

          {/* Quick All-Complete or Batch Sign */}
          <div className="flex items-center gap-2">
            {!allGuardianSigned && dateDiaries.length > 0 && canSignAsGuardian && (
              <button
                onClick={handleBatchSign}
                className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-xl border border-emerald-200 dark:border-emerald-800/60 transition-colors flex items-center gap-1.5"
              >
                <PenTool size={13} />
                <span>আজকের সকল পাঠ এক ক্লিকে স্বাক্ষর করুন</span>
              </button>
            )}
          </div>
        </div>

        {dateDiaries.length === 0 ? (
          <div className="bg-white dark:bg-slate-800 p-12 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 space-y-3">
            <BookOpen size={36} className="mx-auto text-slate-300 dark:text-slate-600" />
            <div className="space-y-1">
              <h5 className="font-bold text-slate-700 dark:text-slate-200 text-sm">
                এই তারিখের জন্য কোনো পাঠ এন্ট্রি পাওয়া যায়নি
              </h5>
              <p className="text-xs text-slate-400">
                তারিখ নির্বাচন থেকে {formatBengaliDateLabel(primaryDate)} (আজ) অথবা {formatBengaliDateLabel(secondaryDate)} নির্বাচন করুন, অথবা নতুন পাঠ যোগ করুন।
              </p>
            </div>
            <button
              onClick={handleSetToday}
              className="px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold inline-flex items-center gap-1.5 shadow-xs"
            >
              <Calendar size={14} />
              আজকের পাঠ দেখুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4">
            {dateDiaries.map((diary, index) => {
              const isCompleted = isDiaryCompletedForStudent(diary);
              const sigInfo = getDiarySignatureForStudent(diary);

              return (
                <div
                  key={diary.id}
                  className={`bg-white dark:bg-slate-800 rounded-2xl border transition-all duration-200 overflow-hidden shadow-2xs hover:shadow-sm ${
                    isCompleted
                      ? 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/10'
                      : diary.urgency === 'important' || diary.urgency === 'exam_prep'
                      ? 'border-amber-300 dark:border-amber-800/80'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {/* Card Header Bar */}
                  <div className="p-4 bg-slate-50/80 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-7 h-7 rounded-lg bg-emerald-700 text-white text-xs font-bold flex items-center justify-center shadow-2xs">
                        {diary.period_no || index + 1}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h5 className="font-bold text-base text-slate-900 dark:text-white">
                            {diary.subject_name}
                          </h5>
                          {diary.subject_code && (
                            <span className="px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-700 text-[10px] font-mono font-bold text-slate-700 dark:text-slate-300">
                              {diary.subject_code}
                            </span>
                          )}
                          {diary.urgency === 'important' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300 flex items-center gap-1">
                              <AlertTriangle size={10} /> জরুরি
                            </span>
                          )}
                          {diary.urgency === 'exam_prep' && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 dark:bg-rose-900/60 dark:text-rose-300 flex items-center gap-1">
                              <Award size={10} /> মূল্যায়ন প্রস্তুতি
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                          <span className="flex items-center gap-1">
                            <Clock size={12} className="text-slate-400" /> {diary.time_range || 'পিরিয়ড সময় নির্ধারিত'}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1">
                            <User size={12} className="text-slate-400" /> শিক্ষক: <strong className="text-slate-700 dark:text-slate-300">{diary.teacher_name}</strong>
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Interactive Completion Toggle & Teacher Delete Action */}
                    <div className="flex items-center gap-2">
                      <button
                        disabled={!canStudentOrGuardianInteract}
                        onClick={() => {
                          if (!canStudentOrGuardianInteract) return;
                          toggleDiaryHomeworkStatus(diary.id, !isCompleted, activeStudentKey);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                          !canStudentOrGuardianInteract
                            ? 'opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
                            : isCompleted
                            ? 'bg-emerald-700 text-white shadow-2xs hover:bg-emerald-800'
                            : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 hover:border-emerald-500'
                        }`}
                        title={!canStudentOrGuardianInteract ? 'শুধুমাত্র নিজস্ব শ্রেণির হোমওয়ার্ক আপডেট করা যাবে' : isStudentMode ? 'বাড়ির পড়া সম্পন্ন হলে ক্লিক করুন' : 'হোমওয়ার্ক সম্পন্ন স্ট্যাটাস টগল'}
                      >
                        {isCompleted ? (
                          <>
                            <CheckSquare size={14} className="text-emerald-200" />
                            <span>কাজ সম্পন্ন ✓</span>
                          </>
                        ) : (
                          <>
                            <Square size={14} className="text-slate-400" />
                            <span>বাকি আছে</span>
                          </>
                        )}
                      </button>

                      {canAddOrEditDiary && (
                        <button
                          onClick={() => deleteDailyDiary(diary.id)}
                          className="p-1.5 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/40 transition-colors"
                          title="পাঠ এন্ট্রি মুছে ফেলুন"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Card Body: Classwork and Homework in 2 Columns */}
                  <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Left Column: শ্রেণিকক্ষের পাঠ (Classwork) */}
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                        <BookOpen size={15} className="text-emerald-600" />
                        <span>আজ যা পড়ানো হয়েছে (শ্রেণিকক্ষের পাঠ):</span>
                      </div>
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-100 dark:border-slate-700/60 text-xs text-slate-700 dark:text-slate-200 leading-relaxed font-medium whitespace-pre-line min-h-[70px]">
                        {diary.classwork}
                      </div>

                      {diary.reference_page && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <Bookmark size={12} className="text-emerald-600" />
                          <span>পৃষ্ঠা / সূত্র: <strong>{diary.reference_page}</strong></span>
                        </div>
                      )}
                    </div>

                    {/* Right Column: বাড়ির কাজ (Homework) */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400">
                          <Home size={15} className="text-amber-600" />
                          <span>আগামীকালের বাড়ির কাজ (হোমওয়ার্ক):</span>
                        </div>
                        {diary.submission_date && (
                          <span className="text-[10px] text-slate-400 font-mono">
                            জমা: {diary.submission_date}
                          </span>
                        )}
                      </div>
                      <div className="p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 text-xs text-slate-800 dark:text-amber-100 leading-relaxed font-medium whitespace-pre-line min-h-[70px]">
                        {diary.homework}
                      </div>

                      {/* Teacher's Note */}
                      {diary.teacher_note && (
                        <div className="p-2 rounded-lg bg-blue-50/80 dark:bg-blue-950/30 border border-blue-100 dark:border-blue-900/30 text-[11px] text-blue-900 dark:text-blue-200 flex items-start gap-1.5">
                          <span className="font-bold shrink-0">শিক্ষকের নোট:</span>
                          <span>{diary.teacher_note}</span>
                        </div>
                      )}
                    </div>
                  </div>

                    {/* Card Footer: Live Completion Tracker (Teacher/Admin) OR Guardian Signature (Student/Guardian) */}
                    {canAddOrEditDiary ? (
                      (() => {
                        const completedStudents = classStudents.filter((st) => {
                          const byStd = diary.completed_by_students || {};
                          return Boolean(
                            byStd[st.student_id]?.is_completed || byStd[st.id]?.is_completed
                          );
                        });
                        const totalClassCount = classStudents.length;
                        const pct =
                          totalClassCount > 0
                            ? Math.round((completedStudents.length / totalClassCount) * 100)
                            : 0;
                        return (
                          <div className="px-5 py-3 bg-slate-50/60 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-700 space-y-2 text-xs">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                                <CheckCircle2 size={14} className="text-emerald-600" />
                                <span>
                                  শিক্ষার্থী হোমওয়ার্ক সম্পন্ন: {completedStudents.length} / {totalClassCount} জন ({pct}%)
                                </span>
                              </span>
                              <div className="w-32 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                            {completedStudents.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {completedStudents.slice(0, 8).map((st) => (
                                  <span
                                    key={st.id}
                                    className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold"
                                  >
                                    ✓ {st.name_bn} (রোল: {st.roll_no})
                                  </span>
                                ))}
                                {completedStudents.length > 8 && (
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                                    +{completedStudents.length - 8} জন
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <div className="px-5 py-3 bg-slate-50/50 dark:bg-slate-900/40 border-t border-slate-100 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 dark:text-slate-400 font-semibold">অভিভাবকের তদারকি:</span>
                          {sigInfo.guardian_signed ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300 font-bold text-[11px] flex items-center gap-1">
                              <CheckCircle2 size={12} /> স্বাক্ষরিত ও সত্যায়িত
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300 text-[11px]">
                              স্বাক্ষর বাকি
                            </span>
                          )}

                          {sigInfo.guardian_remarks && (
                            <span className="text-slate-600 dark:text-slate-300 italic text-[11px] pl-2 border-l border-slate-200 dark:border-slate-700">
                              &ldquo;{sigInfo.guardian_remarks}&rdquo;
                            </span>
                          )}
                        </div>

                        {!sigInfo.guardian_signed && canSignAsGuardian && (
                          <button
                            onClick={() => signDiaryAsGuardian(diary.id, undefined, activeStudentKey)}
                            className="px-3 py-1 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-400 border border-emerald-300 dark:border-emerald-700 rounded-lg font-bold text-xs transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                          >
                            <PenTool size={12} />
                            <span>অভিভাবকের স্বাক্ষর দিন</span>
                          </button>
                        )}
                      </div>
                    )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. GUARDIAN NOTE & FEEDBACK SECTION */}
      {!canAddOrEditDiary && canSignAsGuardian && dateDiaries.length > 0 && (
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquare size={18} className="text-emerald-600" />
            <h4 className="font-bold text-sm text-slate-900 dark:text-white">
              শ্রেণি শিক্ষকের উদ্দেশ্যে অভিভাবকের নোট বা মন্তব্য
            </h4>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            আজকের পাঠ, হোমওয়ার্ক বা শিক্ষার্থীর কোনো বিশেষ সমস্যা/ছুটি সম্পর্কে শিক্ষকের সাথে যোগাযোগ করতে এখানে নোট লিখুন এবং স্বাক্ষর সম্পন্ন করুন।
          </p>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={guardianNoteInput}
              onChange={(e) => setGuardianNoteInput(e.target.value)}
              placeholder="উদাহরণ: আলহামদুলিল্লাহ, সবগুলো পড়া সম্পন্ন করেছে / গণিতের শেষ অংকটিতে কিছুটা সমস্যা ছিল..."
              className="flex-1 px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <button
              onClick={handleBatchSign}
              className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-xs shrink-0 cursor-pointer"
            >
              <PenTool size={14} />
              <span>মন্তব্যসহ স্বাক্ষর করুন</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
