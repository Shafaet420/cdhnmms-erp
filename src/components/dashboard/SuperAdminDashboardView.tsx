import React, { useState, useMemo } from 'react';
import { ShieldAlert } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { useServerHealth } from '../../hooks/useServerHealth';
import { TypedConfirmModal } from '../common/TypedConfirmModal';
import {
  TenantCategoryFilter,
  NewInstitutionFormData,
  buildDefaultNewInstitutionData,
  filterTenantInstitutions,
} from './super-admin-dashboard/superAdminDashboardHelpers';
import { validateNewInstitutionForm } from '../portals/super-admin/superAdminHelpers';
import { SuperAdminCommandAndKpis } from './super-admin-dashboard/SuperAdminCommandAndKpis';
import { SuperAdminFleetGrid } from './super-admin-dashboard/SuperAdminFleetGrid';
import { SuperAdminOpsAndAuditPanel } from './super-admin-dashboard/SuperAdminOpsAndAuditPanel';
import { SuperAdminOnboardInstitutionModal } from './super-admin-dashboard/SuperAdminOnboardInstitutionModal';
import type { Institution } from '../../types';

export const SuperAdminDashboardView: React.FC = () => {
  const {
    institutions = [],
    institution,
    switchInstitution,
    setCurrentView,
    auditLogs = [],
    createDatabaseSnapshot,
    downloadEncryptedBackup,
    databaseSnapshots = [],
    verifyAuditIntegrity,
    updateInstitutionStatus,
    createInstitution,
    getPublicLink,
    copyPublicLink,
    showToast,
    currentUserDetails,
  } = useERP();

  const {
    allStudents = [],
    allTeachers = [],
    allStaff = [],
  } = useAcademic();
  const { invoices = [] } = useFinance();

  const isSuperAdmin = Boolean(
    currentUserDetails &&
      ((Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
        currentUserDetails.role === 'super_admin')
  );

  const { health, loading: healthLoading, refresh: refreshHealth } = useServerHealth(isSuperAdmin);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<TenantCategoryFilter>('all');
  const [copiedInstId, setCopiedInstId] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newInstData, setNewInstData] = useState<NewInstitutionFormData>(buildDefaultNewInstitutionData);
  const [isCreatingInst, setIsCreatingInst] = useState(false);
  const [createFormError, setCreateFormError] = useState<string | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<Institution | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const totalInstitutionsCount = institutions.length;
  const activeInstitutionsCount = institutions.filter((i) => i.status === 'active').length;
  const suspendedInstitutionsCount = institutions.filter((i) => i.status === 'suspended').length;
  const totalPlatformStudents = allStudents.length;
  const totalPlatformFaculty = allTeachers.length;

  const filteredInstitutions = useMemo(
    () => filterTenantInstitutions(institutions, searchTerm, categoryFilter),
    [institutions, searchTerm, categoryFilter]
  );

  const integritySummary = useMemo(() => {
    if (typeof verifyAuditIntegrity === 'function') {
      return verifyAuditIntegrity();
    }
    return { isValid: true, brokenIndex: -1, totalChecked: auditLogs.length, message: 'যাচাইকৃত' };
  }, [verifyAuditIntegrity, auditLogs.length]);

  if (!isSuperAdmin) {
    return (
      <div className="max-w-2xl mx-auto my-12 p-8 bg-white dark:bg-slate-800 rounded-3xl border border-rose-200 dark:border-rose-900/60 shadow-xl text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">অননুমোদিত অ্যাক্সেস (সুপার অ্যাডমিন সংরক্ষিত)</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          এই কমান্ড ড্যাশবোর্ড শুধুমাত্র অনুমোদিত সুপার অ্যাডমিনদের জন্য সংরক্ষিত।
        </p>
        <button
          onClick={() => setCurrentView('dashboard')}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md cursor-pointer transition-all"
        >
          নিজ প্রতিষ্ঠানের ড্যাশবোর্ডে ফিরুন
        </button>
      </div>
    );
  }

  const handleCreateSnapshot = () => {
    try {
      const snap = createDatabaseSnapshot('সুপার অ্যাডমিন ড্যাশবোর্ড থেকে সুরক্ষিত ক্লাউড স্ন্যাপশট');
      showToast(
        `ক্লাউড ডাটাবেজ ব্যাকআপ সম্পন্ন হয়েছে (স্ন্যাপশট আইডি: ${snap?.id ? snap.id.slice(0, 8) : 'OK'})`,
        'success'
      );
    } catch {
      showToast('ডাটাবেজ স্ন্যাপশট প্যাকেজ তৈরি করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const handleExportBackup = () => {
    try {
      if (typeof downloadEncryptedBackup === 'function') {
        downloadEncryptedBackup();
      } else {
        const backupData = {
          institutions,
          students: allStudents,
          teachers: allTeachers,
          staff: allStaff,
          invoices,
          audit_logs: auditLogs,
          export_date: new Date().toISOString(),
          version: '2.5.0-ENTERPRISE',
        };
        const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `edu_erp_platform_backup_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast('প্ল্যাটফর্ম ডাটাবেজ ব্যাকআপ JSON ফাইলে ডাউনলোড সম্পন্ন হয়েছে।', 'success');
      }
    } catch {
      showToast('ব্যাকআপ ডাউনলোড করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const handleVerifyIntegrity = () => {
    if (typeof verifyAuditIntegrity === 'function') {
      const result = verifyAuditIntegrity();
      if (result.isValid) {
        showToast(
          `ক্রিপ্টোগ্রাফিক অডিট চেইন শতভাগ অক্ষত ও ভেরিফাইড (${result.totalChecked} টি ব্লক স্ক্যান)`,
          'success'
        );
      } else {
        showToast(`সতর্কতা: ${result.message}`, 'warning');
      }
    }
  };

  const handleSwitchTenant = (instId: string) => {
    switchInstitution(instId);
  };

  const handlePreviewPublicSite = (instId: string) => {
    switchInstitution(instId);
    setCurrentView('public_website');
  };

  const handleCopyLink = (instId: string) => {
    if (typeof copyPublicLink === 'function') {
      copyPublicLink(instId);
    } else {
      const link = window.location.origin + `/#/inst/${instId}`;
      navigator.clipboard?.writeText(link);
    }
    setCopiedInstId(instId);
    setTimeout(() => setCopiedInstId(null), 2000);
  };

  const handleRequestStatusChange = async (inst: Institution, nextStatus: 'active' | 'suspended') => {
    if (nextStatus === 'suspended') {
      setSuspendTarget(inst);
      return;
    }
    setIsUpdatingStatus(true);
    try {
      await updateInstitutionStatus(inst.id, 'active');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleConfirmSuspend = async () => {
    if (!suspendTarget) return;
    setIsUpdatingStatus(true);
    try {
      const ok = await updateInstitutionStatus(suspendTarget.id, 'suspended');
      if (ok !== false) {
        setSuspendTarget(null);
      }
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleCreateInstitutionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateFormError(null);
    const check = validateNewInstitutionForm(newInstData, institutions);
    if (!check.ok) {
      setCreateFormError(check.error);
      showToast(check.error, 'error');
      return;
    }

    const { create_initial_admin, admin_username, admin_password, admin_email, ...instFields } = newInstData;
    const payload: any = {
      ...instFields,
      code: instFields.code || instFields.eiin_or_reg_no || `INST-${Date.now().toString().slice(-4)}`,
    };
    if (create_initial_admin || String(admin_username || '').trim() || String(admin_password || '').trim()) {
      payload.initial_admin = {
        username: String(admin_username || '').trim(),
        password: String(admin_password || '').trim(),
        name: String(instFields.principal_name || '').trim() || undefined,
        email: String(admin_email || '').trim() || undefined,
        mobile: String(instFields.phone || '').trim() || undefined,
      };
    }

    setIsCreatingInst(true);
    try {
      const res = await createInstitution(payload);
      if (res?.ok) {
        setShowCreateModal(false);
        setCreateFormError(null);
        setNewInstData(buildDefaultNewInstitutionData());
      } else {
        setCreateFormError(res?.error || 'নতুন প্রতিষ্ঠান তৈরি করা যায়নি।');
      }
    } finally {
      setIsCreatingInst(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      <SuperAdminCommandAndKpis
        totalInstitutionsCount={totalInstitutionsCount}
        activeInstitutionsCount={activeInstitutionsCount}
        suspendedInstitutionsCount={suspendedInstitutionsCount}
        totalPlatformStudents={totalPlatformStudents}
        totalPlatformFaculty={totalPlatformFaculty}
        databaseSnapshotsCount={databaseSnapshots.length}
        auditLogsCount={auditLogs.length}
        serverHealth={health}
        healthLoading={healthLoading}
        onRefreshHealth={refreshHealth}
        auditIntegrity={integritySummary}
        onOpenCreateModal={() => setShowCreateModal(true)}
        onCreateSnapshot={handleCreateSnapshot}
        onVerifyIntegrity={handleVerifyIntegrity}
        onNavigateView={setCurrentView}
      />

      <SuperAdminFleetGrid
        institutions={institutions}
        filteredInstitutions={filteredInstitutions}
        activeInstitution={institution}
        allStudents={allStudents}
        allTeachers={allTeachers}
        allStaff={allStaff}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        categoryFilter={categoryFilter}
        setCategoryFilter={setCategoryFilter}
        copiedInstId={copiedInstId}
        getPublicLink={getPublicLink}
        onCopyLink={handleCopyLink}
        onSwitchTenant={(instId) => handleSwitchTenant(instId)}
        onPreviewPublicSite={handlePreviewPublicSite}
        onUpdateStatus={(instId, status) => {
          const inst = institutions.find((i) => i.id === instId);
          if (inst) {
            void handleRequestStatusChange(inst, status);
          }
        }}
      />

      <SuperAdminOpsAndAuditPanel
        auditLogs={auditLogs}
        onCreateSnapshot={handleCreateSnapshot}
        onExportBackup={handleExportBackup}
        onNavigateView={setCurrentView}
      />

      <SuperAdminOnboardInstitutionModal
        isOpen={showCreateModal}
        onClose={() => {
          if (!isCreatingInst) {
            setShowCreateModal(false);
            setCreateFormError(null);
          }
        }}
        newInstData={newInstData}
        setNewInstData={setNewInstData}
        isSubmitting={isCreatingInst}
        formError={createFormError}
        onSubmit={handleCreateInstitutionSubmit}
      />

      <TypedConfirmModal
        isOpen={Boolean(suspendTarget)}
        title="প্রতিষ্ঠান স্থগিত (Suspend) নিশ্চিতকরণ"
        description={`আপনি "${suspendTarget?.name_bn || ''}" প্রতিষ্ঠানটি সাময়িকভাবে স্থগিত করতে যাচ্ছেন। স্থগিত থাকা অবস্থায় এই প্রতিষ্ঠানের কোনো অ্যাডমিন, শিক্ষক, শিক্ষার্থী বা অভিভাবক লগইন করতে পারবে না।`}
        warningBullets={[
          'সুপার অ্যাডমিন এক্সেস সর্বদা সচল থাকবে এবং যেকোনো সময় পুনরায় সক্রিয় করা যাবে।',
          'এই পদক্ষেপটি সার্ভার অডিট ট্রেইলে স্থায়ীভাবে সংরক্ষিত হবে।',
        ]}
        confirmPhrase="SUSPEND"
        confirmButtonLabel="প্রতিষ্ঠান স্থগিত করুন"
        variant="danger"
        isProcessing={isUpdatingStatus}
        onConfirm={handleConfirmSuspend}
        onClose={() => setSuspendTarget(null)}
      />
    </div>
  );
};
