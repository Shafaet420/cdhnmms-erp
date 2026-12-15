import React from 'react';
import { PayrollRecord } from '../../../types';
import {
  DollarSign,
  Printer,
  CheckCircle2,
  Clock,
  Sparkles,
  CreditCard,
} from 'lucide-react';

interface PayrollLedgerTableProps {
  selectedMonth: string;
  filteredRecords: PayrollRecord[];
  canManagePayroll?: boolean;
  onBulkGenerate: () => void;
  onSelectPay: (record: PayrollRecord) => void;
  onSelectPayslip: (record: PayrollRecord) => void;
}

export const PayrollLedgerTable: React.FC<PayrollLedgerTableProps> = ({
  selectedMonth,
  filteredRecords,
  canManagePayroll = true,
  onBulkGenerate,
  onSelectPay,
  onSelectPayslip,
}) => {
  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
      {filteredRecords.length === 0 ? (
        <div className="text-center py-16 px-4">
          <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3">
            <DollarSign className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-white">
            {selectedMonth} মাসের কোনো পেরোল রেকর্ড পাওয়া যায়নি
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
            উপরে &apos;মাসিক পেরোল তৈরি করুন&apos; বাটনে ক্লিক করে সকল শিক্ষক ও কর্মচারীদের জন্য এক ক্লিকে বেতন প্রস্তুত করুন।
          </p>
          {canManagePayroll && (
            <button
              onClick={onBulkGenerate}
              className="mt-4 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>পেরোল প্রস্তুত করুন</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold">
                <th className="p-3.5">পে-স্লিপ নম্বর</th>
                <th className="p-3.5">নাম ও পদবী</th>
                <th className="p-3.5 text-right">মূল বেতন</th>
                <th className="p-3.5 text-right">ভাতা (ভাড়া+মেডিকেল+বোনাস)</th>
                <th className="p-3.5 text-right">কর্তন (PF/অনুপস্থিতি)</th>
                <th className="p-3.5 text-right font-black text-emerald-800 dark:text-emerald-300">
                  নিট প্রদেয়
                </th>
                <th className="p-3.5 text-center">স্ট্যাটাস</th>
                <th className="p-3.5 text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {filteredRecords.map((rec) => {
                const totalAllowances =
                  (rec.housing_allowance || 0) +
                  (rec.medical_allowance || 0) +
                  (rec.special_bonus || 0);
                const totalDeductions =
                  (rec.provident_fund || 0) +
                  (rec.attendance_deduction || 0) +
                  (rec.advance_deduction || 0);

                return (
                  <tr
                    key={rec.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-700/40 transition-colors"
                  >
                    <td className="p-3.5 font-mono font-bold text-slate-700 dark:text-slate-300">
                      {rec.payslip_no}
                    </td>
                    <td className="p-3.5">
                      <div className="font-bold text-slate-900 dark:text-white">
                        {rec.person_name}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        <span
                          className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                            rec.person_type === 'teacher'
                              ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                              : 'bg-blue-100 dark:bg-blue-900/50 text-blue-800 dark:text-blue-300'
                          }`}
                        >
                          {rec.person_type === 'teacher' ? 'শিক্ষক' : 'স্টাফ'}
                        </span>
                        <span>• {rec.designation}</span>
                      </div>
                    </td>
                    <td className="p-3.5 text-right font-mono text-slate-700 dark:text-slate-300">
                      ৳{(Number(rec?.basic_salary) || 0).toLocaleString()}
                    </td>
                    <td className="p-3.5 text-right font-mono text-teal-600 dark:text-teal-400">
                      +৳{totalAllowances.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-right font-mono text-rose-600 dark:text-rose-400">
                      -৳{totalDeductions.toLocaleString()}
                    </td>
                    <td className="p-3.5 text-right font-mono font-black text-sm text-emerald-700 dark:text-emerald-400">
                      ৳{(Number(rec?.net_salary) || 0).toLocaleString()}
                    </td>
                    <td className="p-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          rec.status === 'Paid'
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                            : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                        }`}
                      >
                        {rec.status === 'Paid' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            পরিশোধিত
                          </>
                        ) : (
                          <>
                            <Clock className="w-3 h-3 text-amber-600" />
                            অপেক্ষমাণ
                          </>
                        )}
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        {rec.status === 'Pending' ? (
                          canManagePayroll ? (
                            <button
                              onClick={() => onSelectPay(rec)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer"
                              title="বেতন পরিশোধ করুন"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                              <span>পরিশোধ</span>
                            </button>
                          ) : (
                            <span className="text-[10px] font-bold text-amber-600">অপেক্ষমাণ</span>
                          )
                        ) : (
                          <span className="text-[10px] font-mono text-slate-400">
                            {rec.payment_method}
                          </span>
                        )}

                        <button
                          onClick={() => onSelectPayslip(rec)}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-slate-600 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer"
                          title={rec.status === 'Paid' ? 'পে-স্লিপ প্রিন্ট করুন' : 'খসড়া পে-স্লিপ বিবরণী দেখুন'}
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
