import React from 'react';
import { PayrollRecord, Teacher } from '../../../types';
import { DollarSign, Lock, Printer } from 'lucide-react';
import { formatSafeDateGb } from './teacherPortalHelpers';

interface TeacherPayrollTabProps {
  teacher: Teacher;
  payrollRecords: PayrollRecord[];
  onSelectPayslipDoc: (doc: any) => void;
}

export const TeacherPayrollTab: React.FC<TeacherPayrollTabProps> = ({
  teacher,
  payrollRecords,
  onSelectPayslipDoc,
}) => {
  const myPayrolls = (payrollRecords || []).filter(
    (p) => p.person_id === teacher?.teacher_id || p.person_id === teacher?.id
  );

  const configuredSalary = Number(teacher?.salary_amount ?? (teacher as any)?.salary ?? 0);

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2">
      {/* Header info card */}
      <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold shadow-sm">
            <DollarSign size={24} />
          </div>
          <div>
            <h3 className="text-base font-bold text-emerald-950 dark:text-emerald-200">
              মাসিক বেতন ও পে-স্লিপ স্টেটমেন্ট (Payroll &amp; Payslips)
            </h3>
            <p className="text-xs text-emerald-700 dark:text-emerald-400">
              হিসাব বিভাগ কর্তৃক প্রস্তুতকৃত ও পরিশোধিত মাসিক বেতন, ভাতা, কর্তন এবং ভেরিফায়েড পে-স্লিপ
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-800 px-4 py-2 rounded-xl border border-emerald-200 dark:border-emerald-800 shadow-xs flex items-center gap-2">
          <span className="text-xs text-slate-500">মূল বেতন:</span>
          <span className="font-bold text-sm text-emerald-700 dark:text-emerald-400 tabular-nums">
            {configuredSalary > 0
              ? `৳${configuredSalary.toLocaleString('bn-BD')}`
              : 'নির্ধারিত নয়'}
          </span>
        </div>
      </div>

      {myPayrolls.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 p-12 rounded-2xl border border-slate-200 dark:border-slate-700 text-center text-slate-400">
          <DollarSign className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600 mb-3" />
          <p className="font-bold text-base text-slate-700 dark:text-slate-300">এখনো কোনো পে-স্লিপ প্রস্তুত হয়নি</p>
          <p className="text-xs text-slate-500 mt-1">হিসাব শাখা থেকে মাসিক পেরোল অনুমোদিত হলে এখানে পে-স্লিপ প্রদর্শিত হবে।</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {myPayrolls.map((rec) => {
            const isPaid = String(rec.status || '').toLowerCase() === 'paid';
            const basicSalary = Number(rec.basic_salary || 0);
            const allowances =
              Number(rec.housing_allowance || 0) +
              Number(rec.medical_allowance || 0) +
              Number(rec.special_bonus || 0);
            const pfDeduction = Number(rec.provident_fund || 0);
            const totalDeductions =
              pfDeduction +
              Number(rec.attendance_deduction || 0) +
              Number(rec.advance_deduction || 0);
            const netSalary = Number(rec.net_salary || 0);

            return (
              <div
                key={rec.id || rec.payslip_no}
                className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-5 hover:border-emerald-300 dark:hover:border-emerald-700 transition-all"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="px-3 py-1 rounded-lg text-xs font-black bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-mono">
                      {rec.payslip_no || 'প্রক্রিয়াধীন'}
                    </span>
                    <h4 className="font-bold text-base text-slate-900 dark:text-white">
                      {rec.month}{rec.year ? ` ${rec.year}` : ''}
                    </h4>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        isPaid
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-500 text-white'
                      }`}
                    >
                      {isPaid ? 'পরিশোধিত (Paid)' : 'অপেক্ষমান (Pending)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                    <div className="bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700/50">
                      <span className="text-slate-400 block text-[10px]">মূল বেতন (Basic)</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                        ৳{basicSalary.toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700/50">
                      <span className="text-slate-400 block text-[10px]">ভাতা ও বোনাস (Allowances)</span>
                      <span className="font-bold text-emerald-600 tabular-nums">
                        +৳{allowances.toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div className="bg-slate-50 dark:bg-slate-900/50 p-2.5 rounded-xl border border-slate-100 dark:border-slate-700/50">
                      <span className="text-slate-400 block text-[10px]">মোট কর্তন (PF/ছুটি/অগ্রিম)</span>
                      <span className="font-bold text-rose-500 tabular-nums">
                        -৳{totalDeductions.toLocaleString('bn-BD')}
                      </span>
                    </div>
                    <div className="bg-emerald-50 dark:bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800/60">
                      <span className="text-emerald-700 dark:text-emerald-300 block text-[10px] font-bold">সর্বমোট নিট বেতন</span>
                      <span className="font-black text-sm text-emerald-800 dark:text-emerald-200 tabular-nums">
                        ৳{netSalary.toLocaleString('bn-BD')}
                      </span>
                    </div>
                  </div>

                  {isPaid && rec.voucher_no && (
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2.5 pt-1">
                      <span>খরচ ভাউচার: <strong className="font-mono text-slate-700 dark:text-slate-300">{rec.voucher_no}</strong></span>
                      <span>•</span>
                      <span>পরিশোধের মাধ্যম: <strong className="text-slate-700 dark:text-slate-300">{rec.payment_method || 'ক্যাশ'}</strong></span>
                      <span>•</span>
                      <span>তারিখ: {formatSafeDateGb(rec.payment_date)}</span>
                    </div>
                  )}
                </div>

                <div className="flex sm:flex-col items-center gap-2 shrink-0">
                  {isPaid ? (
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPayslipDoc({
                          document_type: 'Salary Payslip',
                          title: `মাসিক বেতন পে-স্লিপ (${rec.month})`,
                          serial_no: rec.payslip_no,
                          recipient_name: rec.person_name || teacher.name_bn,
                          recipient_id: rec.person_id,
                          issue_date: rec.payment_date || new Date().toISOString().split('T')[0],
                          status: 'Valid',
                          meta_payload: {
                            person_name: rec.person_name || teacher.name_bn,
                            person_id: rec.person_id,
                            designation: rec.designation || teacher.designation,
                            month: rec.month,
                            year: rec.year,
                            basic_salary: basicSalary,
                            housing_allowance: Number(rec.housing_allowance || 0),
                            medical_allowance: Number(rec.medical_allowance || 0),
                            special_bonus: Number(rec.special_bonus || 0),
                            attendance_deduction: Number(rec.attendance_deduction || 0),
                            advance_deduction: Number(rec.advance_deduction || 0),
                            provident_fund: pfDeduction,
                            net_salary: netSalary,
                            payment_method: rec.payment_method,
                            voucher_no: rec.voucher_no,
                          },
                          digital_signature_present: true,
                        });
                      }}
                      className="w-full sm:w-auto px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Printer size={14} />
                      <span>পে-স্লিপ প্রিন্ট / ডাউনলোড</span>
                    </button>
                  ) : (
                    <div
                      className="w-full sm:w-auto px-3.5 py-2.5 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                      title="হিসাব শাখা থেকে বেতন পরিশোধিত হলে পে-স্লিপ ডাউনলোড করা যাবে"
                    >
                      <Lock size={13} />
                      <span>পরিশোধের পর আনলক হবে</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
