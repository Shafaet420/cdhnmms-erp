import React from 'react';
import {
  Award,
  BookOpen,
  Building,
  Calendar,
  CheckCircle2,
  FileText,
  GraduationCap,
  MapPin,
  Printer,
  Share2,
  X,
} from 'lucide-react';
import { DocumentRenderer } from '../../common/DocumentRenderer';
import { EmployeeAvatar } from '../../common/EmployeeAvatar';
import { printElement } from '../../../utils/printUtils';

interface PublicContentModalsProps {
  institution: any;
  classes: any[];
  instClasses: any[];
  instDepartments?: any[];
  selectedPublicNotice: any;
  setSelectedPublicNotice: (notice: any) => void;
  showAdmissionDocModal: boolean;
  setShowAdmissionDocModal: (show: boolean) => void;
  submittedAdmissionApp: any;
  selectedEventModal: any;
  setSelectedEventModal: (item: any) => void;
  selectedTeacherModal: any;
  setSelectedTeacherModal: (teacher: any) => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

export const PublicContentModals: React.FC<PublicContentModalsProps> = ({
  institution,
  classes,
  instClasses,
  instDepartments = [],
  selectedPublicNotice,
  setSelectedPublicNotice,
  showAdmissionDocModal,
  setShowAdmissionDocModal,
  submittedAdmissionApp,
  selectedEventModal,
  setSelectedEventModal,
  selectedTeacherModal,
  setSelectedTeacherModal,
  showToast,
}) => {
  return (
    <>
      {/* PUBLIC NOTICE READ MODAL */}
      {selectedPublicNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 font-bangla">
          <div
            id="public-notice-print-sheet"
            className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 w-full max-w-2xl shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 print-area erp-a4-single-page"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <span className="px-2.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-emerald-800 dark:text-emerald-300">
                  {selectedPublicNotice.notice_no || `${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || new Date().getFullYear()}`}
                </span>
                <h3 className="font-black text-xl text-slate-900 dark:text-white mt-1.5 leading-snug">
                  {selectedPublicNotice.title_bn || selectedPublicNotice.title}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  প্রকাশ: {selectedPublicNotice.publish_date} • ক্যাটাগরি: {selectedPublicNotice.category}
                </p>
              </div>
              <button
                onClick={() => setSelectedPublicNotice(null)}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 no-print cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-line text-justify">
              {selectedPublicNotice.content_bn || selectedPublicNotice.content}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500">
                স্বাক্ষরকারী: {selectedPublicNotice.signed_by || institution.principal_name}
              </span>
              <button
                onClick={() =>
                  printElement(
                    document.getElementById('public-notice-print-sheet'),
                    selectedPublicNotice.title_bn || selectedPublicNotice.title || 'নোটিশ'
                  )
                }
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs no-print cursor-pointer active:scale-95"
              >
                <Printer className="w-4 h-4" />
                <span>প্রিন্ট করুন</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admission Form Download/Print Modal */}
      {showAdmissionDocModal && submittedAdmissionApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-6 flex flex-col max-h-[95vh]">
            <div className="p-4 bg-emerald-900 text-white flex items-center justify-between no-print border-b border-emerald-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <FileText className="w-5 h-5 text-emerald-300" />
                <h3 className="font-bold text-sm sm:text-base">
                  ভর্তি আবেদন ফরম (Official Admission Form)
                </h3>
              </div>
              <button
                onClick={() => setShowAdmissionDocModal(false)}
                className="p-1.5 rounded-lg text-emerald-200 hover:bg-white/10 transition-colors"
                title="বন্ধ করুন"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 sm:p-6 overflow-y-auto bg-slate-100 dark:bg-slate-950">
              {(() => {
                const classObj = classes.find((c) => c.id === submittedAdmissionApp.class_id);
                const deptObj = instDepartments.find(
                  (d) =>
                    d.id === submittedAdmissionApp.department_id ||
                    d.id === classObj?.department_id ||
                    d.id === classObj?.department
                );
                return (
                  <DocumentRenderer
                    documentType="Admission Form"
                    data={{
                      ...submittedAdmissionApp,
                      session: submittedAdmissionApp.session_id || institution.current_session,
                      class_name: classObj?.name_bn || classObj?.name || instClasses[0]?.name_bn || '১ম শ্রেণি',
                      department_name: submittedAdmissionApp.department_name || deptObj?.name_bn || deptObj?.name || '',
                      qr_token: `VERIFY-ADM-${submittedAdmissionApp.application_no}-${institution.eiin_or_reg_no || institution.code || 'VERIFIED'}`,
                    }}
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Event Details Modal */}
      {selectedEventModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 font-bangla animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col max-h-[90vh]">
            <div className="relative h-60 w-full bg-slate-900 shrink-0">
              <img
                src={selectedEventModal.image_url}
                alt={selectedEventModal.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex flex-col justify-end p-6 text-white">
                <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-600 text-white w-fit mb-2">
                  {selectedEventModal.type === 'Event'
                    ? 'ক্যাম্পাস ইভেন্ট'
                    : selectedEventModal.type === 'News'
                    ? 'প্রাতিষ্ঠানিক সংবাদ'
                    : 'সাফল্য ও অর্জন'}
                </span>
                <h3 className="text-xl sm:text-2xl font-black leading-tight text-white">
                  {selectedEventModal.title}
                </h3>
              </div>
              <button
                onClick={() => setSelectedEventModal(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-black/50 hover:bg-black/80 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pb-3 border-b border-slate-100 dark:border-slate-800">
                <span className="flex items-center gap-1.5 font-medium">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span>তারিখ: {selectedEventModal.date}</span>
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <MapPin className="w-4 h-4 text-emerald-600" />
                  <span>স্থান: {selectedEventModal.location || `${institution.name_bn} অডিটোরিয়াম`}</span>
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <Building className="w-4 h-4 text-emerald-600" />
                  <span>আয়োজক: {institution.name_bn}</span>
                </span>
              </div>

              <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-3 whitespace-pre-line text-justify">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {selectedEventModal.summary}
                </p>
                <p>{selectedEventModal.content}</p>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block">
                    যেকোনো তথ্যের জন্য যোগাযোগ করুন
                  </span>
                  <span className="text-[11px] text-slate-500">
                    ফোন: {institution.phone} • ইমেইল: {institution.email}
                  </span>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText?.(window.location.href);
                    showToast('ইভেন্টের লিংক সফলভাবে কপি করা হয়েছে।', 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-800 transition-colors shadow-xs"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>শেয়ার</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Teacher Profile Modal */}
      {selectedTeacherModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 font-bangla animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col">
            <div className="p-6 bg-gradient-to-r from-emerald-800 to-teal-900 text-white relative">
              <button
                onClick={() => setSelectedTeacherModal(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-4">
                <EmployeeAvatar
                  photoUrl={selectedTeacherModal.photo_url}
                  gender={selectedTeacherModal.gender}
                  name={selectedTeacherModal.name_bn}
                  variant="square"
                  className="w-20 h-24 rounded-2xl border-2 border-white/50 shadow-md"
                  imgClassName="w-full h-full object-cover object-top"
                />
                <div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/20 text-emerald-100">
                    {selectedTeacherModal.department}
                  </span>
                  <h3 className="text-lg font-black mt-1 leading-snug">
                    {selectedTeacherModal.name_bn}
                  </h3>
                  <p className="text-xs text-emerald-200 font-sans">
                    {selectedTeacherModal.name_en}
                  </p>
                  <p className="text-xs font-bold text-amber-300 mt-0.5">
                    {selectedTeacherModal.designation}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-700 dark:text-slate-300">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-start gap-2.5">
                  <GraduationCap className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-400 block text-[10px] uppercase">শিক্ষাগত যোগ্যতা</span>
                    <span className="font-bold text-slate-900 dark:text-white text-xs">
                      {selectedTeacherModal.qualification}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Award className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-slate-400 block text-[10px] uppercase">অভিজ্ঞতা ও যোগদানের তথ্য</span>
                    <span>
                      {selectedTeacherModal.experience_years !== undefined &&
                      selectedTeacherModal.experience_years !== null &&
                      Number.isFinite(Number(selectedTeacherModal.experience_years))
                        ? `${selectedTeacherModal.experience_years} বছর শিক্ষকতা অভিজ্ঞতা`
                        : 'অভিজ্ঞ শিক্ষক'}
                      {selectedTeacherModal.joining_date ? ` • যোগদানের তারিখ: ${selectedTeacherModal.joining_date}` : ''}
                    </span>
                  </div>
                </div>

                {selectedTeacherModal.assigned_subjects && selectedTeacherModal.assigned_subjects.length > 0 && (
                  <div className="flex items-start gap-2.5">
                    <BookOpen className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-slate-400 block text-[10px] uppercase">নির্ধারিত পাঠ্য বিষয়</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {selectedTeacherModal.assigned_subjects.join(', ')}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 block font-bold">অফিস যোগাযোগ</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {institution?.phone || 'অফিসে যোগাযোগ করুন'}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700">
                  <span className="text-[10px] text-slate-400 block font-bold">অফিসিয়াল ইমেইল</span>
                  <span className="font-mono text-slate-900 dark:text-white truncate block">
                    {institution?.email || `office@${(institution?.code || 'edu').toLowerCase()}.edu.bd`}
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between text-slate-400 text-[11px] border-t border-slate-100 dark:border-slate-800">
                <span className="font-mono">শিক্ষক আইডি: {selectedTeacherModal.teacher_id}</span>
                <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> ভেরিফাইড শিক্ষক
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
