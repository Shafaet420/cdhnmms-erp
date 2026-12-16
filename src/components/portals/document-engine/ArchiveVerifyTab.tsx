import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Eye,
  FileText,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { IssuedDocument } from '../../../types';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { verifyQRTokenWithServer } from '../../common/qr-scanner/qrScannerHelpers';
import { DocTypeOption, DOCUMENT_OPTIONS } from './documentOptions';

interface ArchiveVerifyTabProps {
  institutionId?: string;
  issuedDocuments: IssuedDocument[];
  students: any[];
  teachers?: any[];
  staffList?: any[];
  selectedExamId: string;
  customLeavingReason: string;
  canManageDocuments?: boolean;
  canDeleteDocuments?: boolean;
  buildStudentDocumentData: (
    rawStudent: any,
    targetDoc: DocTypeOption,
    customSerialOverride?: string,
    examIdOverride?: string
  ) => any;
  buildTeacherDocumentForPerson?: (
    personId: string,
    targetDoc: DocTypeOption,
    customSerialOverride?: string
  ) => any;
  issueDocument: (doc: any) => Promise<{ success: boolean; document?: any; error?: string }> | any;
  revokeDocument: (id: string, reason?: string) => Promise<{ success: boolean; error?: string }> | any;
  deleteDocument: (id: string) => Promise<{ success: boolean; error?: string }> | void;
  onLoadArchivedDoc: (doc: IssuedDocument) => void;
  showToast: (msg: string, type?: 'success' | 'info' | 'error' | 'warning') => void;
}

interface VerifiedDisplayRecord {
  status: string;
  isValid: boolean;
  recipient_name: string;
  recipient_id: string;
  document_type: string;
  serial_no: string;
  issue_date: string;
  digital_signature_present: boolean;
  revocation_reason?: string;
  tamperReason?: string;
  verifiedByServer?: boolean;
}

