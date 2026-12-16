import React from 'react';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { toBengaliDigits } from '../../../services/documentEngine';
import { DocumentTemplateSharedProps } from './documentRendererHelpers';

export const AdmissionFormTemplate: React.FC<DocumentTemplateSharedProps> = ({
  data,
  institution,
  isMadrasa,
  qrDataUrl,
}) => {
  const currentYearBn = toBengaliDigits(new Date().getFullYear());
  const safeLogoUrl = institution.logo_url && isSafeClientUrl(institution.logo_url, true) ? institution.logo_url : '';
  const safeApplicantPhoto = data.photo_url && isSafeClientUrl(data.photo_url, true) ? data.photo_url : '';

  return (
  <div className="erp-a4-single-page w-[760px] min-w-[760px] min-h-[960px] p-7 bg-white relative flex flex-col justify-between overflow-hidden shadow-xl border-2 border-emerald-900 mx-auto print:shadow-none">
    <div>
      <div className="flex items-start justify-between border-b-2 border-emerald-800 pb-4 mb-4 gap-4">
        <div className="flex items-center gap-3">
          {safeLogoUrl && (
            <img
              src={safeLogoUrl}
              alt="Logo"
              className="w-16 h-16 object-contain"
              onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
            />
          )}
          <div>
            <h2 className="text-2xl font-black text-emerald-950 leading-tight">{institution.name_bn}</h2>
            <h3 className="text-sm font-bold text-slate-700 font-sans tracking-wide">{institution.name_en}</h3>
            <p className="text-[11px] text-slate-600 mt-0.5">
              {institution.address_bn || institution.address} • EIIN: {institution.eiin_or_reg_no || (institution as any).eiin || institution.code || 'N/A'}
            </p>
            <p className="text-[10px] text-slate-500 font-mono">
              ফোন: {institution.phone} | ইমেইল: {institution.email}
            </p>
          </div>
        </div>

        {/* Photo box */}
        <div className="w-28 h-32 border-2 border-dashed border-emerald-800/80 rounded bg-slate-50 flex flex-col items-center justify-center p-1 shrink-0 text-center overflow-hidden relative">
          {safeApplicantPhoto ? (
            <img src={safeApplicantPhoto} alt="Applicant" className="w-full h-full object-cover rounded" />
          ) : (
            <div className="text-[10px] text-slate-500 flex flex-col items-center justify-center p-2">
              <span>পাসপোর্ট সাইজ ছবি</span>
              <span className="text-[8px] text-slate-400 mt-1">(Passport Photo)</span>
            </div>
          )}
        </div>
      </div>

      {/* Title & Tracking Bar */}
      <div className="text-center my-3 relative">
        <div className="inline-block px-6 py-1.5 bg-emerald-900 text-white rounded-md text-base font-black tracking-wide shadow-sm">
          ভর্তি আবেদন ফরম (Admission Application Form)
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between text-xs bg-emerald-50/70 p-2.5 rounded border border-emerald-200">
          <span>
            আবেদন ট্র্যাকিং নং:{' '}
            <strong className="font-mono text-emerald-900 text-sm font-extrabold">
              {data.application_no || data.tracking_no || `ADM-${institution.current_session || new Date().getFullYear()}-0001`}
            </strong>
          </span>
          <span>
            শিক্ষাবর্ষ: <strong className="font-bold">{data.session || data.session_id || institution.current_session || currentYearBn}</strong>
          </span>
          <span>
            আবেদনের তারিখ:{' '}
            <strong className="font-mono font-bold">
              {(() => {
                const rawDate = data.submitted_at || data.application_date;
                if (!rawDate) return getLocalIsoDate();
                const d = new Date(rawDate);
                if (Number.isNaN(d.getTime())) return String(rawDate);
                return getLocalIsoDate(d);
              })()}
            </strong>
          </span>
        </div>
      </div>

      {/* Body Form Sections */}
      <div className="space-y-3 text-xs text-slate-800 mt-3">
        <div className="border border-slate-300 rounded overflow-hidden">
          <div className="bg-emerald-800 text-white font-bold px-3 py-1 text-[11px] uppercase tracking-wider flex justify-between">
            <span>১. আবেদনকারী শিক্ষার্থীর তথ্য (Applicant Information)</span>
            <span className="text-emerald-200 text-[10px]">
              ভর্তিচ্ছু শ্রেণি: {data.class_name || 'প্রযোজ্য শ্রেণি'}
              {data.section ? ` (শাখা: ${data.section})` : ''}
              {data.department_name ? ` • ${data.department_name}` : ''}
            </span>
          </div>
          <div className="p-3 grid grid-cols-2 gap-x-6 gap-y-2">
            <div><span className="text-slate-500">নাম (বাংলা):</span> <strong className="font-bold text-slate-900">{data.applicant_name_bn || data.name_bn || data.student_name}</strong></div>
            <div><span className="text-slate-500">Name (English):</span> <strong className="font-bold text-slate-900">{data.applicant_name_en || data.name_en || data.student_name_en || '--'}</strong></div>
            <div><span className="text-slate-500">জন্ম নিবন্ধন নং:</span> <strong className="font-mono font-bold text-slate-900">{data.birth_reg_no || '--'}</strong></div>
            <div><span className="text-slate-500">জন্ম তারিখ:</span> <strong className="font-mono font-bold text-slate-900">{data.dob || '--'}</strong></div>
            <div><span className="text-slate-500">লিঙ্গ:</span> <strong>{data.gender === 'Female' ? 'মহিলা' : 'পুরুষ'}</strong> | ধর্ম: <strong>{data.religion || 'ইসলাম'}</strong></div>
            <div><span className="text-slate-500">রক্তের গ্রুপ:</span> <strong className="text-rose-700 font-bold">{data.blood_group || '-'}</strong></div>
            {(data.department_name || data.section) && (
              <div className="col-span-2">
                <span className="text-slate-500">বিভাগ ও শাখা:</span>{' '}
                <strong>{data.department_name || 'সাধারণ'}</strong>
                {data.section ? <> • শাখা: <strong>{data.section}</strong></> : null}
              </div>
            )}
            <div className="col-span-2"><span className="text-slate-500">পূর্ববর্তী মাদ্রাসা/স্কুলের নাম:</span> <strong>{data.previous_school || 'পূর্বে কোনো প্রতিষ্ঠানে পড়েনি'}</strong></div>
          </div>
        </div>

        <div className="border border-slate-300 rounded overflow-hidden">
          <div className="bg-emerald-800 text-white font-bold px-3 py-1 text-[11px] uppercase tracking-wider">
            ২. পিতামাতা ও অভিভাবকের তথ্য (Parents & Guardian Details)
          </div>
          <div className="p-3 grid grid-cols-2 gap-x-6 gap-y-2">
            <div>
              <span className="text-slate-500">পিতার নাম:</span> <strong className="font-bold text-slate-900">{data.father_name || '--'}</strong>
              {data.father_name_en && <span className="text-slate-500 text-[10px] block font-sans">Father (EN): {data.father_name_en}</span>}
            </div>
            <div><span className="text-slate-500">পিতার পেশা ও এনআইডি:</span> <strong>{data.father_occupation || '-'}</strong> {data.father_nid && <span className="font-mono">({data.father_nid})</span>}</div>
            <div>
              <span className="text-slate-500">মাতার নাম:</span> <strong className="font-bold text-slate-900">{data.mother_name || '--'}</strong>
              {data.mother_name_en && <span className="text-slate-500 text-[10px] block font-sans">Mother (EN): {data.mother_name_en}</span>}
            </div>
            <div><span className="text-slate-500">মাতার পেশা ও এনআইডি:</span> <strong>{data.mother_occupation || '-'}</strong> {data.mother_nid && <span className="font-mono">({data.mother_nid})</span>}</div>
            <div><span className="text-slate-500">অভিভাবকের মোবাইল:</span> <strong className="font-mono font-bold text-emerald-800 text-sm">{data.guardian_mobile || '--'}</strong></div>
            <div><span className="text-slate-500">জরুরি যোগাযোগ:</span> <strong className="font-mono">{data.emergency_contact || data.guardian_mobile || '--'}</strong></div>
            <div className="col-span-2"><span className="text-slate-500">বর্তমান ঠিকানা:</span> <strong>{data.present_address || institution.address_bn || institution.address || 'বাংলাদেশ'}</strong></div>
            <div className="col-span-2"><span className="text-slate-500">স্থায়ী ঠিকানা:</span> <strong>{data.permanent_address || data.present_address || institution.address_bn || institution.address || 'বাংলাদেশ'}</strong></div>
          </div>
        </div>

        <div className="border border-slate-300 rounded overflow-hidden bg-slate-50/50">
          <div className="bg-slate-700 text-white font-bold px-3 py-1 text-[11px] uppercase tracking-wider flex justify-between items-center">
            <span>৩. ফি ও অফিস স্বীকৃতি (Fee & Office Verification)</span>
            <span className="text-emerald-300 font-bold">ফি স্থিতি: {data.payment_status === 'Paid' ? 'পরিশোধিত (Paid)' : 'বকেয়া'}</span>
          </div>
          <div className="p-3 grid grid-cols-4 gap-2 text-center text-xs">
            <div className="bg-white p-2 border rounded">
              <span className="text-[10px] text-slate-500 block">আবেদন ফি</span>
              <strong className="text-emerald-800 font-bold">{data.application_fee ? `৳${data.application_fee}` : '-'}</strong>
            </div>
            <div className="bg-white p-2 border rounded">
              <span className="text-[10px] text-slate-500 block">পরিশোধ মাধ্যম</span>
              <strong className="text-slate-800 font-bold">{data.payment_method || 'bKash/অনলাইন'}</strong>
            </div>
            <div className="bg-white p-2 border rounded">
              <span className="text-[10px] text-slate-500 block">ভর্তি পরীক্ষার রোল</span>
              <strong className="text-indigo-800 font-mono font-bold">{data.exam_roll || data.roll_no || 'বরাদ্দ প্রক্রিয়াধীন'}</strong>
            </div>
            <div className="bg-white p-2 border rounded">
              <span className="text-[10px] text-slate-500 block">ভর্তি পরীক্ষার তারিখ</span>
              <strong className="text-slate-800 font-bold">{data.exam_date || 'বিজ্ঞপ্তির মাধ্যমে জানানো হবে'}</strong>
            </div>
          </div>
        </div>

        <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded text-[11px] text-slate-700 leading-relaxed">
          <strong>অঙ্গীকারনামা:</strong> আমি এই মর্মে নিশ্চয়তা প্রদান করছি যে, ফরমে উল্লেখিত সকল তথ্য সম্পূর্ণ সত্য ও নির্ভুল। ভবিষ্যতে কোনো তথ্য ভুল প্রমাণিত হলে আবেদন বাতিল হতে পারে। আমরা প্রতিষ্ঠানের নিয়ম-শৃঙ্খলা ও {isMadrasa ? 'ধর্মীয় শিষ্টাচার' : 'প্রাতিষ্ঠানিক আচরণবিধি'} মেনে চলতে বাধ্য থাকিব।
        </div>
      </div>
    </div>

    {/* Bottom Signatures & QR */}
    <div className="pt-6 border-t border-slate-300 mt-6">
      <div className="grid grid-cols-3 gap-4 text-center items-end text-xs">
        <div>
          <div className="w-36 mx-auto border-b border-slate-700 mb-1"></div>
          <p className="font-bold text-slate-800">শিক্ষার্থী / অভিভাবকের স্বাক্ষর</p>
          <p className="text-[10px] text-slate-500">তারিখসহ</p>
        </div>
        <div className="flex flex-col items-center shrink-0">
          {qrDataUrl && (
            <div className="inline-flex flex-col items-center border border-emerald-800 p-1 bg-white shadow-xs rounded">
              <img src={qrDataUrl} alt="QR" className="w-16 h-16 object-contain" />
              <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-900 mt-0.5 leading-none">
                SCAN FOR VERIFY
              </span>
            </div>
          )}
        </div>
        <div>
          <div className="w-36 mx-auto border-b border-slate-700 mb-1"></div>
          <p className="font-bold text-slate-800">ভর্তি কমিটির আহ্বায়ক / অধ্যক্ষ</p>
          <p className="text-[10px] text-slate-500">সিলমোহর ও স্বাক্ষর</p>
        </div>
      </div>
    </div>
  </div>
  );
};
