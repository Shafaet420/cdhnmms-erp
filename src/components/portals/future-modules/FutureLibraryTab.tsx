import React from 'react';
import { BookMarked, Check, Plus, Search } from 'lucide-react';
import { BookItem, IssuedBookRecord, toBnNum } from './futureModulesHelpers';

interface FutureLibraryTabProps {
  books: BookItem[];
  issuedBooks: IssuedBookRecord[];
  searchQuery: string;
  setSearchQuery: (val: string) => void;
  onOpenAddBook: () => void;
  onSelectBookForIssue: (book: BookItem) => void;
  onReturnBook: (issued: IssuedBookRecord) => void;
}

export const FutureLibraryTab: React.FC<FutureLibraryTabProps> = ({
  books,
  issuedBooks,
  searchQuery,
  setSearchQuery,
  onOpenAddBook,
  onSelectBookForIssue,
  onReturnBook,
}) => {
  const filteredBooks = books.filter(
    (b) =>
      !searchQuery.trim() ||
      (b.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.author || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.id || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (b.category || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-xs text-slate-500 font-semibold">মোট বই সংখ্যা</span>
          <p className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {toBnNum(books.reduce((sum, b) => sum + b.totalCopies, 0))} টি
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-xs text-slate-500 font-semibold">মওজুদ ও ইস্যুযোগ্য</span>
          <p className="text-2xl font-black text-emerald-600 mt-1">
            {toBnNum(books.reduce((sum, b) => sum + b.availableCopies, 0))} টি
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-xs text-slate-500 font-semibold">ইস্যুকৃত বই</span>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {toBnNum(books.reduce((sum, b) => sum + Math.max(0, b.totalCopies - b.availableCopies), 0))} টি
          </p>
        </div>
        <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-xs">
          <span className="text-xs text-slate-500 font-semibold">ক্যাটালগ ক্যাটাগরি</span>
          <p className="text-2xl font-black text-indigo-600 mt-1">
            {toBnNum(new Set(books.map((b) => b.category)).size)} টি
          </p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="বইয়ের নাম, লেখক বা কোড..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 focus:outline-emerald-600"
            />
          </div>
          <button
            onClick={onOpenAddBook}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন বই যুক্ত করুন</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3">বইয়ের আইডি ও কোড</th>
                <th className="px-4 py-3">গ্রন্থের নাম ও লেখক</th>
                <th className="px-4 py-3">বিভাগ / ক্যাটাগরি</th>
                <th className="px-4 py-3 text-center">শেলফ নং</th>
                <th className="px-4 py-3 text-center">কপি সংখ্যা</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredBooks.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    <div className="flex flex-col items-center gap-2">
                      <BookMarked className="w-8 h-8 text-slate-300 dark:text-slate-600" />
                      <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                        {books.length === 0
                          ? 'লাইব্রেরি ক্যাটালগে এখনো কোনো বই যুক্ত করা হয়নি।'
                          : 'আপনার অনুসন্ধানের সাথে মিলে এমন কোনো বই পাওয়া যায়নি।'}
                      </p>
                      {books.length === 0 && (
                        <button
                          type="button"
                          onClick={onOpenAddBook}
                          className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>প্রথম বই যুক্ত করুন</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredBooks.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-750 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {b.id}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900 dark:text-white">{b.title}</div>
                      <div className="text-[11px] text-slate-500">{b.author}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                        {b.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-700 dark:text-slate-300">
                      {b.shelfNo}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="font-bold text-slate-900 dark:text-white">{b.availableCopies}</span>
                      <span className="text-slate-400 text-[11px]"> / {b.totalCopies}</span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={b.availableCopies <= 0}
                        onClick={() => onSelectBookForIssue(b)}
                        className="px-3 py-1 bg-emerald-50 dark:bg-emerald-950 hover:bg-emerald-700 hover:text-white text-emerald-700 dark:text-emerald-300 rounded-lg text-xs font-bold transition-all cursor-pointer disabled:opacity-40"
                      >
                        {b.availableCopies > 0 ? 'বই ইস্যু করুন' : 'মওজুদ নেই'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Issued Books Circulation Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-emerald-600" />
            <span>ইস্যুকৃত বই ও সার্কুলেশন ট্র্যাকার ({issuedBooks.length} টি)</span>
          </h3>
          <span className="text-xs text-slate-500">শিক্ষার্থীভিত্তিক বই ফেরত ও সময়সীমা পর্যবেক্ষণ</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th className="px-4 py-3">ইস্যু কোড</th>
                <th className="px-4 py-3">গ্রন্থের শিরোনাম</th>
                <th className="px-4 py-3">শিক্ষার্থীর নাম ও রোল</th>
                <th className="px-4 py-3 text-center">ইস্যুর তারিখ</th>
                <th className="px-4 py-3 text-center">ফেরতের শেষ তারিখ</th>
                <th className="px-4 py-3 text-center">স্থিতি</th>
                <th className="px-4 py-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {issuedBooks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 text-xs">
                    এখনো কোনো বই শিক্ষার্থীকে ইস্যু করা হয়নি।
                  </td>
                </tr>
              ) : (
                issuedBooks.map((iss) => (
                  <tr key={iss.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-750 transition-colors">
                    <td className="px-4 py-3 font-mono font-bold text-slate-600 dark:text-slate-400">
                      {iss.id}
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                      {iss.bookTitle}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-800 dark:text-slate-200">{iss.studentName}</div>
                      <div className="text-[11px] text-slate-500">রোল: {iss.rollNo}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-slate-600 dark:text-slate-400">
                      {iss.issueDate}
                    </td>
                    <td className="px-4 py-3 text-center font-mono font-bold text-rose-600">
                      {iss.dueDate}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          iss.status === 'Issued'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        }`}
                      >
                        {iss.status === 'Issued' ? 'ইস্যুকৃত' : 'ফেরত প্রাপ্ত'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {iss.status === 'Issued' ? (
                        <button
                          type="button"
                          onClick={() => onReturnBook(iss)}
                          className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs"
                        >
                          ফেরত গ্রহণ
                        </button>
                      ) : (
                        <span className="text-[11px] text-emerald-600 font-bold flex items-center justify-end gap-1">
                          <Check className="w-3.5 h-3.5" /> ফেরত সম্পন্ন
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
