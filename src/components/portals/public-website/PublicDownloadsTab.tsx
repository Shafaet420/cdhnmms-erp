import React from 'react';
import { Download, FileText } from 'lucide-react';
import { escapeHtmlText, isSafeClientUrl } from '../../../utils/urlSanitizer';

interface PublicDownloadsTabProps {
  institution: any;
  downloads: any[];
  instClasses: any[];
  brandColor: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PublicDownloadsTab: React.FC<PublicDownloadsTabProps> = ({
  institution,
  downloads,
  instClasses,
  brandColor,
  showToast,
}) => {
  const currentInstId = institution?.id || 'inst-001';
  const instDownloads = (downloads || []).filter(
    (d) => (d.institution_id || 'inst-001') === currentInstId
  );
  const items = instDownloads.map((d) => ({
    id: d.id,
    title: d.title,
    type: d.category,
    size: d.file_size,
    date: d.upload_date,
    file_name: d.file_name,
    file_url: d.file_url,
    description: d.description,
  }));

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-6 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
            ডাউনলোড সেন্টার ({institution.name_bn})
          </span>
          <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            প্রয়োজনীয় ফর্ম, সিলেবাস ও একাডেমিক প্রসপেক্টাস
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {institution.name_bn}-এর সকল অফিসিয়াল প্রকাশনা, ফর্ম ও পাঠ্য নির্দেশিকা ডাউনলোড করুন।
          </p>
        </div>

        {items.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
            <FileText className="w-10 h-10 mx-auto text-slate-400" />
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              এখনো কোনো ডাউনলোডযোগ্য ফাইল প্রকাশিত হয়নি
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              প্রতিষ্ঠান প্রশাসক ওয়েবসাইট CMS ডাউনলোড সেন্টারে ফরম, সিলেবাস বা প্রসপেক্টাস যুক্ত করলে তা স্বয়ংক্রিয়ভাবে এখানে প্রদর্শিত হবে।
            </p>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3 hover:border-emerald-500/50 transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-bold shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm truncate">
                    {item.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 font-mono truncate">
                    {item.type} • {item.size} • প্রকাশ: {item.date}
                  </p>
                  {item.description && (
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">{item.description}</p>
                  )}
                </div>
              </div>
              <button
                onClick={() => {
                  if (item.file_url) {
                    if (!isSafeClientUrl(item.file_url, false)) {
                      showToast('ডাউনলোড ফাইল লিঙ্কটি নিরাপদ নয়।', 'warning');
                      return;
                    }
                    const a = document.createElement('a');
                    a.href = item.file_url;
                    a.download = item.file_name || 'document';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    showToast(`${item.title} ডাউনলোড সম্পন্ন হয়েছে।`, 'success');
                    return;
                  }
                  const safeColor = /^#[0-9a-fA-F]{3,8}$/.test(String(brandColor || ''))
                    ? brandColor
                    : '#047857';
                  const classRows = instClasses
                    .map(
                      (c) =>
                        `<tr><td style="padding:6px 10px;border:1px solid #cbd5e1;">${escapeHtmlText(c.name_bn)}</td><td style="padding:6px 10px;border:1px solid #cbd5e1;">৳${escapeHtmlText(c.admission_fee || 0)}</td><td style="padding:6px 10px;border:1px solid #cbd5e1;">৳${escapeHtmlText(c.monthly_tuition_fee || 0)}</td></tr>`
                    )
                    .join('');
                  const htmlDoc = `<!DOCTYPE html><html lang="bn"><head><meta charset="utf-8"/><title>${escapeHtmlText(item.title)}</title><style>body{font-family:sans-serif;padding:32px;color:#0f172a;max-width:800px;margin:0 auto;}h1{margin:0 0 4px;color:${safeColor};}table{width:100%;border-collapse:collapse;margin-top:16px;}</style></head><body><h1>${escapeHtmlText(institution.name_bn)}</h1><p>${escapeHtmlText(institution.name_en)} | EIIN/Code: ${escapeHtmlText(institution.eiin_or_reg_no || institution.code)}</p><p>${escapeHtmlText(institution.address_bn || institution.address)} | ফোন: ${escapeHtmlText(institution.phone || 'নির্ধারিত নয়')}</p><hr/><h2>${escapeHtmlText(item.title)}</h2><p>ক্যাটাগরি: ${escapeHtmlText(item.type)} | প্রকাশের তারিখ: ${escapeHtmlText(item.date)}</p><p>${escapeHtmlText(item.description || '')}</p><h3>শ্রেণি ও ফি কাঠামো (${escapeHtmlText(institution.current_session || new Date().getFullYear())})</h3><table><thead><tr><th style="padding:6px 10px;border:1px solid #cbd5e1;text-align:left;">শ্রেণি</th><th style="padding:6px 10px;border:1px solid #cbd5e1;text-align:left;">ভর্তি ফি</th><th style="padding:6px 10px;border:1px solid #cbd5e1;text-align:left;">মাসিক বেতন</th></tr></thead><tbody>${classRows}</tbody></table><p style="margin-top:24px;font-size:12px;color:#475569;">স্বাক্ষরিত: ${escapeHtmlText(institution.principal_name)} (${escapeHtmlText(institution.principal_designation || 'প্রধান')})</p></body></html>`;
                  const blob = new Blob([htmlDoc], { type: 'text/html;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = (item.file_name || 'document.html').replace(/\.(pdf|txt)$/i, '.html');
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                  showToast(`${item.title} ডাউনলোড সম্পন্ন হয়েছে।`, 'success');
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>ডাউনলোড</span>
              </button>
            </div>
          ))}
        </div>
        )}
      </div>
    </main>
  );
};
