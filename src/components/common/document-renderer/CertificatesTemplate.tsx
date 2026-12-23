import React from 'react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { DocumentTemplateSharedProps } from './documentRendererHelpers';
import { formatDynamicInstitutionCode3, normalizeStudentIdYear } from '../../../utils/studentIdGenerator';

export const CertificatesTemplate: React.FC<DocumentTemplateSharedProps> = ({
  documentType,
  data,
  institution,
  isMadrasa,
  qrDataUrl,
  resolvedControllerSig,
}) => {
  const safeLogoUrl = institution.logo_url && isSafeClientUrl(institution.logo_url, true) ? institution.logo_url : '';
  const safeSealUrl = institution.seal_url && isSafeClientUrl(institution.seal_url, true) ? institution.seal_url : '';
  const safeControllerSig = resolvedControllerSig && isSafeClientUrl(resolvedControllerSig, true) ? resolvedControllerSig : '';
  const rawPrincipalSig = data.user_signature || institution.signature_url || '';
  const safePrincipalSig = rawPrincipalSig && isSafeClientUrl(rawPrincipalSig, true) ? rawPrincipalSig : '';
  const titleText =
    documentType === 'Transfer Certificate'
      ? 'ছাড়পত্র (Transfer Certificate)'
      : documentType === 'Testimonial'
      ? 'প্রশংসাপত্র (Testimonial)'
      : documentType === 'Experience Certificate'
      ? 'অভিজ্ঞতা সনদ (Experience Certificate)'
      : documentType === 'Character Certificate'
      ? 'চারিত্রিক সনদ (Character Certificate)'
      : documentType === 'Bonafide Certificate'
      ? 'প্রত্যয়নপত্র (Bonafide Certificate)'
      : documentType === 'Promotion Certificate'
      ? 'বার্ষিক প্রমোশন ও মেধা স্বীকৃতিপত্র (Promotion Certificate)'
      : 'বেতন সনদ (Salary Certificate)';

  return (
    <div className="erp-a4-single-page relative border-[14px] border-double border-emerald-800 p-2 bg-white w-[760px] min-w-[760px] mx-auto">
      <div className="border-[2px] border-emerald-400 p-7 min-h-[600px] relative flex flex-col">
        {/* Background Watermark */}
        {safeLogoUrl && (
          <div className="absolute inset-0 flex items-center justify-center opacity-[0.04] pointer-events-none">
            <img
              src={safeLogoUrl}
              alt="Watermark"
              className="w-96 h-96 object-contain grayscale"
              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
            />
          </div>
        )}

        {/* Decorative Corner Ornaments */}
        <div className="absolute top-2 left-2 w-8 h-8 border-t-2 border-l-2 border-emerald-600 rounded-tl-lg"></div>
        <div className="absolute top-2 right-2 w-8 h-8 border-t-2 border-r-2 border-emerald-600 rounded-tr-lg"></div>
        <div className="absolute bottom-2 left-2 w-8 h-8 border-b-2 border-l-2 border-emerald-600 rounded-bl-lg"></div>
        <div className="absolute bottom-2 right-2 w-8 h-8 border-b-2 border-r-2 border-emerald-600 rounded-br-lg"></div>

        {/* Header */}
        <div className="text-center pb-6 border-b-2 border-emerald-200 relative z-10 flex flex-col items-center">
          <div className="flex items-center justify-between w-full mb-2">
            <div className="w-24 shrink-0 flex flex-col items-start">
              {qrDataUrl && (
                <div className="inline-flex flex-col items-center border border-emerald-300 p-1 rounded bg-white shadow-sm">
                  <img src={qrDataUrl} alt="QR" className="w-16 h-16 object-contain" />
                  <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-800 mt-0.5 leading-none">
                    SCAN FOR VERIFY
                  </span>
                </div>
              )}
            </div>
            <div className="flex-1 flex justify-center">
              {safeLogoUrl && (
                <img
                  src={safeLogoUrl}
                  alt="Logo"
                  className="w-20 h-20 object-contain drop-shadow-md"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}
            </div>
            <div className="w-24 text-right">
              <span className="text-[10px] font-bold text-emerald-800 border border-emerald-800 px-2 py-1 rounded-sm">
                EIIN: {institution.eiin_or_reg_no || (institution as any).eiin || institution.code || 'N/A'}
              </span>
            </div>
          </div>

          <h1 className="text-3xl font-bold text-emerald-950 mt-2 drop-shadow-sm">{institution.name_bn}</h1>
          <p className="text-sm font-medium text-slate-700 mt-1 tracking-wide">{institution.name_en}</p>
          <p className="text-xs text-slate-500 mt-1 flex items-center justify-center gap-2">
            <span>{institution.address_bn}</span> <span>•</span> <span>ফোন: {institution.phone}</span>
          </p>

          <div className="mt-8 mb-2 inline-block relative">
            <div className="bg-emerald-800 text-amber-300 px-8 py-2 rounded-full border-[3px] border-amber-400 shadow-md">
              <h2 className="text-xl font-bold tracking-wide">{titleText}</h2>
            </div>
          </div>
        </div>

        {/* Body Text */}
        <div className="text-base leading-[2.2] text-slate-800 space-y-4 py-8 relative z-10 flex-1">
          <div className="flex justify-between text-xs font-mono text-slate-700 font-bold mb-6">
            <span>স্মারক নং: {data.serial_no || `${institution.code || 'CDH'}-CERT-${new Date().getFullYear()}-0042`}</span>
            <span>তারিখ: {data.issue_date || getLocalIsoDate()}</span>
          </div>

          {documentType === 'Experience Certificate' ? (
            <p className="text-justify indent-12 text-lg">
              এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <strong className="text-emerald-950 text-xl font-bold border-b border-emerald-800 border-dashed pb-0.5">{data.name_bn || data.recipient_name || 'শিক্ষক / কর্মকর্তা'}</strong>,
              পিতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-1">{data.father_name || data.meta_payload?.father_name || data.meta_payload?.father || 'তথ্য নেই'}</strong>,
              মাতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-1">{data.mother_name || data.meta_payload?.mother_name || 'তথ্য নেই'}</strong>।
              তিনি অত্র প্রতিষ্ঠানে <strong>{data.joining_date || data.meta_payload?.joining_date || 'নির্ধারিত নয়'}</strong> তারিখ হতে{' '}
              <strong>{data.department || data.meta_payload?.department || 'সাধারণ'}</strong> বিভাগে <strong>{data.designation || data.class_or_designation || 'সিনিয়র শিক্ষক'}</strong> পদে অত্যন্ত নিষ্ঠা, সততা ও সফলতার সহিত দায়িত্ব পালন করে আসছেন। কর্মজীবনে তিনি একজন দায়িত্বশীল ও সৎ ব্যক্তি।
              <br /><br />
              আমি তাঁর ভবিষ্যৎ জীবনের সার্বিক উন্নতি ও মঙ্গল কামনা করি।
            </p>
          ) : documentType === 'Salary Certificate' ? (
            <p className="text-justify indent-12 text-lg">
              এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <strong className="text-emerald-950 text-xl font-bold border-b border-emerald-800 border-dashed pb-0.5">{data.name_bn || data.recipient_name || 'শিক্ষক / কর্মকর্তা'}</strong>,
              অত্র প্রতিষ্ঠানে <strong>{data.designation || data.class_or_designation || 'সিনিয়র শিক্ষক'}</strong> পদে কর্মরত আছেন। তাঁর আইডি নং <strong>{data.recipient_id || data.teacher_id || data.staff_id || `TCH-${formatDynamicInstitutionCode3(institution.id)}-${normalizeStudentIdYear(institution.current_session)}-001`}</strong>।
              {(() => {
                const rawBasic = Number(data.meta_payload?.basic_salary ?? data.basic_salary ?? 0);
                const rawTotal = Number(
                  data.meta_payload?.total_salary ??
                    data.total_salary ??
                    data.meta_payload?.gross_salary ??
                    data.gross_salary ??
                    data.meta_payload?.net_salary ??
                    data.net_salary ??
                    rawBasic
                );
                const basicDisplay = rawBasic > 0 ? `${rawBasic.toLocaleString('bn-BD')} টাকা` : 'নির্ধারিত হয়নি';
                const totalDisplay = rawTotal > 0 ? `${rawTotal.toLocaleString('bn-BD')} টাকা` : 'নির্ধারিত হয়নি';
                return (
                  <>
                    {' '}বর্তমান বেতন স্কেল ও পেরোল রেকর্ড অনুযায়ী তাঁর মাসিক মূল বেতন <strong>{basicDisplay}</strong> এবং সর্বমোট মাসিক প্রাপ্তি <strong>{totalDisplay}</strong>। তিনি নিয়মিত বেতন-ভাতা গ্রহণ করছেন এবং তাঁর বিরুদ্ধে কোনো আর্থিক অনিয়মের অভিযোগ নেই।
                  </>
                );
              })()}
              <br /><br />
              আমি তাঁর ভবিষ্যৎ জীবনের সার্বিক উন্নতি কামনা করি।
            </p>
          ) : documentType === 'Transfer Certificate' ? (
            <>
              <p className="text-justify indent-12 text-lg">
                এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <strong className="text-emerald-950 text-xl font-bold border-b border-emerald-800 border-dashed pb-0.5 px-2">{data.recipient_name || data.name_bn || 'শিক্ষার্থী'}</strong>,
                পিতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.father_name || data.meta_payload?.father_name || data.meta_payload?.father || 'তথ্য নেই'}</strong>,
                মাতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.mother_name || data.meta_payload?.mother_name || 'তথ্য নেই'}</strong>,
                ঠিকানা: {data.present_address || data.address || data.meta_payload?.present_address || data.meta_payload?.address || institution.address_bn || institution.address || 'বাংলাদেশ'}। সে অত্র {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.class_name || data.meta_payload?.class_name || data.class_or_designation || 'প্রযোজ্য শ্রেণি'}</strong> এর নিয়মিত শিক্ষার্থী ছিল।
                তাহার রোল নম্বর <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.roll_no || data.meta_payload?.roll_no || '—'}</strong> ও আইডি নং <strong>{data.recipient_id || data.student_id || `${institution.code || 'CDH'}-STD-${institution.current_session || new Date().getFullYear()}-001`}</strong>।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                অভিভাবকের আবেদনের প্রেক্ষিতে{(data.leaving_reason || data.meta_payload?.leaving_reason || data.meta_payload?.reason) ? <> (কারণ: <strong>{data.leaving_reason || data.meta_payload?.leaving_reason || data.meta_payload?.reason}</strong>)</> : ''} তাহাকে অত্র {isMadrasa ? 'মাদ্রাসা' : 'প্রতিষ্ঠান'} হইতে <strong>স্থানান্তর প্রত্যয়নপত্র (Transfer Certificate)</strong> প্রদান করা হইল। অত্র প্রতিষ্ঠানের যাবতীয় পাওনাদি পরিশোধিত রহিয়াছে।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                আমি তাহার ভবিষ্যৎ জীবনের সর্বাঙ্গীন উন্নতি ও মঙ্গল কামনা করি।
              </p>
            </>
          ) : documentType === 'Character Certificate' ? (
            <>
              <p className="text-justify indent-12 text-lg">
                এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <strong className="text-emerald-950 text-xl font-bold border-b border-emerald-800 border-dashed pb-0.5 px-2">{data.recipient_name || data.name_bn || 'শিক্ষার্থী'}</strong>,
                পিতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.father_name || data.meta_payload?.father_name || data.meta_payload?.father || 'তথ্য নেই'}</strong>,
                মাতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.mother_name || data.meta_payload?.mother_name || 'তথ্য নেই'}</strong>,
                ঠিকানা: {data.present_address || data.address || data.meta_payload?.present_address || data.meta_payload?.address || institution.address_bn || institution.address || 'বাংলাদেশ'}। সে আমার সুপরিচিত এবং অত্র {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.class_name || 'প্রযোজ্য শ্রেণি'}</strong> এর নিয়মিত শিক্ষার্থী।
                তাহার রোল নম্বর <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.roll_no || '—'}</strong> ও আইডি নং <strong>{data.recipient_id || data.student_id || `${institution.code || 'CDH'}-STD-${institution.current_session || new Date().getFullYear()}-001`}</strong>।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                অত্র প্রতিষ্ঠানে অধ্যয়নকালে তাহার নৈতিক চরিত্র, শৃঙ্খলা ও লেখাপড়ার মান অত্যন্ত <strong>{data.conduct_character || data.meta_payload?.conduct_character || 'উত্তম ও প্রশংসনীয়'}</strong> ছিল। সে কোনো প্রকার রাষ্ট্রবিরোধী বা সমাজবিরোধী কার্যকলাপে জড়িত নয়।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                আমি তাহার ভবিষ্যৎ জীবনের সর্বাঙ্গীন উন্নতি ও মঙ্গল কামনা করি।
              </p>
            </>
          ) : documentType === 'Bonafide Certificate' ? (
            <>
              <p className="text-justify indent-12 text-lg">
                এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <strong className="text-emerald-950 text-xl font-bold border-b border-emerald-800 border-dashed pb-0.5 px-2">{data.recipient_name || data.name_bn || 'শিক্ষার্থী'}</strong>,
                পিতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.father_name || data.meta_payload?.father_name || data.meta_payload?.father || 'তথ্য নেই'}</strong>,
                মাতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.mother_name || data.meta_payload?.mother_name || 'তথ্য নেই'}</strong>,
                ঠিকানা: {data.present_address || data.address || data.meta_payload?.present_address || data.meta_payload?.address || institution.address_bn || institution.address || 'বাংলাদেশ'}। সে অত্র {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.class_name || 'প্রযোজ্য শ্রেণি'}</strong> এর একজন নিয়মিত শিক্ষার্থী।
                তাহার রোল নম্বর <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.roll_no || '—'}</strong> ও আইডি নং <strong>{data.recipient_id || data.student_id || `${institution.code || 'INST'}-STD-${institution.current_session || new Date().getFullYear()}-001`}</strong>।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} রেকর্ড অনুযায়ী সে নিয়মিত ক্লাসে উপস্থিত থাকে এবং তাহার আচরণ সন্তোষজনক।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                আমি তাহার ভবিষ্যৎ জীবনের সর্বাঙ্গীন উন্নতি ও মঙ্গল কামনা করি।
              </p>
            </>
          ) : documentType === 'Promotion Certificate' ? (
            <>
              <p className="text-justify indent-12 text-lg">
                এই মর্মে আনন্দ ও গর্বের সাথে প্রত্যয়ন করা যাচ্ছে যে, <strong className="text-emerald-950 text-xl font-bold border-b border-emerald-800 border-dashed pb-0.5 px-2">{data.recipient_name || data.name_bn || 'শিক্ষার্থী'}</strong>,
                পিতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.father_name || data.meta_payload?.father_name || data.meta_payload?.father || 'তথ্য নেই'}</strong>,
                মাতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.mother_name || data.meta_payload?.mother_name || 'তথ্য নেই'}</strong>,
                আইডি নম্বর: <strong>{data.recipient_id || data.student_id || `${institution.code || 'INST'}-STD-${institution.current_session || new Date().getFullYear()}-001`}</strong>।
                সে অত্র প্রতিষ্ঠানের <strong>{data.meta_payload?.previous_class || data.class_name || 'পূর্ববর্তী শ্রেণি'}</strong> থেকে {data.meta_payload?.session || institution.current_session || String(new Date().getFullYear())} শিক্ষাবর্ষে অনুষ্ঠিত বার্ষিক মূল্যায়নে মেধা স্থান <strong className="text-emerald-800 font-bold px-1">{data.meta_payload?.merit_position ? (String(data.meta_payload.merit_position).endsWith('ম') || String(data.meta_payload.merit_position).endsWith('য়') || String(data.meta_payload.merit_position).endsWith('র্থ') || String(data.meta_payload.merit_position).endsWith('ষ্ঠ') ? data.meta_payload.merit_position : `${data.meta_payload.merit_position}ম`) : (data.position && data.position !== '-' ? data.position : 'উত্তীর্ণ')}</strong> ও জিপিএ <strong className="text-emerald-800 font-bold px-1">{data.meta_payload?.gpa || (data.final_gpa && data.final_gpa !== 'অপ্রকাশিত' ? data.final_gpa : '-')}</strong> অর্জন করে কৃতিত্বের সহিত পরবর্তী <strong className="text-emerald-900 font-bold underline px-1">{data.meta_payload?.promoted_class || 'পরবর্তী শ্রেণি'}</strong>-তে উত্তীর্ণ (প্রমোশন) লাভ করিয়াছে।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                মূল্যায়ন পদ্ধতি: <span className="font-semibold text-emerald-800">{data.meta_payload?.basis || 'বার্ষিক মূল্যায়ন'}</span>। পরবর্তী শিক্ষাবর্ষে তাহার নতুন নির্ধারিত শ্রেণি রোল নম্বর: <strong className="text-2xl text-emerald-900 font-bold border-2 border-emerald-800 px-3 py-0.5 rounded-lg bg-emerald-50 ml-2">{data.meta_payload?.new_roll || data.roll_no || '০১'}</strong>।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                তাহার অধ্যবসায়, চারিত্রিক মাধুর্য ও মেধা অত্যন্ত প্রশংসনীয়। আমি তাহার জীবনের সর্বাঙ্গীন সাফল্য ও জ্ঞানের বৃদ্ধি কামনা করি।
              </p>
            </>
          ) : (
            <>
              <p className="text-justify indent-12 text-lg">
                এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, <strong className="text-emerald-950 text-xl font-bold border-b border-emerald-800 border-dashed pb-0.5 px-2">{data.recipient_name || data.name_bn || 'শিক্ষার্থী'}</strong>,
                পিতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.father_name || data.meta_payload?.father_name || data.meta_payload?.father || 'তথ্য নেই'}</strong>,
                মাতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.mother_name || data.meta_payload?.mother_name || 'তথ্য নেই'}</strong>,
                ঠিকানা: {data.present_address || data.address || data.meta_payload?.present_address || data.meta_payload?.address || institution.address_bn || institution.address || 'বাংলাদেশ'}। সে অত্র {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.class_name || 'প্রযোজ্য শ্রেণি'}</strong> এর নিয়মিত শিক্ষার্থী ছিল।
                তাহার রোল নম্বর <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.roll_no || '—'}</strong> ও আইডি নং <strong>{data.recipient_id || data.student_id || `${institution.code || 'INST'}-STD-${institution.current_session || new Date().getFullYear()}-001`}</strong>।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                অত্র প্রতিষ্ঠানে অধ্যয়নকালে তাহার নৈতিক চরিত্র, শৃঙ্খলা ও লেখাপড়ার মান অত্যন্ত <strong>{data.conduct_character || data.meta_payload?.conduct_character || 'উত্তম ও প্রশংসনীয়'}</strong> ছিল। {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} নিয়মভঙ্গের কোনো অভিযোগ তাহার বিরুদ্ধে নেই এবং অত্র প্রতিষ্ঠানের যাবতীয় পাওনাদি পরিশোধিত রহিয়াছে।
              </p>
              <p className="text-justify text-lg mt-4 indent-12">
                আমি তাহার উজ্জ্বল ভবিষ্যৎ কামনা করি।
              </p>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="pt-16 pb-4 flex items-end justify-between relative z-10">
          <div className="text-center">
            <div className="w-40 h-10 border-b-2 border-slate-400 border-dashed flex items-end justify-center pb-1">
              {safeControllerSig && (
                <img src={safeControllerSig} className="h-8 object-contain" alt="controller sig" />
              )}
            </div>
            <p className="mt-2 font-bold text-sm text-slate-800">প্রস্তুতকারীর স্বাক্ষর</p>
          </div>

          <div className="flex flex-col items-center">
            {safeSealUrl ? (
              <div className="w-20 h-20 flex items-center justify-center">
                <img src={safeSealUrl} alt="Official Seal" className="w-full h-full object-contain opacity-90" />
              </div>
            ) : (
              <div className="w-20 h-20 rounded-full border-4 border-emerald-100 flex items-center justify-center opacity-70">
                <div className="w-16 h-16 rounded-full border-2 border-emerald-800 flex items-center justify-center text-emerald-800 rotate-[-15deg]">
                  <span className="text-[10px] font-bold text-center leading-tight">Official<br />Seal</span>
                </div>
              </div>
            )}
          </div>

          <div className="text-center">
            <div className="w-48 h-10 border-b-2 border-emerald-800 flex items-end justify-center pb-1">
              {safePrincipalSig ? (
                <img src={safePrincipalSig} className="h-8 object-contain" alt="sig" />
              ) : (
                <span className="font-serif italic text-emerald-950 font-bold text-sm">{isMadrasa ? 'Al-Muhtamim' : 'Principal'}</span>
              )}
            </div>
            <p className="mt-2 font-bold text-base text-emerald-950">{institution.principal_name}</p>
            <p className="text-sm text-emerald-800 font-semibold">{isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}</p>
          </div>
        </div>
      </div>
    </div>
  );
};