export const ArchiveVerifyTab: React.FC<ArchiveVerifyTabProps> = ({
  institutionId = 'inst-001',
  issuedDocuments,
  students,
  teachers = [],
  staffList = [],
  selectedExamId,
  customLeavingReason,
  canManageDocuments = false,
  canDeleteDocuments = false,
  buildStudentDocumentData,
  buildTeacherDocumentForPerson,
  issueDocument,
  revokeDocument,
  deleteDocument,
  onLoadArchivedDoc,
  showToast,
}) => {
  const [archiveSearch, setArchiveSearch] = useState<string>('');
  const [verifyTokenInput, setVerifyTokenInput] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [verifiedDocResult, setVerifiedDocResult] = useState<VerifiedDisplayRecord | null | 'not_found'>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);

  const filteredArchive = useMemo(() => {
    if (!archiveSearch.trim()) return issuedDocuments;
    const q = archiveSearch.toLowerCase();
    return issuedDocuments.filter(
      (doc) =>
        doc.serial_no?.toLowerCase().includes(q) ||
        doc.recipient_name?.toLowerCase().includes(q) ||
        doc.recipient_id?.toLowerCase().includes(q) ||
        doc.document_type?.toLowerCase().includes(q) ||
        doc.qr_token?.toLowerCase().includes(q)
    );
  }, [issuedDocuments, archiveSearch]);

  const handleVerifyToken = async () => {
    const raw = verifyTokenInput.trim();
    if (!raw || isVerifying) return;
    setIsVerifying(true);

    // 1. Authoritative server-side cryptographic + archive verification
    const serverOut = await verifyQRTokenWithServer(raw, institutionId);
    if (serverOut && (serverOut.result || serverOut.tamperError)) {
      const r = serverOut.result;
      setVerifiedDocResult({
        status: r?.status || (serverOut.tamperError ? 'TAMPER_DETECTED' : 'Invalid'),
        isValid: Boolean(r?.isValid) && !serverOut.tamperError,
        recipient_name: r?.recipient || 'অজ্ঞাত',
        recipient_id: r?.recipientId || '—',
        document_type: r?.title || r?.type || 'Official Document',
        serial_no: r?.serialNo || raw,
        issue_date: r?.issueDate || '—',
        digital_signature_present: Boolean(r?.hasDigitalSignature),
        revocation_reason: r?.details?.['বাতিলের_কারণ'],
        tamperReason: serverOut.tamperError || r?.tamperReason,
        verifiedByServer: true,
      });
      setIsVerifying(false);
      return;
    }

    // 2. Strict local exact match fallback (serial_no or qr_token ONLY — never loose recipient_id match)
    const q = raw.toLowerCase();
    const found = issuedDocuments.find(
      (d) =>
        d.qr_token?.toLowerCase() === q ||
        d.serial_no?.toLowerCase() === q ||
        String(d.meta_payload?.signed_token || '').toLowerCase() === q
    );
    if (found) {
      setVerifiedDocResult({
        status: found.status,
        isValid: found.status === 'Valid',
        recipient_name: found.recipient_name,
        recipient_id: found.recipient_id,
        document_type: found.document_type,
        serial_no: found.serial_no,
        issue_date: found.issue_date,
        digital_signature_present: Boolean(found.digital_signature_present),
        revocation_reason: found.meta_payload?.revocation_reason,
        verifiedByServer: false,
      });
    } else {
      setVerifiedDocResult('not_found');
    }
    setIsVerifying(false);
  };

  const handleApprovePending = async (doc: IssuedDocument) => {
    if (busyDocId) return;
    setBusyDocId(doc.id);
    try {
      const targetOpt =
        DOCUMENT_OPTIONS.find(
          (d) =>
            (doc.meta_payload?.document_code && d.id === doc.meta_payload.document_code) ||
            d.name_en === doc.document_type ||
            d.rendererDocType === doc.document_type ||
            d.name_bn === doc.document_type
        ) || DOCUMENT_OPTIONS[0];

      let enrichedPayload: Record<string, any> = { ...(doc.meta_payload || {}) };

      if (targetOpt.recipientType === 'teacher') {
        const matchedPerson =
          teachers.find((t) => t.teacher_id === doc.recipient_id || t.id === doc.recipient_id) ||
          staffList.find((s) => s.employee_id === doc.recipient_id || s.id === doc.recipient_id);
        if (matchedPerson && buildTeacherDocumentForPerson) {
          const built = buildTeacherDocumentForPerson(matchedPerson.id, targetOpt, doc.serial_no);
          enrichedPayload = {
            ...(doc.meta_payload || {}),
            ...built,
            request_reason: doc.meta_payload?.request_reason || doc.meta_payload?.reason || '',
            designation: built.designation || doc.class_or_designation,
            basic_salary: built.basic_salary,
            gross_salary: built.gross_salary,
            net_salary: built.net_salary,
            total_salary: built.total_salary,
            document_code: targetOpt.id,
          };
        }
      } else {
        const matchedStd = students.find(
          (s) => s.student_id === doc.recipient_id || s.id === doc.recipient_id
        );
        if (matchedStd) {
          const builtStudent = buildStudentDocumentData(
            matchedStd,
            targetOpt,
            doc.serial_no,
            doc.meta_payload?.exam_id || selectedExamId
          );
          enrichedPayload = {
            ...(doc.meta_payload || {}),
            ...builtStudent,
            leaving_reason: doc.meta_payload?.leaving_reason || doc.meta_payload?.reason || customLeavingReason,
            reason: doc.meta_payload?.reason || doc.meta_payload?.leaving_reason || '',
            document_code: targetOpt.id,
          };
        }
      }

      const res = await issueDocument({
        ...doc,
        status: 'Valid',
        digital_signature_present: true,
        issue_date: getLocalIsoDate(),
        meta_payload: enrichedPayload,
      });
      if (!res || res.success !== false) {
        showToast(`"${doc.recipient_name}"-এর ${doc.document_type} সফলভাবে অনুমোদন ও ইস্যু করা হয়েছে।`, 'success');
      }
    } finally {
      setBusyDocId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live QR Verification Inspector Box */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
          <h2 className="text-sm font-black text-slate-900 dark:text-white">
            ডকুমেন্ট সতত্য ও কিউআর কোড যাচাইকরণ (Server Security Verification)
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          যেকোনো সনদের সিরিয়াল নম্বর বা সাইনড কিউআর টোকেন (CDH-SIG:v1:...) দিয়ে সরাসরি সার্ভার আর্কাইভ ও ডিজিটাল সিগনেচার যাচাই করুন।
        </p>

        <div className="flex gap-2 max-w-xl">
          <input
            type="text"
            placeholder="সিরিয়াল নং বা কিউআর টোকেন লিখুন (e.g. DOC-2026-0012 বা CDH-SIG:v1:...)..."
            value={verifyTokenInput}
            onChange={(e) => setVerifyTokenInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleVerifyToken();
            }}
            className="flex-1 text-xs font-semibold p-3 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-emerald-600"
          />
          <button
            type="button"
            disabled={isVerifying}
            onClick={() => void handleVerifyToken()}
            className="px-5 py-3 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>{isVerifying ? 'যাচাই হচ্ছে...' : 'যাচাই করুন'}</span>
          </button>
        </div>

        {/* Verification Result Card */}
        {verifiedDocResult && verifiedDocResult !== 'not_found' && (
          <div
            className={`mt-4 p-4 rounded-xl border flex items-start gap-3 ${
              !verifiedDocResult.isValid && verifiedDocResult.status.includes('Pending')
                ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                : !verifiedDocResult.isValid
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
                : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
            }`}
          >
            {!verifiedDocResult.isValid && verifiedDocResult.status.includes('Pending') ? (
              <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            ) : !verifiedDocResult.isValid ? (
              <Ban className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-1">
              <p
                className={`font-bold text-sm ${
                  !verifiedDocResult.isValid && verifiedDocResult.status.includes('Pending')
                    ? 'text-amber-950 dark:text-amber-200'
                    : !verifiedDocResult.isValid
                    ? 'text-rose-950 dark:text-rose-200'
                    : 'text-emerald-950 dark:text-emerald-200'
                }`}
              >
                {verifiedDocResult.tamperReason
                  ? `✗ জাল বা বিকৃত সনদ: ${verifiedDocResult.tamperReason}`
                  : !verifiedDocResult.isValid
                  ? `✗ ${verifiedDocResult.status}`
                  : '✓ আসল ও বৈধ প্রাতিষ্ঠানিক ডকুমেন্ট'}
              </p>
              <p className="text-slate-800 dark:text-slate-200">
                <strong>প্রাপকের নাম:</strong> {verifiedDocResult.recipient_name} (আইডি: {verifiedDocResult.recipient_id})
              </p>
              <p className="text-slate-800 dark:text-slate-200">
                <strong>ডকুমেন্টের ধরন:</strong> {verifiedDocResult.document_type} • <strong>সিরিয়াল:</strong>{' '}
                {verifiedDocResult.serial_no}
              </p>
              {verifiedDocResult.revocation_reason && (
                <p className="text-rose-700 dark:text-rose-300 font-semibold">
                  বাতিলের কারণ: {verifiedDocResult.revocation_reason}
                </p>
              )}
              <p className="text-slate-600 dark:text-slate-400 text-[11px]">
                ইস্যুর তারিখ: {verifiedDocResult.issue_date} •{' '}
                {verifiedDocResult.digital_signature_present ? 'ডিজিটাল স্বাক্ষর অনুমোদিত' : 'স্বাক্ষর সংযুক্ত হয়নি'}
                {verifiedDocResult.verifiedByServer ? ' • সার্ভার যাচাইকৃত' : ''}
              </p>
            </div>
          </div>
        )}

        {verifiedDocResult === 'not_found' && (
          <div className="mt-4 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-300 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-rose-600 dark:text-rose-400" />
            <span>কোনো রেকর্ড পাওয়া যায়নি! সঠিক সিরিয়াল নম্বর বা QR টোকেন দিন।</span>
          </div>
        )}
      </div>

      {/* Issued Documents Register Table */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">ইস্যুকৃত সকল অফিসিয়াল ডকুমেন্টের রেজিস্টার</h3>
            <span className="px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold">
              {filteredArchive.length} টি নথি
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="খুঁজুন (নাম, সিরিয়াল বা আইডি)..."
              value={archiveSearch}
              onChange={(e) => setArchiveSearch(e.target.value)}
              className="w-full text-xs font-medium pl-8 pr-3 py-2 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-emerald-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/70 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <th className="p-3">সিরিয়াল নম্বর</th>
                <th className="p-3">ডকুমেন্টের ধরন</th>
                <th className="p-3">প্রাপকের নাম</th>
                <th className="p-3">আইডি</th>
                <th className="p-3">শ্রেণি / পদবী</th>
                <th className="p-3">ইস্যু তারিখ</th>
                <th className="p-3 text-center">স্ট্যাটাস</th>
                <th className="p-3 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredArchive.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center p-8 text-slate-400 font-medium">
                    কোনো ইস্যুকৃত ডকুমেন্ট রেকর্ড পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                filteredArchive.map((doc) => {
                  const isRevoked =
                    doc.status === 'Invalid' || doc.status === 'Revoked' || doc.status === 'Cancelled';
                  const isPending = doc.status === 'Pending';
                  const canDeleteThisRow = canDeleteDocuments && (isPending || isRevoked);

                  return (
                    <tr key={doc.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="p-3 font-mono font-bold text-emerald-800 dark:text-emerald-400">{doc.serial_no}</td>
                      <td className="p-3 font-bold text-slate-800 dark:text-slate-200">{doc.document_type}</td>
                      <td className="p-3 font-bold text-slate-900 dark:text-white">{doc.recipient_name}</td>
                      <td className="p-3 font-mono text-slate-500 dark:text-slate-400">{doc.recipient_id}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{doc.class_or_designation}</td>
                      <td className="p-3 text-slate-600 dark:text-slate-300">{doc.issue_date}</td>
                      <td className="p-3 text-center">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            isRevoked
                              ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-800 dark:text-rose-300'
                              : isPending
                              ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300'
                          }`}
                        >
                          {isRevoked
                            ? 'বাতিলকৃত (Revoked)'
                            : isPending
                            ? 'অনুমোদনের অপেক্ষায় (Pending)'
                            : 'বৈধ (Valid)'}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPending && canManageDocuments && (
                            <button
                              type="button"
                              disabled={busyDocId === doc.id}
                              onClick={() => void handleApprovePending(doc)}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                              title="আবেদনটি অনুমোদন ও ইস্যু করুন"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{busyDocId === doc.id ? 'অপেক্ষা...' : 'অনুমোদন'}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onLoadArchivedDoc(doc)}
                            className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 hover:text-emerald-700 dark:hover:text-emerald-300 text-slate-700 dark:text-slate-200 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                            title="প্রাকদর্শন ও প্রিন্ট"
                          >
                            <Eye className="w-3 h-3" />
                            <span>ভিউ</span>
                          </button>

                          {!isRevoked && canManageDocuments && (
                            <button
                              type="button"
                              disabled={busyDocId === doc.id}
                              onClick={async () => {
                                if (busyDocId) return;
                                if (confirmRevokeId !== doc.id) {
                                  setConfirmRevokeId(doc.id);
                                  return;
                                }
                                setConfirmRevokeId(null);
                                setBusyDocId(doc.id);
                                try {
                                  const res = await revokeDocument(doc.id, 'কর্তৃপক্ষ কর্তৃক প্রত্যাহার');
                                  if (!res || res.success !== false) {
                                    showToast(`ডকুমেন্ট (${doc.serial_no}) সফলভাবে বাতিল ও প্রত্যাহার করা হয়েছে।`, 'info');
                                  }
                                } finally {
                                  setBusyDocId(null);
                                }
                              }}
                              onBlur={() => {
                                if (confirmRevokeId === doc.id) setConfirmRevokeId(null);
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 ${
                                confirmRevokeId === doc.id
                                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                                  : 'bg-amber-50 dark:bg-amber-900/30 hover:bg-amber-100 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                              }`}
                              title="অকার্যকর / বাতিল (Revoke) করুন"
                            >
                              <Ban className="w-3 h-3" />
                              <span>{busyDocId === doc.id ? 'অপেক্ষা...' : confirmRevokeId === doc.id ? 'নিশ্চিত বাতিল?' : 'বাতিল'}</span>
                            </button>
                          )}

                          {canDeleteThisRow && (
                            <button
                              type="button"
                              disabled={busyDocId === doc.id}
                              onClick={async () => {
                                if (busyDocId) return;
                                if (confirmDeleteId !== doc.id) {
                                  setConfirmDeleteId(doc.id);
                                  return;
                                }
                                setConfirmDeleteId(null);
                                setBusyDocId(doc.id);
                                try {
                                  await deleteDocument(doc.id);
                                } finally {
                                  setBusyDocId(null);
                                }
                              }}
                              onBlur={() => {
                                if (confirmDeleteId === doc.id) setConfirmDeleteId(null);
                              }}
                              className={`p-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1 ${
                                confirmDeleteId === doc.id
                                  ? 'bg-rose-600 text-white px-2 text-[10px] font-bold'
                                  : 'bg-rose-50 dark:bg-rose-900/30 hover:bg-rose-100 text-rose-700 dark:text-rose-300'
                              }`}
                              title="আর্কাইভ থেকে মুছে ফেলুন"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {confirmDeleteId === doc.id && <span>মুছুন?</span>}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
