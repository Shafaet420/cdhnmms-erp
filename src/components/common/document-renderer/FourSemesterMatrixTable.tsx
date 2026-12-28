import React from 'react';
import { toBengaliDigits } from '../../../services/documentEngine';
import {
  FourSemFinalSummary,
  FourSemSlotSummary,
  FourSemSubjectRow,
} from '../../portals/document-engine/fourSemesterResultEvaluator';

interface FourSemesterMatrixTableProps {
  semesters: FourSemSlotSummary[];
  subjects: FourSemSubjectRow[];
  finalSummary: FourSemFinalSummary;
  rowPadClass: string;
  subPadClass: string;
}

const getGradeToneClass = (grade?: string, isFailed?: boolean, isUnpub?: boolean): string => {
  if (isUnpub) return 'text-slate-300 font-normal';
  if (isFailed || grade === 'F' || grade === 'অনু.') return 'text-rose-700 font-bold';
  if (grade === 'A+') return 'text-emerald-950 font-black';
  if (grade === 'A' || grade === 'A-') return 'text-emerald-800 font-bold';
  return 'text-slate-800 font-semibold';
};

export const FourSemesterMatrixTable: React.FC<FourSemesterMatrixTableProps> = ({
  semesters,
  subjects,
  finalSummary,
  rowPadClass,
  subPadClass,
}) => (
  <section className="w-full">
    <table className="w-full border-collapse tabular-nums border-y-[1.5px] border-emerald-950 border-x border-emerald-950/50">
      <thead>
        <tr className="text-white text-[9px] font-bold">
          <th rowSpan={2} className="border-b border-r border-emerald-900/40 bg-emerald-950 py-1.5 px-1 w-[22px] text-center text-amber-100/90">
            ক্রম
          </th>
          <th rowSpan={2} className="border-b border-r border-emerald-900/40 bg-emerald-950 py-1.5 px-2 text-left min-w-[118px]">
            বিষয়ের নাম <span className="font-sans font-normal text-[7.5px] text-emerald-200/80 ml-1">Subject</span>
          </th>
          <th rowSpan={2} className="border-b border-r-[1.5px] border-r-emerald-950 bg-emerald-950 py-1.5 px-1 w-[32px] text-center">
            পূর্ণমান
          </th>
          {semesters.map((sem, idx) => (
            <th
              key={sem.slotIndex}
              colSpan={4}
              title={sem.exam_title || sem.label_bn}
              className={`border-b border-emerald-950/40 border-r-[1.5px] border-r-emerald-950 py-1 px-1 text-center max-w-[144px] ${
                idx % 2 === 0 ? 'bg-[#084C3D]' : 'bg-[#0F5D4B]'
              }`}
            >
              <span className="block truncate leading-tight text-[9px] font-bold text-white">
                {sem.exam_id ? sem.exam_title : sem.label_bn}
              </span>
              <span className="block text-[7px] font-normal text-amber-200/90 leading-none mt-0.5 font-sans tracking-wide">
                {sem.label_bn}
              </span>
            </th>
          ))}
          <th colSpan={3} className="border-b border-amber-950/40 bg-gradient-to-b from-[#7C4A08] to-[#5C3605] text-amber-50 py-1 px-1 text-center">
            <span className="block text-[9px] font-extrabold leading-tight">সমন্বিত ফলাফল</span>
            <span className="block text-[7px] font-normal text-amber-200/90 leading-none mt-0.5 font-sans tracking-wider uppercase">
              4-Sem Combined
            </span>
          </th>
        </tr>

        <tr className="text-[7px] font-bold bg-stone-100 text-emerald-950 border-b border-emerald-950/45 leading-[1.15]">
          {semesters.map((sem, idx) => {
            const subBg = idx % 2 === 1 ? 'bg-emerald-50/45' : 'bg-stone-100/80';
            return (
              <React.Fragment key={`subhdr-${sem.slotIndex}`}>
                <th
                  className={`border-r border-stone-200/90 py-1 px-0.5 text-center align-middle w-[42px] text-[6.8px] text-amber-900 ${subBg}`}
                  title="এই সেমিস্টারে শ্রেণির সর্বোচ্চ প্রাপ্ত নাম্বার"
                >
                  সর্বোচ্চ
                  <br />
                  প্রাপ্ত নাম্বার
                </th>
                <th className={`border-r border-stone-200/90 py-1 px-0.5 text-center align-middle w-[36px] ${subBg}`}>
                  প্রাপ্ত
                  <br />
                  নাম্বার
                </th>
                <th className={`border-r border-stone-200/90 py-1 px-0.5 text-center align-middle w-[26px] ${subBg}`}>
                  গ্রেড
                </th>
                <th className={`border-r-[1.5px] border-r-emerald-950/45 py-1 px-0.5 text-center align-middle w-[32px] ${subBg}`}>
                  পয়েন্ট
                </th>
              </React.Fragment>
            );
          })}
          <th className="border-r border-amber-200/80 bg-amber-50/90 text-amber-950 py-1 px-0.5 text-center align-middle w-[38px]">গড় নাম্বার</th>
          <th className="border-r border-amber-200/80 bg-amber-50/90 text-amber-950 py-1 px-0.5 text-center align-middle w-[30px]">গ্রেড</th>
          <th className="bg-amber-50/90 text-amber-950 py-1 px-0.5 text-center align-middle w-[36px]">পয়েন্ট</th>
        </tr>
      </thead>

      <tbody>
        {subjects.length === 0 ? (
          <tr>
            <td colSpan={22} className="py-7 text-center text-xs text-stone-500 font-medium bg-stone-50/40">
              এই শ্রেণি বা শিক্ষাবর্ষের কোনো বিষয়ের নম্বর এখনো এন্ট্রি করা হয়নি।
            </td>
          </tr>
        ) : (
          subjects.map((sub, rIdx) => {
            const rowBg = rIdx % 2 === 1 ? 'bg-stone-50/65' : 'bg-white';
            return (
              <tr key={sub.subject_key || rIdx} className={`border-b border-stone-200/85 ${rowBg}`}>
                <td className={`border-r border-stone-200/85 text-center text-stone-500 font-medium ${rowPadClass}`}>
                  {toBengaliDigits(rIdx + 1)}
                </td>
                <td className={`border-r border-stone-200/85 font-bold text-slate-900 ${subPadClass}`}>
                  {sub.subject_name}
                </td>
                <td className={`border-r-[1.5px] border-r-emerald-950/35 text-center text-stone-600 font-medium ${rowPadClass}`}>
                  {toBengaliDigits(sub.full_marks)}
                </td>

                {[0, 1, 2, 3].map((sIdx) => {
                  const cell = sub.cells?.[sIdx];
                  const isUnpub = !cell || cell.is_unpublished;
                  const isFail = Boolean(cell?.is_failed || cell?.is_absent);
                  const slotBand = sIdx % 2 === 1 ? 'bg-emerald-50/20' : '';
                  const cellTint = isFail && !isUnpub ? 'bg-rose-50/70' : slotBand;
                  const highDisplay =
                    cell?.highest_display ||
                    (cell?.highest !== undefined && cell?.highest !== null ? toBengaliDigits(cell.highest) : '—');
                  return (
                    <React.Fragment key={`${sub.subject_key}-s${sIdx}`}>
                      <td
                        className={`border-r border-stone-200/75 text-center ${rowPadClass} ${slotBand} ${
                          highDisplay === '—' ? 'text-slate-300 font-normal' : 'text-amber-800/90 font-semibold'
                        }`}
                      >
                        {highDisplay}
                      </td>
                      <td
                        className={`border-r border-stone-200/75 text-center font-semibold ${rowPadClass} ${cellTint} ${
                          isUnpub ? 'text-slate-300 font-normal' : isFail ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        {isUnpub ? '—' : cell.obtained_display}
                      </td>
                      <td
                        className={`border-r border-stone-200/75 text-center font-sans ${rowPadClass} ${cellTint} ${getGradeToneClass(
                          cell?.grade,
                          isFail,
                          isUnpub
                        )}`}
                      >
                        {isUnpub ? '—' : cell.grade}
                      </td>
                      <td
                        className={`border-r-[1.5px] border-r-emerald-950/35 text-center font-mono ${rowPadClass} ${cellTint} ${
                          isUnpub ? 'text-slate-300' : isFail ? 'text-rose-700 font-bold' : 'text-slate-700 font-medium'
                        }`}
                      >
                        {isUnpub ? '—' : cell.gpa}
                      </td>
                    </React.Fragment>
                  );
                })}

                <td
                  className={`border-r border-amber-200/70 text-center font-bold bg-amber-50/45 ${rowPadClass} ${
                    !sub.combined?.has_marks ? 'text-slate-300 font-normal' : sub.combined.is_failed ? 'text-rose-700' : 'text-slate-950'
                  }`}
                >
                  {sub.combined?.has_marks ? toBengaliDigits(sub.combined.avg_obtained) : '—'}
                </td>
                <td
                  className={`border-r border-amber-200/70 text-center font-sans bg-amber-50/45 ${rowPadClass} ${getGradeToneClass(
                    sub.combined?.grade,
                    Boolean(sub.combined?.is_failed),
                    !sub.combined?.has_marks
                  )}`}
                >
                  {sub.combined?.has_marks ? sub.combined.grade : '—'}
                </td>
                <td
                  className={`text-center font-mono font-bold bg-amber-50/45 ${rowPadClass} ${
                    !sub.combined?.has_marks ? 'text-slate-300 font-normal' : sub.combined.is_failed ? 'text-rose-700' : 'text-amber-950'
                  }`}
                >
                  {sub.combined?.has_marks ? sub.combined.gpa : '—'}
                </td>
              </tr>
            );
          })
        )}

        {/* Summary Row 1: Semester Totals */}
        <tr className="bg-emerald-50/75 border-t-[1.5px] border-emerald-950/60 border-b border-emerald-950/20 font-bold text-[9.5px]">
          <td colSpan={3} className="border-r-[1.5px] border-r-emerald-950/45 py-1.5 px-2 text-right text-emerald-950">
            সেমিস্টার মোট নাম্বার
          </td>
          {semesters.map((sem) => (
            <td key={`tot-${sem.slotIndex}`} colSpan={4} className="border-r-[1.5px] border-r-emerald-950/35 py-1.5 px-1 text-center text-slate-900">
              {sem.has_marks ? (
                <>
                  <span className="font-black text-emerald-950">{toBengaliDigits(sem.total_obtained)}</span>
                  <span className="text-stone-500 font-medium text-[8.5px]"> / {toBengaliDigits(sem.total_full)}</span>
                </>
              ) : (
                <span className="text-slate-300 font-normal">—</span>
              )}
            </td>
          ))}
          <td colSpan={3} className="bg-amber-100/80 py-1.5 px-1 text-center text-amber-950">
            {finalSummary.has_marks ? (
              <>
                <span className="font-black">{toBengaliDigits(finalSummary.grand_total_obtained)}</span>
                <span className="text-amber-900/75 font-semibold text-[8.5px]"> / {toBengaliDigits(finalSummary.grand_total_full)}</span>
              </>
            ) : (
              <span className="text-stone-400 font-normal">—</span>
            )}
          </td>
        </tr>

        {/* Summary Row 2: Semester GPA / Letter Grade & Final CGPA */}
        <tr className="bg-stone-50 border-b border-emerald-950/25 font-bold text-[9.5px]">
          <td colSpan={3} className="border-r-[1.5px] border-r-emerald-950/45 py-1.5 px-2 text-right text-slate-800">
            গ্রেড ও জিপিএ · চূড়ান্ত CGPA
          </td>
          {semesters.map((sem) => (
            <React.Fragment key={`gpa-${sem.slotIndex}`}>
              <td colSpan={2} className="border-r border-stone-200 py-1.5 px-1 text-center text-[8px] font-sans font-semibold text-stone-500">
                Semester GPA
              </td>
              <td className={`border-r border-stone-200 py-1.5 px-0.5 text-center font-sans font-extrabold ${!sem.has_marks ? 'text-slate-300' : !sem.passed ? 'text-rose-700' : 'text-emerald-950'}`}>
                {sem.letter_grade}
              </td>
              <td className={`border-r-[1.5px] border-r-emerald-950/35 py-1.5 px-0.5 text-center font-mono font-extrabold ${!sem.has_marks ? 'text-slate-300' : !sem.passed ? 'text-rose-700' : 'text-emerald-950'}`}>
                {sem.gpa_display}
              </td>
            </React.Fragment>
          ))}
          <td className="border-r border-amber-800/30 bg-[#6B4106] text-amber-50 py-1.5 px-0.5 text-center text-[8px] font-sans tracking-wide">
            CGPA
          </td>
          <td
            className={`border-r border-amber-200/80 py-1.5 px-0.5 text-center font-sans font-black ${
              !finalSummary.has_marks ? 'bg-amber-50/70 text-stone-400' : !finalSummary.passed ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-emerald-950'
            }`}
          >
            {finalSummary.has_marks ? finalSummary.final_letter_grade : '—'}
          </td>
          <td
            className={`py-1.5 px-0.5 text-center font-mono font-black ${
              !finalSummary.has_marks ? 'bg-amber-50/70 text-stone-400' : !finalSummary.passed ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-950'
            }`}
          >
            {finalSummary.cgpa_display}
          </td>
        </tr>

        {/* Summary Row 3: Semester Merit & Final Merit Rank */}
        <tr className="bg-white font-bold text-[9.5px]">
          <td colSpan={3} className="border-r-[1.5px] border-r-emerald-950/45 py-1.5 px-2 text-right text-emerald-950">
            সেমিস্টার মেধাক্রম ও চূড়ান্ত মেধাক্রম
          </td>
          {semesters.map((sem) => (
            <td
              key={`merit-${sem.slotIndex}`}
              colSpan={4}
              className={`border-r-[1.5px] border-r-emerald-950/35 py-1.5 px-1 text-center ${
                !sem.has_marks ? 'text-slate-300 font-normal' : sem.passed && sem.merit_position > 0 ? 'text-emerald-900 font-extrabold' : 'text-rose-700 font-bold'
              }`}
            >
              {!sem.has_marks ? '—' : sem.passed && sem.merit_position > 0 ? `মেধাক্রম: ${sem.merit_display}` : sem.merit_display}
            </td>
          ))}
          <td
            colSpan={3}
            className={`py-1.5 px-1 text-center font-black ${
              !finalSummary.has_marks ? 'bg-stone-100 text-stone-400' : finalSummary.passed ? 'bg-emerald-950 text-amber-200' : 'bg-rose-700 text-white'
            }`}
          >
            {!finalSummary.has_marks
              ? 'অপ্রকাশিত'
              : finalSummary.passed && finalSummary.final_merit_position > 0
              ? `চূড়ান্ত: ${finalSummary.final_merit_display}`
              : finalSummary.final_merit_display}
          </td>
        </tr>
      </tbody>
    </table>
  </section>
);
