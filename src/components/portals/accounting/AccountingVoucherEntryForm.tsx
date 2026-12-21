import React from 'react';
import { PlusCircle } from 'lucide-react';
import { getCommonIncomeHeads, getCommonExpenseHeads } from './accountingHelpers';
import { ActionSubmitButton } from '../../common/SubmitActionControls';

export interface NewVoucherState {
  head: string;
  amount: string;
  description: string;
  by: string;
  payment_method: string;
  date: string;
}

interface AccountingVoucherEntryFormProps {
  isMadrasa: boolean;
  voucherType: 'income' | 'expense';
  setVoucherType: (type: 'income' | 'expense') => void;
  newVoucher: NewVoucherState;
  setNewVoucher: React.Dispatch<React.SetStateAction<NewVoucherState>>;
  onSubmit: (e: React.FormEvent) => void;
  isSubmitting?: boolean;
}

export const AccountingVoucherEntryForm: React.FC<AccountingVoucherEntryFormProps> = ({
  isMadrasa,
  voucherType,
  setVoucherType,
  newVoucher,
  setNewVoucher,
  onSubmit,
  isSubmitting = false,
}) => {
  const commonIncomeHeads = getCommonIncomeHeads(isMadrasa);
  const commonExpenseHeads = getCommonExpenseHeads(isMadrasa);

  return (
    <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs h-fit space-y-4">
      <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-700">
        <PlusCircle className="w-4 h-4 text-emerald-600" />
        <span>নতুন ভাউচার তৈরি করুন</span>
      </h3>

      <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl">
        <button
          type="button"
          onClick={() => setVoucherType('expense')}
          className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            voucherType === 'expense'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          ব্যয় ভাউচার (Debit)
        </button>
        <button
          type="button"
          onClick={() => setVoucherType('income')}
          className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${
            voucherType === 'income'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          আয় ভাউচার (Credit)
        </button>
      </div>

      <form noValidate onSubmit={onSubmit} className="space-y-3 text-xs">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="font-semibold text-slate-700 dark:text-slate-300">হিসাবের খাত (Head) *</label>
            <span className="text-[10px] text-slate-400">নিচে ক্লিক করে নির্বাচন করুন</span>
          </div>
          <input
            type="text"
            required
            value={newVoucher.head}
            onChange={(e) => setNewVoucher({ ...newVoucher, head: e.target.value })}
            placeholder={
              voucherType === 'expense'
                ? 'উদা: শিক্ষক বেতন, বিদ্যুৎ বিল, স্টেশনারি'
                : 'উদা: সাধারণ অনুদান, ভর্তি ফি, বিবিধ আয়'
            }
            className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-medium"
          />
          <div className="flex flex-wrap gap-1 mt-1.5 max-h-20 overflow-y-auto">
            {(voucherType === 'income' ? commonIncomeHeads : commonExpenseHeads).map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setNewVoucher({ ...newVoucher, head: h })}
                className="px-2 py-0.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-[10px] font-medium text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
              >
                + {h}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">পরিমাণ (টাকা) *</label>
            <input
              type="number"
              required
              min={1}
              value={newVoucher.amount}
              onChange={(e) => setNewVoucher({ ...newVoucher, amount: e.target.value })}
              placeholder="0"
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold font-mono text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">ভাউচারের তারিখ *</label>
            <input
              type="date"
              required
              value={newVoucher.date}
              onChange={(e) => setNewVoucher({ ...newVoucher, date: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">পেমেন্ট মেথড *</label>
            <select
              value={newVoucher.payment_method}
              onChange={(e) => setNewVoucher({ ...newVoucher, payment_method: e.target.value })}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold text-slate-900 dark:text-white"
            >
              <option value="Cash">ক্যাশ / নগদ</option>
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Bank Transfer">ব্যাংক ট্রান্সফার</option>
              <option value="Cheque">চেক</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">অনুমোদনকারী / দায়িত্বপ্রাপ্ত</label>
            <input
              type="text"
              value={newVoucher.by}
              onChange={(e) => setNewVoucher({ ...newVoucher, by: e.target.value })}
              placeholder={isMadrasa ? 'হিসাবরক্ষক / মুহতামিম' : 'হিসাবরক্ষক / অধ্যক্ষ'}
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">বিবরণ (Description)</label>
          <textarea
            rows={2}
            value={newVoucher.description}
            onChange={(e) => setNewVoucher({ ...newVoucher, description: e.target.value })}
            placeholder="লেনদেনের সংক্ষিপ্ত বিবরণ..."
            className="w-full p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
          />
        </div>

        <ActionSubmitButton
          isSubmitting={isSubmitting}
          label={voucherType === 'income' ? 'আয় ভাউচার সেভ করুন' : 'ব্যয় ভাউচার সেভ করুন'}
          loadingLabel="ভাউচার সংরক্ষণ হচ্ছে..."
          icon={<PlusCircle size={14} />}
          className={`w-full py-2.5 text-white font-bold rounded-xl shadow-md cursor-pointer ${
            voucherType === 'income' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
          }`}
        />
      </form>
    </div>
  );
};
