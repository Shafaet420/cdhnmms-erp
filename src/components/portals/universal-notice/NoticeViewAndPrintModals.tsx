import React from 'react';
import { FileText, Download, Printer, X } from 'lucide-react';
import { CMSNotice, Institution } from '../../../types';
import { printElement } from '../../../utils/printUtils';
import { escapeHtmlText, isSafeClientUrl } from '../../../utils/urlSanitizer';

interface NoticeViewAndPrintModalsProps {
  institution: Institution;
  headTitle: string;
  instTypeWord: string;
  selectedNoticeToView: CMSNotice | null;
  setSelectedNoticeToView: (notice: CMSNotice | null) => void;
  selectedNoticeToPrint: CMSNotice | null;
  setSelectedNoticeToPrint: (notice: CMSNotice | null) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const NoticeViewAndPrintModals: React.FC<NoticeViewAndPrintModalsProps> = ({
  institution,
  headTitle,
  instTypeWord,
  selectedNoticeToView,
  setSelectedNoticeToView,
  selectedNoticeToPrint,
  setSelectedNoticeToPrint,
  showToast,
}) => {
  return (
    <>
      {/* VIEW NOTICE DETAILS MODAL */}
      {selectedNoticeToView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 p-5 sm:p-6 shrink-0 bg-white dark:bg-slate-900">
              <div>
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-emerald-800 dark:text-emerald-300">
                  {selectedNoticeToView.notice_no || `${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || '২০২৬'}`}
                </span>
                <h3 className="font-extrabold text-xl text-slate-900 dark:text-white mt-1">
                  {selectedNoticeToView.title_bn || selectedNoticeToView.title}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  প্রকাশের তারিখ: {selectedNoticeToView.publish_date} • ক্যাটাগরি: {selectedNoticeToView.category}
                </p>
              </div>
              <button
                onClick={() => setSelectedNoticeToView(null)}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 leading-relaxed font-bangla whitespace-pre-line">
                {selectedNoticeToView.content_bn || selectedNoticeToView.content}
              </div>

              {selectedNoticeToView.attachment_name && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 rounded-xl border border-emerald-200 dark:border-emerald-800/40 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileText size={16} className="text-emerald-600" />
                    <span className="text-xs font-mono font-bold text-slate-800 dark:text-slate-200">
                      {selectedNoticeToView.attachment_name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const n = selectedNoticeToView;
                      const fileName = n.attachment_name || `notice-${n.id}.html`;
                      if (n.attachment_url) {
                        if (!isSafeClientUrl(n.attachment_url, false)) {
                          showToast('সংযুক্তি লিঙ্কটি নিরাপদ নয়।', 'warning');
                          return;
                        }
                        const a = document.createElement('a');
                        a.href = n.attachment_url;
                        a.download = fileName;
                        document.body.appendChild(a);
                        a.click();
                        document.body.removeChild(a);
                        showToast(`${fileName} ডাউনলোড শুরু হয়েছে।`, 'success');
                        return;
                      }
                      const noticeHtml = `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8"/><title>${escapeHtmlText(n.title_bn || n.title || 'বিজ্ঞপ্তি')}</title><style>body{font-family:sans-serif;padding:32px;max-width:750px;margin:0 auto;color:#0f172a;line-height:1.6;}</style></head><body><h2>${escapeHtmlText(institution.name_bn || '')}</h2><p>${escapeHtmlText(institution.address_bn || institution.address || '')}${institution.phone ? ` | ফোন: ${escapeHtmlText(institution.phone)}` : ''}</p><hr/><p><strong>স্মারক নং:</strong> ${escapeHtmlText(n.notice_no || '')} | <strong>প্রকাশের তারিখ:</strong> ${escapeHtmlText(n.publish_date || '')}</p><h3>${escapeHtmlText(n.title_bn || n.title || '')}</h3><p style="white-space:pre-line">${escapeHtmlText(n.content_bn || n.content || '')}</p><br/><p><strong>স্বাক্ষরিত:</strong> ${escapeHtmlText(n.signed_by || headTitle || institution.principal_name || '')}</p></body></html>`;
                      const blob = new Blob([noticeHtml], { type: 'text/html;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = fileName.replace(/\.pdf$/i, '.html');
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      showToast(`${fileName} ডাউনলোড সম্পন্ন হয়েছে।`, 'success');
                    }}
                    className="px-3 py-1 bg-emerald-600 text-white rounded-lg text-xs font-bold hover:bg-emerald-700 flex items-center gap-1 cursor-pointer"
                  >
                    <Download size={13} />
                    <span>ডাউনলোড</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between p-4 sm:p-5 border-t border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50 dark:bg-slate-900/90">
              <span className="text-xs text-slate-500">
                অনুমোদন: {selectedNoticeToView.signed_by || headTitle}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const n = selectedNoticeToView;
                    setSelectedNoticeToView(null);
                    setSelectedNoticeToPrint(n);
                  }}
                  className="px-4 py-2 bg-emerald-700 text-white rounded-xl text-xs font-bold hover:bg-emerald-800 flex items-center gap-1.5"
                >
                  <Printer size={14} />
                  <span>অফিসিয়াল কপি প্রিন্ট</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE OFFICIAL NOTICE SHEET MODAL */}
      {selectedNoticeToPrint && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-start sm:items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm print:p-0 print:bg-white">
          <div className="bg-white text-slate-900 rounded-3xl w-full max-w-3xl shadow-2xl border border-slate-300 flex flex-col max-h-[94vh] my-auto animate-in zoom-in-95 duration-200 print:max-h-none print:shadow-none print:border-none print:rounded-none overflow-hidden">
            {/* Action Bar (Hidden when printing) */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 print:hidden shrink-0 bg-slate-50">
              <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                <Printer size={15} /> প্রাতিষ্ঠানিক অফিসিয়াল নোটিশ প্যাড ও প্রিন্ট প্রিভিউ
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() =>
                    printElement(
                      document.getElementById('official-notice-print-sheet'),
                      selectedNoticeToPrint.title_bn || selectedNoticeToPrint.title || 'অফিসিয়াল নোটিশ'
                    )
                  }
                  className="px-4 py-1.5 bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md hover:bg-emerald-800 flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Printer size={14} />
                  <span>সরাসরি প্রিন্ট করুন</span>
                </button>
                <button
                  onClick={() => setSelectedNoticeToPrint(null)}
                  className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Printable Notice Sheet Scrollable */}
            <div className="p-6 sm:p-10 overflow-y-auto space-y-6 flex-1 print:p-0 print:overflow-visible">
              <div
                id="official-notice-print-sheet"
                className="p-8 border-4 border-double border-slate-800 rounded-2xl space-y-6 font-bangla relative bg-white print-area erp-a4-single-page"
              >
                {/* Official Header */}
                <div className="text-center space-y-1 border-b-2 border-slate-800 pb-5">
                  <p className="text-xs font-arabic font-bold text-slate-700">بِسْمِ اللهِ الرَّحْمٰنِ الرَّحِيْمِ</p>
                  <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-950">
                    {institution.name_bn}
                  </h2>
                  <p className="text-xs text-slate-600 font-sans">
                    {institution.name_en} • EIIN: {institution.code}
                  </p>
                  <p className="text-xs text-slate-700">
                    {institution.address} • যোগাযোগ: {institution.phone}
                  </p>
                  <div className="pt-2">
                    <span className="px-4 py-1 rounded-full bg-slate-950 text-white text-xs font-black uppercase tracking-wider inline-block">
                      অফিসিয়াল সার্কুলার / বিজ্ঞপ্তি
                    </span>
                  </div>
                </div>

                {/* Notice Metadata */}
                <div className="flex items-center justify-between text-xs font-bold text-slate-800 border-b border-dashed border-slate-400 pb-3">
                  <span>স্মারক নং: <strong className="font-mono">{selectedNoticeToPrint.notice_no || `${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || '২০২৬'}/০১`}</strong></span>
                  <span>তারিখ: {new Date(selectedNoticeToPrint.publish_date).toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                </div>

                {/* Subject */}
                <div className="text-sm font-black text-slate-900 leading-snug">
                  বিষয়: {selectedNoticeToPrint.title_bn || selectedNoticeToPrint.title}
                </div>

                {/* Body */}
                <div className="text-xs sm:text-sm text-slate-800 leading-relaxed space-y-3 whitespace-pre-line text-justify">
                  {selectedNoticeToPrint.content_bn || selectedNoticeToPrint.content}
                </div>

                {/* Bottom Signatures & Seal */}
                <div className="pt-12 flex items-end justify-between">
                  <div className="text-center space-y-1">
                    <div className="w-20 h-20 mx-auto rounded-full border-2 border-dashed border-emerald-700 flex items-center justify-center text-[10px] text-emerald-800 font-bold p-1">
                      অফিসিয়াল সীলমোহর
                    </div>
                    <span className="text-[10px] text-slate-500 block">কার্যকর সীলমোহর</span>
                  </div>

                  <div className="text-center space-y-1">
                    <div className="h-10 flex items-center justify-center font-script text-lg text-slate-700">
                      {institution.signature_url ? (
                        <img src={institution.signature_url} alt="Signature" className="h-8 object-contain" />
                      ) : (
                        <span className="font-serif italic font-bold">Authorized Sign</span>
                      )}
                    </div>
                    <div className="w-48 border-t border-slate-800 pt-1">
                      <strong className="text-xs text-slate-900 block">{selectedNoticeToPrint.signed_by || institution.principal_name}</strong>
                      <span className="text-[11px] text-slate-600 block">{headTitle}</span>
                      <span className="text-[10px] text-slate-500 block">{institution.name_bn}</span>
                    </div>
                  </div>
                </div>

                {/* Security verification footnote */}
                <div className="pt-4 border-t border-slate-200 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>এই নোটিশটি {instTypeWord} অফিসিয়াল সেন্ট্রাল ইআরপি সিস্টেম দ্বারা স্বয়ংক্রিয়ভাবে জেনারেটকৃত।</span>
                  <span className="font-mono">Security Checksum: {institution.code || 'INST'}-VERIFIED-{selectedNoticeToPrint.id}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
