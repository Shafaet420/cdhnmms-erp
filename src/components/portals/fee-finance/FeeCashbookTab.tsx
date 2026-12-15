import React, { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BookOpen, Filter, Search, Wallet } from 'lucide-react';
import { matchesInstitutionId } from './feeFinanceHelpers';

interface FeeCashbookTabProps {
  transactions: any[];
  currentInstId: string;
}

export const FeeCashbookTab: React.FC<FeeCashbookTabProps> = ({
  transactions,
  currentInstId,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'Income' | 'Expense' | 'Refund'>('all');
  const [methodFilter, setMethodFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<25 | 50 | 100>(25);

  const instTxs = useMemo(
    () => transactions.filter((t) => matchesInstitutionId(t.institution_id, currentInstId)),
    [transactions, currentInstId]
  );

  const availableMethods = useMemo(
    () => Array.from(new Set(instTxs.map((t) => t.payment_method).filter(Boolean))),
    [instTxs]
  );

  const isContraOrRefund = (t: any) =>
    t.status === 'Refunded' ||
    String(t.category_head || '').includes('Contra') ||
    String(t.category_head || '').includes('রিফান্ড') ||
    String(t.category_head || '').includes('রিভার্সাল');

  const filteredTxs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return instTxs.filter((t) => {
      if (typeFilter === 'Income' && t.type !== 'Income') return false;
      if (typeFilter === 'Expense' && t.type !== 'Expense') return false;
      if (typeFilter === 'Refund' && !isContraOrRefund(t)) return false;
      if (methodFilter !== 'all' && (t.payment_method || 'Cash') !== methodFilter) return false;
      const txDate = String(t.date || '').slice(0, 10);
      if (fromDate && (!txDate || txDate < fromDate)) return false;
      if (toDate && (!txDate || txDate > toDate)) return false;
      if (q) {
        const hay = `${t.voucher_no || ''} ${t.category_head || ''} ${t.description || ''} ${t.handled_by || ''} ${t.reference_invoice_no || ''} ${t.student_id || ''} ${t.student_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [instTxs, typeFilter, methodFilter, fromDate, toDate, searchQuery]);

  const totalIncome = useMemo(
    () =>
      filteredTxs
        .filter((t) => t.type === 'Income')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [filteredTxs]
  );
  const totalExpense = useMemo(
    () =>
      filteredTxs
        .filter((t) => t.type === 'Expense')
        .reduce((s, t) => s + (Number(t.amount) || 0), 0),
    [filteredTxs]
  );
  const netBalance = totalIncome - totalExpense;

  const totalPages = Math.max(1, Math.ceil(filteredTxs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedTxs = filteredTxs.slice((safePage - 1) * pageSize, safePage * pageSize);

  const hasActiveFilter =
    typeFilter !== 'all' || methodFilter !== 'all' || Boolean(fromDate) || Boolean(toDate) || Boolean(searchQuery);

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Cashbook Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800">
          <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 text-xs font-bold uppercase">
            <ArrowDownRight className="w-4 h-4" />
            <span>মোট জমা / আয় (Credit)</span>
          </div>
          <p className="text-xl font-extrabold text-emerald-800 dark:text-emerald-200 mt-1">
            ৳{totalIncome.toLocaleString()}
          </p>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
            {hasActiveFilter ? 'ফিল্টারকৃত আয়' : 'ফি আদায় ও প্রাপ্ত অনুদান'}
          </span>
        </div>

        <div className="bg-rose-50 dark:bg-rose-950/40 p-4 rounded-2xl border border-rose-200 dark:border-rose-800">
          <div className="flex items-center gap-1.5 text-rose-700 dark:text-rose-300 text-xs font-bold uppercase">
            <ArrowUpRight className="w-4 h-4" />
            <span>মোট খরচ / রিফান্ড (Debit)</span>
          </div>
          <p className="text-xl font-extrabold text-rose-800 dark:text-rose-200 mt-1">
            ৳{totalExpense.toLocaleString()}
          </p>
          <span className="text-[10px] text-rose-600 dark:text-rose-400">বেতন, প্রশাসনিক ব্যয় ও রিফান্ড</span>
        </div>

        <div className="bg-blue-50 dark:bg-blue-950/40 p-4 rounded-2xl border border-blue-200 dark:border-blue-800">
          <div className="flex items-center gap-1.5 text-blue-700 dark:text-blue-300 text-xs font-bold uppercase">
            <Wallet className="w-4 h-4" />
            <span>নগদ তহবিল / স্থিতি (Cash in Hand)</span>
          </div>
          <p className="text-xl font-extrabold text-blue-800 dark:text-blue-200 mt-1">
            ৳{netBalance.toLocaleString()}
          </p>
          <span className="text-[10px] text-blue-600 dark:text-blue-400">হাতে থাকা ও ব্যাংকে রক্ষিত উদ্বৃত্ত</span>
        </div>

        <div className="bg-purple-50 dark:bg-purple-950/40 p-4 rounded-2xl border border-purple-200 dark:border-purple-800">
          <div className="flex items-center gap-1.5 text-purple-700 dark:text-purple-300 text-xs font-bold uppercase">
            <BookOpen className="w-4 h-4" />
            <span>প্রদর্শিত ভাউচার সংখ্যা</span>
          </div>
          <p className="text-xl font-extrabold text-purple-800 dark:text-purple-200 mt-1">
            {filteredTxs.length} টি
          </p>
          <span className="text-[10px] text-purple-600 dark:text-purple-400">
            মোট {instTxs.length} টি ডেবিট ও ক্রেডিট ভাউচার
          </span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
            <Filter size={14} className="text-emerald-600" />
            <span>ফিল্টার:</span>
          </div>

          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as any);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold cursor-pointer"
          >
            <option value="all">সকল ধরন</option>
            <option value="Income">শুধু আয় (Credit)</option>
            <option value="Expense">শুধু ব্যয় (Debit)</option>
            <option value="Refund">রিফান্ড / রিভার্সাল (Contra)</option>
          </select>

          <select
            value={methodFilter}
            onChange={(e) => {
              setMethodFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold cursor-pointer"
          >
            <option value="all">সকল মাধ্যম</option>
            {availableMethods.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
            title="শুরুর তারিখ"
          />
          <span className="text-slate-400">-</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-[11px]"
            title="শেষ তারিখ"
          />

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setMethodFilter('all');
                setFromDate('');
                setToDate('');
                setSearchQuery('');
                setPage(1);
              }}
              className="px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
            >
              রিসেট
            </button>
          )}
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="ভাউচার, খাত, রশিদ, আইডি বা বিবরণ..."
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-emerald-600"
          />
        </div>
      </div>

      {/* Ledger Transactions Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-emerald-600" />
              <span>ডেইলি ক্যাশবুক ও সাধারণ খতিয়ান (General Ledger)</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              প্রতিটি ফি কালেকশন, খরচ এবং রিফান্ড/রিভার্সাল ভাউচারের অপরিবর্তনীয় অডিটযোগ্য রেকর্ড
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-900/80 font-bold border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="p-3.5">ভাউচার নম্বর</th>
                <th className="p-3.5">তারিখ</th>
                <th className="p-3.5">হিসাবের খাত ও বিবরণ</th>
                <th className="p-3.5 text-center">মাধ্যম</th>
                <th className="p-3.5 text-right text-emerald-700 dark:text-emerald-400">জমা / ক্রেডিট (+)</th>
                <th className="p-3.5 text-right text-rose-700 dark:text-rose-400">খরচ / ডেবিট (-)</th>
                <th className="p-3.5">দায়িত্বপ্রাপ্ত</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {paginatedTxs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    কোনো ট্রানজ্যাকশন রেকর্ড পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                paginatedTxs.map((t) => {
                  const contra = isContraOrRefund(t);
                  return (
                    <tr
                      key={t.id}
                      className={`transition-colors ${
                        contra
                          ? 'bg-purple-50/40 dark:bg-purple-950/15 hover:bg-purple-50/70'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'
                      }`}
                    >
                      <td className="p-3.5 font-mono font-bold text-slate-800 dark:text-slate-200">
                        <div>{t.voucher_no || t.id}</div>
                        {contra && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950 text-purple-800 dark:text-purple-300 text-[9px] font-sans font-bold">
                            রিভার্সাল / রিফান্ড
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 font-medium text-slate-600 dark:text-slate-300">{t.date}</td>
                      <td className="p-3.5">
                        <span className="font-bold text-slate-900 dark:text-white block">{t.category_head}</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">{t.description}</span>
                      </td>
                      <td className="p-3.5 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {t.payment_method || 'Cash'}
                        </span>
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        {t.type === 'Income' ? `+৳${(Number(t.amount) || 0).toLocaleString()}` : '-'}
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-rose-700 dark:text-rose-400">
                        {t.type === 'Expense' ? `-৳${(Number(t.amount) || 0).toLocaleString()}` : '-'}
                      </td>
                      <td className="p-3.5 text-slate-600 dark:text-slate-400 font-medium">
                        {t.handled_by || 'হিসাব শাখা'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        {filteredTxs.length > 0 && (
          <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
              <span>প্রদর্শিত ভাউচার:</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value) as 25 | 50 | 100);
                  setPage(1);
                }}
                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
              >
                <option value={25}>২৫ টি / পেজ</option>
                <option value={50}>৫০ টি / পেজ</option>
                <option value={100}>১০০ টি / পেজ</option>
              </select>
              <span className="font-mono">(মোট {filteredTxs.length} টি)</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 cursor-pointer"
              >
                পূর্ববর্তী
              </button>
              <span className="px-2.5 py-1 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                পৃষ্ঠা {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 cursor-pointer"
              >
                পরবর্তী
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
