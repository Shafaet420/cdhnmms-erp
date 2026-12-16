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
  Eye,
  Download,
  Lock,
} from 'lucide-react';
import { AdmissionApplication, AcademicClass, WorkflowState } from '../../../types';
import { sanitizeIntegerTextInput } from '../../../utils/numberValidation';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface AdmissionReviewModalProps {
  selectedApp: AdmissionApplication | null;
  onClose: () => void;
  classes: AcademicClass[];
  selectedSection: string;
  setSelectedSection: (sec: string) => void;
  isDragging: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onFileInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
  localDocs: { name: string; url: string }[];
  onRemoveDoc: (index: number) => void;
  editableAdmissionFee: number;
  setEditableAdmissionFee: (fee: number) => void;
  configuredAdmissionFee?: number;
  admissionPaymentStatus: 'Paid' | 'Unpaid';
  setAdmissionPaymentStatus: (status: 'Paid' | 'Unpaid') => void;
  reviewNotes: string;
  setReviewNotes: (notes: string) => void;
  isUpdatingWorkflow: boolean;
  isDeleting?: boolean;
  canManageAdmissions?: boolean;
  canManageFinance?: boolean;
  canDeleteAdmission?: boolean;
  onUpdateStatus: (status: WorkflowState) => void;
  onDeleteApplication?: (appId: string) => void;
  onPreviewForm: (app: AdmissionApplication) => void;
  onViewGeneratedDocs?: (app: AdmissionApplication) => void;
}

