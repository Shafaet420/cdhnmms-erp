import React, { useState } from 'react';
import {
  Bell,
  CheckCircle,
  Edit,
  ExternalLink,
  Megaphone,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { CMSNotice, Institution } from '../../../types';
import { MAX_DOCUMENT_UPLOAD_BYTES, processDocumentUpload } from '../../../utils/fileCompression';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface CMSNoticesTabProps {
  institution: Institution;
  notices: CMSNotice[];
  addNotice: (notice: any) => void;
  updateNotice: (id: string, data: any) => void;
  deleteNotice: (id: string) => void;
  setCurrentView: (view: string) => void;
  showToast: (msg: string, type?: any) => void;
}

export const CMSNoticesTab: React.FC<CMSNoticesTabProps> = ({
  institution,
  notices,
  addNotice,
  updateNotice,
  deleteNotice,
  setCurrentView,
  showToast,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();
  const [newNoticeTitle, setNewNoticeTitle] = useState('');
  const [newNoticeCategory, setNewNoticeCategory] = useState<'Academic' | 'Admission' | 'Exam' | 'Holiday' | 'Urgent' | 'General'>('Academic');
  const [newNoticePriority, setNewNoticePriority] = useState<'normal' | 'important' | 'emergency'>('normal');
  const [newNoticeContent, setNewNoticeContent] = useState('');
  const [newNoticePinned, setNewNoticePinned] = useState<boolean>(false);
  const [newNoticeAttachmentName, setNewNoticeAttachmentName] = useState('');
  const [newNoticeAttachmentUrl, setNewNoticeAttachmentUrl] = useState('');
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleNoticeAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
    setNewNoticeAttachmentName(res.name);
    setNewNoticeAttachmentUrl(res.url);
    showToast(`"${res.name}" (${res.sizeFormatted}) সংযুক্তি হিসেবে যুক্ত হয়েছে`, 'success');
  };

  const handleAddNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoticeTitle.trim()) {
      showToast('অনুগ্রহ করে নোটিশের শিরোনাম লিখুন', 'warning');
      return;
    }

    await runWithLock(async () => {
      if (editingNoticeId) {
        await updateNotice(editingNoticeId, {
          title_bn: newNoticeTitle.trim(),
          title: newNoticeTitle.trim(),
          title_en: newNoticeTitle.trim(),
          category: newNoticeCategory,
          priority: newNoticePriority,
          content_bn: newNoticeContent.trim() || newNoticeTitle.trim(),
          content: newNoticeContent.trim() || newNoticeTitle.trim(),
          is_pinned: newNoticePinned || newNoticePriority !== 'normal',
          attachment_name: newNoticeAttachmentName.trim() || undefined,
          attachment_url: newNoticeAttachmentUrl || undefined,
        });
        setEditingNoticeId(null);
      } else {
        const year = institution.current_session || new Date().getFullYear();
        const memoNum = (notices.length + 1).toString().padStart(3, '0');
        const noticeNo = `${institution.code || 'INST'}/বিজ্ঞপ্তি/${year}/${memoNum}`;

        await addNotice({
          institution_id: institution.id,
          title_bn: newNoticeTitle.trim(),
          title_en: newNoticeTitle.trim(),
          category: newNoticeCategory,
          priority: newNoticePriority,
          notice_no: noticeNo,
          content_bn: newNoticeContent.trim() || newNoticeTitle.trim(),
          publish_date: new Date().toISOString().split('T')[0],
          effective_date: new Date().toISOString().split('T')[0],
          is_published: true,
          is_pinned: newNoticePinned || newNoticePriority !== 'normal',
          attachment_name: newNoticeAttachmentName.trim() || undefined,
          attachment_url: newNoticeAttachmentUrl || undefined,
          distribute_to_web: true,
          distribute_to_student_portal: true,
          distribute_to_teacher_portal: true,
          distribute_to_admin_portal: true,
        });
      }

      setNewNoticeTitle('');
      setNewNoticeContent('');
      setNewNoticePinned(false);
      setNewNoticeAttachmentName('');
      setNewNoticeAttachmentUrl('');
    });
  };

  return (
    <div className="space-y-6">
      <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-600 text-white shadow-sm shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-bold text-sm text-slate-900 dark:text-white">
                সর্বজনীন নোটিশ হাবের সাথে সরাসরি সমন্বিত (Live Universal Sync)
              </h4>
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              এখানে প্রকাশিত যেকোনো নোটিশ একই সাথে পাবলিক ওয়েবসাইট এবং সেন্ট্রাল নোটিশ বোর্ডে স্বয়ংক্রিয়ভাবে লাইভ হয়।
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCurrentView('notice_board')}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
        >
          <span>সর্বজনীন নোটিশ হাব খুলুন</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Add Notice Form */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
            <h3 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-emerald-600" />
              <span>{editingNoticeId ? 'নোটিশ সম্পাদনা করুন' : 'নতুন নোটিশ প্রকাশ করুন'}</span>
            </h3>
            {editingNoticeId && (
              <button
                type="button"
                onClick={() => {
                  setEditingNoticeId(null);
                  setNewNoticeTitle('');
                  setNewNoticeContent('');
                  setNewNoticePinned(false);
                  setNewNoticeAttachmentName('');
                  setNewNoticeAttachmentUrl('');
                }}
                className="text-xs text-rose-500 font-bold hover:underline"
              >
                বাতিল
              </button>
            )}
          </div>

          <form noValidate onSubmit={handleAddNotice} className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                নোটিশ শিরোনাম <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={newNoticeTitle}
                onChange={(e) => setNewNoticeTitle(e.target.value)}
                placeholder={`উদা: সেশন ${institution.current_session || '২০২৬'} এর ভর্তি ও ক্লাস শুরুর বিজ্ঞপ্তি`}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">ক্যাটাগরি</label>
                <select
                  value={newNoticeCategory}
                  onChange={(e) => setNewNoticeCategory(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium"
                >
                  <option value="Academic">ক্লাস ও একাডেমিক</option>
                  <option value="Admission">ভর্তি সংক্রান্ত</option>
                  <option value="Exam">পরীক্ষা ও ফলাফল</option>
                  <option value="Holiday">ছুটি ও অবকাশ</option>
                  <option value="Urgent">জরুরি প্রশাসনিক</option>
                  <option value="General">সাধারণ নোটিশ</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">অগ্রাধিকার</label>
                <select
                  value={newNoticePriority}
                  onChange={(e) => setNewNoticePriority(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium"
                >
                  <option value="normal">সাধারণ (Normal)</option>
                  <option value="important">গুরুত্বপূর্ণ (Important)</option>
                  <option value="emergency">জরুরি (Emergency)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                নোটিশের বিস্তারিত বিবরণ / বার্তা
              </label>
              <textarea
                rows={4}
                placeholder="নোটিশের বিস্তারিত বক্তব্য এখানে লিখুন..."
                value={newNoticeContent}
                onChange={(e) => setNewNoticeContent(e.target.value)}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newNoticePinned}
                  onChange={(e) => setNewNoticePinned(e.target.checked)}
                  className="rounded text-emerald-600"
                />
                <span className="font-bold text-slate-700 dark:text-slate-200">টপ পিন নোটিশ (Pinned)</span>
              </label>

              <label className="cursor-pointer flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-dashed border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-100/60 transition-colors truncate">
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{newNoticeAttachmentName || 'সংযুক্তি ফাইল (ঐচ্ছিক)'}</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                  onChange={handleNoticeAttachmentUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-600 font-bold">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>স্বয়ংক্রিয় স্মারক নং ও চ্যানেল নির্ধারণ:</span>
              </div>
              <p>স্মারক: {institution.code || 'INST'}/বিজ্ঞপ্তি/{institution.current_session || new Date().getFullYear()}/{(notices.length + 1).toString().padStart(3, '0')}</p>
              <p>বিতরণ: পাবলিক ওয়েবসাইট • স্টুডেন্ট পোর্টাল • শিক্ষক প্যানেল</p>
            </div>

            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label={editingNoticeId ? 'নোটিশ আপডেট করুন' : 'নোটিশ বোর্ডে পাবলিশ করুন'}
              loadingLabel={editingNoticeId ? 'আপডেট হচ্ছে...' : 'প্রকাশ হচ্ছে...'}
              icon={<Save className="w-4 h-4" />}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-xl shadow-md"
            />
          </form>
        </div>

        {/* Existing Notices List */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-800 p-6 rounded-3xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-4">
            <div>
              <h3 className="font-black text-base text-slate-900 dark:text-white">
                সকল প্রকাশিত নোটিশ ({notices.length})
              </h3>
              <p className="text-xs text-slate-500">ওয়েবসাইট ও সেন্ট্রাল নোটিশ বোর্ডে দৃশ্যমান</p>
            </div>
            <button
              onClick={() => setCurrentView('notice_board')}
              className="text-xs text-emerald-600 font-bold hover:underline flex items-center gap-1"
            >
              <span>সম্পূর্ণ নোটিশ হাব</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {notices.map((n) => (
              <div
                key={n.id}
                className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/50 dark:bg-slate-900/40 hover:border-emerald-500/40 transition-all flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      {n.category === 'Holiday'
                        ? 'ছুটি ও অবকাশ'
                        : n.category === 'Exam'
                        ? 'পরীক্ষা'
                        : n.category === 'Admission'
                        ? 'ভর্তি'
                        : n.category === 'Academic'
                        ? 'একাডেমিক'
                        : n.category === 'Urgent'
                        ? 'জরুরি'
                        : n.category}
                    </span>
                    {n.is_pinned && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                        পিনকৃত
                      </span>
                    )}
                    {n.priority === 'emergency' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                        জরুরি
                      </span>
                    )}
                    <span className="text-[10px] font-mono text-slate-400">
                      {n.notice_no || 'বিজ্ঞপ্তি'}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      • {n.publish_date}
                    </span>
                  </div>

                  <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-1">
                    {n.title_bn || n.title}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {n.content_bn || n.content}
                  </p>
                  {n.attachment_name && (
                    <p className="text-[11px] text-emerald-600 font-mono">📎 সংযুক্তি: {n.attachment_name}</p>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoticeId(n.id);
                      setNewNoticeTitle(n.title_bn || n.title || '');
                      setNewNoticeCategory((n.category as any) || 'Academic');
                      setNewNoticePriority(n.priority || 'normal');
                      setNewNoticeContent(n.content_bn || n.content || '');
                      setNewNoticePinned(Boolean(n.is_pinned));
                      setNewNoticeAttachmentName(n.attachment_name || '');
                      setNewNoticeAttachmentUrl(n.attachment_url || '');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="p-1.5 text-slate-600 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    title="সম্পাদনা"
                  >
                    <Edit className="w-4 h-4" />
                  </button>
                  {confirmDeleteId === n.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          deleteNotice(n.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold hover:bg-rose-700 cursor-pointer"
                      >
                        নিশ্চিত?
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-1.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-[10px] font-bold cursor-pointer"
                      >
                        না
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(n.id)}
                      className="p-1.5 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors cursor-pointer"
                      title="মুছুন"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
