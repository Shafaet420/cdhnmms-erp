import React, { useState, useEffect } from 'react';
import { Receipt, Download, FileText, Search, RotateCcw, ChevronLeft, ChevronRight } from 'lucide-react';
import { AccountingTransaction } from '../../../types';

interface AccountingVouchersTableProps {
  filteredTransactions: AccountingTransaction[];
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  filterType: 'all' | 'Income' | 'Expense';
  setFilterType: (t: 'all' | 'Income' | 'Expense') => void;
  dateFilter: 'all' | 'today' | 'this_month' | 'custom';
  setDateFilter: (f: 'all' | 'today' | 'this_month' | 'custom') => void;
  customStartDate: string;
  setCustomStartDate: (d: string) => void;
  customEndDate: string;
  setCustomEndDate: (d: string) => void;
  onExportCSV: () => void;
  onExportPDF: () => void;
  onSelectVoucher: (v: AccountingTransaction) => void;
  onDeleteVoucher?: (v: AccountingTransaction) => void;
  reversedVoucherNos?: Set<string>;
}

export const AccountingVouchersTable: React.FC<AccountingVouchersTableProps> = ({
  filteredTransactions,
  searchQuery,
  setSearchQuery,
  filterType,
  setFilterType,
  dateFilter,
  setDateFilter,
  customStartDate,
  setCustomStartDate,
  customEndDate,
  setCustomEndDate,
  onExportCSV,
  onExportPDF,
  onSelectVoucher,
  onDeleteVoucher,
  reversedVoucherNos,
}) => {
  const PAGE_SIZE = 25;
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterType, dateFilter, customStartDate, customEndDate, filteredTransactions.length]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = filteredTransactions.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  return (
    <div className="xl:col-span-2 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden flex flex-col">
      <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex flex-col gap-3 bg-slate-50 dark:bg-slate-900">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
            <Receipt size={16} className="text-emerald-600" />
            <span>সাম্প্রতিক ভাউচার তালিকা ({filteredTransactions.length} টি)</span>
          </h3>

          <div className="flex items-center gap-2">
            <button
              onClick={onExportCSV}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-bold flex items-center gap-1 hover:bg-slate-100 cursor-pointer shadow-2xs"
              title="CSV ডাউনলোড করুন"
            >
              <Download size={13} />
              <span>CSV</span>
            </button>
            <button
              onClick={onExportPDF}
              className="px-2.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold flex items-center gap-1 hover:bg-emerald-100 cursor-pointer shadow-2xs"
              title="PDF রিপোর্ট তৈরি করুন"
            >
              <FileText size={13} />
              <span>PDF</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-48 min-w-[160px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ভাউচার, খাত বা বিবরণ..."
              className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
          >
            <option value="all">সকল ভাউচার</option>
            <option value="Income">শুধু আয় (Credit)</option>
            <option value="Expense">শুধু ব্যয় (Debit)</option>
          </select>

          <select
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
          >
            <option value="all">সকল তারিখ</option>
            <option value="today">আজকের লেনদেন</option>
            <option value="this_month">চলতি মাসের</option>
            <option value="custom">নির্দিষ্ট সময়সীমা</option>
          </select>

          {dateFilter === 'custom' && (
            <div className="flex items-center gap-1">
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="px-2 py-1 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                title="শুরুর তারিখ"
              />
              <span className="text-slate-400">-</span>
              <input
                type="date"
                value={customEndDate}
                onChange={(e) => setCustomEndDate(e.target.value)}
                className="px-2 py-1 text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                title="শেষের তারিখ"
              />
            </div>
          )}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-bold">
            <tr>
              <th className="p-3">ভাউচার নং</th>
              <th className="p-3">তারিখ</th>
              <th className="p-3">ধরণ</th>
              <th className="p-3">হিসাবের খাত (Head)</th>
              <th className="p-3 text-right">পরিমাণ (Amount)</th>
              <th className="p-3 text-center">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredTransactions.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-slate-400">
                  কোনো ভাউচার পাওয়া যায়নি।
                </td>
              </tr>
            ) : (
              paginatedTransactions.map((v) => {
                const displayNo = v.voucher_no || v.id;
                const displayHead = v.category_head || v.head || v.description || 'সাধারণ লেনদেন';
                const safeAmount = Number(v.amount ?? 0);
                return (
                  <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="p-3 font-mono font-bold text-indigo-600 dark:text-indigo-400">{displayNo}</td>
                    <td className="p-3 text-slate-500">{v.date}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          v.type === 'Income'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                        }`}
                      >
                        {v.type === 'Income' ? 'আয় (Credit)' : 'ব্যয় (Debit)'}
                      </span>
                    </td>
                    <td className="p-3 font-bold text-slate-800 dark:text-slate-200">
                      <div>{displayHead}</div>
                      {v.description && v.description !== displayHead && (
                        <div className="text-[10px] text-slate-400 font-normal truncate max-w-xs">{v.description}</div>
                      )}
                    </td>
                    <td
                      className={`p-3 text-right font-bold font-mono ${
                        v.type === 'Income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {v.type === 'Income' ? '+' : '-'} ৳{(Number.isFinite(safeAmount) ? safeAmount : 0).toLocaleString()}
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => onSelectVoucher(v)}
                          className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950 transition-colors cursor-pointer"
                          title="ভাউচার স্লিপ দেখুন ও প্রিন্ট করুন"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        {(() => {
                          const isContraOrRefunded =
                            Boolean((v as any).reversed_voucher_no) ||
                            v.status === 'Refunded' ||
                            /contra|রিভার্সাল/i.test(String(v.category_head || v.head || ''));
                          const isAlreadyReversed = Boolean(v.voucher_no && reversedVoucherNos?.has(v.voucher_no));
                          if (isContraOrRefunded) {
                            return (
                              <span
                                className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300 text-[10px] font-bold"
                                title="এটি একটি রিভার্সাল / রিফান্ড ভাউচার"
                              >
                                Contra
                              </span>
                            );
                          }
                          if (isAlreadyReversed) {
                            return (
                              <span
                                className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-[10px] font-bold"
                                title="এই ভাউচারটি ইতিমধ্যেই রিভার্স করা হয়েছে"
                              >
                                রিভার্সকৃত
                              </span>
                            );
                          }
                          return onDeleteVoucher ? (
                            <button
                              onClick={() => onDeleteVoucher(v)}
                              className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950 transition-colors cursor-pointer"
                              title="বিপরীত (Contra) ভাউচার তৈরি করুন"
                            >
                              <RotateCcw className="w-4 h-4" />
                            </button>
                          ) : null;
                        })()}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            পৃষ্ঠা {safePage} / {totalPages} (মোট {filteredTransactions.length} টি ভাউচার)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={safePage <= 1}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> পূর্ববর্তী
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={safePage >= totalPages}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold disabled:opacity-40 cursor-pointer flex items-center gap-1"
            >
              পরবর্তী <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
