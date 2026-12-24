import React, { createContext, useContext, useEffect, useMemo, useCallback } from 'react';
import { safeStorage } from '../utils/safeStorage';
import {
  initialInstitution,
  initialInstitutions,
  initialWebsiteConfig,
  initialIssuedDocuments,
  initialNotices,
  initialNewsEvents,
  initialDownloads,
  initialGallery,
  initialVideoGallery,
  initialAuditLogs,
  initialSMSQueue,
} from '../mock/initialData';
import { isDemoSeedEnabled } from '../utils/seedPolicy';
import { ERPContextType } from './modules/types';
import { useUINavigationModule } from './modules/useUINavigationModule';
import { useTenantState, useTenantActions } from './modules/useTenantModule';
import { useAuthBaseState, useAuthSecurityModule } from './modules/useAuthSecurityModule';
import { useAuditRecoveryModule } from './modules/useAuditRecoveryModule';
import { useCommunicationGatewayModule } from './modules/useCommunicationGatewayModule';
import {
  useCMSWebsiteModule,
  getInitialWebsiteConfigForInstitution,
} from './modules/useCMSWebsiteModule';

export { getInitialWebsiteConfigForInstitution };
export type { ERPContextType };

// ============================================================================
// Granular Domain Sub-Contexts (Modular Context Architecture)
// ============================================================================
export type UINavigationContextType = ReturnType<typeof useUINavigationModule>;
export type TenantInstitutionContextType = Omit<ReturnType<typeof useTenantState>, 'institutions'> &
  ReturnType<typeof useTenantActions> & {
    institutions: ReturnType<typeof useTenantActions>['accessibleInstitutions'];
  };
export type AuthSecurityContextType = ReturnType<typeof useAuthBaseState> &
  ReturnType<typeof useAuthSecurityModule>;
export type SystemAuditRecoveryContextType = ReturnType<typeof useAuditRecoveryModule> & {
  resetToDefaults: () => void;
  resetDatabaseToDefault: () => void;
};
export type CommunicationGatewayContextType = ReturnType<typeof useCommunicationGatewayModule>;
export type CMSWebsiteContextType = ReturnType<typeof useCMSWebsiteModule>;

const UINavigationContext = createContext<UINavigationContextType | undefined>(undefined);
const TenantInstitutionContext = createContext<TenantInstitutionContextType | undefined>(undefined);
const AuthSecurityContext = createContext<AuthSecurityContextType | undefined>(undefined);
const SystemAuditRecoveryContext = createContext<SystemAuditRecoveryContextType | undefined>(undefined);
const CommunicationGatewayContext = createContext<CommunicationGatewayContextType | undefined>(undefined);
const CMSWebsiteContext = createContext<CMSWebsiteContextType | undefined>(undefined);

// Unified Facade Context (100% backward-compatible with all existing pages & components)
const ERPContext = createContext<ERPContextType | undefined>(undefined);

