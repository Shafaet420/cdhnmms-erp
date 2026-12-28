import React from 'react';
import { ArrowUpRight, Eye, Heart, Lock } from 'lucide-react';
import { UnifiedExamStats } from './unifiedDashboardHelpers';
import {
  calculateCanonicalSubjectGrade,
  filterMarksToActiveCurriculum,
  findSubjectMetaForMark,
  resolveFullMarks,
  resolveHistoricalExamClassId,
  resolveObtainedMarks,
  resolvePassMarks,
} from '../../../utils/examGradingEngine';
import {
  getInvoiceDueAmount,
  isInvoiceCancelledOrRefunded,
  isInvoicePendingVerification,
} from '../../portals/fee-finance/feeFinanceHelpers';

interface UnifiedFinanceResultsNoticesColumnProps {
  activeWorkspaceFilter: 'all' | 'academic' | 'finance' | 'results' | 'notices';
  studentInvoices: any[];
  exams: any[];
  latestExam?: any;
  subjects?: any[];
  studentClassId?: string;
  examStats: UnifiedExamStats;
  studentMarks: any[];
  studentAchievements: any[];
  relevantNotices: any[];
  onOpenGatewayModal: (invoice: any) => void;
  onLikePerformance: (perfId: string) => void;
  onSelectNotice: (notice: any) => void;
  navigateToStudentTab: (tab: any) => void;
}

