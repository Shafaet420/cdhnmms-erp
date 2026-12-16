import React from 'react';
import { useERP } from '../../context/ERPContext';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
import { isUserAuthorizedForView } from '../../utils/examRoleGuards';
import { AdminAuditReportModal } from './AdminAuditReportModal';
import { AuditLogsTrailTab } from './audit-reports/AuditLogsTrailTab';
import { AuditAnalyticsTab } from './audit-reports/AuditAnalyticsTab';
import { AuditFinanceReportTab, AuditStudentReportTab } from './audit-reports/AuditDemographicFinanceTabs';
import { AuditComplianceTab } from './audit-reports/AuditComplianceTab';
import { AuditRecycleBinTab } from './audit-reports/AuditRecycleBinTab';
import { AuditDisasterRecoveryTab } from './audit-reports/AuditDisasterRecoveryTab';
import { AuditLogInspectorModal, ManualAuditEntryModal } from './audit-reports/AuditInspectorManualModals';
import { useAuditAndReportsState } from './audit-reports/useAuditAndReportsState';
import { AuditPortalHeaderAndTabs } from './audit-reports/AuditPortalHeaderAndTabs';

export const AuditAndReportsPortal: React.FC = () => {
  const { currentUserRole, currentUserRoles = [], currentUserDetails } = useERP();
  const {
    auditLogs,
    institutions,
    institution,
    showToast,
    restoreFromRecycleBin,
    permanentDeleteFromRecycleBin,
    emptyRecycleBin,
    createDatabaseSnapshot,
    downloadEncryptedBackup,
    restoreFromSnapshotPackage,
    canManageRecovery,
    students,
    teachers,
    classes,
    invoices,
    activeTab,
    setActiveTab,
    searchLog,
    setSearchLog,
    selectedInstFilter,
    setSelectedInstFilter,
    selectedModule,
    setSelectedModule,
    selectedActionType,
    setSelectedActionType,
    selectedSeverity,
    setSelectedSeverity,
    dateFilter,
    setDateFilter,
    inspectingLog,
    setInspectingLog,
    showAdminReportModal,
    setShowAdminReportModal,
    adminReportLogs,
    isSuper,
    isMadrasa,
    showManualModal,
    setShowManualModal,
    manualForm,
    setManualForm,
    verifyingIntegrity,
    scopedLogs,
    scopedRecycleBin,
    scopedSnapshots,
    filteredLogs,
    totalLogs,
    criticalCount,
    todayCount,
    moduleBreakdown,
    actionBreakdown,
    handleVerifyIntegrity,
    handleCreateManualAudit,
    handleExportCSV,
    handleExportJSON,
    handleOpenAdminReportModal,
  } = useAuditAndReportsState();

  if (
    !isUserAuthorizedForView(
      'reports_audit',
      currentUserRole,
      currentUserRoles,
      currentUserDetails
    )
  ) {
    return (
      <AccessDeniedShield
        attemptedView="reports_audit"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <AuditPortalHeaderAndTabs
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        totalLogs={totalLogs}
        todayCount={todayCount}
        criticalCount={criticalCount}
        scopedLogsCount={scopedLogs.length}
        scopedRecycleBinCount={scopedRecycleBin.length}
        scopedSnapshotsCount={scopedSnapshots.length}
        verifyingIntegrity={verifyingIntegrity}
        onOpenAdminReportModal={() => handleOpenAdminReportModal()}
        onVerifyIntegrity={handleVerifyIntegrity}
        onOpenManualModal={() => setShowManualModal(true)}
      />

      {/* TAB VIEWS */}
      {activeTab === 'audit' && (
        <AuditLogsTrailTab
          isSuper={isSuper}
          institution={institution}
          institutions={institutions}
          totalAuditLogsCount={auditLogs.length}
          scopedLogsCount={scopedLogs.length}
          filteredLogs={filteredLogs}
          searchLog={searchLog}
          setSearchLog={setSearchLog}
          selectedInstFilter={selectedInstFilter}
          setSelectedInstFilter={setSelectedInstFilter}
          selectedModule={selectedModule}
          setSelectedModule={setSelectedModule}
          selectedActionType={selectedActionType}
          setSelectedActionType={setSelectedActionType}
          selectedSeverity={selectedSeverity}
          setSelectedSeverity={setSelectedSeverity}
          dateFilter={dateFilter}
          setDateFilter={setDateFilter}
          onOpenAdminReport={() => handleOpenAdminReportModal()}
          onExportCSV={handleExportCSV}
          onExportJSON={handleExportJSON}
          onInspectLog={setInspectingLog}
        />
      )}

      {activeTab === 'analytics' && (
        <AuditAnalyticsTab
          isSuper={isSuper}
          totalLogs={totalLogs}
          moduleBreakdown={moduleBreakdown}
          actionBreakdown={actionBreakdown}
        />
      )}

      {activeTab === 'student_report' && (
        <AuditStudentReportTab
          isMadrasa={isMadrasa}
          institution={institution}
          students={students}
          classes={classes}
        />
      )}

      {activeTab === 'finance_report' && (
        <AuditFinanceReportTab isMadrasa={isMadrasa} invoices={invoices} teachers={teachers} />
      )}

      {activeTab === 'compliance' && (
        <AuditComplianceTab
          isMadrasa={isMadrasa}
          studentsCount={students.length}
          teachersCount={teachers.length}
          scopedLogsCount={scopedLogs.length}
          criticalCount={criticalCount}
        />
      )}

      {activeTab === 'recycle_bin' && (
        <AuditRecycleBinTab
          isMadrasa={isMadrasa}
          scopedRecycleBin={scopedRecycleBin}
          restoreFromRecycleBin={restoreFromRecycleBin}
          permanentDeleteFromRecycleBin={permanentDeleteFromRecycleBin}
          emptyRecycleBin={emptyRecycleBin}
          showToast={showToast}
        />
      )}

      {activeTab === 'disaster_recovery' && (
        <AuditDisasterRecoveryTab
          isMadrasa={isMadrasa}
          institution={institution}
          scopedSnapshots={scopedSnapshots}
          canManageRecovery={canManageRecovery}
          createDatabaseSnapshot={createDatabaseSnapshot}
          downloadEncryptedBackup={downloadEncryptedBackup}
          restoreFromSnapshotPackage={restoreFromSnapshotPackage}
          showToast={showToast}
        />
      )}

      {/* MODALS */}
      <AuditLogInspectorModal
        inspectingLog={inspectingLog}
        institutions={institutions}
        institution={institution}
        onClose={() => setInspectingLog(null)}
        onOpenDossier={(logs) => handleOpenAdminReportModal(logs)}
      />

      <ManualAuditEntryModal
        isOpen={showManualModal}
        manualForm={manualForm}
        setManualForm={setManualForm}
        onClose={() => setShowManualModal(false)}
        onSubmit={handleCreateManualAudit}
      />

      <AdminAuditReportModal
        isOpen={showAdminReportModal}
        onClose={() => setShowAdminReportModal(false)}
        initialLogs={adminReportLogs.length > 0 ? adminReportLogs : filteredLogs}
      />
    </div>
  );
};