export const AdmissionReviewModal: React.FC<AdmissionReviewModalProps> = ({
  selectedApp,
  onClose,
  classes,
  selectedSection,
  setSelectedSection,
  isDragging,
  onDragOver,
  onDragLeave,
  onDrop,
  onFileInput,
  localDocs,
  onRemoveDoc,
  editableAdmissionFee,
  setEditableAdmissionFee,
  configuredAdmissionFee = 0,
  admissionPaymentStatus,
  setAdmissionPaymentStatus,
  reviewNotes,
  setReviewNotes,
  isUpdatingWorkflow,
  isDeleting = false,
  canManageAdmissions = true,
  canManageFinance = true,
  canDeleteAdmission = false,
  onUpdateStatus,
  onDeleteApplication,
  onPreviewForm,
  onViewGeneratedDocs,
}) => {
  const [feeInputText, setFeeInputText] = useState<string>(String(editableAdmissionFee ?? ''));
  const [previewDoc, setPreviewDoc] = useState<{ name: string; url: string } | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setFeeInputText(editableAdmissionFee === 0 ? '0' : String(editableAdmissionFee ?? ''));
  }, [selectedApp?.id, editableAdmissionFee]);

  useEffect(() => {
    setPreviewDoc(null);
    setConfirmDeleteOpen(false);
  }, [selectedApp?.id]);

  if (!selectedApp) return null;

  const isTerminalApproved = selectedApp.workflow_status === 'Approved';
  const isTerminalRejected = selectedApp.workflow_status === 'Rejected';
  const isLocked = isTerminalApproved || isTerminalRejected || !canManageAdmissions;
  const isFeeInputLocked = isLocked || (!canManageFinance && configuredAdmissionFee > 0);
  const isPaymentModeLocked = isLocked || !canManageFinance;

  const matchedClass = classes.find((c) => c.id === selectedApp.class_id);
  const sectionOptions = Array.from(
    new Set(
      [
        ...(Array.isArray(matchedClass?.sections) ? matchedClass!.sections : []),
        selectedApp.section || '',
        selectedSection || '',
      ]
        .map((s) => String(s || '').trim())
        .filter(Boolean)
    )
  );
  if (sectionOptions.length === 0) sectionOptions.push('ক');

  const isSafePreviewUrl = (url?: string) => Boolean(url && isSafeClientUrl(url, false));
  const isImageDataOrUrl = (url?: string, name?: string) => {
    const u = String(url || '').toLowerCase();
    const n = String(name || '').toLowerCase();
    return (
      u.startsWith('data:image/') ||
      /\.(png|jpe?g|webp|gif)(\?|$)/i.test(u) ||
      /\.(png|jpe?g|webp|gif)$/i.test(n)
    );
  };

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
            type="button"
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
                {matchedClass?.name_bn || selectedApp.class_id}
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
              <span className="font-semibold">{selectedApp.dob || 'উল্লেখ নেই'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">জন্ম নিবন্ধন নম্বর</span>
              <span className="font-semibold font-mono">{selectedApp.birth_reg_no || 'উল্লেখ নেই'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">রক্তের গ্রুপ ও ধর্ম</span>
              <span className="font-semibold">
                {[selectedApp.blood_group, selectedApp.religion].filter(Boolean).join(', ') || 'উল্লেখ নেই'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">পিতার নাম ও পেশা</span>
              <span className="font-semibold">{selectedApp.father_name} {selectedApp.father_name_en ? `(${selectedApp.father_name_en})` : ''} - {selectedApp.father_occupation || 'উল্লেখ নেই'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">মাতার নাম ও পেশা</span>
              <span className="font-semibold">{selectedApp.mother_name} {selectedApp.mother_name_en ? `(${selectedApp.mother_name_en})` : ''} - {selectedApp.mother_occupation || 'উল্লেখ নেই'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">অভিভাবকের মোবাইল</span>
              <span className="font-semibold font-mono">{selectedApp.guardian_mobile}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">বর্তমান ঠিকানা</span>
              <span className="font-semibold">{selectedApp.present_address || 'উল্লেখ নেই'}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">বর্তমান স্ট্যাটাস</span>
              <span className="font-bold text-amber-600">{selectedApp.workflow_status}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[10px]">দাখিলের সময়</span>
              <span className="font-semibold">
                {selectedApp.submitted_at ? new Date(selectedApp.submitted_at).toLocaleString('bn-BD') : 'উল্লেখ নেই'}
              </span>
            </div>
            {selectedApp.admitted_student_id && (
              <div>
                <span className="text-slate-400 block text-[10px]">ভর্তিকৃত আইডি ও রোল</span>
                <span className="font-bold font-mono text-emerald-700 dark:text-emerald-400">
                  {selectedApp.admitted_student_id}
                  {selectedApp.admitted_roll_no ? ` (রোল: ${selectedApp.admitted_roll_no})` : ''}
                </span>
              </div>
            )}
          </div>

          {/* Drag and Drop Upload Section (Disabled/Read-only when Locked) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block font-semibold">শিক্ষার্থীর নথিপত্র (Uploaded Documents)</label>
              {isLocked && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                  <Lock className="w-3 h-3" /> নথি সংযোজন লকড
                </span>
              )}
            </div>
            {!isLocked && (
              <div
                className={`border-2 border-dashed rounded-xl p-5 flex flex-col items-center justify-center transition-colors ${isDragging ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'}`}
                onDragOver={onDragOver}
                onDragLeave={onDragLeave}
                onDrop={onDrop}
              >
                <UploadCloud className={`w-7 h-7 mb-1.5 ${isDragging ? 'text-emerald-500' : 'text-slate-400'}`} />
                <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                  ফাইল এখানে টেনে আনুন, অথবা{' '}
                  <label className="text-emerald-600 cursor-pointer hover:underline font-bold">
                    ব্রাউজ করুন
                    <input
                      type="file"
                      multiple
                      disabled={isLocked}
                      accept="application/pdf,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={onFileInput}
                    />
                  </label>
                </p>
                <p className="text-[10px] text-slate-500 mt-1">PDF, JPG, PNG, WEBP (সর্বোচ্চ ১ এমবি • ছবি অটো-কমপ্রেস হবে)</p>
              </div>
            )}

            {/* File List with Safe In-App Preview */}
            {localDocs.length > 0 ? (
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {localDocs.map((doc, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 gap-2">
                    <div className="flex items-center gap-2 overflow-hidden min-w-0">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-xs truncate">{doc.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSafePreviewUrl(doc.url) && (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="p-1 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 rounded"
                          title="নথি দেখুন"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => onRemoveDoc(idx)}
                          className="p-1 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/30 rounded"
                          title="নথি সরান"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              isLocked && (
                <p className="text-[11px] text-slate-400 italic">কোনো সংযুক্ত নথি নেই।</p>
              )
            )}

            {/* Inline Document Preview Drawer */}
            {previewDoc && isSafePreviewUrl(previewDoc.url) && (
              <div className="mt-2 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-slate-50 dark:bg-slate-800/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800 dark:text-slate-200 truncate">{previewDoc.name}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={previewDoc.url}
                      download={previewDoc.name}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                    >
                      <Download className="w-3 h-3" /> ডাউনলোড
                    </a>
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(null)}
                      className="p-1 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {isImageDataOrUrl(previewDoc.url, previewDoc.name) ? (
                  <img
                    src={previewDoc.url}
                    alt={previewDoc.name}
                    className="max-h-72 mx-auto rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-white"
                  />
                ) : (
                  <div className="p-4 text-center text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700">
                    এই ফাইলটি (PDF/নথি) দেখার জন্য উপরের <strong>ডাউনলোড</strong> বাটনে ক্লিক করুন।
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">বরাদ্দকৃত শাখা (Section)</label>
              <select
                value={selectedSection}
                onChange={(e) => setSelectedSection(e.target.value)}
                disabled={isLocked}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
              >
                {sectionOptions.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold mb-1">
                অফিশিয়াল ভর্তি ফি (টাকা)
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
                disabled={isFeeInputLocked}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono tabular-nums font-bold focus:outline-hidden focus:ring-2 focus:ring-emerald-500 disabled:opacity-60"
              />
            </div>

            <div>
              <label className="block font-semibold mb-1">
                ভর্তি ফি লেজার অবস্থা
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
                  বকেয়া (Due)
                </button>
                <button
                  type="button"
                  disabled={isPaymentModeLocked}
                  onClick={() => setAdmissionPaymentStatus('Paid')}
                  title={!canManageFinance ? 'নগদ আদায়ের অনুমতি কেবল হিসাবরক্ষক বা অ্যাডমিনের' : undefined}
                  className={`p-2.5 rounded-xl border text-[11px] font-bold transition-colors disabled:opacity-50 ${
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

          {!isLocked && !canManageFinance && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-xl px-3 py-2">
              নির্ধারিত ভর্তি ফি পরিবর্তন বা সরাসরি নগদ আদায় (Paid) করার অনুমতি কেবল হিসাবরক্ষক বা অ্যাডমিনের রয়েছে। আপনি বকেয়া (Due) হিসেবে ভর্তি অনুমোদন করতে পারবেন।
            </p>
          )}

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
                  শিক্ষার্থী তালিকা ও ফি লেজার অ্যাটমিকভাবে তৈরি হয়েছে। নিরাপত্তার স্বার্থে পুনঃ-অনুমোদন ও অপসারণ স্থায়ীভাবে বন্ধ রাখা হয়েছে।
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
                  <strong>'চূড়ান্ত ভর্তি (Approve & Admit)'</strong> চাপলে একক লকড ধাপে শিক্ষার্থী আইডি, নির্বাচিত শাখার ({selectedSection}) রোল, ফি লেজার ইনভয়েস এবং সুরক্ষিত লগইন অ্যাকাউন্ট তৈরি হবে।
                </p>
              </div>
            </div>
          )}

          {/* Inline Delete Confirmation Banner (Authorized Admins/Principals, Non-Approved Only) */}
          {confirmDeleteOpen && canDeleteAdmission && !isTerminalApproved && onDeleteApplication && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-rose-800 dark:text-rose-200">
                আপনি কি নিশ্চিতভাবে এই আবেদনটি ({selectedApp.application_no}) মুছে ফেলতে চান?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-semibold"
                >
                  না, রাখুন
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => onDeleteApplication(selectedApp.id)}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold disabled:opacity-50"
                >
                  {isDeleting ? 'মুছে ফেলা হচ্ছে...' : 'হ্যাঁ, মুছে ফেলুন'}
                </button>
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
              {canDeleteAdmission && !isTerminalApproved && onDeleteApplication && !confirmDeleteOpen && (
                <button
                  type="button"
                  disabled={isUpdatingWorkflow || isDeleting}
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-100/70 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 hover:bg-rose-100 border border-rose-200 dark:border-rose-800 flex items-center gap-1 disabled:opacity-50 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>মুছুন</span>
                </button>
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
