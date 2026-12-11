import React from 'react';
import {
  Camera,
  Filter,
  GraduationCap,
  Image as ImageIcon,
  Plus,
  Search,
  Sparkles,
  Trophy,
  Video,
} from 'lucide-react';
import { Student, StudentPerformance } from '../../../types';
import { PERFORMANCE_CATEGORY_FILTERS } from './studentPerformanceHelpers';

interface PerformanceHeaderAndFiltersProps {
  isMadrasa: boolean;
  canManagePerformance: boolean;
  studentPerformances: StudentPerformance[];
  classes: any[];
  students: Student[];
  selectedClassId: string;
  setSelectedClassId: (val: string) => void;
  selectedStudentFilter: string;
  setSelectedStudentFilter: (val: string) => void;
  selectedMediaType: 'all' | 'photo' | 'video';
  setSelectedMediaType: (val: 'all' | 'photo' | 'video') => void;
  selectedCategory: string;
  setSelectedCategory: (val: string) => void;
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  onOpenNewUpload: () => void;
  onOpenStudentPortal: () => void;
}

export const PerformanceHeaderAndFilters: React.FC<PerformanceHeaderAndFiltersProps> = ({
  isMadrasa,
  canManagePerformance,
  studentPerformances,
  classes,
  students,
  selectedClassId,
  setSelectedClassId,
  selectedStudentFilter,
  setSelectedStudentFilter,
  selectedMediaType,
  setSelectedMediaType,
  selectedCategory,
  setSelectedCategory,
  searchQuery,
  setSearchQuery,
  onOpenNewUpload,
  onOpenStudentPortal,
}) => {
  return (
    <>
      {/* Top Hero Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-400/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>ছাত্র-ছাত্রীদের প্রতিভা ও পারফরম্যান্স হাব</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black leading-tight text-white">
              শিক্ষার্থী পারফরম্যান্স ছবি ও ভিডিও আপলোডার
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed">
              {isMadrasa
                ? 'এখানে শিক্ষার্থীদের কেরাত, হিফজ, হামদ-নাত, হস্তলিপি, বক্তৃতা ও খেলাধুলার ছবি ও ভিডিও সরাসরি নির্দিষ্ট শিক্ষার্থী নির্বাচন করে আপলোড করুন। শিক্ষার্থীরা ও তাদের অভিভাবক নিজ নিজ পোর্টালে এই পারফরম্যান্সগুলো দেখতে পাবেন।'
                : 'এখানে শিক্ষার্থীদের একাডেমিক কুইজ, বিতর্ক, হস্তলিপি, বক্তৃতা, সাংস্কৃতিক অনুষ্ঠান ও খেলাধুলার ছবি ও ভিডিও সরাসরি নির্দিষ্ট শিক্ষার্থী নির্বাচন করে আপলোড করুন। শিক্ষার্থীরা ও তাদের অভিভাবক নিজ নিজ পোর্টালে এই পারফরম্যান্সগুলো দেখতে পাবেন।'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {canManagePerformance && (
              <button
                onClick={onOpenNewUpload}
                className="px-5 py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-black text-xs sm:text-sm rounded-2xl shadow-lg transition-all hover:scale-105 active:scale-95 flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                <span>নতুন পারফরম্যান্স আপলোড</span>
              </button>
            )}

            <button
              onClick={onOpenStudentPortal}
              className="px-4 py-3 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-2xl border border-white/20 transition-all flex items-center gap-2"
            >
              <GraduationCap className="w-4 h-4 text-emerald-300" />
              <span>শিক্ষার্থী পোর্টালে ভিউ দেখুন</span>
            </button>
          </div>
        </div>

        {/* Quick Statistics Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-6 mt-6 border-t border-white/10 text-xs">
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-emerald-200 block">মোট পারফরম্যান্স</span>
              <span className="text-lg font-black font-mono">{studentPerformances.length} টি</span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-blue-200 block">ফটো ও ক্যালিগ্রাফি</span>
              <span className="text-lg font-black font-mono">
                {studentPerformances.filter((p) => p.media_type === 'photo').length} টি
              </span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-300 flex items-center justify-center font-bold">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-rose-200 block">ভিডিও ও তেলাওয়াত</span>
              <span className="text-lg font-black font-mono">
                {studentPerformances.filter((p) => p.media_type === 'video').length} টি
              </span>
            </div>
          </div>

          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-300 flex items-center justify-center font-bold">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-amber-200 block">পুরস্কৃত শিক্ষার্থী</span>
              <span className="text-lg font-black font-mono">
                {new Set(studentPerformances.flatMap((p) => p.student_ids)).size} জন
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl p-5 border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {/* Class Filter */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              শ্রেণি অনুযায়ী ফিল্টার
            </label>
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                setSelectedStudentFilter('all');
              }}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">সকল শ্রেণি ({classes.length}টি)</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {cls.name_bn}
                </option>
              ))}
            </select>
          </div>

          {/* Student Filter */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              নির্দিষ্ট শিক্ষার্থী
            </label>
            <select
              value={selectedStudentFilter}
              onChange={(e) => setSelectedStudentFilter(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">সকল শিক্ষার্থী</option>
              {(selectedClassId === 'all' ? students : students.filter((s) => s.class_id === selectedClassId)).map(
                (s) => (
                  <option key={s.id} value={s.id}>
                    রোল {s.roll_no || '০১'} - {s.name_bn} ({s.student_id})
                  </option>
                )
              )}
            </select>
          </div>

          {/* Media Type Filter */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              মিডিয়া ফরম্যাট
            </label>
            <div className="flex p-1 bg-slate-100 dark:bg-slate-900 rounded-xl">
              <button
                type="button"
                onClick={() => setSelectedMediaType('all')}
                className={`flex-1 py-1.5 rounded-lg font-bold text-xs transition-all ${
                  selectedMediaType === 'all'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                সব
              </button>
              <button
                type="button"
                onClick={() => setSelectedMediaType('photo')}
                className={`flex-1 py-1.5 rounded-lg font-bold text-xs transition-all flex items-center justify-center gap-1 ${
                  selectedMediaType === 'photo'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>ছবি</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedMediaType('video')}
                className={`flex-1 py-1.5 rounded-lg font-bold text-xs transition-all flex items-center justify-center gap-1 ${
                  selectedMediaType === 'video'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>ভিডিও</span>
              </button>
            </div>
          </div>

          {/* Search Box */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              অনুসন্ধান
            </label>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                placeholder="শিক্ষার্থীর নাম, রোল বা শিরোনাম..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Category Pills Filter */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-700 text-xs">
          <span className="font-bold text-slate-500 mr-1 flex items-center gap-1">
            <Filter className="w-3.5 h-3.5" /> ক্যাটাগরি:
          </span>
          {PERFORMANCE_CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all ${
                selectedCategory === cat.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
};
