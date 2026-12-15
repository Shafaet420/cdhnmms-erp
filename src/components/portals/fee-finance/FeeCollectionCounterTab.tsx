import React from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CreditCard,
  Gift,
  PhoneCall,
  Plus,
  Printer,
  QrCode,
  Tag,
} from 'lucide-react';
import { FeeInvoice, FeeStructure } from '../../../types';
import { toDialablePhoneNumber } from '../../../utils/phoneUtils';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';
import {
  PaymentMethodType,
  getInvoiceDueAmount,
  isInvoicePendingVerification,
} from './feeFinanceHelpers';

interface FeeCollectionCounterTabProps {
  institution: any;
  classes: any[];
  institutionStudents: any[];
  currentStudent: any;
  currentClassObj: any;
  eligibleFeeStructures: FeeStructure[];
  existingMonthInvoices: FeeInvoice[];
  selectedStudentId: string;
  setSelectedStudentId: (id: string) => void;
  selectedMonth: string;
  setSelectedMonth: (month: string) => void;
  dynamicFeeMonths: string[];
  sessionYearEn: number;
  selectedFeeHeadIds: string[];
  toggleFeeHeadSelection: (id: string) => void;
  paymentMethod: PaymentMethodType;
  setPaymentMethod: (method: PaymentMethodType) => void;
  discountAmount: number;
  setDiscountAmount: (val: number) => void;
  paidAmount: number;
  setPaidAmount: (val: number) => void;
  selectedGrossTotal: number;
  isSubmittingPayment: boolean;
  handleCollect: (e: React.FormEvent) => void;
  setQrModalInvoice: (inv: FeeInvoice | null) => void;
  handleOpenScholarshipModal: (student: any) => void;
  handleStartCollectDue: (inv: FeeInvoice) => void;
  handleOpenReceipt: (inv: FeeInvoice) => void;
  onNavigateStructures: () => void;
  hasWriteAuthority?: boolean;
}

