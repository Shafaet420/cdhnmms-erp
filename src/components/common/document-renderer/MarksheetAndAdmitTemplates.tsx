import React from 'react';
import { User } from 'lucide-react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { toBengaliDigits } from '../../../services/documentEngine';
import { DocumentTemplateSharedProps } from './documentRendererHelpers';

export const MarksheetTemplate: React.FC<DocumentTemplateSharedProps> = ({
  data,
  institution,
  isMadrasa,
  qrDataUrl,
  resolvedControllerSig,
}) => {
  const marksheetSubjects = Array.isArray(data.subjects) ? data.subjects : [];
  const isDraftExam = Boolean(data.is_draft_exam);
  const currentYearBn = toBengaliDigits(new Date().getFullYear());
  const safeLogoUrl = institution.logo_url && isSafeClientUrl(institution.logo_url, true) ? institution.logo_url : '';
  const safeControllerSig = resolvedControllerSig && isSafeClientUrl(resolvedControllerSig, true) ? resolvedControllerSig : '';
  const rawPrincipalSig = data.user_signature || institution.signature_url || '';
  const safePrincipalSig = rawPrincipalSig && isSafeClientUrl(rawPrincipalSig, true) ? rawPrincipalSig : '';

  return (
    <div className="erp-a4-single-page border-4 border-emerald-800 rounded-none p-2 bg-white w-[760px] min-w-[760px] mx-auto">
      <div className="border border-emerald-600 p-6 min-h-[600px] relative">
        {isDraftExam && (
          <div className="mb-4 px-3 py-1.5 bg-amber-50 border-2 border-dashed border-amber-500 text-amber-900 text-center text-xs font-extrabold tracking-wide">
            খসড়া নম্বরপত্র — চূড়ান্ত অপ্রকাশিত (DRAFT / UNOFFICIAL COPY — NOT PUBLISHED)
          </div>
        )}
        {/* Header */}
        <div className="flex flex-row items-start justify-between gap-3 pb-5 border-b-2 border-emerald-800">
          <div className="w-28 flex justify-start shrink-0">
            {qrDataUrl && (
              <div className="inline-flex flex-col items-center border-2 border-emerald-800 p-1 bg-white">
                <img src={qrDataUrl} alt="QR" className="w-20 h-20 object-contain" />
                <span className="text-[7px] font-mono font-bold tracking-wider uppercase text-emerald-900 mt-0.5 leading-none">
                  SCAN FOR VERIFY
                </span>
              </div>
            )}
          </div>
          <div className="flex-1 text-center px-4">
            {safeLogoUrl && (
              <img
                src={safeLogoUrl}
                alt="Logo"
                className="w-16 h-16 object-contain mx-auto mb-2"
                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
              />
            )}
            <h1 className="text-2xl font-bold text-emerald-950">{institution.name_bn}</h1>
            <p className="text-sm text-slate-700">{institution.address_bn}</p>
            <h2 className="mt-2.5 inline-block bg-emerald-800 text-white px-6 py-1.5 rounded-full text-base font-bold">
              Academic Transcript {isDraftExam ? '(DRAFT)' : ''}
            </h2>
            <p className="mt-1.5 text-sm font-bold text-emerald-800">
              {data.exam_name || data.exam_title || `বার্ষিক পরীক্ষা ${institution.current_session || currentYearBn}`}
            </p>
          </div>
          <div className="w-32 text-right shrink-0">
            <div className="inline-block text-left text-[10px] border border-slate-300 p-2 bg-slate-50">
              <div className="font-bold border-b border-slate-300 pb-1 mb-1">Grading System</div>
              <div className="flex justify-between gap-4"><span>80-100</span><span>A+ (5.0)</span></div>
              <div className="flex justify-between gap-4"><span>70-79</span><span>A (4.0)</span></div>
              <div className="flex justify-between gap-4"><span>60-69</span><span>A- (3.5)</span></div>
              <div className="flex justify-between gap-4"><span>50-59</span><span>B (3.0)</span></div>
              <div className="flex justify-between gap-4"><span>40-49</span><span>C (2.0)</span></div>
              <div className="flex justify-between gap-4"><span>33-39</span><span>D (1.0)</span></div>
              <div className="flex justify-between gap-4 text-red-600"><span>0-32</span><span>F (0.0)</span></div>
            </div>
          </div>
        </div>

        {/* Student Info */}
        <div className="grid grid-cols-2 gap-4 my-5 text-sm font-semibold text-slate-800">
          <div className="space-y-2">
            <div className="flex"><span className="w-32 text-slate-500 shrink-0">Student's Name:</span> <span className="border-b border-slate-300 flex-1 border-dashed">{data.student_name || data.name_bn || data.recipient_name || 'শিক্ষার্থী'}</span></div>
            <div className="flex"><span className="w-32 text-slate-500 shrink-0">Father's Name:</span> <span className="border-b border-slate-300 flex-1 border-dashed">{data.father_name || data.meta_payload?.father_name || data.meta_payload?.father || 'তথ্য নেই'}</span></div>
            <div className="flex"><span className="w-32 text-slate-500 shrink-0">Mother's Name:</span> <span className="border-b border-slate-300 flex-1 border-dashed">{data.mother_name || data.meta_payload?.mother_name || 'তথ্য নেই'}</span></div>
          </div>
          <div className="space-y-2">
            <div className="flex"><span className="w-32 text-slate-500 shrink-0">Class:</span> <span className="border-b border-slate-300 flex-1 border-dashed">{data.class_name || 'প্রযোজ্য শ্রেণি'}</span></div>
            <div className="flex"><span className="w-32 text-slate-500 shrink-0">Roll No:</span> <span className="border-b border-slate-300 flex-1 border-dashed">{data.roll_no || '—'}</span></div>
            <div className="flex"><span className="w-32 text-slate-500 shrink-0">Student ID:</span> <span className="border-b border-slate-300 flex-1 border-dashed">{data.student_id || data.recipient_id || `${institution.code || 'INST'}-STD-001`}</span></div>
          </div>
        </div>

        {/* Marks Table */}
        <div className="w-full mb-6">
          <table className="w-full text-sm border-collapse border border-slate-800">
            <thead className="bg-emerald-50">
              <tr>
                <th className="border border-slate-800 p-2 text-left w-12">SL</th>
                <th className="border border-slate-800 p-2 text-left">Name of Subjects</th>
                <th className="border border-slate-800 p-2 text-center w-24">Full Marks</th>
                <th className="border border-slate-800 p-2 text-center w-24">Obtained</th>
                <th className="border border-slate-800 p-2 text-center w-20">Grade</th>
                <th className="border border-slate-800 p-2 text-center w-20">GPA</th>
              </tr>
            </thead>
            <tbody>
              {marksheetSubjects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="border border-slate-800 p-4 text-center text-slate-500 font-medium">
                    এই শ্রেণি বা পরীক্ষার কোনো বিষয়ের নম্বর এখনো এন্ট্রি করা হয়নি (অপ্রকাশিত)
                  </td>
                </tr>
              ) : (
                marksheetSubjects.map((sub: any, i: number) => {
                  const isUnpublished =
                    Boolean(sub.is_unpublished) ||
                    sub.obtained_marks === 'অপ্রকাশিত' ||
                    sub.obtained_marks === '-' ||
                    sub.obtained_marks === undefined ||
                    sub.obtained_marks === null;
                  return (
                    <tr key={i}>
                      <td className="border border-slate-800 p-2 text-center">{i + 1}</td>
                      <td className="border border-slate-800 p-2 font-medium">{sub.subject_name}</td>
                      <td className="border border-slate-800 p-2 text-center">{sub.full_marks ?? sub.total_marks ?? 100}</td>
                      <td className={`border border-slate-800 p-2 text-center font-bold ${isUnpublished ? 'text-amber-700 font-medium text-xs' : ''}`}>
                        {isUnpublished ? 'অপ্রকাশিত' : sub.obtained_marks}
                      </td>
                      <td className={`border border-slate-800 p-2 text-center font-bold ${sub.grade === 'F' ? 'text-red-600' : isUnpublished ? 'text-slate-400' : ''}`}>
                        {isUnpublished ? '-' : (sub.grade ?? '-')}
                      </td>
                      <td className={`border border-slate-800 p-2 text-center font-bold ${isUnpublished ? 'text-slate-400' : ''}`}>
                        {isUnpublished ? '-' : (sub.gpa ?? '-')}
                      </td>
                    </tr>
                  );
                })
              )}
              {/* Summary Row */}
              <tr className="bg-slate-50 font-bold">
                <td colSpan={3} className="border border-slate-800 p-2 text-right">
                  Total Marks & GPA
                  {data.position && data.position !== '-' && (
                    <span className="ml-2 inline-block px-2 py-0.5 text-xs rounded bg-emerald-100 text-emerald-900 border border-emerald-300">
                      মেধা স্থান: {data.position}
                    </span>
                  )}
                </td>
                <td className="border border-slate-800 p-2 text-center text-base">
                  {(() => {
                    if (typeof data.total_marks === 'number') {
                      const enteredSubs = Array.isArray(data.subjects)
                        ? data.subjects.filter(
                            (s: any) =>
                              !s?.is_unpublished &&
                              s?.obtained_marks !== 'অপ্রকাশিত' &&
                              s?.obtained_marks !== '-'
                          )
                        : [];
                      const sumSource =
                        enteredSubs.length > 0
                          ? enteredSubs
                          : Array.isArray(data.subjects)
                          ? data.subjects
                          : [];
                      const maxSum =
                        sumSource.length > 0
                          ? sumSource.reduce(
                              (acc: number, s: any) =>
                                acc + (Number(s?.full_marks ?? s?.total_marks) || 100),
                              0
                            )
                          : 100;
                      return `${data.total_marks} / ${maxSum}`;
                    }
                    if (data.total_marks) return data.total_marks;
                    if (Array.isArray(data.subjects) && data.subjects.length > 0) {
                      const entered = data.subjects.filter(
                        (s: any) =>
                          !s.is_unpublished &&
                          s.obtained_marks !== 'অপ্রকাশিত' &&
                          s.obtained_marks !== '-' &&
                          typeof Number(s.obtained_marks) === 'number' &&
                          !isNaN(Number(s.obtained_marks))
                      );
                      if (entered.length === 0) return 'অপ্রকাশিত';
                      const sumOb = entered.reduce((a: number, c: any) => a + (Number(c.obtained_marks) || 0), 0);
                      const sumFull = entered.reduce((a: number, c: any) => a + (Number(c.full_marks ?? c.total_marks) || 100), 0);
                      return `${sumOb} / ${sumFull}`;
                    }
                    return 'অপ্রকাশিত';
                  })()}
                </td>
                <td className="border border-slate-800 p-2 text-center bg-emerald-100">{data.final_grade || 'অপ্রকাশিত'}</td>
                <td className="border border-slate-800 p-2 text-center bg-emerald-100">{data.final_gpa || '-'}</td>
              </tr>
            </tbody>
          </table>
        </div>

        {data.teacher_remarks && (
          <div className="mb-4 px-3 py-2 bg-emerald-50/60 border border-emerald-200 rounded text-xs text-slate-800">
            <span className="font-bold text-emerald-900">শিক্ষকের মন্তব্য (Remarks): </span>
            <span>{data.teacher_remarks}</span>
          </div>
        )}

        {/* Footer */}
        <div className={`grid grid-cols-3 gap-4 ${data.teacher_remarks ? 'pt-6 mt-6' : 'pt-12 mt-12'} text-center`}>
          <div>
            <div className="w-32 mx-auto border-b-2 border-slate-800 h-8"></div>
            <p className="mt-2 font-bold text-sm text-slate-800">Class Teacher</p>
          </div>
          <div>
            <div className="w-32 mx-auto border-b-2 border-slate-800 h-8 flex items-end justify-center pb-1">
              {safeControllerSig && (
                <img
                  src={safeControllerSig}
                  className="h-6 object-contain"
                  alt="controller sig"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}
            </div>
            <p className="mt-2 font-bold text-sm text-slate-800">Controller of Exams</p>
          </div>
          <div>
            <div className="w-40 mx-auto border-b-2 border-slate-800 h-8 flex items-end justify-center pb-1">
              {safePrincipalSig ? (
                <img
                  src={safePrincipalSig}
                  className="h-6 object-contain"
                  alt="sig"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              ) : (
                <span className="font-serif italic text-emerald-900 text-xs">{isMadrasa ? 'Al-Muhtamim' : 'Principal'}</span>
              )}
            </div>
            <p className="mt-2 font-bold text-sm text-slate-800">Principal / Headmaster</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdmitCardTemplate: React.FC<DocumentTemplateSharedProps> = ({
  data,
  institution,
  qrDataUrl,
  validPhotoUrl,
  resolvedControllerSig,
  onPhotoError,
}) => {
  const currentYearBn = toBengaliDigits(new Date().getFullYear());
  const safeLogoUrl = institution.logo_url && isSafeClientUrl(institution.logo_url, true) ? institution.logo_url : '';
  const safePhotoUrl = validPhotoUrl && isSafeClientUrl(validPhotoUrl, true) ? validPhotoUrl : '';
  const safeControllerSig = resolvedControllerSig && isSafeClientUrl(resolvedControllerSig, true) ? resolvedControllerSig : '';
  const rawPrincipalSig = data.user_signature || institution.signature_url || '';
  const safePrincipalSig = rawPrincipalSig && isSafeClientUrl(rawPrincipalSig, true) ? rawPrincipalSig : '';

  return (
  <div className="erp-a4-single-page border-2 border-emerald-800 rounded-xl p-5 bg-white w-[672px] min-w-[672px] mx-auto relative print:shadow-none shadow-lg">
    <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-100 rounded-bl-full -z-10"></div>

    <div className="flex justify-between items-center border-b-2 border-emerald-800 pb-3 mb-4">
      <div className="flex items-center gap-3">
        {safeLogoUrl && (
          <img
            src={safeLogoUrl}
            alt="Logo"
            className="w-14 h-14 object-contain"
            onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
          />
        )}
        <div>
          <h2 className="text-xl font-bold text-emerald-950 leading-tight">{institution.name_bn}</h2>
          <p className="text-[11px] text-slate-600">{institution.address_bn}</p>
        </div>
      </div>
      <div className="text-right">
        <div className="inline-block bg-emerald-800 text-white px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-1">
          Admit Card
        </div>
        <p className="text-xs font-bold text-emerald-900">
          {data.exam_title || data.exam_name || `বার্ষিক পরীক্ষা ${institution.current_session || currentYearBn}`}
        </p>
      </div>
    </div>

    <div className="flex gap-4">
      <div className="flex-1 space-y-2.5 text-sm">
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-1 text-slate-500">শিক্ষার্থীর নাম:</div>
          <div className="col-span-2 font-bold text-slate-900 border-b border-dashed border-slate-300">{data.student_name || data.name_bn || data.recipient_name || 'শিক্ষার্থী'}</div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-1 text-slate-500">আইডি নং:</div>
          <div className="col-span-2 font-bold font-mono text-slate-900 border-b border-dashed border-slate-300">{data.student_id || data.recipient_id || `${institution.code || 'INST'}-STD-001`}</div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-1 text-slate-500">শ্রেণি:</div>
          <div className="col-span-2 font-bold text-slate-900 border-b border-dashed border-slate-300">{data.class_name || 'প্রযোজ্য শ্রেণি'}</div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-1 text-slate-500">রোল নং:</div>
          <div className="col-span-2 font-bold text-slate-900 border-b border-dashed border-slate-300">{data.roll_no || '—'}</div>
        </div>
        {(data.hall_room || data.seat_bench) && (
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-1 text-slate-500">কক্ষ ও আসন:</div>
            <div className="col-span-2 font-bold text-emerald-900 border-b border-dashed border-slate-300">
              {data.hall_room}{data.hall_room && data.seat_bench ? ' • ' : ''}{data.seat_bench}
            </div>
          </div>
        )}
      </div>

      <div className="w-24 h-28 border border-slate-300 rounded bg-slate-50 p-1 flex-shrink-0">
        {safePhotoUrl ? (
          <img src={safePhotoUrl} alt="Student" className="w-full h-full object-cover rounded-sm" onError={onPhotoError} />
        ) : (
          <div className="w-full h-full rounded-sm bg-slate-100 flex flex-col items-center justify-center text-slate-400">
            <User className="w-9 h-9" />
            <span className="text-[8px] font-semibold mt-1">ছবি নেই</span>
          </div>
        )}
      </div>
    </div>

    <div className="mt-6 border border-slate-200 rounded-lg overflow-hidden">
      <div className="bg-slate-100 p-2 text-xs font-bold text-center border-b border-slate-200">পরীক্ষার্থীর জন্য নির্দেশনাবলী</div>
      <ul className="text-[10px] text-slate-600 p-3 space-y-1 list-disc list-inside">
        <li>পরীক্ষা শুরুর ৩০ মিনিট আগে কেন্দ্রে উপস্থিত থাকতে হবে।</li>
        <li>প্রবেশপত্র ছাড়া কোনো পরীক্ষার্থীকে পরীক্ষা কক্ষে প্রবেশ করতে দেওয়া হবে না।</li>
        <li>পরীক্ষা কক্ষে মোবাইল ফোন বা কোনো প্রকার ইলেকট্রনিক ডিভাইস আনা সম্পূর্ণ নিষেধ।</li>
        <li>উত্তরপত্রে রোল নম্বর, রেজিস্ট্রেশন নম্বর এবং বিষয় কোড সতর্কতার সাথে পূরণ করতে হবে।</li>
      </ul>
    </div>

    <div className="mt-10 flex justify-between items-end">
      <div className="w-28 shrink-0 flex flex-col items-center text-center">
        {qrDataUrl && (
          <div className="inline-flex flex-col items-center border border-emerald-300 rounded p-1 bg-white">
            <img src={qrDataUrl} alt="QR" className="w-14 h-14 object-contain" />
            <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-800 mt-0.5 leading-none">
              SCAN FOR VERIFY
            </span>
          </div>
        )}
      </div>
      <div className="text-center relative">
        {safeControllerSig && (
          <img
            src={safeControllerSig}
            alt="Controller Sig"
            className="h-8 absolute bottom-4 left-1/2 -translate-x-1/2 object-contain mix-blend-multiply"
          />
        )}
        <div className="w-32 border-b-2 border-slate-800 mb-1"></div>
        <p className="text-xs font-bold text-slate-800">পরীক্ষা নিয়ন্ত্রক</p>
      </div>
      <div className="text-center relative">
        {safePrincipalSig && (
          <img
            src={safePrincipalSig}
            alt="Sig"
            className="h-8 absolute bottom-4 left-1/2 -translate-x-1/2 object-contain mix-blend-multiply"
          />
        )}
        <div className="w-32 border-b-2 border-slate-800 mb-1"></div>
        <p className="text-xs font-bold text-slate-800">অধ্যক্ষ / সুপারিনটেনডেন্ট</p>
      </div>
    </div>
  </div>
  );
};
