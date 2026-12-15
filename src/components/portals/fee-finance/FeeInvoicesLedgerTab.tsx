import React, { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  CreditCard,
  FileText,
  Filter,
  Printer,
  QrCode,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { FeeInvoice } from '../../../types';
import {
  getInvoiceDueAmount,
  getInvoiceWaiverAmount,
  isInvoiceCancelled,
  isInvoicePendingVerification,
} from './feeFinanceHelpers';

interface FeeInvoicesLedgerTabProps {
  instInvoices: FeeInvoice[];
  updateInvoiceStatus: (id: string, status: FeeInvoice['status']) => void;
  verifyStudentPayment?: (
    invoiceId: string,
    action: 'approve' | 'reject',
    reason?: string
  ) => Promise<{ success: boolean; invoice?: FeeInvoice; error?: string }>;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  handleStartCollectDue: (inv: FeeInvoice) => void;
  setQrModalInvoice: (inv: FeeInvoice | null) => void;
  handleOpenReceipt: (inv: FeeInvoice) => void;
  handleCancelOrRefundInvoice: (
    id: string,
    mode: 'Cancelled' | 'Refunded',
    reason: string
  ) => boolean;
  hasWriteAuthority?: boolean;
}

export const FeeInvoicesLedgerTab: React.FC<FeeInvoicesLedgerTabProps> = ({
  instInvoices,
  updateInvoiceStatus,
  verifyStudentPayment,
  showToast,
  handleStartCollectDue,
  setQrModalInvoice,
  handleOpenReceipt,
  handleCancelOrRefundInvoice,
  hasWriteAuthority = true,
}) => {
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<
    'all' | 'Paid' | 'Partial' | 'Unpaid' | 'PendingVerification' | 'Cancelled' | 'Refunded'
  >('all');
  const [invoiceMonthFilter, setInvoiceMonthFilter] = useState<string>('all');
  const [invoicePage, setInvoicePage] = useState(1);
  const [invoicePageSize, setInvoicePageSize] = useState<25 | 50 | 100>(25);

  // Safe Cancel / Refund Audit Modal State
  const [targetCancelInvoice, setTargetCancelInvoice] = useState<FeeInvoice | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  // Reject Online Payment Reason Modal State
  const [targetRejectInvoice, setTargetRejectInvoice] = useState<FeeInvoice | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [verifyingInvoiceId, setVerifyingInvoiceId] = useState<string | null>(null);

  const isPendingVerification = (inv: FeeInvoice) => isInvoicePendingVerification(inv);

  const pendingVerificationCount = instInvoices.filter(
    (inv) => isPendingVerification(inv)
  ).length;

  const availableInvoiceMonths = Array.from(
    new Set(instInvoices.map((i) => i.month).filter(Boolean))
  );

  const filteredInvoices = instInvoices.filter((inv) => {
    const matchStatus =
      invoiceStatusFilter === 'all'
        ? true
        : invoiceStatusFilter === 'PendingVerification'
        ? !isInvoiceCancelled(inv) && isPendingVerification(inv)
        : inv.status === invoiceStatusFilter;
    const matchMonth = invoiceMonthFilter === 'all' || inv.month === invoiceMonthFilter;
    const q = invoiceSearchQuery.toLowerCase().trim();
    const pendingRef = String((inv as any).pending_payment?.reference_code || '').toLowerCase();
    const matchSearch =
      !q ||
      (inv.invoice_no || '').toLowerCase().includes(q) ||
      (inv.student_name || '').toLowerCase().includes(q) ||
      (inv.student_id || '').toLowerCase().includes(q) ||
      (inv.payment_method && inv.payment_method.toLowerCase().includes(q)) ||
      (inv.transaction_id && inv.transaction_id.toLowerCase().includes(q)) ||
      (pendingRef && pendingRef.includes(q));
    return matchStatus && matchMonth && matchSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / invoicePageSize));
  const safePage = Math.min(invoicePage, totalPages);
  const paginatedInvoices = filteredInvoices.slice(
    (safePage - 1) * invoicePageSize,
    safePage * invoicePageSize
  );

  const getStatusBadge = (status: FeeInvoice['status']) => {
    switch (status) {
      case 'Paid':
        return {
          label: 'পরিশোধিত',
          cls: 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
        };
      case 'Partial':
        return {
          label: 'আংশিক বকেয়া',
          cls: 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
        };
      case 'Cancelled':
        return {
          label: 'বাতিলকৃত',
          cls: 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600 line-through',
        };
      case 'Refunded':
        return {
          label: 'রিফান্ডকৃত',
          cls: 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800',
        };
      default:
        return {
          label: 'অপরিশোধিত',
          cls: 'bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800',
        };
    }
  };

  const handleOpenCancelModal = (inv: FeeInvoice) => {
    if (isInvoiceCancelled(inv)) {
      showToast('এই ইনভয়েসটি ইতিমধ্যেই বাতিল বা রিফান্ড করা হয়েছে।', 'info');
      return;
    }
    setTargetCancelInvoice(inv);
    setCancelReason('');
  };

  const handleConfirmCancelOrRefund = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetCancelInvoice) return;
    if (!cancelReason.trim()) {
      showToast('বাতিল বা রিফান্ডের সুনির্দিষ্ট কারণ উল্লেখ করুন।', 'error');
      return;
    }
    const mode: 'Cancelled' | 'Refunded' =
      Number(targetCancelInvoice.paid_amount || 0) > 0 ? 'Refunded' : 'Cancelled';
    const ok = handleCancelOrRefundInvoice(targetCancelInvoice.id, mode, cancelReason.trim());
    if (ok) {
      setTargetCancelInvoice(null);
      setCancelReason('');
    }
  };

  const handleVerifyOnlinePayment = async (
    inv: FeeInvoice,
    action: 'approve' | 'reject',
    reason?: string
  ) => {
    if (verifyingInvoiceId) return;
    setVerifyingInvoiceId(inv.id);
    try {
      if (verifyStudentPayment) {
        // verifyStudentPayment in FinanceContext handles server sync & single toast feedback
        await verifyStudentPayment(inv.id, action, reason);
        return;
      }
      if (action === 'approve') {
        updateInvoiceStatus(inv.id, 'Paid');
      }
    } finally {
      setVerifyingInvoiceId(null);
    }
  };

  const handleConfirmRejectOnlinePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetRejectInvoice || verifyingInvoiceId) return;
    const cleanReason = rejectReason.trim();
    if (!cleanReason) {
      showToast('প্রত্যাখ্যানের সুনির্দিষ্ট কারণ লিখুন।', 'error');
      return;
    }
    await handleVerifyOnlinePayment(targetRejectInvoice, 'reject', cleanReason);
    setTargetRejectInvoice(null);
    setRejectReason('');
  };

  return (
    <div className="space-y-4">
      {/* Invoices Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
            <Filter size={14} className="text-emerald-600" />
            <span>ফিল্টার:</span>
          </div>

          {/* Status filter */}
          <select
            value={invoiceStatusFilter}
            onChange={(e) => {
              setInvoiceStatusFilter(e.target.value as any);
              setInvoicePage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold focus:outline-emerald-600 cursor-pointer"
          >
            <option value="all">সকল অবস্থা (All Status)</option>
            <option value="PendingVerification">
              যাচাইাধীন (Pending Verification){pendingVerificationCount > 0 ? ` (${pendingVerificationCount})` : ''}
            </option>
            <option value="Paid">পরিশোধিত (Paid)</option>
            <option value="Partial">আংশিক বকেয়া (Partial)</option>
            <option value="Unpaid">অপরিশোধিত (Unpaid)</option>
            <option value="Refunded">রিফান্ডকৃত (Refunded)</option>
            <option value="Cancelled">বাতিলকৃত (Cancelled)</option>
          </select>

          {/* Month filter */}
          <select
            value={invoiceMonthFilter}
            onChange={(e) => {
              setInvoiceMonthFilter(e.target.value);
              setInvoicePage(1);
            }}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold focus:outline-emerald-600 cursor-pointer"
          >
            <option value="all">সকল মাস ও সেশন</option>
            {availableInvoiceMonths.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          {(invoiceStatusFilter !== 'all' || invoiceMonthFilter !== 'all' || invoiceSearchQuery) && (
            <button
              onClick={() => {
                setInvoiceStatusFilter('all');
                setInvoiceMonthFilter('all');
                setInvoiceSearchQuery('');
                setInvoicePage(1);
              }}
              className="px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg cursor-pointer"
            >
              ফিল্টার রিসেট
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="রশিদ নং, শিক্ষার্থী বা মেথড..."
              value={invoiceSearchQuery}
              onChange={(e) => {
                setInvoiceSearchQuery(e.target.value);
                setInvoicePage(1);
              }}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-emerald-600"
            />
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 whitespace-nowrap">
            {filteredInvoices.length} টি রশিদ
          </span>
        </div>
      </div>

      {/* Invoices Table & Mobile Card View */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-xs">
        {filteredInvoices.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">কোনো রশিদ পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400 mt-1">অনুগ্রহ করে সার্চ কিওয়ার্ড বা ফিল্টার পরিবর্তন করে দেখুন।</p>
          </div>
        ) : (
          <>
            {/* Mobile Touch-Friendly Card View (< 640px) */}
            <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-700">
              {paginatedInvoices.map((inv) => {
                const dueAmt = getInvoiceDueAmount(inv);
                const waiverAmt = getInvoiceWaiverAmount(inv);
                const cancelled = isInvoiceCancelled(inv);
                const badge = getStatusBadge(inv.status);
                const auditReason = inv.refund_reason || inv.cancel_reason;

                return (
                  <div
                    key={`mob-inv-${inv.id}`}
                    className={`p-3.5 space-y-2.5 ${cancelled ? 'bg-slate-50/70 dark:bg-slate-900/40 opacity-85' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400 block">
                          {inv.invoice_no} • {inv.month}
                        </span>
                        <p className="font-bold text-xs text-slate-900 dark:text-white mt-0.5">{inv.student_name}</p>
                        <span className="text-[10px] text-slate-400 font-mono">
                          আইডি: {inv.student_id} •{' '}
                          {inv.payment_method || (inv.status === 'Unpaid' && Number(inv.paid_amount || 0) <= 0 ? '—' : 'Cash')}
                        </span>
                        {auditReason && (
                          <span className="block text-[10px] text-rose-600 dark:text-rose-400 mt-0.5">
                            কারণ: {auditReason}
                            {inv.contra_voucher_no ? ` (${inv.contra_voucher_no})` : ''}
                          </span>
                        )}
                        {!cancelled && isPendingVerification(inv) && (inv as any).pending_payment && (
                          <div className="mt-1.5 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[10px] text-amber-900 dark:text-amber-200">
                            <span className="font-bold">জমাকৃত প্রমাণ:</span> {(inv as any).pending_payment.payment_method} •{' '}
                            <span className="font-mono font-bold">{(inv as any).pending_payment.reference_code || (inv as any).pending_payment.transaction_id}</span> •{' '}
                            {(inv as any).pending_payment.payer_mobile} (৳{Number((inv as any).pending_payment.amount || dueAmt).toLocaleString()})
                          </div>
                        )}
                      </div>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-900/60 text-center text-[11px]">
                      <div>
                        <span className="text-slate-400 block text-[9px]">মোট ফি</span>
                        <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
                          ৳{(inv.total_amount || 0).toLocaleString()}
                        </span>
                        {waiverAmt > 0 && (
                          <span className="block text-[9px] text-amber-600 font-mono">-৳{waiverAmt.toLocaleString()}</span>
                        )}
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[9px]">আদায়</span>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          ৳{(inv.paid_amount || 0).toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[9px]">বকেয়া</span>
                        <span className={`font-mono font-bold ${dueAmt > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'}`}>
                          ৳{dueAmt.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1">
                      {hasWriteAuthority && !cancelled && isPendingVerification(inv) && (
                        <>
                          <button
                            disabled={verifyingInvoiceId === inv.id}
                            onClick={() => handleVerifyOnlinePayment(inv, 'approve')}
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>{verifyingInvoiceId === inv.id ? 'যাচাই হচ্ছে...' : 'অনুমোদন'}</span>
                          </button>
                          {verifyStudentPayment && (
                            <button
                              disabled={verifyingInvoiceId === inv.id}
                              onClick={() => {
                                setTargetRejectInvoice(inv);
                                setRejectReason('');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold text-[10px] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                            >
                              <X className="w-3 h-3" />
                              <span>প্রত্যাখ্যান</span>
                            </button>
                          )}
                        </>
                      )}
                      {hasWriteAuthority && !cancelled && !isPendingVerification(inv) && dueAmt > 0 && (
                        <button
                          onClick={() => handleStartCollectDue(inv)}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                        >
                          <CreditCard className="w-3 h-3" />
                          <span>বকেয়া আদায়</span>
                        </button>
                      )}
                      {hasWriteAuthority && !cancelled && !isPendingVerification(inv) && dueAmt > 0 && (
                        <button
                          onClick={() => setQrModalInvoice(inv)}
                          className="p-1.5 rounded-lg bg-emerald-50 dark:bg-slate-700 text-emerald-700 dark:text-emerald-400 cursor-pointer"
                          title="বাংলা কিউআর"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => handleOpenReceipt(inv)}
                        className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                        title="রশিদ প্রিন্ট"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                      {hasWriteAuthority && !cancelled && (
                        <button
                          onClick={() => handleOpenCancelModal(inv)}
                          className="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-600 cursor-pointer"
                          title={Number(inv.paid_amount || 0) > 0 ? 'রিফান্ড ও বাতিল করুন' : 'ইনভয়েস বাতিল করুন'}
                        >
                          {Number(inv.paid_amount || 0) > 0 ? (
                            <RotateCcw className="w-3.5 h-3.5" />
                          ) : (
                            <Ban className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (>= 640px) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-900/80 font-bold border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="p-3.5">রশিদ নম্বর</th>
                    <th className="p-3.5">শিক্ষার্থীর নাম</th>
                    <th className="p-3.5">মাস/সেশন</th>
                    <th className="p-3.5 text-right">মোট ফি</th>
                    <th className="p-3.5 text-right">আদায়</th>
                    <th className="p-3.5 text-right">বকেয়া</th>
                    <th className="p-3.5 text-center">পেমেন্ট মেথড</th>
                    <th className="p-3.5 text-center">অবস্থা</th>
                    <th className="p-3.5 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {paginatedInvoices.map((inv) => {
                    const dueAmt = getInvoiceDueAmount(inv);
                    const waiverAmt = getInvoiceWaiverAmount(inv);
                    const cancelled = isInvoiceCancelled(inv);
                    const badge = getStatusBadge(inv.status);
                    const auditReason = inv.refund_reason || inv.cancel_reason;

                    return (
                      <tr
                        key={inv.id}
                        className={`transition-colors ${
                          cancelled
                            ? 'bg-slate-50/70 dark:bg-slate-900/40 opacity-80'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'
                        }`}
                      >
                        <td className="p-3.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          <div>{inv.invoice_no}</div>
                          {inv.contra_voucher_no && (
                            <span className="text-[10px] font-normal text-purple-600 dark:text-purple-400 block">
                              রিভার্সাল: {inv.contra_voucher_no}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 font-bold text-slate-900 dark:text-white">
                          {inv.student_name}
                          <span className="text-[10px] text-slate-400 font-mono block font-normal">{inv.student_id}</span>
                          {auditReason && (
                            <span className="text-[10px] text-rose-600 dark:text-rose-400 block font-normal mt-0.5">
                              কারণ: {auditReason}
                            </span>
                          )}
                          {!cancelled && isPendingVerification(inv) && (inv as any).pending_payment && (
                            <div className="mt-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[10px] font-normal text-amber-900 dark:text-amber-200">
                              <strong className="font-bold">{(inv as any).pending_payment.payment_method}</strong> • TrxID:{' '}
                              <span className="font-mono font-bold">
                                {(inv as any).pending_payment.reference_code || (inv as any).pending_payment.transaction_id}
                              </span>{' '}
                              • {(inv as any).pending_payment.payer_mobile}
                            </div>
                          )}
                        </td>
                        <td className="p-3.5 font-medium">{inv.month}</td>
                        <td className="p-3.5 text-right font-mono font-semibold text-slate-700 dark:text-slate-300">
                          <div>৳{(inv.total_amount || 0).toLocaleString()}</div>
                          {waiverAmt > 0 && (
                            <span className="text-[10px] text-amber-600 font-normal block">
                              ছাড়: -৳{waiverAmt.toLocaleString()}
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          ৳{(inv.paid_amount || 0).toLocaleString()}
                        </td>
                        <td className="p-3.5 text-right font-mono font-bold">
                          {dueAmt > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400">৳{dueAmt.toLocaleString()}</span>
                          ) : (
                            <span className="text-slate-400 font-normal">৳০</span>
                          )}
                        </td>
                        <td className="p-3.5 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                            {inv.payment_method || (inv.status === 'Unpaid' && Number(inv.paid_amount || 0) <= 0 ? '—' : 'Cash')}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                              {badge.label}
                            </span>
                            {!cancelled && isPendingVerification(inv) && (
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500 text-white shadow-2xs">
                                যাচাইাধীন
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {hasWriteAuthority && !cancelled && isPendingVerification(inv) && (
                              <>
                                <button
                                  disabled={verifyingInvoiceId === inv.id}
                                  onClick={() => handleVerifyOnlinePayment(inv, 'approve')}
                                  className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs cursor-pointer transition-all disabled:opacity-50"
                                  title="পেমেন্ট যাচাই ও অনুমোদন করুন"
                                >
                                  <CheckCircle2 className="w-3 h-3" />
                                  <span>{verifyingInvoiceId === inv.id ? 'যাচাই হচ্ছে...' : 'অনুমোদন'}</span>
                                </button>
                                {verifyStudentPayment && (
                                  <button
                                    disabled={verifyingInvoiceId === inv.id}
                                    onClick={() => {
                                      setTargetRejectInvoice(inv);
                                      setRejectReason('');
                                    }}
                                    className="px-2 py-1 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold text-[10px] flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                                    title="অনলাইন পেমেন্ট দাবি প্রত্যাখ্যান করুন"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </>
                            )}
                            {hasWriteAuthority && !cancelled && !isPendingVerification(inv) && dueAmt > 0 && (
                              <button
                                onClick={() => handleStartCollectDue(inv)}
                                className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[10px] flex items-center gap-1 shadow-2xs cursor-pointer transition-all"
                                title="বকেয়া ফি আদায় করুন"
                              >
                                <CreditCard className="w-3 h-3" />
                                <span>আদায়</span>
                              </button>
                            )}
                            {hasWriteAuthority && !cancelled && !isPendingVerification(inv) && dueAmt > 0 && (
                              <button
                                onClick={() => setQrModalInvoice(inv)}
                                className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-700 cursor-pointer"
                                title="বাংলা কিউআর প্রদর্শন"
                              >
                                <QrCode className="w-4 h-4" />
                              </button>
                            )}
                            <button
                              onClick={() => handleOpenReceipt(inv)}
                              className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                              title="রশিদ প্রিন্ট"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            {hasWriteAuthority && !cancelled && (
                              <button
                                onClick={() => handleOpenCancelModal(inv)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                title={
                                  Number(inv.paid_amount || 0) > 0
                                    ? 'রশিদ রিফান্ড ও বাতিল করুন (অডিট সংরক্ষিত)'
                                    : 'ইনভয়েস বাতিল করুন (অডিট সংরক্ষিত)'
                                }
                              >
                                {Number(inv.paid_amount || 0) > 0 ? (
                                  <RotateCcw className="w-4 h-4" />
                                ) : (
                                  <Ban className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Smart Pagination Footer for Invoices */}
            <div className="p-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                <span>প্রদর্শিত রশিদ:</span>
                <select
                  value={invoicePageSize}
                  onChange={(e) => {
                    setInvoicePageSize(Number(e.target.value) as 25 | 50 | 100);
                    setInvoicePage(1);
                  }}
                  className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold text-slate-800 dark:text-slate-200"
                >
                  <option value={25}>২৫ টি / পেজ</option>
                  <option value={50}>৫০ টি / পেজ</option>
                  <option value={100}>১০০ টি / পেজ</option>
                </select>
                <span className="font-mono">(মোট {filteredInvoices.length} টি রশিদ)</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setInvoicePage((p) => Math.max(1, Math.min(p, totalPages) - 1))}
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
                  onClick={() => setInvoicePage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold disabled:opacity-40 cursor-pointer"
                >
                  পরবর্তী
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Immutable Audit Safe Cancel / Refund Modal */}
      {targetCancelInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-4 bg-rose-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-200" />
                <span>
                  {Number(targetCancelInvoice.paid_amount || 0) > 0
                    ? 'রশিদ রিফান্ড ও বাতিল নিশ্চিতকরণ'
                    : 'বকেয়া ইনভয়েস বাতিল নিশ্চিতকরণ'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setTargetCancelInvoice(null)}
                className="p-1 rounded-lg text-rose-100 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmCancelOrRefund} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">রশিদ নম্বর:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {targetCancelInvoice.invoice_no}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">শিক্ষার্থী:</span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {targetCancelInvoice.student_name}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">আদায়কৃত টাকা:</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                    ৳{(targetCancelInvoice.paid_amount || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] leading-relaxed">
                <strong>অডিট সুরক্ষা নীতি:</strong> আর্থিক রেকর্ড স্থায়ীভাবে মুছে ফেলা হয় না।{' '}
                {Number(targetCancelInvoice.paid_amount || 0) > 0
                  ? `এই রশিদটি "রিফান্ডকৃত (Refunded)" হিসেবে চিহ্নিত হবে, ক্যাশবুকে স্বয়ংক্রিয়ভাবে ৳${(targetCancelInvoice.paid_amount || 0).toLocaleString()}-এর বিপরীত (Contra) ভাউচার যুক্ত হবে এবং ডিজিটাল রিসিটটি প্রত্যাহৃত (Revoked) হবে।`
                  : 'এই বকেয়া ইনভয়েসটি "বাতিলকৃত (Cancelled)" হিসেবে সংরক্ষিত থাকবে এবং বকেয়া তালিকা থেকে বাদ যাবে।'}
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  বাতিল / রিফান্ডের সুনির্দিষ্ট কারণ *
                </label>
                <textarea
                  rows={2}
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="যেমন: ভুলবশত ডুপ্লিকেট রশিদ তৈরি হয়েছে / অভিভাবকের আবেদনে ফি ফেরত..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-rose-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTargetCancelInvoice(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
                >
                  ফিরে যান
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  {Number(targetCancelInvoice.paid_amount || 0) > 0
                    ? 'রিফান্ড নিশ্চিত করুন'
                    : 'বাতিল নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reject Online Payment Reason Modal */}
      {targetRejectInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-4 bg-rose-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-200" />
                <span>অনলাইন পেমেন্ট আবেদন প্রত্যাখ্যান</span>
              </h3>
              <button
                type="button"
                onClick={() => setTargetRejectInvoice(null)}
                className="p-1 rounded-lg text-rose-100 hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRejectOnlinePayment} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">রশিদ নম্বর:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{targetRejectInvoice.invoice_no}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">শিক্ষার্থী:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{targetRejectInvoice.student_name}</span>
                </div>
                {(targetRejectInvoice as any).pending_payment && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">জমাকৃত TrxID:</span>
                    <span className="font-mono font-bold text-amber-700 dark:text-amber-300">
                      {(targetRejectInvoice as any).pending_payment.reference_code ||
                        (targetRejectInvoice as any).pending_payment.transaction_id}
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  প্রত্যাখ্যানের কারণ (শিক্ষার্থী/অভিভাবক পোর্টালে প্রদর্শিত হবে) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="যেমন: TrxID ব্যাংক স্টেটমেন্টে পাওয়া যায়নি / টাকার অংকে অমিল রয়েছে..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-rose-600 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setTargetRejectInvoice(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
                >
                  ফিরে যান
                </button>
                <button
                  type="submit"
                  disabled={Boolean(verifyingInvoiceId)}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer disabled:opacity-50"
                >
                  {verifyingInvoiceId ? 'প্রসেস হচ্ছে...' : 'প্রত্যাখ্যান নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
