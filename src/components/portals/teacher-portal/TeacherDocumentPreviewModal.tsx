import React from 'react';
import { Printer, X } from 'lucide-react';
import { Teacher } from '../../../types';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import { isSafeClientUrl } from '../../../utils/urlSanitizer';

interface TeacherDocumentPreviewModalProps {
  teacher: Teacher;
  docToView: any | null;
  onClose: () => void;
}

export const TeacherDocumentPreviewModal: React.FC<TeacherDocumentPreviewModalProps> = ({
  teacher,
  docToView,
  onClose,
}) => {
  if (!docToView) return null;

  const safePhoto = isSafeClientUrl(teacher?.photo_url, false) ? teacher.photo_url : undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-4xl max-h-[92dvh] overflow-y-auto shadow-2xl p-4 sm:p-6 space-y-4 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <X size={15} />
            <span>বন্ধ করুন</span>
          </button>
          <button
            type="button"
            onClick={() =>
              printElement(
                (document.querySelector('#teacher-portal-doc-view .print-area') as HTMLElement) ||
                  document.getElementById('teacher-portal-doc-view'),
                `${docToView.document_type || 'Document'} - ${teacher.name_bn}`
              )
            }
            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-all shadow-xs cursor-pointer"
          >
            <Printer size={15} />
            <span>প্রিন্ট / PDF ডাউনলোড</span>
          </button>
        </div>

        <div
          id="teacher-portal-doc-view"
          className="bg-white dark:bg-slate-800 p-2 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto"
        >
          <DocumentRenderer
            documentType={docToView.document_type}
            data={{
              ...teacher,
              ...(docToView.meta_payload || {}),
              photo_url: safePhoto,
              issue_date: docToView.issue_date,
              serial_no: docToView.serial_no,
              qr_token: docToView.qr_token,
              signed_token: docToView.meta_payload?.signed_token || docToView.qr_token,
              name_bn: teacher.name_bn,
              teacher_id: teacher.teacher_id,
              designation: teacher.designation,
            }}
          />
        </div>
      </div>
    </div>
  );
};
