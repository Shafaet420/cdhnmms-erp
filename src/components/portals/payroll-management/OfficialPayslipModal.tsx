import React from 'react';
import { Institution, PayrollRecord } from '../../../types';
import { printElement } from '../../../utils/printUtils';
import { FileText, Printer, X } from 'lucide-react';

interface OfficialPayslipModalProps {
  record: PayrollRecord;
  institution: Institution;
  isMadrasa: boolean;
  onClose: () => void;
}

export const OfficialPayslipModal: React.FC<OfficialPayslipModalProps> = ({
  record,
  institution,
  isMadrasa,
  onClose,
}) => {
  const isPaid = record.status === 'Paid';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700 no-print">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              অফিসিয়াল পে-স্লিপ প্রিন্ট ভিউ (Official Payslip)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => printElement(document.getElementById('official-payslip-sheet'), 'Official Payslip')}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Payslip Card */}
        <div
          id="official-payslip-sheet"
          className="bg-white text-slate-900 p-8 rounded-2xl border border-slate-300 shadow-sm space-y-6 font-sans text-xs"
        >
          {/* Institution Header */}
          <div className="text-center border-b-2 border-emerald-800 pb-4">
            {institution.logo_url && (
              <div className="flex justify-center mb-2">
                <img
                  src={institution.logo_url}
                  alt={institution.name_bn}
                  className="w-16 h-16 object-contain"
                />
              </div>
            )}
            <h1 className="text-xl font-black text-emerald-950 font-serif">
              {institution.name_bn}
            </h1>
            <p className="text-xs text-slate-600 font-medium">
              {institution.address_bn || institution.address} | ইআইআইএন/রেজি: {institution.eiin_or_reg_no || institution.eiin || institution.code || 'প্রযোজ্য নয়'}
            </p>
            <div className="inline-block mt-2 px-4 py-1 rounded-full bg-emerald-800 text-white text-xs font-bold tracking-wider uppercase">
              {isPaid
                ? 'মাসিক বেতন বিবরণী ও পে-স্লিপ (SALARY PAYSLIP)'
                : 'খসড়া বেতন বিবরণী — অপরিশোধিত (DRAFT PAYSLIP)'}
            </div>
            {!isPaid && (
              <div className="mt-2 px-3 py-1.5 bg-amber-50 border border-amber-400 text-amber-900 text-[11px] font-bold rounded-lg">
                অপেক্ষমাণ / খসড়া কপি (UNPAID DRAFT) — বেতন এখনো পরিশোধ করা হয়নি।
              </div>
            )}
          </div>

          {/* Employee Meta Details */}
          <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <div className="space-y-1">
              <p>
                <span className="text-slate-500 font-semibold">পে-স্লিপ নং:</span>{' '}
                <strong className="font-mono text-emerald-800">
                  {record.payslip_no}
                </strong>
              </p>
              <p>
                <span className="text-slate-500 font-semibold">শিক্ষক/স্টাফ নাম:</span>{' '}
                <strong>{record.person_name}</strong>
              </p>
              <p>
                <span className="text-slate-500 font-semibold">পদবী:</span>{' '}
                <span>{record.designation}</span>
              </p>
              <p>
                <span className="text-slate-500 font-semibold">আইডি নম্বর:</span>{' '}
                <span className="font-mono">{record.person_id}</span>
              </p>
            </div>
            <div className="space-y-1 text-right">
              <p>
                <span className="text-slate-500 font-semibold">বেতনের মাস:</span>{' '}
                <strong>{record.month}</strong>
              </p>
              <p>
                <span className="text-slate-500 font-semibold">পরিশোধের মাধ্যম:</span>{' '}
                <strong>{isPaid ? (record.payment_method || 'ক্যাশ') : 'অপেক্ষমাণ'}</strong>
              </p>
              <p>
                <span className="text-slate-500 font-semibold">তারিখ:</span>{' '}
                <span>{isPaid ? (record.payment_date || '—') : 'অপরিশোধিত'}</span>
              </p>
              <p>
                <span className="text-slate-500 font-semibold">স্ট্যাটাস:</span>{' '}
                <span className={`font-bold ${isPaid ? 'text-emerald-700' : 'text-amber-600'}`}>
                  {isPaid ? '✓ পরিশোধিত' : '⏳ অপেক্ষমাণ'}
                </span>
              </p>
              {record.voucher_no && (
                <p>
                  <span className="text-slate-500 font-semibold">ভাউচার নং:</span>{' '}
                  <strong className="font-mono text-indigo-700">{record.voucher_no}</strong>
                </p>
              )}
            </div>
          </div>

          {/* Breakdown Table: Earnings vs Deductions */}
          <div className="grid grid-cols-2 gap-4">
            {/* Earnings */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-emerald-50 px-3 py-2 font-bold text-emerald-900 border-b border-slate-200">
                আয় / মূল বেতন ও ভাতাসমূহ (Earnings)
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-2 text-slate-600">মূল বেতন (Basic Salary)</td>
                    <td className="p-2 text-right font-mono font-bold">
                      ৳{(Number(record?.basic_salary) || 0).toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-2 text-slate-600">বাড়িভাড়া ভাতা (Housing)</td>
                    <td className="p-2 text-right font-mono">
                      ৳{(Number(record?.housing_allowance) || 0).toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-2 text-slate-600">চিকিৎসা ভাতা (Medical)</td>
                    <td className="p-2 text-right font-mono">
                      ৳{(Number(record?.medical_allowance) || 0).toLocaleString()}
                    </td>
                  </tr>
                  {(Number(record?.special_bonus) || 0) > 0 && (
                    <tr>
                      <td className="p-2 text-slate-600">ঈদ/উৎসব বোনাস</td>
                      <td className="p-2 text-right font-mono">
                        ৳{(Number(record?.special_bonus) || 0).toLocaleString()}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-slate-50 font-bold border-t border-slate-200">
                    <td className="p-2">মোট আয় (Gross Salary)</td>
                    <td className="p-2 text-right font-mono text-emerald-800">
                      ৳{(
                        (Number(record?.basic_salary) || 0) +
                        (Number(record?.housing_allowance) || 0) +
                        (Number(record?.medical_allowance) || 0) +
                        (Number(record?.special_bonus) || 0)
                      ).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Deductions */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-rose-50 px-3 py-2 font-bold text-rose-900 border-b border-slate-200">
                কর্তন ও তহবিল (Deductions)
              </div>
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-2 text-slate-600">প্রভিডেন্ট ফান্ড (PF)</td>
                    <td className="p-2 text-right font-mono">
                      ৳{(Number(record?.provident_fund) || 0).toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-2 text-slate-600">অনুপস্থিতি কর্তন</td>
                    <td className="p-2 text-right font-mono">
                      ৳{(Number(record?.attendance_deduction) || 0).toLocaleString()}
                    </td>
                  </tr>
                  {(Number(record?.advance_deduction) || 0) > 0 && (
                    <tr>
                      <td className="p-2 text-slate-600">অগ্রিম কর্তন</td>
                      <td className="p-2 text-right font-mono">
                        ৳{(Number(record?.advance_deduction) || 0).toLocaleString()}
                      </td>
                    </tr>
                  )}
                  <tr className="bg-slate-50 font-bold border-t border-slate-200">
                    <td className="p-2">মোট কর্তন</td>
                    <td className="p-2 text-right font-mono text-rose-700">
                      ৳{(
                        (Number(record?.provident_fund) || 0) +
                        (Number(record?.attendance_deduction) || 0) +
                        (Number(record?.advance_deduction) || 0)
                      ).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Net Salary Banner */}
          <div className="p-4 bg-emerald-900 text-white rounded-xl flex items-center justify-between">
            <div>
              <span className="text-xs uppercase tracking-wider text-emerald-200">
                সর্বমোট প্রদেয় নিট বেতন (NET TAKE-HOME SALARY)
              </span>
              <p className="text-xs text-emerald-100 mt-0.5">
                {record.status === 'Paid'
                  ? 'উক্ত অর্থ সফলভাবে প্রাপকের অনুকূলে ছাড় করা হয়েছে।'
                  : 'বেতন পরিশোধ অপেক্ষমাণ রয়েছে (Pending Disbursement)।'}
              </p>
            </div>
            <div className="text-2xl font-black font-mono text-amber-300">
              ৳{(Number(record.net_salary) || 0).toLocaleString()}
            </div>
          </div>

          {/* Signatures */}
          <div className="grid grid-cols-4 gap-4 pt-12 text-center text-[10px]">
            <div className="border-t border-slate-400 pt-1">
              প্রস্তুতকারী (অফিস)
            </div>
            <div className="border-t border-slate-400 pt-1">
              প্রধান হিসাবরক্ষক
            </div>
            <div className="border-t border-slate-400 pt-1">
              প্রাপকের স্বাক্ষর
            </div>
            <div className="border-t border-slate-400 pt-1 font-bold text-emerald-950">
              {isMadrasa ? 'মুহতামিম / অধ্যক্ষ' : 'অধ্যক্ষ / প্রধান শিক্ষক'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
