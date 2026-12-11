import React, { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle2, GraduationCap, Printer, RotateCcw } from 'lucide-react';
import { printElement } from '../../../utils/printUtils';
import { ExecutionSummary, PromotionMetrics } from './promotionEngineHelpers';

interface PromotionActionModalsProps {
  institutionNameBn?: string;
  isMadrasa: boolean;
  currentMode: string;
  sourceClassNameBn?: string;
  defaultTargetClassNameBn?: string;
  targetSession: string;
  metrics: PromotionMetrics;
  unpublishedExamTitles?: string[];
  showConfirmModal: boolean;
  setShowConfirmModal: (val: boolean) => void;
  isProcessing: boolean;
  onExecutePromotion: () => void;
  showSuccessModal: boolean;
  setShowSuccessModal: (val: boolean) => void;
  executionSummary: ExecutionSummary | null;
}

export const PromotionActionModals: React.FC<PromotionActionModalsProps> = ({
  institutionNameBn,
  isMadrasa,
  currentMode,
  sourceClassNameBn,
  defaultTargetClassNameBn,
  targetSession,
  metrics,
  unpublishedExamTitles = [],
  showConfirmModal,
  setShowConfirmModal,
  isProcessing,
  onExecutePromotion,
  showSuccessModal,
  setShowSuccessModal,
  executionSummary,
}) => {
  const [acknowledgeUnpublished, setAcknowledgeUnpublished] = useState(false);

  useEffect(() => {
    if (showConfirmModal) {
      setAcknowledgeUnpublished(false);
    }
  }, [showConfirmModal]);

  const needsUnpublishedAck = unpublishedExamTitles.length > 0;
  const confirmDisabled = isProcessing || (needsUnpublishedAck && !acknowledgeUnpublished);

  return (
    <>
      {/* CONFIRMATION MODAL */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-center gap-3">
              <span className="p-3 rounded-2xl bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                <GraduationCap className="w-6 h-6" />
              </span>
              <div>
                <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                  প্রমোশন ও নতুন রোল নম্বর নিশ্চিতকরণ
                </h3>
                <p className="text-xs text-slate-500">
                  {sourceClassNameBn} হতে {defaultTargetClassNameBn} ({targetSession} শিক্ষাবর্ষ)
                </p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 text-xs space-y-2">
              <div className="flex justify-between font-bold text-slate-700 dark:text-slate-300">
                <span>মূল্যায়ন পদ্ধতি:</span>
                <span className="text-purple-700 dark:text-purple-300">
                  {currentMode === '4-semester'
                    ? '৪ সেমিস্টার সমন্বিত (৪টি সেমিস্টার যোগফল)'
                    : 'শুধু ফাইনাল/বার্ষিক পরীক্ষার ফলাফল'}
                </span>
              </div>
              <div className="flex justify-between font-bold text-slate-700 dark:text-slate-300">
                <span>মোট পরীক্ষার্থী:</span>
                <span>{metrics.total} জন</span>
              </div>
              <div className="flex justify-between font-bold text-emerald-700 dark:text-emerald-400">
                <span>উত্তীর্ণ ও প্রমোশন লাভ করবে:</span>
                <span>{metrics.promotedCount} জন</span>
              </div>
              <div className="flex justify-between font-bold text-rose-700 dark:text-rose-400">
                <span>একই শ্রেণিতে বহাল থাকবে:</span>
                <span>{metrics.retainedCount} জন</span>
              </div>
            </div>

            {needsUnpublishedAck && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2 text-xs text-amber-900 dark:text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>সতর্কতা:</strong> এখনো {unpublishedExamTitles.length}টি পরীক্ষা চূড়ান্তভাবে প্রকাশিত (Published) হয়নি ({unpublishedExamTitles.slice(0, 3).join(', ')})।
                  </span>
                </div>
                <label className="flex items-start gap-2 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={acknowledgeUnpublished}
                    onChange={(e) => setAcknowledgeUnpublished(e.target.checked)}
                    className="mt-0.5 rounded border-amber-400 text-amber-600"
                  />
                  <span className="font-semibold text-[11px]">
                    আমি অবগত আছি যে কিছু পরীক্ষা অপ্রকাশিত অবস্থায় রয়েছে এবং নিজ দায়িত্বে প্রমোশন কার্যকর করতে চাই।
                  </span>
                </label>
              </div>
            )}

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              অনুমোদন প্রদান করলে শিক্ষার্থীদের প্রোফাইলে বর্তমান শ্রেণি পরিবর্তিত হয়ে নতুন শ্রেণি যুক্ত হবে, নতুন রোল
              নম্বর নির্ধারিত হবে এবং অফিসিয়াল প্রমোশন সার্টিফিকেট তৈরি হবে।
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={isProcessing}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={onExecutePromotion}
                disabled={confirmDisabled}
                className="px-5 py-2.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl shadow-md flex items-center gap-2 cursor-pointer"
              >
                {isProcessing ? (
                  <>
                    <RotateCcw className="w-4 h-4 animate-spin" />
                    <span>কার্যকর হচ্ছে...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>হ্যাঁ, প্রমোশন অনুমোদন ও আপডেট করুন</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUCCESS CELEBRATION MODAL */}
      {showSuccessModal && executionSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="space-y-1">
              <h3 className="font-extrabold text-lg text-slate-900 dark:text-white">
                {isMadrasa ? 'মাশাআল্লাহ! প্রমোশন ও রোল কার্যকর হয়েছে' : 'অভিনন্দন! প্রমোশন ও রোল কার্যকর হয়েছে'}
              </h3>
              <p className="text-xs text-slate-500">
                {executionSummary.total} জন শিক্ষার্থীর ফলাফল ও নতুন রোল নম্বর সফলভাবে ডাটাবেজে হালনাগাদ করা হয়েছে।
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border text-xs text-left space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-500">টার্গেট শিক্ষাবর্ষ:</span>
                <span className="font-bold font-mono">{executionSummary.targetSession}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">মূল্যায়ন পদ্ধতি:</span>
                <span className="font-bold text-purple-700 dark:text-purple-300">
                  {executionSummary.mode === '4-semester' ? '৪ সেমিস্টার সমন্বিত মোট' : 'শুধু ফাইনাল পরীক্ষা'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">প্রমোশন লাভ করেছে:</span>
                <span className="font-bold text-emerald-600">{executionSummary.promoted} জন</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowSuccessModal(false);
                  setTimeout(() => {
                    printElement(
                      document.getElementById('promotion-register-print-area'),
                      `প্রমোশন রেজাল্ট শিট - ${institutionNameBn}`
                    );
                  }, 150);
                }}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>প্রমোশন রেজাল্ট শিট প্রিন্ট</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSuccessModal(false)}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-md"
              >
                সম্পন্ন হয়েছে
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