export const ERPProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // 1. UI, Theme, Language, Portal Tabs & Toast Module
  const uiModule = useUINavigationModule();
  const {
    currentLanguage,
    setCurrentLanguage,
    themeMode,
    toggleThemeMode,
    currentView,
    setCurrentView,
    selectedStudentId,
    setSelectedStudentId,
    isSidebarOpen,
    setIsSidebarOpen,
    toggleSidebar,
    teacherPortalTab,
    setTeacherPortalTab,
    studentPortalTab,
    setStudentPortalTab,
    superAdminTab,
    setSuperAdminTab,
    navigateToTeacherTab,
    navigateToStudentTab,
    navigateToSuperAdminTab,
    toast,
    showToast,
  } = uiModule;

  // 2. Multi-Tenant Core State & Domain Detection
  const tenantState = useTenantState({ showToast });
  const {
    institutions,
    setInstitutions,
    institution,
    setInstitution,
    activeInstitutionId,
    setActiveInstitutionId,
    isTenantHydrated,
    setIsTenantHydrated,
    simulatedDomain,
    setSimulatedDomain,
    isDomainBound,
    currentDomain,
    currentSubdomain,
    platformDomainConfig,
    setPlatformDomainConfig,
    setServerDomainBound,
    applyServerInstitutionUpdate,
    getPublicLink,
    getDomainLink,
    copyPublicLink,
    filterByTenant,
    createFirebaseTenantQuery,
  } = tenantState;

  // 3. Authentication & Security Base State
  const authState = useAuthBaseState({ showToast });
  const {
    currentUserDetails,
    setCurrentUserDetailsState,
    setCurrentUserDetails,
    currentUserRole,
    setCurrentUserRoleState,
    currentUserRoles,
    setCurrentUserRoles,
    isSuperAdminUser,
    securitySettings,
    setSecuritySettings,
    updateSecuritySettings,
  } = authState;

  // 4. Audit Logs, Recycle Bin, Issued Documents, Offline Sync, PWA & Disaster Recovery Module
  const auditRecoveryModule = useAuditRecoveryModule({
    activeInstitutionId,
    institution,
    setInstitution,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    isSuperAdminUser,
    securitySettings,
    setSecuritySettings,
    showToast,
  });
  const {
    auditLogs,
    setAuditLogs,
    addAuditLog,
    clearAuditLogs,
    verifyAuditIntegrity,
    recycleBin,
    moveToRecycleBin,
    restoreFromRecycleBin,
    permanentDeleteFromRecycleBin,
    emptyRecycleBin,
    databaseSnapshots,
    createDatabaseSnapshot,
    downloadEncryptedBackup,
    restoreFromSnapshotPackage,
    setAllIssuedDocuments,
    issuedDocuments,
    issueDocument,
    issueDocumentsBatch,
    deleteDocument,
    revokeDocument,
    isOnline,
    isSimulatedOffline,
    toggleSimulatedOffline,
    offlineSyncQueue,
    setOfflineSyncQueue,
    syncOfflineQueue,
    clearOfflineQueue,
    lastSyncedAt,
    isPWAInstallable,
    promptPWAInstall,
  } = auditRecoveryModule;

  // 5. Communication, SMS, Payment Gateways, Portal Notifications & Biometric Audio Module
  const commModule = useCommunicationGatewayModule({
    activeInstitutionId,
    institution,
    institutions,
    isSuperAdminUser,
    currentUserRole,
    currentUserId: currentUserDetails?.id,
    addAuditLog,
    showToast,
  });
  const {
    smsQueue,
    smsLogs,
    setSmsQueue,
    sendSMSNotification,
    dispatchServerSMS,
    dispatchServerSMSBatch,
    tenantMessagingSummary,
    isMessagingQuotaLoading,
    refreshMessagingQuota,
    applyQuotaUpdate,
    allPaymentGateways,
    setAllPaymentGateways,
    paymentGateways,
    smsGateways,
    getInstitutionPaymentGateways,
    getInstitutionSmsGateways,
    updatePaymentGateway,
    updateSMSGateway,
    setActiveSMSGateway,
    testSMSGatewayConnection,
    portalNotifications,
    addPortalNotification,
    markPortalNotificationAsRead,
    markAllPortalNotificationsAsRead,
    clearPortalNotifications,
    playBiometricBeep,
  } = commModule;

  // 6. CMS, Website Config, Universal Notices, News/Events, Gallery, Videos & Downloads Module
  const cmsModule = useCMSWebsiteModule({
    activeInstitutionId,
    institution,
    institutions,
    isOnline,
    currentUserRole,
    currentUserRoles,
    addAuditLog,
    moveToRecycleBin,
    showToast,
    addPortalNotification,
    sendSMSNotification,
    setOfflineSyncQueue,
  });
  const {
    setAllWebsiteConfigs,
    websiteConfig,
    updateWebsiteConfig,
    publicStats,
    setAllNotices,
    notices,
    addNotice,
    updateNotice,
    deleteNotice,
    setAllNewsEvents,
    newsEvents,
    addNewsEvent,
    updateNewsEvent,
    deleteNewsEvent,
    setAllDownloads,
    downloads,
    addDownload,
    updateDownload,
    deleteDownload,
    setAllGalleryAlbums,
    galleryAlbums,
    addGalleryAlbum,
    updateGalleryAlbum,
    deleteGalleryAlbum,
    setAllVideoGallery,
    videoGallery,
    addVideoItem,
    updateVideoItem,
    deleteVideoItem,
  } = cmsModule;

  // Keep websiteConfig state synced when a disaster recovery snapshot is restored
  useEffect(() => {
    const handleDatabaseRestored = (e: Event) => {
      const payload = (e as CustomEvent)?.detail;
      if (payload?.websiteConfig) {
        const targetInstId = payload?.institution?.id || activeInstitutionId || institution.id || 'inst-001';
        setAllWebsiteConfigs((prev) => {
          const next = { ...prev, [targetInstId]: payload.websiteConfig };
          safeStorage.setJSON('cdhnms_all_website_configs', next);
          return next;
        });
      }
    };
    window.addEventListener('cdhnms_database_restored', handleDatabaseRestored);
    return () => window.removeEventListener('cdhnms_database_restored', handleDatabaseRestored);
  }, [activeInstitutionId, institution.id, setAllWebsiteConfigs]);

  // 7. Multi-Tenant Actions, API Sync & URL Hash Routing
  const tenantActions = useTenantActions({
    institutions,
    setInstitutions,
    institution,
    setInstitution,
    activeInstitutionId,
    setActiveInstitutionId,
    setIsTenantHydrated,
    isDomainBound,
    simulatedDomain,
    setPlatformDomainConfig,
    setServerDomainBound,
    currentUserRole,
    currentUserRoles,
    currentUserDetails,
    isSuperAdminUser,
    setCurrentView,
    showToast,
    addAuditLog,
    setAllWebsiteConfigs,
    setAllPaymentGateways,
  });
  const {
    accessibleInstitutions,
    updateInstitution,
    updateInstitutionConfig,
    switchInstitution,
    createInstitution,
    updateInstitutionStatus,
  } = tenantActions;

  // 8. Authentication Actions, RBAC, Password Sync, Custom Users & Session Timers
  const authModule = useAuthSecurityModule({
    currentUserDetails,
    setCurrentUserDetailsState,
    setCurrentUserDetails,
    currentUserRole,
    setCurrentUserRoleState,
    currentUserRoles,
    setCurrentUserRoles,
    isSuperAdminUser,
    securitySettings,
    activeInstitutionId,
    institution,
    institutions,
    setInstitution,
    setActiveInstitutionId,
    setCurrentView,
    setSelectedStudentId,
    addAuditLog,
    moveToRecycleBin,
    isOnline,
    showToast,
  });
  const {
    setCurrentUserRole,
    hasRole,
    hasPermission,
    userPasswords,
    checkPassword,
    changePassword,
    resetUserPassword,
    batchResetPasswords,
    customUsers,
    addCustomUser,
    updateCustomUser,
    deleteCustomUser,
    revokeEntityLoginAccess,
    isIdleWarningOpen,
    idleSecondsRemaining,
    resetInactivityTimer,
    isConcurrentSessionModalOpen,
    dismissConcurrentSessionModal,
    currentSessionId,
    login,
    logout,
  } = authModule;

  // 9. Factory Reset Orchestration across all modules (Super Admin only)
  const resetToDefaults = useCallback(() => {
    if (!isSuperAdminUser) {
      showToast('ফ্যাক্টরি রিসেট করার অনুমতি শুধুমাত্র সুপার অ্যাডমিনের রয়েছে।', 'error');
      return;
    }
    if (!isDemoSeedEnabled()) {
      showToast('প্রোডাকশন মোডে ডেমো ডাটা দিয়ে ফ্যাক্টরি রিসেট বন্ধ রাখা হয়েছে। নিরাপদ পুনরুদ্ধারের জন্য ব্যাকআপ স্ন্যাপশট ব্যবহার করুন।', 'warning');
      return;
    }
    addAuditLog('OVERRIDE', 'SYSTEM_CORE', 'FACTORY_RESET', 'সিস্টেমের সকল ডেটা ফ্যাক্টরি সেটিংসে রিসেট করা হয়েছে।', {
      severity: 'critical',
      compliance_tag: 'FACTORY_RESET_DISASTER_RECOVERY',
    });
    showToast('সিস্টেমের সকল ডেটা ফ্যাক্টরি সেটিংসে রিসেট করা হয়েছে।', 'info');
    setInstitutions(initialInstitutions);
    setInstitution(initialInstitution);
    setActiveInstitutionId('inst-001');
    const resetConfigs: Record<string, any> = { 'inst-001': initialWebsiteConfig };
    for (const inst of initialInstitutions) {
      if (inst.id !== 'inst-001') {
        resetConfigs[inst.id] = getInitialWebsiteConfigForInstitution(inst);
      }
    }
    setAllWebsiteConfigs(resetConfigs);
    setAllIssuedDocuments(initialIssuedDocuments);
    setAllNotices(initialNotices);
    setAllNewsEvents(initialNewsEvents);
    setAllGalleryAlbums(initialGallery);
    setAllVideoGallery(initialVideoGallery);
    setAllDownloads(initialDownloads);
    setAuditLogs(initialAuditLogs);
    setSmsQueue(initialSMSQueue);
    safeStorage.clear();
    setTimeout(() => {
      window.location.reload();
    }, 150);
  }, [
    isSuperAdminUser,
    addAuditLog,
    showToast,
    setInstitutions,
    setInstitution,
    setActiveInstitutionId,
    setAllWebsiteConfigs,
    setAllIssuedDocuments,
    setAllNotices,
    setAllNewsEvents,
    setAllGalleryAlbums,
    setAllVideoGallery,
    setAllDownloads,
    setAuditLogs,
    setSmsQueue,
  ]);

  const resetDatabaseToDefault = useCallback(() => {
    resetToDefaults();
  }, [resetToDefaults]);

  // Sub-Context Values
  const tenantContextValue = useMemo<TenantInstitutionContextType>(
    () => ({
      ...tenantState,
      ...tenantActions,
      institutions: accessibleInstitutions,
    }),
    [tenantState, tenantActions, accessibleInstitutions]
  );

  const authSecurityContextValue = useMemo<AuthSecurityContextType>(
    () => ({
      ...authState,
      ...authModule,
    }),
    [authState, authModule]
  );

  const systemAuditRecoveryContextValue = useMemo<SystemAuditRecoveryContextType>(
    () => ({
      ...auditRecoveryModule,
      resetToDefaults,
      resetDatabaseToDefault,
    }),
    [auditRecoveryModule, resetToDefaults, resetDatabaseToDefault]
  );

  // Unified Facade Value for `useERP()`
  const facadeValue = useMemo<ERPContextType>(
    () => ({
      institution,
      institutions: accessibleInstitutions,
      activeInstitutionId,
      isTenantHydrated,
      getPublicLink,
      getDomainLink,
      copyPublicLink,
      switchInstitution,
      isDomainBound,
      currentDomain,
      currentSubdomain,
      simulatedDomain,
      setSimulatedDomain,
      platformDomainConfig,
      applyServerInstitutionUpdate,
      filterByTenant,
      createFirebaseTenantQuery,
      recycleBin,
      moveToRecycleBin,
      restoreFromRecycleBin,
      permanentDeleteFromRecycleBin,
      emptyRecycleBin,
      securitySettings,
      updateSecuritySettings,
      isIdleWarningOpen,
      idleSecondsRemaining,
      resetInactivityTimer,
      isConcurrentSessionModalOpen,
      dismissConcurrentSessionModal,
      currentSessionId,
      databaseSnapshots,
      createDatabaseSnapshot,
      downloadEncryptedBackup,
      restoreFromSnapshotPackage,
      verifyAuditIntegrity,
      createInstitution,
      updateInstitutionStatus,
      updateInstitution,
      updateInstitutionConfig,
      websiteConfig,
      updateWebsiteConfig,
      publicStats,
      isSidebarOpen,
      setIsSidebarOpen,
      toggleSidebar,
      currentUserRole,
      setCurrentUserRole,
      currentUserRoles,
      setCurrentUserRoles,
      hasRole,
      hasPermission,
      isSuperAdminUser,
      currentUserDetails,
      setCurrentUserDetails,
      changePassword,
      login,
      logout,
      checkPassword,
      userPasswords,
      resetUserPassword,
      batchResetPasswords,
      customUsers,
      addCustomUser,
      updateCustomUser,
      deleteCustomUser,
      revokeEntityLoginAccess,
      currentLanguage,
      setCurrentLanguage,
      themeMode,
      toggleThemeMode,
      currentView,
      setCurrentView,
      selectedStudentId,
      setSelectedStudentId,
      teacherPortalTab,
      setTeacherPortalTab,
      studentPortalTab,
      setStudentPortalTab,
      superAdminTab,
      setSuperAdminTab,
      navigateToTeacherTab,
      navigateToStudentTab,
      navigateToSuperAdminTab,
      issuedDocuments,
      notices,
      newsEvents,
      downloads,
      galleryAlbums,
      videoGallery,
      auditLogs,
      smsQueue,
      smsLogs,
      toast,
      showToast,
      portalNotifications,
      addPortalNotification,
      markPortalNotificationAsRead,
      markAllPortalNotificationsAsRead,
      clearPortalNotifications,
      playBiometricBeep,
      isOnline,
      isSimulatedOffline,
      toggleSimulatedOffline,
      offlineSyncQueue,
      setOfflineSyncQueue,
      syncOfflineQueue,
      clearOfflineQueue,
      lastSyncedAt,
      isPWAInstallable,
      promptPWAInstall,
      issueDocument,
      issueDocumentsBatch,
      deleteDocument,
      revokeDocument,
      addNotice,
      updateNotice,
      deleteNotice,
      addNewsEvent,
      updateNewsEvent,
      deleteNewsEvent,
      addGalleryAlbum,
      updateGalleryAlbum,
      deleteGalleryAlbum,
      addVideoItem,
      updateVideoItem,
      deleteVideoItem,
      addDownload,
      updateDownload,
      deleteDownload,
      sendSMSNotification,
      dispatchServerSMS,
      dispatchServerSMSBatch,
      tenantMessagingSummary,
      isMessagingQuotaLoading,
      refreshMessagingQuota,
      applyQuotaUpdate,
      addAuditLog,
      clearAuditLogs,
      resetToDefaults,
      resetDatabaseToDefault,
      allPaymentGateways,
      paymentGateways,
      smsGateways,
      getInstitutionPaymentGateways,
      getInstitutionSmsGateways,
      updatePaymentGateway,
      updateSMSGateway,
      setActiveSMSGateway,
      testSMSGatewayConnection,
    }),
    [
      uiModule,
      tenantContextValue,
      authSecurityContextValue,
      systemAuditRecoveryContextValue,
      commModule,
      cmsModule,
    ]
  );

  return (
    <UINavigationContext.Provider value={uiModule}>
      <TenantInstitutionContext.Provider value={tenantContextValue}>
        <AuthSecurityContext.Provider value={authSecurityContextValue}>
          <SystemAuditRecoveryContext.Provider value={systemAuditRecoveryContextValue}>
            <CommunicationGatewayContext.Provider value={commModule}>
              <CMSWebsiteContext.Provider value={cmsModule}>
                <ERPContext.Provider value={facadeValue}>{children}</ERPContext.Provider>
              </CMSWebsiteContext.Provider>
            </CommunicationGatewayContext.Provider>
          </SystemAuditRecoveryContext.Provider>
        </AuthSecurityContext.Provider>
      </TenantInstitutionContext.Provider>
    </UINavigationContext.Provider>
  );
};

