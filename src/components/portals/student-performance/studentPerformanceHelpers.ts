import { Award, Medal, Sparkles, Star, ThumbsUp, Trophy } from 'lucide-react';
import { StudentPerformance } from '../../../types';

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

export interface SamplePerformancePreset {
  title: string;
  category: StudentPerformance['category'];
  media_type: 'photo' | 'video';
  badge: NonNullable<StudentPerformance['appreciation_badge']>;
  score: string;
  remarks: string;
  url: string;
}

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

export const getSamplePresets = (isMadrasa: boolean): SamplePerformancePreset[] =>
  isMadrasa
    ? [
        {
          title: 'বার্ষিক আন্তর্জাতিক কেরাত ও তাজবীদ প্রতিযোগিতায় ১ম স্থান',
          category: 'Qiraat',
          media_type: 'photo',
          badge: 'First_Prize',
          score: '98',
          remarks: 'মাশাআল্লাহ! সুমধুর কণ্ঠে সূরা আর-রহমান তেলাওয়াত করে উপস্থিত উস্তাদদের মুগ্ধ করেছে।',
          url: 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=1000&auto=format&fit=crop&q=80',
        },
        {
          title: 'হিফজুল কুরআন বিভাগ: ৫ পারা সহীহ তাজবীদ সহ সমাপনী তেলাওয়াত',
          category: 'Hifz',
          media_type: 'video',
          badge: 'Outstanding',
          score: '96',
          remarks: 'অনবদ্য মাখরাজ ও সিফাত বজায় রেখে পঞ্চম পারা সমাপ্তির সরাসরি ভিডিও রেকর্ডিং।',
          url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        },
        {
          title: 'আরবি ও বাংলা সুন্দর হস্তলিপি (ক্যালিগ্রাফি) প্রদর্শনী',
          category: 'Handwriting',
          media_type: 'photo',
          badge: 'Excellent',
          score: '92',
          remarks: 'সুলুস ও রুকআ শৈলীতে বিসমিল্লাহির রাহমানির রাহিম লেখার চমৎকার নৈপুণ্য প্রদর্শন।',
          url: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&auto=format&fit=crop&q=80',
        },
        {
          title: 'বার্ষিক সাংস্কৃতিক সন্ধ্যায় দ্বৈত ইসলামী সঙ্গীত ও নাশীদ',
          category: 'Nasheed',
          media_type: 'video',
          badge: 'Special_Award',
          score: '95',
          remarks: 'রাসূলুল্লাহ (সাঃ)-এর শানে অত্যন্ত দরদমাখা কণ্ঠে যৌথ নাশীদ পরিবেশন করেছে।',
          url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        },
      ]
    : [
        {
          title: 'বার্ষিক একাডেমিক মেধা ও বিজ্ঞান কুইজ প্রতিযোগিতায় ১ম স্থান',
          category: 'Academic',
          media_type: 'photo',
          badge: 'First_Prize',
          score: '98',
          remarks: 'বার্ষিক আন্তঃশ্রেণি মেধা ও সাধারণ জ্ঞান প্রতিযোগিতায় চমৎকার সাফল্য অর্জন করেছে।',
          url: 'https://images.unsplash.com/photo-1585036156171-384164a8c675?w=1000&auto=format&fit=crop&q=80',
        },
        {
          title: 'বার্ষিক বক্তৃতা ও বিতর্ক প্রতিযোগিতা: চূড়ান্ত পর্ব',
          category: 'Speech',
          media_type: 'video',
          badge: 'Outstanding',
          score: '96',
          remarks: 'স্পষ্ট উচ্চারণ ও যুক্তিনির্ভর উপস্থাপনার মাধ্যমে বিচারকদের প্রশংসা অর্জন করেছে।',
          url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        },
        {
          title: 'বাংলা ও ইংরেজি সুন্দর হস্তলিপি ও চিত্রাঙ্কন প্রদর্শনী',
          category: 'Handwriting',
          media_type: 'photo',
          badge: 'Excellent',
          score: '92',
          remarks: 'সুন্দর হস্তলিপি ও সৃজনশীল পোস্টার ডিজাইনে চমৎকার নৈপুণ্য প্রদর্শন।',
          url: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=1000&auto=format&fit=crop&q=80',
        },
        {
          title: 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক প্রতিযোগিতা পুরস্কার বিতরণী',
          category: 'Sports',
          media_type: 'video',
          badge: 'Special_Award',
          score: '95',
          remarks: 'বার্ষিক ক্রীড়া ও সাংস্কৃতিক পর্বে অসাধারণ নৈপুণ্য প্রদর্শন করেছে।',
          url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
        },
      ];
