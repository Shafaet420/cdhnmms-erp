import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { ShieldAlert, Plus } from 'lucide-react';
import { createInitialInstitutionForm, exportFullTenantBackup } from './super-admin/superAdminHelpers';
import { SuperAdminDashboardTab } from './super-admin/SuperAdminDashboardTab';
import { SuperAdminInstitutionsTab } from './super-admin/SuperAdminInstitutionsTab';
import { CreateInstitutionModal } from './super-admin/CreateInstitutionModal';
import {
  SuperAdminAuditTab,
  SuperAdminSmsTab,
  SuperAdminSecurityTab,
} from './super-admin/SuperAdminAuditSmsSecurityTabs';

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
    smsGateways = [],
    updateSMSGateway,
    securitySettings,
    updateSecuritySettings,
  } = useERP();
  const { students, teachers, allStudents = [], allTeachers = [], allStaff = [] } = useAcademic();
  const { invoices } = useFinance();

  const isSuperAdmin = Boolean(
    currentUserDetails &&
      ((Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
        currentUserDetails.role === 'super_admin' ||
        (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin'))
  );

  const activeTab = superAdminTab || 'dashboard';
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newInstData, setNewInstData] = useState<Partial<any>>(createInitialInstitutionForm);

  const activeSmsGateway = smsGateways.find((g) => g.is_active_default) || smsGateways[0];
  const [smsConfig, setSmsConfigRaw] = useState({
    provider: activeSmsGateway?.provider || 'Greenweb',
    apiKey: activeSmsGateway?.api_key || '',
    senderId: activeSmsGateway?.sender_id || institution.phone || '',
    status: activeSmsGateway?.is_enabled === false ? 'inactive' : 'active',
  });
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);

  const [securityConfig, setSecurityConfigRaw] = useState({
    maintenanceMode: Boolean((securitySettings as any)?.maintenance_mode ?? false),
    strictIpLogin: Boolean((securitySettings as any)?.strict_ip_whitelist ?? false),
    require2FA: Boolean((securitySettings as any)?.require_2fa ?? false),
    sessionTimeout: String(securitySettings?.inactivity_timeout_minutes ?? 30),
  });

  const smsDirtyRef = useRef(false);
  const securityDirtyRef = useRef(false);
  const lastTenantIdRef = useRef(institution.id || '');

  const setSmsConfig: typeof setSmsConfigRaw = (updater) => {
    smsDirtyRef.current = true;
    setSmsConfigRaw(updater);
  };

  const setSecurityConfig: typeof setSecurityConfigRaw = (updater) => {
    securityDirtyRef.current = true;
    setSecurityConfigRaw(updater);
  };

  useEffect(() => {
    const switchedTenant = lastTenantIdRef.current !== (institution.id || '');
    if (switchedTenant) {
      lastTenantIdRef.current = institution.id || '';
      smsDirtyRef.current = false;
      securityDirtyRef.current = false;
    }

    if (switchedTenant || !smsDirtyRef.current) {
      setSmsConfigRaw({
        provider: activeSmsGateway?.provider || 'Greenweb',
        apiKey: activeSmsGateway?.api_key || '',
        senderId: activeSmsGateway?.sender_id || institution.phone || '',
        status: activeSmsGateway?.is_enabled === false ? 'inactive' : 'active',
      });
    }
  }, [institution.id, institution.phone, activeSmsGateway?.provider, activeSmsGateway?.api_key, activeSmsGateway?.sender_id, activeSmsGateway?.is_enabled]);

  useEffect(() => {
    if (!securityDirtyRef.current) {
      setSecurityConfigRaw({
        maintenanceMode: Boolean((securitySettings as any)?.maintenance_mode ?? false),
        strictIpLogin: Boolean((securitySettings as any)?.strict_ip_whitelist ?? false),
        require2FA: Boolean((securitySettings as any)?.require_2fa ?? false),
        sessionTimeout: String(securitySettings?.inactivity_timeout_minutes ?? 30),
      });
    }
  }, [
    institution.id,
    securitySettings?.inactivity_timeout_minutes,
    (securitySettings as any)?.maintenance_mode,
    (securitySettings as any)?.strict_ip_whitelist,
    (securitySettings as any)?.require_2fa,
  ]);

  // Global Audit Logs filter state
  const [auditInstFilter, setAuditInstFilter] = useState<string>('ALL');
  const [auditSearch, setAuditSearch] = useState<string>('');

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      const logInst = log.institution_id || 'inst-001';
      if (auditInstFilter !== 'ALL' && logInst !== auditInstFilter) {
        return false;
      }
      if (auditSearch.trim()) {
        const q = auditSearch.trim().toLowerCase();
        const matches =
          (log.details || '').toLowerCase().includes(q) ||
          (log.user_name || '').toLowerCase().includes(q) ||
          (log.module || '').toLowerCase().includes(q) ||
          (log.action_type || '').toLowerCase().includes(q) ||
          (log.target_id || '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [auditLogs, auditInstFilter, auditSearch]);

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
      auditLogs,
      showToast,
    });
  };

  const handleReset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      showToast('রিসেট নিশ্চিত করতে পুনরায় "নিশ্চিত রিসেট করুন" বাটনে ক্লিক করুন।', 'warning');
      return;
    }
    setConfirmReset(false);
    resetDatabaseToDefault();
  };

  const handleSaveSMSConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const targetProvider = smsConfig.provider || activeSmsGateway?.provider || 'Greenweb';
    if (updateSMSGateway) {
      updateSMSGateway(targetProvider as any, {
        api_key: smsConfig.apiKey,
        sender_id: smsConfig.senderId,
        is_enabled: smsConfig.status === 'active',
      });
    }
    smsDirtyRef.current = false;
    showToast('SMS Gateway কনফিগারেশন সফলভাবে সেভ করা হয়েছে।', 'success');
  };

  const handleSaveSecurity = (e: React.FormEvent) => {
    e.preventDefault();
    if (updateSecuritySettings) {
      updateSecuritySettings({
        inactivity_timeout_minutes: Number(securityConfig.sessionTimeout) || 30,
        ...({
          maintenance_mode: securityConfig.maintenanceMode,
          require_2fa: securityConfig.require2FA,
          strict_ip_whitelist: securityConfig.strictIpLogin,
        } as any),
      });
    }
    securityDirtyRef.current = false;
    showToast('সিস্টেম সিকিউরিটি পলিসি আপডেট করা হয়েছে।', 'success');
  };

  const handleClearLogs = () => {
    if (!confirmClearLogs) {
      setConfirmClearLogs(true);
      showToast('সব অডিট লগ মুছে ফেলতে পুনরায় বাটনে ক্লিক করে নিশ্চিত করুন।', 'warning');
      return;
    }
    setConfirmClearLogs(false);
    clearAuditLogs();
    showToast('অডিট লগসমূহ সফলভাবে মুছে ফেলা হয়েছে।', 'success');
  };

  const handleCreateInstitution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInstData.name_bn || !newInstData.category) {
      showToast('প্রতিষ্ঠানের নাম (বাংলা) এবং ক্যাটাগরি পূরণ করা আবশ্যক।', 'error');
      return;
    }
    createInstitution(newInstData);
    setShowCreateModal(false);
    setNewInstData(createInitialInstitutionForm());
  };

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
            এন্টারপ্রাইজ লাইসেন্সিং, সার্ভার হেলথ, ডাটাবেজ ব্যাকআপ ও সিকিউরিটি রুলস
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition-colors"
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
          confirmReset={confirmReset}
          setConfirmReset={setConfirmReset}
          onExportBackup={handleExportBackup}
          onReset={handleReset}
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
          auditLogs={auditLogs}
          filteredAuditLogs={filteredAuditLogs}
          institutions={institutions}
          auditInstFilter={auditInstFilter}
          setAuditInstFilter={setAuditInstFilter}
          auditSearch={auditSearch}
          setAuditSearch={setAuditSearch}
          confirmClearLogs={confirmClearLogs}
          setConfirmClearLogs={setConfirmClearLogs}
          onClearLogs={handleClearLogs}
        />
      )}

      {activeTab === 'sms' && (
        <SuperAdminSmsTab
          smsGateways={smsGateways}
          smsConfig={smsConfig}
          setSmsConfig={setSmsConfig}
          onSaveSMSConfig={handleSaveSMSConfig}
        />
      )}

      {activeTab === 'security' && (
        <SuperAdminSecurityTab
          securityConfig={securityConfig}
          setSecurityConfig={setSecurityConfig}
          onSaveSecurity={handleSaveSecurity}
        />
      )}

      {/* Modal: Create Institution (available from any tab) */}
      <CreateInstitutionModal
        isOpen={showCreateModal}
        newInstData={newInstData}
        setNewInstData={setNewInstData}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateInstitution}
      />
    </div>
  );
};

export default SuperAdminPortal;
