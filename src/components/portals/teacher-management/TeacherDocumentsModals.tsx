import React from 'react';
import { Institution, IssuedDocument, Staff, Teacher } from '../../../types';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { printElement } from '../../../utils/printUtils';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { Award, QrCode, Printer, X } from 'lucide-react';

interface TeacherDocumentsModalsProps {
  institution: Institution;
  selectedTeacherForCert: Teacher | null;
  selectedTeacherCertDoc?: IssuedDocument | null;
  selectedTeacherForIdCard: Teacher | null;
  selectedStaffForIdCard?: Staff | null;
  onCloseCert: () => void;
  onCloseIdCard: () => void;
  onCloseStaffIdCard?: () => void;
}

export const TeacherDocumentsModals: React.FC<TeacherDocumentsModalsProps> = ({
  institution,
  selectedTeacherForCert,
  selectedTeacherCertDoc,
  selectedTeacherForIdCard,
  selectedStaffForIdCard,
  onCloseCert,
  onCloseIdCard,
  onCloseStaffIdCard,
}) => {
  return (
    <>
      {/* Experience Certificate Preview Modal */}
      {selectedTeacherForCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-4xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-3 sm:p-4 bg-emerald-800 text-white flex items-center justify-between gap-2 shrink-0 no-print">
              <h3 className="font-bold text-xs sm:text-base flex items-center gap-2 truncate">
                <Award className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="truncate">অভিজ্ঞতা ও প্রশংসাপত্র (Experience Certificate)</span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    printElement(
                      (document.querySelector('#teacher-cert-modal-print-area .print-area') as HTMLElement) ||
                        document.getElementById('teacher-cert-modal-print-area'),
                      `Experience Certificate - ${selectedTeacherForCert.name_bn}`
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
                  onClick={onCloseCert}
                  className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div id="teacher-cert-modal-print-area" className="flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6">
              <DocumentRenderer
                documentType="Experience Certificate"
                data={{
                  recipient_name: selectedTeacherForCert.name_bn,
                  recipient_id: selectedTeacherForCert.teacher_id,
                  class_or_designation: selectedTeacherForCert.designation,
                  serial_no:
                    selectedTeacherCertDoc?.serial_no ||
                    `${institution.code || 'INST'}-EXP-${institution.current_session || getLocalIsoDate().slice(0, 4)}-${selectedTeacherForCert.teacher_id}`,
                  issue_date: selectedTeacherCertDoc?.issue_date || getLocalIsoDate(),
                  qr_token: selectedTeacherCertDoc?.qr_token,
                  signed_token: selectedTeacherCertDoc?.meta_payload?.signed_token || selectedTeacherCertDoc?.qr_token,
                  meta_payload: {
                    department: selectedTeacherForCert.department,
                    joining_date: selectedTeacherForCert.joining_date,
                    experience_years: `${selectedTeacherForCert.experience_years} বছর`,
                  },
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Teacher Smart ID Card Modal */}
      {selectedTeacherForIdCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-3xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-3 sm:p-4 bg-emerald-800 text-white flex items-center justify-between gap-2 shrink-0 no-print">
              <h3 className="font-bold text-xs sm:text-base flex items-center gap-2 truncate">
                <QrCode className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="truncate">শিক্ষক স্মার্ট আইডি কার্ড ও কিউআর কোড</span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    printElement(
                      (document.querySelector('#teacher-id-modal-print-area .print-area') as HTMLElement) ||
                        document.getElementById('teacher-id-modal-print-area'),
                      `Teacher ID Card - ${selectedTeacherForIdCard.name_bn}`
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
                  onClick={onCloseIdCard}
                  className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div id="teacher-id-modal-print-area" className="flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6">
              <DocumentRenderer
                documentType="Teacher ID Card"
                data={{
                  ...selectedTeacherForIdCard,
                  name_bn: selectedTeacherForIdCard.name_bn,
                  name_en: selectedTeacherForIdCard.name_en,
                  designation: selectedTeacherForIdCard.designation,
                  department: selectedTeacherForIdCard.department,
                  mobile: selectedTeacherForIdCard.mobile,
                  blood_group: selectedTeacherForIdCard.blood_group,
                  gender: selectedTeacherForIdCard.gender,
                  teacher_id: selectedTeacherForIdCard.teacher_id,
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Staff Smart ID Card Modal */}
      {selectedStaffForIdCard && onCloseStaffIdCard && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-3xl max-h-[92dvh] bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden">
            <div className="p-3 sm:p-4 bg-emerald-800 text-white flex items-center justify-between gap-2 shrink-0 no-print">
              <h3 className="font-bold text-xs sm:text-base flex items-center gap-2 truncate">
                <QrCode className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                <span className="truncate">কর্মকর্তা / স্টাফ স্মার্ট আইডি কার্ড</span>
              </h3>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    printElement(
                      (document.querySelector('#staff-id-modal-print-area .print-area') as HTMLElement) ||
                        document.getElementById('staff-id-modal-print-area'),
                      `Staff ID Card - ${selectedStaffForIdCard.name_bn}`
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
                  onClick={onCloseStaffIdCard}
                  className="p-1 rounded-lg text-emerald-100 hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div id="staff-id-modal-print-area" className="flex-1 overflow-y-auto overflow-x-auto p-3 sm:p-6">
              <DocumentRenderer
                documentType="Staff ID Card"
                data={{
                  ...selectedStaffForIdCard,
                  name_bn: selectedStaffForIdCard.name_bn,
                  name_en: selectedStaffForIdCard.name_en,
                  designation: selectedStaffForIdCard.designation,
                  department: selectedStaffForIdCard.department,
                  mobile: selectedStaffForIdCard.mobile,
                  blood_group: selectedStaffForIdCard.blood_group || 'O+',
                  gender: selectedStaffForIdCard.gender || 'Male',
                  employee_id: selectedStaffForIdCard.employee_id,
                  teacher_id: selectedStaffForIdCard.employee_id,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
