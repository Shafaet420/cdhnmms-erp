import React from 'react';
import { CheckCircle, Layout, Sliders } from 'lucide-react';

export type WebsiteLayoutTheme = 'classic_islamic' | 'modern_academy' | 'university_portal';

interface CMSLayoutThemeSelectorProps {
  layoutTheme: WebsiteLayoutTheme;
  onSelectTheme: (themeId: WebsiteLayoutTheme, title: string) => void;
}

const LAYOUT_THEME_OPTIONS: {
  id: WebsiteLayoutTheme;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  features: string[];
}[] = [
  {
    id: 'classic_islamic',
    title: 'ক্লাসিক ইসলামিক হেরিটেজ',
    subtitle: 'মাদ্রাসা, হিফজ ও ইসলামিক একাডেমির জন্য আদর্শ',
    badge: 'Islamic Emerald & Gold',
    accent: '#047857',
    features: ['কুরআন ও সুন্নাহ ভিত্তিক হিরো ব্যানার', 'হিফজ ও নূরানী কর্নার হাইলাইটস', 'ইসলামিক ক্যালিগ্রাফি ও সোনালী বর্ডার'],
  },
  {
    id: 'modern_academy',
    title: 'মডার্ন একাডেমি শোকেস',
    subtitle: 'আধুনিক স্কুল, একাডেমি ও কিন্ডারগার্টেনের জন্য',
    badge: 'Glassmorphic Royal',
    accent: '#0f766e',
    features: ['ডিজিটাল স্মার্ট ক্যাম্পাস শোকেস', 'অনলাইন ভর্তি ও রেজাল্ট কুইক বার', 'সহপাঠ্যক্রমিক ও ল্যাব হাইলাইটস'],
  },
  {
    id: 'university_portal',
    title: 'কলেজ ও পলিটেকনিক পোর্টাল',
    subtitle: 'কলেজ, কারিগরি ইনস্টিটিউট ও উচ্চশিক্ষা প্রতিষ্ঠানের জন্য',
    badge: 'Executive Academic Grid',
    accent: '#1d4ed8',
    features: ['বিভাগ ও অনুষদভিত্তিক কুইক নেভিগেশন', 'রিসার্চ, ল্যাব ও ক্যারিয়ার প্লেসমেন্ট বার', 'একাডেমিক ক্যালেন্ডার ও নোটিশ ফোকাস'],
  },
];

export const CMSLayoutThemeSelector: React.FC<CMSLayoutThemeSelectorProps> = ({
  layoutTheme,
  onSelectTheme,
}) => {
  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-50/80 via-white to-teal-50/50 dark:from-slate-900 dark:via-slate-800/90 dark:to-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h4 className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Layout className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>ওয়েবসাইট লেআউট ও থিম ইঞ্জিন (Public Website Theme Selector)</span>
          </h4>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            আপনার প্রতিষ্ঠানের ধরন ও পছন্দ অনুযায়ী পাবলিক ওয়েবসাইটের হিরো সেকশন ও কুইক সার্ভিস লেআউট নির্বাচন করুন
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold self-start sm:self-auto">
          সক্রিয় থিম:{' '}
          {layoutTheme === 'classic_islamic'
            ? 'ক্লাসিক ইসলামিক হেরিটেজ'
            : layoutTheme === 'university_portal'
            ? 'কলেজ ও পলিটেকনিক পোর্টাল'
            : 'মডার্ন একাডেমি শোকেস'}
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
        {LAYOUT_THEME_OPTIONS.map((themeOption) => {
          const isSelected = layoutTheme === themeOption.id;
          return (
            <div
              key={themeOption.id}
              onClick={() => onSelectTheme(themeOption.id, themeOption.title)}
              className={`p-4 rounded-2xl border-2 cursor-pointer transition-all flex flex-col justify-between ${
                isSelected
                  ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/50 shadow-md'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-400'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: themeOption.accent }}
                  >
                    {themeOption.badge}
                  </span>
                  {isSelected && (
                    <span className="flex items-center gap-1 text-[11px] font-black text-emerald-700 dark:text-emerald-400">
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>নির্বাচিত</span>
                    </span>
                  )}
                </div>
                <h5 className="font-black text-sm text-slate-900 dark:text-white">{themeOption.title}</h5>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{themeOption.subtitle}</p>
                <ul className="mt-3 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  {themeOption.features.map((feat, i) => (
                    <li key={i} className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-[11px] font-bold">
                <span className={isSelected ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500'}>
                  {isSelected ? 'বর্তমানে ওয়েবসাইটে চালু আছে' : 'এক ক্লিকে চালু করুন'}
                </span>
                <Sliders className="w-3.5 h-3.5 text-slate-400" />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
