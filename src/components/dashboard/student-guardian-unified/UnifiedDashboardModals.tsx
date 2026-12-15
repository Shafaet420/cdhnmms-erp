import React from 'react';
import { X } from 'lucide-react';
import { Institution } from '../../../types';
import { getInvoiceDueAmount } from '../../portals/fee-finance/feeFinanceHelpers';

interface UnifiedDashboardModalsProps {
  activeStudent: any;
  className: string;
  institution: Institution;
  isIdQrModalOpen: boolean;
  onCloseIdQrModal: () => void;
  gatewayModalInvoice: any;
  onCloseGatewayModal: () => void;
  selectedGatewayProvider: 'bKash' | 'Nagad' | 'Rocket';
  setSelectedGatewayProvider: (provider: 'bKash' | 'Nagad' | 'Rocket') => void;
  gatewayMobile: string;
  setGatewayMobile: (val: string) => void;
  gatewayPin: string;
  setGatewayPin: (val: string) => void;
  isProcessingPayment: boolean;
  onConfirmPayment: (e: React.FormEvent) => void;
  selectedNoticeModal: any;
  onCloseNoticeModal: () => void;
  navigateToStudentTab: (tab: any) => void;
}

export const UnifiedDashboardModals: React.FC<UnifiedDashboardModalsProps> = ({
  activeStudent,
  className,
  institution,
  isIdQrModalOpen,
  onCloseIdQrModal,
  gatewayModalInvoice,
  onCloseGatewayModal,
  selectedGatewayProvider,
  setSelectedGatewayProvider,
  gatewayMobile,
  setGatewayMobile,
  gatewayPin,
  setGatewayPin,
  isProcessingPayment,
  onConfirmPayment,
  selectedNoticeModal,
  onCloseNoticeModal,
  navigateToStudentTab,
}) => {
  return (
    <>
      {/* MODAL 1: DIGITAL STUDENT ID & LIVE QR VERIFICATION */}
      {isIdQrModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  ডিজিটাল আইডি ও ভেরিফিকেশন QR
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeStudent.name_bn} ({activeStudent.student_id})
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseIdQrModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col items-center text-center space-y-3 bg-slate-50 dark:bg-slate-800/50 p-5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                    activeStudent.qr_token || `QR-VERIFY-${activeStudent.student_id}`
                  )}`}
                  alt="Student Verification QR"
                  className="w-36 h-36 object-contain"
                />
              </div>
              <div className="space-y-1">
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeStudent.name_bn}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {className} · রোল: {activeStudent.roll_no} · আইডি: {activeStudent.student_id}
                </div>
                <div className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 pt-1">
                  SCAN FOR VERIFY
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onCloseIdQrModal}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  onCloseIdQrModal();
                  navigateToStudentTab('id_card');
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
              >
                সম্পূর্ণ আইডি কার্ড ও A4 প্রিন্ট
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: INSTANT ONLINE FEE PAYMENT GATEWAY */}
      {gatewayModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  তাৎক্ষণিক অনলাইন ফি পেমেন্ট
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeStudent.name_bn} · ইনভয়েস #{gatewayModalInvoice.invoice_no}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseGatewayModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={onConfirmPayment} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-300 font-semibold">
                  পরিশোধযোগ্য মোট টাকা:
                </span>
                <span className="text-lg font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  ৳{getInvoiceDueAmount(gatewayModalInvoice).toLocaleString('bn-BD')}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['bKash', 'Nagad', 'Rocket'] as const).map((gw) => (
                  <button
                    key={gw}
                    type="button"
                    onClick={() => setSelectedGatewayProvider(gw)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      selectedGatewayProvider === gw
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {gw}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    প্রেরকের {selectedGatewayProvider} মোবাইল নম্বর *
                  </label>
                  <input
                    type="text"
                    value={gatewayMobile}
                    onChange={(e) => setGatewayMobile(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    required
                    className="w-full px-3.5 py-2 rounded-xl text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    ট্রানজেকশন আইডি (TrxID / রেফারেন্স নম্বর) *
                  </label>
                  <input
                    type="text"
                    value={gatewayPin}
                    onChange={(e) => setGatewayPin(e.target.value)}
                    placeholder="যেমন: 9K7A2B4C8D"
                    maxLength={40}
                    required
                    className="w-full px-3.5 py-2 rounded-xl text-xs font-mono bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 outline-none focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    জমা দেওয়ার পর হিসাব বিভাগ TrxID যাচাই করে অনুমোদন করলে রশিদ পরিশোধিত হিসেবে আপডেট হবে।
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onCloseGatewayModal}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={isProcessingPayment}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                >
                  {isProcessingPayment ? 'জমা হচ্ছে...' : 'পেমেন্ট তথ্য জমা দিন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: NOTICE DETAILS VIEW */}
      {selectedNoticeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {selectedNoticeModal.notice_no || 'অফিশিয়াল বিজ্ঞপ্তি'} · {selectedNoticeModal.publish_date}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                  {selectedNoticeModal.title_bn || selectedNoticeModal.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={onCloseNoticeModal}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line max-h-80 overflow-y-auto">
              {selectedNoticeModal.content_bn || selectedNoticeModal.content}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                স্বাক্ষরকারী: {selectedNoticeModal.signed_by || institution.principal_name}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onCloseNoticeModal}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                >
                  বন্ধ করুন
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCloseNoticeModal();
                    navigateToStudentTab('notices');
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  নোটিশ বোর্ড ও প্রিন্ট কপি
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
