import React from 'react';
import {
  MapPin,
  Calendar,
  Award,
  BookOpen,
  ArrowRight,
  GraduationCap,
  Layers,
} from 'lucide-react';
import heroCampusImg from '../../../assets/images/madrasah_campus_hero_1790856913447.jpg';
import annualEventImg from '../../../assets/images/madrasah_annual_event_1790856945662.jpg';
import { AcademicSubTab, PublicWebsiteTab } from './types';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { resolveInstitutionPrincipal } from '../../../utils/principalSyncHelpers';

interface PublicHomeProgramsAndEventsProps {
  institution: any;
  websiteConfig: any;
  isMadrasa: boolean;
  activeTeachers?: any[];
  instDepartments: any[];
  instClasses: any[];
  newsEvents: any[];
  setActiveTab: (tab: PublicWebsiteTab) => void;
  setSelectedAcademicDept: (deptId: string) => void;
  setAcademicSubTab: (tab: AcademicSubTab) => void;
  setSelectedEventModal: (item: any) => void;
}

export const PublicHomeProgramsAndEvents: React.FC<PublicHomeProgramsAndEventsProps> = ({
  institution,
  websiteConfig,
  isMadrasa,
  activeTeachers = [],
  instDepartments,
  instClasses,
  newsEvents,
  setActiveTab,
  setSelectedAcademicDept,
  setAcademicSubTab,
  setSelectedEventModal,
}) => {
  const principal = resolveInstitutionPrincipal(
    institution,
    activeTeachers,
    isMadrasa,
    websiteConfig?.principal_message_bn
  );

  return (
    <>
      {/* Principal's Message (Unified Single Source of Truth) */}
      <section className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-center gap-6">
        <div className="shrink-0 text-center">
          {principal.photo && isSafeClientUrl(principal.photo, false) ? (
            <img
              src={principal.photo}
              alt={principal.name || 'প্রতিষ্ঠান প্রধান'}
              className="w-24 h-28 sm:w-32 sm:h-36 rounded-2xl object-cover object-top border-2 border-emerald-500 shadow-md mx-auto"
            />
          ) : (
            <div className="w-24 h-28 sm:w-32 sm:h-36 rounded-2xl bg-emerald-50 dark:bg-emerald-950/80 border-2 border-emerald-500/60 shadow-md mx-auto flex items-center justify-center text-emerald-700 dark:text-emerald-300">
              <GraduationCap className="w-10 h-10 sm:w-12 sm:h-12" />
            </div>
          )}
          <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-2">
            {principal.name}
          </h4>
          <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
            {principal.designation}
          </p>
        </div>
        <div className="space-y-2 flex-1">
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
            {principal.designation ? `${principal.designation}-এর বাণী` : isMadrasa ? 'মুহতামিম / অধ্যক্ষের বাণী' : 'অধ্যক্ষ / প্রধান শিক্ষকের বাণী'}
          </span>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed text-justify">
            {principal.speech ||
              (isMadrasa
                ? `নাহমাদুহু ওয়া নুসাল্লি আলা রাসূলিহিল কারীম। ${institution.name_bn}-এর লক্ষ্য হচ্ছে কোমলমতি শিক্ষার্থীদের হৃদয়ে পবিত্র কুরআনের নূর প্রজ্জ্বলিত করা এবং একই সাথে আধুনিক বাংলা, ইংরেজি ও গণিতে তাদের দক্ষ নাগরিক হিসেবে গড়ে তোলা।`
                : `${institution.name_bn}-এর লক্ষ্য হচ্ছে শিক্ষার্থীদের যুগোপযোগী জ্ঞান, নৈতিক মূল্যবোধ ও আধুনিক প্রযুক্তিতে দক্ষ সুনাগরিক হিসেবে গড়ে তোলা। সম্মানিত অভিভাবক ও শুভানুধ্যায়ীদের আন্তরিক সহযোগিতায় এ প্রতিষ্ঠান এগিয়ে যাচ্ছে।`)}
          </p>
        </div>
      </section>

      {/* Academic Departments & Curriculums */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              আমাদের বিভাগসমূহ
            </span>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              {isMadrasa ? 'দ্বীনি ও আধুনিক শিক্ষার সমন্বিত পাঠ্যক্রম' : 'আধুনিক ও মানসম্মত একাডেমিক পাঠ্যক্রম'}
            </h3>
          </div>
          <button
            onClick={() => setActiveTab('academic')}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 flex items-center gap-1 group"
          >
            <span>বিস্তারিত দেখুন</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {instDepartments.map((dept, idx) => {
            const deptClasses = instClasses.filter((c) => c.department === dept.id);
            const deptSeats = deptClasses.reduce((acc, c) => acc + (c.total_seats || 40), 0);
            const colors = [
              { bg: 'bg-emerald-50 dark:bg-emerald-950', text: 'text-emerald-700 dark:text-emerald-300', icon: BookOpen },
              { bg: 'bg-amber-50 dark:bg-amber-950', text: 'text-amber-700 dark:text-amber-300', icon: Award },
              { bg: 'bg-teal-50 dark:bg-teal-950', text: 'text-teal-700 dark:text-teal-300', icon: GraduationCap },
              { bg: 'bg-purple-50 dark:bg-purple-950', text: 'text-purple-700 dark:text-purple-300', icon: Layers },
            ];
            const theme = colors[idx % colors.length];
            const IconComp = theme.icon;

            return (
              <div
                key={dept.id}
                onClick={() => {
                  setSelectedAcademicDept(dept.id);
                  setAcademicSubTab('classes');
                  setActiveTab('academic');
                }}
                className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:border-emerald-500/50 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className={`w-9 h-9 rounded-xl ${theme.bg} ${theme.text} flex items-center justify-center font-bold`}>
                    <IconComp className="w-5 h-5" />
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">
                      {dept.name_bn}
                    </h4>
                    <span className="text-[10px] text-slate-400 font-medium">
                      {dept.name_en}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {deptClasses.length > 0
                      ? `সক্রিয় শ্রেণি: ${deptClasses.map((c) => c.name_bn).slice(0, 3).join(', ')}${deptClasses.length > 3 ? '...' : ''}`
                      : 'দ্বীনি ও আধুনিক শিক্ষার মানসম্মত পাঠদান'}
                  </p>
                </div>

                <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                    {deptClasses.length}টি শ্রেণি • {deptSeats} আসন
                  </span>
                  <span className="text-slate-400 group-hover:text-emerald-600 flex items-center gap-0.5 font-semibold">
                    বিস্তারিত <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 1. UPCOMING EVENTS & NEWS */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-emerald-600" />
              ক্যাম্পাস কার্যক্রম ও ক্যালেন্ডার
            </span>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">
              আসন্ন ইভেন্ট ও সাম্প্রতিক সংবাদ
            </h3>
          </div>
          <button
            onClick={() => setActiveTab('events')}
            className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 flex items-center gap-1 group self-start sm:self-auto"
          >
            <span>সকল ইভেন্ট ও সংবাদ</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        {(() => {
          const publishedHomeEvents = (newsEvents || [])
            .filter(
              (item) =>
                item.is_published !== false &&
                (item.institution_id || 'inst-001') === (institution?.id || 'inst-001')
            )
            .slice(0, 3);
          if (publishedHomeEvents.length === 0) {
            return (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
                <Calendar className="w-9 h-9 mx-auto text-slate-300 dark:text-slate-700" />
                <p className="font-bold text-sm text-slate-600 dark:text-slate-300">
                  বর্তমানে কোনো আসন্ন ইভেন্ট বা সংবাদ প্রকাশিত হয়নি
                </p>
                <p className="text-xs text-slate-400">
                  নতুন প্রাতিষ্ঠানিক আয়োজন বা সংবাদ প্রকাশিত হলে এখানে প্রদর্শিত হবে।
                </p>
              </div>
            );
          }
          return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {publishedHomeEvents.map((item) => {
                const eventImg =
                  item.image_url && isSafeClientUrl(item.image_url, false)
                    ? item.image_url
                    : isMadrasa
                    ? annualEventImg
                    : heroCampusImg;
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedEventModal({ ...item, image_url: eventImg })}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs hover:shadow-md hover:border-emerald-500/50 transition-all cursor-pointer group flex flex-col"
                  >
                    <div className="relative h-44 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <img
                        src={eventImg}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute top-3 left-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs rounded-xl px-2.5 py-1 text-center shadow-xs">
                        <span className="text-sm font-black text-emerald-800 dark:text-emerald-300 font-mono block leading-none">
                          {(item.date || '2026-08-15').split('-')[2] || '১৫'}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 uppercase">
                          {(item.date || '2026-08-15').split('-')[1] || '০৮'} মাস
                        </span>
                      </div>
                      <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-700 text-white shadow-xs">
                        {item.type === 'Event' ? 'ইভেন্ট' : item.type === 'News' ? 'সংবাদ' : 'সাফল্য'}
                      </span>
                    </div>

                    <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors line-clamp-2">
                          {item.title}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                          {item.summary}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          <span className="truncate max-w-[140px]">{item.location || `${institution.name_bn} ক্যাম্পাস`}</span>
                        </span>
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold group-hover:underline">
                          বিস্তারিত পড়ুন →
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </section>
    </>
  );
};
