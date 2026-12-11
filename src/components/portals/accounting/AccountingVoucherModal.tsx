import React from 'react';
import { Receipt, Printer, X } from 'lucide-react';
import { AccountingTransaction, Institution } from '../../../types';
import { printElement } from '../../../utils/printUtils';

interface AccountingVoucherModalProps {
  voucher: AccountingTransaction;
  institution: Institution;
  onClose: () => void;
}

export const AccountingVoucherModal: React.FC<AccountingVoucherModalProps> = ({
  voucher,
  institution,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between no-print">
          <h3 className="font-bold text-sm flex items-center gap-2">
            <Receipt className="w-4 h-4 text-emerald-400" />
            <span>ভাউচার স্লিপ ({voucher.voucher_no || voucher.id})</span>
          </h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                printElement(
                  document.getElementById('printable-voucher-card'),
                  `Voucher-${voucher.voucher_no || voucher.id}`
                )
              }
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট / PDF</span>
            </button>
            <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:bg-white/10 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Voucher Paper */}
        <div id="printable-voucher-card" className="p-6 bg-white dark:bg-slate-900 text-slate-900 dark:text-white space-y-4">
          <div className="text-center pb-3 border-b border-slate-200 dark:border-slate-800">
            <h4 className="font-bold text-base text-emerald-800 dark:text-emerald-400">
              {institution.name_bn || 'শিক্ষা প্রতিষ্ঠান'}
            </h4>
            <p className="text-[11px] text-slate-500">{institution.address_bn || institution.address || 'বাংলাদেশ'}</p>
            <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-bold border border-slate-300 dark:border-slate-700">
              {voucher.type === 'Income' ? 'আয় ভাউচার (Credit Voucher)' : 'ব্যয় ভাউচার (Debit Voucher)'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block text-[10px]">ভাউচার নম্বর:</span>
              <strong className="font-mono text-emerald-700 dark:text-emerald-400">{voucher.voucher_no || voucher.id}</strong>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[10px]">তারিখ:</span>
              <strong>{voucher.date}</strong>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">হিসাবের খাত:</span>
              <strong>{voucher.category_head || voucher.head || 'সাধারণ'}</strong>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[10px]">পেমেন্ট মাধ্যম:</span>
              <strong>{voucher.payment_method || 'Cash'}</strong>
            </div>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs">
            <span className="text-slate-400 block text-[10px] mb-1">বিবরণ:</span>
            <p className="font-medium text-slate-800 dark:text-slate-200">
              {voucher.description || 'কোনো বিবরণ প্রদান করা হয়নি।'}
            </p>
          </div>

          <div className="flex items-center justify-between p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs">
            <span className="font-bold text-emerald-900 dark:text-emerald-300">মোট পরিমাণ:</span>
            <strong className="text-base font-extrabold font-mono text-emerald-700 dark:text-emerald-400">
              ৳{(Number(voucher.amount) || 0).toLocaleString()}
            </strong>
          </div>

          <div className="pt-8 grid grid-cols-2 text-center text-[10px] text-slate-400 border-t border-slate-200 dark:border-slate-800">
            <div>
              <div className="w-28 border-b border-dashed border-slate-300 dark:border-slate-600 mx-auto mb-1"></div>
              <span>প্রস্তুতকারী / হিসাবরক্ষক</span>
            </div>
            <div>
              <div className="w-28 border-b border-dashed border-slate-300 dark:border-slate-600 mx-auto mb-1"></div>
              <span>অনুমোদনকারী কর্মকর্তা</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
