import React from 'react';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { ErrorBoundary } from '../common/ErrorBoundary';
import { DailyDiaryTab } from './DailyDiaryTab';
import { TeacherGuardianChatHub } from '../common/TeacherGuardianChatHub';
import { StudentProfileTab, StudentRoutineTab } from './student-guardian/StudentProfileRoutineTab';
import { StudentAttendanceTab } from './student-guardian/StudentAttendanceTab';
import { StudentAdmitCardTab, StudentIdCardTab } from './student-guardian/StudentCardsTab';
import { StudentDocumentsTab } from './student-guardian/StudentDocumentsTab';
import { StudentNoticesSidebarWidget, StudentNoticesTab } from './student-guardian/StudentNoticesTab';
import { StudentResultsTab } from './student-guardian/StudentResultsTab';
import { StudentFeesTab } from './student-guardian/StudentFeesTab';
import { StudentPerformanceTab } from './student-guardian/StudentPerformanceTab';
import { StudentPortalModals } from './student-guardian/StudentPortalModals';
import { useStudentGuardianState } from './student-guardian/useStudentGuardianState';
import { StudentPortalHeaderAndNav } from './student-guardian/StudentPortalHeaderAndNav';

export const StudentGuardianPortal: React.FC = () => {
  const {
    institution,
    showToast,
    currentUserDetails,
    currentUserRole,
    isAdminViewer,
    authorizedStudents,
    setSelectedStudentId,
    issueDocument,
    notices,
    setCurrentView,
    students,
    marksheets,
    exams,
    classes,
    subjects,
    resultSummaries,
    seatingPlans,
    getExamRemark,
    routines,
    likeStudentPerformance,
    activeTab,
    setActiveTab,
    selectedPerformanceMedia,
    setSelectedPerformanceMedia,
    selectedExamId,
    setSelectedExamId,
    selectedAdmitExamId,
    setSelectedAdmitExamId,
    selectedInvoice,
    setSelectedInvoice,
    isMadrasa,
    gatewayModalInvoice,
    setGatewayModalInvoice,
    selectedGatewayProvider,
    setSelectedGatewayProvider,
    gatewayMobile,
    setGatewayMobile,
    gatewayPin,
    setGatewayPin,
    isProcessingPayment,
    student,
    guardian,
    classObj,
    className,
    fatherName,
    motherName,
    guardianMobile,
    presentAddress,
    studentDocuments,
    studentInstitution,
    studentBanglaQR,
    currentGwConfig,
    enabledGatewayProviders,
    dueInvoices,
    paidInvoices,
    totalDueAmount,
    isFeeCleared,
    isAdmitCardPermitted,
    hasPublishedMarksheet,
    myPerformances,
    handlePayOnline,
    handleConfirmGatewayPayment,
    studentAttendance,
    presentDays,
    attPercentage,
    studentNotifications,
    latestPunchNotification,
  } = useStudentGuardianState();

  if (!student) {
    return (
      <div className="max-w-xl mx-auto my-12 bg-white dark:bg-slate-800 rounded-3xl border border-slate-200 dark:border-slate-700 p-8 text-center shadow-sm space-y-4 animate-in fade-in duration-300">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto border border-amber-200 dark:border-amber-800/60">
          <ShieldAlert size={30} />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          কোনো শিক্ষার্থীর প্রোফাইল সংযুক্ত পাওয়া যায়নি
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          আপনার বর্তমান অ্যাকাউন্টের সাথে এই প্রতিষ্ঠানের কোনো শিক্ষার্থী লিংক করা নেই। সঠিক শিক্ষার্থী আইডি বা অভিভাবকের মোবাইল নম্বর সংযুক্ত করতে প্রতিষ্ঠান অফিসের সাথে যোগাযোগ করুন।
        </p>
        {isAdminViewer && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setCurrentView('dashboard')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold rounded-xl transition-colors"
            >
              <ArrowLeft size={16} />
              মূল ড্যাশবোর্ডে ফিরুন
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300 ">
      <StudentPortalHeaderAndNav
        student={student}
        students={students}
        authorizedStudents={authorizedStudents}
        isAdminViewer={isAdminViewer}
        currentUserRole={currentUserRole}
        institution={institution}
        className={className}
        guardianMobile={guardianMobile}
        currentUserDetails={currentUserDetails}
        setSelectedStudentId={setSelectedStudentId}
        studentAttendance={studentAttendance}
        attPercentage={attPercentage}
        isFeeCleared={isFeeCleared}
        totalDueAmount={totalDueAmount}
        dueInvoicesCount={dueInvoices.length}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        setCurrentView={setCurrentView}
        latestPunchNotification={latestPunchNotification}
        notices={notices}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content Area */}
        <div
          className={`${
            activeTab === 'diary' || activeTab === 'performance' || activeTab === 'messages'
              ? 'lg:col-span-3'
              : 'lg:col-span-2'
          } space-y-6`}
        >
          <ErrorBoundary>
            {activeTab === 'messages' && (
              <div className="animate-in fade-in duration-300">
                <TeacherGuardianChatHub defaultRecipientRole="teacher" activeStudentId={student.id} />
              </div>
            )}

            {activeTab === 'diary' && <DailyDiaryTab student={student} classes={classes} mode="student" />}

            {activeTab === 'profile' && (
              <StudentProfileTab
                student={student}
                guardian={guardian}
                fatherName={fatherName}
                motherName={motherName}
                guardianMobile={guardianMobile}
                presentAddress={presentAddress}
              />
            )}

            {activeTab === 'routine' && (
              <StudentRoutineTab
                student={student}
                classObj={classObj}
                className={className}
                institution={institution}
                isMadrasa={isMadrasa}
                routines={routines}
              />
            )}

            {activeTab === 'attendance' && (
              <StudentAttendanceTab
                studentAttendance={studentAttendance}
                presentDays={presentDays}
                attPercentage={attPercentage}
                studentNotifications={studentNotifications}
              />
            )}

            {activeTab === 'id_card' && (
              <StudentIdCardTab
                student={student}
                fatherName={fatherName}
                motherName={motherName}
                guardianMobile={guardianMobile}
                className={className}
              />
            )}

            {activeTab === 'admit_card' && (
              <StudentAdmitCardTab
                student={student}
                fatherName={fatherName}
                motherName={motherName}
                guardianMobile={guardianMobile}
                className={className}
                institution={institution}
                exams={exams}
                seatingPlans={seatingPlans}
                selectedAdmitExamId={selectedAdmitExamId}
                setSelectedAdmitExamId={setSelectedAdmitExamId}
                isAdmitCardPermitted={isAdmitCardPermitted}
                totalDueAmount={totalDueAmount}
                onGoToFees={() => setActiveTab('fees')}
              />
            )}

            {activeTab === 'documents' && (
              <StudentDocumentsTab
                student={student}
                fatherName={fatherName}
                motherName={motherName}
                guardianMobile={guardianMobile}
                presentAddress={presentAddress}
                className={className}
                isAdmitCardPermitted={isAdmitCardPermitted}
                hasPublishedMarksheet={hasPublishedMarksheet}
                totalDueAmount={totalDueAmount}
                studentDocuments={studentDocuments}
                issueDocument={issueDocument}
                showToast={showToast}
                setActiveTab={setActiveTab}
              />
            )}

            {activeTab === 'notices' && (
              <StudentNoticesTab
                notices={notices}
                institution={institution}
                isMadrasa={isMadrasa}
                showToast={showToast}
              />
            )}

            {activeTab === 'results' && (
              <StudentResultsTab
                student={student}
                fatherName={fatherName}
                motherName={motherName}
                guardianMobile={guardianMobile}
                className={className}
                exams={exams}
                marksheets={marksheets}
                subjects={subjects}
                resultSummaries={resultSummaries}
                selectedExamId={selectedExamId}
                setSelectedExamId={setSelectedExamId}
                getExamRemark={getExamRemark}
                totalDueAmount={totalDueAmount}
                isFeeCleared={isFeeCleared}
                isMadrasa={isMadrasa}
                onGoToFees={() => setActiveTab('fees')}
              />
            )}

            {activeTab === 'fees' && (
              <StudentFeesTab
                dueInvoices={dueInvoices}
                paidInvoices={paidInvoices}
                onPayOnline={handlePayOnline}
                onSelectReceipt={setSelectedInvoice}
              />
            )}

            {activeTab === 'performance' && (
              <StudentPerformanceTab
                student={student}
                myPerformances={myPerformances}
                likeStudentPerformance={likeStudentPerformance}
                showToast={showToast}
                onSelectMedia={setSelectedPerformanceMedia}
              />
            )}
          </ErrorBoundary>
        </div>

        {/* Sidebar Widgets */}
        {activeTab !== 'diary' && activeTab !== 'performance' && activeTab !== 'messages' && (
          <StudentNoticesSidebarWidget notices={notices} onOpenNotices={() => setActiveTab('notices')} />
        )}
      </div>

      {/* Portal Modals: Payment Gateway, Receipt Print & Performance Media Lightbox */}
      <StudentPortalModals
        student={student}
        className={className}
        studentInstitution={studentInstitution}
        studentBanglaQR={studentBanglaQR}
        currentGwConfig={currentGwConfig}
        enabledGatewayProviders={enabledGatewayProviders}
        gatewayModalInvoice={gatewayModalInvoice}
        setGatewayModalInvoice={setGatewayModalInvoice}
        selectedGatewayProvider={selectedGatewayProvider}
        setSelectedGatewayProvider={setSelectedGatewayProvider}
        gatewayMobile={gatewayMobile}
        setGatewayMobile={setGatewayMobile}
        gatewayPin={gatewayPin}
        setGatewayPin={setGatewayPin}
        isProcessingPayment={isProcessingPayment}
        handleConfirmGatewayPayment={handleConfirmGatewayPayment}
        selectedInvoice={selectedInvoice}
        setSelectedInvoice={setSelectedInvoice}
        selectedPerformanceMedia={selectedPerformanceMedia}
        setSelectedPerformanceMedia={setSelectedPerformanceMedia}
        likeStudentPerformance={likeStudentPerformance}
        showToast={showToast}
      />
    </div>
  );
};

export default StudentGuardianPortal;
