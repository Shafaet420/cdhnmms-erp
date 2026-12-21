import React from 'react';
import { Link as LinkIcon, Sparkles, Upload } from 'lucide-react';

interface CMSHeroBannerFormSectionProps {
  heroTitle: string;
  setHeroTitle: (val: string) => void;
  heroSubtitle: string;
  setHeroSubtitle: (val: string) => void;
  primaryColor: string;
  setPrimaryColor: (val: string) => void;
  admissionOpen: boolean;
  setAdmissionOpen: (val: boolean) => void;
  principalMessage: string;
  setPrincipalMessage: (val: string) => void;
  aboutText: string;
  setAboutText: (val: string) => void;
  officeHours: string;
  setOfficeHours: (val: string) => void;
  heroBannerImage: string;
  setHeroBannerImage: (val: string) => void;
  sampleBannerImages: { label: string; url: string }[];
  onBannerFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const CMSHeroBannerFormSection: React.FC<CMSHeroBannerFormSectionProps> = ({
  heroTitle,
  setHeroTitle,
  heroSubtitle,
  setHeroSubtitle,
  primaryColor,
  setPrimaryColor,
  admissionOpen,
  setAdmissionOpen,
  principalMessage,
  setPrincipalMessage,
  aboutText,
  setAboutText,
  officeHours,
  setOfficeHours,
  heroBannerImage,
  setHeroBannerImage,
  sampleBannerImages,
  onBannerFileUpload,
}) => {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700">
      <div className="space-y-3">
        <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <span>প্রধান ব্যানার টেক্সট ও ব্র্যান্ড কালার</span>
        </h4>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
            ব্যানার প্রধান শিরোনাম (বাংলা) *
          </label>
          <input
            type="text"
            value={heroTitle}
            onChange={(e) => setHeroTitle(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-xs focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
            সাবটাইটেল / প্রতিষ্ঠানের মূল স্লোগান *
          </label>
          <textarea
            rows={3}
            value={heroSubtitle}
            onChange={(e) => setHeroSubtitle(e.target.value)}
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              প্রাতিষ্ঠানিক ব্র্যান্ড কালার
            </label>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-10 h-10 rounded-xl cursor-pointer border border-slate-300"
              />
              <input
                type="text"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value)}
                className="w-28 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
              অনলাইন ভর্তি স্ট্যাটাস
            </label>
            <label className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={admissionOpen}
                onChange={(e) => setAdmissionOpen(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <span className="font-bold text-slate-700 dark:text-slate-200">
                {admissionOpen ? 'ভর্তি আবেদন চালু আছে' : 'ভর্তি আবেদন সাময়িকভাবে বন্ধ'}
              </span>
            </label>
          </div>
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
            প্রতিষ্ঠান প্রধানের বাণী (Principal / Muhtamim Message)
          </label>
          <textarea
            rows={3}
            value={principalMessage}
            onChange={(e) => setPrincipalMessage(e.target.value)}
            placeholder="ওয়েবসাইটের মূলপাতা ও ফুটারে প্রদর্শিত অধ্যক্ষ/মুহতামিমের বাণী..."
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
            আমাদের সম্পর্কে / ফুটার পরিচিতি (About Institution)
          </label>
          <textarea
            rows={2}
            value={aboutText}
            onChange={(e) => setAboutText(e.target.value)}
            placeholder="প্রতিষ্ঠানের সংক্ষিপ্ত ইতিহাস ও পরিচিতি..."
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
            অফিস সময়সূচি (Office Hours)
          </label>
          <input
            type="text"
            value={officeHours}
            onChange={(e) => setOfficeHours(e.target.value)}
            placeholder="উদা: শনিবার হতে বৃহস্পতিবার: সকাল ৮:০০ - বিকাল ৪:০০"
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="space-y-3">
        <h4 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
          <Upload className="w-4 h-4 text-emerald-600" />
          <span>প্রধান ব্যানার ছবি আপলোড (Hero Banner Image)</span>
        </h4>

        <label className="cursor-pointer flex items-center justify-center gap-2 px-4 py-3 bg-white dark:bg-slate-800 border-2 border-dashed border-emerald-400 dark:border-emerald-700 rounded-2xl text-emerald-700 dark:text-emerald-400 font-bold hover:bg-emerald-50 dark:hover:bg-slate-700/50 transition-colors shadow-2xs">
          <Upload className="w-4 h-4" />
          <span>ডিভাইস (কম্পিউটার/মোবাইল) থেকে ব্যানার ছবি আপলোড করুন</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={onBannerFileUpload}
            className="hidden"
          />
        </label>

        <div className="flex items-center gap-2">
          <LinkIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="url"
            placeholder={
              heroBannerImage.startsWith('data:')
                ? 'অপটিমাইজড ব্যানার ছবি সংযুক্ত আছে (লিঙ্ক বদলাতে নতুন URL দিন)'
                : 'অথবা ব্যানারের ওয়েব লিঙ্ক (URL) প্রবেশ করান...'
            }
            value={heroBannerImage.startsWith('data:') ? '' : heroBannerImage}
            onChange={(e) => setHeroBannerImage(e.target.value)}
            className="flex-1 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
          />
        </div>

        {sampleBannerImages.length > 0 && (
          <div>
            <span className="text-[11px] text-slate-500 block mb-1">কুইক স্যাম্পল ইমেজ:</span>
            <div className="flex flex-wrap gap-1.5">
              {sampleBannerImages.map((s, idx) => (
                <button
                  type="button"
                  key={idx}
                  onClick={() => setHeroBannerImage(s.url)}
                  className="px-2 py-1 rounded-lg text-[10px] bg-slate-200 dark:bg-slate-800 hover:bg-emerald-100 hover:text-emerald-800 dark:hover:bg-slate-700 transition-colors"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {heroBannerImage && (
          <div className="relative rounded-2xl overflow-hidden h-36 border border-slate-200 dark:border-slate-700">
            <img src={heroBannerImage} alt="Hero Banner" className="w-full h-full object-cover" />
            <span className="absolute bottom-2 right-2 px-2.5 py-1 rounded-md bg-black/75 text-white text-[10px] font-bold">
              লাইভ ব্যানার প্রিভিউ
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
