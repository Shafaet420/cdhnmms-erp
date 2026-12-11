import React from 'react';
import { Award, Printer, X } from 'lucide-react';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import { EvaluatedPromotionStudent } from './promotionEngineHelpers';

interface PromotionCertificateModalProps {
  isOpen: boolean;
  selectedCertStudent: EvaluatedPromotionStudent | null;
  sourceClass: any;
  defaultTargetClass: any;
  classes?: any[];
  targetSession: string;
  currentMode: string;
  onClose: () => void;
}

export const PromotionCertificateModal: React.FC<PromotionCertificateModalProps> = ({
  isOpen,
  selectedCertStudent,
  sourceClass,
  defaultTargetClass,
  classes = [],
  targetSession,
  currentMode,
  onClose,
}) => {
  if (!isOpen || !selectedCertStudent) return null;

  const resolvedTargetClass =
    classes.find((c) => c.id === selectedCertStudent.targetClassId) || defaultTargetClass;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-4xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
        <div className="p-3 sm:p-4 bg-purple-900 text-white flex items-center justify-between gap-2 shrink-0 no-print">
          <h3 className="font-bold text-xs sm:text-base flex items-center gap-2 truncate">
            <Award className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300 shrink-0" />
            <span className="truncate">বার্ষিক প্রমোশন ও মেধা স্বীকৃতি সনদপত্র (Official Promotion Certificate)</span>
          </h3>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                printElement(
                  (document.querySelector('#promo-cert-modal-print-area .print-area') as HTMLElement) ||
                    document.getElementById('promo-cert-modal-print-area'),
                  `Promotion Certificate - ${selectedCertStudent.student.name_bn}`
                )
              }
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
              title="সনদপত্র প্রিন্ট / ডাউনলোড"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-purple-100 hover:bg-white/10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div id="promo-cert-modal-print-area" className="flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6">
          <DocumentRenderer
            documentType="Promotion Certificate"
            data={{
              recipient_name: selectedCertStudent.student.name_bn,
              student_id: selectedCertStudent.student.student_id,
              father_name: selectedCertStudent.student.father_name,
              mother_name: selectedCertStudent.student.mother_name,
              roll_no: selectedCertStudent.proposedRoll,
              class_name: resolvedTargetClass?.name_bn || resolvedTargetClass?.name,
              meta_payload: {
                student_id: selectedCertStudent.student.student_id,
                name_bn: selectedCertStudent.student.name_bn,
                father_name: selectedCertStudent.student.father_name,
                mother_name: selectedCertStudent.student.mother_name,
                previous_class: sourceClass?.name_bn || sourceClass?.name,
                promoted_class: resolvedTargetClass?.name_bn || resolvedTargetClass?.name,
                previous_roll: selectedCertStudent.student.roll_no,
                new_roll: selectedCertStudent.proposedRoll,
                session: targetSession,
                merit_position: selectedCertStudent.meritPositionBn,
                gpa: selectedCertStudent.evaluatedGpa.toFixed(2),
                basis:
                  currentMode === '4-semester'
                    ? '৪ সেমিস্টার সমন্বিত মূল্যায়ন (১ম, ২য়, ৩য় ও ৪র্থ সেমিস্টারের প্রাপ্ত নম্বর যোগ করে)'
                    : 'ফাইনাল/বার্ষিক পরীক্ষার ফলাফল (২/৩ সেমিস্টার নিয়ম অনুসারে)',
              },
            }}
          />
        </div>
      </div>
    </div>
  );
};
