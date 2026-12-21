import React, { useState } from 'react';
import {
  Edit,
  FileText,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { CMSDownloadItem, Institution } from '../../../types';
import { MAX_DOCUMENT_UPLOAD_BYTES, processDocumentUpload } from '../../../utils/fileCompression';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface CMSDownloadsTabProps {
  institution: Institution;
  downloads: CMSDownloadItem[];
  addDownload: (item: any) => void;
  updateDownload: (id: string, data: any) => void;
  deleteDownload: (id: string) => void;
  showToast: (msg: string, type?: any) => void;
}

export const CMSDownloadsTab: React.FC<CMSDownloadsTabProps> = ({
  institution,
  downloads,
  addDownload,
  updateDownload,
  deleteDownload,
  showToast,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();
  const [downloadForm, setDownloadForm] = useState({
    title: '',
    category: 'Form' as 'Form' | 'Syllabus' | 'Routine' | 'Result' | 'Prospectus' | 'Booklist' | 'Notice',
    file_name: '',
    file_size: '১.২ মেগাবাইট',
    file_url: '',
    description: '',
  });
  const [editingDownloadId, setEditingDownloadId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleSaveDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!downloadForm.title.trim()) {
      showToast('অনুগ্রহ করে ডাউনলোড ফাইলের শিরোনাম লিখুন', 'warning');
      return;
    }
    if (downloadForm.file_url && !isSafeClientUrl(downloadForm.file_url, true)) {
      showToast('ফাইলের লিঙ্কটি নিরাপদ নয়। অনুগ্রহ করে বৈধ ফাইল আপলোড করুন।', 'warning');
      return;
    }

    await runWithLock(async () => {
      const cleanFileName =
        downloadForm.file_name.trim() ||
        `${(institution.code || 'inst').toLowerCase()}_${downloadForm.category.toLowerCase()}_${Date.now()}.pdf`;

      if (editingDownloadId) {
        await updateDownload(editingDownloadId, {
          title: downloadForm.title.trim(),
          category: downloadForm.category,
          file_name: cleanFileName,
          file_size: downloadForm.file_size.trim() || '১.০ মেগাবাইট',
          file_url: downloadForm.file_url || undefined,
          description: downloadForm.description.trim() || undefined,
        });
        setEditingDownloadId(null);
      } else {
        await addDownload({
          institution_id: institution.id,
          title: downloadForm.title.trim(),
          category: downloadForm.category,
          file_name: cleanFileName,
          file_size: downloadForm.file_size.trim() || '১.০ মেগাবাইট',
          file_url: downloadForm.file_url || undefined,
          description: downloadForm.description.trim() || undefined,
        });
      }

      setDownloadForm({
        title: '',
        category: 'Form',
        file_name: '',
        file_size: '১.২ মেগাবাইট',
        file_url: '',
        description: '',
      });
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            <span>{editingDownloadId ? 'ডাউনলোড ফাইল সম্পাদনা' : 'নতুন ডাউনলোড ফাইল / ফর্ম যোগ করুন'}</span>
          </h3>
          {editingDownloadId && (
            <button
              type="button"
              onClick={() => {
                setEditingDownloadId(null);
                setDownloadForm({
                  title: '',
                  category: 'Form',
                  file_name: '',
                  file_size: '১.২ মেগাবাইট',
                  file_url: '',
                  description: '',
                });
              }}
              className="text-xs text-rose-500 font-bold hover:underline"
            >
              বাতিল
            </button>
          )}
        </div>

        <form noValidate onSubmit={handleSaveDownload} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              ফাইলের শিরোনাম (বাংলা) <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder={`উদা: ${institution.current_session || '২০২৬'} শিক্ষাবর্ষের ভর্তি ফরম ও প্রসপেক্টাস`}
              value={downloadForm.title}
              onChange={(e) => setDownloadForm({ ...downloadForm, title: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ক্যাটাগরি</label>
              <select
                value={downloadForm.category}
                onChange={(e) => setDownloadForm({ ...downloadForm, category: e.target.value as any })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium"
              >
                <option value="Form">ভর্তি ও আবেদন ফরম (Form)</option>
                <option value="Syllabus">পাঠ্যক্রম ও সিলেবাস (Syllabus)</option>
                <option value="Routine">ক্লাস ও পরীক্ষার রুটিন (Routine)</option>
                <option value="Prospectus">প্রসপেক্টাস (Prospectus)</option>
                <option value="Booklist">বইয়ের তালিকা (Booklist)</option>
                <option value="Result">ফলাফল ও গেজেট (Result)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ফাইলের সাইজ</label>
              <input
                type="text"
                placeholder="উদা: ১.৫ মেগাবাইট"
                value={downloadForm.file_size}
                onChange={(e) => setDownloadForm({ ...downloadForm, file_size: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              ফাইল আপলোড বা ফাইলের নাম
            </label>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer flex items-center justify-center gap-2 px-3 py-2 bg-emerald-50 dark:bg-emerald-950/40 border border-dashed border-emerald-500 rounded-xl text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-100 transition-colors shrink-0">
                <Upload className="w-4 h-4" />
                <span>ফাইল নির্বাচন</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.txt"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    const res = await processDocumentUpload(f, {
                      maxBytes: MAX_DOCUMENT_UPLOAD_BYTES,
                      compressImages: true,
                      maxImageDim: 1080,
                      allowOfficeAndText: true,
                    });
                    if (res.ok === false) {
                      showToast(res.error, 'error');
                      return;
                    }
                    setDownloadForm((prev) => ({
                      ...prev,
                      file_name: res.name,
                      file_size: res.sizeFormatted,
                      file_url: res.url,
                      title: prev.title || res.name.replace(/\.[^/.]+$/, ''),
                    }));
                    showToast(`"${res.name}" (${res.sizeFormatted}) ফাইলটি নির্বাচন ও লোড করা হয়েছে`, 'success');
                  }}
                  className="hidden"
                />
              </label>
              <input
                type="text"
                placeholder="যেমন: admission_form.pdf"
                value={downloadForm.file_name}
                onChange={(e) => setDownloadForm({ ...downloadForm, file_name: e.target.value })}
                className="flex-1 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              সংক্ষিপ্ত বিবরণ / ডকুমেন্ট নোট (ঐচ্ছিক)
            </label>
            <textarea
              rows={2}
              placeholder="ডাউনলোড ফাইলের সংক্ষিপ্ত নির্দেশিকা বা তথ্য..."
              value={downloadForm.description}
              onChange={(e) => setDownloadForm({ ...downloadForm, description: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <ActionSubmitButton
            isSubmitting={isSubmitting}
            label={editingDownloadId ? 'ডাউনলোড ফাইল আপডেট করুন' : 'ডাউনলোড সেন্টারে প্রকাশ করুন'}
            loadingLabel={editingDownloadId ? 'আপডেট হচ্ছে...' : 'প্রকাশ হচ্ছে...'}
            icon={<Save className="w-4 h-4" />}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-xl shadow-md"
          />
        </form>
      </div>

      <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-700 pb-4">
          <h3 className="font-black text-base text-slate-900 dark:text-white">
            প্রকাশিত ডাউনলোড রিসোর্সসমূহ ({downloads.length})
          </h3>
          <p className="text-xs text-slate-500">পাবলিক ওয়েবসাইটের ডাউনলোড ট্যাবে সরাসরি প্রদর্শিত</p>
        </div>

        <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
          {downloads.map((d) => (
            <div
              key={d.id}
              className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{d.title}</h4>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {d.category} • {d.file_name} • {d.file_size} • প্রকাশ: {d.upload_date}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingDownloadId(d.id);
                    setDownloadForm({
                      title: d.title,
                      category: d.category,
                      file_name: d.file_name,
                      file_size: d.file_size,
                      file_url: d.file_url || '',
                      description: d.description || '',
                    });
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="p-2 text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 rounded-xl transition-colors"
                  title="সম্পাদনা"
                >
                  <Edit className="w-4 h-4" />
                </button>
                {confirmDeleteId === d.id ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        deleteDownload(d.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
                    >
                      নিশ্চিত?
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="px-1.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold cursor-pointer"
                    >
                      না
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(d.id)}
                    className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl transition-colors cursor-pointer"
                    title="মুছুন"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
          {downloads.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-400">
              এই প্রতিষ্ঠানের জন্য এখনো কোনো ডাউনলোড ফাইল যুক্ত করা হয়নি।
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
