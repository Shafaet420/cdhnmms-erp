import React, { useState } from 'react';
import { PayrollRecord } from '../../../types';
import { CreditCard, CheckCircle2, X } from 'lucide-react';

interface PayrollDisburseModalProps {
  record: PayrollRecord;
  onConfirm: (id: string, method: 'Cash' | 'bKash' | 'Nagad' | 'Bank Transfer') => void;
  onClose: () => void;
}

export const PayrollDisburseModal: React.FC<PayrollDisburseModalProps> = ({
  record,
  onConfirm,
  onClose,
}) => {
  const [payMethod, setPayMethod] = useState<'Cash' | 'bKash' | 'Nagad' | 'Bank Transfer'>('Bank Transfer');

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-md p-6 shadow-2xl border border-slate-200 dark:border-slate-700 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-emerald-600" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              বেতন পরিশোধ নিশ্চিতকরণ
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2 text-xs">
          <div className="flex justify-between">
            <span className="text-slate-500">প্রাপক:</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {record.person_name}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">পদবী:</span>
            <span className="text-slate-700 dark:text-slate-300">
              {record.designation}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">মাস:</span>
            <span className="text-slate-700 dark:text-slate-300">
              {record.month}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-700 font-bold text-sm">
            <span>নিট প্রদেয় বেতন:</span>
            <span className="font-mono text-emerald-700 dark:text-emerald-400">
              ৳{record.net_salary.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
            পেমেন্ট মেথড নির্বাচন করুন:
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['Cash', 'bKash', 'Nagad', 'Bank Transfer'] as const).map(
              (method) => (
                <button
                  key={method}
                  type="button"
                  onClick={() => setPayMethod(method)}
                  className={`p-2.5 rounded-xl border text-xs font-bold transition-all text-center ${
                    payMethod === method
                      ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {method === 'Cash'
                    ? '💵 ক্যাশ কাউন্টার'
                    : method === 'bKash'
                    ? '📱 বিকাশ (bKash)'
                    : method === 'Nagad'
                    ? '📲 নগদ (Nagad)'
                    : '🏦 ব্যাংক ট্রান্সফার'}
                </button>
              )
            )}
          </div>
        </div>

        <div className="bg-emerald-50 dark:bg-emerald-950/40 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
          <span>
            বেতন পরিশোধ করার সাথে সাথে হিসাবরক্ষণে স্বয়ংক্রিয় খরচের ভাউচার (Expense Voucher) যুক্ত হবে।
          </span>
        </div>

        <div className="flex gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-50 transition-colors"
          >
            বাতিল
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(record.id, payMethod);
              onClose();
            }}
            className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors"
          >
            পরিশোধ সম্পন্ন করুন
          </button>
        </div>
      </div>
    </div>
  );
};
