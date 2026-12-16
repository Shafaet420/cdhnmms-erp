import React, { useEffect, useState } from 'react';
import { AlertTriangle, FileCheck2, Printer, QrCode, X } from 'lucide-react';
import { Institution, IssuedDocument, Student } from '../../../types';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { getDefaultStudentPhoto, getStudentUnpaidDues } from './studentManagementHelpers';

interface StudentDocumentModalsProps {
  institution: Institution;
  classes: any[];
  guardians: any[];
  invoices: any[];
  viewingStudent: Student | null;
  showProfileModal: boolean;
  setShowProfileModal: (open: boolean) => void;
  showIdCardModal: boolean;
  setShowIdCardModal: (open: boolean) => void;
  viewingTCStudent: Student | null;
  viewingTCDoc?: IssuedDocument | null;
  setViewingTCStudent: (std: Student | null) => void;
  tcConfirmTarget: Student | null;
  setTcConfirmTarget: (std: Student | null) => void;
  tcReason: string;
  setTcReason: (val: string) => void;
  canManageStudents?: boolean;
  onOpenIdCard: (std: Student) => void;
  onRequestTCConfirm?: (std: Student) => void;
  onIssueTC: (std: Student, reason?: string, acknowledgedDues?: boolean) => Promise<void>;
}

