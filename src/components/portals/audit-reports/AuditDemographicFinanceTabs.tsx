import React from 'react';
import { Printer } from 'lucide-react';
import { AcademicClass, FeeInvoice, Institution, Student, Teacher } from '../../../types';
import { printElement } from '../../../utils/printUtils';
import { getInvoiceDueAmount, isInvoiceCancelledOrRefunded } from '../fee-finance/feeFinanceHelpers';

interface AuditStudentReportTabProps {
  isMadrasa: boolean;
  institution: Institution;
  students: Student[];
  classes: AcademicClass[];
}

export const AuditStudentReportTab: React.FC<AuditStudentReportTabProps> = ({
  isMadrasa,
  institution,
  students,
  classes,
}) => {
  return (
    <div id="demographic-student-report-print" className="space-y-6">
      <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">শ্রেণিভিত্তিক শিক্ষার্থী বণ্টন ও ডেমোগ্রাফিক সারসংক্ষেপ</h3>
          <p className="text-xs text-slate-500">
            {isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের'} মোট শিক্ষার্থী সংখ্যা: {students.length} জন
          </p>
        </div>
        <button
          onClick={() =>
            printElement(
              document.getElementById('demographic-student-report-print'),
              `শিক্ষার্থী ডেমোগ্রাফিক রিপোর্ট - ${institution.name_bn}`
            )
          }
          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer no-print"
        >
          <Printer className="w-3.5 h-3.5" />
          প্রিন্ট রিপোর্ট
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {classes.map((c) => {
          const classStds = students.filter((s) => s.class_id === c.id);
          const maleCount = classStds.filter((s) => s.gender === 'Male').length;
          const femaleCount = classStds.filter((s) => s.gender === 'Female').length;
          return (
            <div key={c.id} className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
              <div className="flex justify-between items-center">
                <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded">
                  {c.code || c.id}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">আসন: {c.total_seats || 40}</span>
              </div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white">{c.name_bn}</h3>
              <p className="text-2xl font-extrabold text-emerald-700 dark:text-emerald-400 font-mono">{classStds.length} জন</p>

              <div className="text-[11px] text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-700/60 space-y-1">
                <div className="flex justify-between">
                  <span>ছাত্র:</span>
                  <strong className="font-mono">{maleCount} জন</strong>
                </div>
                <div className="flex justify-between">
                  <span>ছাত্রী:</span>
                  <strong className="font-mono">{femaleCount} জন</strong>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>মাসিক বেতন স্কেল:</span>
                  <strong className="font-mono text-emerald-600">৳{c.monthly_tuition_fee}</strong>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface AuditFinanceReportTabProps {
  isMadrasa: boolean;
  invoices: FeeInvoice[];
  teachers: Teacher[];
}

export const AuditFinanceReportTab: React.FC<AuditFinanceReportTabProps> = ({
  isMadrasa,
  invoices,
  teachers,
}) => {
  const activeInvoices = invoices.filter((i) => !isInvoiceCancelledOrRefunded(i));
  const voidedCount = invoices.length - activeInvoices.length;
  const totalCollected = activeInvoices.reduce((sum, i) => sum + (Number(i.paid_amount) || 0), 0);
  const totalReceivable = activeInvoices.reduce((sum, i) => sum + getInvoiceDueAmount(i), 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <p className="text-xs text-slate-500 font-medium">মোট সংগৃহীত ফি রাজস্ব</p>
          <p className="text-2xl font-black text-emerald-700 dark:text-emerald-400 font-mono mt-1">
            ৳{totalCollected.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            সক্রিয় রসিদ: {activeInvoices.length} টি{voidedCount > 0 ? ` (বাতিল/রিফান্ড: ${voidedCount} টি)` : ''}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <p className="text-xs text-slate-500 font-medium">মোট বকেয়া ফি (Receivable)</p>
          <p className="text-2xl font-black text-rose-600 dark:text-rose-400 font-mono mt-1">
            ৳{totalReceivable.toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">বকেয়া আদায়ের নোটিশ সক্রিয়</p>
        </div>

        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <p className="text-xs text-slate-500 font-medium">{isMadrasa ? 'উস্তাদ ও স্টাফ মাসিক পেরোল বাজেট' : 'শিক্ষক ও স্টাফ মাসিক পেরোল বাজেট'}</p>
          <p className="text-2xl font-black text-slate-800 dark:text-slate-200 font-mono mt-1">
            ৳{teachers.reduce((sum, t) => sum + (t.salary_amount || 0), 0).toLocaleString()}
          </p>
          <p className="text-[11px] text-slate-400 mt-1">মোট শিক্ষক সংখ্যা: {teachers.length} জন</p>
        </div>
      </div>

      {/* Recent Audit Invoices and Vouchers */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex justify-between items-center bg-slate-50/70 dark:bg-slate-900/60">
          <h4 className="text-xs font-bold text-slate-800 dark:text-white">সাম্প্রতিক ফি আদায় ভাউচার অডিট ট্রেইল</h4>
          <span className="text-[11px] text-slate-400 font-mono">Real-time Financial Logging</span>
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-100 dark:bg-slate-900 font-bold">
            <tr>
              <th className="p-3">রশিদ নং</th>
              <th className="p-3">শিক্ষার্থী ও আইডি</th>
              <th className="p-3">মাস/বিবরণ</th>
              <th className="p-3">আদায়কৃত টাকা</th>
              <th className="p-3">পদ্ধতি</th>
              <th className="p-3">কালেক্টর / অডিটর</th>
              <th className="p-3">স্ট্যাটাস</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
            {invoices.slice(0, 5).map((inv) => (
              <tr key={inv.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/40">
                <td className="p-3 font-mono font-bold text-emerald-700">{inv.invoice_no}</td>
                <td className="p-3">
                  <div className="font-bold">{inv.student_name}</div>
                  <span className="text-[10px] text-slate-400 font-mono">{inv.student_id}</span>
                </td>
                <td className="p-3">{inv.month}</td>
                <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">৳{(inv.paid_amount || 0).toLocaleString()}</td>
                <td className="p-3 font-mono">{inv.payment_method || '—'}</td>
                <td className="p-3 text-slate-600 dark:text-slate-300">{inv.collected_by || '—'}</td>
                <td className="p-3">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      inv.status === 'Paid'
                        ? 'bg-emerald-100 text-emerald-700'
                        : inv.status === 'Partial'
                        ? 'bg-amber-100 text-amber-800'
                        : isInvoiceCancelledOrRefunded(inv)
                        ? 'bg-slate-200 text-slate-700 line-through'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {inv.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
