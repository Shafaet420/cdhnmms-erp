import React from 'react';
import {
  Award,
  BookOpen,
  UserPlus,
  QrCode,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  GraduationCap,
  Users,
} from 'lucide-react';
import { LayoutTheme, PublicWebsiteTab } from '../types';
import {
  doesMarkMatchStudent,
  evaluateStudentMarksAggregate,
} from '../../../../utils/examGradingEngine';

interface PublicHomeStatsStripProps {
  institution: any;
  publicStats?: {
    totalStudents: number;
    activeTeachers: number;
    publishedExamPassRate: number | null;
    evaluatedStudentsCount: number;
  } | null;
  isMadrasa: boolean;
  activeLayoutTheme: LayoutTheme;
  notices: any[];
  students: any[];
  activeTeachers: any[];
  instDepartments: any[];
  instClasses: any[];
  totalSeats: number;
  exams: any[];
  examMarks: any[];
  subjects?: any[];
  setActiveTab: (tab: PublicWebsiteTab) => void;
  setSelectedPublicNotice: (notice: any) => void;
  onOpenVerifyModal: () => void;
}

export const PublicHomeStatsStrip: React.FC<PublicHomeStatsStripProps> = ({
  institution,
  publicStats,
  isMadrasa,
  activeLayoutTheme,
  notices,
  students,
  activeTeachers,
  instDepartments,
  instClasses,
  totalSeats,
  exams,
  examMarks,
  subjects = [],
  setActiveTab,
  setSelectedPublicNotice,
  onOpenVerifyModal,
}) => {
  const latestWebNotice = notices.find((n) => n.distribute_to_web !== false) || notices[0];

  const statItems = (() => {
    const publishedExamIds = new Set(
      exams
        .filter((e) => e.status === 'Published' || Boolean(e.approved_by_principal))
        .map((e) => e.id)
    );
    const latestPublishedExamId = [...exams]
      .reverse()
      .find((e) => publishedExamIds.has(e.id))?.id;
    const marksByStudent = new Map<string, typeof examMarks>();
    if (latestPublishedExamId) {
      for (const m of examMarks) {
        if (m.exam_id !== latestPublishedExamId) continue;
        const matched = students.find((s) => doesMarkMatchStudent(m, s));
        if (!matched) continue;
        const canonicalId = String(matched.id || matched.student_id || m.student_id || '');
        if (!canonicalId) continue;
        const list = marksByStudent.get(canonicalId) || [];
        list.push(m);
        marksByStudent.set(canonicalId, list);
      }
    }
    const evaluatedStudentsCount = marksByStudent.size;
    let passedStudentsCount = 0;
    marksByStudent.forEach((sMarks) => {
      const agg = evaluateStudentMarksAggregate({
        marks: sMarks,
        subjects,
        isMadrasa,
      });
      if (agg.enteredCount > 0 && agg.isPassed) passedStudentsCount++;
    });
    const localPassRateVal =
      evaluatedStudentsCount > 0
        ? `${Math.round((passedStudentsCount / evaluatedStudentsCount) * 100)}%`
        : 'প্রযোজ্য নয়';
    const passRateVal =
      publicStats &&
      typeof publicStats.evaluatedStudentsCount === 'number' &&
      publicStats.evaluatedStudentsCount > 0 &&
      typeof publicStats.publishedExamPassRate === 'number'
        ? `${publicStats.publishedExamPassRate}%`
        : localPassRateVal;
    const totalStudentsCount =
      publicStats && typeof publicStats.totalStudents === 'number'
        ? publicStats.totalStudents
        : students.length;
    const activeTeachersCount =
      activeTeachers.length > 0
        ? activeTeachers.length
        : publicStats && typeof publicStats.activeTeachers === 'number'
        ? publicStats.activeTeachers
        : 0;
    const deptSummary =
      instDepartments.length > 0
        ? instDepartments
            .map((d) => d.name_bn)
            .slice(0, 2)
            .join(' ও ')
        : isMadrasa
        ? 'নূরানী ও হিফজ বিভাগ'
        : 'একাডেমিক বিভাগসমূহ';

    return [
      {
        label: 'মোট শিক্ষার্থী',
        value: `${totalStudentsCount}`,
        sub: deptSummary,
        icon: Users,
        color: 'text-emerald-600',
      },
      {
        label: isMadrasa ? 'অভিজ্ঞ উস্তাদ ও শিক্ষক' : 'অভিজ্ঞ শিক্ষকমণ্ডলী',
        value: `${activeTeachersCount}`,
        sub: isMadrasa ? 'প্রশিক্ষিত ও অভিজ্ঞ অনুষদ' : 'উচ্চশিক্ষিত ও প্রশিক্ষিত অনুষদ',
        icon: GraduationCap,
        color: 'text-amber-600',
      },
      {
        label: 'সক্রিয় বিভাগ ও শ্রেণি',
        value: `${instDepartments.length} / ${instClasses.length}`,
        sub: `মোট আসন সংখ্যা: ${totalSeats}`,
        icon: Award,
        color: 'text-teal-600',
      },
      {
        label: 'পরীক্ষায় পাসের হার',
        value: passRateVal,
        sub: 'ধারাবাহিক একাডেমিক সাফল্য',
        icon: ShieldCheck,
        color: 'text-indigo-600',
      },
    ];
  })();

  return (
    <>
      {/* Theme-Specific Quick Service & Heritage Showcase Bar */}
      {activeLayoutTheme === 'classic_islamic' && (
        <section className="bg-gradient-to-r from-emerald-900 via-teal-900 to-emerald-950 rounded-2xl p-4 sm:p-5 text-white border border-amber-400/30 shadow-md">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3.5 items-center">
            <div className="md:col-span-1 border-b md:border-b-0 md:border-r border-emerald-700/60 pb-3 md:pb-0 md:pr-4">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-[10px] font-bold border border-amber-400/30 mb-1">
                কুরআন ও সুন্নাহর আলোকবর্তিকা
              </span>
              <h3 className="font-black text-sm sm:text-base text-amber-200">
                দ্বীনি ও আধুনিক শিক্ষার সমন্বিত মারকাজ
              </h3>
            </div>
            <div className="md:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div
                onClick={() => setActiveTab('academic')}
                className="p-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 cursor-pointer transition-all flex items-center gap-3"
              >
                <div className="p-2 rounded-lg bg-amber-400/20 text-amber-300 shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-black text-white">সহীহ কুরআন ও হিফজ</div>
                  <div className="text-[11px] text-emerald-200">আন্তর্জাতিক মানের তাজবীদ ও কারিকুলাম</div>
                </div>
              </div>
              <div
                onClick={() => setActiveTab('apply')}
                className="p-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 cursor-pointer transition-all flex items-center gap-3"
              >
                <div className="p-2 rounded-lg bg-emerald-400/20 text-emerald-300 shrink-0">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-black text-white">অনলাইন ভর্তি ও আবাসন</div>
                  <div className="text-[11px] text-emerald-200">নিরাপদ ছাত্রাবাস ও সার্বক্ষণিক তত্ত্বাবধান</div>
                </div>
              </div>
              <div
                onClick={onOpenVerifyModal}
                className="p-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 cursor-pointer transition-all flex items-center gap-3"
              >
                <div className="p-2 rounded-lg bg-amber-400/20 text-amber-300 shrink-0">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-black text-white">সনদ ও ফলাফল যাচাই</div>
                  <div className="text-[11px] text-emerald-200">কিউআর কোডে তাৎক্ষণিক ভেরিফিকেশন</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {activeLayoutTheme === 'modern_academy' && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {[
            {
              title: 'অনলাইন ভর্তি পোর্টাল',
              subtitle: 'ঘরে বসেই ভর্তি ফরম পূরণ ও ট্র্যাকিং',
              icon: UserPlus,
              color: 'from-teal-600 to-emerald-700',
              onClick: () => setActiveTab('apply'),
            },
            {
              title: 'ডিজিটাল রেজাল্ট আর্কাইভ',
              subtitle: 'রোল ও আইডি দিয়ে মার্কশিট ডাউনলোড',
              icon: Award,
              color: 'from-blue-600 to-indigo-700',
              onClick: () => setActiveTab('results'),
            },
            {
              title: 'স্মার্ট ক্লাসরুম ও ল্যাব',
              subtitle: 'মাল্টিমিডিয়া ও কম্পিউটার ল্যাব সুবিধা',
              icon: Sparkles,
              color: 'from-amber-500 to-orange-600',
              onClick: () => setActiveTab('academic'),
            },
            {
              title: 'অনলাইন সনদ যাচাই',
              subtitle: 'QR টোকেন ও সিরিয়াল দিয়ে যাচাই',
              icon: QrCode,
              color: 'from-purple-600 to-rose-600',
              onClick: onOpenVerifyModal,
            },
          ].map((card, idx) => {
            const IconComp = card.icon;
            return (
              <div
                key={idx}
                onClick={card.onClick}
                className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer flex items-start gap-3"
              >
                <div className={`p-2.5 rounded-xl bg-gradient-to-br ${card.color} text-white shadow-xs shrink-0`}>
                  <IconComp className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-black text-xs sm:text-sm text-slate-900 dark:text-white">{card.title}</h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{card.subtitle}</p>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {activeLayoutTheme === 'university_portal' && (
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border-2 border-blue-500/20 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h3 className="font-black text-sm text-slate-900 dark:text-white">
                একাডেমিক অনুষদ ও ই-সার্ভিস পোর্টাল (Academic & E-Service Hub)
              </h3>
            </div>
            <span className="text-[11px] font-bold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2.5 py-0.5 rounded-full">
              সেশন: {institution.current_session || '২০২৬'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <button
              onClick={() => setActiveTab('academic')}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 text-left transition-all"
            >
              <div className="font-black text-slate-900 dark:text-white">অনুষদ ও বিভাগসমূহ</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">সিলেবাস ও রুটিন দেখুন</div>
            </button>
            <button
              onClick={() => setActiveTab('teachers')}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 text-left transition-all"
            >
              <div className="font-black text-slate-900 dark:text-white">ফ্যাকাল্টি ডিরেক্টরি</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">অধ্যাপক ও প্রশিক্ষক তালিকা</div>
            </button>
            <button
              onClick={() => setActiveTab('downloads')}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 text-left transition-all"
            >
              <div className="font-black text-slate-900 dark:text-white">ফরম ও প্রসপেক্টাস</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">একাডেমিক ডাউনলোড কর্নার</div>
            </button>
            <button
              onClick={() => setActiveTab('results')}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-blue-50 dark:hover:bg-blue-950/40 border border-slate-200 dark:border-slate-700 text-left transition-all"
            >
              <div className="font-black text-slate-900 dark:text-white">সেমিস্টার / বর্ষ ফলাফল</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">জিপিএ ও ট্রান্সক্রিপ্ট অনুসন্ধান</div>
            </button>
          </div>
        </section>
      )}

      {/* Quick Notice Ticker Bar (Connected to Notice Module) */}
      <div
        onClick={() => {
          if (latestWebNotice) {
            setSelectedPublicNotice(latestWebNotice);
          } else {
            setActiveTab('notices');
          }
        }}
        className="bg-white dark:bg-slate-900 p-3 sm:p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-3 cursor-pointer hover:border-emerald-500/60 transition-all group"
      >
        <span className="px-3 py-1 bg-rose-600 text-white text-[11px] font-bold rounded-lg shrink-0 flex items-center gap-1.5 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
          <span>সর্বশেষ বিজ্ঞপ্তি</span>
        </span>
        <div className="overflow-hidden flex-1 text-xs font-semibold text-slate-800 dark:text-slate-200 group-hover:text-emerald-600 transition-colors truncate">
          {latestWebNotice?.title_bn || latestWebNotice?.title || 'নতুন প্রাতিষ্ঠানিক বিজ্ঞপ্তি প্রকাশ'}
          <span className="text-slate-400 font-normal ml-2">
            · প্রকাশ: {latestWebNotice?.publish_date || institution.current_session || '২০২৬'} · স্মারক: {latestWebNotice?.notice_no || `${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || '২০২৬'}`}
          </span>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            setActiveTab('notices');
          }}
          className="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0 hidden sm:flex items-center gap-1"
        >
          <span>সকল নোটিশ দেখুন</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Institutional Statistics Band */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {statItems.map((stat, i) => {
          const StatIcon = stat.icon;
          return (
            <div
              key={i}
              className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">{stat.label}</span>
                <StatIcon className={`w-4 h-4 ${stat.color}`} />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tabular-nums">
                {stat.value}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5 truncate">{stat.sub}</p>
            </div>
          );
        })}
      </section>
    </>
  );
};
