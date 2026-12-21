import React from 'react';
import { Link as LinkIcon, Upload, X } from 'lucide-react';
import { Institution } from '../../../types';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

export interface SlideFormState {
  title_bn: string;
  subtitle_bn: string;
  badge: string;
  image_url: string;
  link_action: string;
  is_active: boolean;
}

interface CMSSlideModalProps {
  isOpen: boolean;
  editingSlideId: string | null;
  slideForm: SlideFormState;
  setSlideForm: React.Dispatch<React.SetStateAction<SlideFormState>>;
  sampleBannerImages: { label: string; url: string }[];
  isMadrasa: boolean;
  institution: Institution;
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (e: React.FormEvent) => void | Promise<void>;
  onClose: () => void;
}

export const CMSSlideModal: React.FC<CMSSlideModalProps> = ({
  isOpen,
  editingSlideId,
  slideForm,
  setSlideForm,
  sampleBannerImages,
  isMadrasa,
  institution,
  onFileUpload,
  onSubmit,
  onClose,
}) => {
  const { isSubmitting, runWithLock } = useSubmitLock();

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runWithLock(() => onSubmit(e));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="w-full max-w-lg bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-200 dark:border-slate-700 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
          <h4 className="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Upload className="w-4 h-4 text-emerald-600" />
            <span>{editingSlideId ? 'স্লাইড সম্পাদনা করুন' : 'নতুন স্লাইডার স্লাইড আপলোড'}</span>
          </h4>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-600 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form noValidate onSubmit={handleFormSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              স্লাইডের ছবি আপলোড *
            </label>
            <label className="cursor-pointer flex items-center justify-center gap-2 px-3 py-2.5 bg-emerald-50 dark:bg-emerald-950/40 border border-dashed border-emerald-500 rounded-xl text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-100 transition-colors">
              <Upload className="w-4 h-4" />
              <span>কম্পিউটার/মোবাইল থেকে ছবি আপলোড করুন</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={onFileUpload}
                className="hidden"
              />
            </label>
            <div className="flex items-center gap-2 mt-2">
              <LinkIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="url"
                placeholder={
                  slideForm.image_url.startsWith('data:')
                    ? 'অপটিমাইজড স্লাইডার ছবি সংযুক্ত আছে (বদলাতে নতুন URL দিন)'
                    : 'অথবা ছবির ওয়েব লিঙ্ক (URL) দিন...'
                }
                value={slideForm.image_url.startsWith('data:') ? '' : slideForm.image_url}
                onChange={(e) => setSlideForm({ ...slideForm, image_url: e.target.value })}
                className="flex-1 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            </div>
            {sampleBannerImages.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {sampleBannerImages.slice(0, 4).map((s, idx) => (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => setSlideForm({ ...slideForm, image_url: s.url })}
                    className="px-2 py-0.5 rounded text-[10px] bg-slate-200 dark:bg-slate-700 hover:bg-emerald-100 dark:hover:bg-slate-600"
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            )}

            {slideForm.image_url && (
              <div className="relative rounded-xl overflow-hidden h-32 border border-slate-200 dark:border-slate-700 mt-2">
                <img
                  src={slideForm.image_url}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
                <span className="absolute bottom-1 right-2 px-2 py-0.5 rounded text-[10px] bg-black/70 text-white font-bold">
                  প্রিভিউ
                </span>
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              স্লাইড শিরোনাম (বাংলা)
            </label>
            <input
              type="text"
              placeholder={isMadrasa ? 'উদা: ২০২৬ শিক্ষাবর্ষে নূরানী ও হিফজ বিভাগে নতুন ভর্তি চলছে' : `উদা: ${institution.current_session || '২০২৬'} শিক্ষাবর্ষে নতুন ভর্তি কার্যক্রম চলছে`}
              value={slideForm.title_bn}
              onChange={(e) => setSlideForm({ ...slideForm, title_bn: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              সাবটাইটেল / সংক্ষিপ্ত বাক্য (বাংলা)
            </label>
            <textarea
              rows={2}
              placeholder="উদা: সীমিত আসনে দ্রুত আবেদন করুন — অনলাইন ও অফলাইনে ভর্তির সুযোগ..."
              value={slideForm.subtitle_bn}
              onChange={(e) => setSlideForm({ ...slideForm, subtitle_bn: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                ব্যাজ টেক্সট (Badge)
              </label>
              <input
                type="text"
                placeholder="উদা: ভর্তি বিজ্ঞপ্তি"
                value={slideForm.badge}
                onChange={(e) => setSlideForm({ ...slideForm, badge: e.target.value })}
                className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                লিংক বাটন অ্যাকশন
              </label>
              <select
                value={slideForm.link_action}
                onChange={(e) => setSlideForm({ ...slideForm, link_action: e.target.value })}
                className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              >
                <option value="apply">অনলাইন ভর্তি আবেদন</option>
                <option value="notices">নোটিশ বোর্ড</option>
                <option value="gallery">ফটো ও ভিডিও গ্যালারি</option>
                <option value="academic">একাডেমিক বিভাগ ও সিলেবাস</option>
                <option value="events">ইভেন্ট ও খবর</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="slideActiveCheck"
              checked={slideForm.is_active}
              onChange={(e) => setSlideForm({ ...slideForm, is_active: e.target.checked })}
              className="rounded text-emerald-600 focus:ring-emerald-500"
            />
            <label htmlFor="slideActiveCheck" className="font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
              স্লাইডার-এ সক্রিয় রাখুন (Active on Website)
            </label>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-700">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 font-bold disabled:opacity-50"
            >
              বাতিল
            </button>
            <ActionSubmitButton
              isSubmitting={isSubmitting}
              label={editingSlideId ? 'স্লাইড আপডেট করুন' : 'স্লাইডার-এ যোগ করুন'}
              loadingLabel="সংরক্ষণ হচ্ছে..."
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xs"
            />
          </div>
        </form>
      </div>
    </div>
  );
};
