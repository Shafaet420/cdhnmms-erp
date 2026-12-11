import React from 'react';
import { User } from 'lucide-react';
import { DocumentTemplateSharedProps, ISLAMIC_PATTERN_BG } from './documentRendererHelpers';

export const IdCardTemplates: React.FC<DocumentTemplateSharedProps> = ({
  documentType,
  data,
  institution,
  isMadrasa,
  qrDataUrl,
  validPhotoUrl,
  onPhotoError,
}) => {
  if (documentType === 'Student ID Card') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto">
        {/* Front Side */}
        <div
          className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-300 bg-gradient-to-br from-emerald-700 to-teal-900 text-white print:shadow-none mx-auto"
          style={{ backgroundImage: ISLAMIC_PATTERN_BG }}
        >
          {/* Arch Top Overlay */}
          <div className="absolute top-0 inset-x-0 h-[140px] bg-white rounded-b-[50%] shadow-sm flex flex-col items-center pt-3 z-0">
            {institution.logo_url && (
              <img
                src={institution.logo_url}
                alt="Logo"
                className="w-10 h-10 object-contain drop-shadow-sm mb-1"
                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
              />
            )}
            <h3 className="text-emerald-900 font-bold text-[12px] leading-tight text-center px-4">
              {institution.name_bn}
            </h3>
          </div>

          <div className="relative z-10 pt-[115px] flex flex-col items-center">
            {/* Photo in Arch */}
            <div className="w-24 h-28 bg-white p-1 rounded-t-[40px] rounded-b-xl shadow-md border border-emerald-200 relative">
              {validPhotoUrl ? (
                <img
                  src={validPhotoUrl}
                  alt={data.name_bn || data.student_name || 'Student'}
                  className="w-full h-full object-cover rounded-t-[36px] rounded-b-lg"
                  onError={onPhotoError}
                />
              ) : (
                <div className="w-full h-full rounded-t-[36px] rounded-b-lg bg-emerald-50 flex flex-col items-center justify-center text-emerald-700/70">
                  <User className="w-10 h-10" />
                  <span className="text-[8px] font-bold mt-1">ছবি নেই</span>
                </div>
              )}
              <div className="absolute -bottom-3 inset-x-0 flex justify-center">
                <span className="bg-amber-500 text-amber-950 text-[9px] font-bold px-3 py-0.5 rounded-full border border-white shadow-sm uppercase">
                  Student
                </span>
              </div>
            </div>

            {/* Details */}
            <div className="mt-5 text-center px-4 w-full">
              <h2 className="text-[17px] font-bold text-white mb-0.5 leading-tight">
                {data.name_bn || data.student_name || data.recipient_name || 'শিক্ষার্থী'}
              </h2>
              <p className="text-[10px] text-emerald-100 font-medium mb-3 uppercase tracking-wider">
                {data.name_en || 'Student'}
              </p>

              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-2.5 border border-white/20 text-left grid grid-cols-2 gap-y-1.5 gap-x-1 text-[10px]">
                <div className="col-span-2 flex border-b border-white/10 pb-1">
                  <span className="text-emerald-200 w-12">আইডি:</span>
                  <span className="font-bold text-amber-300">{data.student_id || data.recipient_id || 'CDH-STD-001'}</span>
                </div>
                <div className="flex">
                  <span className="text-emerald-200 w-12">শ্রেণি:</span>
                  <span className="font-bold">{data.class_name || data.class_id || 'নূরানী ১ম শ্রেণি'}</span>
                </div>
                <div className="flex">
                  <span className="text-emerald-200 w-10">রোল:</span>
                  <span className="font-bold">{data.roll_no || '০১'}</span>
                </div>
                <div className="flex">
                  <span className="text-emerald-200 w-12">সেশন:</span>
                  <span className="font-bold">{institution.current_session || '২০২৬'}</span>
                </div>
                <div className="flex">
                  <span className="text-emerald-200 w-10">রক্ত:</span>
                  <span className="font-bold text-rose-300">{data.blood_group || '-'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Back Side */}
        <div className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-300 bg-white print:shadow-none mx-auto flex flex-col justify-between">
          <div className="bg-emerald-800 text-white text-center py-2 relative" style={{ backgroundImage: ISLAMIC_PATTERN_BG }}>
            <h4 className="text-[11px] font-bold tracking-widest uppercase">জরুরি নির্দেশনাবলী</h4>
          </div>

          <div className="p-4 flex-1 flex flex-col">
            <ul className="text-[9.5px] text-slate-700 space-y-1.5 list-none">
              <li className="flex gap-1.5"><span className="text-emerald-600 font-bold">১.</span> পরিচয়পত্র সর্বদা সাথে রাখা ও প্রদর্শন করা বাধ্যতামূলক।</li>
              <li className="flex gap-1.5"><span className="text-emerald-600 font-bold">২.</span> কার্ডটি হারিয়ে গেলে তাৎক্ষণিক {isMadrasa ? 'মাদ্রাসা অফিসে' : 'প্রতিষ্ঠান দপ্তরে'} জানাতে হবে।</li>
              <li className="flex gap-1.5"><span className="text-emerald-600 font-bold">৩.</span> এটি হস্তান্তরযোগ্য নয় এবং মেয়াদ শেষে অফিসে জমা দিতে হবে।</li>
              <li className="flex gap-1.5"><span className="text-emerald-600 font-bold">৪.</span> জরুরি প্রয়োজনে যোগাযোগ: <strong>{institution.phone}</strong></li>
            </ul>

            <div className="mt-auto pt-3 flex flex-col items-center shrink-0">
              {qrDataUrl && (
                <div className="inline-flex flex-col items-center border border-emerald-100 rounded-lg p-1 bg-white">
                  <img src={qrDataUrl} alt="QR" className="w-14 h-14 object-contain" />
                  <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-800 mt-0.5 leading-none">
                    SCAN FOR VERIFY
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="bg-emerald-50 p-3 pt-4 border-t border-emerald-100 flex justify-between items-end">
            <div className="text-left">
              <div className="w-16 border-b border-emerald-800 mb-1 h-3 flex items-end justify-center">
                {(data.user_signature || institution.signature_url) && (
                  <img src={data.user_signature || institution.signature_url} className="h-full object-contain" alt="sig" />
                )}
              </div>
              <p className="text-[8px] font-bold text-emerald-900">{isMadrasa ? 'অধ্যক্ষ / মুহতামিম' : 'অধ্যক্ষ / প্রধান শিক্ষক'}</p>
            </div>
            <div className="text-right">
              <p className="text-[8px] font-bold text-emerald-900">{institution.name_en}</p>
              <p className="text-[7px] text-slate-500">{institution.website}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (documentType === 'Teacher ID Card') {
    return (
      <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto">
        {/* Front Side */}
        <div
          className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-300 bg-gradient-to-br from-indigo-900 to-slate-900 text-white print:shadow-none mx-auto"
          style={{ backgroundImage: ISLAMIC_PATTERN_BG }}
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/20 rounded-bl-full z-0"></div>

          <div className="relative z-10 flex flex-col h-full">
            <div className="flex items-center gap-2 p-4 pb-2 border-b border-white/20 bg-black/20">
              {institution.logo_url && (
                <img
                  src={institution.logo_url}
                  alt="Logo"
                  className="w-8 h-8 object-contain"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}
              <h3 className="text-[10px] font-bold leading-tight flex-1">{institution.name_bn}</h3>
            </div>

            <div className="flex-1 flex flex-col items-center pt-6 px-4">
              <div className="w-24 h-24 bg-white p-1 rounded-full shadow-lg border-2 border-amber-400 relative">
                {validPhotoUrl ? (
                  <img src={validPhotoUrl} alt="Teacher" className="w-full h-full object-cover rounded-full" onError={onPhotoError} />
                ) : (
                  <div className="w-full h-full rounded-full bg-indigo-50 flex items-center justify-center text-indigo-700/70">
                    <User className="w-10 h-10" />
                  </div>
                )}
                <div className="absolute -bottom-2 inset-x-0 flex justify-center">
                  <span className="bg-amber-500 text-amber-950 text-[9px] font-bold px-3 py-0.5 rounded-full border border-white shadow-sm uppercase">
                    Teacher
                  </span>
                </div>
              </div>

              <h2 className="text-[18px] font-bold text-white mt-5 mb-0.5 leading-tight text-center">{data.name_bn}</h2>
              <p className="text-[11px] text-indigo-200 font-medium mb-1 text-center">{data.designation || 'সিনিয়র শিক্ষক'}</p>

              <div className="w-8 h-0.5 bg-amber-400 my-2"></div>

              <div className="w-full mt-2 grid grid-cols-1 gap-1.5 text-[10px]">
                <div className="flex justify-between bg-white/10 px-2 py-1 rounded">
                  <span className="text-indigo-200">শিক্ষক আইডি:</span>
                  <span className="font-bold text-amber-300">{data.teacher_id || 'TCH-001'}</span>
                </div>
                <div className="flex justify-between bg-white/10 px-2 py-1 rounded">
                  <span className="text-indigo-200">বিভাগ:</span>
                  <span className="font-bold">{data.department || 'সাধারণ'}</span>
                </div>
                <div className="flex justify-between bg-white/10 px-2 py-1 rounded">
                  <span className="text-indigo-200">রক্তের গ্রুপ:</span>
                  <span className="font-bold text-rose-400">{data.blood_group || '-'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Back Side */}
        <div className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-300 bg-white print:shadow-none mx-auto flex flex-col justify-between">
          <div className="bg-indigo-950 text-white text-center py-2 relative" style={{ backgroundImage: ISLAMIC_PATTERN_BG }}>
            <h4 className="text-[11px] font-bold tracking-widest uppercase text-amber-400">জরুরি নির্দেশনাবলী</h4>
          </div>

          <div className="p-4 flex-1 flex flex-col">
            <ul className="text-[9.5px] text-slate-700 space-y-2 list-none">
              <li className="flex gap-1.5"><span className="text-indigo-700 font-bold">•</span> এই পরিচয়পত্রটি অত্র প্রতিষ্ঠানের সম্মানিত শিক্ষকের প্রমাণপত্র।</li>
              <li className="flex gap-1.5"><span className="text-indigo-700 font-bold">•</span> কর্মস্থলে থাকাকালীন এটি সাথে রাখা আবশ্যক।</li>
              <li className="flex gap-1.5"><span className="text-indigo-700 font-bold">•</span> কার্ডটি হারিয়ে গেলে তাৎক্ষণিক প্রশাসনকে অবহিত করুন।</li>
              <li className="flex gap-1.5"><span className="text-indigo-700 font-bold">•</span> জরুরি প্রয়োজনে যোগাযোগ: <strong>{institution.phone}</strong></li>
            </ul>

            <div className="mt-auto pt-3 flex flex-col items-center shrink-0">
              {qrDataUrl && (
                <div className="inline-flex flex-col items-center border border-indigo-100 rounded-lg p-1 bg-white">
                  <img src={qrDataUrl} alt="QR" className="w-14 h-14 object-contain" />
                  <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-indigo-900 mt-0.5 leading-none">
                    SCAN FOR VERIFY
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="bg-slate-50 p-3 pt-4 border-t border-slate-200 flex justify-between items-end">
            <div className="text-left">
              <div className="w-16 border-b border-indigo-900 mb-1 h-3 flex items-end justify-center">
                {(data.user_signature || institution.signature_url) && (
                  <img src={data.user_signature || institution.signature_url} className="h-full object-contain" alt="sig" />
                )}
              </div>
              <p className="text-[8px] font-bold text-indigo-950">কর্তৃপক্ষের স্বাক্ষর</p>
            </div>
            <div className="text-right">
              <p className="text-[8px] font-bold text-indigo-950">{institution.name_en}</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="erp-a4-single-page grid grid-cols-2 gap-4 w-[540px] min-w-[540px] mx-auto">
      {/* Front Side */}
      <div
        className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-300 bg-gradient-to-br from-rose-800 to-rose-950 text-white print:shadow-none mx-auto"
        style={{ backgroundImage: ISLAMIC_PATTERN_BG }}
      >
        <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-bl-full z-0"></div>

        <div className="relative z-10 flex flex-col h-full">
          <div className="flex items-center gap-2 p-4 pb-2 border-b border-white/20 bg-black/10">
            {institution.logo_url && (
              <img
                src={institution.logo_url}
                alt="Logo"
                className="w-8 h-8 object-contain"
                onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
              />
            )}
            <h3 className="text-[10px] font-bold leading-tight flex-1">{institution.name_bn}</h3>
          </div>

          <div className="flex-1 flex flex-col items-center pt-6 px-4">
            <div className="w-24 h-24 bg-white p-1 rounded-full shadow-lg border-2 border-rose-200 relative">
              {validPhotoUrl ? (
                <img src={validPhotoUrl} alt="Staff" className="w-full h-full object-cover rounded-full" onError={onPhotoError} />
              ) : (
                <div className="w-full h-full rounded-full bg-rose-50 flex items-center justify-center text-rose-700/70">
                  <User className="w-10 h-10" />
                </div>
              )}
              <div className="absolute -bottom-2 inset-x-0 flex justify-center">
                <span className="bg-white text-rose-900 text-[9px] font-bold px-3 py-0.5 rounded-full border border-rose-200 shadow-sm uppercase">
                  Staff
                </span>
              </div>
            </div>

            <h2 className="text-[18px] font-bold text-white mt-5 mb-0.5 leading-tight text-center">{data.name_bn}</h2>
            <p className="text-[11px] text-rose-200 font-medium mb-1 text-center">{data.designation || 'কর্মকর্তা'}</p>

            <div className="w-8 h-0.5 bg-rose-300 my-2"></div>

            <div className="w-full mt-2 grid grid-cols-1 gap-1.5 text-[10px]">
              <div className="flex justify-between bg-white/10 px-2 py-1 rounded">
                <span className="text-rose-200">স্টাফ আইডি:</span>
                <span className="font-bold text-white">{data.employee_id || data.staff_id || data.recipient_id || 'STF-001'}</span>
              </div>
              <div className="flex justify-between bg-white/10 px-2 py-1 rounded">
                <span className="text-rose-200">রক্তের গ্রুপ:</span>
                <span className="font-bold text-rose-300">{data.blood_group || '-'}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Back Side */}
      <div className="w-[260px] h-[400px] rounded-2xl relative overflow-hidden shadow-lg border border-slate-300 bg-white print:shadow-none mx-auto flex flex-col justify-between">
        <div className="bg-rose-950 text-white text-center py-2 relative" style={{ backgroundImage: ISLAMIC_PATTERN_BG }}>
          <h4 className="text-[11px] font-bold tracking-widest uppercase text-rose-100">জরুরি নির্দেশনাবলী</h4>
        </div>

        <div className="p-4 flex-1 flex flex-col">
          <ul className="text-[9.5px] text-slate-700 space-y-2 list-none">
            <li className="flex gap-1.5"><span className="text-rose-700 font-bold">•</span> এই পরিচয়পত্রটি অত্র প্রতিষ্ঠানের সম্মানিত স্টাফের প্রমাণপত্র।</li>
            <li className="flex gap-1.5"><span className="text-rose-700 font-bold">•</span> কর্মস্থলে থাকাকালীন এটি সাথে রাখা আবশ্যক।</li>
            <li className="flex gap-1.5"><span className="text-rose-700 font-bold">•</span> কার্ডটি হারিয়ে গেলে তাৎক্ষণিক প্রশাসনকে অবহিত করুন।</li>
          </ul>

          <div className="mt-auto pt-3 flex flex-col items-center shrink-0">
            {qrDataUrl && (
              <div className="inline-flex flex-col items-center border border-rose-100 rounded-lg p-1 bg-white">
                <img src={qrDataUrl} alt="QR" className="w-14 h-14 object-contain" />
                <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-rose-900 mt-0.5 leading-none">
                  SCAN FOR VERIFY
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="bg-slate-50 p-3 pt-4 border-t border-slate-200 flex justify-between items-end">
          <div className="text-left">
            <div className="w-16 border-b border-rose-900 mb-1 h-3 flex items-end justify-center">
              {(data.user_signature || institution.signature_url) && (
                <img src={data.user_signature || institution.signature_url} className="h-full object-contain" alt="sig" />
              )}
            </div>
            <p className="text-[8px] font-bold text-rose-950">কর্তৃপক্ষের স্বাক্ষর</p>
          </div>
        </div>
      </div>
    </div>
  );
};
