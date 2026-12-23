import React, { useState, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { AdmissionApplication, WorkflowState } from '../../types';
import { processDocumentUpload } from '../../utils/fileCompression';
import { fetchWithAuthRetry } from '../../utils/safeStorage';
import { normalizeBdMobile } from '../../utils/numberValidation';
import { AdmissionTrackingView } from '../common/AdmissionTrackingView';
import { Search, UserPlus, LayoutDashboard, KanbanSquare } from 'lucide-react';
import { AdmissionAnalyticsDashboard } from './admission-management/AdmissionAnalyticsDashboard';
import { AdmissionPipelineBoard } from './admission-management/AdmissionPipelineBoard';
import { AdmissionReviewModal } from './admission-management/AdmissionReviewModal';
import { AdmissionDocsPreviewModals } from './admission-management/AdmissionDocsPreviewModals';
import {
  hasStaffManagementAuthority,
  hasFinanceWriteAuthority,
  hasDeleteAuthority,
} from '../../utils/deletePermissions';

export const AdmissionManagement: React.FC = () => {
  const {
    showToast,
    institution,
    activeInstitutionId,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    applyQuotaUpdate,
    tenantMessagingSummary,
  } = useERP();
  const { admissions, classes, departments, students, updateAdmissionWorkflow, deleteAdmission } = useAcademic();
  const { invoices, feeStructures } = useFinance();

  const actorCtx = {
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
  };
  const canManageAdmissions = hasStaffManagementAuthority(actorCtx);
  const canManageFinance = hasFinanceWriteAuthority(actorCtx);
  const canDeleteAdmissions = hasDeleteAuthority(actorCtx);

  const resolveConfiguredAdmissionFee = (classId?: string): number => {
    const isAdmissionHead = (fs: any) => {
      if (!fs || fs.is_active === false) return false;
      const ft = String(fs.fee_type || '').trim();
      if (ft === 'Admission' || ft === 'Session') return true;
      const lbl = String(fs.fee_name_bn || fs.fee_name_en || fs.fee_head || fs.title || '');
      return /ভর্তি|admission|সেশন|session/i.test(lbl);
    };
    const matchFs =
      (feeStructures || []).find((fs: any) => fs.class_id === classId && isAdmissionHead(fs)) ||
      (feeStructures || []).find((fs: any) => (!fs.class_id || fs.class_id === 'all') && isAdmissionHead(fs));
    if (matchFs && Number(matchFs.amount) > 0) return Math.round(Number(matchFs.amount));
    const cls = classes.find((c) => c.id === classId);
    if (cls && Number(cls.admission_fee) > 0) return Math.round(Number(cls.admission_fee));
    return 0;
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'pipeline' | 'dashboard' | 'tracking'>('pipeline');
  const [selectedApp, setSelectedApp] = useState<AdmissionApplication | null>(null);
  const [selectedSection, setSelectedSection] = useState<string>('ক');
  const [reviewNotes, setReviewNotes] = useState('');
  const [editableAdmissionFee, setEditableAdmissionFee] = useState<number>(0);
  const [configuredSelectedFee, setConfiguredSelectedFee] = useState<number>(0);
  const [admissionPaymentStatus, setAdmissionPaymentStatus] = useState<'Paid' | 'Unpaid'>('Unpaid');
  const [isUpdatingWorkflow, setIsUpdatingWorkflow] = useState(false);
  const [isDeletingApp, setIsDeletingApp] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [localDocs, setLocalDocs] = useState<{ name: string; url: string }[]>([]);
  const [generatedDocsApp, setGeneratedDocsApp] = useState<AdmissionApplication | null>(null);
  const [activeDocTab, setActiveDocTab] = useState<'form' | 'id' | 'receipt'>('form');
  const [previewAdmissionFormApp, setPreviewAdmissionFormApp] = useState<AdmissionApplication | null>(null);

  useEffect(() => {
    setSelectedClassFilter('all');
    setSearchQuery('');
    setSelectedApp(null);
    setGeneratedDocsApp(null);
    setPreviewAdmissionFormApp(null);
    setReviewNotes('');
    setLocalDocs([]);
  }, [institution?.id]);

  const generatedStudent = generatedDocsApp
    ? (students || []).find(
        (s) =>
          (generatedDocsApp.admitted_student_id && s.student_id === generatedDocsApp.admitted_student_id) ||
          s.admission_no === generatedDocsApp.application_no
      )
    : null;
  const generatedClass = generatedDocsApp ? classes.find(c => c.id === generatedDocsApp.class_id) : null;
  const matchedInvoice = generatedDocsApp
    ? (invoices || []).find(
        (inv) =>
          (generatedDocsApp.admission_invoice_no && inv.invoice_no === generatedDocsApp.admission_invoice_no) ||
          (generatedStudent && inv.invoice_no === `ADM-INV-${generatedStudent.student_id}`)
      )
    : undefined;

  const idCardData = generatedDocsApp ? {
    name_en: generatedStudent?.name_en || generatedDocsApp.applicant_name_en || generatedDocsApp.applicant_name_bn,
    name_bn: generatedStudent?.name_bn || generatedDocsApp.applicant_name_bn,
    student_id: generatedStudent?.student_id || generatedDocsApp.application_no,
    roll_no: generatedStudent?.roll_no || generatedDocsApp.admitted_roll_no || '০১',
    photo_url: generatedStudent?.photo_url || generatedDocsApp.photo_url,
    class_name: generatedClass?.name_bn || generatedClass?.name || '',
    blood_group: generatedStudent?.blood_group || generatedDocsApp.blood_group,
    mobile: generatedStudent?.mobile || generatedDocsApp.guardian_mobile,
    present_address: generatedStudent?.present_address || generatedDocsApp.present_address,
  } : {};

  const rawTotalAdmFee =
    matchedInvoice?.total_amount ??
    generatedDocsApp?.official_admission_fee ??
    resolveConfiguredAdmissionFee(generatedDocsApp?.class_id);
  const totalAdmFee = Number.isFinite(Number(rawTotalAdmFee)) ? Math.max(0, Number(rawTotalAdmFee)) : 0;
  const admMainPart = Math.round(totalAdmFee * 0.65);
  const admIdDiaryPart = Math.round(totalAdmFee * 0.2);
  const admSessionPart = Math.max(0, totalAdmFee - admMainPart - admIdDiaryPart);

  const isGeneratedReceiptPaid = matchedInvoice
    ? matchedInvoice.status === 'Paid'
    : generatedDocsApp?.payment_status === 'Paid' || totalAdmFee === 0;

  const feeReceiptData = generatedDocsApp ? {
    invoice_no:
      matchedInvoice?.invoice_no ||
      generatedDocsApp.admission_invoice_no ||
      `ADM-INV-${generatedStudent?.student_id || generatedDocsApp.application_no}`,
    student_name: generatedStudent?.name_bn || generatedDocsApp.applicant_name_bn,
    student_id: generatedStudent?.student_id || generatedDocsApp.application_no,
    class_name: generatedClass?.name_bn || generatedClass?.name || '',
    payment_date: matchedInvoice?.payment_date || new Date().toISOString().split('T')[0],
    month: matchedInvoice?.month || `ভর্তি ফি (Admission Fee)`,
    total_amount: totalAdmFee,
    paid_amount: matchedInvoice?.paid_amount ?? (isGeneratedReceiptPaid ? totalAdmFee : 0),
    due_amount: matchedInvoice?.due_amount ?? (isGeneratedReceiptPaid ? 0 : totalAdmFee),
    status: matchedInvoice?.status || (isGeneratedReceiptPaid ? 'Paid' : 'Unpaid'),
    payment_method: matchedInvoice?.payment_method || (isGeneratedReceiptPaid ? 'অনলাইন / ক্যাশ' : 'বকেয়া (ফি লেজার)'),
    items: [
      { description: 'ভর্তি ও নিবন্ধন ফি', amount: admMainPart },
      { description: 'স্মার্ট আইডি কার্ড ও একাডেমিক ডায়েরি', amount: admIdDiaryPart },
      { description: 'বার্ষিক সেশন ও উন্নয়ন চার্জ', amount: admSessionPart }
    ]
  } : {};

  const isSelectedAppLocked = Boolean(
    !selectedApp ||
      !canManageAdmissions ||
      selectedApp.workflow_status === 'Approved' ||
      selectedApp.workflow_status === 'Rejected'
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (isSelectedAppLocked) return;
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (isSelectedAppLocked) return;
    const files = Array.from(e.dataTransfer.files) as File[];
    handleFiles(files);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isSelectedAppLocked) {
      e.target.value = '';
      return;
    }
    if (e.target.files) {
      handleFiles(Array.from(e.target.files) as File[]);
      e.target.value = '';
    }
  };

  const handleFiles = async (files: File[]) => {
    if (isSelectedAppLocked) return;
    for (const file of files) {
      const res = await processDocumentUpload(file);
      if ('error' in res) {
        showToast(res.error, 'error');
        continue;
      }
      setLocalDocs(prev => [...prev, { name: res.name, url: res.url }]);
    }
  };

  const removeDoc = (index: number) => {
    if (isSelectedAppLocked) return;
    setLocalDocs(prev => prev.filter((_, i) => i !== index));
  };

  const filteredAdmissions = admissions.filter((app) => {
    if (selectedClassFilter !== 'all' && app.class_id !== selectedClassFilter) {
      return false;
    }
    if (searchQuery) {
      const q = searchQuery.toLowerCase().trim();
      return (
        (app.applicant_name_bn || "").toLowerCase().includes(q) ||
        (app.applicant_name_en || "").toLowerCase().includes(q) ||
        (app.application_no || "").toLowerCase().includes(q) ||
        (app.guardian_mobile || "").includes(q)
      );
    }
    return true;
  });

  const handleUpdateStatus = async (status: WorkflowState) => {
    if (!canManageAdmissions) {
      showToast('ভর্তি আবেদন যাচাই বা অনুমোদনের অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (!selectedApp || isUpdatingWorkflow) return;
    setIsUpdatingWorkflow(true);
    try {
      const effectivePaymentStatus: 'Paid' | 'Unpaid' = canManageFinance
        ? admissionPaymentStatus
        : 'Unpaid';
      const effectiveFee =
        !canManageFinance && configuredSelectedFee > 0
          ? configuredSelectedFee
          : editableAdmissionFee;
      const includeFinanceOptions = status === 'Approved' || canManageFinance;
      const updatedApp = await updateAdmissionWorkflow(selectedApp.id, status, reviewNotes, {
        uploaded_documents: localDocs,
        ...(includeFinanceOptions
          ? {
              official_admission_fee: effectiveFee,
              admission_payment_status: effectivePaymentStatus,
            }
          : {}),
        section_id: selectedSection,
      });
      if (!updatedApp) return;
      if (localDocs.length > 0) {
        showToast(`${localDocs.length} টি ডকুমেন্ট সংরক্ষিত হয়েছে।`, 'success');
      }

      // --- WHATSAPP NOTIFICATION (Only when tenant WhatsApp is enabled; SMS is already sent server-side) ---
      const sendWhatsApp = async () => {
        try {
          const waConfigured = Boolean(tenantMessagingSummary?.whatsapp_configured);
          const waGloballyOn = Boolean(tenantMessagingSummary?.global_whatsapp_enabled);
          const waTenantOn = Boolean(tenantMessagingSummary?.quota?.whatsapp_enabled);
          if (!waConfigured || !waGloballyOn || !waTenantOn) return;

          const appNo = updatedApp.application_no || selectedApp.application_no || '';
          const admIdInfo = updatedApp.admitted_student_id
            ? ` আইডি: ${updatedApp.admitted_student_id}${updatedApp.admitted_roll_no ? `, রোল: ${updatedApp.admitted_roll_no}` : ''}।`
            : '';

          let msgText = '';
          if (status === 'Verified') {
            msgText = `সম্মানিত অভিভাবক, আপনার সন্তান ${selectedApp.applicant_name_bn}-এর ভর্তি আবেদন (${appNo}) যাচাই করা হয়েছে। পরবর্তী ধাপের জন্য অপেক্ষা করুন। - ${institution.name_bn}`;
          } else if (status === 'Need Correction') {
            msgText = `সম্মানিত অভিভাবক, আপনার সন্তান ${selectedApp.applicant_name_bn}-এর ভর্তি আবেদনে (${appNo}) কিছু সংশোধনী প্রয়োজন। অনুগ্রহ করে কর্তৃপক্ষের সাথে যোগাযোগ করুন। - ${institution.name_bn}`;
          } else if (status === 'Approved') {
            msgText = `অভিনন্দন! আপনার সন্তান ${selectedApp.applicant_name_bn}-এর ভর্তি চূড়ান্তভাবে অনুমোদিত হয়েছে।${admIdInfo} অফিস থেকে প্রাপ্ত ৬-অঙ্কের পিন দিয়ে স্টুডেন্ট পোর্টালে লগইন করুন। - ${institution.name_bn}`;
          } else if (status === 'Rejected') {
            msgText = `সম্মানিত অভিভাবক, দুঃখের সাথে জানাচ্ছি যে আপনার সন্তান ${selectedApp.applicant_name_bn}-এর ভর্তি আবেদন (${appNo}) এই মুহূর্তে গ্রহণ করা সম্ভব হচ্ছে না। - ${institution.name_bn}`;
          } else {
            msgText = `সম্মানিত অভিভাবক, আপনার সন্তান ${selectedApp.applicant_name_bn}-এর ভর্তি আবেদনের (${appNo}) স্ট্যাটাস পরিবর্তন হয়ে '${status}' হয়েছে। - ${institution.name_bn}`;
          }

          if (selectedApp.guardian_mobile) {
            let formattedMobile = normalizeBdMobile(selectedApp.guardian_mobile);
            if (formattedMobile.startsWith('01')) {
              formattedMobile = '88' + formattedMobile;
            }

            const targetInst = activeInstitutionId || selectedApp.institution_id || institution?.id;
            const res = await fetchWithAuthRetry(
              '/api/whatsapp/notify',
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  to: formattedMobile,
                  message: msgText,
                  recipient_name: selectedApp.applicant_name_bn || 'অভিভাবক',
                  trigger_type: status === 'Approved' ? 'Admission Approved' : `Admission (${status})`,
                }),
              },
              targetInst
            );

            const data = await res.json().catch(() => null);
            if (data?.quota) {
              applyQuotaUpdate(data.quota, targetInst);
            }
            if (res.ok && data?.success) {
              const isSandbox = data.mode === 'central_sandbox' || Boolean(data.simulated);
              showToast(
                isSandbox
                  ? 'হোয়াটসঅ্যাপ নোটিফিকেশন প্রেরণ সম্পন্ন (স্যান্ডবক্স মোড — ০ ক্রেডিট)'
                  : 'হোয়াটসঅ্যাপ নোটিফিকেশন সফলভাবে পাঠানো হয়েছে!',
                'success'
              );
            } else if (
              data?.code === 'TENANT_DISABLED' ||
              data?.code === 'GLOBAL_DISABLED' ||
              data?.code === 'MASTER_DISABLED' ||
              data?.code === 'INSUFFICIENT_QUOTA'
            ) {
              showToast(data?.error || 'হোয়াটসঅ্যাপ সার্ভিস বন্ধ বা ক্রেডিট শূন্য।', 'info');
            } else {
              console.error('WhatsApp Error:', data?.error || res.status);
              showToast(data?.error || 'হোয়াটসঅ্যাপ নোটিফিকেশন পাঠানো যায়নি', 'warning');
            }
          }
        } catch (err) {
          console.error('Failed to notify via WhatsApp:', err);
        }
      };

      await sendWhatsApp();
      // -----------------------------

      if (status === 'Approved') {
        setGeneratedDocsApp(updatedApp);
      }

      setSelectedApp(null);
      setReviewNotes('');
      setLocalDocs([]);
    } finally {
      setIsUpdatingWorkflow(false);
    }
  };

  const getAppsByStage = (stageId: string) => {
    return filteredAdmissions.filter(app => app.workflow_status === stageId);
  };

  const handleSelectApplication = (app: AdmissionApplication) => {
    const cls = classes.find((c) => c.id === app.class_id);
    const configuredFee = resolveConfiguredAdmissionFee(app.class_id);
    const defaultFee =
      app.official_admission_fee !== undefined && app.official_admission_fee !== null
        ? Number(app.official_admission_fee)
        : configuredFee;
    setSelectedApp(app);
    setSelectedSection((app.section || cls?.sections?.[0] || 'ক').trim() || 'ক');
    setReviewNotes(app.review_notes || '');
    setLocalDocs(app.uploaded_documents || []);
    setConfiguredSelectedFee(configuredFee);
    setEditableAdmissionFee(Number.isFinite(defaultFee) ? Math.max(0, defaultFee) : 0);
    setAdmissionPaymentStatus(
      app.workflow_status === 'Approved'
        ? app.payment_status === 'Paid'
          ? 'Paid'
          : 'Unpaid'
        : canManageFinance && app.payment_status === 'Paid'
        ? 'Paid'
        : 'Unpaid'
    );
  };

  const handleDeleteSelectedApplication = async (appId: string) => {
    if (!canDeleteAdmissions || isDeletingApp) return;
    setIsDeletingApp(true);
    try {
      const deleted = await deleteAdmission(appId);
      if (deleted) {
        setSelectedApp(null);
        setReviewNotes('');
        setLocalDocs([]);
      }
    } finally {
      setIsDeletingApp(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300 h-full flex flex-col">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <UserPlus className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              অনলাইন ভর্তি পাইপলাইন ও আবেদন ব্যবস্থাপনা (Admission Pipeline)
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            শিক্ষার্থীদের অনলাইন ভর্তি আবেদন যাচাই, সাক্ষাৎকার এবং ১-ক্লিক স্বয়ংক্রিয় ভর্তি ও আইডি কার্ড জেনারেশন
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setViewMode('pipeline')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${viewMode === 'pipeline' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <KanbanSquare className="w-4 h-4" /> কানবান পাইপলাইন
            </button>
            <button
              onClick={() => setViewMode('dashboard')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${viewMode === 'dashboard' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <LayoutDashboard className="w-4 h-4" /> অ্যানালিটিক্স
            </button>
            <button
              onClick={() => setViewMode('tracking')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${viewMode === 'tracking' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
            >
              <Search className="w-4 h-4" /> ভর্তি ট্র্যাকিং
            </button>
          </div>

          {viewMode === 'pipeline' && (
            <>
              <select
                value={selectedClassFilter}
                onChange={(e) => setSelectedClassFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
              >
                <option value="all">সকল শ্রেণি ({admissions.length})</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_bn}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="নাম, আইডি বা মোবাইল..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500 transition-shadow w-full sm:w-56"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Tracking Area */}
      {viewMode === 'tracking' && (
        <div className="flex-1 overflow-y-auto pb-6">
          <AdmissionTrackingView onNavigateToApply={() => setViewMode('pipeline')} />
        </div>
      )}

      {/* Dashboard Area */}
      {viewMode === 'dashboard' && (
        <AdmissionAnalyticsDashboard
          filteredAdmissions={filteredAdmissions}
          getAppsByStage={getAppsByStage}
          currentSession={institution.current_session}
        />
      )}

      {/* Kanban Board Area */}
      {viewMode === 'pipeline' && (
        <AdmissionPipelineBoard
          filteredAdmissions={filteredAdmissions}
          getAppsByStage={getAppsByStage}
          classes={classes}
          currentSession={institution.current_session}
          onSelectApplication={handleSelectApplication}
          onPreviewForm={setPreviewAdmissionFormApp}
        />
      )}

      <AdmissionReviewModal
        selectedApp={selectedApp}
        onClose={() => setSelectedApp(null)}
        classes={classes}
        selectedSection={selectedSection}
        setSelectedSection={setSelectedSection}
        isDragging={isDragging}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onFileInput={handleFileInput}
        localDocs={localDocs}
        onRemoveDoc={removeDoc}
        editableAdmissionFee={editableAdmissionFee}
        setEditableAdmissionFee={setEditableAdmissionFee}
        configuredAdmissionFee={configuredSelectedFee}
        admissionPaymentStatus={admissionPaymentStatus}
        setAdmissionPaymentStatus={setAdmissionPaymentStatus}
        reviewNotes={reviewNotes}
        setReviewNotes={setReviewNotes}
        isUpdatingWorkflow={isUpdatingWorkflow}
        isDeleting={isDeletingApp}
        canManageAdmissions={canManageAdmissions}
        canManageFinance={canManageFinance}
        canDeleteAdmission={canDeleteAdmissions}
        onUpdateStatus={handleUpdateStatus}
        onDeleteApplication={handleDeleteSelectedApplication}
        onPreviewForm={setPreviewAdmissionFormApp}
        onViewGeneratedDocs={(app) => {
          setSelectedApp(null);
          setActiveDocTab('receipt');
          setGeneratedDocsApp(app);
        }}
      />

      <AdmissionDocsPreviewModals
        generatedDocsApp={generatedDocsApp}
        onCloseGeneratedDocs={() => setGeneratedDocsApp(null)}
        activeDocTab={activeDocTab}
        setActiveDocTab={setActiveDocTab}
        generatedClassName={generatedClass?.name_bn || generatedClass?.name || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'}
        idCardData={idCardData}
        feeReceiptData={feeReceiptData}
        previewAdmissionFormApp={previewAdmissionFormApp}
        onClosePreviewForm={() => setPreviewAdmissionFormApp(null)}
        classes={classes}
        departments={departments}
        institution={institution}
      />
    </div>
  );
};
