import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { useBiometricAuth } from '../../hooks/useBiometricAuth';
import { getTranslation } from '../../utils/translations';
import { UserRole } from '../../types';
import { PWAInstallButton } from './PWAInstallButton';
import { isSafeClientUrl } from '../../utils/urlSanitizer';
import { safeStorage } from '../../utils/safeStorage';
import { Menu, Search, QrCode, Sun, Moon } from 'lucide-react';
import {
  HEADER_ROLES,
  buildUserHeaderNotifications,
  HeaderNotificationItem,
} from './header/headerNotificationsHelper';
import { HeaderNotificationCenter } from './header/HeaderNotificationCenter';
import { HeaderLanguageAndProfileMenu } from './header/HeaderLanguageAndProfileMenu';
import { HeaderSecurityModal } from './header/HeaderSecurityModal';
import {
  detachCurrentDevicePushSubscription,
  useWebPushNotifications,
} from '../../hooks/useWebPushNotifications';
import { isUserAuthorizedForView } from '../../utils/examRoleGuards';

interface HeaderProps {
  onOpenSearch: () => void;
  onOpenQRScanner: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenSearch, onOpenQRScanner }) => {
  const {
    institution,
    currentUserRole,
    currentUserRoles,
    setCurrentUserRole,
    currentLanguage,
    setCurrentLanguage,
    themeMode,
    toggleThemeMode,
    currentView,
    setCurrentView,
    isSidebarOpen,
    setIsSidebarOpen,
    newsEvents = [],
    showToast,
    currentUserDetails,
    setCurrentUserDetails,
    changePassword,
    logout,
    portalNotifications = [],
    markPortalNotificationAsRead,
    markAllPortalNotificationsAsRead,
    clearPortalNotifications,
    navigateToStudentTab,
  } = useERP();

  const { admissions = [] } = useAcademic();
  const { invoices = [] } = useFinance();

  // Dropdown states
  const [showRoleDropdown, setShowRoleDropdown] = useState(false);
  const [showLangDropdown, setShowLangDropdown] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifTab, setNotifTab] = useState<'all' | 'unread'>('all');

  // Password / Security modal
  const [showPwdModal, setShowPwdModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ oldPass: '', newPass: '' });
  const { isSupported, isRegistered, registerBiometrics, clearRegistration } = useBiometricAuth();

  const webPush = useWebPushNotifications({
    institutionId: institution?.id,
    userRole: currentUserRole,
    userUid: currentUserDetails?.id,
    isAuthenticated: Boolean(currentUserRole && String(currentUserRole) !== 'guest'),
    showToast,
  });

  // Refs for click outside handling
  const roleDropdownRef = useRef<HTMLDivElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const notifDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (roleDropdownRef.current && !roleDropdownRef.current.contains(target)) {
        setShowRoleDropdown(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(target)) {
        setShowLangDropdown(false);
      }
      if (notifDropdownRef.current && !notifDropdownRef.current.contains(target)) {
        setShowNotifications(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowRoleDropdown(false);
        setShowLangDropdown(false);
        setShowNotifications(false);
        setShowPwdModal(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const t = (key: any) => getTranslation(currentLanguage, key);

  const isAuthenticSuperAdmin = Boolean(
    currentUserDetails && (
      (Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
      currentUserDetails.role === 'super_admin' ||
      (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin')
    )
  );

  const currentRoleMeta = HEADER_ROLES.find((r) => r.role === currentUserRole) || {
    role: currentUserRole,
    labelBn: currentUserRole,
    labelEn: currentUserRole,
    icon: '👤',
  };

  const switchableRoles = useMemo(() => {
    if (!currentUserDetails) return [];
    if (isAuthenticSuperAdmin) {
      return HEADER_ROLES;
    }
    const assigned: UserRole[] = Array.isArray(currentUserDetails.roles)
      ? currentUserDetails.roles.filter(
          (r: string): r is UserRole => r !== 'super_admin' && r !== 'student' && r !== 'guardian'
        )
      : [];
    const TOP_ADMIN_SWITCHERS: UserRole[] = ['institution_admin', 'principal', 'vice_principal'];
    const isTopAdminSwitcher = assigned.some((r) => TOP_ADMIN_SWITCHERS.includes(r));
    if (!isTopAdminSwitcher) {
      return [];
    }
    if (assigned.length > 1) {
      return HEADER_ROLES.filter((r) => assigned.includes(r.role));
    }
    return [];
  }, [currentUserDetails, isAuthenticSuperAdmin]);

  const handleRoleSelect = (role: UserRole) => {
    if (!switchableRoles.some((r) => r.role === role)) {
      showToast('অনুমতি সংরক্ষিত: এই ভূমিকায় পরিবর্তনের অধিকার আপনার অ্যাকাউন্টে নেই।', 'error');
      return;
    }
    if (role === 'super_admin' && !isAuthenticSuperAdmin) {
      showToast('অনুমতি সংরক্ষিত: আপনি সুপার অ্যাডমিন রোলে প্রবেশ করতে পারবেন না।', 'error');
      return;
    }
    setCurrentUserRole(role);
    setShowRoleDropdown(false);
    showToast(`ভূমিকা পরিবর্তিত হয়েছে: ${role.replace('_', ' ').toUpperCase()}`, 'info');
    if (role === 'student' || role === 'guardian') {
      setCurrentView('dashboard');
    } else if (role === 'super_admin') {
      setCurrentView('super_admin');
    } else if (role === 'teacher') {
      setCurrentView('teacher_portal');
    } else {
      if (currentView === 'student_portal' || currentView === 'super_admin' || currentView === 'teacher_portal') {
        setCurrentView('dashboard');
      }
    }
  };

  const pendingAdmissionsCount = admissions.filter(
    (a) => a.workflow_status === 'Submitted' || a.workflow_status === 'Verified'
  ).length;

  const dueInvoicesCount = invoices.filter((i) => i.status !== 'Paid' && (i.due_amount ?? i.total_amount ?? 0) > 0).length;
  const upcomingEvents = newsEvents.filter(
    (e) => e.type === 'Event' && (e.institution_id || 'inst-001') === (institution.id || 'inst-001')
  );

  const sysAlertStorageKey = `cdhnms_sys_alert_state_${institution.id || 'inst-001'}_${currentUserRole}_${currentUserDetails?.id || 'anon'}`;
  const [sysAlertState, setSysAlertState] = useState<{ read: string[]; dismissed: string[] }>(() =>
    safeStorage.getJSON(sysAlertStorageKey, { read: [], dismissed: [] })
  );

  useEffect(() => {
    setSysAlertState(safeStorage.getJSON(sysAlertStorageKey, { read: [], dismissed: [] }));
  }, [sysAlertStorageKey]);

  const readSystemAlertIds = useMemo(() => new Set(sysAlertState.read || []), [sysAlertState.read]);
  const dismissedSystemAlertIds = useMemo(() => new Set(sysAlertState.dismissed || []), [sysAlertState.dismissed]);

  // Unified Role-Aware Notification List
  const userNotifications = useMemo(
    () =>
      buildUserHeaderNotifications({
        portalNotifications,
        currentUserRole,
        currentUserDetails,
        pendingAdmissionsCount,
        dueInvoicesCount,
        upcomingEvents,
        readSystemAlertIds,
        dismissedSystemAlertIds,
      }),
    [
      portalNotifications,
      currentUserRole,
      currentUserDetails,
      pendingAdmissionsCount,
      dueInvoicesCount,
      upcomingEvents,
      readSystemAlertIds,
      dismissedSystemAlertIds,
    ]
  );

  const unreadCount = userNotifications.filter((n) => !n.is_read).length;
  const displayedNotifications = notifTab === 'unread' ? userNotifications.filter((n) => !n.is_read) : userNotifications;

  const handleNotificationClick = (item: HeaderNotificationItem) => {
    if (item.id.startsWith('sys-')) {
      setSysAlertState((prev) => {
        if (prev.read.includes(item.id)) return prev;
        const next = { ...prev, read: [...prev.read, item.id] };
        safeStorage.setJSON(sysAlertStorageKey, next);
        return next;
      });
    } else if (!item.is_read && markPortalNotificationAsRead) {
      markPortalNotificationAsRead(item.id);
    }
    if (item.actionView === 'notices') {
      if (currentUserRole === 'student' || currentUserRole === 'guardian') {
        navigateToStudentTab('notices');
      } else if (isUserAuthorizedForView('notice_board', currentUserRole, currentUserRoles, currentUserDetails)) {
        setCurrentView('notice_board');
      } else {
        setCurrentView('dashboard');
      }
    } else if (
      item.actionView === 'public_website' ||
      isUserAuthorizedForView(item.actionView, currentUserRole, currentUserRoles, currentUserDetails)
    ) {
      setCurrentView(item.actionView as any);
    } else if (currentUserRole === 'student' || currentUserRole === 'guardian') {
      setCurrentView('student_portal');
    } else if (currentUserRole === 'teacher') {
      setCurrentView('teacher_portal');
    } else {
      setCurrentView('dashboard');
    }
    setShowNotifications(false);
  };

  const handleMarkAllRead = () => {
    const sysIds = userNotifications.filter((n) => n.id.startsWith('sys-')).map((n) => n.id);
    if (sysIds.length > 0) {
      setSysAlertState((prev) => {
        const mergedRead = Array.from(new Set([...(prev.read || []), ...sysIds]));
        const next = { ...prev, read: mergedRead };
        safeStorage.setJSON(sysAlertStorageKey, next);
        return next;
      });
    }
    if (markAllPortalNotificationsAsRead) {
      markAllPortalNotificationsAsRead();
      showToast('সকল নোটিফিকেশন পঠিত হিসেবে চিহ্নিত করা হয়েছে', 'success');
    }
  };

  const handleClearAll = () => {
    const sysIds = userNotifications.filter((n) => n.id.startsWith('sys-')).map((n) => n.id);
    if (sysIds.length > 0) {
      setSysAlertState((prev) => {
        const mergedDismissed = Array.from(new Set([...(prev.dismissed || []), ...sysIds]));
        const mergedRead = Array.from(new Set([...(prev.read || []), ...sysIds]));
        const next = { read: mergedRead, dismissed: mergedDismissed };
        safeStorage.setJSON(sysAlertStorageKey, next);
        return next;
      });
    }
    if (clearPortalNotifications) {
      clearPortalNotifications();
      showToast('নোটিফিকেশন তালিকা পরিষ্কার করা হয়েছে', 'info');
    }
  };

  const handlePwdChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const success = await changePassword(pwdForm.oldPass, pwdForm.newPass);
    if (success) {
      showToast('পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে', 'success');
      setShowPwdModal(false);
      setPwdForm({ oldPass: '', newPass: '' });
    }
  };

  const handleLogout = async () => {
    try {
      await Promise.race([
        detachCurrentDevicePushSubscription(institution?.id),
        new Promise<void>((resolve) => window.setTimeout(resolve, 1500)),
      ]);
    } catch {
      // Proceed with logout even if network detach fails
    }
    if (logout) {
      logout();
    } else {
      setCurrentUserRole('guest' as any);
      if (setCurrentUserDetails) setCurrentUserDetails(null);
      setCurrentView('public_website');
      showToast('লগআউট সফল হয়েছে', 'info');
    }
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 shadow-2xs transition-colors duration-200 no-print">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-2 sm:gap-3">
            {/* 1. LEFT: MENU TOGGLE & ACTIVE INSTITUTION BRAND */}
            <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 sm:flex-initial">
              <button
                id="header-menu-toggle-btn"
                onClick={() => setIsSidebarOpen((prev) => !prev)}
                className={`p-2 rounded-xl text-xs font-semibold transition-all border shrink-0 cursor-pointer ${
                  !isSidebarOpen
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-500 shadow-xs'
                    : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                }`}
                title={!isSidebarOpen ? 'মেনু খুলুন' : 'মেনু বন্ধ করুন'}
                aria-label="Toggle Navigation Menu"
              >
                <Menu className="w-4 h-4" />
              </button>

              {/* Institution Identity */}
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center text-white font-bold text-sm shrink-0 overflow-hidden shadow-2xs"
                  style={{ backgroundColor: institution.theme_color || '#047857' }}
                >
                  {institution.logo_url && isSafeClientUrl(institution.logo_url, false) ? (
                    <img
                      src={institution.logo_url}
                      alt={institution.name_bn}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    institution.name_bn?.charAt(0) || 'ই'
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h1 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate max-w-[115px] xs:max-w-[150px] sm:max-w-[200px] md:max-w-[260px] leading-tight">
                      {institution.name_bn}
                    </h1>
                  </div>
                  {/* Clean unboxed metadata with dot separators */}
                  <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    <span className="font-mono">{institution.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>সেশন: {institution.current_session || '২০২৬'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. CENTER: GLOBAL SEARCH & COMMAND PALETTE */}
            <div className="hidden md:flex items-center justify-center flex-1 max-w-md mx-2">
              <button
                onClick={onOpenSearch}
                className="flex items-center justify-between gap-3 px-3.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700/80 transition-all cursor-pointer shadow-2xs w-full max-w-sm hidden md:flex"
                title="গ্লোবাল সার্চ ও কমান্ড প্যালেট"
              >
                <span className="flex items-center gap-2 truncate">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{t('searchPlaceholder')}</span>
                </span>
                <kbd className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-400 shrink-0">
                  ⌘K
                </kbd>
              </button>
            </div>

            {/* 3. RIGHT: ESSENTIAL UTILITY HUB & PROFILE */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Mobile Search Icon Trigger */}
              <button
                onClick={onOpenSearch}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 md:hidden cursor-pointer"
                title="খুঁজুন"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* DARK / LIGHT MODE TOGGLE (INSTANT & PERSISTENT) */}
              <button
                id="theme-mode-toggle-btn"
                onClick={toggleThemeMode}
                className="p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer"
                title={themeMode === 'dark' ? 'লাইট মোড চালু করুন' : 'ডার্ক মোড চালু করুন'}
                aria-label="Toggle Dark Mode"
              >
                {themeMode === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400 animate-in spin-in-180 duration-300" />
                ) : (
                  <Moon className="w-4 h-4 text-slate-600 animate-in spin-in-180 duration-300" />
                )}
              </button>

              {/* IN-APP PWA INSTALL BUTTON */}
              <PWAInstallButton />

              {/* QR SCANNER & DOCUMENT VERIFICATION BUTTON */}
              <button
                id="header-qr-scanner-btn"
                onClick={onOpenQRScanner}
                className="p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border border-slate-200/80 dark:border-slate-700/80 hover:border-emerald-300 dark:hover:border-emerald-700/60 transition-all cursor-pointer flex items-center gap-1.5 group"
                title="কিউআর কোড স্ক্যানার ও ডকুমেন্টস যাচাই"
                aria-label="Open QR Scanner"
              >
                <QrCode className="w-4 h-4 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
                <span className="hidden xl:inline text-xs font-semibold text-emerald-700 dark:text-emerald-300">QR স্ক্যান</span>
              </button>

              <HeaderNotificationCenter
                notifDropdownRef={notifDropdownRef}
                showNotifications={showNotifications}
                onToggleNotifications={() => {
                  setShowNotifications(!showNotifications);
                  setShowRoleDropdown(false);
                  setShowLangDropdown(false);
                }}
                onCloseNotifications={() => setShowNotifications(false)}
                notifTab={notifTab}
                onChangeNotifTab={setNotifTab}
                userNotifications={userNotifications}
                displayedNotifications={displayedNotifications}
                unreadCount={unreadCount}
                onMarkAllRead={handleMarkAllRead}
                onClearAll={handleClearAll}
                onNotificationClick={handleNotificationClick}
                pushSupported={webPush.isSupported}
                pushNeedsIOSInstall={webPush.needsIOSInstall}
                pushPermission={webPush.permission}
                pushSubscribed={webPush.isSubscribed}
                pushLoading={webPush.isLoading}
                pushTesting={webPush.isTesting}
                onEnablePush={() => void webPush.enablePush()}
                onDisablePush={() => void webPush.disablePush()}
                onTestPush={() => void webPush.sendTestPush()}
              />

              <HeaderLanguageAndProfileMenu
                langDropdownRef={langDropdownRef}
                roleDropdownRef={roleDropdownRef}
                showLangDropdown={showLangDropdown}
                onToggleLangDropdown={() => {
                  setShowLangDropdown(!showLangDropdown);
                  setShowRoleDropdown(false);
                  setShowNotifications(false);
                }}
                onSelectLanguage={(lang) => {
                  setCurrentLanguage(lang);
                  setShowLangDropdown(false);
                }}
                currentLanguage={currentLanguage}
                showRoleDropdown={showRoleDropdown}
                onToggleRoleDropdown={() => {
                  setShowRoleDropdown(!showRoleDropdown);
                  setShowLangDropdown(false);
                  setShowNotifications(false);
                }}
                onCloseRoleDropdown={() => setShowRoleDropdown(false)}
                currentUserRole={currentUserRole}
                currentUserDetails={currentUserDetails}
                institutionPrincipalName={institution?.principal_name}
                currentRoleMeta={currentRoleMeta}
                switchableRoles={switchableRoles}
                onRoleSelect={handleRoleSelect}
                onOpenPasswordModal={() => setShowPwdModal(true)}
                onLogout={handleLogout}
                t={t}
              />
            </div>
          </div>
        </div>
      </header>

      <HeaderSecurityModal
        isOpen={showPwdModal}
        onClose={() => setShowPwdModal(false)}
        pwdForm={pwdForm}
        setPwdForm={setPwdForm}
        onSubmit={handlePwdChange}
        isSupported={isSupported}
        isRegistered={isRegistered}
        userId={currentUserDetails?.id || ''}
        registerBiometrics={registerBiometrics}
        clearRegistration={clearRegistration}
        showToast={showToast}
      />
    </>
  );
};
