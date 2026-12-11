import React, { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { escapeHtmlText, isSafeClientUrl } from '../../../utils/urlSanitizer';

interface PublicNoticesTabProps {
  institution: any;
  notices: any[];
  setSelectedPublicNotice: (notice: any) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PublicNoticesTab: React.FC<PublicNoticesTabProps> = ({
  institution,
  notices,
  setSelectedPublicNotice,
  showToast,
}) => {
  const [publicNoticeCategory, setPublicNoticeCategory] = useState<string>('all');

  const currentInstId = institution?.id || 'inst-001';
  const webNotices = (notices || []).filter(
    (n) =>
      n.is_published !== false &&
      n.published_to_web !== false &&
      n.distribute_to_web !== false &&
      n.is_public !== false &&
      (n.institution_id || 'inst-001') === currentInstId &&
      (publicNoticeCategory === 'all' || n.category === publicNoticeCategory)
  );

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300 font-bangla">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              অফিসিয়াল ডিজিটাল নোটিশ বোর্ড
            </span>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              সর্বশেষ প্রাতিষ্ঠানিক বিজ্ঞপ্তি ও প্রজ্ঞাপন
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {institution.name_bn}-এর সকল একাডেমিক ছুটি, পরীক্ষা, ভর্তি ও জরুরি বিজ্ঞপ্তি সরাসরি এখান থেকে জানুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'সকল নোটিশ' },
              { id: 'Holiday', label: 'ছুটি' },
              { id: 'Exam', label: 'পরীক্ষা' },
              { id: 'Admission', label: 'ভর্তি' },
              { id: 'Academic', label: 'একাডেমিক' },
              { id: 'Urgent', label: 'জরুরি' },
            ].map((c) => (
              <button
                key={c.id}
                onClick={() => setPublicNoticeCategory(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  publicNoticeCategory === c.id
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* Notice Cards Feed */}
        {webNotices.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <FileText className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="font-bold text-sm">এই ক্যাটাগরিতে বর্তমানে কোনো নোটিশ নেই</p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {webNotices.map((n) => (
              <div
                key={n.id}
                className={`p-5 rounded-2xl border transition-all duration-200 hover:shadow-md ${
                  n.is_pinned
                    ? 'border-emerald-500/50 bg-emerald-50/20 dark:bg-emerald-950/20 shadow-xs'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/60'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {n.is_pinned && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300">
                        পিনকৃত নোটিশ
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {n.notice_no || `স্মারক: ${institution.code || 'INST'}/নোটিশ/${institution.current_session || new Date().getFullYear()}`}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100/70 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300">
                      {n.category}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">প্রকাশ: {n.publish_date}</span>
                </div>

                <h3 className="font-bold text-base text-slate-900 dark:text-white mb-2">
                  {n.title_bn || n.title}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed mb-3">
                  {n.content_bn || n.content}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                  <span className="text-[11px] text-slate-500">
                    স্বাক্ষরিত: {n.signed_by || institution.principal_name}
                  </span>

                  <div className="flex items-center gap-2">
                    {n.attachment_name && (
                      <button
                        onClick={() => {
                          if (n.attachment_url) {
                            if (!isSafeClientUrl(n.attachment_url, false)) {
                              showToast('সংযুক্তি লিঙ্কটি নিরাপদ নয়।', 'warning');
                              return;
                            }
                            const a = document.createElement('a');
                            a.href = n.attachment_url;
                            a.download = n.attachment_name;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            showToast(`${n.attachment_name} ডাউনলোড সম্পন্ন হয়েছে।`, 'success');
                            return;
                          }
                          const noticeHtml = `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8"/><title>${escapeHtmlText(n.title_bn || n.title)}</title><style>body{font-family:sans-serif;padding:32px;max-width:750px;margin:0 auto;color:#0f172a;line-height:1.6;}</style></head><body><h2>${escapeHtmlText(institution.name_bn)}</h2><p>${escapeHtmlText(institution.address_bn || institution.address)} | ফোন: ${escapeHtmlText(institution.phone)}</p><hr/><p><strong>স্মারক নং:</strong> ${escapeHtmlText(n.notice_no || '')} | <strong>প্রকাশের তারিখ:</strong> ${escapeHtmlText(n.publish_date)}</p><h3>${escapeHtmlText(n.title_bn || n.title)}</h3><p>${escapeHtmlText(n.content_bn || n.content)}</p><br/><p><strong>স্বাক্ষরিত:</strong> ${escapeHtmlText(n.signed_by || institution.principal_name)}</p></body></html>`;
                          const blob = new Blob([noticeHtml], { type: 'text/html;charset=utf-8' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = n.attachment_name.replace(/\.pdf$/i, '.html');
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          URL.revokeObjectURL(url);
                          showToast(`${n.attachment_name} ডাউনলোড সম্পন্ন হয়েছে।`, 'success');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>সংযুক্তি ডাউনলোড</span>
                      </button>
                    )}
                    <button
                      onClick={() => setSelectedPublicNotice(n)}
                      className="px-4 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>পূর্ণাঙ্গ নোটিশ পড়ুন</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
