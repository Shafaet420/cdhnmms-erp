import React, { useState } from 'react';
import { Lock, Phone, Search } from 'lucide-react';
import { processDocumentUpload } from '../../../utils/fileCompression';
import {
  normalizeBdMobile,
  isValidBdMobile,
  normalizeDigitsOnly,
  isValidBirthRegNo,
  isValidNid,
  isFutureDate,
} from '../../../utils/numberValidation';
import { ApplyFormState, PublicWebsiteTab } from './types';
import { PublicApplyStudentAndAcademicSection } from './apply/PublicApplyStudentAndAcademicSection';
import { PublicApplyGuardianAddressDocsSection } from './apply/PublicApplyGuardianAddressDocsSection';
import { PublicApplySuccessCard } from './apply/PublicApplySuccessCard';
import { useERP } from '../../../context/ERPContext';
import { getLocalIsoDate } from '../../../utils/deletePermissions';
import { CLIENT_INSTITUTION_ADMIN_ROLES, hasAnyRole } from '../../../utils/examRoleGuards';
import { ActionSubmitButton, useSubmitLock } from '../../common/SubmitActionControls';

interface PublicApplyTabProps {
  institution: any;
  websiteConfig: any;
  instDepartments: any[];
  instClasses: any[];
  admissions: any[];
  applyForm: ApplyFormState;
  setApplyForm: React.Dispatch<React.SetStateAction<ApplyFormState>>;
  submitAdmission: (payload: any) => Promise<any>;
  issueDocument: (payload: any) => any;
  showToast: (msg: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  setActiveTab: (tab: PublicWebsiteTab) => void;
  setTrackingQuery: (q: string) => void;
  setTrackingMobile: (m: string) => void;
  onApplicationSubmitted: (app: any) => void;
  onOpenAdmissionDocModal: () => void;
  onResetSubmittedApp: () => void;
}

export const PublicApplyTab: React.FC<PublicApplyTabProps> = ({
  institution,
  websiteConfig,
  instDepartments,
  instClasses,
  admissions,
  applyForm,
  setApplyForm,
  submitAdmission,
  issueDocument,
  showToast,
  setActiveTab,
  setTrackingQuery,
  setTrackingMobile,
  onApplicationSubmitted,
  onOpenAdmissionDocModal,
  onResetSubmittedApp,
}) => {
  const { currentUserDetails, currentUserRole, currentUserRoles, isSuperAdminUser } = useERP();
  const [isDragging, setIsDragging] = useState(false);
  const { isSubmitting: isSubmittingAdmission, runWithLock } = useSubmitLock();
  const [appliedAppNo, setAppliedAppNo] = useState<string | null>(null);
  const [appliedMobile, setAppliedMobile] = useState<string>('');
  const [sameAsPresentAddress, setSameAsPresentAddress] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleFiles = async (files: File[]) => {
    for (const file of files) {
      const res = await processDocumentUpload(file);
      if ('error' in res) {
        showToast(res.error, 'error');
        continue;
      }
      setApplyForm((prev) => ({
        ...prev,
        uploaded_documents: [...prev.uploaded_documents, { name: res.name, url: res.url }],
      }));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files) as File[];
    handleFiles(files);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(Array.from(e.target.files) as File[]);
      e.target.value = '';
    }
  };

  const removeDoc = (index: number) => {
    setApplyForm((prev) => ({
      ...prev,
      uploaded_documents: prev.uploaded_documents.filter((_, i) => i !== index),
    }));
  };