// ============================================================================
// Unified Facade Hook (100% Backward Compatible)
// ============================================================================
export const useERP = () => {
  const context = useContext(ERPContext);
  if (!context) {
    throw new Error('useERP must be used within an ERPProvider');
  }
  return context;
};

// ============================================================================
// Granular Modular Domain Hooks (For Domain-Scoped Consumption)
// ============================================================================
export const useUINavigation = () => {
  const context = useContext(UINavigationContext);
  if (!context) {
    throw new Error('useUINavigation must be used within an ERPProvider');
  }
  return context;
};

export const useTenantInstitution = () => {
  const context = useContext(TenantInstitutionContext);
  if (!context) {
    throw new Error('useTenantInstitution must be used within an ERPProvider');
  }
  return context;
};

export const useAuthSecurity = () => {
  const context = useContext(AuthSecurityContext);
  if (!context) {
    throw new Error('useAuthSecurity must be used within an ERPProvider');
  }
  return context;
};

export const useSystemAuditRecovery = () => {
  const context = useContext(SystemAuditRecoveryContext);
  if (!context) {
    throw new Error('useSystemAuditRecovery must be used within an ERPProvider');
  }
  return context;
};

export const useCommunicationGateway = () => {
  const context = useContext(CommunicationGatewayContext);
  if (!context) {
    throw new Error('useCommunicationGateway must be used within an ERPProvider');
  }
  return context;
};

export const useCMSWebsite = () => {
  const context = useContext(CMSWebsiteContext);
  if (!context) {
    throw new Error('useCMSWebsite must be used within an ERPProvider');
  }
  return context;
};
