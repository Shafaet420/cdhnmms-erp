import React, { useState } from 'react';
import { Award, Eye, Play, Sparkles } from 'lucide-react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface PublicGalleryPerformancesProps {
  institution: any;
  isMadrasa: boolean;
  studentPerformances: any[];
  setSelectedPerformanceModal: (perf: any) => void;
}

export const PublicGalleryPerformances: React.FC<PublicGalleryPerformancesProps> = ({
  institution,
  isMadrasa,
  studentPerformances,
  setSelectedPerformanceModal,
}) => {
  const [selectedPerfCategory, setSelectedPerfCategory] = useState<string>('all');

  const currentInstId = institution.id || 'inst-001';
  const perfCategoryLabelMap: Record<string, string> = {
    Qiraat: 'কুরআন তিলাওয়াত',
    Hifz: 'হিফজুল কুরআন',
    Nasheed: isMadrasa ? 'ইসলামিক নাশীদ' : 'সংগীত ও আবৃত্তি',
    Handwriting: 'হস্তলিপি ও চিত্রাঙ্কন',
    Speech: 'বক্তৃতা ও বিতর্ক',
    Sports: 'ক্রীড়া ও প্রতিযোগিতা',
    Academic: 'একাডেমিক ও বিজ্ঞান মেধা',
    General: 'সাধারণ অর্জন',
  };
  const badgeLabelMap: Record<string, string> = {
    First_Prize: '১ম পুরস্কার',
    Second_Prize: '২য় পুরস্কার',
    Third_Prize: '৩য় পুরস্কার',
    Outstanding: 'অসাধারণ নৈপুণ্য',
    Excellent: 'কৃতিত্বপূর্ণ',
    Special_Award: 'বিশেষ সম্মাননা',
    Good: 'প্রশংসনীয়',
  };

  const instPerformances = (studentPerformances || []).filter(
    (p) =>
      (p.institution_id || 'inst-001') === currentInstId &&
      p.is_public === true &&
      String(p.approval_status || '').toLowerCase() === 'approved' &&
      (selectedPerfCategory === 'all' || p.category === selectedPerfCategory)
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5 pb-2">
        {(isMadrasa
          ? [
              { id: 'all', label: 'সকল পারফরম্যান্স' },
              { id: 'Qiraat', label: 'কুরআন তিলাওয়াত (ক্বিরাআত)' },
              { id: 'Hifz', label: 'হিফজুল কুরআন' },
              { id: 'Nasheed', label: 'ইসলামিক নাশীদ' },
              { id: 'Handwriting', label: 'হস্তলিপি ও ক্যালিগ্রাফি' },
              { id: 'Speech', label: 'বক্তৃতা ও সিরাত' },
              { id: 'Sports', label: 'ক্রীড়া ও শারীরিক কসরত' },
              { id: 'Academic', label: 'একাডেমিক মেধা' },
            ]
          : [
              { id: 'all', label: 'সকল মেধা ও অর্জন' },
              { id: 'Academic', label: 'বিজ্ঞান, রোবটিক্স ও একাডেমিক মেধা' },
              { id: 'Speech', label: 'বিতর্ক ও উপস্থিত বক্তৃতা' },
              { id: 'Handwriting', label: 'চিত্রাঙ্কন ও সুন্দর হস্তলিপি' },
              { id: 'Sports', label: 'বার্ষিক ক্রীড়া ও কুচকাওয়াজ' },
              { id: 'Nasheed', label: 'সাংস্কৃতিক ও সংগীত পরিবেশনা' },
            ]
        ).map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedPerfCategory(cat.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
              selectedPerfCategory === cat.id
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Performance Cards */}
      {instPerformances.length === 0 ? (
        <div className="p-12 text-center text-slate-400 space-y-2">
          <Sparkles className="w-12 h-12 mx-auto text-amber-400" />
          <p className="font-bold text-sm">এই ক্যাটাগরিতে কোনো শিক্ষার্থীর পারফরম্যান্স পাওয়া যায়নি</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {instPerformances.map((perf) => (
            <div
              key={perf.id}
              onClick={() => setSelectedPerformanceModal(perf)}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-lg hover:border-emerald-500/50 transition-all flex flex-col group cursor-pointer"
            >
              <div className="relative h-48 bg-slate-900 overflow-hidden">
                {perf.media_type === 'video' && !perf.thumbnail_url ? (
                  isSafeClientUrl(perf.media_url, false) ? (
                    <video
                      src={perf.media_url}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover opacity-90"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-800" />
                  )
                ) : isSafeClientUrl(perf.thumbnail_url || perf.media_url, false) ? (
                  <img
                    src={perf.thumbnail_url || perf.media_url}
                    alt={perf.title}
                    className="w-full h-full object-cover group-hover:scale-105 opacity-90 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-800" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-between p-3.5 text-white">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-600 text-white shadow-xs">
                      {perfCategoryLabelMap[perf.category] || perf.category}
                    </span>
                    {perf.appreciation_badge && (
                      <span className="text-[10px] bg-amber-400 text-slate-950 font-bold px-2 py-0.5 rounded-md shadow-xs flex items-center gap-1">
                        <Award size={10} />
                        {badgeLabelMap[perf.appreciation_badge] || perf.appreciation_badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-center my-auto">
                    {perf.media_type === 'video' ? (
                      <div className="w-12 h-12 rounded-full bg-rose-600/90 group-hover:bg-rose-600 group-hover:scale-110 text-white flex items-center justify-center shadow-xl transition-all">
                        <Play className="w-6 h-6 ml-0.5 fill-current" />
                      </div>
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-slate-900/60 backdrop-blur-md text-white flex items-center justify-center group-hover:scale-110 transition-all">
                        <Eye className="w-5 h-5 text-amber-300" />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono">
                    <span>{perf.performance_date}</span>
                    {perf.score !== undefined && (
                      <span className="font-bold text-amber-300">স্কোর: {perf.score}/১০০</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors line-clamp-2">
                    {perf.title}
                  </h3>
                  {perf.student_names && perf.student_names.length > 0 && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium mt-1">
                      অংশগ্রহণকারী: {perf.student_names.join(', ')}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                  <span className="flex items-center gap-1 text-rose-500 font-bold">
                    ❤️ {perf.likes_count || 0} প্রশংসা
                  </span>
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold group-hover:underline">
                    বিস্তারিত দেখুন →
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
