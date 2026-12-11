import React, { useState } from 'react';
import { Calendar, Clock, MapPin, Search } from 'lucide-react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface PublicEventsTabProps {
  institution: any;
  isMadrasa: boolean;
  newsEvents: any[];
  setSelectedEventModal: (item: any) => void;
}

export const PublicEventsTab: React.FC<PublicEventsTabProps> = ({
  institution,
  isMadrasa,
  newsEvents,
  setSelectedEventModal,
}) => {
  const [eventSearchQuery, setEventSearchQuery] = useState('');
  const [selectedEventCategory, setSelectedEventCategory] = useState<'all' | 'Event' | 'News' | 'Achievement'>('all');

  const q = eventSearchQuery.toLowerCase().trim();
  const currentInstId = institution?.id || 'inst-001';
  const filtered = (newsEvents || []).filter((item) => {
    if (item.is_published === false) return false;
    if ((item.institution_id || 'inst-001') !== currentInstId) return false;
    const matchCat = selectedEventCategory === 'all' || item.type === selectedEventCategory;
    const matchQuery =
      !q ||
      (item.title || '').toLowerCase().includes(q) ||
      (item.summary || '').toLowerCase().includes(q) ||
      (item.location && item.location.toLowerCase().includes(q));
    return matchCat && matchQuery;
  });

  return (
    <main className="max-w-6xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-emerald-600" />
              ক্যাম্পাস কার্যক্রম ও আয়োজন
            </span>
            <h2 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              আসন্ন ইভেন্ট, সংবাদ ও সাফল্যের ইতিবৃত্ত
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {isMadrasa
                ? `${institution.name_bn}-এর সকল হিফজ সমাপনী অনুষ্ঠান, কেরাত প্রতিযোগিতা, অভিভাবক সমাবেশ ও বার্ষিক আয়োজন।`
                : `${institution.name_bn}-এর সকল বার্ষিক অনুষ্ঠান, বিজ্ঞান ও সাংস্কৃতিক উৎসব, অভিভাবক সমাবেশ ও বিশেষ আয়োজন।`}
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="ইভেন্ট বা সংবাদ খুঁজুন..."
              value={eventSearchQuery}
              onChange={(e) => setEventSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 pb-2">
          {[
            { id: 'all', label: 'সকল কার্যক্রম' },
            { id: 'Event', label: 'আসন্ন ইভেন্ট (Events)' },
            { id: 'News', label: 'প্রতিষ্ঠান সংবাদ (News)' },
            { id: 'Achievement', label: 'সাফল্য ও অর্জন (Achievements)' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedEventCategory(cat.id as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedEventCategory === cat.id
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Events Grid */}
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <Calendar className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700" />
            <p className="font-bold text-sm">এই ক্যাটাগরিতে কোনো ইভেন্ট পাওয়া যায়নি</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => setSelectedEventModal(item)}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md hover:border-emerald-500/50 transition-all cursor-pointer group flex flex-col"
              >
                <div className="relative h-48 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  {isSafeClientUrl(item.image_url, false) ? (
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-400">
                      <Calendar className="w-10 h-10" />
                    </div>
                  )}
                  <div className="absolute top-3 left-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs rounded-xl px-2.5 py-1 text-center shadow-xs">
                    <span className="text-base font-black text-emerald-800 dark:text-emerald-300 font-mono block leading-none">
                      {(item.date || '2026-08-15').split('-')[2] || '১৫'}
                    </span>
                    <span className="text-[10px] font-bold text-slate-500 uppercase">
                      {(item.date || '2026-08-15').split('-')[1] || '০৮'} মাস
                    </span>
                  </div>
                  <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-700 text-white shadow-xs">
                    {item.type === 'Event' ? 'ইভেন্ট' : item.type === 'News' ? 'সংবাদ' : 'সাফল্য'}
                  </span>
                </div>

                <div className="p-5 space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mb-1">
                      <Clock className="w-3.5 h-3.5" />
                      <span>তারিখ: {item.date}</span>
                    </div>
                    <h3 className="font-bold text-base text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-3 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 text-slate-500 text-[11px]">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span className="truncate max-w-[150px]">{item.location || `${institution.name_bn} ক্যাম্পাস`}</span>
                    </span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 group-hover:underline">
                      বিস্তারিত পড়ুন →
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
