import React from 'react';
import { PublicMarksheetDisplayRow } from './publicResultCalculator';

interface PublicResultMarksAndSummaryProps {
  institution: any;
  isMadrasa: boolean;
  activeTeachers: any[];
  displayRows: PublicMarksheetDisplayRow[];
  totalObtained: number;
  maxPossible: number;
  avgGpa: string;
  finalGrade: string;
  isPassed: boolean;
  meritLabel: string;
}

export const PublicResultMarksAndSummary: React.FC<PublicResultMarksAndSummaryProps> = ({
  institution,
  isMadrasa,
  activeTeachers,
  displayRows,
  totalObtained,
  maxPossible,
  avgGpa,
  finalGrade,
  isPassed,
  meritLabel,
}) => {
  return (
    <>
      {/* Marks Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="py-3 px-4">ক্র.নং</th>
              <th className="py-3 px-4">বিষয় ও শিক্ষাক্রম</th>
              <th className="py-3 px-4 text-center">পূর্ণমান</th>
              <th className="py-3 px-4 text-center">{isMadrasa ? 'লিখিত/হিফজ' : 'লিখিত নম্বর'}</th>
              <th className="py-3 px-4 text-center">{isMadrasa ? 'মৌখিক/তাজবীদ' : 'মৌখিক/ব্যবহারিক'}</th>
              <th className="py-3 px-4 text-center">প্রাপ্ত মোট</th>
              <th className="py-3 px-4 text-center">লেটার গ্রেড</th>
              <th className="py-3 px-4 text-center">জিপিএ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
            {displayRows.map((m, idx) => (
              <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                <td className="py-2.5 px-4 font-mono font-bold text-slate-400">
                  {(idx + 1).toString().padStart(2, '0')}
                </td>
                <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-white">
                  {m.subject_name}
                </td>
                <td className="py-2.5 px-4 text-center font-mono text-slate-500">
                  {m.max_marks}
                </td>
                <td className="py-2.5 px-4 text-center font-mono font-semibold text-slate-700 dark:text-slate-300">
                  {m.written_marks}
                </td>
                <td className="py-2.5 px-4 text-center font-mono font-semibold text-slate-700 dark:text-slate-300">
                  {m.viva_or_practical}
                </td>
                <td
                  className={`py-2.5 px-4 text-center font-mono font-black ${
                    m.is_unpublished
                      ? 'text-slate-400 italic font-normal'
                      : m.is_absent
                      ? 'text-amber-600'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {m.total_marks}
                </td>
                <td className="py-2.5 px-4 text-center">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-black ${
                      m.is_unpublished
                        ? 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                        : m.is_absent
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        : m.grade.startsWith('A+')
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : m.grade.startsWith('A')
                        ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                        : m.grade.startsWith('F')
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-slate-100 text-slate-800'
                    }`}
                  >
                    {m.grade}
                  </span>
                </td>
                <td className="py-2.5 px-4 text-center font-mono font-bold">
                  {m.gpa}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Summary Ribbon */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-700 via-teal-700 to-emerald-800 text-white text-center shadow-md">
        <div>
          <span className="text-[10px] text-emerald-200 block uppercase font-bold">সর্বমোট প্রাপ্ত নম্বর</span>
          <span className="text-xl font-black font-mono">
            {totalObtained} / {maxPossible}
          </span>
        </div>

        <div>
          <span className="text-[10px] text-emerald-200 block uppercase font-bold">গড় জিপিএ (GPA)</span>
          <span className="text-xl font-black font-mono text-amber-300">{avgGpa}</span>
        </div>

        <div>
          <span className="text-[10px] text-emerald-200 block uppercase font-bold">লেটার গ্রেড</span>
          <span className="text-xl font-black font-mono">{finalGrade}</span>
        </div>

        <div>
          <span className="text-[10px] text-emerald-200 block uppercase font-bold">ফলাফল স্থিতি</span>
          <span className="text-sm font-black mt-1 inline-block px-2.5 py-0.5 rounded-full bg-white/20 text-white">
            {isPassed ? '✓ উত্তীর্ণ (Passed)' : '✕ অকৃতকার্য'}
          </span>
        </div>

        <div>
          <span className="text-[10px] text-emerald-200 block uppercase font-bold">মেধা স্থান</span>
          <span className="text-xl font-black font-mono text-amber-200">{meritLabel}</span>
        </div>
      </div>

      {/* Signatures & QR Code */}
      <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-3 gap-4 sm:gap-6 items-end text-xs">
        <div className="text-center sm:text-left space-y-1">
          <div className="font-script text-slate-600 dark:text-slate-300 font-bold italic">
            {activeTeachers[1]?.name_bn || activeTeachers[0]?.name_bn || 'শ্রেণি শিক্ষক'}
          </div>
          <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-1 text-[11px] text-slate-500">
            {isMadrasa ? 'শ্রেণি শিক্ষক / উস্তাদ' : 'শ্রেণি শিক্ষক'}
          </div>
        </div>

        <div className="text-center space-y-1">
          <div className="font-script text-slate-600 dark:text-slate-300 font-bold italic">
            {activeTeachers[0]?.name_bn || institution.principal_name || 'পরীক্ষা নিয়ন্ত্রক'}
          </div>
          <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-1 text-[11px] text-slate-500">
            পরীক্ষা নিয়ন্ত্রক
          </div>
        </div>

        <div className="text-center sm:text-right space-y-1">
          <div className="font-script text-emerald-700 dark:text-emerald-400 font-bold italic">
            {institution.principal_name}
          </div>
          <div className="border-t border-dashed border-slate-300 dark:border-slate-700 pt-1 text-[11px] text-slate-500">
            {institution.principal_designation || (isMadrasa ? 'মুহতামিম ও অধ্যক্ষের স্বাক্ষর' : 'অধ্যক্ষ / প্রধান শিক্ষকের স্বাক্ষর')}
          </div>
        </div>
      </div>
    </>
  );
};
