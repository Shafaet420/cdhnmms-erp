import React from 'react';
import { AlertTriangle, Check, CreditCard, FileText, Printer, X } from 'lucide-react';
import { FeeInvoice } from '../../../types';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { BanglaQRCodeDisplay } from '../../common/BanglaQRCodeDisplay';
import { BanglaQRStandeeModal } from '../../common/BanglaQRStandeeModal';
import { printElement } from '../../../utils/printUtils';
import {
  PaymentMethodType,
  getInvoiceDueAmount,
  isInvoiceCancelled,
} from './feeFinanceHelpers';
import { ActionSubmitButton } from '../../common/SubmitActionControls';

interface FeePaymentReceiptModalsProps {
  institution: any;
  institutions: any[];
  activeInstitutionId?: string;
  classes: any[];
  students: any[];
  getInstitutionPaymentGateways: (instId?: string) => any[];
  collectFeePayment: (...args: any[]) => any;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  qrModalInvoice: FeeInvoice | null;
  setQrModalInvoice: (inv: FeeInvoice | null) => void;
  isStandeeModalOpen: boolean;
  setIsStandeeModalOpen: (open: boolean) => void;
  showReceiptModal: boolean;
  setShowReceiptModal: (show: boolean) => void;
  selectedInvoiceForPrint: FeeInvoice | null;
  setSelectedInvoiceForPrint: (inv: FeeInvoice | null) => void;
  collectingDueInvoice: FeeInvoice | null;
  setCollectingDueInvoice: (inv: FeeInvoice | null) => void;
  duePaymentAmount: number;
  setDuePaymentAmount: (val: number) => void;
  duePaymentMethod: PaymentMethodType;
  setDuePaymentMethod: (method: PaymentMethodType) => void;
  isSubmittingPayment?: boolean;
  hasWriteAuthority?: boolean;
  handleCollectDueSubmit: (e: React.FormEvent) => void;
}

