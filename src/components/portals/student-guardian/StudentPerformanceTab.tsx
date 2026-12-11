import React, { useState } from 'react';
import {
  Clock,
  ExternalLink,
  Heart,
  Image,
  Play,
  Sparkles,
  Trophy,
  Video,
} from 'lucide-react';
import { PERFORMANCE_CATEGORIES } from './studentGuardianHelpers';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface StudentPerformanceTabProps {
  student: any;
  myPerformances: any[];
  likeStudentPerformance: (id: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  onSelectMedia: (perf: any) => void;
}

export const StudentPerformanceTab: React.FC<StudentPerformanceTabProps> = ({
  student,
  myPerformances,
  likeStudentPerformance,
  showToast,
  onSelectMedia,
}) => {
  const [perfMediaTypeFilter, setPerfMediaTypeFilter] = useState<'all' | 'photo' | 'video'>('all');
  const [perfCategoryFilter, setPerfCategoryFilter] = useState<string>('all');

  const filtered = myPerformances.filter((p) => {
    const matchType = perfMediaTypeFilter === 'all' || p.media_type === perfMediaTypeFilter;
    const matchCat = perfCategoryFilter === 'all' || p.category === perfCategoryFilter;
    return matchType && matchCat;
  });

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2">
      {/* Header Showcase Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-900 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden shadow-lg">
        <div className="absolute top-0 right-0 w-80 h-80 bg-white/5 rounded-bl-full pointer-events-none -z-0"></div>
        <div className="absolute -bottom-10 -left-10 w-48 h-48 bg-amber-400/10 rounded-full blur-2xl pointer-events-none"></div>

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold border border-amber-400/30">
              <Trophy size={14} className="text-amber-400" />
              <span>শিক্ষার্থীর মেধা ও সাংস্কৃতিক পারফরম্যান্স হাব</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{student.name_bn}-এর পারফরম্যান্স গ্যালারি</h2>
            <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl leading-relaxed">
              কুরআন তিলাওয়াত, হিফজ, ইসলামিক নাশীদ, হামদ-নাত, বক্তৃতা, সুন্দর হাতের লেখা এবং খেলাধুলায় শিক্ষার্থীর অংশগ্রহণ ও অর্জনের ভিডিও এবং ছবি।
            </p>
          </div>

          {/* Summary Counters */}
          <div className="grid grid-cols-3 gap-2.5 shrink-0 bg-white/10 backdrop-blur-md p-3.5 rounded-2xl border border-white/15 text-center">
            <div className="px-3 py-1">
              <span className="block text-xl sm:text-2xl font-black text-white">{myPerformances.length}</span>
              <span className="text-[10px] text-emerald-200 font-medium">মোট পারফরম্যান্স</span>
            </div>
            <div className="px-3 py-1 border-x border-white/15">
              <span className="block text-xl sm:text-2xl font-black text-amber-300">
                {myPerformances.filter((p) => p.appreciation_badge).length}
              </span>
              <span className="text-[10px] text-emerald-200 font-medium">পুরস্কার ও পদক</span>
            </div>
            <div className="px-3 py-1">
              <span className="block text-xl sm:text-2xl font-black text-cyan-300">
                {myPerformances.reduce((sum, p) => sum + (p.likes_count || 0), 0)}
              </span>
              <span className="text-[10px] text-emerald-200 font-medium">মোট প্রশংসা</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filtering Controls Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Media Type Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
          <button
            onClick={() => setPerfMediaTypeFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
              perfMediaTypeFilter === 'all'
                ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            সকল ({myPerformances.length})
          </button>
          <button
            onClick={() => setPerfMediaTypeFilter('video')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
              perfMediaTypeFilter === 'video'
                ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Video size={13} />
            ভিডিও ({myPerformances.filter((p) => p.media_type === 'video').length})
          </button>
          <button
            onClick={() => setPerfMediaTypeFilter('photo')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${
              perfMediaTypeFilter === 'photo'
                ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Image size={13} />
            ছবি ({myPerformances.filter((p) => p.media_type === 'photo').length})
          </button>
        </div>

        {/* Category Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 shrink-0 font-medium">ক্যাটাগরি:</span>
          <select
            value={perfCategoryFilter}
            onChange={(e) => setPerfCategoryFilter(e.target.value)}
            className="w-full sm:w-auto bg-slate-100 dark:bg-slate-900 border-0 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 dark:text-white outline-none cursor-pointer"
          >
            <option value="all">সকল বিষয় ও প্রতিযোগিতা</option>
            {PERFORMANCE_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Performances Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl p-12 text-center border border-dashed border-slate-200 dark:border-slate-700 space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto">
            <Sparkles size={32} />
          </div>
          <h3 className="font-bold text-lg text-slate-800 dark:text-slate-100">
            {perfMediaTypeFilter !== 'all' || perfCategoryFilter !== 'all'
              ? 'নির্বাচিত ফিল্টারে কোনো পারফরম্যান্স পাওয়া যায়নি'
              : 'এখনো কোনো পারফরম্যান্স আপলোড করা হয়নি'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            শিক্ষক বা প্রতিষ্ঠান কর্তৃপক্ষ যখন এই শিক্ষার্থীর জন্য নতুন ছবি বা ভিডিও আপলোড করবেন, তা স্বয়ংক্রিয়ভাবে এখানে প্রদর্শিত হবে।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((perf) => (
            <div
              key={perf.id}
              className="bg-white dark:bg-slate-800 rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-700 hover:border-emerald-500/60 transition-all duration-300 shadow-sm hover:shadow-xl flex flex-col group"
            >
              {/* Media Thumbnail Container */}
              <div
                onClick={() => onSelectMedia(perf)}
                className="relative aspect-video bg-slate-900 overflow-hidden cursor-pointer group"
              >
                {(() => {
                  const safeThumbUrl = isSafeClientUrl(perf.thumbnail_url, false) ? perf.thumbnail_url : '';
                  const safeMediaUrl = isSafeClientUrl(perf.media_url, false) ? perf.media_url : '';
                  if (perf.media_type === 'video' && !safeThumbUrl && safeMediaUrl) {
                    return (
                      <video
                        src={safeMediaUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-cover opacity-90"
                      />
                    );
                  }
                  if (safeThumbUrl || safeMediaUrl) {
                    return (
                      <img
                        src={safeThumbUrl || safeMediaUrl}
                        alt={perf.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90 group-hover:opacity-100"
                        loading="lazy"
                      />
                    );
                  }
                  return (
                    <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400">
                      {perf.media_type === 'video' ? <Video size={36} /> : <Image size={36} />}
                    </div>
                  );
                })()}

                {/* Top Badges */}
                <div className="absolute top-3 inset-x-3 flex items-start justify-between pointer-events-none gap-2">
                  <span className="px-2.5 py-1 rounded-xl text-[11px] font-bold backdrop-blur-md bg-slate-900/80 text-white flex items-center gap-1.5 shadow-md">
                    {perf.media_type === 'video' ? (
                      <Video size={12} className="text-rose-400" />
                    ) : (
                      <Image size={12} className="text-cyan-400" />
                    )}
                    <span>{perf.category}</span>
                  </span>

                  {perf.appreciation_badge && (
                    <span className="px-2.5 py-1 rounded-xl text-[11px] font-black backdrop-blur-md bg-amber-500 text-slate-950 flex items-center gap-1 shadow-md">
                      <Trophy size={12} />
                      <span>{perf.appreciation_badge}</span>
                    </span>
                  )}
                </div>

                {/* Center Play Button for Video or Zoom for Image */}
                <div className="absolute inset-0 flex items-center justify-center">
                  {perf.media_type === 'video' ? (
                    <div className="w-14 h-14 rounded-full bg-rose-600/90 text-white flex items-center justify-center shadow-xl group-hover:scale-110 group-hover:bg-rose-600 transition-all duration-300">
                      <Play size={24} className="fill-white ml-0.5" />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-slate-900/60 backdrop-blur-md text-white flex items-center justify-center opacity-0 group-hover:opacity-100 group-hover:scale-110 transition-all duration-300">
                      <Sparkles size={20} className="text-amber-300" />
                    </div>
                  )}
                </div>

                {/* Bottom Gradient Overlay */}
                <div className="absolute bottom-0 inset-x-0 h-16 bg-gradient-to-t from-slate-950/80 to-transparent pointer-events-none flex items-end p-3">
                  <span className="text-[11px] text-white/90 font-mono flex items-center gap-1">
                    <Clock size={11} /> {perf.performance_date}
                  </span>
                </div>
              </div>

              {/* Details */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <h4
                    onClick={() => onSelectMedia(perf)}
                    className="font-bold text-base text-slate-900 dark:text-white line-clamp-2 hover:text-emerald-600 cursor-pointer transition-colors"
                  >
                    {perf.title}
                  </h4>

                  {perf.score !== undefined && perf.score !== null && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500 font-medium">অর্জিত স্কোর:</span>
                      <span className="px-2 py-0.5 rounded-md font-mono font-bold text-xs bg-emerald-50 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {perf.score} / ১০০
                      </span>
                    </div>
                  )}

                  {perf.remarks && (
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-100 dark:border-slate-700/60 text-xs text-slate-600 dark:text-slate-300 italic">
                      "{perf.remarks}"
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-400 text-[11px]">আপলোড: {perf.uploaded_by_name || 'শিক্ষক'}</span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        likeStudentPerformance(perf.id);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/50 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                      title="মাশাআল্লাহ বলুন ও লাইক দিন"
                    >
                      <Heart size={14} className="fill-rose-500 text-rose-500" />
                      <span>মাশাআল্লাহ ({perf.likes_count || 0})</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSelectMedia(perf)}
                      className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-700 transition-colors cursor-pointer"
                      title="সম্পূর্ণ দেখুন"
                    >
                      <ExternalLink size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
