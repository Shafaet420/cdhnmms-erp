import React from 'react';
import { CheckCircle2, User } from 'lucide-react';
import { AdmissionApplication, AcademicClass, Institution } from '../../../types';
import { PrintPreviewModal } from '../PrintPreviewModal';

interface AdmissionTrackingSlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeApplication: AdmissionApplication;
  appliedClass?: AcademicClass | null;
  institution: Institution;
  isMadrasa: boolean;
  qrCodeUrl: string;
  isMaskedPublic?: boolean;
  printableSlipRef: React.RefObject<HTMLDivElement | null>;
}

export const AdmissionTrackingSlipModal: React.FC<AdmissionTrackingSlipModalProps> = ({
  isOpen,
  onClose,
  activeApplication,
  appliedClass,
  institution,
  isMadrasa,
  qrCodeUrl,
  isMaskedPublic = false,
  printableSlipRef,
}) => {
  return (
    <PrintPreviewModal
      isOpen={isOpen}
      onClose={onClose}
      title={`ভর্তি আবেদন ও প্রবেশপত্র - ${activeApplication.application_no}`}
    >
      <div
        ref={printableSlipRef}
        className="p-8 bg-white text-slate-900 font-sans text-xs space-y-6 w-[680px] max-w-[680px] shrink-0 mx-auto border border-slate-200 rounded-xl print-area erp-a4-single-page"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b-2 border-emerald-900 pb-4">
          <div className="flex-1 text-center">
            {isMadrasa && (
              <p className="text-sm font-bold text-emerald-900 mb-1">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p>
            )}
            <h1 className="text-xl font-black text-emerald-950">{institution.name_bn}</h1>
            <p className="text-xs text-slate-600 font-medium">
              {institution.name_en} • EIIN: {institution.eiin_or_reg_no || institution.code}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {institution.address_bn || institution.address} • হেল্পলাইন: {institution.phone}
            </p>

            <div className="mt-3 inline-block px-4 py-1 bg-emerald-900 text-white text-xs font-bold rounded-md">
              ভর্তি আবেদন প্রাপ্তিস্বীকার ও প্রবেশপত্র (সেশন: {activeApplication.session_id})
            </div>
          </div>

          {/* QR Code top right */}
          {qrCodeUrl && (
            <div className="shrink-0 flex flex-col items-center text-center">
              <div className="inline-flex flex-col items-center border border-emerald-300 rounded p-1 bg-white">
                <img src={qrCodeUrl} alt="QR" className="w-16 h-16 object-contain" />
                <span className="text-[6.5px] font-mono font-bold tracking-wider uppercase text-emerald-800 mt-0.5 leading-none">
                  SCAN FOR VERIFY
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Application Summary Box */}
        <div className="grid grid-cols-3 gap-4 border border-slate-300 p-4 rounded-lg bg-slate-50/50">
          <div className="col-span-2 space-y-2">
            <div className="grid grid-cols-3 gap-2">
              <span className="text-slate-500 font-medium">আবেদন নম্বর:</span>
              <span className="col-span-2 font-mono font-bold text-emerald-900">{activeApplication.application_no}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <span className="text-slate-500 font-medium">প্রার্থীর নাম:</span>
              <span className="col-span-2 font-bold text-slate-900">{activeApplication.applicant_name_bn}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <span className="text-slate-500 font-medium">ভর্তির শ্রেণি:</span>
              <span className="col-span-2 font-bold text-slate-900">{appliedClass?.name_bn || 'নির্ধারিত শ্রেণি'}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <span className="text-slate-500 font-medium">অভিভাবকের নাম:</span>
              <span className="col-span-2 text-slate-800">{activeApplication.father_name || 'সুরক্ষিত'}</span>
            </div>
            {!isMaskedPublic && activeApplication.mother_name && (
              <div className="grid grid-cols-3 gap-2">
                <span className="text-slate-500 font-medium">মাতার নাম:</span>
                <span className="col-span-2 text-slate-800">{activeApplication.mother_name}</span>
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              <span className="text-slate-500 font-medium">মোবাইল নম্বর:</span>
              <span className="col-span-2 font-mono tabular-nums font-bold text-slate-900">{activeApplication.guardian_mobile}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <span className="text-slate-500 font-medium">আবেদনের তারিখ:</span>
              <span className="col-span-2 text-slate-800">
                {activeApplication.submitted_at
                  ? new Date(activeApplication.submitted_at).toLocaleDateString('bn-BD')
                  : institution.current_session || new Date().getFullYear()}
              </span>
            </div>
          </div>

          {/* Photo Box */}
          <div className="flex flex-col items-center justify-center border border-dashed border-slate-300 p-2 rounded bg-white">
            {activeApplication.photo_url ? (
              <img src={activeApplication.photo_url} alt="Photo" className="w-24 h-28 object-cover rounded" />
            ) : (
              <div className="w-24 h-28 flex flex-col items-center justify-center text-slate-400 text-[10px] text-center">
                <User className="w-8 h-8 mb-1" />
                <span>ছবি সংযুক্ত</span>
              </div>
            )}
            <span className="text-[10px] text-slate-500 mt-1">প্রার্থীর ছবি</span>
          </div>
        </div>

        {/* Important Instructions */}
        <div className="border border-emerald-200 bg-emerald-50/60 p-3 rounded-lg text-[11px] space-y-1 text-emerald-950">
          <p className="font-bold text-xs text-emerald-900 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>মৌখিক পরীক্ষা ও ভর্তির নির্দেশনা:</span>
          </p>
          <ol className="list-decimal list-inside space-y-0.5 pl-1 text-slate-700">
            <li>সাক্ষাৎকারের দিন এই প্রবেশপত্র ও শিক্ষার্থীর মূল জন্ম নিবন্ধন সনদ সাথে আনতে হবে।</li>
            <li>অভিভাবক (পিতা অথবা মাতা) সঙ্গে উপস্থিত থাকা বাধ্যতামূলক।</li>
            <li>সাক্ষাৎকার সময়সূচি SMS এর মাধ্যমে অভিভাবকের মোবাইলে জানিয়ে দেওয়া হবে।</li>
          </ol>
        </div>

        {/* Signature Area */}
        <div className="pt-12 grid grid-cols-3 gap-6 text-center text-[11px]">
          <div>
            <div className="border-t border-slate-400 pt-1 font-semibold text-slate-600">অভিভাবকের স্বাক্ষর</div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-1 font-semibold text-slate-600">ভর্তি সেল কর্মকর্তা</div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-1 font-bold text-emerald-950">
              {institution.principal_designation || (isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক')}-এর স্বাক্ষর
            </div>
          </div>
        </div>
      </div>
    </PrintPreviewModal>
  );
};
