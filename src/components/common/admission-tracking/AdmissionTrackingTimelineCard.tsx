import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  Printer,
  User,
  Phone,
  ShieldCheck,
  Check,
  XCircle,
  HelpCircle,
  CreditCard,
  QrCode,
  ArrowRight,
} from 'lucide-react';
import { AdmissionApplication, AcademicClass, Student, Institution } from '../../../types';
import { TrackingStep } from './admissionTrackingHelpers';

interface AdmissionTrackingTimelineCardProps {
  activeApplication: AdmissionApplication;
  appliedClass?: AcademicClass | null;
  matchedStudent?: Student | null;
  institution: Institution;
  isMadrasa: boolean;
  stepInfo: { index: number; label: string; color: string };
  steps: TrackingStep[];
  qrCodeUrl: string;
  isMaskedPublic?: boolean;
  onOpenSlipModal: () => void;
  onNavigateToApply?: () => void;
}

export const AdmissionTrackingTimelineCard: React.FC<AdmissionTrackingTimelineCardProps> = ({
  activeApplication,
  appliedClass,
  matchedStudent,
  institution,
  isMadrasa,
  stepInfo,
  steps,
  qrCodeUrl,
  isMaskedPublic = false,
  onOpenSlipModal,
  onNavigateToApply,
}) => {
  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-3 duration-300">
      {/* Status Header Badge Bar */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 flex items-center justify-center text-emerald-700 dark:text-emerald-300 overflow-hidden shrink-0 shadow-inner">
            {activeApplication.photo_url ? (
              <img src={activeApplication.photo_url} alt={activeApplication.applicant_name_bn} className="w-full h-full object-cover" />
            ) : (
              <User className="w-7 h-7" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                {activeApplication.applicant_name_bn}
              </h3>
              <span className="text-xs text-slate-500 font-medium">({activeApplication.applicant_name_en})</span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-1">
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/80 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                {activeApplication.application_no}
              </span>
              <span>
                • শ্রেণি: <strong className="text-slate-700 dark:text-slate-300">{appliedClass?.name_bn || 'নির্ধারিত শ্রেণি'}</strong>
              </span>
              <span>
                • সেশন: <strong className="text-slate-700 dark:text-slate-300">{activeApplication.session_id}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Live Status Pill & Quick Action */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-between md:justify-end">
          <div className="flex flex-col items-start md:items-end">
            <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">বর্তমান অবস্থা</span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                activeApplication.workflow_status === 'Approved'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300'
                  : activeApplication.workflow_status === 'Verified'
                  ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-300'
                  : activeApplication.workflow_status === 'Under Review'
                  ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300 border border-purple-300'
                  : activeApplication.workflow_status === 'Need Correction'
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-300'
                  : activeApplication.workflow_status === 'Rejected'
                  ? 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300 border border-red-300'
                  : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 border border-blue-300'
              }`}
            >
              {activeApplication.workflow_status === 'Approved' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
              {activeApplication.workflow_status === 'Verified' && <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />}
              {activeApplication.workflow_status === 'Under Review' && <Clock className="w-3.5 h-3.5 text-purple-600" />}
              {activeApplication.workflow_status === 'Submitted' && <Check className="w-3.5 h-3.5 text-blue-600" />}
              {activeApplication.workflow_status === 'Need Correction' && <AlertCircle className="w-3.5 h-3.5 text-amber-600" />}
              {activeApplication.workflow_status === 'Rejected' && <XCircle className="w-3.5 h-3.5 text-red-600" />}
              <span>{stepInfo.label}</span>
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSlipModal}
            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>প্রবেশপত্র ও স্লিপ প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* Stepper Timeline */}
      <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <h4 className="font-bold text-sm text-slate-800 dark:text-white mb-6 flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-600" />
          <span>আবেদন অগ্রগতির ধাপসমূহ (Admission Workflow Pipeline)</span>
        </h4>

        <div className="relative">
          <div className="hidden md:block absolute top-5 left-8 right-8 h-1 bg-slate-200 dark:bg-slate-800 -z-0">
            <div
              className="h-full bg-emerald-600 transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(0, ((stepInfo.index - 1) / (steps.length - 1)) * 100))}%` }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 relative z-10">
            {steps.map((s, idx) => (
              <div key={idx} className="flex md:flex-col items-start md:items-center text-left md:text-center gap-4 md:gap-2">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border-2 transition-all ${
                    s.isCompleted
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-md shadow-emerald-600/20'
                      : s.isCurrent
                      ? 'bg-emerald-50 border-emerald-600 text-emerald-600 dark:bg-emerald-950 animate-pulse'
                      : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {s.isCompleted ? <Check className="w-5 h-5 stroke-[2.5]" /> : <span className="font-bold text-xs">{s.step}</span>}
                </div>

                <div className="space-y-1">
                  <p className={`font-bold text-xs ${s.isCompleted || s.isCurrent ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                    {s.title}
                  </p>
                  <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">{s.desc}</p>
                  <span className="inline-block text-[10px] font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded">
                    {s.time}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {activeApplication.workflow_status === 'Need Correction' && (
          <div className="mt-6 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">আবেদনে প্রয়োজনীয় তথ্য সংশোধন দরকার:</p>
              <p className="text-amber-800 dark:text-amber-300">
                {activeApplication.review_notes ||
                  `অনুগ্রহ করে অবিলম্বে ${isMadrasa ? 'মাদরাসা' : 'প্রতিষ্ঠান'} অফিসে প্রয়োজনীয় নথিপত্র নিয়ে যোগাযোগ করুন।`}
              </p>
            </div>
          </div>
        )}

        {activeApplication.workflow_status === 'Approved' && (
          <div className="mt-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">অভিনন্দন! ভর্তি চূড়ান্তভাবে অনুমোদিত হয়েছে।</p>
                <p className="text-emerald-800 dark:text-emerald-300">
                  {activeApplication.review_notes ||
                    'শিক্ষার্থীকে যথাসময়ে প্রতিষ্ঠানে নির্ধারিত ইউনিফর্ম ও পাঠ্যপুস্তক নিয়ে উপস্থিত হওয়ার জন্য অনুরোধ করা হচ্ছে।'}
                </p>
                {(matchedStudent?.student_id || activeApplication.admitted_student_id) && (
                  <p className="pt-1 font-mono tabular-nums font-bold text-emerald-900 dark:text-emerald-100">
                    শিক্ষার্থী আইডি: {matchedStudent?.student_id || activeApplication.admitted_student_id}
                    {(matchedStudent?.roll_no || activeApplication.admitted_roll_no)
                      ? ` · রোল নং: ${matchedStudent?.roll_no || activeApplication.admitted_roll_no}`
                      : ''}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {isMaskedPublic && (
        <div className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            গোপনীয়তা সুরক্ষা সক্রিয়: পাবলিক ট্র্যাকিংয়ে আংশিক মাস্কড তথ্য দেখানো হচ্ছে। জন্ম নিবন্ধন, এনআইডি ও পূর্ণ ঠিকানা গোপন রাখা হয়েছে।
          </span>
        </div>
      )}

      {/* Detailed Info Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <h5 className="font-bold text-xs text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
            <User className="w-4 h-4 text-emerald-600" />
            <span>শিক্ষার্থীর তথ্য</span>
          </h5>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
              <span className="text-slate-500">নাম (বাংলা)</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{activeApplication.applicant_name_bn}</span>
            </div>
            {activeApplication.applicant_name_en && (
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
                <span className="text-slate-500">Name (English)</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{activeApplication.applicant_name_en}</span>
              </div>
            )}
            {!isMaskedPublic && activeApplication.dob && (
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
                <span className="text-slate-500">জন্ম তারিখ</span>
                <span className="font-semibold font-mono tabular-nums text-slate-800 dark:text-slate-200">{activeApplication.dob}</span>
              </div>
            )}
            {!isMaskedPublic && activeApplication.blood_group && (
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
                <span className="text-slate-500">রক্তের গ্রুপ</span>
                <span className="font-bold text-rose-600">{activeApplication.blood_group}</span>
              </div>
            )}
            {!isMaskedPublic && activeApplication.birth_reg_no ? (
              <div className="flex justify-between py-1">
                <span className="text-slate-500">জন্ম নিবন্ধন (BRN)</span>
                <span className="font-mono tabular-nums text-slate-800 dark:text-slate-200 text-[11px]">{activeApplication.birth_reg_no}</span>
              </div>
            ) : (
              <div className="flex justify-between py-1">
                <span className="text-slate-500">ভর্তির শ্রেণি</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{appliedClass?.name_bn || activeApplication.class_id}</span>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <h5 className="font-bold text-xs text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
            <Phone className="w-4 h-4 text-emerald-600" />
            <span>অভিভাবক ও যোগাযোগ</span>
          </h5>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
              <span className="text-slate-500">অভিভাবকের নাম</span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">{activeApplication.father_name || 'সুরক্ষিত'}</span>
            </div>
            {!isMaskedPublic && activeApplication.mother_name && (
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
                <span className="text-slate-500">মাতার নাম</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{activeApplication.mother_name}</span>
              </div>
            )}
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
              <span className="text-slate-500">মোবাইল নম্বর</span>
              <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">{activeApplication.guardian_mobile}</span>
            </div>
            {!isMaskedPublic && activeApplication.present_address ? (
              <div className="flex justify-between py-1">
                <span className="text-slate-500">বর্তমান ঠিকানা</span>
                <span className="text-right text-slate-700 dark:text-slate-300 max-w-[160px] truncate">{activeApplication.present_address}</span>
              </div>
            ) : (
              <div className="flex justify-between py-1">
                <span className="text-slate-500">তথ্য সুরক্ষা</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">আংশিক মাস্কড (সুরক্ষিত)</span>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-3">
          <div>
            <h5 className="font-bold text-xs text-slate-800 dark:text-white uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              <span>ফি ও ডিজিটাল প্রমাণীকরণ</span>
            </h5>
            <div className="space-y-2 text-xs mt-3">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
                <span className="text-slate-500">আবেদন ফি</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                  {Number(activeApplication.application_fee || 0) > 0
                    ? `৳${activeApplication.application_fee}`
                    : 'প্রযোজ্য নয়'}
                </span>
              </div>
              {Number(activeApplication.official_admission_fee || 0) > 0 && (
                <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
                  <span className="text-slate-500">ভর্তি ফি</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                    ৳{activeApplication.official_admission_fee}
                  </span>
                </div>
              )}
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800/50">
                <span className="text-slate-500">ফি স্ট্যাটাস</span>
                {activeApplication.payment_status === 'Paid' ? (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    পরিশোধিত (Paid)
                  </span>
                ) : activeApplication.payment_status === 'Partial' ? (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                    আংশিক পরিশোধিত (Partial)
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                    অপরিশোধিত (Unpaid)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center gap-3 bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
            {qrCodeUrl ? (
              <img src={qrCodeUrl} alt="QR Code" className="w-14 h-14 rounded-lg bg-white p-1 border shadow-xs shrink-0" />
            ) : (
              <QrCode className="w-12 h-12 text-slate-400" />
            )}
            <div className="text-[11px] leading-tight">
              <p className="font-bold text-slate-800 dark:text-slate-200">ডিজিটাল ভেরিফিকেশন কোড</p>
              <p className="text-slate-500 text-[10px] mt-0.5 font-mono">{activeApplication.application_no}</p>
              <p className="text-emerald-600 font-semibold text-[10px] mt-1 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                <span>কেন্দ্রীয় ডাটাবেজে সংরক্ষিত</span>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Help Desk & Action Callout */}
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-600 text-white">
            <HelpCircle className="w-4 h-4" />
          </div>
          <div>
            <p className="font-bold text-slate-900 dark:text-white">ভর্তি সংক্রান্ত কোনো জিজ্ঞাসা বা সংশোধন প্রয়োজন?</p>
            <p className="text-slate-500">
              অফিস চলাকালীন হেল্পলাইনে কল করুন:{' '}
              <strong className="text-slate-800 dark:text-slate-200">{institution.phone || 'অফিস নম্বর'}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <a
            href={`tel:${institution.phone || ''}`}
            className="flex-1 sm:flex-initial px-3.5 py-2 bg-white dark:bg-slate-700 text-slate-800 dark:text-white rounded-xl font-bold hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 border border-slate-300 dark:border-slate-600"
          >
            <Phone className="w-3.5 h-3.5 text-emerald-600" />
            <span>কল করুন</span>
          </a>
          {onNavigateToApply && (
            <button
              type="button"
              onClick={onNavigateToApply}
              className="flex-1 sm:flex-initial px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs"
            >
              <span>নতুন আবেদন করুন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
