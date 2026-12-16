import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  CircleDollarSign,
  CreditCard,
  FileCheck2,
  FileText,
  Lock,
  Printer,
  Unlock,
  X,
} from 'lucide-react';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import { getLocalIsoDate } from '../../../utils/deletePermissions';

interface StudentDocumentsTabProps {
  student: any;
  fatherName: string;
  motherName: string;
  guardianMobile: string;
  presentAddress: string;
  className: string;
  isAdmitCardPermitted: boolean;
  hasPublishedMarksheet?: boolean;
  totalDueAmount: number;
  studentDocuments: any[];
  issueDocument: (payload: any) => Promise<{ success: boolean; document?: any; error?: string }> | any;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  setActiveTab: (tab: any) => void;
}

export const StudentDocumentsTab: React.FC<StudentDocumentsTabProps> = ({
  student,
  fatherName,
  motherName,
  guardianMobile,
  presentAddress,
  className,
  isAdmitCardPermitted,
  hasPublishedMarksheet = false,
  totalDueAmount,
  studentDocuments,
  issueDocument,
  showToast,
  setActiveTab,
}) => {
  const [selectedDocToView, setSelectedDocToView] = useState<any>(null);
  const [isRequestingDoc, setIsRequestingDoc] = useState(false);
  const [isSubmittingDoc, setIsSubmittingDoc] = useState(false);
  const [docReqType, setDocReqType] = useState('Testimonial');
  const [docReason, setDocReason] = useState('');

  const statusLower = String(student?.status || 'active').toLowerCase();
  const isStudentActive = statusLower === 'active' || !student?.status;
  const studentStatusShort = isStudentActive
    ? 'সক্রিয় শিক্ষার্থী'
    : statusLower === 'transferred'
    ? 'ছাড়পত্রপ্রাপ্ত'
    : statusLower === 'graduated'
    ? 'উত্তীর্ণ / প্রাক্তন'
    : 'নিষ্ক্রিয়';

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2">
      {!selectedDocToView ? (
        <>
          {/* Quick Access to Main Institutional Documents with Permissions */}
          <div className="bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                প্রধান প্রাতিষ্ঠানিক ডকুমেন্টস ও অনুমোদন স্ট্যাটাস
              </h4>
              <span className="text-[11px] text-slate-500 font-medium">ইউজার অনুমতি সাপেক্ষে সরাসরি ডাউনলোডযোগ্য</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {/* ID Card */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200 dark:border-slate-600 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`p-2 rounded-lg ${
                        isStudentActive
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      <CreditCard size={18} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">শিক্ষার্থী আইডি কার্ড</p>
                      <span
                        className={`text-[10px] font-semibold flex items-center gap-1 ${
                          isStudentActive ? 'text-emerald-600' : 'text-amber-600'
                        }`}
                      >
                        <CheckCircle2 size={11} /> {studentStatusShort}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      isStudentActive
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {isStudentActive ? 'অনুমোদিত' : 'সীমিত'}
                  </span>
                </div>
                <button
                  onClick={() => setActiveTab('id_card')}
                  className="w-full py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Printer size={13} />
                  আইডি কার্ড দেখুন
                </button>
              </div>

              {/* Admit Card */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200 dark:border-slate-600 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`p-2 rounded-lg ${
                        isAdmitCardPermitted
                          ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {isAdmitCardPermitted ? <Unlock size={18} /> : <Lock size={18} />}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">পরীক্ষার প্রবেশপত্র</p>
                      <span
                        className={`text-[10px] font-semibold flex items-center gap-1 ${
                          isAdmitCardPermitted ? 'text-emerald-600' : 'text-rose-600'
                        }`}
                      >
                        {isAdmitCardPermitted
                          ? 'ফি ক্লিয়ারড'
                          : totalDueAmount > 0
                          ? `বকেয়া ৳${totalDueAmount}`
                          : studentStatusShort}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      isAdmitCardPermitted ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {isAdmitCardPermitted ? 'অনুমোদিত' : 'লক করা'}
                  </span>
                </div>
                <button
                  onClick={() =>
                    setActiveTab(isAdmitCardPermitted || totalDueAmount <= 0 ? 'admit_card' : 'fees')
                  }
                  className={`w-full py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer ${
                    isAdmitCardPermitted
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  {isAdmitCardPermitted ? (
                    <>
                      <Printer size={13} />
                      প্রবেশপত্র ডাউনলোড
                    </>
                  ) : totalDueAmount > 0 ? (
                    <>
                      <CircleDollarSign size={13} />
                      ফি পরিশোধ করুন
                    </>
                  ) : (
                    <>
                      <Lock size={13} />
                      বিস্তারিত দেখুন
                    </>
                  )}
                </button>
              </div>

              {/* Marksheet */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-700/40 rounded-xl border border-slate-200 dark:border-slate-600 flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 rounded-lg">
                      <Award size={18} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">একাডেমিক মার্কশীট</p>
                      <span
                        className={`text-[10px] font-semibold flex items-center gap-1 ${
                          hasPublishedMarksheet ? 'text-indigo-600' : 'text-amber-600'
                        }`}
                      >
                        <CheckCircle2 size={11} />{' '}
                        {hasPublishedMarksheet ? 'ফলাফল প্রকাশিত' : 'ফলাফল প্রক্রিয়াধীন'}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                      hasPublishedMarksheet
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {hasPublishedMarksheet ? 'প্রকাশিত' : 'অপেক্ষমান'}
                  </span>
                </div>
                <button
                  onClick={() => setActiveTab('results')}
                  className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Printer size={13} />
                  {hasPublishedMarksheet ? 'মার্কশীট ডাউনলোড' : 'ফলাফল দেখুন'}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
            <div>
              <h3 className="font-bold text-lg">আপনার ডকুমেন্টস ও সনদ</h3>
              <p className="text-xs text-slate-500">প্রতিষ্ঠান কর্তৃক ইস্যুকৃত সকল ডকুমেন্ট</p>
            </div>
            <button
              onClick={() => setIsRequestingDoc(true)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg shadow-sm transition-colors flex items-center gap-2"
            >
              <FileCheck2 size={16} />
              নতুন আবেদন
            </button>
          </div>

          {isRequestingDoc && (
            <div className="bg-emerald-50 dark:bg-emerald-900/20 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800">
              <h4 className="font-bold text-emerald-800 dark:text-emerald-400 mb-4">ডকুমেন্টের জন্য আবেদন করুন</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">ডকুমেন্টের ধরন</label>
                  <select
                    value={docReqType}
                    onChange={(e) => setDocReqType(e.target.value)}
                    className="w-full p-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700"
                  >
                    <option value="Testimonial">প্রশংসাপত্র (Testimonial)</option>
                    <option value="Transfer Certificate">ছাড়পত্র (Transfer Certificate)</option>
                    <option value="Character Certificate">চারিত্রিক সনদ</option>
                    <option value="Marksheet">মার্কশিট (Marksheet)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">আবেদনের কারণ</label>
                  <input
                    type="text"
                    value={docReason}
                    onChange={(e) => setDocReason(e.target.value)}
                    placeholder="সংক্ষেপে কারণ লিখুন (যেমন: উচ্চশিক্ষা / ভর্তি)..."
                    className="w-full p-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-slate-900 dark:text-white text-sm"
                  />
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={isSubmittingDoc}
                  onClick={async () => {
                    if (isSubmittingDoc) return;
                    const cleanReason = docReason.trim();
                    if (cleanReason.length < 3) {
                      showToast('অনুগ্রহ করে আবেদনের কারণ সংক্ষেপে লিখুন (কমপক্ষে ৩ অক্ষর)।', 'warning');
                      return;
                    }
                    const hasPendingSame = (studentDocuments || []).some(
                      (d) => d.document_type === docReqType && d.status === 'Pending'
                    );
                    if (hasPendingSame) {
                      showToast(`আপনার ${docReqType}-এর একটি আবেদন ইতিমধ্যেই অনুমোদনের অপেক্ষায় রয়েছে।`, 'warning');
                      return;
                    }
                    setIsSubmittingDoc(true);
                    try {
                      const res = await issueDocument({
                        institution_id: student?.institution_id || 'inst-001',
                        document_type: docReqType as any,
                        recipient_id: student?.student_id || student?.id,
                        recipient_name: student?.name_bn || 'শিক্ষার্থী',
                        class_or_designation: className,
                        issue_date: getLocalIsoDate(),
                        status: 'Pending',
                        meta_payload: {
                          student_name: student?.name_bn,
                          student_id: student?.student_id,
                          roll_no: student?.roll_no,
                          class_name: className,
                          father_name: fatherName,
                          mother_name: motherName,
                          guardian_mobile: guardianMobile,
                          address: presentAddress,
                          dob: student?.dob,
                          blood_group: student?.blood_group,
                          photo_url: student?.photo_url,
                          reason: cleanReason,
                        },
                        digital_signature_present: false,
                      });
                      if (!res || res.success !== false) {
                        showToast(`আপনার ${docReqType}-এর আবেদন সফলভাবে জমা দেওয়া হয়েছে (অনুমোদনের অপেক্ষায়)।`, 'success');
                        setIsRequestingDoc(false);
                        setDocReason('');
                      }
                    } finally {
                      setIsSubmittingDoc(false);
                    }
                  }}
                  className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmittingDoc ? 'জমা হচ্ছে...' : 'আবেদন সাবমিট করুন'}
                </button>
                <button
                  onClick={() => setIsRequestingDoc(false)}
                  className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-semibold hover:bg-slate-300 transition-colors"
                >
                  বাতিল
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {studentDocuments.length === 0 ? (
              <div className="col-span-full bg-slate-50 dark:bg-slate-800/50 p-8 rounded-2xl border border-slate-200 dark:border-slate-700 text-center">
                <FileCheck2 size={40} className="mx-auto text-slate-400 mb-3" />
                <p className="text-slate-500 font-medium">কোনো ডকুমেন্ট ইস্যু করা হয়নি</p>
              </div>
            ) : (
              studentDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 rounded-lg">
                        <FileCheck2 size={24} />
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-slate-900 dark:text-white">{doc.document_type}</h4>
                        <p className="text-[10px] text-slate-500 font-mono mt-0.5">#{doc.serial_no}</p>
                      </div>
                    </div>
                    {doc.status === 'Pending' ? (
                      <span className="px-2 py-1 bg-amber-100 text-amber-700 rounded text-[10px] font-bold">অনুমোদনের অপেক্ষায়</span>
                    ) : doc.status === 'Revoked' || doc.status === 'Invalid' || doc.status === 'Cancelled' ? (
                      <span className="px-2 py-1 bg-rose-100 text-rose-700 rounded text-[10px] font-bold">বাতিলকৃত</span>
                    ) : (
                      <span className="px-2 py-1 bg-emerald-100 text-emerald-700 rounded text-[10px] font-bold">
                        অনুমোদিত (Approved)
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-400 mb-4">
                    <p>
                      <strong>{doc.status === 'Pending' ? 'আবেদনের তারিখ:' : 'ইস্যুর তারিখ:'}</strong>{' '}
                      {(() => {
                        if (!doc.issue_date) return 'নির্ধারিত নয়';
                        const parsed = new Date(doc.issue_date);
                        return Number.isNaN(parsed.getTime())
                          ? String(doc.issue_date)
                          : parsed.toLocaleDateString('en-GB');
                      })()}
                    </p>
                  </div>
                  {doc.status === 'Pending' ? (
                    <div className="w-full py-2 bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 rounded-lg text-xs font-bold text-center">
                      অধ্যক্ষ / অফিস কর্তৃক অনুমোদনের পর ডাউনলোডযোগ্য হবে
                    </div>
                  ) : doc.status === 'Revoked' || doc.status === 'Invalid' || doc.status === 'Cancelled' ? (
                    <div className="w-full py-2 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/50 rounded-lg text-xs font-bold text-center">
                      ডকুমেন্টটি কর্তৃপক্ষ কর্তৃক বাতিলকৃত
                    </div>
                  ) : (
                    <button
                      onClick={() => setSelectedDocToView(doc)}
                      className="w-full py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2"
                    >
                      <Printer size={14} />
                      ডাউনলোড / ভিউ
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between no-print">
            <button
              onClick={() => setSelectedDocToView(null)}
              className="px-4 py-2 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors cursor-pointer"
            >
              <X size={16} /> ফিরে যান
            </button>
            <button
              type="button"
              onClick={() =>
                printElement(
                  (document.querySelector('#student-portal-doc-view .print-area') as HTMLElement) ||
                    document.getElementById('student-portal-doc-view'),
                  `${selectedDocToView.document_type} - ${student.name_bn}`
                )
              }
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-bold flex items-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <Printer size={16} />
              <span>প্রিন্ট / PDF ডাউনলোড</span>
            </button>
          </div>
          <div
            id="student-portal-doc-view"
            className="bg-white dark:bg-slate-800 p-3 sm:p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-x-auto"
          >
            <DocumentRenderer
              documentType={selectedDocToView.document_type}
              data={{
                ...student,
                father_name: selectedDocToView.meta_payload?.father_name || fatherName,
                mother_name: selectedDocToView.meta_payload?.mother_name || motherName,
                guardian_mobile: selectedDocToView.meta_payload?.guardian_mobile || guardianMobile,
                ...selectedDocToView.meta_payload,
                student_name: selectedDocToView.meta_payload?.student_name || selectedDocToView.recipient_name || student.name_bn,
                name_bn: selectedDocToView.meta_payload?.student_name || selectedDocToView.recipient_name || student.name_bn,
                name_en: selectedDocToView.meta_payload?.name_en || student.name_en,
                student_id: selectedDocToView.meta_payload?.student_id || selectedDocToView.recipient_id || student.student_id,
                class_name: selectedDocToView.meta_payload?.class_name || selectedDocToView.class_or_designation || className,
                roll_no: selectedDocToView.meta_payload?.roll_no || student.roll_no,
                photo_url: selectedDocToView.meta_payload?.photo_url || student.photo_url,
                issue_date: selectedDocToView.issue_date,
                serial_no: selectedDocToView.serial_no,
                qr_token: selectedDocToView.qr_token,
                signed_token: selectedDocToView.meta_payload?.signed_token || selectedDocToView.qr_token,
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
};
