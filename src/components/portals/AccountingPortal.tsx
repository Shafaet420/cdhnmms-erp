import React, { useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useFinance } from '../../context/FinanceContext';
import { AccountingTransaction } from '../../types';
import { AlertTriangle, Receipt, TrendingDown, TrendingUp, Wallet, X } from 'lucide-react';
import { exportAccountingCSV, exportAccountingPDF } from './accounting/accountingHelpers';
import { AccountingVoucherEntryForm, NewVoucherState } from './accounting/AccountingVoucherEntryForm';
import { AccountingVouchersTable } from './accounting/AccountingVouchersTable';
import { AccountingBalanceSheetTab } from './accounting/AccountingBalanceSheetTab';
import { AccountingVoucherModal } from './accounting/AccountingVoucherModal';
import { hasFinanceWriteAuthority } from '../../utils/deletePermissions';
import { ActionSubmitButton, useSubmitLock } from '../common/SubmitActionControls';

export const AccountingPortal: React.FC = () => {
  const { showToast, institution, activeInstitutionId, currentUserDetails, currentUserRole, currentUserRoles } = useERP();
  const { transactions, addTransaction, reverseTransaction } = useFinance();
  const canWriteFinance = hasFinanceWriteAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId,
  });
  const isMadrasa =
    !institution.category ||
    ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(
      institution.category
    );
  const [activeTab, setActiveTab] = useState<'vouchers' | 'reports'>('vouchers');
  const [voucherType, setVoucherType] = useState<'income' | 'expense'>('expense');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'Income' | 'Expense'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'this_month' | 'custom'>('all');
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [selectedVoucherForView, setSelectedVoucherForView] = useState<AccountingTransaction | null>(null);
  const [targetReverseVoucher, setTargetReverseVoucher] = useState<AccountingTransaction | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const [newVoucher, setNewVoucher] = useState<NewVoucherState>({
    head: '',
    amount: '',
    description: '',
    by: '',
    payment_method: 'Cash',
    date: new Date().toISOString().split('T')[0],
  });

  const { isSubmitting: isSavingVoucher, runWithLock: runVoucherLock } = useSubmitLock();
  const { isSubmitting: isReversingVoucher, runWithLock: runReverseLock } = useSubmitLock();

  const handleAddVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingVoucher) return;
    const amt = Number(newVoucher.amount);
    if (!newVoucher.head.trim()) {
      showToast('হিসাবের খাত প্রদান করুন।', 'warning');
      return;
    }
    if (isNaN(amt) || amt <= 0) {
      showToast('ভাউচারের পরিমাণ একটি সঠিক ধনাত্মক সংখ্যা হতে হবে।', 'error');
      return;
    }

    await runVoucherLock(async () => {
      const created = await addTransaction({
        institution_id: activeInstitutionId || institution.id || 'inst-001',
        type: voucherType === 'income' ? 'Income' : 'Expense',
        category_head: newVoucher.head.trim(),
        amount: amt,
        date: newVoucher.date || new Date().toISOString().split('T')[0],
        description: newVoucher.description.trim() || newVoucher.head.trim(),
        payment_method: newVoucher.payment_method || 'Cash',
        handled_by: newVoucher.by.trim() || currentUserDetails?.name || 'হিসাবরক্ষণ শাখা',
      });

      if (created) {
        setNewVoucher({
          head: '',
          amount: '',
          description: '',
          by: '',
          payment_method: 'Cash',
          date: new Date().toISOString().split('T')[0],
        });
      }
    });
  };

  const handleReverseRequest = (v: AccountingTransaction) => {
    if (!canWriteFinance) {
      showToast('অননুমোদিত: বিপরীত (Contra) ভাউচার তৈরি করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    setTargetReverseVoucher(v);
    setReverseReason('');
  };

  const handleConfirmReverse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReversingVoucher || !targetReverseVoucher) return;
    if (!reverseReason.trim()) {
      showToast('ভাউচার রিভার্সালের সুনির্দিষ্ট কারণ লিখুন।', 'error');
      return;
    }
    await runReverseLock(async () => {
      const created = await reverseTransaction(targetReverseVoucher.id, reverseReason.trim());
      if (created) {
        setTargetReverseVoucher(null);
        setReverseReason('');
      }
    });
  };

  const currentInstId = activeInstitutionId || institution.id || 'inst-001';
  const instTransactions = transactions.filter(
    (t) => t.institution_id === currentInstId || (!t.institution_id && currentInstId === 'inst-001')
  );
  const reversedVoucherNos = new Set<string>(
    instTransactions
      .map((t) => String((t as any).reversed_voucher_no || '').trim())
      .filter(Boolean)
  );

  const todayStr = new Date().toISOString().split('T')[0];
  const currentMonthStr = todayStr.slice(0, 7);

  const filteredTransactions = instTransactions.filter((v) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesFilter = filterType === 'all' || v.type === filterType;
    if (!matchesFilter) return false;

    const txDate = String(v.date || '').slice(0, 10);
    if (dateFilter === 'today' && txDate !== todayStr) return false;
    if (dateFilter === 'this_month' && !txDate.startsWith(currentMonthStr)) return false;
    if (dateFilter === 'custom') {
      if ((customStartDate || customEndDate) && !txDate) return false;
      if (customStartDate && txDate < customStartDate) return false;
      if (customEndDate && txDate > customEndDate) return false;
    }

    if (!q) return true;
    const vNo = (v.voucher_no || v.id || '').toLowerCase();
    const head = (v.category_head || v.head || '').toLowerCase();
    const desc = (v.description || '').toLowerCase();
    const by = (v.handled_by || '').toLowerCase();
    const method = (v.payment_method || '').toLowerCase();
    const refInv = (v.reference_invoice_no || '').toLowerCase();
    const sid = (v.student_id || '').toLowerCase();
    return (
      vNo.includes(q) ||
      head.includes(q) ||
      desc.includes(q) ||
      by.includes(q) ||
      method.includes(q) ||
      refInv.includes(q) ||
      sid.includes(q)
    );
  });

  const totalIncome = filteredTransactions
    .filter((v) => v.type === 'Income')
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const totalExpense = filteredTransactions
    .filter((v) => v.type === 'Expense')
    .reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const balance = totalIncome - totalExpense;

  const handleExportCSV = () => exportAccountingCSV(filteredTransactions, showToast);
  const handleExportPDF = () =>
    exportAccountingPDF(
      filteredTransactions,
      institution.name_bn || institution.name_en,
      totalIncome,
      totalExpense,
      balance,
      showToast
    );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Receipt className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              হিসাবরক্ষণ ও ভাউচার ব্যবস্থাপনা (Accounting & Vouchers)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            দৈনন্দিন আয়-ব্যয়ের হিসাব, ভাউচার এন্ট্রি এবং ক্যাশ-বুক ট্র্যাকিং
          </p>
        </div>
        <div className="flex p-1 bg-slate-100 dark:bg-slate-700 rounded-xl">
          <button
            onClick={() => setActiveTab('vouchers')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'vouchers'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            ভাউচার এন্ট্রি
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            লেজার ও ব্যালেন্স শিট
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-emerald-50 dark:bg-emerald-950/40 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-4 shadow-2xs">
          <div className="p-3 bg-emerald-100 dark:bg-emerald-900 rounded-xl text-emerald-700 dark:text-emerald-300">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">মোট আয় (Income)</span>
            <p className="text-xl font-extrabold text-emerald-900 dark:text-emerald-200 mt-0.5 font-mono">৳{totalIncome.toLocaleString()}</p>
          </div>
        </div>
        <div className="bg-rose-50 dark:bg-rose-950/40 p-5 rounded-2xl border border-rose-200 dark:border-rose-800 flex items-center gap-4 shadow-2xs">
          <div className="p-3 bg-rose-100 dark:bg-rose-900 rounded-xl text-rose-700 dark:text-rose-300">
            <TrendingDown className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-rose-700 dark:text-rose-400 uppercase">মোট ব্যয় (Expense)</span>
            <p className="text-xl font-extrabold text-rose-900 dark:text-rose-200 mt-0.5 font-mono">৳{totalExpense.toLocaleString()}</p>
          </div>
        </div>
        <div className="bg-indigo-50 dark:bg-indigo-950/40 p-5 rounded-2xl border border-indigo-200 dark:border-indigo-800 flex items-center gap-4 shadow-2xs">
          <div className="p-3 bg-indigo-100 dark:bg-indigo-900 rounded-xl text-indigo-700 dark:text-indigo-300">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-400 uppercase">বর্তমান স্থিতি (Balance)</span>
            <p className="text-xl font-extrabold text-indigo-900 dark:text-indigo-200 mt-0.5 font-mono">৳{balance.toLocaleString()}</p>
          </div>
        </div>
      </div>

      {activeTab === 'vouchers' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {canWriteFinance && (
            <AccountingVoucherEntryForm
              isMadrasa={isMadrasa}
              voucherType={voucherType}
              setVoucherType={setVoucherType}
              newVoucher={newVoucher}
              setNewVoucher={setNewVoucher}
              onSubmit={handleAddVoucher}
              isSubmitting={isSavingVoucher}
            />
          )}
          <AccountingVouchersTable
            filteredTransactions={filteredTransactions}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            filterType={filterType}
            setFilterType={setFilterType}
            dateFilter={dateFilter}
            setDateFilter={setDateFilter}
            customStartDate={customStartDate}
            setCustomStartDate={setCustomStartDate}
            customEndDate={customEndDate}
            setCustomEndDate={setCustomEndDate}
            onExportCSV={handleExportCSV}
            onExportPDF={handleExportPDF}
            onSelectVoucher={setSelectedVoucherForView}
            onDeleteVoucher={canWriteFinance ? handleReverseRequest : undefined}
            reversedVoucherNos={reversedVoucherNos}
          />
        </div>
      )}

      {activeTab === 'reports' && (
        <AccountingBalanceSheetTab
          currentInstId={currentInstId}
          filteredTransactions={filteredTransactions}
          totalIncome={totalIncome}
          totalExpense={totalExpense}
          balance={balance}
          dateFilter={dateFilter}
          setDateFilter={setDateFilter}
          customStartDate={customStartDate}
          setCustomStartDate={setCustomStartDate}
          customEndDate={customEndDate}
          setCustomEndDate={setCustomEndDate}
          onExportPDF={handleExportPDF}
          onExportCSV={handleExportCSV}
        />
      )}

      {selectedVoucherForView && (
        <AccountingVoucherModal
          voucher={selectedVoucherForView}
          institution={institution}
          onClose={() => setSelectedVoucherForView(null)}
        />
      )}

      {targetReverseVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="p-4 bg-amber-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-200" />
                <span>অডিট-সুরক্ষিত বিপরীত (Contra) ভাউচার</span>
              </h3>
              <button
                type="button"
                disabled={isReversingVoucher}
                onClick={() => setTargetReverseVoucher(null)}
                className="p-1 rounded-lg text-amber-100 hover:bg-white/10 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form noValidate onSubmit={handleConfirmReverse} className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">মূল ভাউচার নং:</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {targetReverseVoucher.voucher_no || targetReverseVoucher.id}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">পরিমাণ:</span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                    ৳{(Number(targetReverseVoucher.amount) || 0).toLocaleString()}
                  </span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-[11px] leading-relaxed">
                <strong>অপরিবর্তনীয় অডিট নীতি:</strong> হিসাবের স্বচ্ছতা রক্ষায় ক্যাশবুকের কোনো ভাউচার স্থায়ীভাবে মুছে ফেলা হয় না। পরিবর্তে এর বিপরীতে সমপরিমাণ একটি Contra/সংশোধনী ভাউচার স্বয়ংক্রিয়ভাবে যুক্ত হবে।
              </div>
              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  রিভার্সালের কারণ *
                </label>
                <textarea
                  rows={2}
                  required
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  placeholder="যেমন: ভুল অঙ্ক বা ডুপ্লিকেট এন্ট্রি সংশোধন..."
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isReversingVoucher}
                  onClick={() => setTargetReverseVoucher(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <ActionSubmitButton
                  isSubmitting={isReversingVoucher}
                  label="Contra ভাউচার যুক্ত করুন"
                  loadingLabel="সংরক্ষণ হচ্ছে..."
                  className="px-4 py-2 rounded-xl bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer"
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountingPortal;