export const StudentDocumentModals: React.FC<StudentDocumentModalsProps> = ({
  institution,
  classes,
  guardians,
  invoices,
  viewingStudent,
  showProfileModal,
  setShowProfileModal,
  showIdCardModal,
  setShowIdCardModal,
  viewingTCStudent,
  viewingTCDoc,
  setViewingTCStudent,
  tcConfirmTarget,
  setTcConfirmTarget,
  tcReason,
  setTcReason,
  canManageStudents = true,
  onOpenIdCard,
  onRequestTCConfirm,
  onIssueTC,
}) => {
  const [acknowledgeDues, setAcknowledgeDues] = useState(false);
  const [isIssuingTC, setIsIssuingTC] = useState(false);

  useEffect(() => {
    setAcknowledgeDues(false);
    setIsIssuingTC(false);
  }, [tcConfirmTarget?.id]);

  return (
    <>
      {/* 2. STUDENT DIGITAL PROFILE MODAL */}
      {showProfileModal && viewingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8">
            <div className="p-4 bg-emerald-800 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <img
                  src={viewingStudent.photo_url || getDefaultStudentPhoto(viewingStudent.gender)}
                  alt="Student"
                  className="w-10 h-10 rounded-xl object-cover border border-white/40 bg-slate-100"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = getDefaultStudentPhoto('Male');
                  }}
                />
                <div>
                  <h3 className="font-bold text-base">{viewingStudent.name_bn}</h3>
                  <p className="text-xs text-emerald-100">
                    ID: {viewingStudent.student_id} • রোল: {viewingStudent.roll_no}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowProfileModal(false)}
                className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
              {(() => {
                const viewingGuardian = (guardians || []).find((g) => g.id === viewingStudent.guardian_id);
                const fatherName = viewingStudent.father_name || viewingGuardian?.father_name_bn || 'তথ্য নেই';
                const motherName = viewingStudent.mother_name || viewingGuardian?.mother_name_bn || 'তথ্য নেই';
                const guardianPhone =
                  viewingStudent.guardian_mobile || viewingStudent.mobile || viewingGuardian?.phone || 'তথ্য নেই';

                return (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div>
                        <span className="text-slate-400 block text-[10px]">শ্রেণি ও শাখা</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {classes.find((c) => c.id === viewingStudent.class_id)?.name_bn} ({viewingStudent.section_id})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">রক্তের গ্রুপ</span>
                        <span className="font-bold text-rose-600">{viewingStudent.blood_group}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">জন্ম তারিখ</span>
                        <span className="font-medium text-slate-800 dark:text-slate-200">{viewingStudent.dob}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">অভিভাবক মোবাইল</span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">{guardianPhone}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
                      <div>
                        <span className="text-slate-400 block text-[10px]">পিতার নাম</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{fatherName}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">মাতার নাম</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{motherName}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">বর্তমান ঠিকানা</span>
                        <span className="text-slate-700 dark:text-slate-300">
                          {viewingStudent.present_address || 'তথ্য নেই'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[10px]">স্থায়ী ঠিকানা</span>
                        <span className="text-slate-700 dark:text-slate-300">
                          {viewingStudent.permanent_address || 'তথ্য নেই'}
                        </span>
                      </div>
                    </div>
                  </>
                );
              })()}

              <div>
                <h4 className="font-bold text-slate-900 dark:text-white text-xs mb-2 flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-emerald-600" />
                  <span>ইস্যুকৃত ডকুমেন্টস ও কুইক অ্যাকশন</span>
                </h4>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      setShowProfileModal(false);
                      onOpenIdCard(viewingStudent);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800 flex items-center gap-1.5 hover:bg-emerald-100"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>আইডি কার্ড প্রিন্ট</span>
                  </button>
                  {canManageStudents && (
                    <button
                      onClick={() =>
                        onRequestTCConfirm
                          ? onRequestTCConfirm(viewingStudent)
                          : onIssueTC(viewingStudent)
                      }
                      className="px-3 py-1.5 rounded-lg bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-semibold border border-amber-200 dark:border-amber-800 flex items-center gap-1.5 hover:bg-amber-100"
                    >
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>ছাড়পত্র (TC) ইস্যু</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. ID CARD RENDER MODAL */}
      {showIdCardModal && viewingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-3xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-3 sm:p-4 bg-emerald-800 text-white flex items-center justify-between gap-2 shrink-0 no-print">
              <h3 className="font-bold text-xs sm:text-base flex items-center gap-2 truncate">
                <QrCode className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="truncate">শিক্ষার্থী স্মার্ট আইডি কার্ড ও কিউআর জেনারেটর</span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    printElement(
                      (document.querySelector('#student-id-modal-print-area .print-area') as HTMLElement) ||
                        document.getElementById('student-id-modal-print-area'),
                      `Student ID Card - ${viewingStudent.name_bn}`
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                  title="আইডি কার্ড প্রিন্ট / ডাউনলোড"
                >
                  <Printer className="w-4 h-4" />
                  <span>প্রিন্ট / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowIdCardModal(false)}
                  className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div id="student-id-modal-print-area" className="flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6">
              {(() => {
                const viewingGuardian = (guardians || []).find((g) => g.id === viewingStudent.guardian_id);
                return (
                  <DocumentRenderer
                    documentType="Student ID Card"
                    data={{
                      ...viewingStudent,
                      class_name: classes.find((c) => c.id === viewingStudent.class_id)?.name_bn,
                      father_name: viewingStudent.father_name || viewingGuardian?.father_name_bn,
                      mother_name: viewingStudent.mother_name || viewingGuardian?.mother_name_bn,
                      guardian_mobile:
                        viewingStudent.guardian_mobile || viewingStudent.mobile || viewingGuardian?.phone,
                    }}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* 3.1. TRANSFER CERTIFICATE (TC) PREVIEW MODAL */}
      {viewingTCStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-4xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-3 sm:p-4 bg-amber-800 text-white flex items-center justify-between gap-2 shrink-0 no-print">
              <h3 className="font-bold text-xs sm:text-base flex items-center gap-2 truncate">
                <FileCheck2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="truncate">স্থানান্তর ছাড়পত্র (Transfer Certificate)</span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    printElement(
                      (document.querySelector('#student-tc-modal-print-area .print-area') as HTMLElement) ||
                        document.getElementById('student-tc-modal-print-area'),
                      `Transfer Certificate - ${viewingTCStudent.name_bn}`
                    )
                  }
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
                  title="ছাড়পত্র প্রিন্ট / ডাউনলোড"
                >
                  <Printer className="w-4 h-4" />
                  <span>প্রিন্ট / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingTCStudent(null)}
                  className="p-1 rounded-lg text-amber-100 hover:bg-white/10 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div id="student-tc-modal-print-area" className="flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6">
              {(() => {
                const classObj = classes.find((c) => c.id === viewingTCStudent.class_id);
                const viewingGuardian = (guardians || []).find((g) => g.id === viewingTCStudent.guardian_id);
                const className = classObj?.name_bn || viewingTCStudent.class_id;
                const unpaidDue = getStudentUnpaidDues(invoices, viewingTCStudent);
                const duesStatusText =
                  unpaidDue > 0
                    ? `বকেয়া রয়েছে (৳${unpaidDue.toLocaleString('bn-BD')})`
                    : 'হ্যাঁ (পরিশোধিত)';
                return (
                  <DocumentRenderer
                    documentType="Transfer Certificate"
                    data={{
                      recipient_name: viewingTCStudent.name_bn,
                      name_bn: viewingTCStudent.name_bn,
                      recipient_id: viewingTCStudent.student_id,
                      student_id: viewingTCStudent.student_id,
                      father_name: viewingTCStudent.father_name || viewingGuardian?.father_name_bn,
                      mother_name: viewingTCStudent.mother_name || viewingGuardian?.mother_name_bn,
                      class_name: className,
                      roll_no: viewingTCStudent.roll_no || '০১',
                      address:
                        viewingTCStudent.present_address ||
                        institution.address_bn ||
                        institution.address ||
                        'প্রযোজ্য নয়',
                      serial_no: viewingTCDoc?.serial_no,
                      qr_token: viewingTCDoc?.qr_token,
                      signed_token: viewingTCDoc?.meta_payload?.signed_token || viewingTCDoc?.qr_token,
                      mobile: viewingTCStudent.guardian_mobile || viewingTCStudent.mobile,
                      issue_date: viewingTCDoc?.issue_date || getLocalIsoDate(),
                      meta_payload: {
                        reason: tcReason.trim() || 'অভিভাবকের আবেদনক্রমে',
                        conduct: 'উত্তম ও চরিত্রবান',
                        cleared_dues: duesStatusText,
                        father_name: viewingTCStudent.father_name || viewingGuardian?.father_name_bn,
                        mother_name: viewingTCStudent.mother_name || viewingGuardian?.mother_name_bn,
                        class_name: className,
                        roll_no: viewingTCStudent.roll_no || '০১',
                        address:
                          viewingTCStudent.present_address ||
                          institution.address_bn ||
                          institution.address ||
                          'প্রযোজ্য নয়',
                        mobile: viewingTCStudent.guardian_mobile || viewingTCStudent.mobile,
                      },
                    }}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* 6. TRANSFER CERTIFICATE (TC) CONFIRMATION MODAL */}
      {tcConfirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-4 bg-amber-600 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm sm:text-base flex items-center gap-2">
                <FileCheck2 className="w-5 h-5" />
                <span>ছাড়পত্র (TC) ইস্যু নিশ্চিতকরণ</span>
              </h3>
              <button
                type="button"
                onClick={() => setTcConfirmTarget(null)}
                className="p-1 rounded-lg text-amber-100 hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1">
                <p className="font-bold text-sm text-slate-900 dark:text-white">{tcConfirmTarget.name_bn}</p>
                <p className="text-slate-500">
                  আইডি: <span className="font-mono font-bold">{tcConfirmTarget.student_id}</span> • রোল:{' '}
                  {tcConfirmTarget.roll_no} • শ্রেণি:{' '}
                  {classes.find((c) => c.id === tcConfirmTarget.class_id)?.name_bn || tcConfirmTarget.class_id}
                </p>
              </div>

              {(() => {
                const unpaid = getStudentUnpaidDues(invoices, tcConfirmTarget);
                if (unpaid > 0) {
                  return (
                    <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 space-y-2.5">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">সতর্কতা: অপরিশোধিত বকেয়া ফি পাওয়া গেছে</p>
                          <p className="mt-0.5 leading-relaxed">
                            এই শিক্ষার্থীর নামে মোট{' '}
                            <strong className="font-mono tabular-nums text-amber-950 dark:text-amber-100">
                              ৳{unpaid.toLocaleString('bn-BD')}
                            </strong>{' '}
                            বকেয়া রয়েছে। ছাড়পত্রে বকেয়ার তথ্য উল্লেখ থাকবে এবং তা সার্ভার অডিট লগে সংরক্ষিত হবে।
                          </p>
                        </div>
                      </div>
                      <label className="flex items-start gap-2 pt-2 border-t border-amber-200 dark:border-amber-800 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={acknowledgeDues}
                          onChange={(e) => setAcknowledgeDues(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                        />
                        <span className="font-semibold text-[11px] text-amber-950 dark:text-amber-100">
                          আমি বকেয়া উল্লেখসহ টিসি ইস্যু নিশ্চিত করছি
                        </span>
                      </label>
                    </div>
                  );
                }
                return (
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200">
                    <p className="font-bold">সকল বকেয়া পরিশোধিত রয়েছে।</p>
                  </div>
                );
              })()}

              <div>
                <label className="block font-semibold mb-1 text-slate-700 dark:text-slate-300">
                  ছাড়পত্রের কারণ (Reason for TC)
                </label>
                <input
                  type="text"
                  value={tcReason}
                  onChange={(e) => setTcReason(e.target.value)}
                  placeholder="উদা: অভিভাবকের আবেদনক্রমে / স্থানান্তরজনিত কারণে"
                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <p className="text-[11px] text-slate-500">
                নিশ্চিত করলে শিক্ষার্থীর স্ট্যাটাস <strong>Transferred</strong> হবে এবং অফিশিয়াল ছাড়পত্র (TC) তৈরি হবে।
              </p>

              {(() => {
                const unpaid = getStudentUnpaidDues(invoices, tcConfirmTarget);
                const isBlockedByUnacknowledgedDues = unpaid > 0 && !acknowledgeDues;
                return (
                  <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={isIssuingTC}
                      onClick={() => setTcConfirmTarget(null)}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold whitespace-nowrap disabled:opacity-50"
                    >
                      বাতিল
                    </button>
                    <button
                      type="button"
                      disabled={isIssuingTC || isBlockedByUnacknowledgedDues}
                      onClick={async () => {
                        if (isIssuingTC || isBlockedByUnacknowledgedDues) return;
                        const target = tcConfirmTarget;
                        const ack = unpaid > 0 ? acknowledgeDues : true;
                        setIsIssuingTC(true);
                        try {
                          await onIssueTC(target, tcReason, ack);
                          setTcConfirmTarget(null);
                        } finally {
                          setIsIssuingTC(false);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold flex items-center gap-1.5 shadow-sm whitespace-nowrap"
                    >
                      <FileCheck2 className="w-4 h-4" />
                      <span>{isIssuingTC ? 'প্রক্রিয়াধীন...' : 'ছাড়পত্র ইস্যু নিশ্চিত করুন'}</span>
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
