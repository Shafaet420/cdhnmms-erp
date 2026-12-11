import React, { useEffect, useState } from 'react';
import {
  FileCheck2,
  X,
  UploadCloud,
  FileText,
  Trash2,
  Sparkles,
  Printer,
  CheckCircle2,
} from 'lucide-react';
import { AdmissionApplication, AcademicClass, WorkflowState } from '../../../types';
import { sanitizeIntegerTextInput } from '../../../utils/numberValidation';

interface AdmissionReviewModalProps {
  selectedApp: AdmissionApplication | null;
  onClose: () => void;
  classes: AcademicClass[];
  isDragging: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onFileInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  localDocs: { name: string; url: string }[];
  onRemoveDoc: (index: number) => void;
  editableAdmissionFee: number;
  setEditableAdmissionFee: (fee: number) => void;
  admissionPaymentStatus: 'Paid' | 'Unpaid';
  setAdmissionPaymentStatus: (status: 'Paid' | 'Unpaid') => void;
  reviewNotes: string;
  setReviewNotes: (notes: string) => void;
  isUpdatingWorkflow: boolean;
  canManageAdmissions?: boolean;
  onUpdateStatus: (status: WorkflowState) => void;
  onPreviewForm: (app: AdmissionApplication) => void;
  onViewGeneratedDocs?: (app: AdmissionApplication) => void;
}

