import React, { useState } from 'react';
import { Institution, IssuedDocument, Teacher } from '../../../types';
import { FileCheck2, Printer } from 'lucide-react';
import { formatSafeDateGb } from './teacherPortalHelpers';
import { getLocalIsoDate } from '../../../utils/deletePermissions';

interface TeacherDocumentsTabProps {
  teacher: Teacher;
  institution: Institution;
  teacherDocuments: IssuedDocument[];
  onSelectDocToView: (doc: any) => void;
  issueDocument: (doc: any) => Promise<{ success: boolean; document?: any; error?: string }> | any;
  showToast: (msg: string, type?: any) => void;
}

export const TeacherDocumentsTab: React.FC<TeacherDocumentsTabProps> = ({
  teacher,
  institution,
  teacherDocuments,
  onSelectDocToView,
  issueDocument,
  showToast,
}) => {
  const [isRequestingDoc, setIsRequestingDoc] = useState(false);
  const [docReqType, setDocReqType] = useState('Experience Certificate');
  const [docReason, setDocReason] = useState('');

  const handleSubmitDocRequest = async () => {
    const cleanReason = docReason.trim();
    if (cleanReason.length < 3) {
      showToast('অনুগ্রহ করে আবেদনের সংক্ষিপ্ত কারণ (কমপক্ষে ৩ অক্ষর) লিখুন।', 'warning');
      return;
    }

    const alreadyPending = (teacherDocuments || []).some(
      (d) =>
        String(d.document_type || '') === docReqType &&
        String(d.status || '') === 'Pending'
    );
    if (alreadyPending) {
      showToast('এই সনদের জন্য আপনার একটি আবেদন ইতিমধ্যেই অনুমোদনের অপেক্ষায় রয়েছে।', 'warning');
      return;
    }

    const calcExpYears =
      teacher.experience_years ??
      (teacher.joining_date && !Number.isNaN(new Date(teacher.joining_date).getTime())
        ? Math.max(1, new Date().getFullYear() - new Date(teacher.joining_date).getFullYear())
        : 1);
    const actualSalary = Number(teacher.salary_amount ?? (teacher as any).salary ?? 0);

    const res = await issueDocument({
      institution_id: institution?.id || 'inst-001',
      document_type: docReqType as any,
      recipient_id: teacher.teacher_id || teacher.id,
      recipient_name: teacher.name_bn,
      class_or_designation: teacher.designation,
      issue_date: getLocalIsoDate(),
      status: 'Pending',
      digital_signature_present: false,
      meta_payload: {
        name_bn: teacher.name_bn,
        name_en: teacher.name_en,
        teacher_id: teacher.teacher_id,
        designation: teacher.designation,
        department: teacher.department,
        joining_date: teacher.joining_date,
        experience_years: `${calcExpYears} বছর`,
        salary_amount: actualSalary > 0 ? `${actualSalary}/-` : 'নির্ধারিত নয়',
        mobile: teacher.mobile,
        blood_group: teacher.blood_group || '',
        photo_url: teacher.photo_url,
        request_reason: cleanReason,
      },
    });
    if (!res || res.success !== false) {
      showToast(
        `আপনার "${docReqType}"-এর আবেদন সফলভাবে জমা হয়েছে। অধ্যক্ষের অনুমোদনের পর ডাউনলোড করা যাবে।`,
        'success'
      );
      setDocReason('');
      setIsRequestingDoc(false);
    }
  };

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2">
      <div className="flex justify-between items-center bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm">
        <div>
          <h3 className="font-bold text-lg text-slate-900 dark:text-white">আপনার ডকুমেন্টস ও সনদ</h3>
          <p className="text-xs text-slate-500">প্রতিষ্ঠান কর্তৃক ইস্যুকৃত সকল ডকুমেন্ট</p>
        </div>
        <button
          type="button"
          onClick={() => setIsRequestingDoc(true)}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg shadow-sm transition-colors flex items-center gap-2 cursor-pointer"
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
                className="w-full p-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-sm"
              >
                <option value="Experience Certificate">অভিজ্ঞতার সনদ (Experience Certificate)</option>
                <option value="Salary Certificate">বেতন সনদ (Salary Certificate)</option>
                <option value="Character Certificate">চারিত্রিক সনদ</option>
                <option value="Teacher ID Card">আইডি কার্ড রি-ইস্যু</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">আবেদনের কারণ *</label>
              <input
                type="text"
                value={docReason}
                onChange={(e) => setDocReason(e.target.value)}
                placeholder="যেমন: ব্যাংক অ্যাকাউন্ট বা দাপ্তরিক কাজে প্রয়োজন..."
                maxLength={300}
                className="w-full p-2 border border-slate-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-700 text-sm"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleSubmitDocRequest}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold cursor-pointer"
            >
              আবেদন সাবমিট করুন
            </button>
            <button
              type="button"
              onClick={() => setIsRequestingDoc(false)}
              className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg text-sm font-semibold cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {teacherDocuments.length === 0 ? (
          <div className="col-span-full bg-slate-50 dark:bg-slate-800/50 p-8 rounded-2xl border border-slate-200 dark:border-slate-700 text-center">
            <FileCheck2 size={40} className="mx-auto text-slate-400 mb-3" />
            <p className="text-slate-500 font-medium">কোনো ডকুমেন্ট ইস্যু করা হয়নি</p>
          </div>
        ) : (
          teacherDocuments.map((doc) => {
            const isPending = doc.status === 'Pending';
            const isRevoked = doc.status === 'Revoked' || doc.status === 'Invalid' || doc.status === 'Cancelled';
            const isDisabled = isPending || isRevoked;
            return (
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
                  <span
                    className={`px-2 py-1 rounded text-[10px] font-bold ${
                      isPending
                        ? 'bg-amber-100 text-amber-700'
                        : isRevoked
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {isPending ? 'অনুমোদনের অপেক্ষায়' : isRevoked ? 'বাতিলকৃত' : 'অনুমোদিত (Approved)'}
                  </span>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 mb-4 space-y-1">
                  <p><strong>আবেদন/ইস্যুর তারিখ:</strong> {formatSafeDateGb(doc.issue_date)}</p>
                  {doc.meta_payload?.request_reason && (
                    <p><strong>কারণ:</strong> {doc.meta_payload.request_reason}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={isDisabled}
                  onClick={() => !isDisabled && onSelectDocToView(doc)}
                  className={`w-full py-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                    isDisabled
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                      : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 cursor-pointer'
                  }`}
                >
                  <Printer size={14} />
                  {isPending
                    ? 'অধ্যক্ষের অনুমোদনের অপেক্ষায়'
                    : isRevoked
                    ? 'ডকুমেন্টটি কর্তৃপক্ষ কর্তৃক বাতিলকৃত'
                    : 'ডাউনলোড / ভিউ'}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
