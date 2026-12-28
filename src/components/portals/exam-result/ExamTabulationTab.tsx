import React, { useMemo, useState } from 'react';
import { Award, Download, Eye, Layers, Printer, Search } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import {
  exportTabulationCSV,
  exportTabulationPDF,
  TabulationRowItem,
} from './examResultHelpers';
import { ExamTabulationAnalytics } from './ExamTabulationAnalytics';
import { compareStudentsByRollOrId, TabulationSortMode } from '../../../utils/studentSort';
import { normalizeBengaliDigits, toBengaliDigits } from '../../../utils/numberValidation';

interface ExamTabulationTabProps {
  institution: any;
  exams: any[];
  classes: any[];
  classSubjects: any[];
  selectedExamId: string;
  setSelectedExamId: (id: string) => void;
  selectedClassId: string;
  setSelectedClassId: (id: string) => void;
  tabulationData: TabulationRowItem[];
  handleOpenMarksheet: (student: any) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  dirtyCount?: number;
}

export const ExamTabulationTab: React.FC<ExamTabulationTabProps> = ({
  institution,
  exams,
  classes,
  classSubjects,
  selectedExamId,
  setSelectedExamId,
  selectedClassId,
  setSelectedClassId,
  tabulationData,
  handleOpenMarksheet,
  showToast,
  dirtyCount = 0,
}) => {
  const [tabulationSearchQuery, setTabulationSearchQuery] = useState('');
  const [showSubjectBreakdown, setShowSubjectBreakdown] = useState(true);
  const [tabulationSortBy, setTabulationSortBy] = useState<TabulationSortMode>('merit');

  const filteredTabulationData = useMemo(() => {
    const base = !tabulationSearchQuery.trim()
      ? tabulationData
      : tabulationData.filter((item) => {
          const rawQ = tabulationSearchQuery.trim().toLowerCase();
          const normalizedQ = normalizeBengaliDigits(rawQ);
          const normalizedRoll = normalizeBengaliDigits(String(item.student.roll_no || '')).toLowerCase();
          return (
            item.student.name_bn?.toLowerCase().includes(rawQ) ||
            item.student.name_en?.toLowerCase().includes(rawQ) ||
            normalizedRoll.includes(normalizedQ) ||
            item.student.student_id?.toLowerCase().includes(rawQ)
          );
        });
    if (tabulationSortBy === 'merit') return base;
    return [...base].sort((a, b) => compareStudentsByRollOrId(a.student, b.student, tabulationSortBy));
  }, [tabulationData, tabulationSearchQuery, tabulationSortBy]);

  const selectedExam = exams.find((e) => e.id === selectedExamId);
  const selectedClass = classes.find((c) => c.id === selectedClassId);

  return (
    <div id="exam-tabulation-print-area" className="space-y-4">
      {/* Filter and Action Bar */}
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white text-base flex items-center gap-2">
              <Award className="w-5 h-5 text-purple-600" />
              <span>
                {selectedExam?.title_bn || 'পরীক্ষা'} - সমন্বিত মেধা তালিকা ও ট্যাবুলেশন শিট
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              সর্বোচ্চ নম্বর ও জিপিএ এর ভিত্তিতে স্বয়ংক্রিয় সাজানো • সেশন: {institution?.current_session || new Date().getFullYear()}
            </p>
            {dirtyCount > 0 && (
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 mt-1 no-print">
                * নম্বর এন্ট্রি ট্যাবে অসংরক্ষিত পরিবর্তন রয়েছে — নিচের তালিকা লাইভ প্রিভিউ দেখাচ্ছে। চূড়ান্ত করতে নম্বর সংরক্ষণ করুন।
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSubjectBreakdown(!showSubjectBreakdown)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
                showSubjectBreakdown
                  ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:border-purple-800'
                  : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700 dark:text-slate-200'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{showSubjectBreakdown ? 'বিষয়ভিত্তিক কলাম চালু' : 'সংক্ষিপ্ত রূপ'}</span>
            </button>

            <button
              onClick={() =>
                exportTabulationCSV({
                  tabulationData: filteredTabulationData,
                  classSubjects,
                  selectedExam,
                  selectedClass,
                  showToast,
                })
              }
              className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
            <button
              onClick={() =>
                exportTabulationPDF({
                  tabulationData: filteredTabulationData,
                  selectedExam,
                  selectedClass,
                  showToast,
                })
              }
              className="px-3.5 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              onClick={() =>
                printElement(
                  document.getElementById('exam-tabulation-print-area'),
                  `${selectedExam?.title_bn || 'পরীক্ষা'} - ট্যাবুলেশন শিট`
                )
              }
              className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer no-print"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট</span>
            </button>
          </div>
        </div>

        {/* Selectors and Search bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-700">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-1">পরীক্ষা</label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title_bn || ex.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-1">শ্রেণি</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_bn || c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-1">সাজানোর ক্রম</label>
              <select
                value={tabulationSortBy}
                onChange={(e) => setTabulationSortBy(e.target.value as TabulationSortMode)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              >
                <option value="merit">মেধাক্রম অনুযায়ী</option>
                <option value="roll">রোল নং অনুযায়ী</option>
                <option value="id">আইডি নং অনুযায়ী</option>
              </select>
            </div>
          </div>

          <div className="w-full sm:w-64">
            <label className="block text-[10px] font-semibold text-slate-400 mb-1">শিক্ষার্থী খুঁজুন</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder="রোল বা নাম লিখুন..."
                value={tabulationSearchQuery}
                onChange={(e) => setTabulationSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>
          </div>
        </div>
      </div>

      <ExamTabulationAnalytics
        tabulationData={tabulationData}
        handleOpenMarksheet={handleOpenMarksheet}
      />

      {/* Dynamic Tabulation Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-100 dark:bg-slate-900/80 font-bold border-b border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-[11px]">
              <tr>
                <th className="p-3 text-center w-16">মেধাক্রম</th>
                <th className="p-3 text-center w-16">রোল</th>
                <th className="p-3">শিক্ষার্থীর নাম ও আইডি</th>

                {/* Subject Breakdown Columns */}
                {showSubjectBreakdown &&
                  classSubjects.map((sub) => (
                    <th key={sub.id} className="p-3 text-center min-w-[70px]">
                      {sub.name_bn || sub.name_en || 'বিষয়'}
                    </th>
                  ))}

                <th className="p-3 text-center bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 font-extrabold">
                  মোট নম্বর
                </th>
                <th className="p-3 text-center bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 font-extrabold">
                  জিপিএ (GPA)
                </th>
                <th className="p-3 text-center">লেটার গ্রেড</th>
                <th className="p-3 text-center">ফলাফল</th>
                <th className="p-3 text-right">মার্কশিট</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filteredTabulationData.length === 0 ? (
                <tr>
                  <td colSpan={showSubjectBreakdown ? classSubjects.length + 8 : 8} className="p-8 text-center text-slate-400 text-xs">
                    কোনো ফলাফল পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                filteredTabulationData.map((item, idx) => (
                  <tr key={item.student.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors">
                    <td className="p-3 text-center font-bold text-sm">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs ${
                          item.meritPosition === 1
                            ? 'bg-amber-100 text-amber-900 font-black border border-amber-300'
                            : item.meritPosition === 2
                            ? 'bg-slate-200 text-slate-800 font-extrabold'
                            : item.meritPosition === 3
                            ? 'bg-amber-50 text-amber-800 font-bold'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {item.meritPosition <= 0 ? '-' : item.meritPositionBn}
                      </span>
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-slate-800 dark:text-slate-200">
                      {item.student.roll_no}
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                        <span className="text-slate-500 dark:text-slate-400 font-extrabold">
                          {toBengaliDigits(idx + 1)}.
                        </span>
                        <span>{item.student.name_bn}</span>
                        {!item.isFullyEvaluated && item.enteredCount > 0 && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 no-print"
                            title="সব বিষয়ের নম্বর এখনো এন্ট্রি হয়নি"
                          >
                            আংশিক ({item.requiredEnteredCount ?? item.enteredCount}/{item.requiredSubjectsCount})
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono block">{item.student.student_id}</span>
                    </td>

                    {/* Subject Marks */}
                    {showSubjectBreakdown &&
                      item.subjectBreakdown.map((s) => {
                        const isUnpublished = Boolean(s.is_unpublished);
                        const isAbsent = Boolean(s.is_absent);
                        const isFailedSubject = !isUnpublished && !isAbsent && s.gpa === 0;
                        return (
                          <td
                            key={s.subject_id}
                            className={`p-3 text-center font-mono font-semibold ${
                              isUnpublished
                                ? 'text-slate-400 italic font-normal'
                                : isAbsent
                                ? 'text-amber-600 font-bold bg-amber-50/50 dark:bg-amber-950/30'
                                : isFailedSubject
                                ? 'text-rose-600 font-bold bg-rose-50/50 dark:bg-rose-950/30'
                                : 'text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {isUnpublished ? 'অপ্রকাশিত' : s.obtained_marks}
                          </td>
                        );
                      })}

                    <td className="p-3 text-center font-bold font-mono text-purple-900 dark:text-purple-300 bg-purple-50/50 dark:bg-purple-950/20">
                      {item.enteredCount === 0 ? '-' : item.totalObtained}
                      <span className="text-[10px] text-slate-400 block font-normal">
                        {item.enteredCount === 0 ? 'অপ্রকাশিত' : `/ ${item.totalFull}`}
                      </span>
                    </td>
                    <td className="p-3 text-center font-bold font-mono text-slate-800 dark:text-slate-200 bg-purple-50/50 dark:bg-purple-950/20">
                      {item.enteredCount === 0 ? '-' : item.gpa.toFixed(2)}
                    </td>
                    <td className="p-3 text-center font-bold text-xs">
                      <span
                        className={
                          item.enteredCount === 0
                            ? 'text-slate-400'
                            : item.isPassed
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-600'
                        }
                      >
                        {item.grade}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          item.enteredCount === 0
                            ? 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300'
                            : item.isPassed
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {item.enteredCount === 0
                          ? 'অপ্রকাশিত'
                          : item.isPassed
                          ? 'উত্তীর্ণ (PASSED)'
                          : `অনুত্তীর্ণ (${item.failCount} বিষয়ে)`}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => handleOpenMarksheet(item.student)}
                        className="p-1.5 rounded-lg text-purple-600 hover:bg-purple-50 dark:hover:bg-slate-700 transition-colors"
                        title="ট্রান্সক্রিপ্ট ও মার্কশিট দেখুন"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