export const AdmissionReviewModal: React.FC<AdmissionReviewModalProps> = ({
  selectedApp,
  onClose,
  classes,
  isDragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onFileInput,
  localDocs,
  onRemoveDoc,
  editableAdmissionFee,
  setEditableAdmissionFee,
  admissionPaymentStatus,
  setAdmissionPaymentStatus,
  reviewNotes,
  setReviewNotes,
  isUpdatingWorkflow,
  canManageAdmissions = true,
  onUpdateStatus,
  onPreviewForm,
  onViewGeneratedDocs,
}) => {
  const [feeInputText, setFeeInputText] = useState<string>(String(editableAdmissionFee ?? ''));

  useEffect(() => {
    setFeeInputText(editableAdmissionFee === 0 ? '0' : String(editableAdmissionFee ?? ''));
  }, [selectedApp?.id, editableAdmissionFee]);

  if (!selectedApp) return null;

  const isTerminalApproved = selectedApp.workflow_status === 'Approved';
  const isTerminalRejected = selectedApp.workflow_status === 'Rejected';
  const isLocked = isTerminalApproved || isTerminalRejected || !canManageAdmissions;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 bg-emerald-700 text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileCheck2 className="w-5 h-5" />
            <h3 className="font-bold text-sm sm:text-base">
              ভর্তি আবেদন পর্যালোচনা ও অনুমোদন ({selectedApp.application_no})
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
            <div>
              <span className="text-slate-400 block text-[10px]">আবেদনকারীর নাম (বাংলা)</span>
              <span className="font-bold text-slate-900 dark:text-white text-sm">{selectedApp.applicant_name_bn}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">আবেদনকারীর নাম (ইংরেজি)</span>
              <span className="font-bold text-slate-900 dark:text-white text-sm">{selectedApp.applicant_name_en}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">ভর্তির শ্রেণি</span>
              <span className="font-bold text-emerald-700 dark:text-emerald-400">
                {classes.find((c) => c.id === selectedApp.class_id)?.name_bn}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">সেশন</span>
              <span className="font-semibold">{selectedApp.session_id}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">লিঙ্গ</span>
              <span className="font-semibold">{selectedApp.gender === 'Male' ? 'বালক' : 'বালিকা'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">জন্ম তারিখ</span>
              <span className="font-semibold">{selectedApp.dob}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">জন্ম নিবন্ধন নম্বর</span>
              <span className="font-semibold">{selectedApp.birth_reg_no}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">রক্তের গ্রুপ ও ধর্ম</span>
              <span className="font-semibold">{selectedApp.blood_group}, {selectedApp.religion}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">পিতার নাম ও পেশা</span>
              <span className="font-semibold">{selectedApp.father_name} {selectedApp.father_name_en ? `(${selectedApp.father_name_en})` : ''} - {selectedApp.father_occupation || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">মাতার নাম ও পেশা</span>
              <span className="font-semibold">{selectedApp.mother_name} {selectedApp.mother_name_en ? `(${selectedApp.mother_name_en})` : ''} - {selectedApp.mother_occupation || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">অভিভাবকের মোবাইল</span>
              <span className="font-semibold">{selectedApp.guardian_mobile}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">বর্তমান ঠিকানা</span>
              <span className="font-semibold">{selectedApp.present_address}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">বর্তমান স্ট্যাটাস</span>
              <span className="font-bold text-amber-600">{selectedApp.workflow_status}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">দাখিলের সময়</span>
              <span className="font-semibold">{new Date(selectedApp.submitted_at).toLocaleString('bn-BD')}</span>
            </div>
          </div>

          {/* Drag and Drop Upload Section */}
          <div className="space-y-2">
            <label className="block font-semibold">শিক্ষার্থীর নথিপত্র (Upload Documents)</label>
            <div
              className={`border-2 border-dashed rounded-xl p-6 flex flex-col items-center justify-center transition-colors ${isDragging ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
            >
              <UploadCloud className={`w-8 h-8 mb-2 ${isDragging ? 'text-emerald-500' : 'text-slate-400'}`} />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Drag & drop files here, or <label className="text-emerald-600 cursor-pointer hover:underline">browse<input type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={onFileInput} /></label>
              </p>
              <p className="text-[10px] text-slate-500 mt-1">Supports PDF, JPG, PNG, WEBP (Max 1MB • ছবি অটো-কমপ্রেস হবে)</p>
            </div>

            {/* File List */}
            {localDocs.length > 0 && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {localDocs.map((doc, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-2 overflow-hidden">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-xs truncate">{doc.name}</span>
                    </div>
                    <button onClick={() => onRemoveDoc(idx)} className="p-1 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded shrink-0">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">
                অফিশিয়াল ভর্তি ফি (টাকা) — ফি লেজারে যুক্ত হবে
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={feeInputText}
                onChange={(e) => {
                  const cleaned = sanitizeIntegerTextInput(e.target.value);
                  setFeeInputText(cleaned);
                  setEditableAdmissionFee(cleaned === '' ? 0 : Math.max(0, Number(cleaned)));
                }}
                onBlur={() => {
                  if (feeInputText === '') {
                    setFeeInputText('0');
                    setEditableAdmissionFee(0);
                  }
                }}
                placeholder="0"
                disabled={isLocked}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono tabular-nums font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">
                ভর্তি ফি লেজার অবস্থা (Fee Ledger Mode)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => setAdmissionPaymentStatus('Unpaid')}
                  className={`p-2.5 rounded-xl border text-[11px] font-bold transition-colors disabled:opacity-60 ${
                    admissionPaymentStatus === 'Unpaid'
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-400 text-amber-800 dark:text-amber-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  বকেয়া যুক্ত (Due)
                </button>
                <button
                  type="button"
                  disabled={isLocked}
                  onClick={() => setAdmissionPaymentStatus('Paid')}
                  className={`p-2.5 rounded-xl border text-[11px] font-bold transition-colors disabled:opacity-60 ${
                    admissionPaymentStatus === 'Paid'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 text-emerald-800 dark:text-emerald-300'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  পরিশোধিত (Paid)
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">যাচাইকারী / অধ্যক্ষের মন্তব্য (Review Remarks)</label>
            <textarea
              rows={3}
              disabled={isLocked}
              value={reviewNotes}
              onChange={(e) => setReviewNotes(e.target.value)}
              placeholder="কাগজপত্রের বিবরণ বা অনুমোদন সংক্রান্ত মন্তব্য লিখুন..."
              className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
            />
          </div>

          {isTerminalApproved ? (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">আবেদনটি চূড়ান্তভাবে অনুমোদিত ও লকড</p>
                <p className="text-[11px] opacity-90">
                  শিক্ষার্থী তালিকা ও ফি লেজার অ্যাটমিকভাবে তৈরি হয়েছে। নিরাপত্তার স্বার্থে পুনঃ-অনুমোদন স্থায়ীভাবে বন্ধ রাখা হয়েছে।
                </p>
              </div>
            </div>
          ) : isTerminalRejected ? (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-200 dark:border-rose-900 text-rose-900 dark:text-rose-200 flex items-start gap-2">
              <X className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">আবেদনটি বাতিল (Rejected) হিসেবে লক করা হয়েছে</p>
                <p className="text-[11px] opacity-90">
                  বাতিল আবেদন পুনরায় অনুমোদন করা যাবে না। প্রয়োজনে প্রার্থী নতুন আবেদন দাখিল করতে পারবেন।
                </p>
              </div>
            </div>
          ) : (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <Sparkles className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">সার্ভার-অ্যাটমিক ভর্তি পলিসি (Atomic Approval Engine):</p>
                <p className="text-[11px] opacity-90">
                  <strong>'চূড়ান্ত ভর্তি (Approve & Admit)'</strong> চাপলে একক লকড ধাপে শিক্ষার্থী আইডি, শ্রেণি ও শাখার রোল, ফি লেজার ইনভয়েস এবং সুরক্ষিত লগইন অ্যাকাউন্ট তৈরি হবে।
                </p>
              </div>
            </div>
          )}

          {/* Action Buttons mapping to Valid State Machine Transitions */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-700">
            <div className="flex flex-wrap items-center gap-2">
              {!isLocked && (
                <>
                  {selectedApp.workflow_status !== 'Need Correction' && (
                    <button
                      type="button"
                      disabled={isUpdatingWorkflow}
                      onClick={() => onUpdateStatus('Need Correction')}
                      className="px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 disabled:opacity-50 whitespace-nowrap"
                    >
                      সংশোধন প্রয়োজন
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isUpdatingWorkflow}
                    onClick={() => onUpdateStatus('Rejected')}
                    className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 disabled:opacity-50 whitespace-nowrap"
                  >
                    বাতিল (Reject)
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => onPreviewForm(selectedApp)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 border border-slate-300 dark:border-slate-600 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-600" />
                <span>ভর্তি ফরম প্রিন্ট</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isTerminalApproved ? (
                onViewGeneratedDocs && (
                  <button
                    type="button"
                    onClick={() => onViewGeneratedDocs(selectedApp)}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>ভর্তি রশিদ ও আইডি কার্ড দেখুন</span>
                  </button>
                )
              ) : !isLocked ? (
                <>
                  {selectedApp.workflow_status !== 'Verified' && (
                    <button
                      type="button"
                      disabled={isUpdatingWorkflow}
                      onClick={() => onUpdateStatus('Verified')}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs disabled:opacity-50 whitespace-nowrap"
                    >
                      কাগজপত্র যাচাই
                    </button>
                  )}
                  {selectedApp.workflow_status !== 'Under Review' && (
                    <button
                      type="button"
                      disabled={isUpdatingWorkflow}
                      onClick={() => onUpdateStatus('Under Review')}
                      className="px-3 py-2 rounded-xl text-xs font-bold bg-purple-600 hover:bg-purple-700 text-white shadow-xs disabled:opacity-50 whitespace-nowrap"
                    >
                      সাক্ষাৎকার নির্ধারণ
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isUpdatingWorkflow}
                    onClick={() => onUpdateStatus('Approved')}
                    className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isUpdatingWorkflow ? 'সংরক্ষণ হচ্ছে...' : 'চূড়ান্ত ভর্তি (Approve & Admit)'}</span>
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