export const FeePaymentReceiptModals: React.FC<FeePaymentReceiptModalsProps> = ({
  institution,
  institutions,
  activeInstitutionId,
  classes,
  students,
  getInstitutionPaymentGateways,
  collectFeePayment,
  showToast,
  qrModalInvoice,
  setQrModalInvoice,
  isStandeeModalOpen,
  setIsStandeeModalOpen,
  showReceiptModal,
  setShowReceiptModal,
  selectedInvoiceForPrint,
  setSelectedInvoiceForPrint,
  collectingDueInvoice,
  setCollectingDueInvoice,
  duePaymentAmount,
  setDuePaymentAmount,
  duePaymentMethod,
  setDuePaymentMethod,
  isSubmittingPayment = false,
  hasWriteAuthority = true,
  handleCollectDueSubmit,
}) => {
  return (
    <>
      {/* Dynamic Invoice Bangla QR Modal */}
      {qrModalInvoice &&
        (() => {
          const invInst = institutions.find((i) => i.id === qrModalInvoice.institution_id) || institution;
          const invGateways = getInstitutionPaymentGateways(qrModalInvoice.institution_id);
          const invBQR = invGateways.find((g) => g.provider === 'BanglaQR');

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
              <div className="w-full max-w-xl my-8">
                <div className="flex justify-end mb-2">
                  <button
                    onClick={() => setQrModalInvoice(null)}
                    className="px-3 py-1.5 rounded-full bg-slate-800 text-white hover:bg-slate-700 text-xs font-bold cursor-pointer"
                  >
                    ✕ বন্ধ করুন
                  </button>
                </div>
                <BanglaQRCodeDisplay
                  amount={
                    getInvoiceDueAmount(qrModalInvoice) > 0
                      ? getInvoiceDueAmount(qrModalInvoice)
                      : Number(qrModalInvoice.paid_amount) || Number(qrModalInvoice.total_amount) || 0
                  }
                  invoiceNo={qrModalInvoice.invoice_no}
                  studentName={qrModalInvoice.student_name}
                  studentRoll={qrModalInvoice.roll_no || '—'}
                  institutionName={invInst.name_bn}
                  institutionId={invInst.id}
                  merchantName={invBQR?.merchant_name_en || invInst.name_en || 'Educational Institution'}
                  merchantId={invBQR?.merchant_id || `BANGLA-QR-${invInst.code || 'INST'}`}
                  terminalId={invBQR?.terminal_id || 'TID-01'}
                  bankName={invBQR?.bank_name}
                  bankAccountNo={invBQR?.bank_account_no}
                  showSimulatePayButton={
                    hasWriteAuthority &&
                    qrModalInvoice.status !== 'Paid' &&
                    getInvoiceDueAmount(qrModalInvoice) > 0
                  }
                  onOpenStandeeModal={() => {
                    setQrModalInvoice(null);
                    setIsStandeeModalOpen(true);
                  }}
                  onPaymentSuccess={(info) => {
                    if (!hasWriteAuthority) {
                      showToast('অননুমোদিত: ফি আদায় করার অনুমতি আপনার নেই।', 'error');
                      return false;
                    }
                    const computedDue = getInvoiceDueAmount(qrModalInvoice);
                    const payAmt =
                      info.amount ||
                      (computedDue > 0 ? computedDue : Number(qrModalInvoice.total_amount) || 0);
                    if (payAmt <= 0) {
                      showToast('পরিশোধের বৈধ টাকার পরিমাণ পাওয়া যায়নি।', 'error');
                      return false;
                    }
                    const isTempCounterQr = String(qrModalInvoice.id || '').startsWith('temp-');
                    const updatedInv = isTempCounterQr
                      ? collectFeePayment({
                          institution_id: qrModalInvoice.institution_id || activeInstitutionId || invInst.id,
                          invoice_no: qrModalInvoice.invoice_no,
                          qr_token: qrModalInvoice.qr_token,
                          student_id: qrModalInvoice.student_id,
                          student_name: qrModalInvoice.student_name,
                          class_id: qrModalInvoice.class_id,
                          roll_no: qrModalInvoice.roll_no,
                          month: qrModalInvoice.month,
                          year: qrModalInvoice.year,
                          items: qrModalInvoice.items,
                          total_amount: qrModalInvoice.total_amount || payAmt,
                          waiver_discount: qrModalInvoice.waiver_discount,
                          discount_amount: qrModalInvoice.waiver_discount || 0,
                          paid_amount: payAmt,
                          payment_method: info.method || 'BanglaQR',
                          transaction_id: info.transactionId,
                          collected_by: 'বাংলা কিউআর কাউন্টার',
                        })
                      : collectFeePayment(
                          qrModalInvoice.id,
                          payAmt,
                          info.method || 'BanglaQR',
                          info.transactionId
                        );
                    if (updatedInv?.id) {
                      setQrModalInvoice(null);
                      setSelectedInvoiceForPrint(updatedInv);
                      setShowReceiptModal(true);
                      return true;
                    }
                    return false;
                  }}
                />
              </div>
            </div>
          );
        })()}

      {/* Standee Modal */}
      <BanglaQRStandeeModal
        isOpen={isStandeeModalOpen}
        onClose={() => setIsStandeeModalOpen(false)}
        institutionId={activeInstitutionId || institution?.id}
      />

      {/* Receipt Modal */}
      {showReceiptModal && selectedInvoiceForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-3xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-3 sm:p-4 bg-emerald-800 text-white flex items-center justify-between gap-2 shrink-0 no-print">
              <h3 className="font-bold text-xs sm:text-base flex items-center gap-2 truncate">
                <FileText className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="truncate">অফিসিয়াল মানি রিসিট (Official Money Receipt)</span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    printElement(
                      (document.querySelector('#printable-receipt-card .print-area') as HTMLElement) ||
                        document.getElementById('printable-receipt-card'),
                      `Receipt-${selectedInvoiceForPrint.invoice_no}`
                    )
                  }
                  className="px-3.5 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer border border-emerald-600"
                >
                  <Printer size={14} />
                  <span>প্রিন্ট / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowReceiptModal(false)}
                  className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div id="printable-receipt-card" className="flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6 bg-white dark:bg-slate-900 space-y-3">
              {isInvoiceCancelled(selectedInvoiceForPrint) && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">
                      এই রশিদটি {selectedInvoiceForPrint.status === 'Refunded' ? 'রিফান্ডকৃত (REFUNDED)' : 'বাতিলকৃত (CANCELLED)'} — কেবল অডিট সংরক্ষণের জন্য প্রদর্শিত
                    </p>
                    {(selectedInvoiceForPrint.refund_reason || selectedInvoiceForPrint.cancel_reason) && (
                      <p className="text-[11px] mt-0.5">
                        কারণ: {selectedInvoiceForPrint.refund_reason || selectedInvoiceForPrint.cancel_reason}
                        {selectedInvoiceForPrint.contra_voucher_no
                          ? ` | রিভার্সাল ভাউচার: ${selectedInvoiceForPrint.contra_voucher_no}`
                          : ''}
                      </p>
                    )}
                  </div>
                </div>
              )}
              {(() => {
                const classObj = classes.find((c) => c.id === selectedInvoiceForPrint.class_id);
                const std = students.find(
                  (s) => s.student_id === selectedInvoiceForPrint.student_id || s.id === selectedInvoiceForPrint.student_id
                );
                return (
                  <DocumentRenderer
                    documentType="Fee Receipt"
                    data={{
                      ...selectedInvoiceForPrint,
                      student_name: std?.name_bn || selectedInvoiceForPrint.student_name,
                      student_id: selectedInvoiceForPrint.student_id,
                      roll_no: std?.roll_no || selectedInvoiceForPrint.roll_no || '—',
                      class_name: classObj?.name_bn || classObj?.name || 'প্রযোজ্য শ্রেণি',
                      father_name: std?.father_name || 'অভিভাবক',
                      payment_date:
                        selectedInvoiceForPrint.payment_date ||
                        (selectedInvoiceForPrint.status === 'Unpaid'
                          ? ''
                          : new Date().toISOString().split('T')[0]),
                      qr_token:
                        selectedInvoiceForPrint.qr_token ||
                        `QR-REC-${selectedInvoiceForPrint.invoice_no}-VERIFIED`,
                    }}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Due Collection Modal */}
      {collectingDueInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
            <div className="p-4 bg-amber-600 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <CreditCard className="w-4 h-4" />
                <span>বকেয়া ফি আদায় (Collect Remaining Due)</span>
              </h3>
              <button
                type="button"
                disabled={isSubmittingPayment}
                onClick={() => setCollectingDueInvoice(null)}
                className="p-1 rounded-lg text-amber-100 hover:bg-white/10 cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCollectDueSubmit} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl space-y-1.5 border border-slate-200 dark:border-slate-700">
                <div className="flex justify-between">
                  <span className="text-slate-500">রশিদ নম্বর:</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {collectingDueInvoice.invoice_no}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">শিক্ষার্থী:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{collectingDueInvoice.student_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">মাস/সেশন:</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">{collectingDueInvoice.month}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 dark:border-slate-700 pt-1.5 font-bold">
                  <span className="text-rose-600">বর্তমান বকেয়া:</span>
                  <span className="text-rose-600 font-mono text-sm">
                    ৳{getInvoiceDueAmount(collectingDueInvoice).toLocaleString()}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  আদায়কৃত টাকার পরিমাণ (৳) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={getInvoiceDueAmount(collectingDueInvoice) || 1}
                  value={duePaymentAmount}
                  onChange={(e) => {
                    const maxDue = getInvoiceDueAmount(collectingDueInvoice);
                    const raw = Number(e.target.value);
                    const safe = isNaN(raw) ? 0 : Math.max(0, Math.min(maxDue, raw));
                    setDuePaymentAmount(safe);
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono font-bold text-base text-emerald-700 focus:outline-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">পেমেন্ট মেথড *</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Cash', 'bKash', 'Nagad', 'Bank Transfer', 'BanglaQR'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setDuePaymentMethod(m)}
                      className={`py-2 rounded-xl font-bold text-xs border transition-all cursor-pointer ${
                        duePaymentMethod === m
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m === 'Bank Transfer' ? 'Bank' : m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isSubmittingPayment}
                  onClick={() => setCollectingDueInvoice(null)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold cursor-pointer disabled:opacity-50"
                >
                  বাতিল
                </button>
                <ActionSubmitButton
                  isSubmitting={isSubmittingPayment}
                  disabled={duePaymentAmount <= 0}
                  label="আদায় সম্পন্ন করুন"
                  loadingLabel="প্রসেস হচ্ছে..."
                  icon={<Check className="w-4 h-4" />}
                  className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-sm cursor-pointer"
                />
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};
