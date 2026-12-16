import React, { useMemo } from 'react';
import { Bell, CalendarCheck2, Download, Printer } from 'lucide-react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { printElement } from '../../../utils/printUtils';

interface StudentNoticesTabProps {
  notices: any[];
  institution: any;
  isMadrasa: boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

const STUDENT_PORTAL_AUDIENCE_ROLES = new Set([
  'all',
  'public',
  'student',
  'students',
  'guardian',
  'guardians',
  'parent',
  'parents',
]);

export const isNoticeVisibleForStudentPortal = (n: any): boolean => {
  if (!n || n.distribute_to_student_portal === false) return false;
  if (Array.isArray(n.target_roles) && n.target_roles.length > 0) {
    const normalized = n.target_roles.map((r: any) => String(r || '').trim().toLowerCase());
    if (!normalized.some((r: string) => STUDENT_PORTAL_AUDIENCE_ROLES.has(r))) {
      return false;
    }
  }
  return true;
};

export const sortNoticesPinnedNewest = (list: any[]) =>
  [...(list || [])]
    .filter(isNoticeVisibleForStudentPortal)
    .sort((a, b) => {
      if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) {
        return a.is_pinned ? -1 : 1;
      }
      const ta = new Date(a.publish_date || a.created_at || 0).getTime() || 0;
      const tb = new Date(b.publish_date || b.created_at || 0).getTime() || 0;
      return tb - ta;
    });

export const StudentNoticesTab: React.FC<StudentNoticesTabProps> = ({
  notices,
  institution,
  isMadrasa,
  showToast,
}) => {
  const studentNotices = useMemo(() => sortNoticesPinnedNewest(notices), [notices]);

  const handleNoticeAttachmentOrPrint = (n: any) => {
    const safeUrl = isSafeClientUrl(n.attachment_url, false) ? String(n.attachment_url).trim() : '';
    if (safeUrl) {
      const link = document.createElement('a');
      link.href = safeUrl;
      link.download = n.attachment_name || `notice-${n.id || 'file'}`;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`${n.attachment_name || 'সংযুক্ত ফাইল'} ডাউনলোড শুরু হয়েছে।`, 'success');
      return;
    }
    const el = document.getElementById(`student-notice-card-${n.id}`);
    if (el) {
      printElement(el, `Notice - ${n.title_bn || n.title || 'বিজ্ঞপ্তি'}`);
    } else {
      showToast('প্রিন্ট প্রিভিউ প্রস্তুত করা যাচ্ছে না।', 'warning');
    }
  };

  return (
    <div className="space-y-4 animate-in slide-in-from-bottom-2">
      <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold">
            <Bell size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-emerald-950 dark:text-emerald-200">
              অভিভাবক ও শিক্ষার্থী অফিশিয়াল নোটিশ বোর্ড
            </h3>
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              {isMadrasa ? 'মাদ্রাসা কর্তৃপক্ষ' : 'প্রতিষ্ঠান কর্তৃপক্ষ'} কর্তৃক প্রেরিত সকল একাডেমিক, ছুটি, পরীক্ষা ও জরুরি নোটিশ।
            </p>
          </div>
        </div>
      </div>

      {studentNotices.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-200 dark:border-slate-700 text-center text-slate-400">
          <Bell className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
          <p className="font-bold text-sm">বর্তমানে কোনো সক্রিয় নোটিশ নেই</p>
        </div>
      ) : (
        <div className="space-y-3">
          {studentNotices.map((n) => {
            const hasSafeAttachment = isSafeClientUrl(n.attachment_url, false);
            return (
              <div
                key={n.id}
                id={`student-notice-card-${n.id}`}
                className={`p-5 rounded-2xl border bg-white dark:bg-slate-800 transition-all ${
                  n.is_pinned
                    ? 'border-emerald-500 ring-1 ring-emerald-500/20'
                    : n.priority === 'emergency'
                    ? 'border-rose-400 bg-rose-50/10'
                    : 'border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.is_pinned && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                        পিনকৃত
                      </span>
                    )}
                    {n.priority === 'emergency' && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-600 text-white animate-pulse">
                        জরুরি নোটিশ
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {n.notice_no || `${institution?.code || 'CDH'}/বিজ্ঞপ্তি/${institution?.current_session || '২০২৬'}`}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      {n.category}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400 font-mono">প্রকাশ: {n.publish_date}</span>
                </div>

                <h4 className="font-bold text-base text-slate-900 dark:text-white mb-2">{n.title_bn || n.title}</h4>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line text-justify mb-3">
                  {n.content_bn || n.content}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-xs">
                  <span className="text-slate-400 text-[11px]">অনুমোদন: {n.signed_by || institution?.principal_name}</span>
                  <button
                    type="button"
                    onClick={() => handleNoticeAttachmentOrPrint(n)}
                    className="no-print px-3 py-1 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded-lg font-bold hover:bg-emerald-100 flex items-center gap-1.5 cursor-pointer"
                  >
                    {hasSafeAttachment ? <Download size={13} /> : <Printer size={13} />}
                    <span>{hasSafeAttachment ? n.attachment_name || 'ফাইল ডাউনলোড' : 'নোটিশ প্রিন্ট / PDF'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface StudentNoticesSidebarWidgetProps {
  notices: any[];
  onOpenNotices: () => void;
}

export const StudentNoticesSidebarWidget: React.FC<StudentNoticesSidebarWidgetProps> = ({
  notices,
  onOpenNotices,
}) => {
  const topNotices = useMemo(() => sortNoticesPinnedNewest(notices).slice(0, 3), [notices]);

  return (
    <div className="space-y-6">
      <div className="bg-emerald-50 dark:bg-emerald-900/10 p-5 rounded-2xl border border-emerald-100 dark:border-emerald-800/30">
        <div className="flex items-center justify-between mb-4">
          <h4 className="font-bold text-emerald-900 dark:text-emerald-400 flex items-center gap-2">
            <CalendarCheck2 size={18} /> প্রাতিষ্ঠানিক নোটিশ
          </h4>
          <button
            type="button"
            onClick={onOpenNotices}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
          >
            সবগুলো →
          </button>
        </div>
        <div className="space-y-3 text-sm">
          {topNotices.length === 0 ? (
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl text-xs text-slate-400 text-center">
              কোনো সাম্প্রতিক নোটিশ নেই।
            </div>
          ) : (
            topNotices.map((n) => (
              <div
                key={n.id}
                onClick={onOpenNotices}
                className="bg-white dark:bg-slate-800 p-3.5 rounded-xl shadow-xs border border-emerald-100 dark:border-slate-700 hover:border-emerald-400 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span
                    className={`text-[10px] font-bold ${
                      n.priority === 'emergency' ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {n.category} • {n.publish_date}
                  </span>
                  {n.priority === 'emergency' && <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>}
                </div>
                <h5 className="font-bold text-xs text-slate-900 dark:text-white leading-snug">{n.title_bn || n.title}</h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {n.content_bn || n.content}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
