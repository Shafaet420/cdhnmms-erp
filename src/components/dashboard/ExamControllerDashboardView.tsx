import React from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import {
  FileCheck2,
  Sparkles,
  Award,
  Users,
  CalendarCheck2,
  ArrowRight,
  ChevronRight,
  Layers,
  Lock,
  Unlock,
  Plus,
} from 'lucide-react';

import { getExamPermissions } from '../../utils/examRoleGuards';

export const ExamControllerDashboardView: React.FC = () => {
  const { setCurrentView, showToast, institution, currentUserRole, currentUserRoles } = useERP();
  const {
    exams = [],
    examMarks = [],
    seatingPlans = [],
    lockExamResults,
  } = useAcademic();

  const { canManageExamsAndLock: canLock, canPublishUnlockDeletePromote: canUnlock } =
    getExamPermissions(currentUserRole, currentUserRoles);

  const isMadrasa = !institution?.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);

  const activeExams = exams.filter((e) => e.status === 'Ongoing' || e.status === 'Marks Locked');

  const lockedMarksCount = examMarks.filter((m) => m.is_locked).length;
  const totalMarksCount = examMarks.length;

  const handleLockOrNavigate = (exam: any) => {
    if (exam.status === 'Marks Locked' || exam.status === 'Published') {
      if (canUnlock) {
        showToast('ফলাফল আনলক করতে পরীক্ষা পোর্টালে বাধ্যতামূলক কারণ উল্লেখ করুন।', 'info');
        setCurrentView('exams');
      } else {
        showToast('আনলক করার ক্ষমতা শুধুমাত্র অধ্যক্ষ বা প্রতিষ্ঠান অ্যাডমিনের।', 'warning');
      }
      return;
    }
    if (canLock) {
      lockExamResults(exam.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. EXAM COMMAND CENTER METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setCurrentView('exams')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-rose-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <FileCheck2 className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-rose-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">চলমান ও আসন্ন পরীক্ষা</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {exams.length} টি পরীক্ষা
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {activeExams.length > 0 ? `${activeExams.length} টি সেশন চলমান` : 'সব সমাপ্ত'}
            </p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('ai_question_generator')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-purple-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">AI প্রশ্নপত্র ও প্রশ্নব্যাংক</p>
            <p className="text-2xl font-black text-purple-600 dark:text-purple-400 tabular-nums mt-0.5">
              প্রস্তুত
            </p>
            <p className="text-[11px] text-slate-500 mt-1">
              {isMadrasa ? 'NCTB ও তাহফিজ সৃজনশীল প্রশ্ন' : 'NCTB বোর্ড ও সৃজনশীল প্রশ্ন'}
            </p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('exams')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-emerald-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">নম্বর এন্ট্রি ও লক স্ট্যাটাস</p>
            <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
              {lockedMarksCount}/{totalMarksCount} লক
            </p>
            <p className="text-[11px] text-slate-500 mt-1">মার্কস টেম্পারিং প্রটেক্টেড</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('exams')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-blue-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-blue-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">সিট প্ল্যান ও হল বরাদ্দ</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {seatingPlans.length} টি রুম
            </p>
            <p className="text-[11px] text-slate-500 mt-1">বেঞ্চ ভিত্তিক আসন ও প্রবেশপত্র</p>
          </div>
        </div>
      </div>

      {/* 2. EXAM STATUS CARDS & DIRECT ACTIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-rose-600" />
                <span>আসন্ন ও চলমান পরীক্ষার তালিকা</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">পরীক্ষার সময়সূচি, ফলাফল প্রকাশ ও মার্কস শিট</p>
            </div>
            <button
              onClick={() => setCurrentView('exams')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>সকল পরীক্ষা</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/60 mt-2">
            {exams.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                বর্তমানে কোনো পরীক্ষা তালিকাভুক্ত নেই।
              </div>
            ) : (
              exams.map((exam) => (
                <div
                  key={exam.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 flex items-center justify-center font-bold text-xs shrink-0">
                      {exam.title?.charAt(0) || 'প'}
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                        {exam.title_bn || exam.title}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        সেশন: {exam.academic_session} · শুরু: {exam.start_date} · শেষ: {exam.end_date}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {exam.status === 'Marks Locked' || exam.status === 'Published' ? (
                      canUnlock ? (
                        <button
                          onClick={() => handleLockOrNavigate(exam)}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300 hover:bg-amber-200"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>আনলক (কারণসহ)</span>
                        </button>
                      ) : (
                        <span className="px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 bg-slate-100 text-slate-600 dark:bg-slate-700/60 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                          <Lock className="w-3.5 h-3.5 text-amber-600" />
                          <span>{exam.status === 'Published' ? 'প্রকাশিত' : 'লকড (অধ্যক্ষের অপেক্ষায়)'}</span>
                        </span>
                      )
                    ) : canLock ? (
                      <button
                        onClick={() => handleLockOrNavigate(exam)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>মার্কস লক করুন</span>
                      </button>
                    ) : null}
                    <button
                      onClick={() => setCurrentView('exams')}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                    >
                      <span>নম্বর ও ট্যাবুলেশন</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Exam Tools */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <span>পরীক্ষা নিয়ন্ত্রণ টুলস</span>
            </h2>

            <div className="space-y-2.5 mt-3">
              <button
                onClick={() => setCurrentView('ai_question_generator')}
                className="w-full text-left p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/40 hover:border-purple-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-purple-900 dark:text-purple-300">
                    AI দিয়ে প্রশ্নপত্র তৈরি করুন
                  </div>
                  <div className="text-[11px] text-purple-700/70 dark:text-purple-400 mt-0.5">
                    সৃজনশীল ও বহুনির্বাচনী প্রশ্ন
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-purple-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('exams')}
                className="w-full text-left p-3 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/40 hover:border-blue-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-blue-900 dark:text-blue-300">
                    পরীক্ষার হল ও সিট প্ল্যানিং
                  </div>
                  <div className="text-[11px] text-blue-700/70 dark:text-blue-400 mt-0.5">
                    বেঞ্চ নম্বর অনুযায়ী আসন বণ্টন
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-blue-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('documents')}
                className="w-full text-left p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 hover:border-emerald-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    প্রবেশপত্র (Admit Card) ইস্যু
                  </div>
                  <div className="text-[11px] text-emerald-700/70 dark:text-emerald-400 mt-0.5">
                    কিউআর ভেরিফায়েড প্রবেশপত্র
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-emerald-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('exams')}
                className="w-full text-left p-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/40 hover:border-amber-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-300">
                    ট্যাবুলেশন শিট ও মেধা তালিকা
                  </div>
                  <div className="text-[11px] text-amber-700/70 dark:text-amber-400 mt-0.5">
                    গ্রেডিং ও পজিশন শিট প্রিন্ট
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-amber-600 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
