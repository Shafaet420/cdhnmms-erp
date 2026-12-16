import React from 'react';
import { Check, CheckCircle2, ShieldCheck } from 'lucide-react';
import { formatComplianceScoreBn } from './auditReportHelpers';

interface AuditComplianceTabProps {
  isMadrasa: boolean;
  studentsCount: number;
  teachersCount: number;
  scopedLogsCount: number;
  criticalCount: number;
}

export const AuditComplianceTab: React.FC<AuditComplianceTabProps> = ({
  isMadrasa,
  studentsCount,
  teachersCount,
  scopedLogsCount,
  criticalCount,
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-700/80 pb-5">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            {isMadrasa
              ? 'বাংলাদেশ কওমি/নূরানী মাদ্রাসা শিক্ষা বোর্ড ও প্রাতিষ্ঠানিক কমপ্লায়েন্স স্কোরকার্ড'
              : 'শিক্ষা বোর্ড ও প্রাতিষ্ঠানিক নিয়ন্ত্রক কমপ্লায়েন্স স্কোরকার্ড'}
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {isMadrasa
              ? 'মাদ্রাসা পরিচালনা কমিটি, অডিট অফিসার ও সরকারি শিক্ষা পরিদর্শকদের জন্য প্রস্তুতকৃত কমপ্লায়েন্স ডাটাবেজ'
              : 'পরিচালনা পর্ষদ, অডিট অফিসার ও সরকারি শিক্ষা পরিদর্শকদের জন্য প্রস্তুতকৃত কমপ্লায়েন্স ডাটাবেজ'}
          </p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400 font-mono">
            {formatComplianceScoreBn(studentsCount, teachersCount, scopedLogsCount, criticalCount)}
          </span>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">কমপ্লায়েন্স স্কোর (EXCELLENT)</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
          <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            একাডেমিক ও শিক্ষার্থী নথি যাচাই
          </h4>
          <ul className="text-xs space-y-2 text-slate-600 dark:text-slate-300">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              প্রতিটি শিক্ষার্থীর জন্মসনদ ও পূর্ণাঙ্গ অভিভাবক এনআইডি ডাটাবেজভুক্ত
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              কিউআর কোড ভেরিফিকেশন সহ ডিজিটাল প্রত্যয়ন ও মার্কশিট জেনারেশন
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              দৈনিক ডিজিটাল হাজিরা ও অনুপস্থিতিতে তাৎক্ষণিক অভিভাবক পোর্টাল ও ডিভাইস নোটিফিকেশন
            </li>
          </ul>
        </div>

        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
          <h4 className="text-xs font-bold text-slate-800 dark:text-white flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            আর্থিক জবাবদিহিতা ও অডিট ট্রেইল
          </h4>
          <ul className="text-xs space-y-2 text-slate-600 dark:text-slate-300">
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              সকল ফি আদায়ে ইউনিক রশিদ নং ও ক্যাশ/বিকাশ মেমোরি সংরক্ষণ
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              ট্যাম্পার-প্রুফ অডিট লগ ও সফট ডিলিট ট্র্যাকিং ব্যবস্থা
            </li>
            <li className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              {isMadrasa ? 'মুহতামিম ও হিসাবরক্ষকের সমন্বিত দ্বৈত অনুমোদন নীতি কার্যকর' : 'অধ্যক্ষ ও হিসাবরক্ষকের সমন্বিত দ্বৈত অনুমোদন নীতি কার্যকর'}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
