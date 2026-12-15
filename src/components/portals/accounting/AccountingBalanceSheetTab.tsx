import React from 'react';
import { FileText, Download, Printer, TrendingUp, TrendingDown } from 'lucide-react';
import { AccountingTransaction } from '../../../types';
import { printElement } from '../../../utils/printUtils';

interface AccountingBalanceSheetTabProps {
  currentInstId: string;
  filteredTransactions: AccountingTransaction[];
  totalIncome: number;
  totalExpense: number;
  balance: number;
  dateFilter: 'all' | 'today' | 'this_month' | 'custom';
  setDateFilter: (f: 'all' | 'today' | 'this_month' | 'custom') => void;
  customStartDate?: string;
  setCustomStartDate?: (d: string) => void;
  customEndDate?: string;
  setCustomEndDate?: (d: string) => void;
  onExportPDF: () => void;
  onExportCSV: () => void;
}

export const AccountingBalanceSheetTab: React.FC<AccountingBalanceSheetTabProps> = ({
  currentInstId,
  filteredTransactions,
  totalIncome,
  totalExpense,
  balance,
  dateFilter,
  setDateFilter,
  customStartDate = '',
  setCustomStartDate,
  customEndDate = '',
  setCustomEndDate,
  onExportPDF,
  onExportCSV,
}) => {
  const incomeHeadsMap = filteredTransactions
    .filter((t) => t.type === 'Income')
    .reduce((acc: { [key: string]: { amount: number; count: number } }, t) => {
      const h = t.category_head || t.head || t.description || 'সাধারণ আয়';
      if (!acc[h]) acc[h] = { amount: 0, count: 0 };
      acc[h].amount += Number(t.amount) || 0;
      acc[h].count += 1;
      return acc;
    }, {});

  const expenseHeadsMap = filteredTransactions
    .filter((t) => t.type === 'Expense')
    .reduce((acc: { [key: string]: { amount: number; count: number } }, t) => {
      const h = t.category_head || t.head || t.description || 'সাধারণ ব্যয়';
      if (!acc[h]) acc[h] = { amount: 0, count: 0 };
      acc[h].amount += Number(t.amount) || 0;
      acc[h].count += 1;
      return acc;
    }, {});

  const sortedIncomeHeads = Object.entries(incomeHeadsMap).sort((a, b) => b[1].amount - a[1].amount);
  const sortedExpenseHeads = Object.entries(expenseHeadsMap).sort((a, b) => b[1].amount - a[1].amount);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-600" />
            <span>
              ক্যাশবুক ও ব্যালেন্স স্টেটমেন্ট (
              {dateFilter === 'today'
                ? 'আজকের'
                : dateFilter === 'this_month'
                ? 'চলতি মাসের'
                : dateFilter === 'custom'
                ? 'নির্দিষ্ট সময়সীমা'
                : 'সর্বমোট'}
              )
            </span>
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value as any)}
              className="px-2.5 py-1 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-bold"
            >
              <option value="all">সর্বকালীন হিসাব</option>
              <option value="today">আজকের হিসাব</option>
              <option value="this_month">চলতি মাসের হিসাব</option>
              <option value="custom">নির্দিষ্ট সময়সীমা</option>
            </select>
            {dateFilter === 'custom' && setCustomStartDate && setCustomEndDate && (
              <div className="flex items-center gap-1">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                  className="px-2 py-1 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium"
                />
                <span className="text-slate-400">-</span>
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                  className="px-2 py-1 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-medium"
                />
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 text-xs">
          <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-700 text-center">
            <span className="text-slate-500 font-bold block mb-1">মোট ভাউচার সংখ্যা</span>
            <span className="font-mono text-lg font-extrabold text-slate-800 dark:text-slate-200">
              {filteredTransactions.length} টি
            </span>
          </div>
          <div className="p-3 bg-emerald-50 dark:bg-emerald-900/40 rounded-xl border border-emerald-200 dark:border-emerald-800 text-center">
            <span className="text-emerald-700 dark:text-emerald-400 font-bold block mb-1">মোট আদায় / আয় (Credit)</span>
            <span className="font-mono text-lg font-extrabold text-emerald-800 dark:text-emerald-300">
              ৳{totalIncome.toLocaleString()}
            </span>
          </div>
          <div className="p-3 bg-rose-50 dark:bg-rose-900/40 rounded-xl border border-rose-200 dark:border-rose-800 text-center">
            <span className="text-rose-700 dark:text-rose-400 font-bold block mb-1">মোট খরচ / ব্যয় (Debit)</span>
            <span className="font-mono text-lg font-extrabold text-rose-800 dark:text-rose-300">
              ৳{totalExpense.toLocaleString()}
            </span>
          </div>
          <div className="p-3 bg-indigo-50 dark:bg-indigo-900/40 rounded-xl border border-indigo-200 dark:border-indigo-800 text-center">
            <span className="text-indigo-700 dark:text-indigo-400 font-bold block mb-1">নেট উদ্বৃত্ত / ব্যালেন্স</span>
            <span className={`font-mono text-lg font-extrabold ${balance >= 0 ? 'text-indigo-800 dark:text-indigo-300' : 'text-rose-600'}`}>
              ৳{balance.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-2">
          <button
            onClick={onExportPDF}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <Download className="w-4 h-4" />
            <span>পিডিএফ (PDF) রিপোর্ট ডাউনলোড</span>
          </button>
          <button
            onClick={onExportCSV}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer transition-colors shadow-xs"
          >
            <FileText className="w-4 h-4" />
            <span>এক্সেল / সিএসভি (CSV) ডাউনলোড</span>
          </button>
          <button
            onClick={() => printElement(document.getElementById('accounting-report-sheet'), `Cashbook-Statement-${currentInstId}`)}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-white font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>স্টেটমেন্ট প্রিন্ট</span>
          </button>
        </div>
      </div>

      {/* Category-wise Breakdown Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" id="accounting-report-sheet">
        {/* Income by Category */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
            <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
              <TrendingUp size={14} className="text-emerald-600" />
              <span>খাতভিত্তিক আয় বিবরণী (Income Breakdown)</span>
            </h4>
            <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
              ৳{totalIncome.toLocaleString()}
            </span>
          </div>

          {sortedIncomeHeads.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">কোনো আয়ের রেকর্ড নেই।</p>
          ) : (
            <div className="space-y-2.5">
              {sortedIncomeHeads.map(([head, data]) => {
                const pct = totalIncome > 0 ? Math.round((data.amount / totalIncome) * 100) : 0;
                return (
                  <div key={head} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {head} <span className="text-[10px] text-slate-400 font-normal">({data.count} টি)</span>
                      </span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        ৳{data.amount.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-emerald-500 h-full rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Expense by Category */}
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
            <h4 className="font-bold text-xs text-slate-900 dark:text-white flex items-center gap-1.5">
              <TrendingDown size={14} className="text-rose-600" />
              <span>খাতভিত্তিক ব্যয় বিবরণী (Expense Breakdown)</span>
            </h4>
            <span className="text-[11px] font-mono font-bold text-rose-700 dark:text-rose-400">
              ৳{totalExpense.toLocaleString()}
            </span>
          </div>

          {sortedExpenseHeads.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">কোনো ব্যয়ের রেকর্ড নেই।</p>
          ) : (
            <div className="space-y-2.5">
              {sortedExpenseHeads.map(([head, data]) => {
                const pct = totalExpense > 0 ? Math.round((data.amount / totalExpense) * 100) : 0;
                return (
                  <div key={head} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {head} <span className="text-[10px] text-slate-400 font-normal">({data.count} টি)</span>
                      </span>
                      <span className="font-mono font-bold text-rose-700 dark:text-rose-400">
                        ৳{data.amount.toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full bg-slate-100 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                      <div className="bg-rose-500 h-full rounded-full transition-all duration-300" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
