import React from 'react';
import {
  Megaphone,
  Plus,
  Search,
  Filter,
  Globe,
  Users,
  GraduationCap,
  Smartphone,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { NOTICE_CATEGORIES, NoticeChannelFilter } from './universalNoticeHelpers';

interface NoticeHeaderMetricsAndFiltersProps {
  canManageNotices: boolean;
  openCreateModal: () => void;
  totalNotices: number;
  webNoticesCount: number;
  studentNoticesCount: number;
  teacherNoticesCount: number;
  totalSmsSent: number;
  selectedChannel: NoticeChannelFilter;
  setSelectedChannel: (channel: NoticeChannelFilter) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
}

export const NoticeHeaderMetricsAndFilters: React.FC<NoticeHeaderMetricsAndFiltersProps> = ({
  canManageNotices,
  openCreateModal,
  totalNotices,
  webNoticesCount,
  studentNoticesCount,
  teacherNoticesCount,
  totalSmsSent,
  selectedChannel,
  setSelectedChannel,
  searchQuery,
  setSearchQuery,
  selectedCategory,
  setSelectedCategory,
}) => {
  return (
    <>
      {/* Top Banner & Command Center Header */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

        <div className="relative z-10 max-w-2xl space-y-2">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-500/30 text-emerald-200 text-xs font-black uppercase tracking-wider flex items-center gap-1.5 border border-emerald-400/30">
              <Megaphone size={14} className="animate-pulse text-amber-300" />
              সর্বজনীন কেন্দ্রীয় নোটিশ বোর্ড (Universal Broadcast Hub)
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black">
              ১-ক্লিকে মাল্টি-চ্যানেল
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
            এক জায়গা থেকে নোটিশ প্রকাশ করুন — সব জায়গায় স্বয়ংক্রিয়ভাবে পৌঁছে যাবে
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed font-sans">
            এখানে কোনো নোটিশ পাবলিশ করলে তা সাথে সাথে পাবলিক ওয়েবসাইট, শিক্ষার্থী ও অভিভাবক পোর্টাল, শিক্ষক প্যানেল এবং মোবাইল এসএমএস-এ একসাথে পৌঁছে যায়। আলাদা আলাদা কোথাও নোটিশ দেয়ার প্রয়োজন নেই।
          </p>
        </div>

        {canManageNotices && (
          <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full md:w-auto">
            <button
              onClick={openCreateModal}
              className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2 active:scale-95"
            >
              <Plus size={18} />
              <span>নতুন সর্বজনীন নোটিশ জারি করুন</span>
            </button>
          </div>
        )}
      </div>

      {/* Multi-Channel Distribution Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3.5">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট প্রকাশিত নোটিশ</span>
            <FileText size={18} className="text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-800 dark:text-white mt-2">{totalNotices} টি</div>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5 block">কেন্দ্রীয় আর্কাইভে সংরক্ষিত</span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">ওয়েবসাইট নোটিশ বোর্ড</span>
            <Globe size={18} className="text-teal-600" />
          </div>
          <div className="text-2xl font-black text-teal-700 dark:text-teal-300 mt-2">{webNoticesCount} টি</div>
          <span className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold mt-0.5 block">পাবলিক ফ্রন্টপেজে লাইভ</span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">অভিভাবক ও শিক্ষার্থী পোর্টাল</span>
            <GraduationCap size={18} className="text-indigo-600" />
          </div>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-300 mt-2">{studentNoticesCount} টি</div>
          <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold mt-0.5 block">সেলফ-সার্ভিস ড্যাশবোর্ডে</span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">শিক্ষক ও স্টাফ প্যানেল</span>
            <Users size={18} className="text-amber-600" />
          </div>
          <div className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-2">{teacherNoticesCount} টি</div>
          <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold mt-0.5 block">শিক্ষক নোটিশ ফিডে</span>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">প্রেরিত ইনস্ট্যান্ট SMS</span>
            <Smartphone size={18} className="text-rose-600" />
          </div>
          <div className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-2">{totalSmsSent} টি</div>
          <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-0.5 block">অভিভাবকদের মোবাইলে</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Channel Filters */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-xl w-full sm:w-auto">
            <button
              onClick={() => setSelectedChannel('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${selectedChannel === 'all' ? 'bg-white dark:bg-slate-800 text-emerald-800 dark:text-emerald-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}
            >
              সকল চ্যানেল ({totalNotices})
            </button>
            <button
              onClick={() => setSelectedChannel('web')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${selectedChannel === 'web' ? 'bg-white dark:bg-slate-800 text-teal-800 dark:text-teal-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}
            >
              <Globe size={13} />
              পাবলিক ওয়েবসাইট ({webNoticesCount})
            </button>
            <button
              onClick={() => setSelectedChannel('student')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${selectedChannel === 'student' ? 'bg-white dark:bg-slate-800 text-indigo-800 dark:text-indigo-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}
            >
              <GraduationCap size={13} />
              শিক্ষার্থী ও অভিভাবক ({studentNoticesCount})
            </button>
            <button
              onClick={() => setSelectedChannel('teacher')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${selectedChannel === 'teacher' ? 'bg-white dark:bg-slate-800 text-amber-800 dark:text-amber-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}
            >
              <Users size={13} />
              শিক্ষক প্যানেল ({teacherNoticesCount})
            </button>
            <button
              onClick={() => setSelectedChannel('urgent')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 ${selectedChannel === 'urgent' ? 'bg-white dark:bg-slate-800 text-rose-800 dark:text-rose-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'}`}
            >
              <AlertTriangle size={13} />
              জরুরি / ইমার্জেন্সি
            </button>
          </div>

          {/* Search Box */}
          <div className="relative w-full sm:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নোটিশের শিরোনাম, স্মারক বা বিষয় খুঁজুন..."
              className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
          <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
            <Filter size={12} /> ক্যাটাগরি ফিল্টার:
          </span>
          {NOTICE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all ${
                selectedCategory === cat.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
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