export const UnifiedFinanceResultsNoticesColumn: React.FC<UnifiedFinanceResultsNoticesColumnProps> = ({
  activeWorkspaceFilter,
  studentInvoices,
  exams,
  latestExam,
  subjects = [],
  studentClassId,
  examStats,
  studentMarks,
  studentAchievements,
  relevantNotices,
  onOpenGatewayModal,
  onLikePerformance,
  onSelectNotice,
  navigateToStudentTab,
}) => {
  const displayExam = latestExam || (exams.length > 0 ? exams[exams.length - 1] : null);
  return (
    <div className="lg:col-span-5 space-y-6">
      {/* SECTION C: FEE INVOICES & INSTANT ONLINE PAYMENT */}
      {(activeWorkspaceFilter === 'all' || activeWorkspaceFilter === 'finance') && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                টিউশন ফি ও অনলাইন পেমেন্ট
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                বকেয়া ফি পরিশোধ ও ভেরিফাইড মানি রসিদ ডাউনলোড
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateToStudentTab('fees')}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>সকল রসিদ</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {studentInvoices.slice(0, 4).map((inv) => {
              const isCancelled = isInvoiceCancelledOrRefunded(inv);
              const isPaid = !isCancelled && inv.status === 'Paid';
              const isPendingVer = !isCancelled && !isPaid && isInvoicePendingVerification(inv);
              const dueAmt = getInvoiceDueAmount(inv);
              const statusLabel = isCancelled
                ? inv.status === 'Refunded'
                  ? 'রিফান্ডেড'
                  : 'বাতিল'
                : isPaid
                ? 'পরিশোধিত'
                : isPendingVer
                ? 'যাচাইাধীন'
                : inv.status === 'Partial'
                ? 'আংশিক পরিশোধিত'
                : 'বকেয়া';
              return (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {inv.month || 'মাসিক টিউশন ফি'}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                      <span>#{inv.invoice_no}</span>
                      <span aria-hidden="true">·</span>
                      <span>{statusLabel}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-sm font-black font-mono tabular-nums text-slate-900 dark:text-white">
                      ৳{Number(isPaid || isCancelled ? inv.total_amount || 0 : dueAmt).toLocaleString('bn-BD')}
                    </span>
                    {isCancelled ? (
                      <span className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 text-xs font-bold whitespace-nowrap">
                        {statusLabel}
                      </span>
                    ) : isPaid ? (
                      <button
                        type="button"
                        onClick={() => navigateToStudentTab('fees')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        রসিদ
                      </button>
                    ) : isPendingVer ? (
                      <button
                        type="button"
                        onClick={() => navigateToStudentTab('fees')}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        যাচাইাধীন
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenGatewayModal(inv)}
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors cursor-pointer whitespace-nowrap"
                      >
                        পেমেন্ট করুন
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION D: LATEST EXAM SUBJECT BREAKDOWN & ACHIEVEMENTS */}
      {(activeWorkspaceFilter === 'all' || activeWorkspaceFilter === 'results') && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                বিষয়ভিত্তিক ফলাফল ও মূল্যায়ন
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {displayExam
                  ? `${displayExam?.title_bn || displayExam?.title || displayExam?.exam_name || 'প্রকাশিত পরীক্ষা'} — GPA ${examStats.gpa} (${examStats.grade})`
                  : 'অপেক্ষমাণ — চূড়ান্ত ফলাফল প্রকাশের পর প্রদর্শিত হবে'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateToStudentTab('results')}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>মার্কশিট দেখুন</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(() => {
            const effectiveClassId = studentClassId || resolveHistoricalExamClassId(studentMarks);
            const activeStudentMarks = filterMarksToActiveCurriculum(
              studentMarks,
              subjects,
              effectiveClassId || undefined
            );
            return activeStudentMarks.length > 0 ? (
            <div className="space-y-3">
              {activeStudentMarks.slice(0, 5).map((mk, idx) => {
                const subMeta = findSubjectMetaForMark(mk, subjects, effectiveClassId || undefined);
                const fullMarks = resolveFullMarks(subMeta, mk, 100);
                const passMarks = resolvePassMarks(fullMarks, subMeta?.pass_marks, mk.pass_marks);
                const obtained = resolveObtainedMarks(mk);
                const evaluated = calculateCanonicalSubjectGrade({
                  obtained,
                  fullMarks,
                  passMarks,
                  isAbsent: Boolean(mk.is_absent),
                });
                const grade = evaluated.letter || mk.grade || evaluated.grade;
                const pctWidth = fullMarks > 0 ? Math.min(100, Math.max(0, Math.round((obtained / fullMarks) * 100))) : 0;
                return (
                  <div key={mk.id || idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {subMeta?.name_bn || subMeta?.name_en || mk.subject_name || `বিষয় #${idx + 1}`}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {mk.is_absent ? 'অনুপস্থিত (F)' : `${obtained}/${fullMarks} (${grade})`}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${!evaluated.isPassed ? 'bg-rose-500' : 'bg-indigo-600 dark:bg-indigo-500'}`}
                        style={{ width: `${pctWidth}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-dashed border-slate-200 dark:border-slate-700 text-center space-y-2">
              <div className="w-10 h-10 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <Lock className="w-4 h-4" />
              </div>
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                এখনো কোনো প্রকাশিত পরীক্ষার নম্বর পাওয়া যায়নি
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                প্রতিষ্ঠান কর্তৃপক্ষ পরীক্ষার ফলাফল চূড়ান্তভাবে প্রকাশ (Publish) করলে বিষয়ভিত্তিক নম্বর ও জিপিএ এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।
              </p>
            </div>
          );
          })()}

          {/* Student Achievements Preview */}
          {studentAchievements.length > 0 && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  সহশিক্ষা ও প্রতিভা অর্জন
                </span>
                <button
                  type="button"
                  onClick={() => navigateToStudentTab('performance')}
                  className="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                >
                  সব দেখুন
                </button>
              </div>
              {studentAchievements.slice(0, 2).map((perf) => (
                <div
                  key={perf.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {perf.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {perf.category} · বিচারক স্কোর: {perf.score || 95}/100
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLikePerformance(perf.id)}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-mono tabular-nums font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Heart className="w-3.5 h-3.5 fill-current" />
                    <span>{perf.likes_count || 12}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION E: OFFICIAL READ-ONLY NOTICE RADAR */}
      {(activeWorkspaceFilter === 'all' || activeWorkspaceFilter === 'notices') && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                নোটিশ বোর্ড ও জরুরি বিজ্ঞপ্তি
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                প্রতিষ্ঠান কর্তৃপক্ষ থেকে প্রকাশিত সর্বশেষ অফিশিয়াল নোটিশ
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateToStudentTab('notices')}
              className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>সকল নোটিশ</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {relevantNotices.map((nt) => (
              <div
                key={nt.id}
                className="p-3.5 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>{nt.category || 'সাধারণ বিজ্ঞপ্তি'}</span>
                  <span className="font-mono tabular-nums">{nt.publish_date}</span>
                </div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                  {nt.title_bn || nt.title}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                  {nt.content_bn || nt.content}
                </p>
                <div className="pt-1 flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-mono truncate max-w-[180px]">
                    {nt.notice_no || 'অফিশিয়াল বিজ্ঞপ্তি'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectNotice(nt)}
                    className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>বিস্তারিত পড়ুন</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
