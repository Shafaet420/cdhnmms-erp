import React from 'react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { toBengaliDigits } from '../../../services/documentEngine';
import { DocumentTemplateSharedProps } from './documentRendererHelpers';

interface UniversalDynamicTemplateProps extends DocumentTemplateSharedProps {
  template?: any;
  customBody?: string;
  watermark?: string;
  borderStyle?: string;
}

export const UniversalDynamicTemplate: React.FC<UniversalDynamicTemplateProps> = ({
  documentType,
  data,
  institution,
  isMadrasa,
  qrDataUrl,
  resolvedControllerSig,
  template,
  customBody,
  watermark,
  borderStyle,
}) => {
  const currentYearBn = toBengaliDigits(new Date().getFullYear());
  const safeLogoUrl = institution.logo_url && isSafeClientUrl(institution.logo_url, true) ? institution.logo_url : '';
  const safeSealUrl = institution.seal_url && isSafeClientUrl(institution.seal_url, true) ? institution.seal_url : '';
  const safeControllerSig = resolvedControllerSig && isSafeClientUrl(resolvedControllerSig, true) ? resolvedControllerSig : '';
  const rawPrincipalSig = data.user_signature || institution.signature_url || '';
  const safePrincipalSig = rawPrincipalSig && isSafeClientUrl(rawPrincipalSig, true) ? rawPrincipalSig : '';

  return (
  <div
    className="erp-a4-single-page w-[760px] min-w-[760px] min-h-[960px] p-8 bg-white relative flex flex-col justify-between overflow-hidden shadow-2xl print:border-[4px] print:shadow-none mx-auto border-[6px]"
    style={{
      borderColor: borderStyle === 'royal_gold' ? '#b45309' : borderStyle === 'double_line' ? '#0f766e' : '#064e3b',
      borderStyle: borderStyle === 'double_line' ? 'double' : 'solid',
    }}
  >
    {/* Watermark */}
    <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-0 opacity-[0.04] rotate-[-35deg]">
      <span className="text-6xl sm:text-7xl font-black text-slate-900 tracking-widest text-center uppercase">
        {watermark || template?.watermark_text || institution.name_en || 'OFFICIAL DOCUMENT'}
      </span>
    </div>

    {/* Inner Decorative Corner Frame */}
    <div className="absolute inset-3 border border-emerald-800/30 pointer-events-none z-0">
      <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-amber-600"></div>
      <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-amber-600"></div>
      <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-amber-600"></div>
      <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-amber-600"></div>
    </div>

    {/* Header */}
    <div className="relative z-10 text-center pb-4 border-b-2 border-emerald-800/40">
      <div className="text-emerald-900 font-serif text-lg tracking-widest mb-2 select-none">
        {isMadrasa ? 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ' : (institution.motto_bn || 'জ্ঞানই শক্তি • শিক্ষা ও শৃঙ্খলা')}
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="w-24 shrink-0 flex flex-col items-start">
          {qrDataUrl && (
            <div className="inline-flex flex-col items-center p-1 bg-white border border-emerald-700 shadow-sm rounded">
              <img src={qrDataUrl} alt="QR" className="w-14 h-14 object-contain" />
              <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-800 mt-0.5 leading-none">
                SCAN FOR VERIFY
              </span>
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col items-center">
          {safeLogoUrl && (
            <img
              src={safeLogoUrl}
              alt="Logo"
              className="w-16 h-16 object-contain mb-1 drop-shadow-md"
              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
            />
          )}
          <h1 className="text-2xl sm:text-3xl font-bold text-emerald-950 leading-tight">{institution.name_bn}</h1>
          <p className="text-xs font-semibold text-slate-700 tracking-wide mt-0.5">{institution.name_en}</p>
          <p className="text-[11px] text-slate-500 mt-1 flex items-center justify-center gap-2 flex-wrap">
            <span>{institution.address_bn || institution.address}</span>
            <span>•</span>
            <span>ফোন: {institution.phone}</span>
            {institution.email && (
              <>
                <span>•</span>
                <span>{institution.email}</span>
              </>
            )}
          </p>
        </div>

        <div className="w-24 text-right flex flex-col items-end gap-1">
          <span className="text-[10px] font-bold text-emerald-900 bg-emerald-50 border border-emerald-700 px-2 py-0.5 rounded shadow-xs">
            EIIN: {institution.eiin || institution.eiin_or_reg_no || institution.code || 'N/A'}
          </span>
          <span className="text-[9px] text-slate-500 font-mono">সেশন: {institution.current_session || currentYearBn}</span>
        </div>
      </div>

      <div className="mt-5 inline-block">
        <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-emerald-900 text-amber-300 px-8 py-2 rounded-full border-2 border-amber-400 shadow-md">
          <h2 className="text-lg sm:text-xl font-bold tracking-wide">{template?.name_bn || documentType}</h2>
        </div>
        {template?.name_en && (
          <p className="text-[10px] font-semibold text-emerald-800 tracking-wider uppercase mt-1">{template.name_en}</p>
        )}
      </div>
    </div>

    {/* Serial & Date Bar */}
    <div className="relative z-10 flex justify-between items-center py-3 text-xs font-mono text-slate-700 border-b border-dashed border-slate-300 my-2">
      <div className="flex items-center gap-2">
        <span className="font-bold text-emerald-900">স্মারক / সনদ নং:</span>
        <span className="bg-slate-100 px-2 py-0.5 rounded border border-slate-300 font-bold">
          {data.serial_no || data.certificate_number || `DOC-${new Date().getFullYear()}-0088`}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="font-bold text-emerald-900">ইস্যুর তারিখ:</span>
        <span>{data.issue_date || data.current_date || getLocalIsoDate()}</span>
      </div>
    </div>

    {/* Body Content */}
    <div className="relative z-10 py-4 flex-1 text-slate-800 leading-[2.2] text-justify text-base">
      {customBody ? (
        <div className="whitespace-pre-line font-medium text-slate-800">{customBody}</div>
      ) : data.body_content ? (
        <div className="whitespace-pre-line font-medium text-slate-800">{data.body_content}</div>
      ) : (
        <div className="space-y-4">
          <p className="indent-10 text-lg">
            এই মর্মে প্রত্যয়ন ও সনদ প্রদান করা যাইতেছে যে, <strong className="text-emerald-950 font-bold text-xl border-b border-emerald-800 border-dashed pb-0.5 px-2">{data.recipient_name || data.student_name_bn || data.name_bn || 'শিক্ষার্থী'}</strong>,
            {data.father_name && <> পিতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.father_name}</strong>,</>}
            {data.mother_name && <> মাতা: <strong className="border-b border-slate-400 border-dashed pb-0.5 px-2">{data.mother_name}</strong>,</>}
            {data.class_name && <> শ্রেণি: <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.class_name}</strong>,</>}
            {data.roll_no && <> রোল: <strong className="border-b border-emerald-600 border-dashed pb-0.5 px-2">{data.roll_no}</strong>,</>}
            আইডি নম্বর: <strong className="text-emerald-900">{data.recipient_id || data.student_id || data.teacher_id || `${institution.code || 'INST'}-${institution.current_session || new Date().getFullYear()}-001`}</strong>।
          </p>
          <p className="indent-10 text-lg">
            অত্র প্রতিষ্ঠানের নথি ও তথ্য অনুযায়ী তাহার যাবতীয় কার্যক্রম ও চরিত্র সন্তোষজনক এবং প্রতিষ্ঠানের নিয়মশৃঙ্খলা পরিপন্থী কোনো অভিযোগ নাই।
          </p>
          <p className="indent-10 text-lg">আমি তাহার সার্বিক কল্যাণ, সাফল্য এবং উজ্জ্বল ভবিষ্যৎ কামনা করি।</p>
        </div>
      )}
    </div>

    {/* Bottom Section: Official Seal & Signatures */}
    <div className="relative z-10 pt-6 mt-6 border-t-2 border-emerald-800/40 flex items-end justify-between">
      <div className="flex flex-col items-center">
        {safeSealUrl ? (
          <div className="w-24 h-24 rounded-full p-1 flex items-center justify-center relative">
            <img src={safeSealUrl} alt="Official Seal" className="w-full h-full object-contain" />
          </div>
        ) : (
          <div className="w-24 h-24 rounded-full border-[3px] border-amber-600 bg-gradient-to-br from-amber-50 to-emerald-50 p-1 flex flex-col items-center justify-center text-center shadow-md relative">
            <div className="w-full h-full rounded-full border border-dashed border-amber-700/60 flex flex-col items-center justify-center p-1">
              <span className="text-[7px] font-bold text-amber-900 leading-tight uppercase line-clamp-1">{institution.name_bn}</span>
              <div className="text-amber-700 my-0.5 text-xs">{isMadrasa ? '★ ☪ ★' : '★ ★ ★'}</div>
              <span className="text-[6px] font-extrabold text-emerald-800 tracking-wider">OFFICIAL SEAL</span>
              <span className="text-[5px] text-amber-800">{institution.code || 'ERP'} VERIFIED</span>
            </div>
          </div>
        )}
        <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase tracking-wider">প্রাতিষ্ঠানিক সিলমোহর</span>
      </div>

      <div className="text-center">
        <div className="h-12 flex items-center justify-center">
          {safeControllerSig ? (
            <img src={safeControllerSig} alt="Controller Sig" className="h-10 w-auto object-contain mix-blend-multiply" />
          ) : (
            <span className="font-serif italic text-emerald-800 text-sm">Signed Digitally</span>
          )}
        </div>
        <div className="w-36 border-b-2 border-slate-700 mb-1"></div>
        <p className="font-bold text-xs text-slate-900">অফিস ইনচার্জ / পরীক্ষা নিয়ন্ত্রক</p>
        <p className="text-[10px] text-slate-500">{institution.name_bn}</p>
      </div>

      <div className="text-center">
        <div className="h-12 flex items-center justify-center">
          {safePrincipalSig ? (
            <img src={safePrincipalSig} alt="Signature" className="h-12 w-auto object-contain mix-blend-multiply" />
          ) : (
            <span className="font-serif italic text-emerald-950 font-bold text-base">{isMadrasa ? 'Al-Muhtamim' : 'Principal'}</span>
          )}
        </div>
        <div className="w-40 border-b-2 border-emerald-950 mb-1"></div>
        <p className="font-bold text-sm text-emerald-950">{isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}</p>
        <p className="text-[10px] text-slate-600 font-medium">প্রধান প্রশাসনিক কর্মকর্তা</p>
      </div>
    </div>

    {/* Security Footer Notice */}
    <div className="relative z-10 mt-4 pt-2 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-500 font-mono">
      <span>
        SECURITY DOCUMENT • VERIFY ONLINE AT{' '}
        {((institution as any).website || (institution as any).website_url || `${(institution.code || 'madrasa').toLowerCase()}.edu.bd`).toUpperCase()}
      </span>
      <span className="font-bold text-emerald-800">SCAN FOR VERIFY</span>
    </div>
  </div>
  );
};
