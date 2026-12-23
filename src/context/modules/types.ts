import React from 'react';
import {
  Institution,
  User,
  UserRole,
  IssuedDocument,
  CMSNotice,
  CMSNewsEvent,
  CMSDownloadItem,
  CMSGalleryAlbum,
  CMSVideoItem,
  AuditLog,
  SMSQueueItem,
  Language,
  ThemeMode,
  LogSeverity,
  WebsiteConfig,
  OfflineSyncQueueItem,
  PortalNotification,
  PaymentGatewayConfig,
  SMSGatewayConfig,
  RecycleBinItem,
  InstitutionSecuritySettings,
  DatabaseSnapshot,
  PlatformDomainConfig,
  InstitutionMessagingQuota,
  TenantMessagingSummary,
} from '../../types';

export type TeacherPortalTab =
  | 'profile'
  | 'routine'
  | 'diary'
  | 'id_card'
  | 'performance'
  | 'attendance'
  | 'documents'
  | 'payroll'
  | 'messages'
  | 'notices';

export type StudentPortalTab =
  | 'diary'
  | 'profile'
  | 'routine'
  | 'attendance'
  | 'results'
  | 'admit_card'
  | 'fees'
  | 'id_card'
  | 'documents'
  | 'notices'
  | 'performance'
  | 'messages';

export type SuperAdminTab = 'dashboard' | 'institutions' | 'audit' | 'sms' | 'security';

export type ToastMessage = {
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
} | null;

export type AddAuditLogFn = (
  action_type: AuditLog['action_type'],
  module: string,
  target_id: string,
  details: string,
  extra?: {
    severity?: LogSeverity;
    user_name?: string;
    user_role?: UserRole;
    previous_state?: string;
    new_state?: string;
    compliance_tag?: string;
    browser_device?: string;
    institution_id?: string;
    ip_address?: string;
  }
) => AuditLog | void;

export interface ERPContextType {
  institution: Institution;
  institutions: Institution[];
  activeInstitutionId: string;
  isTenantHydrated: boolean;
  getPublicLink: (instId?: string) => string;
  getDomainLink?: (instId?: string) => string;
  copyPublicLink: (instId?: string) => void;
  switchInstitution: (id: string) => void;
  isDomainBound: boolean;
  currentDomain: string;
  currentSubdomain: string | null;
  simulatedDomain: string | null;
  setSimulatedDomain: (domain: string | null) => void;
  platformDomainConfig: PlatformDomainConfig;
  applyServerInstitutionUpdate: (updatedInst: Institution) => void;
  filterByTenant: <T extends { institution_id?: string; institutionId?: any }>(items: T[]) => T[];
  createFirebaseTenantQuery: (collectionName: string) => any;

  // Recycle Bin & Soft-Delete Recovery
  recycleBin: RecycleBinItem[];
  moveToRecycleBin: (item: {
    item_type: 'student' | 'teacher' | 'staff' | 'transaction' | 'invoice' | 'notice' | 'exam' | string;
    item_id: string;
    item_name: string;
    item_subtext?: string;
    item_data: any;
    institution_id?: string;
    reason?: string;
    silent?: boolean;
  }) => void;
  restoreFromRecycleBin: (id: string) => boolean;
  permanentDeleteFromRecycleBin: (id: string) => void;
  emptyRecycleBin: () => void;

  // Session Inactivity & Concurrency Controls
  securitySettings: InstitutionSecuritySettings;
  updateSecuritySettings: (settings: Partial<InstitutionSecuritySettings>) => Promise<boolean> | void;
  isIdleWarningOpen: boolean;
  idleSecondsRemaining: number;
  resetInactivityTimer: () => void;
  isConcurrentSessionModalOpen: boolean;
  dismissConcurrentSessionModal: () => void;
  currentSessionId: string | null;

  // Disaster Recovery & Database Snapshots
  databaseSnapshots: DatabaseSnapshot[];
  createDatabaseSnapshot: (notes?: string) => DatabaseSnapshot;
  downloadEncryptedBackup: () => void;
  restoreFromSnapshotPackage: (snapshotPackage: any) => Promise<{ success: boolean; message: string }>;
  verifyAuditIntegrity: () => { isValid: boolean; brokenIndex: number; totalChecked: number; message: string };