export const FeeCollectionCounterTab: React.FC<FeeCollectionCounterTabProps> = ({
  institution,
  classes,
  institutionStudents,
  currentStudent,
  currentClassObj,
  eligibleFeeStructures,
  existingMonthInvoices,
  selectedStudentId,
  setSelectedStudentId,
  selectedMonth,
  setSelectedMonth,
  dynamicFeeMonths,
  sessionYearEn,
  selectedFeeHeadIds,
  toggleFeeHeadSelection,
  paymentMethod,
  setPaymentMethod,
  discountAmount,
  setDiscountAmount,
  paidAmount,
  setPaidAmount,
  selectedGrossTotal,
  isSubmittingPayment,
  handleCollect,
  setQrModalInvoice,
  handleOpenScholarshipModal,
  handleStartCollectDue,
  handleOpenReceipt,
  onNavigateStructures,
  hasWriteAuthority = true,
}) => {
  const maxPayable = Math.max(0, selectedGrossTotal - discountAmount);
  const remainingDue = Math.max(0, maxPayable - paidAmount);
  const guardianPhone = currentStudent?.guardian_mobile || currentStudent?.mobile || '';
  const dialablePhone = guardianPhone ? toDialablePhoneNumber(guardianPhone) : '';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Form */}
      <div className="lg:col-span-2 bg-white dark:bg-slate-800 p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs">
        <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2 mb-4 pb-2 border-b">
          <CreditCard className="w-4 h-4 text-emerald-600" />
          <span>১-ক্লিক ফি আদায় ফরম (Instant Cashier Counter)</span>
        </h3>

        {institutionStudents.length === 0 ? (
          <div className="p-8 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500">
            এই প্রতিষ্ঠানে এখনো কোনো নিবন্ধিত শিক্ষার্থী পাওয়া যায়নি। ফি আদায়ের আগে শিক্ষার্থী যুক্ত করুন।
          </div>
        ) : (
          <form onSubmit={handleCollect} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">শিক্ষার্থী নির্বাচন করুন *</label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  {institutionStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name_bn} (রোল: {s.roll_no} | {s.student_id}){' '}
                      {s.discount_type && s.discount_type !== 'None'
                        ? `[★ ${s.discount_type === 'Percentage' ? `${s.scholarship_percentage}% ছাড়` : `৳${s.discount_amount} ছাড়`}]`
                        : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1">ফি এর মাস *</label>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-semibold"
                >
                  {dynamicFeeMonths.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Duplicate Month / Existing Invoice Guard Banner */}
            {existingMonthInvoices.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2">
                <div className="flex items-start gap-2 text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-xs">
                      সতর্কতা: {currentStudent?.name_bn}-এর "{selectedMonth}" মাসের {existingMonthInvoices.length} টি সক্রিয় ইনভয়েস ইতিমধ্যে রয়েছে
                    </p>
                    <p className="text-[11px] text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                      ডাবল বিলিং এড়াতে নিচের রশিদটি যাচাই করুন। বকেয়া থাকলে সরাসরি বকেয়া আদায় করুন অথবা ভিন্ন ফি খাত (যেমন: পরীক্ষা/অনুষ্ঠান ফি) হলে তবেই নতুন রশিদ তৈরি করুন।
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5 pt-1">
                  {existingMonthInvoices.map((inv) => {
                    const invDue = getInvoiceDueAmount(inv);
                    const isPendingVer = isInvoicePendingVerification(inv);
                    return (
                      <div
                        key={inv.id}
                        className="px-2.5 py-1.5 rounded-lg bg-white/80 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-900/60 text-[11px] space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                              {inv.invoice_no}
                            </span>
                            <span
                              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                inv.status === 'Paid'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : isPendingVer
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                  : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                              }`}
                            >
                              {inv.status === 'Paid'
                                ? 'পরিশোধিত'
                                : isPendingVer
                                ? 'অনলাইন পেমেন্ট যাচাইাধীন'
                                : `বকেয়া ৳${invDue.toLocaleString()}`}
                            </span>
                            <span className="text-slate-500">
                              আদায়: ৳{(inv.paid_amount || 0).toLocaleString()} / ৳{(inv.total_amount || 0).toLocaleString()}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            {invDue > 0 && hasWriteAuthority && !isPendingVer && (
                              <button
                                type="button"
                                onClick={() => handleStartCollectDue(inv)}
                                className="px-2 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-bold text-[10px] cursor-pointer"
                              >
                                বকেয়া আদায়
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleOpenReceipt(inv)}
                              className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                            >
                              <Printer className="w-3 h-3" />
                              <span>রশিদ</span>
                            </button>
                          </div>
                        </div>
                        {isPendingVer && (
                          <p className="text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                            অভিভাবকের অনলাইন পেমেন্ট
                            {inv.pending_payment?.transaction_id ? ` (TrxID: ${inv.pending_payment.transaction_id})` : ''} যাচাইাধীন আছে — নগদ আদায়ের আগে "রশিদ ও লেজার" ট্যাবে যাচাই করুন।
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Dynamic Fee Heads Selection (Multi-select check) */}
            <div className="p-3.5 bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Tag size={13} className="text-emerald-600" />
                  <span>প্রদেয় ফি খাতসমূহ নির্বাচন করুন (বিভাগ ও শ্রেণি অনুযায়ী):</span>
                </span>
                <span className="text-[10px] text-slate-400">নির্বাচিত: {selectedFeeHeadIds.length} টি</span>
              </div>

              {eligibleFeeStructures.length === 0 ? (
                <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-600 text-center space-y-2">
                  <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    এই শ্রেণির জন্য কোনো সক্রিয় ফি খাত নির্ধারিত নেই
                  </p>
                  <p className="text-[11px] text-slate-500">
                    সঠিক হিসাব নিশ্চিত করতে আগে "ফি চার্ট ও স্কেল" ট্যাবে অন্তত একটি ফি খাত যোগ করুন।
                  </p>
                  <button
                    type="button"
                    onClick={onNavigateStructures}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ফি খাত যুক্ত করুন</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {eligibleFeeStructures.map((f) => {
                    const isSelected = selectedFeeHeadIds.includes(f.id);
                    return (
                      <div
                        key={f.id}
                        onClick={() => toggleFeeHeadSelection(f.id)}
                        className={`p-2.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-400 text-emerald-900 dark:text-emerald-200 shadow-2xs'
                            : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 overflow-hidden">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            readOnly
                            tabIndex={-1}
                            className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer pointer-events-none"
                          />
                          <div className="truncate">
                            <span className="font-bold block truncate">{f.fee_name_bn}</span>
                            <span className="text-[10px] text-slate-400 block font-normal">
                              {f.frequency} • {f.fee_type}
                            </span>
                          </div>
                        </div>
                        <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 shrink-0 ml-2">
                          ৳{f.amount}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold mb-1">পেমেন্ট মেথড</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodType)}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold"
                >
                  <option value="BanglaQR">বাংলা কিউআর (Bangla QR - সর্বজনীন)</option>
                  <option value="Cash">ক্যাশ / নগদ কাউন্টার</option>
                  <option value="bKash">bKash মার্চেন্ট</option>
                  <option value="Nagad">Nagad ওয়ালেট</option>
                  <option value="Bank Transfer">ব্যাংক ডিপোজিট / ট্রান্সফার</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold">বিশেষ ছাড় / স্কলারশিপ</label>
                  {currentStudent?.discount_type && currentStudent.discount_type !== 'None' && (
                    <span className="text-[10px] text-emerald-600 font-bold">★ {currentStudent.discount_type}</span>
                  )}
                </div>
                <input
                  type="number"
                  min={0}
                  max={selectedGrossTotal}
                  value={discountAmount}
                  onChange={(e) => {
                    const val = Math.max(0, Math.min(selectedGrossTotal, Number(e.target.value) || 0));
                    setDiscountAmount(val);
                    const nextMax = Math.max(0, selectedGrossTotal - val);
                    if (paidAmount > nextMax) {
                      setPaidAmount(nextMax);
                    }
                  }}
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-bold text-amber-600"
                />
              </div>

              <div>
                <label className="block font-semibold mb-1">পরিশোধের পরিমাণ (টাকা) *</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={maxPayable}
                  value={paidAmount}
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    const safe = isNaN(raw) ? 0 : Math.max(0, Math.min(maxPayable, raw));
                    setPaidAmount(safe);
                  }}
                  className="w-full p-2.5 rounded-xl border border-emerald-500 bg-emerald-50 dark:bg-emerald-950 font-bold text-sm text-emerald-800 dark:text-emerald-300"
                />
              </div>
            </div>

            {/* Summary Calculation Banner */}
            <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border grid grid-cols-3 text-center">
              <div className="border-r border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[10px]">মোট নির্ধারিত ফি</span>
                <span className="font-bold text-sm text-slate-800 dark:text-slate-200 font-mono">
                  ৳{selectedGrossTotal.toLocaleString()}
                </span>
              </div>
              <div className="border-r border-slate-200 dark:border-slate-700">
                <span className="text-slate-400 block text-[10px]">ছাড় / স্কলারশিপ</span>
                <span className="font-bold text-sm text-amber-600 font-mono">
                  -৳{discountAmount.toLocaleString()}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">অবশিষ্ট বকেয়া</span>
                <span
                  className={`font-bold text-sm font-mono ${
                    remainingDue > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                >
                  ৳{remainingDue.toLocaleString()}
                </span>
              </div>
            </div>

            {!hasWriteAuthority ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold text-center">
                শুধুমাত্র হিসাবরক্ষক বা প্রতিষ্ঠান প্রশাসক ফি আদায় ও নতুন রশিদ ইস্যু করতে পারবেন (রিড-অনলি মোড)।
              </div>
            ) : (
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="submit"
                disabled={!currentStudent || selectedGrossTotal <= 0 || isSubmittingPayment}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isSubmittingPayment
                    ? 'প্রসেস হচ্ছে...'
                    : 'ফি গ্রহণ ও ডিজিটাল মানি রিসিট জেনারেট করুন'}
                </span>
              </button>

              <button
                type="button"
                disabled={!currentStudent || paidAmount <= 0 || selectedGrossTotal <= 0}
                onClick={() => {
                  if (!currentStudent || paidAmount <= 0 || selectedGrossTotal <= 0) return;
                  const chosenHeads = eligibleFeeStructures.filter((f) => selectedFeeHeadIds.includes(f.id));
                  const qrItems =
                    chosenHeads.length > 0
                      ? chosenHeads.map((f) => ({
                          head_id: f.id,
                          head_name: f.fee_name_bn,
                          amount: f.amount,
                        }))
                      : [{ head_id: 'ft-01', head_name: `মাসিক বেতন ও ফি (${selectedMonth})`, amount: selectedGrossTotal }];
                  const previewInvoiceNo = `REC-${sessionYearEn}-${Date.now().toString().slice(-4)}-${Math.random()
                    .toString(36)
                    .substring(2, 4)
                    .toUpperCase()}`;
                  setQrModalInvoice({
                    id: `temp-${Date.now()}`,
                    institution_id: currentStudent.institution_id || institution?.id || 'inst-001',
                    invoice_no: previewInvoiceNo,
                    student_id: currentStudent.student_id,
                    student_name: currentStudent.name_bn,
                    class_id: currentStudent.class_id,
                    roll_no: currentStudent.roll_no,
                    month: selectedMonth,
                    year: sessionYearEn,
                    items: qrItems,
                    total_amount: selectedGrossTotal,
                    waiver_discount: discountAmount > 0 ? discountAmount : undefined,
                    paid_amount: 0,
                    due_amount: Math.min(paidAmount, maxPayable) || paidAmount,
                    payment_method: 'BanglaQR',
                    payment_date: '',
                    status: 'Unpaid',
                    qr_token: `QR-REC-${previewInvoiceNo}-VERIFIED`,
                  });
                }}
                className="px-4 py-3 bg-slate-900 hover:bg-black text-white dark:bg-slate-700 dark:hover:bg-slate-600 font-bold text-xs rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer shrink-0 disabled:opacity-50"
                title="কাউন্টারে অভিভাবককে বাংলা কিউআর কোড দেখান"
              >
                <QrCode className="w-4 h-4 text-emerald-400" />
                <span>বাংলা কিউআর দেখান</span>
              </button>
            </div>
            )}
          </form>
        )}
      </div>

      {/* Student Quick Bio & Scholarship Action */}
      {currentStudent && (
        <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs space-y-3 text-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 pb-3 border-b">
              <EmployeeAvatar
                photoUrl={currentStudent.photo_url}
                gender={currentStudent.gender}
                name={currentStudent.name_bn}
                className="w-12 h-12"
              />
              <div className="flex-1 min-w-0">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white truncate">{currentStudent.name_bn}</h4>
                <p className="text-emerald-700 font-mono text-[10px]">{currentStudent.student_id}</p>
              </div>
            </div>

            <div className="space-y-2 pt-3 text-slate-600 dark:text-slate-300">
              <p>
                শ্রেণি: <strong>{currentClassObj?.name_bn || 'প্রযোজ্য শ্রেণি'}</strong>
              </p>
              <p>
                রোল নম্বর: <strong>{currentStudent.roll_no}</strong>
              </p>
              <p className="flex items-center gap-1.5">
                <span>অভিভাবক ফোন:</span>
                {dialablePhone ? (
                  <a
                    href={`tel:${dialablePhone}`}
                    className="inline-flex items-center gap-1 font-mono font-bold text-emerald-700 dark:text-emerald-400 hover:text-emerald-900 dark:hover:text-emerald-300 underline cursor-pointer"
                    title="মোবাইলের ডায়ালারে কল করতে চাপ দিন"
                  >
                    <PhoneCall className="w-3 h-3 text-emerald-600" />
                    <span>{guardianPhone}</span>
                  </a>
                ) : (
                  <span className="text-rose-500 font-semibold text-[11px]">নম্বর যুক্ত নেই</span>
                )}
              </p>

              {/* Scholarship Status */}
              <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 text-[11px] space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1">
                    <Gift size={13} /> বিশেষ সুবিধা / স্কলারশিপ:
                  </span>
                </div>
                {currentStudent.discount_type && currentStudent.discount_type !== 'None' ? (
                  <p className="text-amber-900 dark:text-amber-200">
                    {currentStudent.discount_type === 'Percentage'
                      ? `${currentStudent.scholarship_percentage}% মেধাভিত্তিক ছাড়`
                      : `৳${currentStudent.discount_amount} নির্ধারিত ছাড়`}
                    {currentStudent.special_waiver_remarks && ` (${currentStudent.special_waiver_remarks})`}
                  </p>
                ) : (
                  <p className="text-slate-500 italic">কোনো ছাড় নির্ধারিত নেই (পূর্ণ ফি প্রদেয়)</p>
                )}

                {hasWriteAuthority && (
                  <button
                    type="button"
                    onClick={() => handleOpenScholarshipModal(currentStudent)}
                    className="mt-1 w-full py-1.5 px-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-[10px] transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Award size={12} />
                    <span>স্কলারশিপ / ছাড় নির্ধারণ বা পরিবর্তন</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="p-3 bg-emerald-50 dark:bg-emerald-950 rounded-xl border border-emerald-200 text-emerald-800 dark:text-emerald-300 text-[11px]">
            <p className="font-bold">ডিজিটাল রিসিট পলিসি:</p>
            <p className="text-[10px] mt-0.5">
              রশিদ তৈরির সাথে সাথে অরিজিনাল কিউআর টোকেন যুক্ত হবে এবং প্রতিটি আদায় ক্যাশবুকে স্বয়ংক্রিয়ভাবে সিঙ্ক হবে।
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
