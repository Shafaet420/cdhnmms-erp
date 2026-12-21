import { Award, Medal, Sparkles, Star, ThumbsUp, Trophy } from 'lucide-react';

export const PERFORMANCE_CATEGORY_FILTERS = [
  { id: 'all', label: 'সকল ক্যাটাগরি' },
  { id: 'Qiraat', label: 'কেরাত ও তাজবীদ' },
  { id: 'Hifz', label: 'পবিত্র হিফজুল কুরআন' },
  { id: 'Nasheed', label: 'হামদ ও নাত' },
  { id: 'Speech', label: 'বক্তৃতা ও সিরাত' },
  { id: 'Handwriting', label: 'ক্যালিগ্রাফি ও হস্তলিপি' },
  { id: 'Sports', label: 'বার্ষিক ক্রীড়া' },
  { id: 'Academic', label: 'একাডেমিক মেধা' },
];

export const extractYouTubeId = (url: string): string | null => {
  if (!url) return null;
  const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i;
  const match = url.match(regExp);
  if (match && match[1]) return match[1];
  if (url.trim().length === 11 && !url.includes('/')) return url.trim();
  return null;
};

export const getCategoryLabel = (cat: string): string => {
  switch (cat) {
    case 'Qiraat':
      return 'কেরাত ও তাজবীদ';
    case 'Hifz':
      return 'পবিত্র হিফজুল কুরআন';
    case 'Nasheed':
      return 'হামদ, নাত ও সঙ্গীত';
    case 'Speech':
      return 'বক্তৃতা ও সিরাত';
    case 'Handwriting':
      return 'ক্যালিগ্রাফি ও হস্তলিপি';
    case 'Sports':
      return 'বার্ষিক ক্রীড়া ও কসরত';
    case 'Academic':
      return 'একাডেমিক মেধা ও কুইজ';
    default:
      return 'সাধারণ পারফরম্যান্স';
  }
};

export const getBadgeInfo = (badge?: string) => {
  switch (badge) {
    case 'First_Prize':
      return { label: '১ম স্থান (First Prize)', color: 'bg-amber-500 text-slate-950 font-black', icon: Trophy };
    case 'Second_Prize':
      return { label: '২য় স্থান (Runner-up)', color: 'bg-slate-200 text-slate-800 font-bold', icon: Medal };
    case 'Third_Prize':
      return { label: '৩য় স্থান (3rd Place)', color: 'bg-amber-700 text-white font-bold', icon: Medal };
    case 'Outstanding':
      return { label: 'অসাধারণ (Outstanding)', color: 'bg-emerald-600 text-white font-black', icon: Star };
    case 'Excellent':
      return { label: 'চমৎকার (Excellent)', color: 'bg-indigo-600 text-white font-bold', icon: Sparkles };
    case 'Special_Award':
      return { label: 'বিশেষ সম্মাননা (Special Award)', color: 'bg-purple-600 text-white font-bold', icon: Award };
    default:
      return { label: 'প্রশংসনীয় পারফরম্যান্স', color: 'bg-teal-600 text-white font-bold', icon: ThumbsUp };
  }
};
