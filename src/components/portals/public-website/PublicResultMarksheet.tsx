import React from 'react';
import { Building, Printer } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { computePublicMarksheetData } from './publicResultCalculator';
import { PublicResultMarksAndSummary } from './PublicResultMarksAndSummary';

interface PublicResultMarksheetProps {
  institution: any;
  isMadrasa: boolean;
  searchedStudent: any;
  resultSelectedExamId: string;
  students: any[];
  classes: any[];
  instClasses: any[];
  instDepartments: any[];
  subjects: any[];
  exams: any[];
  examMarks: any[];
  resultSummaries: any[];
  activeTeachers: any[];
  onResetSearch: () => void;
}

export const PublicResultMarksheet: React.FC<PublicResultMarksheetProps> = ({
  institution,
  isMadrasa,
  searchedStudent,
  resultSelectedExamId,
  students,
  classes,
  instClasses,
  instDepartments,
  subjects,
  exams,
  examMarks,
  resultSummaries,
  activeTeachers,
  onResetSearch,
}) => {
  const {
    studentClass,
    activeExam,
    isExamPublished,
    marksList,
    displayRows,
    totalObtained,
    maxPossible,
    isPassed,
    avgGpa,
    finalGrade,
    meritLabel,
  } = computePublicMarksheetData({
    searchedStudent,
    resultSelectedExamId,
    students,
    classes,
    instClasses,
    subjects,
    exams,
    examMarks,
    resultSummaries,
    isMadrasa,
  });

  if (!activeExam || !isExamPublished || marksList.length === 0) {
    return (
      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 rounded-3xl p-8 text-center space-y-2 shadow-sm">
        <div className="text-base font-black text-amber-800 dark:text-amber-300">
          এই শিক্ষার্থীর নির্বাচিত পরীক্ষার ফলাফল এখনো প্রকাশিত হয়নি
        </div>
        <p className="text-xs text-amber-700 dark:text-amber-400">
          শিক্ষার্থী: <span className="font-bold">{searchedStudent.name_bn}</span> (রোল: {searchedStudent.roll_no || searchedStudent.student_id}) — পরীক্ষা নিয়ন্ত্রক ও অধ্যক্ষের অনুমোদনের পর এখানে অফিসিয়াল মার্কশিট প্রদর্শিত হবে।
        </p>
      </div>
    );
  }

  return (
    <div
      id="public-result-marksheet-print"
      className="bg-white dark:bg-slate-900 border-2 border-emerald-600/30 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl relative overflow-hidden print-area erp-a4-single-page"
    >
      {/* Decorative Background Crest Watermark */}
      <div className="absolute right-4 bottom-4 opacity-5 pointer-events-none">
        <Building className="w-80 h-80 text-emerald-800" />
      </div>

      {/* Marksheet Official Header */}
      <div className="text-center border-b border-slate-200 dark:border-slate-800 pb-5 space-y-1.5">
        <span className="text-[11px] font-bold tracking-widest text-emerald-700 dark:text-emerald-400 uppercase">
          {isMadrasa
            ? 'গভর্নমেন্ট ও শিক্ষা বোর্ড অনুমোদিত নূরানী, হিফজ ও কিতাব শিক্ষাক্রম'
            : 'গভর্নমেন্ট ও শিক্ষা বোর্ড অনুমোদিত একাডেমিক শিক্ষাক্রম'}
        </span>
        <h3 className="text-2xl font-black text-slate-900 dark:text-white">
          {institution.name_bn || 'শিক্ষা প্রতিষ্ঠান'}
        </h3>
        <p className="text-xs text-slate-500">
          {institution.address_bn || institution.address || 'বাংলাদেশ'}{' '}
          {institution.established_year ? `· স্থাপিত: ${institution.established_year}` : ''}
        </p>
        <div className="inline-block mt-2 px-4 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 font-black text-xs border border-emerald-300 dark:border-emerald-800">
          অফিসিয়াল একাডেমিক নম্বরপত্র (Official Academic Marksheet) — {activeExam.title_bn || activeExam.title || 'সাময়িক পরীক্ষা'}
        </div>
      </div>

      {/* Student Identity Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-xs">
        <div>
          <span className="text-[10px] text-slate-400 block font-bold">শিক্ষার্থীর পূর্ণ নাম:</span>
          <span className="font-black text-slate-900 dark:text-white text-sm">
            {searchedStudent.name_bn}
          </span>
          {searchedStudent.name_en && (
            <span className="text-[11px] text-slate-500 font-sans block">
              {searchedStudent.name_en}
            </span>
          )}
        </div>

        <div>
          <span className="text-[10px] text-slate-400 block font-bold">শ্রেণি ও রোল নম্বর:</span>
          <span className="font-black text-emerald-700 dark:text-emerald-400 text-sm">
            রোল: {searchedStudent.roll_no || '-'} · শ্রেণি: {studentClass?.name_bn || '-'}
          </span>
          <span className="text-[11px] text-slate-500 block">
            বিভাগ: {studentClass?.department || instDepartments[0]?.name_bn || (isMadrasa ? 'নূরানী ও কিতাব' : 'সাধারণ বিভাগ')}
          </span>
        </div>

        <div>
          <span className="text-[10px] text-slate-400 block font-bold">স্টুডেন্ট আইডি ও সেশন:</span>
          <span className="font-mono font-bold text-slate-800 dark:text-slate-200 text-sm">
            {searchedStudent.student_id || '-'}
          </span>
          <span className="text-[11px] text-slate-500 block font-mono">
            সেশন: {searchedStudent.session_id || institution.current_session || String(new Date().getFullYear())}
          </span>
        </div>

        <div>
          <span className="text-[10px] text-slate-400 block font-bold">পিতার নাম ও অভিভাবক:</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs block">
            {searchedStudent.father_name || '-'}
          </span>
          <span className="text-[10px] text-slate-400 font-mono">
            ভর্তি নং: {searchedStudent.admission_no || '-'}
          </span>
        </div>
      </div>

      <PublicResultMarksAndSummary
        institution={institution}
        isMadrasa={isMadrasa}
        activeTeachers={activeTeachers}
        displayRows={displayRows}
        totalObtained={totalObtained}
        maxPossible={maxPossible}
        avgGpa={avgGpa}
        finalGrade={finalGrade}
        isPassed={isPassed}
        meritLabel={meritLabel}
      />

      {/* Print / Action Buttons */}
      <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 dark:border-slate-800 no-print">
        <button
          type="button"
          onClick={onResetSearch}
          className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-bold transition-colors cursor-pointer"
        >
          ← নতুন ফলাফল অনুসন্ধান করুন
        </button>

        <button
          type="button"
          onClick={() =>
            printElement(
              document.getElementById('public-result-marksheet-print'),
              `অফিসিয়াল নম্বরপত্র - ${searchedStudent.name_bn}`
            )
          }
          className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-95"
        >
          <Printer className="w-4 h-4" />
          <span>অফিসিয়াল নম্বরপত্র প্রিন্ট / ডাউনলোড করুন</span>
        </button>
      </div>
    </div>
  );
};
