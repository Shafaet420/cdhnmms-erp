import React, { useState } from 'react';
import {
  Megaphone,
  Bell,
  Smartphone,
  CheckCircle2,
  AlertTriangle,
  Pin,
  Printer,
  Trash2,
  Eye,
  Calendar,
} from 'lucide-react';
import { CMSNotice, Institution } from '../../../types';

interface NoticeFeedListProps {
  filteredNotices: CMSNotice[];
  institution: Institution;
  studentsCount: number;
  canManageNotices: boolean;
  openCreateModal: () => void;
  onViewNotice: (notice: CMSNotice) => void;
  onPrintNotice: (notice: CMSNotice) => void;
  onTogglePin: (notice: CMSNotice) => void;
  onDeleteNotice: (noticeId: string) => void;
}

export const NoticeFeedList: React.FC<NoticeFeedListProps> = ({
  filteredNotices,
  institution,
  studentsCount,
  canManageNotices,
  openCreateModal,
  onViewNotice,
  onPrintNotice,
  onTogglePin,
  onDeleteNotice,
}) => {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const formatNoticeDate = (rawDate?: string) => {
    if (!rawDate) return '—';
    const d = new Date(rawDate);
    if (Number.isNaN(d.getTime())) return rawDate;
    return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  return (
    <div className="space-y-4">
      {filteredNotices.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-slate-200 dark:border-slate-700 space-y-3">
          <Megaphone className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-700 dark:text-slate-200">কোনো নোটিশ পাওয়া যায়নি</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            আপনার ফিল্টার অনুযায়ী কোনো নোটিশ খুঁজে পাওয়া যায়নি।
          </p>
          {canManageNotices && (
            <button
              onClick={openCreateModal}
              className="px-4 py-2 bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs hover:bg-emerald-800"
            >
              নতুন নোটিশ পাবলিশ করুন
            </button>
          )}
        </div>
      ) : (
        filteredNotices.map((notice) => {
          const isEmergency = notice.priority === 'emergency';
          const isImportant = notice.priority === 'important';

          return (
            <div
              key={notice.id}
              className={`bg-white dark:bg-slate-800 rounded-2xl p-5 sm:p-6 border transition-all duration-200 hover:shadow-md ${
                notice.is_pinned
                  ? 'border-emerald-500/60 shadow-sm ring-1 ring-emerald-500/20'
                  : isEmergency
                  ? 'border-rose-400/80 bg-rose-50/10'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                {/* Left info */}
                <div className="space-y-2.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {notice.is_pinned && (
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300 flex items-center gap-1 border border-emerald-300 dark:border-emerald-700">
                        <Pin size={11} className="fill-current" /> পিন করা নোটিশ
                      </span>
                    )}

                    {isEmergency && (
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black bg-rose-600 text-white animate-pulse flex items-center gap-1">
                        <AlertTriangle size={11} /> জরুরি নোটিশ
                      </span>
                    )}

                    {isImportant && !isEmergency && (
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-black bg-amber-500 text-slate-950 flex items-center gap-1">
                        গুরুত্বপূর্ণ
                      </span>
                    )}

                    <span className="px-2 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                      {notice.notice_no || `স্মারক: ${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || '২০২৬'}/${notice.id}`}
                    </span>

                    <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {notice.category}
                    </span>

                    <span className="text-xs text-slate-400 flex items-center gap-1 font-medium">
                      <Calendar size={13} />
                      প্রকাশ: {formatNoticeDate(notice.publish_date)}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                    {notice.title_bn || notice.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                    {notice.content_bn || notice.content}
                  </p>

                  {/* Multi-Channel Distribution Status Indicator Bar */}
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-400">পৌঁছেছে:</span>

                    {notice.distribute_to_web !== false ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800/60">
                        <CheckCircle2 size={12} className="text-teal-600" />
                        পাবলিক ওয়েবসাইট
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] text-slate-400 bg-slate-100 dark:bg-slate-800">
                        ওয়েবসাইট বাদ
                      </span>
                    )}

                    {notice.distribute_to_student_portal !== false ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                        <CheckCircle2 size={12} className="text-indigo-600" />
                        শিক্ষার্থী ও অভিভাবক পোর্টাল
                      </span>
                    ) : null}

                    {notice.distribute_to_teacher_portal !== false ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                        <CheckCircle2 size={12} className="text-amber-600" />
                        শিক্ষক প্যানেল
                      </span>
                    ) : null}

                    {notice.send_in_app_notification !== false ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                        <Bell size={11} className="text-emerald-600" />
                        ইন-অ্যাপ পুশ
                      </span>
                    ) : null}

                    {notice.send_sms_alert && Number(notice.sms_sent_count || 0) > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60">
                        <Smartphone size={12} className="text-rose-600" />
                        এসএমএস ব্রডকাস্ট ({Number(notice.sms_sent_count)} টি)
                      </span>
                    ) : null}

                    {notice.signed_by && (
                      <span className="text-[11px] text-slate-400 ml-auto font-mono">
                        স্বাক্ষরকারী: {notice.signed_by}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right Action buttons */}
                <div className="flex lg:flex-col items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-700/80 lg:pl-4">
                  <button
                    onClick={() => onViewNotice(notice)}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors flex items-center gap-1.5 w-full justify-center"
                  >
                    <Eye size={14} />
                    <span>বিস্তারিত</span>
                  </button>

                  <button
                    onClick={() => onPrintNotice(notice)}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-800 dark:text-emerald-300 text-xs font-bold border border-emerald-300 dark:border-emerald-800 transition-colors flex items-center gap-1.5 w-full justify-center"
                  >
                    <Printer size={14} />
                    <span>অফিসিয়াল কপি</span>
                  </button>

                  {canManageNotices && (
                    <>
                      <button
                        onClick={() => onTogglePin(notice)}
                        title={notice.is_pinned ? 'আনপিন করুন' : 'উপরে পিন করুন'}
                        className={`p-2 rounded-xl text-xs font-bold transition-colors ${
                          notice.is_pinned ? 'bg-amber-100 text-amber-800' : 'bg-slate-50 dark:bg-slate-800 text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        <Pin size={15} className={notice.is_pinned ? 'fill-current' : ''} />
                      </button>

                      {confirmDeleteId === notice.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (!canManageNotices) return;
                              onDeleteNotice(notice.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
                          >
                            নিশ্চিত?
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-1.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold cursor-pointer"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(notice.id)}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs transition-colors cursor-pointer"
                          title="মুছে ফেলুন"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}
    </div>
  );
};