  const handleOnlineApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingAdmission) return;
    if (websiteConfig.admission_open === false) {
      showToast('বর্তমানে অনলাইন ভর্তি আবেদন সাময়িকভাবে বন্ধ রয়েছে। বিস্তারিত জানতে অফিসে যোগাযোগ করুন।', 'warning');
      return;
    }
    if (!applyForm.name_bn.trim() || !applyForm.guardian_mobile.trim()) {
      showToast('অনুগ্রহ করে প্রার্থীর নাম ও মোবাইল নম্বর পূরণ করুন।', 'warning');
      return;
    }
    if (!applyForm.gender) {
      showToast('অনুগ্রহ করে শিক্ষার্থীর লিঙ্গ নির্বাচন করুন।', 'warning');
      return;
    }
    if (!applyForm.religion.trim()) {
      showToast('অনুগ্রহ করে শিক্ষার্থীর ধর্ম নির্বাচন করুন।', 'warning');
      return;
    }
    if (instDepartments.length > 0 && !applyForm.department_id) {
      showToast('অনুগ্রহ করে ভর্তির বিভাগ নির্বাচন করুন।', 'warning');
      return;
    }
    if (!applyForm.class_id) {
      showToast('অনুগ্রহ করে ভর্তির শ্রেণি নির্বাচন করুন।', 'warning');
      return;
    }
    const normalizedMobileDigits = normalizeBdMobile(applyForm.guardian_mobile);
    if (!isValidBdMobile(normalizedMobileDigits)) {
      showToast('অনুগ্রহ করে সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX বা ০১৭XXXXXXXX)।', 'warning');
      return;
    }

    if (applyForm.dob && isFutureDate(applyForm.dob)) {
      showToast('জন্ম তারিখ ভবিষ্যতের কোনো তারিখ হতে পারবে না।', 'warning');
      return;
    }

    const normalizedBrn = normalizeDigitsOnly(applyForm.birth_reg_no);
    if (!normalizedBrn || !isValidBirthRegNo(normalizedBrn)) {
      showToast('সঠিক ১৭ ডিজিটের জন্ম নিবন্ধন নম্বর (BRN) প্রদান করুন।', 'warning');
      return;
    }

    const normalizedFatherNid = normalizeDigitsOnly(applyForm.father_nid);
    if (applyForm.father_nid.trim() && !isValidNid(normalizedFatherNid)) {
      showToast('পিতার এনআইডি (NID) নম্বর অবশ্যই ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।', 'warning');
      return;
    }

    const normalizedMotherNid = normalizeDigitsOnly(applyForm.mother_nid);
    if (applyForm.mother_nid.trim() && !isValidNid(normalizedMotherNid)) {
      showToast('মাতার এনআইডি (NID) নম্বর অবশ্যই ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।', 'warning');
      return;
    }

    const currentInstId = institution.id || 'inst-001';
    const selectedSession = String(applyForm.session_id || institution.current_session || new Date().getFullYear()).trim();

    const isDuplicate = admissions.some((app) => {
      if ((app.institution_id || 'inst-001') !== currentInstId) return false;
      if (app.workflow_status === 'Rejected') return false;
      const appSession = String(app.session_id || institution.current_session || new Date().getFullYear()).trim();
      const appBrn = normalizeDigitsOnly(app.birth_reg_no);
      return Boolean(appBrn && appBrn === normalizedBrn && appSession === selectedSession);
    });
    if (isDuplicate) {
      showToast(`এই শিক্ষাবর্ষে (${selectedSession}) এই জন্ম নিবন্ধন নম্বর দিয়ে ইতোমধ্যে ভর্তি আবেদন জমা দেওয়া হয়েছে।`, 'error');
      return;
    }

    const selectedClassObj = instClasses.find((c) => c.id === applyForm.class_id) || instClasses[0];
    const selectedDeptObj = instDepartments.find(
      (d) => d.id === applyForm.department_id || d.id === selectedClassObj?.department_id || d.id === selectedClassObj?.department
    );
    const resolvedFee = selectedClassObj?.admission_fee
      ? Math.min(500, Math.max(200, Math.round(selectedClassObj.admission_fee * 0.25)))
      : 300;

    await runWithLock(async () => {
      const app = await submitAdmission({
        institution_id: currentInstId,
        applicant_name_bn: applyForm.name_bn.trim(),
        applicant_name_en: (applyForm.name_en || applyForm.name_bn).trim(),
        gender: applyForm.gender,
        dob: applyForm.dob || `${Number(institution.current_session || new Date().getFullYear()) - 7}-01-01`,
        religion: applyForm.religion,
        blood_group: applyForm.blood_group || 'N/A',
        birth_reg_no: normalizedBrn,
        department_id: applyForm.department_id || selectedDeptObj?.id || '',
        department_name: selectedDeptObj?.name_bn || selectedDeptObj?.name || '',
        class_id: applyForm.class_id || selectedClassObj?.id || '',
        section: applyForm.section || '',
        session_id: selectedSession,
        father_name: applyForm.father_name.trim() || 'অভিভাবক',
        father_name_en: applyForm.father_name_en?.trim() || '',
        mother_name: applyForm.mother_name.trim() || 'মাতা',
        mother_name_en: applyForm.mother_name_en?.trim() || '',
        guardian_mobile: normalizedMobileDigits,
        present_address: applyForm.present_address,
        permanent_address: sameAsPresentAddress ? applyForm.present_address : applyForm.permanent_address,
        photo_url: applyForm.photo_url,
        father_nid: normalizedFatherNid,
        father_occupation: applyForm.father_occupation,
        mother_nid: normalizedMotherNid,
        mother_occupation: applyForm.mother_occupation,
        previous_school: applyForm.previous_school,
        uploaded_documents: applyForm.uploaded_documents,
        payment_status: 'Unpaid',
        application_fee: resolvedFee,
      });

      if (!app) return;

      const targetClass = selectedClassObj?.name_bn || selectedClassObj?.name || instClasses[0]?.name_bn || 'নির্ধারিত শ্রেণি';
      const isAuthenticatedSession = Boolean(currentUserDetails?.id || isSuperAdminUser);
      const canIssueAdmissionDoc =
        !isAuthenticatedSession ||
        Boolean(isSuperAdminUser) ||
        hasAnyRole(currentUserRole, currentUserRoles, [
          ...CLIENT_INSTITUTION_ADMIN_ROLES,
          'office_staff',
          'accountant',
          'exam_controller',
          'admission_officer',
        ]);

      if (canIssueAdmissionDoc) {
        void issueDocument({
          institution_id: currentInstId,
          document_type: 'Admission Form' as any,
          recipient_id: app.application_no,
          recipient_name: app.applicant_name_bn,
          class_or_designation: targetClass,
          issue_date: getLocalIsoDate(),
          status: 'Valid',
          meta_payload: {
            ...app,
            session: app.session_id || selectedSession,
            class_name: targetClass,
            department_name: selectedDeptObj?.name_bn || selectedDeptObj?.name || '',
            workflow_status: app.workflow_status || 'Submitted',
          },
          digital_signature_present: true,
        });
      }

      setAppliedAppNo(app.application_no);
      setAppliedMobile(normalizedMobileDigits);
      onApplicationSubmitted(app);
    });
  };

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-xs">
        {/* Top Switcher */}
        <div className="flex items-center justify-center p-1 bg-slate-100 dark:bg-slate-800 rounded-2xl max-w-xs mx-auto mb-6">
          <button
            type="button"
            onClick={() => {
              if (appliedAppNo) {
                setAppliedAppNo(null);
                setAppliedMobile('');
                setSameAsPresentAddress(false);
                onResetSubmittedApp();
              }
            }}
            className="flex-1 py-1.5 text-xs font-bold rounded-xl bg-white dark:bg-slate-700 text-emerald-800 dark:text-emerald-300 shadow-xs cursor-pointer"
          >
            নতুন আবেদন
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('tracking')}
            className="flex-1 py-1.5 text-xs font-bold rounded-xl text-slate-600 dark:text-slate-400 hover:text-emerald-700 flex items-center justify-center gap-1"
          >
            <Search className="w-3 h-3" />
            <span>ভর্তি ট্র্যাকিং</span>
          </button>
        </div>

        <div className="text-center pb-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-xl font-bold text-emerald-950 dark:text-white">
            অনলাইন ভর্তি আবেদন ফরম (সেশন {institution.current_session || '২০২৬'})
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            সঠিক তথ্য দিয়ে ফরমটি পূরণ করুন। আবেদন সাবমিট হলে ট্র্যাকিং নম্বর পাবেন।
          </p>
        </div>

        {appliedAppNo ? (
          <PublicApplySuccessCard
            appliedAppNo={appliedAppNo}
            onTrackLiveStatus={() => {
              setTrackingQuery(appliedAppNo);
              if (appliedMobile) {
                setTrackingMobile(appliedMobile);
              }
              setActiveTab('tracking');
            }}
            onOpenAdmissionDocModal={onOpenAdmissionDocModal}
            onApplyAnother={() => {
              setAppliedAppNo(null);
              setAppliedMobile('');
              setSameAsPresentAddress(false);
              onResetSubmittedApp();
            }}
          />
        ) : websiteConfig?.admission_open === false ? (
          <div className="mt-6 p-6 sm:p-8 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-amber-950 dark:text-amber-100">
                বর্তমানে অনলাইন ভর্তি আবেদন সাময়িকভাবে বন্ধ রয়েছে
              </h3>
              <p className="text-xs text-amber-800 dark:text-amber-300 max-w-md mx-auto leading-relaxed">
                নতুন ভর্তি কার্যক্রম শুরু হলে এই পোর্টালে ফর্ম পুনরায় উন্মুক্ত করা হবে। পূর্বের আবেদন যাচাই করতে ভর্তি ট্র্যাকিং ব্যবহার করুন অথবা অফিসে যোগাযোগ করুন।
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => setActiveTab('tracking')}
                className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span>ভর্তি ট্র্যাকিং দেখুন</span>
              </button>
              {institution?.phone && (
                <a
                  href={`tel:${institution.phone}`}
                  className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>অফিস: {institution.phone}</span>
                </a>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleOnlineApply} className="space-y-6 text-xs mt-6">
            <PublicApplyStudentAndAcademicSection
              institution={institution}
              instDepartments={instDepartments}
              instClasses={instClasses}
              applyForm={applyForm}
              setApplyForm={setApplyForm}
              showToast={showToast}
            />

            <PublicApplyGuardianAddressDocsSection
              applyForm={applyForm}
              setApplyForm={setApplyForm}
              sameAsPresentAddress={sameAsPresentAddress}
              setSameAsPresentAddress={setSameAsPresentAddress}
              isDragging={isDragging}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onFileInput={handleFileInput}
              onRemoveDoc={removeDoc}
            />

            <ActionSubmitButton
              isSubmitting={isSubmittingAdmission}
              label="অনলাইন আবেদন দাখিল করুন (Submit Application)"
              loadingLabel="আবেদন সার্ভারে পাঠানো হচ্ছে..."
              className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm shadow-md"
            />
          </form>
        )}
      </div>
    </main>
  );
};
