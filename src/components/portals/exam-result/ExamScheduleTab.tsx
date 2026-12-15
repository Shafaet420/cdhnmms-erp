import React from 'react';
import {
  CheckCircle2,
  Clock,
  Edit2,
  GraduationCap,
  Lock,
  Plus,
  Sliders,
  Trash2,
} from 'lucide-react';
import { ExamResultTab } from './examResultHelpers';

interface ExamScheduleTabProps {
  institution: any;
  exams: any[];
  setCurrentView: (view: any) => void;
  setSelectedExamId: (id: string) => void;
  setActiveTab: (tab: ExamResultTab) => void;
  onOpenAddExamModal: () => void;
  onOpenEditExam: (exam: any) => void;
  lockExamResults: (id: string) => void;
  unlockExamResults: (id: string) => void;
  approveAndPublishResults: (id: string) => void;
  deleteExam: (id: string) => Promise<any> | void;
  canManageExamsAndLock: boolean;
  canPublishUnlockDeletePromote: boolean;
}

export const ExamScheduleTab: React.FC<ExamScheduleTabProps> = ({
  institution,
  exams,
  setCurrentView,
  setSelectedExamId,
  setActiveTab,
  onOpenAddExamModal,
  onOpenEditExam,
  lockExamResults,
  unlockExamResults,
  approveAndPublishResults,
  deleteExam,
  canManageExamsAndLock,
  canPublishUnlockDeletePromote,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<string | null>(null);
  const [deletingExamId, setDeletingExamId] = React.useState<string | null>(null);

  return (
    <div className="space-y-4">
      {/* Semester Engine Control Bar */}
      <div className="p-5 bg-gradient-to-r from-purple-50 via-slate-50 to-indigo-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 rounded-2xl border border-purple-200/80 dark:border-slate-700 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-purple-600 text-white shadow-xs">
                <GraduationCap className="w-5 h-5" />
              </span>
              <div>
                <h3 className="font-bold text-sm sm:text-base text-slate-900 dark:text-white flex items-center gap-2">
                  <span>সেমিস্টার মোড ও পরীক্ষা নিয়ন্ত্রণ ইঞ্জিন</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-200">
                    {institution?.semester_mode === '4-semester'
                      ? '৪ সেমিস্টার মোড (১ম, ২য়, ৩য় ও ৪র্থ সেমিস্টার)'
                      : institution?.semester_mode === '3-semester'
                      ? '৩ সেমিস্টার মোড (১ম, ২য় ও বার্ষিক)'
                      : '২ সেমিস্টার মোড (অর্ধ-বার্ষিক ও বার্ষিক)'}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  সেশন: {institution?.current_session || new Date().getFullYear()} • মোট পরীক্ষা: {exams.length}টি • সেটিংস ও রেজাল্ট মডিউলের সাথে সরাসরি সংযুক্ত
                </p>
              </div>
            </div>
          </div>

          {/* Institutional Settings Linked Indicator & Action */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 p-1.5 px-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="text-slate-500 dark:text-slate-400 font-medium">সক্রিয় সেমিস্টার ইঞ্জিন:</span>
              <span className="font-extrabold text-purple-700 dark:text-purple-300">
                {institution?.semester_mode === '4-semester'
                  ? '৪ সেমিস্টার মোড'
                  : institution?.semester_mode === '3-semester'
                  ? '৩ সেমিস্টার মোড'
                  : '২ সেমিস্টার মোড'}
              </span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md flex items-center gap-1 border border-slate-200/60 dark:border-slate-700/60">
                <Lock className="w-2.5 h-2.5 text-purple-600" />
                <span>লকড (শুধুমাত্র সেটিংস হতে পরিবর্তনযোগ্য)</span>
              </span>
              <button
                type="button"
                onClick={() => setCurrentView('settings')}
                className="ml-1 px-2.5 py-1 bg-purple-50 hover:bg-purple-100 active:scale-95 text-purple-700 dark:bg-purple-950 dark:text-purple-300 font-bold rounded-lg text-[11px] flex items-center gap-1 border border-purple-200 dark:border-purple-800 transition-all cursor-pointer"
                title="সেটিংস পরিবর্তন করতে 'সেটিংস ও হোয়াইট-লেবেল ইঞ্জিন'-এ যান"
              >
                <Sliders className="w-3 h-3" />
                <span>সেটিংস ও হোয়াইট লেবেল ইঞ্জিনে যান</span>
              </button>
            </div>

            {canManageExamsAndLock && (
              <button
                type="button"
                onClick={onOpenAddExamModal}
                className="px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>নতুন পরীক্ষা</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Exams List Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-xs text-left">
          <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700 uppercase tracking-wider text-[11px]">
            <tr>
              <th className="p-3.5">পরীক্ষার শিরোনাম</th>
              <th className="p-3.5 text-center">সেশন</th>
              <th className="p-3.5 text-center">টার্ম / ক্যাটাগরি</th>
              <th className="p-3.5 text-center">সময়সূচি (তারিখ)</th>
              <th className="p-3.5 text-center">ফলাফল স্ট্যাটাস</th>
              <th className="p-3.5 text-center">অধ্যক্ষের অনুমোদন</th>
              <th className="p-3.5 text-right">কার্যক্রম</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {exams.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-slate-400 text-xs">
                  কোনো পরীক্ষা এখনো যুক্ত করা হয়নি। উপরের &apos;নতুন পরীক্ষা&apos; বাটনে ক্লিক করে নতুন পরীক্ষা তৈরি করুন।
                </td>
              </tr>
            ) : exams.map((ex) => (
              <tr key={ex.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors">
                <td className="p-3.5">
                  <div className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">
                    {ex.title_bn || ex.title}
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">{ex.title}</div>
                </td>
                <td className="p-3.5 text-center font-mono font-bold text-slate-700 dark:text-slate-300">
                  {ex.academic_session}
                </td>
                <td className="p-3.5 text-center">
                  <span className="px-2 py-0.5 rounded-full font-mono text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                    {ex.exam_type}
                  </span>
                </td>
                <td className="p-3.5 text-center font-mono text-[11px] text-slate-600 dark:text-slate-300">
                  {ex.start_date && ex.end_date
                    ? `${ex.start_date} - ${ex.end_date}`
                    : ex.start_date || ex.end_date || 'নির্ধারিত নয়'}
                </td>
                <td className="p-3.5 text-center">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      ex.status === 'Published'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : ex.status === 'Marks Locked'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                    }`}
                  >
                    {ex.status}
                  </span>
                </td>
                <td className="p-3.5 text-center">
                  {ex.approved_by_principal ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" /> অনুমোদিত
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-2 py-0.5 rounded-full border border-amber-200">
                      <Clock className="w-3 h-3" /> অপেক্ষমান
                    </span>
                  )}
                </td>
                <td className="p-3.5 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExamId(ex.id);
                      setActiveTab('marks_entry');
                    }}
                    className="px-2.5 py-1 bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 hover:bg-purple-100 rounded-lg text-xs font-bold border border-purple-200"
                    title="এই পরীক্ষার নম্বর এন্ট্রি করুন"
                  >
                    নম্বর এন্ট্রি
                  </button>

                  {(ex.status === 'Marks Locked' || ex.status === 'Published') && canPublishUnlockDeletePromote && (
                    <button
                      type="button"
                      onClick={() => unlockExamResults(ex.id)}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-xs font-bold cursor-pointer"
                      title="বাধ্যতামূলক কারণসহ নম্বর এন্ট্রি পুনরায় আনলক করুন"
                    >
                      আনলক
                    </button>
                  )}

                  {ex.status !== 'Marks Locked' && ex.status !== 'Published' && canManageExamsAndLock && (
                    <button
                      type="button"
                      onClick={() => lockExamResults(ex.id)}
                      className="px-2.5 py-1 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded-lg text-xs font-bold border border-amber-200 cursor-pointer"
                      title="নম্বর এন্ট্রি লক করুন (পরীক্ষা নিয়ন্ত্রক)"
                    >
                      লক করুন
                    </button>
                  )}

                  {!ex.approved_by_principal && canPublishUnlockDeletePromote && (
                    <button
                      type="button"
                      onClick={() => approveAndPublishResults(ex.id)}
                      className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer"
                      title="অধ্যক্ষ কর্তৃক ফলাফল অনুমোদন ও প্রকাশ করুন"
                    >
                      অনুমোদন
                    </button>
                  )}

                  {canManageExamsAndLock && (
                    <button
                      type="button"
                      onClick={() => onOpenEditExam(ex)}
                      className="p-1 text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                      title="পরীক্ষার সময়সূচি ও তথ্য সম্পাদনা করুন"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {canPublishUnlockDeletePromote && (
                    confirmDeleteId === ex.id ? (
                      <span className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingExamId === ex.id}
                          onClick={async () => {
                            if (deletingExamId) return;
                            setDeletingExamId(ex.id);
                            try {
                              await deleteExam(ex.id);
                            } finally {
                              setDeletingExamId(null);
                              setConfirmDeleteId(null);
                            }
                          }}
                          className="px-2 py-1 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          {deletingExamId === ex.id ? 'মুছছে...' : 'নিশ্চিত?'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingExamId === ex.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 bg-slate-100 dark:bg-slate-700 disabled:opacity-50 text-slate-600 dark:text-slate-300 rounded-lg text-[11px] font-bold cursor-pointer"
                        >
                          না
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ex.id)}
                        className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-slate-700 rounded-lg cursor-pointer"
                        title="পরীক্ষা মুছুন (শুধুমাত্র অধ্যক্ষ/অ্যাডমিন)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
};
