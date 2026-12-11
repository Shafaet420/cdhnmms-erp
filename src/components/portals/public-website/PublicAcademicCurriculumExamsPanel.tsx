import React from 'react';
import { Award, BookOpen, FileText, GraduationCap } from 'lucide-react';
import { PublicWebsiteTab } from './types';

interface PublicAcademicCurriculumPanelProps {
  instClasses: any[];
  instSubjects: any[];
  activeTeachers: any[];
  selectedClassForSubject: string;
  setSelectedClassForSubject: (classId: string) => void;
}

export const PublicAcademicCurriculumPanel: React.FC<PublicAcademicCurriculumPanelProps> = ({
  instClasses,
  instSubjects,
  activeTeachers,
  selectedClassForSubject,
  setSelectedClassForSubject,
}) => {
  const filteredSubjects = instSubjects.filter((s) =>
    selectedClassForSubject === 'all' ? true : s.class_id === selectedClassForSubject
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            পাঠ্যক্রম ও শ্রেণিভিত্তিক বিষয়সমূহ
          </h3>
          <p className="text-xs text-slate-500">
            ডাটাবেজ থেকে সংগৃহীত সিলেবাস, বিষয় কোড, পূর্ণমান ও পাস নম্বরের বিবরণ।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedClassForSubject}
            onChange={(e) => setSelectedClassForSubject(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 font-bold"
          >
            <option value="all">সকল শ্রেণির বিষয় ({instSubjects.length})</option>
            {instClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_bn}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filteredSubjects.length === 0 ? (
        <div className="p-12 text-center text-slate-400 space-y-2 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
          <BookOpen className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
          <p className="font-bold text-sm">এই শ্রেণির কোনো বিষয় পাওয়া যায়নি</p>
          <p className="text-xs text-slate-500">
            সেটিংস মডিউল থেকে এই শ্রেণিতে বিষয় যুক্ত করা যাবে।
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSubjects.map((sub) => {
            const targetClass = instClasses.find((c) => c.id === sub.class_id);
            const assignedT = activeTeachers.find((t) =>
              t.assigned_subjects?.some(
                (s: string) =>
                  s.toLowerCase().includes(sub.name_bn.toLowerCase()) ||
                  sub.name_bn.toLowerCase().includes(s.toLowerCase())
              )
            );

            return (
              <div
                key={sub.id}
                className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 shadow-xs hover:border-emerald-500/40 transition-all space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      {sub.code || 'SUB-01'}
                    </span>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white mt-1.5">
                      {sub.name_bn}
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      {sub.name_en || 'Academic Subject'}
                    </span>
                  </div>

                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 shrink-0">
                    {targetClass ? targetClass.name_bn : 'সাধারণ'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60 text-center text-xs">
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                    <span className="text-[10px] text-slate-400 block">পূর্ণমান</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                      {sub.total_marks || 100} নম্বর
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-50 dark:bg-slate-900/50">
                    <span className="text-[10px] text-slate-400 block">পাস নম্বর</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 font-mono">
                      {sub.pass_marks || 40} নম্বর
                    </span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 flex items-center gap-1 font-semibold">
                    <GraduationCap className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    দায়িত্বপ্রাপ্ত শিক্ষক:
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                    {assignedT ? `${assignedT.name_bn} (${assignedT.designation})` : 'অভিজ্ঞ শিক্ষক অনুষদ'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface PublicAcademicExamsPanelProps {
  institution: any;
  setActiveTab: (tab: PublicWebsiteTab) => void;
}

export const PublicAcademicExamsPanel: React.FC<PublicAcademicExamsPanelProps> = ({
  institution,
  setActiveTab,
}) => {
  return (
    <div className="space-y-6">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
          <Award className="w-4 h-4 text-emerald-600" />
          সেটিংস কনফিগারেশন থেকে সিঙ্কড
        </span>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">
          পরীক্ষা ও সেমিস্টার মূল্যায়ন রূপরেখা
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {institution.name_bn}-এ পরিচালিত বার্ষিক শিক্ষাবর্ষের পরীক্ষা কাঠামো ও ফলাফল নির্ধারণ নীতি।
        </p>
      </div>

      {/* Active Mode Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 dark:from-slate-800/80 dark:via-slate-800 dark:to-slate-800/50 border border-emerald-200 dark:border-slate-700 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
            সক্রিয় সেমিস্টার ইঞ্জিন:
          </span>
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-600 text-white shadow-xs">
            {institution.semester_mode === '2-semester'
              ? '২ সেমিস্টার মোড (অর্ধ-বার্ষিক ও বার্ষিক)'
              : institution.semester_mode === '3-semester'
              ? '৩ সেমিস্টার মোড (টার্মিনাল সিস্টেম)'
              : '৪ সেমিস্টার মোড'}
          </span>
        </div>

        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {institution.semester_mode === '2-semester'
            ? 'প্রতি শিক্ষাবর্ষে ২টি প্রধান মূল্যায়ন অনুষ্ঠিত হয়: অর্ধ-বার্ষিক পরীক্ষা ও চূড়ান্ত বার্ষিক পরীক্ষা। চূড়ান্ত পরীক্ষার ফলাফল ও মেধার ভিত্তিতে পরবর্তী শ্রেণিতে প্রমোশন প্রদান করা হয়।'
            : institution.semester_mode === '3-semester'
            ? 'প্রতি শিক্ষাবর্ষে ৩টি সাময়িক টার্ম অনুষ্ঠিত হয়: প্রথম সাময়িক, দ্বিতীয় সাময়িক এবং চূড়ান্ত বার্ষিক পরীক্ষা। তিন পরীক্ষার প্রাপ্ত নম্বরের গড় সমন্বয়ে চূড়ান্ত ফলাফল তৈরি হয়।'
            : 'প্রতি শিক্ষাবর্ষে ৪টি ত্রৈমাসিক সেমিস্টার পরীক্ষা পরিচালিত হয়: ১ম, ২য়, ৩য় ও ৪র্থ সেমিস্টার। চার সেমিস্টারের সমন্বিত গ্রেডিং পদ্ধতি কার্যকর।'}
        </p>
      </div>

      {/* Terms Breakdown Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {institution.semester_mode === '3-semester' ? (
          <>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-blue-600 dark:text-blue-400">১ম সাময়িক পরীক্ষা</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">প্রথম সাময়িক মূল্যায়ন</h4>
              <p className="text-xs text-slate-500">সিলেবাসের প্রথম ৩০% পাঠ্যক্রমের ওপর ভিত্তি করে অনুষ্ঠিত হয়।</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-amber-600 dark:text-amber-400">২য় সাময়িক পরীক্ষা</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">দ্বিতীয় সাময়িক মূল্যায়ন</h4>
              <p className="text-xs text-slate-500">সিলেবাসের পরবর্তী ৩৫% পাঠ্যক্রমের ওপর ভিত্তি করে অনুষ্ঠিত হয়।</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">বার্ষিক পরীক্ষা</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">চূড়ান্ত মূল্যায়ন ও প্রমোশন</h4>
              <p className="text-xs text-slate-500">পূর্ণাঙ্গ সিলেবাসের ওপর ভিত্তি করে মেধা তালিকা প্রণয়ন।</p>
            </div>
          </>
        ) : institution.semester_mode === '4-semester' ? (
          <>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-purple-600">১ম সেমিস্টার</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">প্রথম পর্ব পরীক্ষা</h4>
              <p className="text-xs text-slate-500">প্রথম ৩ মাসের শিক্ষাক্রম মূল্যায়ন।</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-purple-600">২য় সেমিস্টার</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">দ্বিতীয় পর্ব পরীক্ষা</h4>
              <p className="text-xs text-slate-500">মধ্যবর্তী সেমিস্টার মূল্যায়ন।</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-purple-600">৩য় ও ৪র্থ সেমিস্টার</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">চূড়ান্ত সমন্বিত সেমিস্টার</h4>
              <p className="text-xs text-slate-500">৪ সেমিস্টারের মোট নম্বরের ভিত্তিতে ফলাফল।</p>
            </div>
          </>
        ) : (
          <>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-emerald-600">অর্ধ-বার্ষিক পরীক্ষা</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">১ম প্রান্তিক মূল্যায়ন</h4>
              <p className="text-xs text-slate-500">বছরের প্রথম ৬ মাসের পূর্ণাঙ্গ পাঠ্যক্রমের ওপর ভিত্তি করে অনুষ্ঠিত হয়।</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-emerald-600">বার্ষিক পরীক্ষা</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">চূড়ান্ত মূল্যায়ন</h4>
              <p className="text-xs text-slate-500">পূর্ণাঙ্গ পাঠ্যক্রমের ওপর চূড়ান্ত বার্ষিক মূল্যায়ন ও রোল নির্ধারণ।</p>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2">
              <span className="text-xs font-bold text-amber-600">মাসিক টিউটোরিয়াল</span>
              <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200">ধারাবাহিক মূল্যায়ন</h4>
              <p className="text-xs text-slate-500">প্রতি মাসের শেষ সপ্তাহে উপস্থিতি ও ক্লাসের অগ্রগতি যাচাই।</p>
            </div>
          </>
        )}
      </div>

      {/* Exam Notice CTA */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs text-slate-500">
          আসন্ন পরীক্ষার রুটিন, অ্যাডমিট কার্ড ও সিট প্ল্যান নোটিশ বোর্ডে প্রকাশ করা হয়।
        </span>
        <button
          onClick={() => setActiveTab('notices')}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 self-start sm:self-auto"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>নোটিশ বোর্ড দেখুন</span>
        </button>
      </div>
    </div>
  );
};
