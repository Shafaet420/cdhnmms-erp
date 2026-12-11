import React, { useMemo } from 'react';
import { CMSNotice, Institution } from '../../../types';
import { Bell, Download, Printer } from 'lucide-react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { printElement } from '../../../utils/printUtils';

interface TeacherNoticesTabProps {
  notices: CMSNotice[];
  institution: Institution;
  isMadrasa: boolean;
  showToast: (msg: string, type?: any) => void;
}

export const TeacherNoticesTab: React.FC<TeacherNoticesTabProps> = ({
  notices,
  institution,
  isMadrasa,
  showToast,
}) => {
  const teacherNotices = useMemo(() => {
    return (notices || [])
      .filter((n) => n.distribute_to_teacher_portal !== false)
      .sort((a, b) => {
        if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) {
          return a.is_pinned ? -1 : 1;
        }
        return String(b.publish_date || '').localeCompare(String(a.publish_date || ''));
      });
  }, [notices]);

  const handleDownloadOrPrintNotice = (notice: CMSNotice) => {
    const rawUrl = String(notice.attachment_url || '').trim();
    if (rawUrl && isSafeClientUrl(rawUrl, false)) {
      const link = document.createElement('a');
      link.href = rawUrl;
      link.download = notice.attachment_name || `${notice.title_bn || notice.title || 'notice'}`;
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`${notice.attachment_name || 'নোটিশ ফাইল'} ডাউনলোড শুরু হয়েছে।`, 'success');
      return;
    }

    const cardEl = document.getElementById(`teacher-notice-card-${notice.id}`);
    if (cardEl) {
      printElement(cardEl, `${notice.title_bn || notice.title || 'নোটিশ'} - ${institution.name_bn}`);
      return;
    }
    showToast('নোটিশটি প্রিন্ট করার জন্য প্রস্তুত নয়।', 'warning');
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
              শিক্ষক ও স্টাফ প্রাতিষ্ঠানিক নোটিশ বোর্ড
            </h3>
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              {isMadrasa ? 'মুহতামিম / প্রধান প্রশাসন' : 'অধ্যক্ষ / প্রধান প্রশাসন'} কর্তৃক শিক্ষকবৃন্দের জন্য জারিকৃত নোটিশ ও প্রজ্ঞাপনসমূহ।
            </p>
          </div>
        </div>
      </div>

      {teacherNotices.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 p-8 rounded-2xl border border-slate-200 dark:border-slate-700 text-center text-slate-400">
          <Bell className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
          <p className="font-bold text-sm">শিক্ষকদের জন্য বর্তমানে কোনো সক্রিয় নোটিশ নেই</p>
        </div>
      ) : (
        <div className="space-y-3">
          {teacherNotices.map((n) => {
            const hasSafeAttachment = Boolean(
              n.attachment_url && isSafeClientUrl(n.attachment_url, false)
            );
            return (
              <div
                key={n.id}
                id={`teacher-notice-card-${n.id}`}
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
                        পিনকৃত নোটিশ
                      </span>
                    )}
                    {n.priority === 'emergency' && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-600 text-white animate-pulse">
                        জরুরি নোটিশ
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                      {n.notice_no || `${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || '২০২৬'}`}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      {n.category}
                    </span>
                  </div>
                  <span className="text-xs text-slate-400 font-mono">
                    প্রকাশ: {n.publish_date}
                  </span>
                </div>

                <h4 className="font-bold text-base text-slate-900 dark:text-white mb-2">
                  {n.title_bn || n.title}
                </h4>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line text-justify mb-3">
                  {n.content_bn || n.content}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-xs">
                  <span className="text-slate-400 text-[11px]">
                    অনুমোদন: {n.signed_by || institution.principal_name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDownloadOrPrintNotice(n)}
                    className="px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 rounded-lg font-bold hover:bg-emerald-100 flex items-center gap-1.5 cursor-pointer no-print"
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