  createInstitution: (
    newInst: Partial<Institution> & {
      initial_admin?: {
        username: string;
        password: string;
        name?: string;
        email?: string;
        mobile?: string;
      };
    }
  ) => Promise<{
    ok: boolean;
    institution?: Institution;
    provisionedAdmin?: {
      id: string;
      username: string;
      name: string;
      email?: string;
      mobile?: string;
      role: 'institution_admin';
      institution_id: string;
    };
    error?: string;
  }>;
  updateInstitutionStatus: (id: string, status: 'active' | 'suspended') => Promise<boolean> | void;
  updateInstitution: (updated: Partial<Institution>) => Promise<boolean>;
  updateInstitutionConfig: (updated: Partial<Institution>) => Promise<boolean>;
  websiteConfig: WebsiteConfig;
  updateWebsiteConfig: (updated: Partial<WebsiteConfig>, options?: { silent?: boolean }) => Promise<boolean> | void;
  publicStats?: {
    totalStudents: number;
    activeTeachers: number;
    publishedExamPassRate: number | null;
    evaluatedStudentsCount: number;
  } | null;
  isSidebarOpen: boolean;
  setIsSidebarOpen: React.Dispatch<React.SetStateAction<boolean>>;
  toggleSidebar: () => void;
  currentUserRole: UserRole;
  setCurrentUserRole: (role: UserRole) => void;
  currentUserRoles: UserRole[];
  setCurrentUserRoles: React.Dispatch<React.SetStateAction<UserRole[]>>;
  hasRole: (role: UserRole | string) => boolean;
  hasPermission: (permissionKey: string) => boolean;
  isSuperAdminUser?: boolean;
  currentUserDetails: {
    id: string;
    name: string;
    type: 'admin' | 'student' | 'teacher' | 'staff';
    role?: UserRole;
    roles?: UserRole[];
    permissions?: string[];
    institution_id?: string;
    mobile?: string;
  } | null;
  setCurrentUserDetails: (details: any) => void;
  changePassword: (oldPass: string, newPass: string) => Promise<boolean>;
  login: (
    userId: string,
    inputPass: string,
    students?: any[],
    teachers?: any[],
    staffList?: any[],
    selection?: { selectionToken: string; selectedAccountKey: string }
  ) => Promise<{
    success: boolean;
    message: string;
    requiresAccountSelection?: boolean;
    selectionToken?: string;
    accounts?: Array<{
      key: string;
      displayId: string;
      name: string;
      role: string;
      roleLabelBn: string;
      subtitle: string;
      accountType: string;
    }>;
  }>;
  logout: () => void;
  checkPassword: (userId: string, inputPass: string, defaultPass: string, altId?: string) => boolean;
  userPasswords: Record<string, string>;
  resetUserPassword: (
    userId: string,
    newPass: string,
    opts?: { silent?: boolean; institutionId?: string; displayId?: string; email?: string }
  ) => Promise<boolean>;
  batchResetPasswords: (records: Record<string, string>, institutionId?: string) => Promise<boolean>;
  customUsers: User[];
  addCustomUser: (user: Omit<User, 'id' | 'created_at'> & { initialPassword?: string }) => User;
  updateCustomUser: (id: string, updated: Partial<User>) => void;
  deleteCustomUser: (id: string, reason?: string) => Promise<boolean> | boolean;
  revokeEntityLoginAccess: (params: {
    entityType: 'student' | 'teacher' | 'staff';
    id: string;
    displayId?: string;
    name: string;
    mobile?: string;
    email?: string;
    institution_id?: string;
    reason?: string;
  }) => Promise<boolean>;
  currentLanguage: Language;
  setCurrentLanguage: (lang: Language) => void;
  themeMode: ThemeMode;
  toggleThemeMode: () => void;
  currentView: string;
  setCurrentView: (view: string) => void;
  selectedStudentId: string | null;
  setSelectedStudentId: (id: string | null) => void;
  teacherPortalTab: TeacherPortalTab;
  setTeacherPortalTab: (tab: TeacherPortalTab) => void;
  studentPortalTab: StudentPortalTab;
  setStudentPortalTab: (tab: StudentPortalTab) => void;
  superAdminTab: SuperAdminTab;
  setSuperAdminTab: (tab: SuperAdminTab) => void;
  navigateToTeacherTab: (tab: TeacherPortalTab) => void;
  navigateToStudentTab: (tab: StudentPortalTab) => void;
  navigateToSuperAdminTab: (tab: SuperAdminTab) => void;

  // Data lists
  issuedDocuments: IssuedDocument[];
  notices: CMSNotice[];
  newsEvents: CMSNewsEvent[];
  downloads: CMSDownloadItem[];
  galleryAlbums: CMSGalleryAlbum[];
  videoGallery: CMSVideoItem[];
  auditLogs: AuditLog[];
  smsQueue: SMSQueueItem[];
  smsLogs: SMSQueueItem[];

  // Notification toasts
  toast: ToastMessage;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;

  // Real-time Portal Notifications & Biometric Audio
  portalNotifications: PortalNotification[];
  addPortalNotification: (notif: Omit<PortalNotification, 'id' | 'timestamp' | 'is_read'>) => PortalNotification;
  markPortalNotificationAsRead: (id: string) => void;
  markAllPortalNotificationsAsRead: () => void;
  clearPortalNotifications: () => void;
  playBiometricBeep: (type?: 'success' | 'alert') => void;

