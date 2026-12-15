import React, { useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useFinance } from '../../context/FinanceContext';
import { useAcademic } from '../../context/AcademicContext';
import {
  CircleDollarSign,
  Receipt,
  QrCode,
  TrendingUp,
  CreditCard,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  FileText,
  DollarSign,
  ChevronRight,
  Plus,
  X,
  Printer,
} from 'lucide-react';
import {
  getInvoiceDueAmount,
  isInvoiceCancelledOrRefunded,
  isInvoicePendingVerification,
} from '../portals/fee-finance/feeFinanceHelpers';

export const AccountantDashboardView: React.FC = () => {
  const { setCurrentView, showToast, institution, getInstitutionPaymentGateways } = useERP();
  const { invoices = [], payrollRecords = [], collectFeePayment } = useFinance();

  const [collectModalInvoice, setCollectModalInvoice] = useState<any>(null);
  const [payMethod, setPayMethod] = useState<'Cash' | 'bKash' | 'Nagad' | 'BanglaQR'>('Cash');
  const [payAmount, setPayAmount] = useState<number>(0);

  const todayStr = new Date().toISOString().split('T')[0];

  // Financial calculations (exclude Cancelled / Refunded)
  const todayInvoices = invoices.filter(
    (i) => !isInvoiceCancelledOrRefunded(i) && i.payment_date === todayStr && (i.paid_amount || 0) > 0
  );
  const todayCollected = todayInvoices.reduce((sum, inv) => sum + (Number(inv.paid_amount) || 0), 0);

  const instGateways = getInstitutionPaymentGateways ? getInstitutionPaymentGateways(institution?.id) : [];
  const activeGatewayCount = instGateways.filter((g: any) => g.is_enabled !== false).length;

  const pendingDueInvoices = invoices.filter(
    (i) => !isInvoiceCancelledOrRefunded(i) && i.status !== 'Paid' && getInvoiceDueAmount(i) > 0
  );
  const totalDueAmount = pendingDueInvoices.reduce((sum, inv) => sum + getInvoiceDueAmount(inv), 0);

  const pendingPayroll = payrollRecords.filter((p) => p.status === 'Pending' || p.status === 'Draft');

  const handleOpenCollectModal = (inv: any) => {
    const due = getInvoiceDueAmount(inv);
    if (due <= 0) {
      showToast('এই ইনভয়েসে কোনো বকেয়া অবশিষ্ট নেই।', 'info');
      return;
    }
    setCollectModalInvoice(inv);
    setPayAmount(due);
    setPayMethod('Cash');
  };

  const handleConfirmCollection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectModalInvoice) return;

    const maxDue = getInvoiceDueAmount(collectModalInvoice);
    const numericPayAmount = Number(payAmount);
    if (!Number.isFinite(numericPayAmount) || numericPayAmount <= 0) {
      showToast('অনুগ্রহ করে সঠিক টাকার পরিমাণ লিখুন।', 'warning');
      return;
    }
    if (numericPayAmount > maxDue) {
      showToast(`আদায়ের পরিমাণ অবশিষ্ট বকেয়া (৳${maxDue.toLocaleString('en-IN')})-এর চেয়ে বেশি হতে পারবে না।`, 'warning');
      return;
    }

    const updated = collectFeePayment(collectModalInvoice.id, numericPayAmount, payMethod);
    if (updated) {
      setCollectModalInvoice(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. FINANCIAL KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setCurrentView('fees')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-emerald-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CircleDollarSign className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">আজকের ফি আদায়</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              ৳{todayCollected.toLocaleString('en-IN')}
            </p>
            <div className="text-[11px] text-emerald-600 flex items-center gap-1 mt-1">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>ক্যাশ ও ডিজিটাল পেমেন্ট</span>
            </div>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('fees')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-amber-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-amber-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">চলতি মোট বকেয়া</p>
            <p className="text-2xl font-black text-amber-600 dark:text-amber-400 tabular-nums mt-0.5">
              ৳{totalDueAmount.toLocaleString('en-IN')}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">{pendingDueInvoices.length} জন শিক্ষার্থীর ফি বাকি</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('bangla_qr')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-teal-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-teal-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">বাংলা কিউআর ও অনলাইন</p>
            <p className="text-2xl font-black text-teal-600 dark:text-teal-400 tabular-nums mt-0.5">
              {activeGatewayCount > 0 ? `${activeGatewayCount} টি সক্রিয়` : 'সক্রিয়'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">বিকাশ, নগদ, উপায় ও ব্যাংক কিউআর</p>
          </div>
        </div>

        <div
          onClick={() => setCurrentView('payroll')}
          className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-purple-500 transition-all shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-purple-600 transition-colors" />
          </div>
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">বেতন বিল (Payroll)</p>
            <p className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-0.5">
              {pendingPayroll.length > 0 ? `${pendingPayroll.length} টি বাকি` : 'বিতরণকৃত'}
            </p>
            <p className="text-[11px] text-slate-500 mt-1">শিক্ষক ও কর্মচারীদের মাসিক বেতন</p>
          </div>
        </div>
      </div>

      {/* 2. RECENT DUE INVOICES & QUICK FEE COLLECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-600" />
                <span>বকেয়া ফি কালেকশন কিউ ও রশিদ প্রিন্ট</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">যেসব শিক্ষার্থীর ফি চলতি মাসে বকেয়া রয়েছে</p>
            </div>
            <button
              onClick={() => setCurrentView('fees')}
              className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center gap-1 cursor-pointer"
            >
              <span>সকল রশিদ</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-700/60 mt-2">
            {pendingDueInvoices.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                বর্তমানে কোনো বকেয়া ইনভয়েস নেই।
              </div>
            ) : (
              pendingDueInvoices.slice(0, 5).map((inv) => {
                const invDue = getInvoiceDueAmount(inv);
                const isPendingVer = isInvoicePendingVerification(inv);
                return (
                <div
                  key={inv.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 flex items-center justify-center font-bold text-xs shrink-0">
                      ৳
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                          {inv.student_name}
                        </h3>
                        {isPendingVer && (
                          <span className="px-1.5 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                            অনলাইন যাচাইাধীন
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        ইনভয়েস: {inv.invoice_no} · মাস: {inv.month} · বকেয়া: ৳{invDue.toLocaleString('en-IN')}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleOpenCollectModal(inv)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                    >
                      <CircleDollarSign className="w-3.5 h-3.5" />
                      <span>ফি আদায় করুন</span>
                    </button>
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>

        {/* Quick Finance Actions */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-700">
              <CircleDollarSign className="w-4 h-4 text-emerald-600" />
              <span>ক্যাশ কাউন্টার দ্রুত সেবা</span>
            </h2>

            <div className="space-y-2.5 mt-3">
              <button
                onClick={() => setCurrentView('fees')}
                className="w-full text-left p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 hover:border-emerald-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    নতুন ফি আদায় ও রশিদ তৈরি
                  </div>
                  <div className="text-[11px] text-emerald-700/70 dark:text-emerald-400 mt-0.5">
                    রোল দিয়ে স্বয়ংক্রিয় ফি ড্র
                  </div>
                </div>
                <Plus className="w-4 h-4 text-emerald-600 group-hover:scale-125 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('bangla_qr')}
                className="w-full text-left p-3 rounded-2xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/40 hover:border-teal-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-teal-900 dark:text-teal-300">
                    বাংলা কিউআর স্ক্যান পোর্টাল
                  </div>
                  <div className="text-[11px] text-teal-700/70 dark:text-teal-400 mt-0.5">
                    বিকাশ/ব্যাংক কিউআর তৈরি ও হিসেব
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-teal-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('accounting')}
                className="w-full text-left p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 hover:border-slate-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-300">
                    দৈনিক খরচের ভাউচার এন্ট্রি
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    বাজার খরচ, মেরামত ও বিল
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-600 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={() => setCurrentView('payroll')}
                className="w-full text-left p-3 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/40 hover:border-purple-400 transition-all group flex items-center justify-between cursor-pointer"
              >
                <div>
                  <div className="text-xs font-bold text-purple-900 dark:text-purple-300">
                    মাসিক বেতন বিতরণ ও পে-স্লিপ
                  </div>
                  <div className="text-[11px] text-purple-700/70 dark:text-purple-400 mt-0.5">
                    শিক্ষক ও স্টাফ বেতন শিট
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-purple-600 group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* QUICK FEE COLLECTION MODAL */}
      {collectModalInvoice && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
          onClick={() => setCollectModalInvoice(null)}
        >
          <div
            className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 max-w-md w-full max-h-[90dvh] overflow-y-auto my-auto p-6 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setCollectModalInvoice(null)}
              className="absolute right-4 top-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold">
                ৳
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ফি আদায় ও মানি রিসিট প্রস্তুত
                </h3>
                <p className="text-xs text-slate-500">
                  শিক্ষার্থী: {collectModalInvoice.student_name}
                </p>
              </div>
            </div>

            <form onSubmit={handleConfirmCollection} className="space-y-4">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                <div className="flex justify-between text-slate-500">
                  <span>ইনভয়েস নম্বর:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{collectModalInvoice.invoice_no}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>মাসের নাম:</span>
                  <span className="font-bold text-slate-900 dark:text-white">{collectModalInvoice.month}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>মোট বকেয়া:</span>
                  <span className="font-black text-amber-600">
                    ৳{getInvoiceDueAmount(collectModalInvoice).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {isInvoicePendingVerification(collectModalInvoice) && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-[11px] text-amber-900 dark:text-amber-200 font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    এই রশিদে অভিভাবকের অনলাইন পেমেন্ট
                    {collectModalInvoice.pending_payment?.transaction_id
                      ? ` (TrxID: ${collectModalInvoice.pending_payment.transaction_id})`
                      : ''}{' '}
                    যাচাইাধীন আছে। নগদ আদায়ের আগে "ফি ও লেজার" ট্যাবে যাচাই করুন।
                  </span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  পরিশোধের মাধ্যম
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'Cash', label: 'Cash' },
                      { id: 'bKash', label: 'bKash' },
                      { id: 'Nagad', label: 'Nagad' },
                      { id: 'BanglaQR', label: 'Bangla QR' },
                    ] as const
                  ).map((method) => (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPayMethod(method.id)}
                      className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        payMethod === method.id
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  আদায়কৃত টাকার পরিমাণ (৳)
                </label>
                <input
                  type="number"
                  min={1}
                  max={getInvoiceDueAmount(collectModalInvoice)}
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-black tabular-nums"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setCollectModalInvoice(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-emerald-900/30 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>আদায় নিশ্চিত ও রিসিট তৈরি</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
