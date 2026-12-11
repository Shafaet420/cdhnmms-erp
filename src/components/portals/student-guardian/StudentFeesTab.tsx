import React from 'react';
import { CircleDollarSign, CreditCard as CardIcon, FileCheck2, Printer, Sparkles } from 'lucide-react';

interface StudentFeesTabProps {
  dueInvoices: any[];
  paidInvoices: any[];
  onPayOnline: (inv: any) => void;
  onSelectReceipt: (inv: any) => void;
}

export const StudentFeesTab: React.FC<StudentFeesTabProps> = ({
  dueInvoices,
  paidInvoices,
  onPayOnline,
  onSelectReceipt,
}) => {
  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2">
      {/* Due Invoices */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-rose-200 dark:border-rose-900/50 shadow-sm space-y-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-rose-100/50 dark:bg-rose-900/20 rounded-bl-full -z-10"></div>

        <div className="flex items-center gap-3 pb-2 border-b border-rose-100 dark:border-rose-900/30">
          <div className="p-2 bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-400 rounded-lg">
            <CircleDollarSign size={20} />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white">বকেয়া পেমেন্ট</h3>
        </div>

        {dueInvoices.length === 0 ? (
          <div className="text-emerald-600 font-bold py-4 flex items-center gap-2">
            <Sparkles size={20} /> কোনো বকেয়া নেই!
          </div>
        ) : (
          <div className="space-y-3">
            {dueInvoices.map((inv) => {
              const dueAmt = Math.max(
                0,
                Number(
                  inv.due_amount ??
                    Math.max(
                      0,
                      Number(inv.total_amount || 0) -
                        Number(inv.waiver_discount || 0) -
                        Number(inv.paid_amount || 0)
                    )
                ) || 0
              );
              return (
                <div
                  key={inv.id || inv.invoice_no}
                  className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 bg-rose-50/50 dark:bg-rose-900/10 rounded-xl border border-rose-100 dark:border-rose-900/30 gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono font-bold text-rose-700">{inv.invoice_no}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          inv.status === 'Partial'
                            ? 'bg-amber-200 text-amber-900'
                            : 'bg-rose-200 text-rose-800'
                        }`}
                      >
                        {inv.status === 'Partial' ? 'আংশিক পরিশোধিত' : 'বকেয়া (Unpaid)'}
                      </span>
                    </div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">{inv.month} - টিউশন ও অন্যান্য ফি</p>
                  </div>
                  <div className="flex items-center gap-4 w-full sm:w-auto">
                    <div className="text-right flex-1 sm:flex-none">
                      <p className="font-mono font-bold text-2xl text-slate-900 dark:text-white">
                        ৳{dueAmt}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPayOnline(inv)}
                      className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-xl font-bold text-sm shadow-md transition-all flex items-center gap-2 shrink-0 cursor-pointer"
                    >
                      <CardIcon size={16} /> পে নাও
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Paid Invoices History */}
      <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
        <div className="flex items-center gap-3 pb-2 border-b border-slate-100 dark:border-slate-700">
          <div className="p-2 bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-400 rounded-lg">
            <FileCheck2 size={20} />
          </div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white">পেমেন্ট ইতিহাস ও রিসিট</h3>
        </div>

        {paidInvoices.length === 0 ? (
          <div className="text-slate-500 py-4">কোনো পেমেন্ট ইতিহাস নেই।</div>
        ) : (
          <div className="space-y-3">
            {paidInvoices.map((inv) => (
              <div
                key={inv.id}
                className="flex items-center justify-between p-3 hover:bg-slate-50 dark:hover:bg-slate-700/50 rounded-xl transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-600"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm text-slate-500">{inv.invoice_no}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                      ✓ {inv.payment_method}
                    </span>
                  </div>
                  <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{inv.month}</p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400">৳{inv.paid_amount}</p>
                  <button
                    onClick={() => onSelectReceipt(inv)}
                    className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-colors"
                    title="রিসিট দেখুন"
                  >
                    <Printer size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
