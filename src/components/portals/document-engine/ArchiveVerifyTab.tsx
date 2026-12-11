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
import { DocTypeOption, DOCUMENT_OPTIONS } from './documentOptions';

interface ArchiveVerifyTabProps {
  issuedDocuments: IssuedDocument[];
  students: any[];
  selectedExamId: string;
  customLeavingReason: string;
  buildStudentDocumentData: (
    rawStudent: any,
    targetDoc: DocTypeOption,
    customSerialOverride?: string,
    examIdOverride?: string
  ) => any;
  issueDocument: (doc: any) => void;
  revokeDocument: (id: string, reason?: string) => void;
  deleteDocument: (id: string) => void;
  onLoadArchivedDoc: (doc: IssuedDocument) => void;
  showToast: (msg: string, type?: 'success' | 'info' | 'error') => void;
}

export const ArchiveVerifyTab: React.FC<ArchiveVerifyTabProps> = ({
  issuedDocuments,
  students,
  selectedExamId,
  customLeavingReason,
  buildStudentDocumentData,
  issueDocument,
  revokeDocument,
  deleteDocument,
  onLoadArchivedDoc,
  showToast,
}) => {
  const [archiveSearch, setArchiveSearch] = useState<string>('');
  const [verifyTokenInput, setVerifyTokenInput] = useState<string>('');
  const [verifiedDocResult, setVerifiedDocResult] = useState<IssuedDocument | null | 'not_found'>(null);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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

  const handleVerifyToken = () => {
    if (!verifyTokenInput.trim()) return;
    const q = verifyTokenInput.trim().toLowerCase();
    const found = issuedDocuments.find(
      (d) =>
        d.qr_token?.toLowerCase() === q ||
        d.serial_no?.toLowerCase() === q ||
        d.recipient_id?.toLowerCase() === q
    );
    setVerifiedDocResult(found || 'not_found');
  };

  return (
    <div className="space-y-6">
      {/* Live QR Verification Inspector Box */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="w-5 h-5 text-emerald-700" />
          <h2 className="text-sm font-black text-slate-900">ডকুমেন্ট সতত্য ও কিউআর কোড যাচাইকরণ (Security Verification)</h2>
        </div>
        <p className="text-xs text-slate-500 mb-4">
          যেকোনো সনদের কিউআর টোকেন বা সিরিয়াল নম্বর দিয়ে সরাসরি যাচাই করুন যে সনদটি অত্র প্রতিষ্ঠান কর্তৃক ইস্যুকৃত কিনা।
        </p>

        <div className="flex gap-2 max-w-xl">
          <input
            type="text"
            placeholder="সিরিয়াল নং বা কিউআর টোকেন লিখুন (e.g. DOC-2026-0012)..."
            value={verifyTokenInput}
            onChange={(e) => setVerifyTokenInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleVerifyToken();
            }}
            className="flex-1 text-xs font-semibold p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-emerald-600"
          />
          <button
            onClick={handleVerifyToken}
            className="px-5 py-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>যাচাই করুন</span>
          </button>
        </div>

        {/* Verification Result Card */}
        {verifiedDocResult && verifiedDocResult !== 'not_found' && (
          <div
            className={`mt-4 p-4 rounded-xl border flex items-start gap-3 ${
              verifiedDocResult.status === 'Invalid' ||
              verifiedDocResult.status === 'Revoked' ||
              verifiedDocResult.status === 'Cancelled'
                ? 'bg-rose-50 border-rose-200'
                : verifiedDocResult.status === 'Pending'
                ? 'bg-amber-50 border-amber-200'
                : 'bg-emerald-50 border-emerald-200'
            }`}
          >
            {verifiedDocResult.status === 'Invalid' ||
            verifiedDocResult.status === 'Revoked' ||
            verifiedDocResult.status === 'Cancelled' ? (
              <Ban className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            ) : verifiedDocResult.status === 'Pending' ? (
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            )}
            <div className="text-xs space-y-1">
              <p
                className={`font-bold text-sm ${
                  verifiedDocResult.status === 'Invalid' ||
                  verifiedDocResult.status === 'Revoked' ||
                  verifiedDocResult.status === 'Cancelled'
                    ? 'text-rose-950'
                    : verifiedDocResult.status === 'Pending'
                    ? 'text-amber-950'
                    : 'text-emerald-950'
                }`}
              >
                {verifiedDocResult.status === 'Invalid' ||
                verifiedDocResult.status === 'Revoked' ||
                verifiedDocResult.status === 'Cancelled'
                  ? '✗ এই ডকুমেন্টটি কর্তৃপক্ষ কর্তৃক বাতিলকৃত (Revoked / Invalid)'
                  : verifiedDocResult.status === 'Pending'
                  ? '⏳ এই ডকুমেন্টটি এখনো চূড়ান্ত অনুমোদনের অপেক্ষায় রয়েছে (Pending Approval)'
                  : '✓ আসল ও বৈধ প্রাতিষ্ঠানিক ডকুমেন্ট'}
              </p>
              <p className="text-slate-800">
                <strong>প্রাপকের নাম:</strong> {verifiedDocResult.recipient_name} (আইডি: {verifiedDocResult.recipient_id})
              </p>
              <p className="text-slate-800">
                <strong>ডকুমেন্টের ধরন:</strong> {verifiedDocResult.document_type} • <strong>সিরিয়াল:</strong>{' '}
                {verifiedDocResult.serial_no}
              </p>
              <p className="text-slate-600 text-[11px]">
                ইস্যুর তারিখ: {verifiedDocResult.issue_date} •{' '}
                {verifiedDocResult.digital_signature_present ? 'ডিজিটাল স্বাক্ষর অনুমোদিত' : 'স্বাক্ষর সংযুক্ত হয়নি'}
              </p>
            </div>
          </div>
        )}

        {verifiedDocResult === 'not_found' && (
          <div className="mt-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-rose-600" />
            <span>কোনো রেকর্ড পাওয়া যায়নি! টোকেন বা সিরিয়াল নম্বরটি সঠিক নয়।</span>
          </div>
        )}
      </div>

      {/* Issued Documents Register Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-emerald-700" />
            <h3 className="text-xs font-bold text-slate-800">ইস্যুকৃত সকল অফিসিয়াল ডকুমেন্টের রেজিস্টার</h3>
            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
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
              className="w-full text-xs font-medium pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg focus:outline-emerald-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100/70 border-b border-slate-200 text-[11px] font-bold text-slate-600">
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
            <tbody className="divide-y divide-slate-100">
              {filteredArchive.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center p-8 text-slate-400 font-medium">
                    কোনো ইস্যুকৃত ডকুমেন্ট রেকর্ড পাওয়া যায়নি
                  </td>
                </tr>
              ) : (
                filteredArchive.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-bold text-emerald-800">{doc.serial_no}</td>
                    <td className="p-3 font-bold text-slate-800">{doc.document_type}</td>
                    <td className="p-3 font-bold text-slate-900">{doc.recipient_name}</td>
                    <td className="p-3 font-mono text-slate-500">{doc.recipient_id}</td>
                    <td className="p-3 text-slate-600">{doc.class_or_designation}</td>
                    <td className="p-3 text-slate-600">{doc.issue_date}</td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          doc.status === 'Invalid' || doc.status === 'Revoked' || doc.status === 'Cancelled'
                            ? 'bg-rose-100 text-rose-800'
                            : doc.status === 'Pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {doc.status === 'Invalid' || doc.status === 'Revoked' || doc.status === 'Cancelled'
                          ? 'বাতিলকৃত (Revoked)'
                          : doc.status === 'Pending'
                          ? 'অনুমোদনের অপেক্ষায় (Pending)'
                          : 'বৈধ (Valid)'}
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {doc.status === 'Pending' && (
                          <button
                            onClick={() => {
                              const targetOpt =
                                DOCUMENT_OPTIONS.find(
                                  (d) =>
                                    d.name_en === doc.document_type ||
                                    d.rendererDocType === doc.document_type ||
                                    d.name_bn === doc.document_type
                                ) || DOCUMENT_OPTIONS[0];
                              const matchedStd = students.find(
                                (s) =>
                                  s.student_id === doc.recipient_id ||
                                  s.id === doc.recipient_id ||
                                  s.name_bn === doc.recipient_name
                              );
                              const enrichedPayload = matchedStd
                                ? {
                                    ...buildStudentDocumentData(matchedStd, targetOpt, doc.serial_no, doc.meta_payload?.exam_id || selectedExamId),
                                    ...(doc.meta_payload || {}),
                                    leaving_reason: doc.meta_payload?.leaving_reason || doc.meta_payload?.reason || customLeavingReason,
                                  }
                                : doc.meta_payload || {};

                              issueDocument({
                                ...doc,
                                status: 'Valid',
                                digital_signature_present: true,
                                issue_date: new Date().toISOString().split('T')[0],
                                meta_payload: enrichedPayload,
                              });
                              showToast(`"${doc.recipient_name}"-এর ${doc.document_type} সফলভাবে অনুমোদন ও ইস্যু করা হয়েছে।`, 'success');
                            }}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                            title="আবেদনটি অনুমোদন ও ইস্যু করুন"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>অনুমোদন</span>
                          </button>
                        )}
                        <button
                          onClick={() => onLoadArchivedDoc(doc)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-slate-700 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                          title="প্রাকদর্শন ও প্রিন্ট"
                        >
                          <Eye className="w-3 h-3" />
                          <span>ভিউ</span>
                        </button>

                        {doc.status !== 'Invalid' && doc.status !== 'Revoked' && doc.status !== 'Cancelled' && (
                          <button
                            onClick={() => {
                              if (confirmRevokeId !== doc.id) {
                                setConfirmRevokeId(doc.id);
                                return;
                              }
                              setConfirmRevokeId(null);
                              revokeDocument(doc.id, 'কর্তৃপক্ষ কর্তৃক প্রত্যাহার');
                              showToast(`ডকুমেন্ট (${doc.serial_no}) সফলভাবে বাতিল ও প্রত্যাহার করা হয়েছে।`, 'info');
                            }}
                            onBlur={() => {
                              if (confirmRevokeId === doc.id) setConfirmRevokeId(null);
                            }}
                            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-0.5 ${
                              confirmRevokeId === doc.id
                                ? 'bg-amber-600 text-white hover:bg-amber-700'
                                : 'bg-amber-50 hover:bg-amber-100 text-amber-700'
                            }`}
                            title="সনদটি বাতিল ঘোষণা করুন"
                          >
                            <Ban className="w-3 h-3" />
                            <span>{confirmRevokeId === doc.id ? 'নিশ্চিত?' : 'বাতিল'}</span>
                          </button>
                        )}

                        <button
                          onClick={() => {
                            if (confirmDeleteId !== doc.id) {
                              setConfirmDeleteId(doc.id);
                              return;
                            }
                            setConfirmDeleteId(null);
                            deleteDocument(doc.id);
                            showToast(`ডকুমেন্ট (${doc.serial_no}) আর্কাইভ থেকে মুছে ফেলা হয়েছে।`, 'info');
                          }}
                          onBlur={() => {
                            if (confirmDeleteId === doc.id) setConfirmDeleteId(null);
                          }}
                          className={`rounded transition-colors cursor-pointer flex items-center gap-1 ${
                            confirmDeleteId === doc.id
                              ? 'px-2 py-1 bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700'
                              : 'p-1 text-slate-400 hover:text-rose-600'
                          }`}
                          title="আর্কাইভ থেকে মুছুন"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {confirmDeleteId === doc.id && <span>নিশ্চিত?</span>}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
