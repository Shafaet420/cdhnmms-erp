import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { ShieldAlert, Plus } from 'lucide-react';
import {
  createInitialInstitutionForm,
  exportFullTenantBackup,
  validateNewInstitutionForm,
} from './super-admin/superAdminHelpers';
import { SuperAdminDashboardTab } from './super-admin/SuperAdminDashboardTab';
import { SuperAdminInstitutionsTab } from './super-admin/SuperAdminInstitutionsTab';
import { CreateInstitutionModal } from './super-admin/CreateInstitutionModal';
import {
  SuperAdminAuditTab,
  SuperAdminSecurityTab,
  type SecurityFormState,
} from './super-admin/SuperAdminAuditSmsSecurityTabs';
import { SuperAdminMessagingHub } from './super-admin/SuperAdminMessagingHub';
import { TypedConfirmModal } from '../common/TypedConfirmModal';
import { useServerHealth } from '../../hooks/useServerHealth';
import { fetchWithAuthRetry } from '../../utils/safeStorage';

export const SuperAdminPortal: React.FC = () => {
  const {
    institution,
    institutions = [],
    switchInstitution,
    createInstitution,
    updateInstitutionStatus,
    auditLogs,
    clearAuditLogs,
    resetDatabaseToDefault,
    showToast,
    currentUserDetails,
    setCurrentView,
    getPublicLink,
    copyPublicLink,
    superAdminTab,
    securitySettings,
    updateSecuritySettings,
  } = useERP();
  const { students, teachers, allStudents = [], allTeachers = [], allStaff = [] } = useAcademic();
  const { invoices } = useFinance();

  const isSuperAdmin = Boolean(
    currentUserDetails &&
      ((Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
        currentUserDetails.role === 'super_admin')
  );

  const activeTab = superAdminTab || 'dashboard';
  const { health: serverHealth, loading: healthLoading, refresh: refreshServerHealth } = useServerHealth(isSuperAdmin);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newInstData, setNewInstData] = useState<Partial<any>>(createInitialInstitutionForm);
  const [isCreatingInst, setIsCreatingInst] = useState(false);
  const [createFormError, setCreateFormError] = useState<string | null>(null);

  // Typed confirmation modals
  const [showResetModal, setShowResetModal] = useState(false);
  const [showArchiveLogsModal, setShowArchiveLogsModal] = useState(false);
  const [isArchivingLogs, setIsArchivingLogs] = useState(false);

  // Server global audit logs
  const [serverAuditLogs, setServerAuditLogs] = useState<any[]>([]);
  const [loadingGlobalLogs, setLoadingGlobalLogs] = useState(false);

  const [securityConfig, setSecurityConfigRaw] = useState<SecurityFormState>({
    maintenanceMode: Boolean(securitySettings?.maintenance_mode ?? false),
    maintenanceMessage: securitySettings?.maintenance_message ?? '',
    strictIpLogin: Boolean(securitySettings?.strict_ip_whitelist ?? false),
    allowedIpsText: Array.isArray(securitySettings?.allowed_ips) ? securitySettings.allowed_ips.join('\n') : '',
    require2FA: Boolean(securitySettings?.require_2fa ?? false),
    sessionTimeout: String(securitySettings?.inactivity_timeout_minutes ?? 30),
  });
  const [isSavingSecurity, setIsSavingSecurity] = useState(false);

  const securityDirtyRef = useRef(false);
  const lastTenantIdRef = useRef(institution?.id || '');

  const setSecurityConfig: typeof setSecurityConfigRaw = (updater) => {
    securityDirtyRef.current = true;
    setSecurityConfigRaw(updater);
  };

  const loadGlobalAuditLogs = useCallback(async () => {
    if (!isSuperAdmin) return;
    setLoadingGlobalLogs(true);
    try {
      const res = await fetchWithAuthRetry('/api/audit-logs/global');
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (Array.isArray(data?.logs)) {
          setServerAuditLogs(data.logs.map((entry: any) => ({ ...entry, source: 'server' })));
        }
      }
    } catch {
      // Fall back silently to local audit logs
    } finally {
      setLoadingGlobalLogs(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    if (isSuperAdmin && activeTab === 'audit') {
      void loadGlobalAuditLogs();
    }
  }, [isSuperAdmin, activeTab, loadGlobalAuditLogs]);

  useEffect(() => {
    const switchedTenant = lastTenantIdRef.current !== (institution?.id || '');
    if (switchedTenant) {
      lastTenantIdRef.current = institution?.id || '';
      securityDirtyRef.current = false;
    }
  }, [institution?.id]);

  useEffect(() => {
    if (!securityDirtyRef.current) {
      setSecurityConfigRaw({
        maintenanceMode: Boolean(securitySettings?.maintenance_mode ?? false),
        maintenanceMessage: securitySettings?.maintenance_message ?? '',
        strictIpLogin: Boolean(securitySettings?.strict_ip_whitelist ?? false),
        allowedIpsText: Array.isArray(securitySettings?.allowed_ips) ? securitySettings.allowed_ips.join('\n') : '',
        require2FA: Boolean(securitySettings?.require_2fa ?? false),
        sessionTimeout: String(securitySettings?.inactivity_timeout_minutes ?? 30),
      });
    }
  }, [
    institution?.id,
    securitySettings?.inactivity_timeout_minutes,
    securitySettings?.maintenance_mode,
    securitySettings?.maintenance_message,
    securitySettings?.strict_ip_whitelist,
    securitySettings?.allowed_ips,
    securitySettings?.require_2fa,
  ]);

  // Global Audit Logs filter state
  const [auditInstFilter, setAuditInstFilter] = useState<string>('ALL');
  const [auditSearch, setAuditSearch] = useState<string>('');

  const mergedAuditLogs = useMemo(() => {
    const byId = new Map<string, any>();
    for (const log of serverAuditLogs) {
      if (log?.id) byId.set(log.id, { ...log, source: 'server' });
    }
    for (const log of auditLogs || []) {
      if (log?.id && !byId.has(log.id)) {
        byId.set(log.id, log);
      }
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b?.timestamp || 0).getTime() - new Date(a?.timestamp || 0).getTime()
    );
  }, [serverAuditLogs, auditLogs]);

  const filteredAuditLogs = useMemo(() => {
    return mergedAuditLogs.filter((log) => {
      const logInst = log?.institution_id || 'inst-001';
      if (auditInstFilter !== 'ALL' && logInst !== auditInstFilter) {
        return false;
      }
      if (auditSearch.trim()) {
        const q = auditSearch.trim().toLowerCase();
        const matches =
          (log?.details || '').toLowerCase().includes(q) ||
          (log?.user_name || '').toLowerCase().includes(q) ||
          (log?.module || '').toLowerCase().includes(q) ||
          (log?.action_type || '').toLowerCase().includes(q) ||
          (log?.target_id || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [mergedAuditLogs, auditInstFilter, auditSearch]);

  if (!isSuperAdmin) {
    return (
      <div className="max-w-2xl mx-auto my-12 p-8 bg-white dark:bg-slate-800 rounded-3xl border border-rose-200 dark:border-rose-900/60 shadow-xl text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-black text-slate-900 dark:text-white">অননুমোদিত অ্যাক্সেস (অ্যাক্সেস সংরক্ষিত)</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          সুপার অ্যাডমিন প্ল্যাটফর্ম শুধুমাত্র সিস্টেম সুপার অ্যাডমিনদের জন্য সংরক্ষিত। প্রতিষ্ঠানের অ্যাডমিন বা প্রিন্সিপাল
          শুধুমাত্র নিজ প্রতিষ্ঠানের মডিউল পরিচালনা করতে পারবেন। অন্য কোনো প্রতিষ্ঠান দেখা বা পরিবর্তন করার সুযোগ নেই।
        </p>
        <button
          onClick={() => setCurrentView('dashboard')}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shadow-md cursor-pointer transition-all inline-flex items-center gap-2"
        >
          <span>নিজ প্রতিষ্ঠানের ড্যাশবোর্ডে ফিরুন</span>
        </button>
      </div>
    );
  }

  const handleExportBackup = () => {
    exportFullTenantBackup({
      institution,
      institutions,
      students,
      teachers,
      allStudents,
      allTeachers,
      allStaff,
      invoices,
      auditLogs: mergedAuditLogs,
      showToast,
    });
  };

  const handleConfirmReset = () => {
    setShowResetModal(false);
    resetDatabaseToDefault();
  };

  const handleConfirmArchiveAndClearLogs = async () => {
    setIsArchivingLogs(true);
    try {
      // 1. Download timestamped JSON archive of the scoped logs before clearing
      const scopedLogs =
        auditInstFilter === 'ALL'
          ? mergedAuditLogs
          : mergedAuditLogs.filter((l) => (l?.institution_id || 'inst-001') === auditInstFilter);

      const archivePayload = {
        exported_at: new Date().toISOString(),
        scope: auditInstFilter,
        exported_by: currentUserDetails?.name || 'Super Admin',
        count: scopedLogs.length,
        logs: scopedLogs,
      };
      const blob = new Blob([JSON.stringify(archivePayload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-logs-${auditInstFilter}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      // 2. Archive server-side audit logs (writes an immutable AUDIT_LOGS_ARCHIVED record)
      const res = await fetchWithAuthRetry('/api/audit-logs/archive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ institution_id: auditInstFilter }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        showToast(err?.error || 'সার্ভার অডিট লগ আর্কাইভ করতে ব্যর্থ হয়েছে।', 'error');
        return;
      }

      // 3. Clear matching local logs & refresh server logs so archive record is visible
      clearAuditLogs(auditInstFilter);
      await loadGlobalAuditLogs();
      setShowArchiveLogsModal(false);
      showToast('অডিট লগ JSON আর্কাইভ ডাউনলোড ও নিরাপদে ক্লিয়ার করা হয়েছে।', 'success');
    } catch {
      showToast('অডিট লগ আর্কাইভ করার সময় নেটওয়ার্ক ত্রুটি হয়েছে।', 'error');
    } finally {
      setIsArchivingLogs(false);
    }
  };

  const handleSaveSecurity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!updateSecuritySettings) return;

    const allowedIps = securityConfig.allowedIpsText
      .split(/[\n,]+/)
      .map((entry) => entry.trim())
      .filter(Boolean);

    if (securityConfig.strictIpLogin && allowedIps.length === 0) {
      showToast('Strict IP Whitelist চালু রাখতে অন্তত একটি বৈধ IP বা CIDR এন্ট্রি দিন।', 'error');
      return;
    }

    setIsSavingSecurity(true);
    try {
      const ok = await updateSecuritySettings({
        inactivity_timeout_minutes: Number(securityConfig.sessionTimeout) || 30,
        maintenance_mode: securityConfig.maintenanceMode,
        maintenance_message: securityConfig.maintenanceMessage.trim(),
        require_2fa: securityConfig.require2FA,
        strict_ip_whitelist: securityConfig.strictIpLogin,
        allowed_ips: allowedIps,
      });

      if (ok !== false) {
        securityDirtyRef.current = false;
        showToast('সিস্টেম সিকিউরিটি পলিসি সার্ভারে সফলভাবে আপডেট ও কার্যকর হয়েছে।', 'success');
      }
    } finally {
      setIsSavingSecurity(false);
    }
  };

  const handleCreateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateFormError(null);
    const check = validateNewInstitutionForm(newInstData, institutions);
    if (!check.ok) {
      setCreateFormError(check.error);
      showToast(check.error, 'error');
      return;
    }

    const { create_initial_admin, admin_username, admin_password, admin_email, ...instFields } = newInstData;
    const payload: any = { ...instFields };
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
        setNewInstData(createInitialInstitutionForm());
      } else {
        setCreateFormError(res?.error || 'নতুন প্রতিষ্ঠান তৈরি করা যায়নি।');
      }
    } finally {
      setIsCreatingInst(false);
    }
  };

  const archiveScopeLabel =
    auditInstFilter === 'ALL'
      ? 'সকল প্রতিষ্ঠান'
      : institutions.find((i) => i.id === auditInstFilter)?.name_bn || auditInstFilter;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white p-5 rounded-2xl border border-slate-700 shadow-md">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-amber-400" />
            <h2 className="text-xl font-bold">সুপার অ্যাডমিন প্ল্যাটফর্ম ও মাল্টি-টেন্যান্ট কন্ট্রোল</h2>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            এন্টারপ্রাইজ লাইসেন্সিং, লাইভ সার্ভার হেলথ, ডাটাবেজ ব্যাকআপ ও সার্ভার-এনফোর্সড সিকিউরিটি পলিসি
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন প্রতিষ্ঠান নিবন্ধন
          </button>
          <span className="px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-xl text-xs font-bold font-mono shadow-inner shadow-amber-900/50">
            ROOT ACCESS
          </span>
        </div>
      </div>

      {activeTab === 'dashboard' && (
        <SuperAdminDashboardTab
          institution={institution}
          institutions={institutions}
          allStudents={allStudents}
          allTeachers={allTeachers}
          allStaff={allStaff}
          invoicesCount={invoices.length}
          serverHealth={serverHealth}
          healthLoading={healthLoading}
          onRefreshHealth={refreshServerHealth}
          onExportBackup={handleExportBackup}
          onRequestReset={() => setShowResetModal(true)}
        />
      )}

      {activeTab === 'institutions' && (
        <SuperAdminInstitutionsTab
          institution={institution}
          institutions={institutions}
          allStudents={allStudents}
          allTeachers={allTeachers}
          allStaff={allStaff}
          getPublicLink={getPublicLink}
          copyPublicLink={copyPublicLink}
          switchInstitution={switchInstitution}
          updateInstitutionStatus={updateInstitutionStatus}
          setCurrentView={setCurrentView}
          onOpenCreateModal={() => setShowCreateModal(true)}
        />
      )}

      {activeTab === 'audit' && (
        <SuperAdminAuditTab
          auditLogs={mergedAuditLogs}
          filteredAuditLogs={filteredAuditLogs}
          institutions={institutions}
          auditInstFilter={auditInstFilter}
          setAuditInstFilter={setAuditInstFilter}
          auditSearch={auditSearch}
          setAuditSearch={setAuditSearch}
          loadingGlobalLogs={loadingGlobalLogs}
          onRefreshGlobalLogs={loadGlobalAuditLogs}
          onRequestArchiveLogs={() => setShowArchiveLogsModal(true)}
        />
      )}

      {activeTab === 'sms' && <SuperAdminMessagingHub showToast={showToast} />}

      {activeTab === 'security' && (
        <SuperAdminSecurityTab
          activeInstitutionName={institution?.name_bn}
          securityConfig={securityConfig}
          setSecurityConfig={setSecurityConfig}
          isSavingSecurity={isSavingSecurity}
          onSaveSecurity={handleSaveSecurity}
        />
      )}

      {/* Modal: Create Institution (available from any tab) */}
      <CreateInstitutionModal
        isOpen={showCreateModal}
        newInstData={newInstData}
        setNewInstData={setNewInstData}
        isSubmitting={isCreatingInst}
        formError={createFormError}
        onClose={() => {
          if (!isCreatingInst) {
            setShowCreateModal(false);
            setCreateFormError(null);
          }
        }}
        onSubmit={handleCreateInstitution}
      />

      {/* Typed Confirmation: Factory Reset */}
      <TypedConfirmModal
        isOpen={showResetModal}
        title="ফ্যাক্টরি রিসেট নিশ্চিত করুন"
        description="এটি ব্রাউজারের লোকাল ক্যাশ ও ডেমো ডাটা ডিফল্ট অবস্থায় ফিরিয়ে আনবে। এগিয়ে যাওয়ার আগে পূর্ণ ডাটাবেজ ব্যাকআপ ডাউনলোড করা দৃঢ়ভাবে সুপারিশ করা হচ্ছে।"
        confirmPhrase="RESET SYSTEM"
        confirmButtonLabel="ফ্যাক্টরি রিসেট সম্পন্ন করুন"
        variant="danger"
        warningBullets={[
          'লোকাল স্টোরেজে থাকা আন-সিঙ্কড পরিবর্তন মুছে যাবে।',
          'ডিফল্ট সিড ডাটা পুনরায় লোড হবে এবং পেজ রিলোড হতে পারে।',
        ]}
        onClose={() => setShowResetModal(false)}
        onConfirm={handleConfirmReset}
      />

      {/* Typed Confirmation: Archive & Clear Audit Logs */}
      <TypedConfirmModal
        isOpen={showArchiveLogsModal}
        title="অডিট লগ আর্কাইভ ও ক্লিয়ার"
        description={`"${archiveScopeLabel}" এর অডিট লগ প্রথমে JSON আকারে আপনার ডিভাইসে ডাউনলোড হবে এবং এরপর সার্ভার ও লোকাল লগ ক্লিয়ার করা হবে।`}
        confirmPhrase="ARCHIVE LOGS"
        confirmButtonLabel="আর্কাইভ ডাউনলোড ও ক্লিয়ার করুন"
        variant="warning"
        isProcessing={isArchivingLogs}
        warningBullets={[
          'ক্লিয়ার করার আগে স্বয়ংক্রিয়ভাবে একটি JSON আর্কাইভ ফাইল ডাউনলোড হবে।',
          'সার্ভারে একটি অপরিবর্তনীয় AUDIT_LOGS_ARCHIVED রেকর্ড সংরক্ষিত থাকবে।',
        ]}
        onClose={() => setShowArchiveLogsModal(false)}
        onConfirm={handleConfirmArchiveAndClearLogs}
      />
    </div>
  );
};

export default SuperAdminPortal;
