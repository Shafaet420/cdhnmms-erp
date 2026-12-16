import React from 'react';
import { AlertCircle, CircleDollarSign, Lock, ShieldCheck } from 'lucide-react';
import { DocumentRenderer } from '../../common/DocumentRenderer';

interface StudentIdCardTabProps {
  student: any;
  fatherName: string;
  motherName: string;
  guardianMobile: string;
  className: string;
}

export const StudentIdCardTab: React.FC<StudentIdCardTabProps> = ({
  student,
  fatherName,
  motherName,
  guardianMobile,
  className,
}) => {
  const statusLower = String(student?.status || 'active').toLowerCase();
  const isActive = statusLower === 'active';
  const statusLabel = isActive
    ? 'নিয়মিত ও সক্রিয় (Active Student)'
    : statusLower === 'transferred'
    ? 'ছাড়পত্রপ্রাপ্ত (Transferred)'
    : statusLower === 'graduated'
    ? 'উত্তীর্ণ / প্রাক্তন (Graduated)'
    : 'নিষ্ক্রিয় / স্থগিত (Inactive)';

  return (
    <div className="animate-in zoom-in-95 duration-300 space-y-4">
      <div
        className={`${
          isActive
            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50'
            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/50'
        } border rounded-2xl p-3.5 flex items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck
            className={`w-5 h-5 shrink-0 ${
              isActive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-amber-600 dark:text-amber-400'
            }`}
          />
          <div>
            <span
              className={`text-xs font-bold ${
                isActive
                  ? 'text-emerald-900 dark:text-emerald-300'
                  : 'text-amber-900 dark:text-amber-300'
              }`}
            >
              শিক্ষার্থী স্ট্যাটাস: {statusLabel}
            </span>
            <p
              className={`text-[11px] ${
                isActive
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {isActive
                ? 'ডিজিটাল আইডি কার্ড ডাউনলোড ও ব্যবহারের প্রাতিষ্ঠানিক অনুমতি সক্রিয় রয়েছে।'
                : 'এই শিক্ষার্থীর স্ট্যাটাস বর্তমানে সক্রিয় নয়; হালনাগাদ তথ্যের জন্য অফিসে যোগাযোগ করুন।'}
            </p>
          </div>
        </div>
        <span
          className={`px-2.5 py-1 text-white rounded-lg text-[11px] font-bold shrink-0 ${
            isActive ? 'bg-emerald-600' : 'bg-amber-600'
          }`}
        >
          {isActive ? 'অনুমোদিত' : 'সীমিত'}
        </span>
      </div>
      <div className="bg-white dark:bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <DocumentRenderer
          documentType="Student ID Card"
          data={{
            ...student,
            father_name: fatherName,
            mother_name: motherName,
            guardian_mobile: guardianMobile,
            class_name: className,
            qr_token: `VERIFY-ID-${student.student_id}`,
          }}
          hidePrintButton={false}
        />
      </div>
    </div>
  );
};

interface StudentAdmitCardTabProps {
  student: any;
  fatherName: string;
  motherName: string;
  guardianMobile: string;
  className: string;
  institution: any;
  exams: any[];
  seatingPlans: any[];
  selectedAdmitExamId: string;
  setSelectedAdmitExamId: (id: string) => void;
  isAdmitCardPermitted: boolean;
  totalDueAmount: number;
  onGoToFees: () => void;
}

export const StudentAdmitCardTab: React.FC<StudentAdmitCardTabProps> = ({
  student,
  fatherName,
  motherName,
  guardianMobile,
  className,
  institution,
  exams,
  seatingPlans,
  selectedAdmitExamId,
  setSelectedAdmitExamId,
  isAdmitCardPermitted,
  totalDueAmount,
  onGoToFees,
}) => {
  const examObj = exams.find((e) => e.id === selectedAdmitExamId) || exams[0];
  const matchedPlan = (seatingPlans || []).find(
    (plan) =>
      (!examObj?.id || plan.exam_id === examObj.id) &&
      (plan.allocated_students || []).some((a: any) => a.student_id === student.id || a.student_id === student.student_id)
  );
  const seatAlloc = matchedPlan?.allocated_students?.find(
    (a: any) => a.student_id === student.id || a.student_id === student.student_id
  );

  const statusLower = String(student?.status || 'active').toLowerCase();
  const isStudentActive = statusLower === 'active' || !student?.status;
  const hasDueBalance = totalDueAmount > 0;
  const inactiveStatusLabel =
    statusLower === 'transferred'
      ? 'ছাড়পত্রপ্রাপ্ত (Transferred)'
      : statusLower === 'graduated'
      ? 'উত্তীর্ণ / প্রাক্তন (Graduated)'
      : 'নিষ্ক্রিয় / স্থগিত (Inactive)';

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2">
      {!isAdmitCardPermitted ? (
        <div className="bg-white dark:bg-slate-800 rounded-3xl border border-rose-200 dark:border-rose-900/50 p-6 md:p-8 shadow-sm space-y-6">
          <div className="flex items-start gap-4">
            <div className="p-3.5 bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 rounded-2xl shrink-0">
              <Lock size={32} />
            </div>
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300 mb-1">
                <AlertCircle size={14} />
                অনুমতি স্থগিত (Permission Restricted)
              </div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                পরীক্ষার প্রবেশপত্র (Admit Card) লক করা রয়েছে
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {!isStudentActive && !hasDueBalance
                  ? `এই শিক্ষার্থীর বর্তমান প্রাতিষ্ঠানিক স্ট্যাটাস "${inactiveStatusLabel}" হওয়ায় প্রবেশপত্র ডাউনলোড সুবিধা স্থগিত রয়েছে। প্রয়োজনে প্রতিষ্ঠান অফিসের সাথে যোগাযোগ করুন।`
                  : !isStudentActive && hasDueBalance
                  ? `শিক্ষার্থীর স্ট্যাটাস বর্তমানে "${inactiveStatusLabel}" এবং বকেয়া ফি (৳${totalDueAmount}) অপরিশোধিত থাকায় প্রবেশপত্র লক রয়েছে।`
                  : 'প্রতিষ্ঠানের পরীক্ষা ও ডকুমেন্টস নীতিমালা অনুযায়ী, বকেয়া ফি সম্পূর্ণ পরিশোধের পরেই প্রবেশপত্র স্বয়ংক্রিয়ভাবে ডাউনলোড ও প্রিন্ট করার অনুমতি দেওয়া হয়।'}
              </p>
            </div>
          </div>

          {hasDueBalance ? (
            <div className="p-4 bg-rose-50/70 dark:bg-rose-950/30 rounded-2xl border border-rose-200/70 dark:border-rose-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs text-rose-700 dark:text-rose-400 font-semibold">মোট বকেয়া টাকার পরিমাণ</p>
                <p className="text-2xl font-black text-rose-700 dark:text-rose-300 font-mono">৳{totalDueAmount} টাকা</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {isStudentActive
                    ? 'বকেয়া পরিশোধের সাথে সাথে প্রবেশপত্র প্রিন্ট সুবিধা আনলক হয়ে যাবে।'
                    : 'বকেয়া পরিশোধ ও স্ট্যাটাস সক্রিয়করণের জন্য অফিসে যোগাযোগ করুন।'}
                </p>
              </div>
              <button
                onClick={onGoToFees}
                className="px-5 py-3 rounded-xl font-bold text-sm bg-rose-600 hover:bg-rose-700 text-white shadow-md flex items-center justify-center gap-2 shrink-0 transition-colors cursor-pointer"
              >
                <CircleDollarSign size={18} />
                বকেয়া ফি পরিশোধ করুন (Pay Dues)
              </button>
            </div>
          ) : (
            <div className="p-4 bg-amber-50/80 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-800/50 text-xs text-amber-900 dark:text-amber-200 font-medium">
              বর্তমান স্ট্যাটাস: <strong>{inactiveStatusLabel}</strong> • কোনো বকেয়া ফি নেই। সক্রিয় শিক্ষার্থী হিসেবে পুনঃঅন্তর্ভুক্তি বা পরীক্ষার অনুমতির জন্য প্রতিষ্ঠান কার্যালয়ে যোগাযোগ করুন।
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Permission Clearance Notice */}
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-emerald-600 text-white rounded-xl">
                <ShieldCheck size={22} />
              </div>
              <div>
                <h4 className="font-bold text-emerald-900 dark:text-emerald-300 text-sm">
                  ফি ক্লিয়ারেন্স সম্পন্ন — প্রবেশপত্র অনুমোদিত (Admit Card Cleared)
                </h4>
                <p className="text-xs text-emerald-700 dark:text-emerald-400">
                  আপনার সকল বকেয়া পরিশোধিত থাকায় প্রবেশপত্র ডাউনলোড ও প্রিন্টের অনুমতি কার্যকর রয়েছে।
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">পরীক্ষা নির্বাচন:</label>
              <select
                value={selectedAdmitExamId}
                onChange={(e) => setSelectedAdmitExamId(e.target.value)}
                className="bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-white outline-none shadow-xs"
              >
                {exams.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.title_bn || e.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <DocumentRenderer
              documentType="Admit Card"
              data={{
                ...student,
                student_name: student.name_bn,
                student_id: student.student_id,
                roll_no: student.roll_no,
                class_name: className,
                father_name: fatherName,
                mother_name: motherName,
                guardian_mobile: guardianMobile,
                exam_title: examObj?.title_bn || examObj?.title || `১ম সাময়িক পরীক্ষা ${institution.current_session || '২০২৬'}`,
                exam_name: examObj?.title_bn || examObj?.title || `১ম সাময়িক পরীক্ষা ${institution.current_session || '২০২৬'}`,
                hall_room: matchedPlan?.room_no || '',
                seat_bench: seatAlloc?.seat_position || '',
                photo_url: student.photo_url,
                qr_token: `VERIFY-ADMIT-${student.student_id}-${examObj?.id || 'EXAM'}`,
              }}
              hidePrintButton={false}
            />
          </div>
        </div>
      )}
    </div>
  );
};
