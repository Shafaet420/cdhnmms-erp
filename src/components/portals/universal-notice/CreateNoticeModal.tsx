import React from 'react';
import { Megaphone, Sparkles, Share2, Send, X } from 'lucide-react';
import { Institution } from '../../../types';
import { NoticeFormErrors, NoticeFormState, NoticePreset } from './universalNoticeHelpers';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface CreateNoticeModalProps {
  isOpen: boolean;
  canManageNotices: boolean;
  institution: Institution;
  isMadrasa: boolean;
  formData: NoticeFormState;
  setFormData: React.Dispatch<React.SetStateAction<NoticeFormState>>;
  formErrors: NoticeFormErrors;
  setFormErrors: React.Dispatch<React.SetStateAction<NoticeFormErrors>>;
  noticePresets: NoticePreset[];
  applyPreset: (preset: NoticePreset) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void | Promise<void>;
}

export const CreateNoticeModal: React.FC<CreateNoticeModalProps> = ({
  isOpen,
  canManageNotices,
  institution,
  isMadrasa,
  formData,
  setFormData,
  formErrors,
  setFormErrors,
  noticePresets,
  applyPreset,
  onClose,
  onSubmit,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  if (!canManageNotices || !isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runWithLock(() => onSubmit(e));
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto flex items-start sm:items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl w-full max-w-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[94vh] my-auto animate-in zoom-in-95 duration-200 overflow-hidden">
        {/* Modal Header (Fixed at top - never cuts off) */}
        <div className="flex items-center justify-between px-5 sm:px-7 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-white dark:bg-slate-900 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-bold shadow-md shrink-0">
              <Megaphone size={20} />
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">
                নতুন সর্বজনীন নোটিশ জারি ও স্বয়ংক্রিয় ব্রডকাস্ট
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                স্মারক নম্বর ও তারিখ স্বয়ংক্রিয়ভাবে তৈরি হবে, এক ক্লিকে সব চ্যানেলে পৌঁছাবে
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <form noValidate onSubmit={handleFormSubmit} className="flex flex-col flex-1 overflow-hidden min-h-0">
          <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-xs flex-1">
            {/* Notice Memo & Title - Most Prominent at Top */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-1">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                      স্মারক নম্বর (অফিসিয়াল)
                    </label>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-100 dark:bg-emerald-950 px-1.5 py-0.5 rounded">
                      অটো-জেনারেটেড
                    </span>
                  </div>
                  <input
                    type="text"
                    value={formData.notice_no}
                    onChange={(e) => setFormData({ ...formData, notice_no: e.target.value })}
                    placeholder={`যেমন: ${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || '২০২৬'}/০০১`}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-white font-bold text-xs"
                  />
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-800 dark:text-slate-200 text-xs">
                      নোটিশের শিরোনাম (বাংলায়) <span className="text-rose-500">*</span>
                    </label>
                    {formErrors.title_bn && (
                      <span className="text-rose-600 font-bold text-[11px] animate-pulse">
                        ⚠️ {formErrors.title_bn}
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={formData.title_bn}
                    onChange={(e) => {
                      setFormData({ ...formData, title_bn: e.target.value });
                      if (formErrors.title_bn) setFormErrors({ ...formErrors, title_bn: undefined });
                    }}
                    placeholder={`যেমন: পবিত্র মাহে রমজান ও ঈদুল ফিতর উপলক্ষে ${isMadrasa ? 'মাদ্রাসা' : 'প্রতিষ্ঠান'} ছুটি সংক্রান্ত বিজ্ঞপ্তি`}
                    className={`w-full px-3 py-2 rounded-xl border bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium text-xs transition-colors ${
                      formErrors.title_bn
                        ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/30'
                        : 'border-slate-300 dark:border-slate-600 focus:border-emerald-500'
                    }`}
                  />
                </div>
              </div>
            </div>

            {/* Quick Preset Notice Templates */}
            <div className="p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                  <Sparkles size={14} className="text-amber-500 shrink-0" />
                  <span>দ্রুত নোটিশ টেমপ্লেট (১-ক্লিকে স্বয়ংক্রিয় পূরণ করতে চাপুন):</span>
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {noticePresets.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="p-2 rounded-xl bg-white dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-900 text-slate-800 dark:text-slate-200 hover:text-emerald-900 dark:hover:text-emerald-200 text-[11px] font-bold border border-emerald-100 dark:border-emerald-800/80 transition-all text-center leading-snug shadow-2xs active:scale-95"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Category, Priority & Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  ক্যাটাগরি
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                >
                  <option value="Holiday">ছুটি ও অবকাশ</option>
                  <option value="Exam">পরীক্ষা ও ফলাফল</option>
                  <option value="Admission">ভর্তি সংক্রান্ত</option>
                  <option value="Academic">ক্লাস ও একাডেমিক</option>
                  <option value="Urgent">জরুরি প্রশাসনিক</option>
                  <option value="General">সাধারণ নোটিশ</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  অগ্রাধিকার লেভেল (Priority)
                </label>
                <select
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value as NoticeFormState['priority'] })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                >
                  <option value="normal">সাধারণ নোটিশ (Normal)</option>
                  <option value="important">গুরুত্বপূর্ণ বিজ্ঞপ্তি (Important)</option>
                  <option value="emergency">জরুরি / ইমার্জেন্সি (Emergency Alert)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  কার্যকর / জারির তারিখ
                </label>
                <input
                  type="date"
                  value={formData.publish_date}
                  onChange={(e) => setFormData({ ...formData, publish_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                />
              </div>
            </div>

            {/* Notice Body */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  নোটিশের বিস্তারিত মূল বক্তব্য (Circular Content) <span className="text-rose-500">*</span>
                </label>
                {formErrors.content_bn && (
                  <span className="text-rose-600 font-bold text-[11px] animate-pulse">
                    ⚠️ {formErrors.content_bn}
                  </span>
                )}
              </div>
              <textarea
                rows={4}
                value={formData.content_bn}
                onChange={(e) => {
                  setFormData({ ...formData, content_bn: e.target.value });
                  if (formErrors.content_bn) setFormErrors({ ...formErrors, content_bn: undefined });
                }}
                placeholder="নোটিশের পূর্ণাঙ্গ বিবরণ ও প্রয়োজনীয় নির্দেশনা লিখুন..."
                className={`w-full px-3.5 py-2.5 rounded-xl border bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white leading-relaxed transition-colors ${
                  formErrors.content_bn
                    ? 'border-rose-500 ring-2 ring-rose-500/20 bg-rose-50/20'
                    : 'border-slate-200 dark:border-slate-700 focus:border-emerald-500'
                }`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  অনুমোদনকারী / স্বাক্ষরকারী কর্তৃপক্ষ
                </label>
                <input
                  type="text"
                  value={formData.signed_by}
                  onChange={(e) => setFormData({ ...formData, signed_by: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  সংযুক্তি ফাইলের নাম (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  placeholder="যেমন: notice_routine_march_2026.pdf"
                  value={formData.attachment_name}
                  onChange={(e) => setFormData({ ...formData, attachment_name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
            </div>

            {/* Multi-Channel Distribution Controls Panel */}
            <div className="p-4 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-2xl border-2 border-emerald-500/30 space-y-3">
              <div className="flex items-center gap-2">
                <Share2 size={16} className="text-emerald-700 dark:text-emerald-400" />
                <span className="font-extrabold text-xs text-emerald-900 dark:text-emerald-200 uppercase tracking-wide">
                  স্বয়ংক্রিয় মাল্টি-চ্যানেল ডেলিভারি কন্ট্রোল (এক ক্লিকে সব জায়গায় পৌঁছাবে)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.distribute_to_web}
                    onChange={(e) => setFormData({ ...formData, distribute_to_web: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 block">🌐 পাবলিক ওয়েবসাইট নোটিশ বোর্ড</span>
                    <span className="text-[10px] text-slate-500">হোমপেজ টিকার ও ওয়েবসাইট নোটিশ পেজে লাইভ হবে</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.distribute_to_student_portal}
                    onChange={(e) => setFormData({ ...formData, distribute_to_student_portal: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 block">👨‍👩‍👦 শিক্ষার্থী ও অভিভাবক পোর্টাল</span>
                    <span className="text-[10px] text-slate-500">লগইনরত অভিভাবক ও ছাত্রদের নোটিশ ফিডে যুক্ত হবে</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.distribute_to_teacher_portal}
                    onChange={(e) => setFormData({ ...formData, distribute_to_teacher_portal: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 block">👨‍🏫 শিক্ষক ও স্টাফ প্যানেল</span>
                    <span className="text-[10px] text-slate-500">সকল {isMadrasa ? 'উস্তাদ ও শিক্ষকদের' : 'শিক্ষকদের'} নিজস্ব পোর্টালে দৃশ্যমান হবে</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.send_in_app_notification}
                    onChange={(e) => setFormData({ ...formData, send_in_app_notification: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <div>
                    <span className="font-bold text-slate-800 dark:text-slate-200 block">🔔 ইন-অ্যাপ বেল নোটিফিকেশন</span>
                    <span className="text-[10px] text-slate-500">হেডারের নোটিফিকেশন ড্রপডাউনে অ্যালার্ট দেবে</span>
                  </div>
                </label>

                <label className="flex items-center gap-2.5 p-2 rounded-xl bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900 cursor-pointer sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={formData.send_sms_alert}
                    onChange={(e) => setFormData({ ...formData, send_sms_alert: e.target.checked })}
                    className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
                  />
                  <div>
                    <span className="font-bold text-rose-800 dark:text-rose-300 block">📱 রেজিস্টার্ড অভিভাবকদের মোবাইলে জরুরি SMS প্রেরণ</span>
                    <span className="text-[10px] text-slate-500">নোটিশ জারির সাথে সাথে বাল্ক এসএমএস গেটওয়ে দিয়ে তাৎক্ষণিক বার্তা পৌঁছে যাবে</span>
                  </div>
                </label>
              </div>
            </div>
          </div>

          {/* Sticky Submit Footer Buttons (Fixed at bottom - always visible) */}
          <div className="flex items-center justify-between gap-3 px-5 sm:px-7 py-3.5 sm:py-4 border-t border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50 dark:bg-slate-900/95 z-10">
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              * চিহ্নিত ফিল্ড পূরণ করে প্রকাশ বাটনে চাপুন
            </span>
            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                বাতিল
              </button>
              <ActionSubmitButton
                isSubmitting={isSubmitting}
                label="সার্বজনীনভাবে প্রকাশ ও প্রচার করুন"
                loadingLabel="প্রকাশ হচ্ছে..."
                icon={<Send size={15} />}
                className="flex-1 sm:flex-initial px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black shadow-md"
              />
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