  // Offline & PWA capabilities
  isOnline: boolean;
  isSimulatedOffline: boolean;
  toggleSimulatedOffline: () => void;
  offlineSyncQueue: OfflineSyncQueueItem[];
  setOfflineSyncQueue: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
  syncOfflineQueue: (forceOnline?: boolean) => Promise<{ syncedCount: number; failedCount: number }>;
  clearOfflineQueue: () => void;
  lastSyncedAt: string;
  isPWAInstallable: boolean;
  promptPWAInstall: () => Promise<boolean>;

  issueDocument: (
    doc: Partial<IssuedDocument> & { recipient_id: string; recipient_name: string; document_type: any }
  ) => Promise<{ success: boolean; document?: IssuedDocument; error?: string }>;
  issueDocumentsBatch: (
    docs: Array<Partial<IssuedDocument> & { recipient_id: string; recipient_name: string; document_type: any }>
  ) => Promise<{ success: boolean; count: number; error?: string }>;
  deleteDocument: (id: string) => Promise<{ success: boolean; error?: string }>;
  revokeDocument: (id: string, reason?: string) => Promise<{ success: boolean; error?: string }>;

  addNotice: (notice: Omit<CMSNotice, 'id'>) => void;
  updateNotice: (id: string, updated: Partial<CMSNotice>) => void;
  deleteNotice: (id: string) => void;

  addNewsEvent: (item: Omit<CMSNewsEvent, 'id'>) => void;
  updateNewsEvent: (id: string, updated: Partial<CMSNewsEvent>) => void;
  deleteNewsEvent: (id: string) => void;

  addGalleryAlbum: (album: Omit<CMSGalleryAlbum, 'id'>) => void;
  updateGalleryAlbum: (id: string, updated: Partial<CMSGalleryAlbum>) => void;
  deleteGalleryAlbum: (id: string) => void;

  addVideoItem: (video: Omit<CMSVideoItem, 'id'>) => void;
  updateVideoItem: (id: string, updated: Partial<CMSVideoItem>) => void;
  deleteVideoItem: (id: string) => void;

  addDownload: (item: Omit<CMSDownloadItem, 'id' | 'upload_date' | 'download_count'>) => void;
  updateDownload: (id: string, updated: Partial<CMSDownloadItem>) => void;
  deleteDownload: (id: string) => void;

  sendSMSNotification: (
    recipientMobile: string,
    nameOrMessage: string,
    templateType?: any,
    message?: string,
    options?: { institution_id?: string; silent?: boolean }
  ) => Promise<{
    success: boolean;
    error?: string;
    code?: string;
    units_used?: number;
    mode?: 'live_master_api' | 'central_sandbox';
    quota?: InstitutionMessagingQuota;
  }> | void;
  dispatchServerSMS: (params: {
    to: string;
    recipient_name?: string;
    template_type?: SMSQueueItem['template_type'];
    message: string;
    silent?: boolean;
    institution_id?: string;
  }) => Promise<{
    success: boolean;
    error?: string;
    code?: string;
    units_used?: number;
    mode?: 'live_master_api' | 'central_sandbox';
    quota?: InstitutionMessagingQuota;
  }>;
  dispatchServerSMSBatch: (params: {
    items: Array<{
      to: string;
      recipient_name?: string;
      template_type?: SMSQueueItem['template_type'];
      message: string;
    }>;
    silent?: boolean;
    institution_id?: string;
  }) => Promise<{
    success: boolean;
    sent_count: number;
    failed_count: number;
    units_used: number;
    mode?: 'live_master_api' | 'central_sandbox';
    error?: string;
    code?: string;
    quota?: InstitutionMessagingQuota;
  }>;
  tenantMessagingSummary: TenantMessagingSummary | null;
  isMessagingQuotaLoading: boolean;
  refreshMessagingQuota: (targetInstId?: string) => Promise<TenantMessagingSummary | null>;
  applyQuotaUpdate: (quota: InstitutionMessagingQuota, targetInstId?: string) => void;

  addAuditLog: AddAuditLogFn;
  clearAuditLogs: (targetInstId?: string) => void;
  resetToDefaults: () => void;
  resetDatabaseToDefault: () => void;

  // Gateways (Feature 7 & Multi-Institution Payment Isolation)
  allPaymentGateways: PaymentGatewayConfig[];
  paymentGateways: PaymentGatewayConfig[];
  smsGateways: SMSGatewayConfig[];
  getInstitutionPaymentGateways: (institutionId?: string) => PaymentGatewayConfig[];
  getInstitutionSmsGateways?: (institutionId?: string) => SMSGatewayConfig[];
  updatePaymentGateway: (provider: string, updated: Partial<PaymentGatewayConfig>, targetInstitutionId?: string) => Promise<boolean> | void;
  updateSMSGateway: (provider: string, updated: Partial<SMSGatewayConfig>, targetInstitutionId?: string) => Promise<boolean> | void;
  setActiveSMSGateway: (provider: string, targetInstitutionId?: string) => Promise<boolean> | void;
  testSMSGatewayConnection: (provider: string, targetInstitutionId?: string) => Promise<{ success: boolean; message: string; balance: number }>;
}
