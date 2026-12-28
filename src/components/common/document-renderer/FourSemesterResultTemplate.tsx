import React from 'react';
import { User } from 'lucide-react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { toBengaliDigits } from '../../../services/documentEngine';
import { CANONICAL_GRADING_SCALE_ROWS } from '../../../utils/examGradingEngine';
import { DocumentTemplateSharedProps } from './documentRendererHelpers';
import { FourSemesterMatrixTable } from './FourSemesterMatrixTable';
import {
  FourSemFinalSummary,
  FourSemSlotSummary,
  FourSemSubjectRow,
} from '../../portals/document-engine/fourSemesterResultEvaluator';

const hideBrokenImage = (e: React.SyntheticEvent<HTMLImageElement>) => {
  e.currentTarget.style.display = 'none';
};

const CornerOrnament: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 36 36"
    fill="none"
    aria-hidden="true"
    className={`w-6 h-6 pointer-events-none select-none ${className}`}
  >
    <path d="M2 22V6C2 3.79086 3.79086 2 6 2H22" stroke="#064E3B" strokeWidth="1.6" />
    <path d="M6 18V8C6 6.89543 6.89543 6 8 6H18" stroke="#B45309" strokeWidth="0.9" strokeOpacity="0.85" />
    <path d="M2 2L9 9" stroke="#B45309" strokeWidth="0.8" strokeOpacity="0.65" />
    <circle cx="9.5" cy="9.5" r="1.4" fill="#B45309" fillOpacity="0.85" />
  </svg>
);

const DividerDiamond: React.FC = () => (
  <span className="inline-flex items-center gap-2 my-1" aria-hidden="true">
    <span className="h-px w-16 bg-gradient-to-r from-transparent via-amber-700/60 to-amber-700/80" />
    <span className="w-1.5 h-1.5 rotate-45 bg-amber-700/85 inline-block" />
    <span className="h-px w-16 bg-gradient-to-l from-transparent via-amber-700/60 to-amber-700/80" />
  </span>
);

