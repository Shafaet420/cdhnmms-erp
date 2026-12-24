import React, { useState, useMemo, useRef } from 'react';
import {
  Search,
  Printer,
  X,
  TrendingUp,
  MessageSquare,
  MessageCircle,
  Receipt,
} from 'lucide-react';
import type { MessagingCreditLedgerEntry } from '../../../types';
import { printElement } from '../../../utils/printUtils';

interface LedgerInstitution {
  id: string;
  name_bn: string;
  code?: string;
}

interface SuperAdminMessagingLedgerTabProps {
  ledger: MessagingCreditLedgerEntry[];
  institutions: LedgerInstitution[];
  instMap: Map<string, LedgerInstitution>;
}

const PAGE_SIZE = 50;

export const SuperAdminMessagingLedgerTab: React.FC<SuperAdminMessagingLedgerTabProps> = ({
  ledger,
  institutions,
  instMap,
}) => {
  const [ledgerInstFilter, setLedgerInstFilter] = useState<string>('ALL');
  const [ledgerChannelFilter, setLedgerChannelFilter] = useState<'all' | 'sms' | 'whatsapp'>('all');
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState<'all' | 'purchase' | 'allocation' | 'deduction' | 'adjustment'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [voucherEntry, setVoucherEntry] = useState<MessagingCreditLedgerEntry | null>(null);
  const voucherPrintRef = useRef<HTMLDivElement | null>(null);

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledger.filter((entry) => {
      if (ledgerInstFilter !== 'ALL' && entry.institution_id !== ledgerInstFilter) return false;
      if (ledgerChannelFilter !== 'all' && entry.channel !== ledgerChannelFilter) return false;
      if (ledgerTypeFilter !== 'all' && entry.type !== ledgerTypeFilter) return false;
      if (q) {
        const instName = instMap.get(entry.institution_id)?.name_bn || entry.institution_id;
        const hay = `${instName} ${entry.note || ''} ${entry.performed_by || ''} ${entry.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ledger, ledgerInstFilter, ledgerChannelFilter, ledgerTypeFilter, searchQuery, instMap]);

  const revenueStats = useMemo(() => {
    let totalRevenueBdt = 0;
    let totalSmsSold = 0;
    let totalWaSold = 0;
    let purchaseCount = 0;
    for (const entry of filteredLedger) {
      if (entry.type === 'purchase' && entry.quantity > 0) {
        purchaseCount++;
        totalRevenueBdt += Number(entry.total_price_bdt || 0);
        if (entry.channel === 'sms') totalSmsSold += entry.quantity;
        else totalWaSold += entry.quantity;
      }
    }
    return {
      totalRevenueBdt: Number(totalRevenueBdt.toFixed(2)),
      totalSmsSold,
      totalWaSold,
      purchaseCount,
    };
  }, [filteredLedger]);

  const visibleEntries = filteredLedger.slice(0, visibleCount);
  const hasMore = visibleCount < filteredLedger.length;

  const formatDateBn = (iso?: string) => {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('bn-BD', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  };

  const ledgerTypeLabel = (type: string) => {
    if (type === 'purchase') return 'প্যাক বিক্রি';
    if (type === 'allocation') return 'ফ্রি বরাদ্দ';
    if (type === 'deduction') return 'কোটা কর্তন';
    return 'সমন্বয়';
  };

  return (
    <div className="space-y-4">
      {/* Sales Revenue Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20">
          <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
            <span>মোট বিক্রয় আয় (ফিল্টার অনুযায়ী)</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-xl font-bold tabular-nums text-emerald-900 dark:text-emerald-200">
            ৳ {revenueStats.totalRevenueBdt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <p className="mt-0.5 text-[11px] text-emerald-700/80 dark:text-emerald-400/80">
            মোট বিক্রয় লেনদেন: {revenueStats.purchaseCount.toLocaleString('en-US')} টি
          </p>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>মোট বিক্রিত SMS</span>
            <MessageSquare className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {revenueStats.totalSmsSold.toLocaleString('en-US')}
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">পেইড প্যাক বিক্রয়</p>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>মোট বিক্রিত WhatsApp</span>
            <MessageCircle className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {revenueStats.totalWaSold.toLocaleString('en-US')}
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">পেইড প্যাক বিক্রয়</p>
        </div>

        <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>ফিল্টারকৃত মোট রেকর্ড</span>
            <Receipt className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {filteredLedger.length.toLocaleString('en-US')}
          </div>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
            সর্বমোট সংরক্ষিত: {ledger.length.toLocaleString('en-US')} টি
          </p>
        </div>
      </div>

      {/* Filter Bar + Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="TrxID, নোট বা প্রতিষ্ঠান খুঁজুন..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <select
              value={ledgerInstFilter}
              onChange={(e) => {
                setLedgerInstFilter(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <option value="ALL">সকল প্রতিষ্ঠান</option>
              {institutions.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name_bn}
                </option>
              ))}
            </select>

            <select
              value={ledgerTypeFilter}
              onChange={(e) => {
                setLedgerTypeFilter(e.target.value as any);
                setVisibleCount(PAGE_SIZE);
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <option value="all">সব ধরন</option>
              <option value="purchase">প্যাক বিক্রি</option>
              <option value="allocation">ফ্রি বরাদ্দ</option>
              <option value="deduction">কোটা কর্তন</option>
              <option value="adjustment">সমন্বয়</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            {[
              { id: 'all', label: 'সব চ্যানেল' },
              { id: 'sms', label: 'SMS' },
              { id: 'whatsapp', label: 'WhatsApp' },
            ].map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setLedgerChannelFilter(ch.id as any);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  ledgerChannelFilter === ch.id
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 font-semibold">তারিখ ও সময়</th>
                <th className="py-3 px-4 font-semibold">প্রতিষ্ঠান</th>
                <th className="py-3 px-4 font-semibold">চ্যানেল ও ধরন</th>
                <th className="py-3 px-4 font-semibold text-right">পরিমাণ</th>
                <th className="py-3 px-4 font-semibold text-right">মূল্য (৳)</th>
                <th className="py-3 px-4 font-semibold text-right">পরবর্তী ব্যালেন্স</th>
                <th className="py-3 px-4 font-semibold">নোট ও সম্পাদনকারী</th>
                <th className="py-3 px-4 font-semibold text-right">রশিদ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {visibleEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    এই ফিল্টারে কোনো ক্রয় বা বরাদ্দ রেকর্ড নেই।
                  </td>
                </tr>
              ) : (
                visibleEntries.map((entry) => {
                  const inst = instMap.get(entry.institution_id);
                  const isNeg = entry.quantity < 0;
                  return (
                    <tr key={entry.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 whitespace-nowrap text-slate-600 dark:text-slate-300 tabular-nums">
                        {formatDateBn(entry.created_at)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {inst?.name_bn || entry.institution_id}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold uppercase text-slate-800 dark:text-slate-200">
                          {entry.channel}
                        </span>
                        <span className="text-slate-400 mx-1">•</span>
                        <span className="text-slate-600 dark:text-slate-300">{ledgerTypeLabel(entry.type)}</span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-bold tabular-nums ${
                          isNeg ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isNeg ? '' : '+'}
                        {entry.quantity.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums text-slate-700 dark:text-slate-300">
                        {entry.total_price_bdt !== undefined && entry.total_price_bdt > 0
                          ? `৳ ${entry.total_price_bdt.toLocaleString('en-US', { minimumFractionDigits: 2 })}`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {entry.balance_after.toLocaleString('en-US')}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 dark:text-slate-200">{entry.note}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">দ্বারা: {entry.performed_by}</div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setVoucherEntry(entry)}
                          className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Printer className="w-3 h-3" />
                          ভাউচার
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {hasMore && (
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 text-center">
            <button
              type="button"
              onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
              className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              আরো দেখুন ({filteredLedger.length - visibleCount} টি বাকি)
            </button>
          </div>
        )}
      </div>

      {/* Printable Sales Voucher Modal (React JSX, iframe-safe, no window.open) */}
      {voucherEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4 print:static print:bg-white print:p-0">
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden print:shadow-none print:border-slate-300">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 print:hidden">
              <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                ক্রেডিট বিক্রয় / বরাদ্দ ভাউচার
              </h4>
              <button
                type="button"
                onClick={() => setVoucherEntry(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div ref={voucherPrintRef} className="p-5 space-y-4 text-xs text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900">
              <div className="text-center border-b border-dashed border-slate-300 dark:border-slate-700 pb-3">
                <div className="text-base font-bold text-slate-900 dark:text-slate-100">
                  কেন্দ্রীয় SMS ও WhatsApp ক্রেডিট রশিদ
                </div>
                <div className="text-[11px] text-slate-500 font-mono mt-0.5">রশিদ নং: {voucherEntry.id}</div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">তারিখ ও সময়:</span>
                  <span className="font-semibold tabular-nums">{formatDateBn(voucherEntry.created_at)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">প্রতিষ্ঠান:</span>
                  <span className="font-bold text-right">
                    {instMap.get(voucherEntry.institution_id)?.name_bn || voucherEntry.institution_id}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">চ্যানেল ও ধরন:</span>
                  <span className="font-semibold uppercase">
                    {voucherEntry.channel} • {ledgerTypeLabel(voucherEntry.type)}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">পরিমাণ:</span>
                  <span className="font-bold tabular-nums">
                    {voucherEntry.quantity > 0 ? '+' : ''}
                    {voucherEntry.quantity.toLocaleString('en-US')} টি
                  </span>
                </div>
                {voucherEntry.unit_price_bdt !== undefined && (
                  <div className="flex justify-between gap-2">
                    <span className="text-slate-500">প্রতি মেসেজ দর:</span>
                    <span className="font-semibold tabular-nums">৳ {voucherEntry.unit_price_bdt}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 text-sm">
                  <span className="font-bold">মোট মূল্য:</span>
                  <span className="font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                    ৳ {Number(voucherEntry.total_price_bdt || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">পরবর্তী অবশিষ্ট ব্যালেন্স:</span>
                  <span className="font-bold tabular-nums">
                    {voucherEntry.balance_after.toLocaleString('en-US')} টি
                  </span>
                </div>
                <div className="pt-2 border-t border-dashed border-slate-300 dark:border-slate-700">
                  <div className="text-[11px] text-slate-500">বিবরণ / রেফারেন্স:</div>
                  <div className="font-medium mt-0.5 break-words">{voucherEntry.note}</div>
                  <div className="text-[11px] text-slate-500 mt-1.5">
                    সম্পাদনকারী: <span className="font-semibold">{voucherEntry.performed_by}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 print:hidden">
              <button
                type="button"
                onClick={() => setVoucherEntry(null)}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={() =>
                  printElement(
                    voucherPrintRef.current,
                    `ক্রেডিট রশিদ - ${voucherEntry.id}`
                  )
                }
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট / PDF সংরক্ষণ
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
