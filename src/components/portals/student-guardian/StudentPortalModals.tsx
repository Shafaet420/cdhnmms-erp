import React from 'react';
import { Heart, Image, Printer, ShieldCheck, Trophy, Video, X } from 'lucide-react';
import { BanglaQRCodeDisplay } from '../../common/BanglaQRCodeDisplay';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { getYouTubeEmbedUrl } from './studentGuardianHelpers';

interface StudentPortalModalsProps {
  student: any;
  className: string;
  studentInstitution: any;
  studentBanglaQR: any;
  currentGwConfig: any;
  enabledGatewayProviders?: string[];
  gatewayModalInvoice: any;
  setGatewayModalInvoice: (inv: any) => void;
  selectedGatewayProvider: string;
  setSelectedGatewayProvider: (provider: string) => void;
  gatewayMobile: string;
  setGatewayMobile: (val: string) => void;
  gatewayPin: string;
  setGatewayPin: (val: string) => void;
  isProcessingPayment: boolean;
  handleConfirmGatewayPayment: () => void;
  selectedInvoice: any;
  setSelectedInvoice: (inv: any) => void;
  selectedPerformanceMedia: any;
  setSelectedPerformanceMedia: (media: any) => void;
  likeStudentPerformance: (id: string) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const StudentPortalModals: React.FC<StudentPortalModalsProps> = ({
  student,
  className,
  studentInstitution,
  studentBanglaQR,
  currentGwConfig,
  enabledGatewayProviders,
  gatewayModalInvoice,
  setGatewayModalInvoice,
  selectedGatewayProvider,
  setSelectedGatewayProvider,
  gatewayMobile,
  setGatewayMobile,
  gatewayPin,
  setGatewayPin,
  isProcessingPayment,
  handleConfirmGatewayPayment,
  selectedInvoice,
  setSelectedInvoice,
  selectedPerformanceMedia,
  setSelectedPerformanceMedia,
  likeStudentPerformance,
}) => {
  const gatewayCatalog = [
    {
      id: 'BanglaQR',
      label: 'বাংলা কিউআর (সর্বজনীন)',
      bg: 'hover:border-emerald-500',
      active:
        'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-500/20',
    },
    {
      id: 'bKash',
      label: 'বিকাশ (bKash)',
      bg: 'hover:border-rose-500',
      active: 'border-rose-600 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300',
    },
    {
      id: 'Nagad',
      label: 'নগদ (Nagad)',
      bg: 'hover:border-amber-500',
      active: 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300',
    },
    {
      id: 'Rocket',
      label: 'রকেট (Rocket)',
      bg: 'hover:border-purple-500',
      active: 'border-purple-600 bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300',
    },
    {
      id: 'SSLCommerz',
      label: 'ভিসা / মাস্টারকার্ড',
      bg: 'hover:border-blue-500',
      active: 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300',
    },
  ];
  const activeGateways = Array.isArray(enabledGatewayProviders)
    ? gatewayCatalog.filter((gw) => enabledGatewayProviders.includes(gw.id))
    : gatewayCatalog;
  const modalPayableAmount = gatewayModalInvoice
    ? Math.max(
        0,
        Number(
          gatewayModalInvoice.due_amount ??
            Math.max(
              0,
              Number(gatewayModalInvoice.total_amount || 0) -
                Number(gatewayModalInvoice.waiver_discount ?? gatewayModalInvoice.discount_amount ?? 0) -
                Number(gatewayModalInvoice.paid_amount || 0)
            )
        ) || 0
      )
    : 0;
  const hasMerchantConfigured = Boolean(
    currentGwConfig?.merchant_id && String(currentGwConfig.merchant_id).trim()
  );
  return (
    <>
      {/* Multi-Gateway Online Payment Modal */}
      {gatewayModalInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-700 my-auto">
            {/* Modal Header */}
            <div className="p-5 bg-gradient-to-r from-emerald-800 to-teal-800 text-white flex items-center justify-between shrink-0">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded">
                  অনলাইন ফি পরিশোধ হাব
                </span>
                <h3 className="text-lg font-bold mt-1">ডিজিটাল পেমেন্ট গেটওয়ে</h3>
              </div>
              <button
                onClick={() => setGatewayModalInvoice(null)}
                className="p-1.5 text-white/80 hover:text-white rounded-full bg-white/10 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4 text-xs flex-1 overflow-y-auto">
              {/* Fee Breakdown Card */}
              <div className="bg-slate-50 dark:bg-slate-900/60 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">ইনভয়েস নং:</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                    {gatewayModalInvoice.invoice_no}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500">বিবরণ / মাস:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {gatewayModalInvoice.month} - ফি ও বেতন
                  </span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-700 text-sm font-bold">
                  <span className="text-slate-700 dark:text-slate-300">পরিশোধযোগ্য মোট:</span>
                  <span className="font-mono font-black text-xl text-emerald-600 dark:text-emerald-400">
                    ৳{modalPayableAmount}
                  </span>
                </div>
              </div>

              {/* Gateway Selector */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-2">পেমেন্ট মাধ্যম বেছে নিন:</label>
                {activeGateways.length === 0 ? (
                  <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 text-xs font-medium">
                    এই প্রতিষ্ঠানে বর্তমানে কোনো অনলাইন পেমেন্ট গেটওয়ে সক্রিয় নেই। অনুগ্রহ করে সরাসরি প্রতিষ্ঠান অফিসে ফি জমা দিন।
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {activeGateways.map((gw) => (
                      <button
                        key={gw.id}
                        type="button"
                        onClick={() => setSelectedGatewayProvider(gw.id)}
                        className={`p-2.5 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer ${
                          selectedGatewayProvider === gw.id
                            ? `${gw.active} shadow-xs`
                            : `border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 ${gw.bg}`
                        }`}
                      >
                        {gw.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Bangla QR Scannable Standee when BanglaQR is selected */}
              {activeGateways.length > 0 && selectedGatewayProvider === 'BanglaQR' ? (
                <div className="pt-1">
                  <BanglaQRCodeDisplay
                    amount={modalPayableAmount}
                    invoiceNo={gatewayModalInvoice.invoice_no}
                    studentName={student?.name_bn || 'শিক্ষার্থী'}
                    studentRoll={student?.roll_no}
                    institutionName={studentInstitution?.name_bn || 'প্রতিষ্ঠান'}
                    institutionId={studentInstitution?.id}
                    merchantName={studentBanglaQR?.merchant_name_en || studentInstitution?.name_en || 'Educational Institution'}
                    merchantId={studentBanglaQR?.merchant_id || `BANGLA-QR-${studentInstitution?.code || 'INST'}`}
                    terminalId={studentBanglaQR?.terminal_id || 'TID-01'}
                    bankName={studentBanglaQR?.bank_name}
                    bankAccountNo={studentBanglaQR?.bank_account_no}
                    showSimulatePayButton={false}
                  />
                </div>
              ) : activeGateways.length > 0 ? (
                /* Isolated Institution Merchant Badge for Direct MFS / Card */
                <div className="p-3 bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-200 dark:border-blue-800 text-xs text-blue-900 dark:text-blue-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse" />
                      প্রাপক প্রতিষ্ঠান:
                    </span>
                    <strong className="text-blue-950 dark:text-white font-extrabold">{studentInstitution.name_bn}</strong>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-blue-800 dark:text-blue-300 pt-1 border-t border-blue-100 dark:border-blue-900/60">
                    <span>{selectedGatewayProvider} মার্চেন্ট অ্যাকাউন্ট:</span>
                    <span className="font-mono font-bold">
                      {hasMerchantConfigured
                        ? currentGwConfig.merchant_id
                        : 'অফিসে যোগাযোগ করুন (সেট করা হয়নি)'}
                    </span>
                  </div>
                </div>
              ) : null}

              {/* Account & TrxID Verification Form (Required for ALL providers including BanglaQR) */}
              <div className="space-y-3 pt-1">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {selectedGatewayProvider === 'BanglaQR'
                      ? 'যে নম্বর থেকে বাংলা কিউআর পেমেন্ট করেছেন (মোবাইল নম্বর):'
                      : `আপনার ${selectedGatewayProvider} অ্যাকাউন্ট মোবাইল নম্বর:`}
                  </label>
                  <input
                    type="text"
                    value={gatewayMobile}
                    onChange={(e) => setGatewayMobile(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-mono text-center font-bold tracking-wider text-slate-900 dark:text-white"
                    placeholder="01XXXXXXXXX"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    ট্রানজেকশন আইডি (TrxID) / পেমেন্ট রেফারেন্স কোড:
                  </label>
                  <input
                    type="text"
                    value={gatewayPin}
                    onChange={(e) => setGatewayPin(e.target.value)}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 font-mono text-center font-bold tracking-wider text-slate-900 dark:text-white"
                    placeholder="যেমন: TRX8A42K9 বা BQR984512"
                    maxLength={40}
                  />
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    নিরাপত্তার স্বার্থে আপনার মোবাইল ব্যাংকিং অ্যাকাউন্টের গোপন পিন (PIN) কখনোই এখানে লিখবেন না। হিসাব বিভাগ TrxID যাচাই করে অনুমোদন করলে রশিদ পরিশোধিত হবে।
                  </p>
                </div>
              </div>

              {/* Security Badge with Anti-Cross Payment Guarantee */}
              <div className="bg-emerald-50 dark:bg-emerald-950/40 p-2.5 rounded-xl border border-emerald-200 dark:border-emerald-800 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>
                  ✓ প্রতিষ্ঠান আইসোলেশন সক্রিয়: পেমেন্ট সরাসরি কেবলমাত্র {studentInstitution.name_bn}-এর মার্চেন্ট ফান্ডে জমা হবে।
                </span>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setGatewayModalInvoice(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleConfirmGatewayPayment}
                  disabled={isProcessingPayment || activeGateways.length === 0}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessingPayment ? <span>জমা হচ্ছে...</span> : <span>পেমেন্ট তথ্য জমা দিন</span>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Receipt Modal */}
      {selectedInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col shadow-2xl">
            <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 no-print">
              <h2 className="text-lg font-bold text-slate-800 dark:text-white flex items-center gap-2">
                <Printer className="text-emerald-600" />
                মানি রিসিট প্রিন্ট
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    printElement(
                      (document.querySelector('#student-portal-receipt-modal .print-area') as HTMLElement) ||
                        document.getElementById('student-portal-receipt-modal'),
                      `Fee Receipt - ${selectedInvoice.invoice_no || student.name_bn}`
                    )
                  }
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                >
                  <Printer size={14} />
                  <span>প্রিন্ট / ডাউনলোড</span>
                </button>
                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors text-slate-500 cursor-pointer"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div
              id="student-portal-receipt-modal"
              className="flex-1 p-3 sm:p-6 overflow-y-auto overflow-x-auto bg-slate-100/50 dark:bg-slate-900"
            >
              <DocumentRenderer
                documentType="Fee Receipt"
                data={{
                  ...selectedInvoice,
                  student_name: student?.name_bn || selectedInvoice.student_name,
                  student_id: selectedInvoice.student_id || student?.student_id,
                  roll_no: student?.roll_no || selectedInvoice.roll_no || '—',
                  father_name: student?.father_name || selectedInvoice.father_name || 'অভিভাবক',
                  class_name: className,
                  payment_date:
                    selectedInvoice.payment_date ||
                    (selectedInvoice.status === 'Unpaid'
                      ? ''
                      : getLocalIsoDate()),
                  qr_token:
                    selectedInvoice.qr_token ||
                    `QR-REC-${selectedInvoice.invoice_no}-VERIFIED`,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Student Performance Lightbox / Video Player Modal */}
      {selectedPerformanceMedia && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800">
            {/* Header */}
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300">
                  {selectedPerformanceMedia.media_type === 'video' ? <Video size={20} /> : <Image size={20} />}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300">
                      {selectedPerformanceMedia.category}
                    </span>
                    {selectedPerformanceMedia.appreciation_badge && (
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-amber-400 text-slate-950 flex items-center gap-1">
                        <Trophy size={11} />
                        {selectedPerformanceMedia.appreciation_badge}
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white mt-1">
                    {selectedPerformanceMedia.title}
                  </h3>
                </div>
              </div>

              <button
                onClick={() => setSelectedPerformanceMedia(null)}
                className="p-2 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* Media Viewer Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-100/60 dark:bg-slate-950/40">
              <div className="rounded-2xl overflow-hidden bg-black flex items-center justify-center max-h-[55vh] shadow-inner">
                {(() => {
                  const mediaUrl = String(selectedPerformanceMedia.media_url || '').trim();
                  if (selectedPerformanceMedia.media_type === 'video') {
                    const ytEmbed = getYouTubeEmbedUrl(mediaUrl);
                    if (ytEmbed) {
                      return (
                        <iframe
                          src={ytEmbed}
                          title={selectedPerformanceMedia.title || 'Performance Video'}
                          className="w-full aspect-video border-0 max-h-[55vh]"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      );
                    }
                    if (isSafeClientUrl(mediaUrl, false)) {
                      return (
                        <video
                          controls
                          autoPlay
                          src={mediaUrl}
                          className="w-full max-h-[55vh] object-contain"
                        />
                      );
                    }
                    return (
                      <div className="p-8 text-center text-xs text-slate-300">
                        নিরাপত্তাজনিত কারণে এই ভিডিও লিংকটি প্লে করা যাচ্ছে না।
                      </div>
                    );
                  }
                  if (isSafeClientUrl(mediaUrl, false)) {
                    return (
                      <img
                        src={mediaUrl}
                        alt={selectedPerformanceMedia.title || 'Performance'}
                        className="w-full max-h-[55vh] object-contain"
                      />
                    );
                  }
                  return (
                    <div className="p-8 text-center text-xs text-slate-300">
                      ছবিটি লোড করা যাচ্ছে না।
                    </div>
                  );
                })()}
              </div>

              {/* Performance Information & Teacher Feedback */}
              <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-500">তারিখ:</span>
                    <strong className="text-xs font-mono">{selectedPerformanceMedia.performance_date}</strong>
                  </div>

                  {selectedPerformanceMedia.score !== undefined && (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-500">স্কোর:</span>
                      <strong className="text-sm font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                        {selectedPerformanceMedia.score} / ১০০
                      </strong>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      likeStudentPerformance(selectedPerformanceMedia.id);
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs"
                  >
                    <Heart size={15} className="fill-rose-500 text-rose-500" />
                    <span>মাশাআল্লাহ ({selectedPerformanceMedia.likes_count || 0})</span>
                  </button>
                </div>

                {selectedPerformanceMedia.remarks && (
                  <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800/40 text-xs sm:text-sm text-emerald-950 dark:text-emerald-200 leading-relaxed">
                    <strong className="block text-xs text-emerald-700 dark:text-emerald-400 mb-1">
                      মূল্যায়ন ও শিক্ষকের মন্তব্য:
                    </strong>
                    "{selectedPerformanceMedia.remarks}"
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