export const FourSemesterResultTemplate: React.FC<DocumentTemplateSharedProps> = ({
  data,
  institution,
  isMadrasa,
  qrDataUrl,
  validPhotoUrl,
  resolvedControllerSig,
  onPhotoError,
}) => {
  const fourSem = data?.four_semester_result || data?.meta_payload?.four_semester_result;
  const semesters: FourSemSlotSummary[] = Array.isArray(fourSem?.semesters) ? fourSem.semesters : [];
  const subjects: FourSemSubjectRow[] = Array.isArray(fourSem?.subjects) ? fourSem.subjects : [];
  const finalSummary: FourSemFinalSummary = fourSem?.finalSummary || {
    has_marks: false,
    has_any_draft: false,
    evaluated_semesters: 0,
    grand_total_obtained: 0,
    grand_total_full: 0,
    percentage: 0,
    cgpa: 0,
    cgpa_display: '—',
    final_letter_grade: 'অপ্রকাশিত',
    final_grade_full: 'অপ্রকাশিত',
    final_merit_position: 0,
    final_merit_display: '—',
    class_total_students: 0,
    passed: false,
    status_bn: 'ফলাফল অপ্রকাশিত',
    status_en: 'Unpublished',
    basis_text: '৪টি সেমিস্টারের সমন্বিত মূল্যায়ন',
  };

  const formatDisplayDate = (raw?: string): string => {
    const val = String(raw || '').trim();
    if (!val) return '—';
    const iso = val.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (iso) {
      return `${toBengaliDigits(Number(iso[3]))}/${toBengaliDigits(Number(iso[2]))}/${toBengaliDigits(iso[1])}`;
    }
    return toBengaliDigits(val);
  };

  const formattedIssueDate = formatDisplayDate(data?.issue_date);
  const currentYearBn = toBengaliDigits(new Date().getFullYear());
  const sessionLabel = toBengaliDigits(data?.session || institution?.current_session || currentYearBn);
  const safeLogoUrl = institution?.logo_url && isSafeClientUrl(institution.logo_url, true) ? institution.logo_url : '';
  const safePhotoUrl = validPhotoUrl && isSafeClientUrl(validPhotoUrl, true) ? validPhotoUrl : '';
  const safeControllerSig =
    resolvedControllerSig && isSafeClientUrl(resolvedControllerSig, true) ? resolvedControllerSig : '';
  const rawPrincipalSig = data?.user_signature || institution?.signature_url || '';
  const safePrincipalSig = rawPrincipalSig && isSafeClientUrl(rawPrincipalSig, true) ? rawPrincipalSig : '';

  const isDense = subjects.length > 11;
  const isCompact = subjects.length > 8;
  const rowPadClass = isDense
    ? 'py-[1px] px-1 text-[8.5px] leading-tight'
    : isCompact
    ? 'py-[2px] px-1 text-[9.5px] leading-tight'
    : 'py-[3px] px-1 text-[10px] leading-snug';
  const subPadClass = isDense
    ? 'py-[1px] px-1.5 text-[8.5px] leading-tight'
    : isCompact
    ? 'py-[2px] px-2 text-[9.5px] leading-tight'
    : 'py-[3px] px-2 text-[10px] leading-snug';
  const headerPyClass = isCompact ? 'py-1' : 'py-1.5';
  const sigTopClass = isDense ? 'pt-2 mt-1' : isCompact ? 'pt-2.5 mt-1.5' : 'pt-3.5 mt-2';

  const safeSemesters: FourSemSlotSummary[] =
    semesters.length === 4
      ? semesters
      : [0, 1, 2, 3].map(
          (idx) =>
            semesters[idx] || {
              slotIndex: idx,
              label_bn: `${toBengaliDigits(idx + 1)}ম সেমিস্টার`,
              label_en: `Semester ${idx + 1}`,
              short_bn: `${toBengaliDigits(idx + 1)}ম সেমি.`,
              exam_id: '',
              exam_title: `${toBengaliDigits(idx + 1)}ম সেমিস্টার`,
              is_draft: false,
              has_marks: false,
              total_obtained: 0,
              total_full: 0,
              gpa: 0,
              gpa_display: '—',
              letter_grade: '—',
              merit_position: 0,
              merit_display: '—',
              passed: false,
            }
        );

  const clampedPct = Math.max(0, Math.min(100, Number(finalSummary.percentage) || 0));
  const studentDisplayName = data?.student_name || data?.name_bn || data?.recipient_name || 'শিক্ষার্থী';
  const studentEnName = data?.student_name_en || data?.name_en || '';
  const hasEnName = studentEnName && studentEnName !== 'Student' && studentEnName !== studentDisplayName;

  return (
    <div
      data-print-orientation="landscape"
      className="erp-a4-landscape-page w-[1040px] min-w-[1040px] mx-auto bg-[#FFFEFB] text-slate-900 p-[4px] border-[2.5px] border-emerald-950 font-bangla shadow-sm break-inside-avoid"
    >
      {/* Inner Double-Ruled Archival Frame */}
      <div className="relative border border-amber-700/55 bg-[#FFFEFB] px-4 pt-2.5 pb-2">
        {/* Ornamental Vector Corner Flourishes */}
        <CornerOrnament className="absolute top-1 left-1" />
        <CornerOrnament className="absolute top-1 right-1 rotate-90" />
        <CornerOrnament className="absolute bottom-1 right-1 rotate-180" />
        <CornerOrnament className="absolute bottom-1 left-1 -rotate-90" />

        {/* Subtle Top Brass Hairline Accent */}
        <div className="h-[1.5px] w-full bg-gradient-to-r from-emerald-950/0 via-amber-700/55 to-emerald-950/0 mb-1.5" />

        {/* Draft / Provisional Notice */}
        {finalSummary.has_any_draft && (
          <div className="mb-1.5 px-3 py-0.5 bg-amber-50/90 border-y border-dashed border-amber-600/80 text-amber-950 text-center text-[9px] font-bold tracking-wide">
            খসড়া সমন্বিত ফলাফলপত্র — আংশিক বা অপ্রকাশিত সেমিস্টার অন্তর্ভুক্ত · Provisional Copy
          </div>
        )}

        {/* 1. Stately Bilateral Institutional Masthead */}
        <header className={`flex items-center justify-between gap-4 pb-1.5 border-b border-emerald-950/20 ${headerPyClass}`}>
          {/* Left: Framed Student Portrait */}
          <div className="w-[144px] shrink-0 flex flex-col items-start">
            <div className="flex flex-col items-center">
              <div className="w-[62px] h-[76px] p-[2.5px] bg-white border border-emerald-950/45 ring-1 ring-amber-700/25 flex items-center justify-center">
                {safePhotoUrl ? (
                  <img
                    src={safePhotoUrl}
                    alt={studentDisplayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                    onError={onPhotoError}
                  />
                ) : (
                  <div className="w-full h-full bg-stone-100 flex flex-col items-center justify-center text-stone-400">
                    <User className="w-5 h-5" />
                    <span className="text-[7px] font-semibold mt-0.5">ছবি নেই</span>
                  </div>
                )}
              </div>
              <span className="mt-1 text-[7px] font-sans tracking-[0.1em] uppercase text-stone-500 leading-none">
                Candidate Photo
              </span>
            </div>
          </div>

          {/* Center: Institution Crest, Name & Transcript Title */}
          <div className="flex-1 text-center px-2 min-w-0">
            <div className="inline-flex items-center justify-center gap-3 max-w-full">
              {safeLogoUrl && (
                <div className="w-12 h-12 shrink-0 flex items-center justify-center">
                  <img
                    src={safeLogoUrl}
                    alt={institution?.name_bn || 'Logo'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 object-contain"
                    onError={hideBrokenImage}
                  />
                </div>
              )}
              <div className="text-center min-w-0">
                <h1 className="text-[21px] font-black text-emerald-950 leading-tight tracking-tight">
                  {institution?.name_bn || 'শিক্ষা প্রতিষ্ঠান'}
                </h1>
                {institution?.name_en && (
                  <p className="text-[9.5px] font-semibold text-stone-600 tracking-[0.15em] uppercase font-sans leading-tight mt-0.5">
                    {institution.name_en}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-1 flex items-center justify-center flex-wrap gap-x-2 text-[9px] text-stone-600 leading-tight">
              <span>{institution?.address_bn || institution?.address || ''}</span>
              {(institution?.eiin || institution?.eiin_or_reg_no || institution?.code) && (
                <>
                  <span className="text-amber-700/70" aria-hidden="true">·</span>
                  <span className="font-mono text-stone-700">
                    EIIN/কোড: {toBengaliDigits(institution?.eiin || institution?.eiin_or_reg_no || institution?.code)}
                  </span>
                </>
              )}
              {institution?.phone && (
                <>
                  <span className="text-amber-700/70" aria-hidden="true">·</span>
                  <span>ফোন: {toBengaliDigits(institution.phone)}</span>
                </>
              )}
            </div>

            <div className="flex flex-col items-center">
              <DividerDiamond />
              <div className="inline-flex items-center gap-2.5 px-5 py-1 bg-emerald-950 text-white border-y border-amber-500/80">
                <span className="text-[12px] font-bold tracking-wide text-amber-50">
                  ৪-সেমিস্টার সমন্বিত ফলাফলপত্র
                </span>
                <span className="text-amber-400/90 text-[10px]" aria-hidden="true">|</span>
                <span className="text-[9px] font-medium font-sans tracking-[0.14em] uppercase text-emerald-100/95">
                  Combined Academic Transcript
                </span>
              </div>
              <div className="mt-1 text-[9.5px] font-semibold text-emerald-950/90 tracking-wide">
                শিক্ষাবর্ষ: <span className="font-bold">{sessionLabel}</span>
                <span className="mx-2 text-amber-700/70" aria-hidden="true">·</span>
                <span className="text-stone-600 font-medium">
                  মূল্যায়িত সেমিস্টার: {toBengaliDigits(finalSummary.evaluated_semesters)} / {toBengaliDigits(4)}
                </span>
              </div>
            </div>
          </div>

          {/* Right: Compact Archival Grading Scale */}
          <div className="w-[144px] shrink-0 border border-emerald-950/35 bg-white font-sans tabular-nums">
            <div className="bg-emerald-950 text-amber-100 text-[7.5px] font-bold tracking-[0.12em] uppercase text-center py-[2px] border-b border-amber-500/70">
              Grading Scale
            </div>
            <div className="grid grid-cols-[1.25fr_0.8fr_0.95fr] bg-stone-100/90 border-b border-stone-200 px-1.5 py-[1.5px] text-[7px] font-bold text-stone-500 uppercase tracking-wider">
              <span>Marks</span>
              <span className="text-center">Grade</span>
              <span className="text-right">Point</span>
            </div>
            <div className="divide-y divide-stone-100">
              {CANONICAL_GRADING_SCALE_ROWS.map((row, idx) => (
                <div
                  key={row.letter}
                  className={`grid grid-cols-[1.25fr_0.8fr_0.95fr] px-1.5 py-[1px] text-[7.5px] leading-[1.2] ${
                    row.letter === 'F'
                      ? 'bg-rose-50/75 text-rose-700 font-bold'
                      : idx % 2 === 1
                      ? 'bg-stone-50/65 text-slate-700'
                      : 'bg-white text-slate-700'
                  }`}
                >
                  <span>{row.range}%</span>
                  <span
                    className={`text-center font-extrabold ${
                      row.letter === 'F' ? 'text-rose-700' : 'text-emerald-950'
                    }`}
                  >
                    {row.letter}
                  </span>
                  <span className="text-right font-mono font-semibold">{row.gpa}</span>
                </div>
              ))}
            </div>
          </div>
        </header>

        {/* 2. Clean Archival Student Profile Ledger */}
        <section className="grid grid-cols-12 my-2 py-1.5 px-3 bg-stone-50/85 border-y border-emerald-950/25 divide-x divide-stone-300/80">
          <div className="col-span-3 pr-3 min-w-0">
            <span className="text-[8px] font-semibold tracking-wider text-stone-500 block leading-none">
              শিক্ষার্থীর নাম · Student Name
            </span>
            <span className="text-[11.5px] font-black text-emerald-950 truncate block leading-snug mt-0.5">
              {studentDisplayName}
            </span>
            {hasEnName && (
              <span className="text-[8.5px] font-sans font-medium text-stone-500 truncate block leading-none">
                {studentEnName}
              </span>
            )}
          </div>

          <div className="col-span-3 px-3 min-w-0">
            <span className="text-[8px] font-semibold tracking-wider text-stone-500 block leading-none">
              পিতা ও মাতার নাম · Parents
            </span>
            <span className="text-[10.5px] font-bold text-slate-900 truncate block leading-snug mt-0.5">
              {data?.father_name || '—'}
            </span>
            <span className="text-[9.5px] font-medium text-stone-600 truncate block leading-tight">
              মাতা: {data?.mother_name || '—'}
            </span>
          </div>

          <div className="col-span-2 px-3 min-w-0">
            <span className="text-[8px] font-semibold tracking-wider text-stone-500 block leading-none">
              শ্রেণি ও শাখা · Class
            </span>
            <span className="text-[10.5px] font-bold text-slate-900 truncate block leading-snug mt-0.5">
              {data?.class_name || '—'}
            </span>
            <span className="text-[8.5px] text-stone-500 truncate block leading-tight">
              {data?.section ? `শাখা: ${data.section}` : data?.department || '—'}
            </span>
          </div>

          <div className="col-span-2 px-3 min-w-0">
            <span className="text-[8px] font-semibold tracking-wider text-stone-500 block leading-none">
              রোল নম্বর · Roll No.
            </span>
            <span className="text-[12px] font-black text-emerald-950 tabular-nums block leading-snug mt-0.5">
              {data?.roll_no || '—'}
            </span>
            <span className="text-[8.5px] text-stone-500 block leading-tight">
              সেশন: {sessionLabel}
            </span>
          </div>

          <div className="col-span-2 pl-3 min-w-0">
            <span className="text-[8px] font-semibold tracking-wider text-stone-500 block leading-none">
              শিক্ষার্থী আইডি · ID No.
            </span>
            <span className="text-[10.5px] font-bold font-mono text-slate-900 tabular-nums truncate block leading-snug mt-0.5">
              {data?.student_id || data?.recipient_id || '—'}
            </span>
            <span className="text-[8.5px] text-stone-500 truncate block leading-tight">
              {data?.department || (data?.blood_group && data.blood_group !== '—' ? `রক্তের গ্রুপ: ${data.blood_group}` : '—')}
            </span>
          </div>
        </section>

        {/* 3. Unified 4-Semester Comparison Matrix (with per-semester Highest Marks) */}
        <FourSemesterMatrixTable
          semesters={safeSemesters}
          subjects={subjects}
          finalSummary={finalSummary}
          rowPadClass={rowPadClass}
          subPadClass={subPadClass}
        />

        {/* 4. Executive Result Summary Strip */}
        <section className="grid grid-cols-12 mt-2.5 border-y border-emerald-950/30 bg-stone-50/75 divide-x divide-emerald-950/15">
          {/* Col 1: Total Marks & Achievement Bar */}
          <div className="col-span-3 px-3 py-2 flex flex-col justify-center">
            <span className="text-[8.5px] font-bold text-stone-500 tracking-wide">
              সর্বমোট প্রাপ্ত নম্বর ও শতকরা হার
            </span>
            <div className="flex items-baseline justify-between mt-0.5 tabular-nums">
              <span className="text-[13px] font-black text-slate-950">
                {finalSummary.has_marks
                  ? `${toBengaliDigits(finalSummary.grand_total_obtained)} / ${toBengaliDigits(finalSummary.grand_total_full)}`
                  : 'অপ্রকাশিত'}
              </span>
              {finalSummary.has_marks && (
                <span className="text-[10px] font-extrabold text-emerald-900">
                  {toBengaliDigits(finalSummary.percentage.toFixed(2))}%
                </span>
              )}
            </div>
            <svg viewBox="0 0 100 4" className="w-full h-[4px] mt-1.5" preserveAspectRatio="none" aria-hidden="true">
              <rect x="0" y="0" width="100" height="4" fill="#E7E5E4" />
              {finalSummary.has_marks && clampedPct > 0 && (
                <rect
                  x="0"
                  y="0"
                  width={clampedPct}
                  height="4"
                  fill={finalSummary.passed ? '#064E3B' : '#BE123C'}
                />
              )}
              {finalSummary.has_marks && finalSummary.passed && clampedPct > 4 && (
                <rect
                  x={Math.max(0, clampedPct - 6)}
                  y="0"
                  width={Math.min(6, clampedPct)}
                  height="4"
                  fill="#B45309"
                />
              )}
            </svg>
          </div>

          {/* Col 2: Hero CGPA & Letter Grade */}
          <div className="col-span-3 px-3 py-2 text-center flex flex-col justify-center">
            <span className="text-[8.5px] font-bold text-stone-500 tracking-wide">
              চূড়ান্ত CGPA ও লেটার গ্রেড
            </span>
            <div className="flex items-baseline justify-center gap-1.5 mt-0.5 tabular-nums">
              <span
                className={`text-[18px] font-black font-mono leading-none ${
                  !finalSummary.has_marks
                    ? 'text-stone-400'
                    : finalSummary.passed
                    ? 'text-emerald-950'
                    : 'text-rose-700'
                }`}
              >
                {finalSummary.cgpa_display}
              </span>
              {finalSummary.has_marks && (
                <span
                  className={`text-[11px] font-sans font-extrabold ${
                    finalSummary.passed ? 'text-amber-800' : 'text-rose-700'
                  }`}
                >
                  ({finalSummary.final_letter_grade})
                </span>
              )}
            </div>
            <span className="text-[8.5px] font-semibold text-stone-600 truncate mt-0.5">
              {finalSummary.final_grade_full}
            </span>
          </div>

          {/* Col 3: Clean 2×2 Semester Merit Grid */}
          <div className="col-span-3 px-3 py-2 flex flex-col justify-center">
            <span className="text-[8.5px] font-bold text-stone-500 tracking-wide mb-1">
              সেমিস্টারভিত্তিক মেধাক্রম
            </span>
            <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[9.5px] tabular-nums">
              {safeSemesters.map((s) => (
                <div key={`mini-merit-${s.slotIndex}`} className="flex items-center justify-between">
                  <span className="text-stone-500 font-medium">{s.short_bn}:</span>
                  <span
                    className={`font-extrabold ${
                      !s.has_marks ? 'text-stone-300 font-normal' : s.passed ? 'text-emerald-950' : 'text-rose-700'
                    }`}
                  >
                    {s.merit_display}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Col 4: Final Merit Focal Anchor */}
          <div
            className={`col-span-3 px-3 py-2 text-center flex flex-col justify-center ${
              !finalSummary.has_marks
                ? 'bg-stone-100/80 text-stone-500'
                : finalSummary.passed
                ? 'bg-emerald-950 text-white'
                : 'bg-rose-700 text-white'
            }`}
          >
            <span
              className={`text-[8px] font-semibold tracking-[0.12em] uppercase font-sans ${
                !finalSummary.has_marks
                  ? 'text-stone-500'
                  : finalSummary.passed
                  ? 'text-amber-300/95'
                  : 'text-rose-100'
              }`}
            >
              Final Merit Rank · চূড়ান্ত মেধাক্রম
            </span>
            <div className="flex items-baseline justify-center gap-1 mt-0.5 tabular-nums">
              <span
                className={`text-[18px] font-black leading-none ${
                  !finalSummary.has_marks ? 'text-stone-400' : finalSummary.passed ? 'text-amber-200' : 'text-white'
                }`}
              >
                {finalSummary.final_merit_display}
              </span>
              {finalSummary.passed && finalSummary.final_merit_position > 0 && finalSummary.class_total_students > 0 && (
                <span className="text-[9.5px] font-semibold text-emerald-100/85">
                  / {toBengaliDigits(finalSummary.class_total_students)} জন
                </span>
              )}
            </div>
            <span
              className={`text-[9px] font-bold mt-0.5 ${
                !finalSummary.has_marks ? 'text-stone-500' : finalSummary.passed ? 'text-emerald-100' : 'text-rose-100'
              }`}
            >
              {finalSummary.status_bn}
            </span>
          </div>
        </section>

        {/* Quiet Evaluation Basis Caption */}
        <div className="mt-1 text-right text-[7.5px] text-stone-500">
          মূল্যায়ন ভিত্তি: {finalSummary.basis_text}
        </div>

        {/* Optional Teacher Remarks */}
        {data?.teacher_remarks && (
          <div className="mt-1.5 px-3 py-1 bg-stone-50/80 border border-emerald-950/15 text-[9.5px] text-slate-800">
            <span className="font-bold text-emerald-950">শ্রেণি শিক্ষকের মন্তব্য: </span>
            <span>{data.teacher_remarks}</span>
          </div>
        )}

        {/* 5. Official Signatures & Bottom QR Verification Seal */}
        <footer className={`grid grid-cols-12 gap-4 items-end text-center ${sigTopClass}`}>
          <div className="col-span-3 flex items-center gap-2 text-left">
            {qrDataUrl ? (
              <div className="p-0.5 bg-white border border-emerald-950/40 ring-1 ring-amber-700/25 shrink-0">
                <img
                  src={qrDataUrl}
                  alt="Verification QR"
                  referrerPolicy="no-referrer"
                  className="w-[50px] h-[50px] object-contain"
                />
              </div>
            ) : (
              <div className="w-[54px] h-[54px] border border-dashed border-stone-300 bg-stone-50 shrink-0" />
            )}
            <div className="min-w-0 leading-snug">
              <div className="text-[7px] font-mono font-bold tracking-[0.12em] uppercase text-emerald-950">
                Scan to Verify
              </div>
              <div className="text-[8px] font-bold text-slate-800 mt-0.5">
                ডিজিটাল সত্যায়ন সিল
              </div>
              <div className="font-mono text-[7.5px] text-stone-500 truncate mt-0.5">
                স্মারক: {data?.serial_no || '—'}
              </div>
              <div className="text-[7.5px] text-stone-500 tabular-nums">
                তারিখ: {formattedIssueDate}
              </div>
            </div>
          </div>

          <div className="col-span-3">
            <div className="w-36 mx-auto border-b border-emerald-950/75 h-7" />
            <p className="mt-1 font-bold text-[9.5px] text-emerald-950">শ্রেণি শিক্ষক</p>
            <p className="text-[7.5px] font-sans text-stone-500 tracking-wider uppercase leading-none">
              Class Teacher
            </p>
          </div>

          <div className="col-span-3">
            <div className="w-36 mx-auto border-b border-emerald-950/75 h-7 flex items-end justify-center pb-0.5">
              {safeControllerSig && (
                <img
                  src={safeControllerSig}
                  alt="Controller Signature"
                  referrerPolicy="no-referrer"
                  className="h-6 object-contain mix-blend-multiply"
                  onError={hideBrokenImage}
                />
              )}
            </div>
            <p className="mt-1 font-bold text-[9.5px] text-emerald-950">পরীক্ষা নিয়ন্ত্রক</p>
            <p className="text-[7.5px] font-sans text-stone-500 tracking-wider uppercase leading-none">
              Controller of Examinations
            </p>
          </div>

          <div className="col-span-3">
            <div className="w-40 mx-auto border-b border-emerald-950/75 h-7 flex items-end justify-center pb-0.5">
              {safePrincipalSig && (
                <img
                  src={safePrincipalSig}
                  alt="Principal Signature"
                  referrerPolicy="no-referrer"
                  className="h-6 object-contain mix-blend-multiply"
                  onError={hideBrokenImage}
                />
              )}
            </div>
            <p className="mt-1 font-bold text-[9.5px] text-emerald-950">
              {isMadrasa ? 'অধ্যক্ষ / মুহতামিম' : 'অধ্যক্ষ / প্রধান শিক্ষক'}
            </p>
            <p className="text-[7.5px] font-sans text-stone-500 tracking-wider uppercase leading-none">
              {isMadrasa ? 'Principal / Muhtamim' : 'Principal / Headmaster'}
            </p>
          </div>
        </footer>

        {/* Subtle Bottom Brass Hairline Accent */}
        <div className="h-[2px] w-full bg-gradient-to-r from-emerald-950/0 via-amber-700/55 to-emerald-950/0 mt-2.5" />
      </div>
    </div>
  );
};
