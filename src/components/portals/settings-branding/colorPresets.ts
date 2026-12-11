// Preset Brand Color Palettes for Educational & Religious Institutions
export interface ColorPreset {
  id: string;
  name: string;
  category: string;
  hex: string;
  secondary: string;
  accent: string;
  bgLight: string;
  borderLight: string;
  textColor: string;
  description: string;
}

export const COLOR_PRESETS: ColorPreset[] = [
  {
    id: 'islamic-emerald',
    name: 'ইসলামিক এমারেল্ড গ্রিন (Emerald Green)',
    category: 'নূরানী ও কওমী মাদ্রাসা',
    hex: '#047857',
    secondary: '#0f172a',
    accent: '#d97706',
    bgLight: 'bg-emerald-50',
    borderLight: 'border-emerald-200',
    textColor: 'text-emerald-700',
    description: 'চিরন্তন ইসলামিক ঐতিহ্য ও নূরানী শিক্ষার ভাবগাম্ভীর্যময় রঙ।',
  },
  {
    id: 'academic-navy',
    name: 'রয়্যাল একাডেমি নেভি ব্লু (Royal Navy)',
    category: 'মডেল হাইস্কুল ও একাডেমি',
    hex: '#1e40af',
    secondary: '#0f172a',
    accent: '#f59e0b',
    bgLight: 'bg-blue-50',
    borderLight: 'border-blue-200',
    textColor: 'text-blue-700',
    description: 'আধুনিক উচ্চ বিদ্যালয়, কলেজ ও বিজ্ঞান শিক্ষার বিশ্বস্ত প্রতীক।',
  },
  {
    id: 'forest-pine',
    name: 'ডিপ ফরেস্ট পাইন গ্রিন (Pine Green)',
    category: 'ঐতিহ্যবাহী দারুল উলুম',
    hex: '#065f46',
    secondary: '#022c22',
    accent: '#eab308',
    bgLight: 'bg-emerald-50',
    borderLight: 'border-emerald-300',
    textColor: 'text-emerald-800',
    description: 'গভীর আধ্যাত্মিক একাগ্রতা ও প্রাচীন মাদ্রাসার চিরন্তন গাম্ভীর্য।',
  },
  {
    id: 'imperial-indigo',
    name: 'নোবেল ইম্পেরিয়াল ইন্ডিগো (Imperial Indigo)',
    category: 'ক্যাডেট ও স্কলার্স একাডেমি',
    hex: '#4338ca',
    secondary: '#1e1b4b',
    accent: '#ec4899',
    bgLight: 'bg-indigo-50',
    borderLight: 'border-indigo-200',
    textColor: 'text-indigo-700',
    description: 'উচ্চাকাঙ্ক্ষী আধুনিক একাডেমি ও লিডারশিপ স্কুলগুলোর জন্য।',
  },
  {
    id: 'heritage-maroon',
    name: 'হেরিটেজ ক্রিসন মেরুন (Crimson Maroon)',
    category: 'ঐতিহ্যবাহী কলেজ ও একাডেমি',
    hex: '#991b1b',
    secondary: '#1c1917',
    accent: '#d97706',
    bgLight: 'bg-rose-50',
    borderLight: 'border-rose-200',
    textColor: 'text-rose-700',
    description: 'ঐতিহাসিক প্রতিষ্ঠান, স্বনামধন্য বোর্ড ও গভ. ইনস্টিটিউটের ক্লাসিক রঙ।',
  },
  {
    id: 'modern-teal',
    name: 'মডার্ন ইসলামিক টিল (Deep Teal)',
    category: 'আন্তর্জাতিক তাহফিজুল কুরআন',
    hex: '#0f766e',
    secondary: '#134e4a',
    accent: '#f97316',
    bgLight: 'bg-teal-50',
    borderLight: 'border-teal-200',
    textColor: 'text-teal-700',
    description: 'আধুনিক রুচিশীল ইসলামিক একাডেমি ও আন্তর্জাতিক হিফজখানা।',
  },
  {
    id: 'warm-amber',
    name: 'ওয়ার্ম আম্বার গোল্ড (Amber Gold)',
    category: 'নূরানী মক্তব ও কেজি স্কুল',
    hex: '#b45309',
    secondary: '#451a03',
    accent: '#059669',
    bgLight: 'bg-amber-50',
    borderLight: 'border-amber-200',
    textColor: 'text-amber-700',
    description: 'উষ্ণ, শিশু-বান্ধব ও আনন্দময় শিক্ষার প্রাণবন্ত পরিবেশ।',
  },
  {
    id: 'classic-slate',
    name: 'ক্লাসিক চারকোল স্লেট (Charcoal Slate)',
    category: 'টেকনিক্যাল ও পলিটেকনিক',
    hex: '#334155',
    secondary: '#0f172a',
    accent: '#2563eb',
    bgLight: 'bg-slate-100',
    borderLight: 'border-slate-300',
    textColor: 'text-slate-700',
    description: 'প্রফেশনাল, কারিগরি ও আইটি ইনস্টিটিউটের আধুনিক মিনিমালিজম।',
  },
];
