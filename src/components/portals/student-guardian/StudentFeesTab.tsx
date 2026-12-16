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
                        Number(inv.waiver_discount ?? inv.discount_amount ?? 0) -
                        Number(inv.paid_amount || 0)
                    )
                ) || 0
              );
              const isPendingVer =
                inv.verification_status === 'Pending Verification' ||
                inv.verification_status === 'Pending_Verification';
              const isRejectedVer = inv.verification_status === 'Rejected';
              const pendingInfo = inv.pending_payment;

              return (
                <div
                  key={inv.id || inv.invoice_no}
                  className={`flex flex-col sm:flex-row items-start sm:items-center justify-between p-4 rounded-xl border gap-4 ${
                    isPendingVer
                      ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800/50'
                      : 'bg-rose-50/50 dark:bg-rose-900/10 border-rose-100 dark:border-rose-900/30'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-rose-700 dark:text-rose-400">{inv.invoice_no}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          inv.status === 'Partial'
                            ? 'bg-amber-200 text-amber-900'
                            : 'bg-rose-200 text-rose-800'
                        }`}
                      >
                        {inv.status === 'Partial' ? 'আংশিক পরিশোধিত' : 'বকেয়া (Unpaid)'}
                      </span>
                      {isPendingVer && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300 border border-indigo-200">
                          যাচাইাধীন (Pending Verification)
                        </span>
                      )}
                      {isRejectedVer && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                          পূর্বের প্রমাণ প্রত্যাখ্যাত
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-slate-800 dark:text-slate-200">{inv.month} - টিউশন ও অন্যান্য ফি</p>
                    {isPendingVer && pendingInfo && (
                      <p className="text-[11px] text-amber-900 dark:text-amber-300 font-medium">
                        জমাকৃত প্রমাণ: {pendingInfo.payment_method} • TrxID:{' '}
                        <span className="font-mono font-bold">{pendingInfo.reference_code || pendingInfo.transaction_id}</span>{' '}
                        (হিসাব বিভাগের অনুমোদনের অপেক্ষায়)
                      </p>
                    )}
                    {isRejectedVer && inv.verification_note && (
                      <p className="text-[11px] text-rose-700 dark:text-rose-300 font-medium">
                        কারণ: {inv.verification_note}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5 w-full sm:w-auto">
                    <div className="text-right flex-1 sm:flex-none">
                      <p className="font-mono font-bold text-2xl text-slate-900 dark:text-white">
                        ৳{dueAmt}
                      </p>
                      {inv.status === 'Partial' && Number(inv.paid_amount || 0) > 0 && (
                        <p className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          ইতিমধ্যে জমা: ৳{Number(inv.paid_amount || 0).toLocaleString()}
                        </p>
                      )}
                    </div>
                    {inv.status === 'Partial' && Number(inv.paid_amount || 0) > 0 && (
                      <button
                        type="button"
                        onClick={() => onSelectReceipt(inv)}
                        className="p-2 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-xl border border-slate-200 dark:border-slate-700 transition-colors shrink-0 cursor-pointer"
                        title="আংশিক পরিশোধের রিসিট দেখুন"
                      >
                        <Printer size={16} />
                      </button>
                    )}
                    {isPendingVer ? (
                      <button
                        type="button"
                        disabled
                        className="bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200 border border-amber-300 px-4 py-2 rounded-xl font-bold text-xs shrink-0 cursor-not-allowed"
                      >
                        যাচাই চলছে...
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onPayOnline(inv)}
                        className="bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 rounded-xl font-bold text-sm shadow-md transition-all flex items-center gap-2 shrink-0 cursor-pointer"
                      >
                        <CardIcon size={16} /> {isRejectedVer ? 'পুনরায় জমা দিন' : 'পে নাও'}
                      </button>
                    )}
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
            {paidInvoices.map((inv) => {
              const isRefunded = inv.status === 'Refunded';
              const isCancelled = inv.status === 'Cancelled';
              const isPartial = inv.status === 'Partial';
              const reasonText = inv.refund_reason || inv.cancel_reason;

              return (
                <div
                  key={inv.id || inv.invoice_no}
                  className={`flex items-center justify-between p-3 rounded-xl transition-colors border ${
                    isCancelled || isRefunded
                      ? 'bg-slate-50/70 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 opacity-85'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-700/50 border-transparent hover:border-slate-200 dark:hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm text-slate-500">{inv.invoice_no}</span>
                      {isRefunded ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
                          রিফান্ডকৃত
                        </span>
                      ) : isCancelled ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700 line-through">
                          বাতিলকৃত
                        </span>
                      ) : isPartial ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                          আংশিক পরিশোধিত • {inv.payment_method || 'Cash'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                          ✓ {inv.payment_method || 'Cash'}
                        </span>
                      )}
                    </div>
                    <p className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{inv.month}</p>
                    {reasonText && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">কারণ: {reasonText}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-4">
                    <p
                      className={`font-mono font-bold ${
                        isRefunded || isCancelled
                          ? 'text-slate-500 line-through'
                          : isPartial
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      ৳{Number(inv.paid_amount || 0).toLocaleString()}
                    </p>
                    <button
                      type="button"
                      onClick={() => onSelectReceipt(inv)}
                      className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-900/30 rounded-lg transition-colors cursor-pointer"
                      title="রিসিট দেখুন"
                    >
                      <Printer size={18} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
