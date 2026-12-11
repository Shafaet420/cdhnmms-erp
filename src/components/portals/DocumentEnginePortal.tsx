import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { DocumentRenderer } from '../common/DocumentRenderer';
import { PrintPreviewModal } from '../common/PrintPreviewModal';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
import { isUserAuthorizedForView } from '../../utils/examRoleGuards';
import { printElement } from '../../utils/printUtils';
import { safeStorage } from '../../utils/safeStorage';
import { IssuedDocument } from '../../types';
import {
  Printer,
  QrCode,
  FileText,
  PenTool,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { DocCategory, DocTypeOption, DOCUMENT_OPTIONS } from './document-engine/documentOptions';
import { buildStudentDocumentPayload, buildTeacherDocumentPayload } from './document-engine/documentDataBuilders';
import { SingleDocumentControls } from './document-engine/SingleDocumentControls';
import { SingleDocumentPreview } from './document-engine/SingleDocumentPreview';
import { BulkDocumentTab } from './document-engine/BulkDocumentTab';
import { ArchiveVerifyTab } from './document-engine/ArchiveVerifyTab';
import { SignatureSettingsTab } from './document-engine/SignatureSettingsTab';

export const DocumentEnginePortal: React.FC = () => {
  const {
    institution,
    issuedDocuments,
    issueDocument,
    deleteDocument,
    revokeDocument,
    updateInstitution,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
  } = useERP();
  const {
    students,
    teachers,
    staffList,
    classes,
    subjects,
    guardians,
    resultSummaries,
    examMarks,
    exams,
    seatingPlans = [],
    getExamRemark,
  } = useAcademic();
  const { invoices, payrollRecords = [] } = useFinance();

  const isMadrasa =
    !institution.category ||
    ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(
      institution.category
    );

  const [activeTab, setActiveTab] = useState<'single' | 'bulk' | 'archive' | 'settings'>('single');
  const [selectedCategory, setSelectedCategory] = useState<DocCategory>('id_card');
  const [selectedDocOption, setSelectedDocOption] = useState<DocTypeOption>(DOCUMENT_OPTIONS[0]);

  const [selectedClassId, setSelectedClassId] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [viewingArchivedDoc, setViewingArchivedDoc] = useState<IssuedDocument | null>(null);

  const principalSigStorageKey = `cdhnms_principal_signature_${institution.id || 'inst-001'}`;
  const controllerSigStorageKey = `cdhnms_controller_signature_${institution.id || 'inst-001'}`;
  const [userSignature, setUserSignature] = useState<string>(
    () => institution.signature_url || safeStorage.getItem(principalSigStorageKey) || ''
  );
  const [controllerSignature, setControllerSignature] = useState<string>(
    () => institution.controller_signature_url || safeStorage.getItem(controllerSigStorageKey) || ''
  );

  useEffect(() => {
    const serverPrincipal = institution.signature_url || '';
    const serverController = institution.controller_signature_url || '';
    setUserSignature(
      serverPrincipal || safeStorage.getItem(`cdhnms_principal_signature_${institution.id || 'inst-001'}`) || ''
    );
    setControllerSignature(
      serverController || safeStorage.getItem(`cdhnms_controller_signature_${institution.id || 'inst-001'}`) || ''
    );
  }, [institution.id, institution.signature_url, institution.controller_signature_url]);

  const [customLeavingReason, setCustomLeavingReason] = useState<string>('পারিবারিক স্থানান্তর ও জেলা পরিবর্তন');
  const [customConduct, setCustomConduct] = useState<string>(
    isMadrasa ? 'উত্তম, দ্বীনদার ও প্রশংসনীয়' : 'উত্তম, সুশৃঙ্খল ও প্রশংসনীয়'
  );
  const [customMemoNo, setCustomMemoNo] = useState<string>('');

  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState<boolean>(false);
  const [isIssuing, setIsIssuing] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<{ message: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToastMsg({ message, type });
    setTimeout(() => setToastMsg(null), 3800);
  }, []);

  const filteredStudents = useMemo(() => {
    if (!selectedClassId || selectedClassId === 'all') return students;
    return students.filter((s) => s.class_id === selectedClassId);
  }, [students, selectedClassId]);

  useEffect(() => {
    if (filteredStudents.length > 0 && (!selectedStudentId || !filteredStudents.some((s) => s.id === selectedStudentId))) {
      setSelectedStudentId(filteredStudents[0].id);
    }
  }, [filteredStudents, selectedStudentId]);

  useEffect(() => {
    const allStaff = [...teachers, ...staffList];
    if (allStaff.length > 0 && (!selectedTeacherId || !allStaff.some((p) => p.id === selectedTeacherId))) {
      setSelectedTeacherId(allStaff[0].id);
    }
  }, [teachers, staffList, selectedTeacherId]);

  useEffect(() => {
    if (exams.length > 0 && (!selectedExamId || !exams.some((e) => e.id === selectedExamId))) {
      const published = exams.filter((e) => e.status === 'Published' || e.approved_by_principal);
      const preferred = published[published.length - 1] || exams[exams.length - 1] || exams[0];
      if (preferred?.id) {
        setSelectedExamId(preferred.id);
      }
    }
  }, [exams, selectedExamId, institution.id]);

  const buildStudentDocumentData = useCallback(
    (rawStudent: any, targetDoc: DocTypeOption, customSerialOverride?: string, examIdOverride?: string) =>
      buildStudentDocumentPayload(
        rawStudent,
        targetDoc,
        {
          institution,
          isMadrasa,
          classes,
          subjects,
          guardians,
          exams,
          examMarks,
          resultSummaries,
          seatingPlans,
          invoices,
          selectedExamId,
          customLeavingReason,
          customConduct,
          userSignature,
          controllerSignature,
          getExamRemark,
        },
        customSerialOverride,
        examIdOverride
      ),
    [
      institution,
      isMadrasa,
      classes,
      subjects,
      guardians,
      exams,
      examMarks,
      resultSummaries,
      seatingPlans,
      invoices,
      selectedExamId,
      customLeavingReason,
      customConduct,
      userSignature,
      controllerSignature,
      getExamRemark,
    ]
  );

  const liveDocumentData = useMemo(() => {
    if (selectedDocOption.recipientType === 'teacher') {
      return buildTeacherDocumentPayload({
        selectedDocOption,
        selectedTeacherId,
        teachers,
        staffList,
        payrollRecords,
        institution,
        customMemoNo,
        userSignature,
        controllerSignature,
        viewingArchivedDoc,
      });
    }

    const rawStudent = students.find((s) => s.id === selectedStudentId) || students[0];
    const baseStudentData = buildStudentDocumentData(rawStudent, selectedDocOption, customMemoNo, selectedExamId);

    if (viewingArchivedDoc) {
      return {
        ...baseStudentData,
        ...(viewingArchivedDoc.meta_payload || {}),
        meta_payload: {
          ...((baseStudentData as any)?.meta_payload || {}),
          ...(viewingArchivedDoc.meta_payload || {}),
        },
        serial_no: customMemoNo || viewingArchivedDoc.serial_no || baseStudentData.serial_no,
        issue_date: viewingArchivedDoc.issue_date || baseStudentData.issue_date,
        qr_token: viewingArchivedDoc.qr_token || baseStudentData.qr_token,
        user_signature: userSignature,
        controller_signature: controllerSignature,
      };
    }

    return baseStudentData;
  }, [
    selectedDocOption,
    selectedStudentId,
    selectedTeacherId,
    selectedExamId,
    viewingArchivedDoc,
    students,
    teachers,
    staffList,
    payrollRecords,
    institution,
    userSignature,
    controllerSignature,
    customMemoNo,
    buildStudentDocumentData,
  ]);

  const handleIssueAndArchive = () => {
    if (isIssuing) return;
    const recipientId = String(liveDocumentData?.recipient_id || '').trim();
    const recipientName = String(liveDocumentData?.recipient_name || '').trim();
    if (!recipientId || !recipientName) {
      showToast('ডকুমেন্ট ইস্যু করার আগে সঠিক শিক্ষার্থী বা শিক্ষক নির্বাচন করুন।', 'error');
      return;
    }

    setIsIssuing(true);
    const classOrDesig = (liveDocumentData as any)?.designation || liveDocumentData?.class_name || '';

    issueDocument({
      institution_id: institution?.id || 'inst-001',
      document_type: selectedDocOption.rendererDocType as any,
      recipient_id: recipientId,
      recipient_name: recipientName,
      class_or_designation: classOrDesig,
      serial_no: liveDocumentData.serial_no,
      qr_token: liveDocumentData.qr_token,
      issue_date: new Date().toISOString().split('T')[0],
      status: 'Valid',
      digital_signature_present: true,
      meta_payload: {
        ...liveDocumentData,
        document_code: selectedDocOption.id,
      },
    });

    showToast(`"${selectedDocOption.name_bn}" সফলভাবে ইস্যু এবং আর্কাইভে সংরক্ষিত হয়েছে!`, 'success');
    setTimeout(() => setIsIssuing(false), 600);
  };

  const handlePrintDocument = () => {
    const canvas = document.getElementById('ude-render-canvas');
    const sheet = canvas?.querySelector<HTMLElement>('.print-area') || canvas;
    if (sheet) {
      printElement(sheet, `${selectedDocOption.name_bn} - ${liveDocumentData.recipient_name || ''}`);
    } else {
      window.print();
    }
  };

  const handleLoadArchivedDoc = (doc: IssuedDocument) => {
    const target =
      DOCUMENT_OPTIONS.find(
        (d) =>
          d.name_en === doc.document_type ||
          d.rendererDocType === doc.document_type ||
          d.name_bn === doc.document_type
      ) || DOCUMENT_OPTIONS[0];
    setSelectedCategory(target.category);
    setSelectedDocOption(target);
    setViewingArchivedDoc(doc);
    setCustomMemoNo(doc.serial_no || '');
    if (doc.meta_payload?.exam_id) {
      setSelectedExamId(doc.meta_payload.exam_id);
    }
    if (doc.meta_payload?.leaving_reason || doc.meta_payload?.reason) {
      setCustomLeavingReason(doc.meta_payload.leaving_reason || doc.meta_payload.reason);
    }
    if (doc.meta_payload?.conduct_character) {
      setCustomConduct(doc.meta_payload.conduct_character);
    }
    if (target.recipientType === 'student') {
      const match = students.find(
        (s) => s.student_id === doc.recipient_id || s.id === doc.recipient_id || s.name_bn === doc.recipient_name
      );
      if (match) {
        setSelectedStudentId(match.id);
        setSelectedClassId(match.class_id || 'all');
      }
    } else {
      const matchT = teachers.find(
        (t) => t.teacher_id === doc.recipient_id || t.id === doc.recipient_id || t.name_bn === doc.recipient_name
      );
      const matchS = staffList.find(
        (s) => s.employee_id === doc.recipient_id || s.id === doc.recipient_id || s.name_bn === doc.recipient_name
      );
      const match = matchT || matchS;
      if (match) {
        setSelectedTeacherId(match.id);
      }
    }
    setActiveTab('single');
    showToast(`"${doc.recipient_name}"-এর ${doc.document_type} (#${doc.serial_no}) স্টুডিওতে লোড করা হয়েছে।`, 'info');
  };

  if (
    !isUserAuthorizedForView(
      'documents',
      currentUserRole,
      currentUserRoles,
      currentUserDetails
    )
  ) {
    return (
      <AccessDeniedShield
        attemptedView="documents"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 pb-16">
      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 animate-bounce">
          <div
            className={`px-5 py-3 rounded-xl shadow-2xl flex items-center gap-3 border text-sm font-semibold ${
              toastMsg.type === 'success'
                ? 'bg-emerald-800 text-white border-emerald-700'
                : toastMsg.type === 'info'
                ? 'bg-slate-800 text-white border-slate-700'
                : 'bg-rose-700 text-white border-rose-600'
            }`}
          >
            <CheckCircle2 className="w-5 h-5 text-emerald-300" />
            <span>{toastMsg.message}</span>
          </div>
        </div>
      )}

      {/* Top Banner Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-700 to-teal-900 flex items-center justify-center text-white shadow-md shadow-emerald-900/10">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight">ইউনিভার্সাল ডকুমেন্ট ইঞ্জিন</h1>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                {institution.name_bn} • ডাটাবেজ থেকে স্বয়ংক্রিয় তথ্য সংযোজিত ও প্রিন্ট উপযোগী
              </p>
            </div>
          </div>

          {/* Clean Navigation Tabs */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            {[
              { id: 'single' as const, label: 'ডকুমেন্ট স্টুডিও', icon: Printer },
              { id: 'bulk' as const, label: 'বাল্ক প্রিন্ট', icon: Layers },
              { id: 'archive' as const, label: 'আর্কাইভ ও যাচাই', icon: QrCode },
              { id: 'settings' as const, label: 'স্বাক্ষর ও সিল', icon: PenTool },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-bold transition-all ${
                  activeTab === id
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-700/60'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        {activeTab === 'single' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <SingleDocumentControls
              institution={institution}
              isMadrasa={isMadrasa}
              selectedCategory={selectedCategory}
              setSelectedCategory={setSelectedCategory}
              selectedDocOption={selectedDocOption}
              setSelectedDocOption={setSelectedDocOption}
              viewingArchivedDoc={viewingArchivedDoc}
              setViewingArchivedDoc={setViewingArchivedDoc}
              selectedExamId={selectedExamId}
              setSelectedExamId={setSelectedExamId}
              selectedClassId={selectedClassId}
              setSelectedClassId={setSelectedClassId}
              selectedStudentId={selectedStudentId}
              setSelectedStudentId={setSelectedStudentId}
              selectedTeacherId={selectedTeacherId}
              setSelectedTeacherId={setSelectedTeacherId}
              exams={exams}
              classes={classes}
              students={students}
              filteredStudents={filteredStudents}
              teachers={teachers}
              staffList={staffList}
              liveDocumentData={liveDocumentData}
              customLeavingReason={customLeavingReason}
              setCustomLeavingReason={setCustomLeavingReason}
              customConduct={customConduct}
              setCustomConduct={setCustomConduct}
              customMemoNo={customMemoNo}
              setCustomMemoNo={setCustomMemoNo}
              onPrint={handlePrintDocument}
              onIssueAndArchive={handleIssueAndArchive}
              onOpenPreviewModal={() => setIsPreviewModalOpen(true)}
            />
            <SingleDocumentPreview
              selectedDocOption={selectedDocOption}
              liveDocumentData={liveDocumentData}
              zoomLevel={zoomLevel}
              setZoomLevel={setZoomLevel}
              onPrint={handlePrintDocument}
            />
          </div>
        )}

        {activeTab === 'bulk' && (
          <BulkDocumentTab
            institution={institution}
            classes={classes}
            students={students}
            exams={exams}
            selectedExamId={selectedExamId}
            setSelectedExamId={setSelectedExamId}
            buildStudentDocumentData={buildStudentDocumentData}
            issueDocument={issueDocument}
            onOpenSinglePreview={(studentId, docOption) => {
              setSelectedStudentId(studentId);
              setSelectedDocOption(docOption);
              setActiveTab('single');
            }}
            showToast={showToast}
          />
        )}

        {activeTab === 'archive' && (
          <ArchiveVerifyTab
            issuedDocuments={issuedDocuments}
            students={students}
            selectedExamId={selectedExamId}
            customLeavingReason={customLeavingReason}
            buildStudentDocumentData={buildStudentDocumentData}
            issueDocument={issueDocument}
            revokeDocument={revokeDocument}
            deleteDocument={deleteDocument}
            onLoadArchivedDoc={handleLoadArchivedDoc}
            showToast={showToast}
          />
        )}

        {activeTab === 'settings' && (
          <SignatureSettingsTab
            institution={institution}
            isMadrasa={isMadrasa}
            userSignature={userSignature}
            setUserSignature={setUserSignature}
            controllerSignature={controllerSignature}
            setControllerSignature={setControllerSignature}
            updateInstitution={updateInstitution}
            showToast={showToast}
          />
        )}
      </main>

      {isPreviewModalOpen && (
        <PrintPreviewModal
          isOpen={isPreviewModalOpen}
          onClose={() => setIsPreviewModalOpen(false)}
          title={selectedDocOption.name_bn}
        >
          <div className="p-4 flex justify-center bg-slate-100">
            <DocumentRenderer
              documentType={selectedDocOption.rendererDocType as any}
              data={liveDocumentData}
              hidePrintButton={true}
            />
          </div>
        </PrintPreviewModal>
      )}
    </div>
  );
};
