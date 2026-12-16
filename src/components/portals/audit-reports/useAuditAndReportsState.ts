import React, { useState, useMemo } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';
import { useFinance } from '../../../context/FinanceContext';
import { AuditLog } from '../../../types';
import { verifyAuditLogChain } from '../../../utils/securityCrypto';
import { getLocalIsoDate, hasDeleteAuthority } from '../../../utils/deletePermissions';
import {
  AuditDateFilter,
  AuditReportTab,
  exportAuditLogsToCSV,
  exportAuditLogsToJSON,
  ManualAuditFormState,
} from './auditReportHelpers';

export const useAuditAndReportsState = () => {
  const {
    auditLogs = [],
    institutions = [],
    institution,
    activeInstitutionId,
    addAuditLog,
    showToast,
    currentUserDetails,
    currentUserRole,
    currentUserRoles = [],
    recycleBin = [],
    restoreFromRecycleBin,
    permanentDeleteFromRecycleBin,
    emptyRecycleBin,
    databaseSnapshots = [],
    createDatabaseSnapshot,
    downloadEncryptedBackup,
    restoreFromSnapshotPackage,
  } = useERP();
  const { students = [], teachers = [], classes = [] } = useAcademic();
  const { invoices = [] } = useFinance();

  const [activeTab, setActiveTab] = useState<AuditReportTab>('audit');
  const [searchLog, setSearchLog] = useState('');
  const [selectedInstFilter, setSelectedInstFilter] = useState<string>('ALL');
  const [selectedModule, setSelectedModule] = useState<string>('ALL');
  const [selectedActionType, setSelectedActionType] = useState<string>('ALL');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedRole] = useState<string>('ALL');
  const [dateFilter, setDateFilter] = useState<AuditDateFilter>('all');

  // Detail & Admin Report Modal States
  const [inspectingLog, setInspectingLog] = useState<AuditLog | null>(null);
  const [showAdminReportModal, setShowAdminReportModal] = useState(false);
  const [adminReportLogs, setAdminReportLogs] = useState<AuditLog[]>([]);

  const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
  const currentInstId = activeInstitutionId || institution.id || 'inst-001';
  const canManageRecovery = hasDeleteAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId: currentInstId,
  });
  const isMadrasa =
    !institution.category ||
    ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(
      institution.category
    );

  // Manual Audit Modal State
  const [showManualModal, setShowManualModal] = useState(false);
  const [manualForm, setManualForm] = useState<ManualAuditFormState>({
    module: 'COMPLIANCE',
    action_type: 'UPDATE',
    target_id: `REGULATORY-INSPECTION-${institution.current_session || new Date().getFullYear()}`,
    details: '',
    severity: 'medium',
    compliance_tag: isMadrasa ? 'MADRASA_MANAGING_COMMITTEE_AUDIT' : 'INSTITUTION_MANAGING_COMMITTEE_AUDIT',
  });

  // Verify Integrity simulator
  const [verifyingIntegrity, setVerifyingIntegrity] = useState(false);

  // Tenant scoped logs, recycle bin, and snapshots
  const scopedLogs = useMemo(() => {
    if (isSuper) {
      if (selectedInstFilter === 'ALL') return auditLogs;
      return auditLogs.filter((l) => (l.institution_id || 'inst-001') === selectedInstFilter);
    }
    return auditLogs.filter((l) => (l.institution_id || 'inst-001') === currentInstId);
  }, [auditLogs, isSuper, selectedInstFilter, currentInstId]);

  const scopedRecycleBin = useMemo(() => {
    if (isSuper && selectedInstFilter === 'ALL') return recycleBin;
    const targetInstId = isSuper ? selectedInstFilter : currentInstId;
    return recycleBin.filter((item) => (item.institution_id || 'inst-001') === targetInstId);
  }, [recycleBin, isSuper, selectedInstFilter, currentInstId]);

  const scopedSnapshots = useMemo(() => {
    if (isSuper && selectedInstFilter === 'ALL') return databaseSnapshots;
    const targetInstId = isSuper ? selectedInstFilter : currentInstId;
    return databaseSnapshots.filter((snap: any) => (snap.institution_id || 'inst-001') === targetInstId);
  }, [databaseSnapshots, isSuper, selectedInstFilter, currentInstId]);

  const filteredLogs = useMemo(() => {
    const now = new Date();
    const todayStr = getLocalIsoDate(now);

    return auditLogs.filter((log) => {
      const logInst = log.institution_id || 'inst-001';
      if (!isSuper) {
        if (logInst !== currentInstId) return false;
      } else if (selectedInstFilter !== 'ALL') {
        if (logInst !== selectedInstFilter) return false;
      }

      const matchesSearch =
        searchLog === '' ||
        (log.details || '').toLowerCase().includes((searchLog || '').toLowerCase()) ||
        (log.user_name || '').toLowerCase().includes((searchLog || '').toLowerCase()) ||
        (log.action_type || '').toLowerCase().includes((searchLog || '').toLowerCase()) ||
        (log.module || '').toLowerCase().includes((searchLog || '').toLowerCase()) ||
        (log.target_id || '').toLowerCase().includes((searchLog || '').toLowerCase()) ||
        (log.ip_address || '').includes(searchLog) ||
        (log.compliance_tag && (log.compliance_tag || '').toLowerCase().includes((searchLog || '').toLowerCase()));

      const matchesModule = selectedModule === 'ALL' || (log.module || '').toUpperCase() === selectedModule.toUpperCase();
      const matchesAction = selectedActionType === 'ALL' || log.action_type === selectedActionType;
      const matchesSeverity = selectedSeverity === 'ALL' || (log.severity || 'low') === selectedSeverity;
      const matchesRole = selectedRole === 'ALL' || log.user_role === selectedRole;

      let matchesDate = true;
      if (dateFilter === 'today') {
        matchesDate = (log.timestamp || '').startsWith(todayStr);
      } else if (dateFilter === '7days') {
        const logDate = new Date((log.timestamp || '').replace(' ', 'T'));
        const diffDays = (now.getTime() - logDate.getTime()) / (1000 * 3600 * 24);
        matchesDate = diffDays <= 7;
      } else if (dateFilter === '30days') {
        const logDate = new Date((log.timestamp || '').replace(' ', 'T'));
        const diffDays = (now.getTime() - logDate.getTime()) / (1000 * 3600 * 24);
        matchesDate = diffDays <= 30;
      }

      return matchesSearch && matchesModule && matchesAction && matchesSeverity && matchesRole && matchesDate;
    });
  }, [auditLogs, searchLog, selectedInstFilter, selectedModule, selectedActionType, selectedSeverity, selectedRole, dateFilter, isSuper, currentInstId]);

  const totalLogs = scopedLogs.length;
  const criticalCount = scopedLogs.filter((l) => l.severity === 'critical' || l.action_type === 'DELETE' || l.action_type === 'OVERRIDE').length;
  const localToday = getLocalIsoDate();
  const todayCount = scopedLogs.filter((l) => (l.timestamp || '').startsWith(localToday)).length;

  const moduleBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    scopedLogs.forEach((l) => {
      const mod = l.module || 'OTHER';
      map[mod] = (map[mod] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [scopedLogs]);

  const actionBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    scopedLogs.forEach((l) => {
      map[l.action_type] = (map[l.action_type] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [scopedLogs]);

  const handleVerifyIntegrity = () => {
    setVerifyingIntegrity(true);
    const verificationResult = verifyAuditLogChain(scopedLogs);
    setVerifyingIntegrity(false);
    if (verificationResult.isValid) {
      showToast(verificationResult.message, 'success');
      addAuditLog('APPROVE', 'SECURITY_AUDIT', 'INTEGRITY_CHECK', verificationResult.message, {
        severity: 'low',
        compliance_tag: 'CRYPTOGRAPHIC_CHAIN_VERIFICATION',
      });
    } else {
      showToast(verificationResult.message, 'error');
      addAuditLog('OVERRIDE', 'SECURITY_AUDIT', 'INTEGRITY_CHECK_FAILED', verificationResult.message, {
        severity: 'critical',
        compliance_tag: 'CRYPTOGRAPHIC_CHAIN_VERIFICATION',
      });
    }
  };

  const handleCreateManualAudit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualForm.details.trim()) {
      showToast('অনুগ্রহ করে অডিট বিবরণ লিখুন।', 'warning');
      return;
    }

    addAuditLog(
      manualForm.action_type,
      manualForm.module,
      manualForm.target_id || 'COMPLIANCE-MANUAL',
      manualForm.details,
      {
        severity: manualForm.severity,
        compliance_tag: manualForm.compliance_tag,
        previous_state: 'Manual Auditor Observation',
        new_state: 'Logged to Immutable Registry',
      }
    );

    setShowManualModal(false);
    setManualForm({
      module: 'COMPLIANCE',
      action_type: 'UPDATE',
      target_id: `REGULATORY-INSPECTION-${institution.current_session || new Date().getFullYear()}`,
      details: '',
      severity: 'medium',
      compliance_tag: isMadrasa ? 'MADRASA_MANAGING_COMMITTEE_AUDIT' : 'INSTITUTION_MANAGING_COMMITTEE_AUDIT',
    });
    showToast('ম্যানুয়াল অডিট এন্ট্রি সফলভাবে সিস্টেমে রেকর্ড করা হয়েছে।', 'success');
  };

  const handleExportCSV = () => {
    exportAuditLogsToCSV(filteredLogs, institutions, institution);
    addAuditLog('EXPORT', 'AUDIT_TRAIL', 'EXPORT_CSV', `অডিট ট্রেইল থেকে ${filteredLogs.length} টি লগ রেকর্ড CSV ফরম্যাটে এক্সপোর্ট করা হয়েছে।`, {
      severity: 'low',
      compliance_tag: 'AUDIT_LOG_EXPORT',
    });
    showToast(`${filteredLogs.length} টি অডিট লগ সফলভাবে CSV ফরম্যাটে ডাউনলোড হয়েছে।`, 'success');
  };

  const handleExportJSON = () => {
    exportAuditLogsToJSON(filteredLogs, institution);
    addAuditLog('EXPORT', 'AUDIT_TRAIL', 'EXPORT_JSON', `অডিট ট্রেইল ডেটাসেট JSON ফরম্যাটে ব্যাকআপ/এক্সপোর্ট করা হয়েছে।`, {
      severity: 'low',
      compliance_tag: 'AUDIT_JSON_DUMP',
    });
    showToast('সম্পূর্ণ অডিট ডেটাসেট JSON আকারে এক্সপোর্ট সম্পন্ন হয়েছে।', 'success');
  };

  const handleOpenAdminReportModal = (specificLogs?: AuditLog[]) => {
    setAdminReportLogs(specificLogs || filteredLogs);
    setShowAdminReportModal(true);
  };

  return {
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
  };
};
