import React, { useState, useEffect, Suspense } from 'react';
import { Menu, LayoutDashboard, CalendarCheck2, CircleDollarSign, Award, Globe } from 'lucide-react';

import { ERPProvider, useERP } from './context/ERPContext';
import { FinanceProvider } from './context/FinanceContext';
import { AcademicProvider } from './context/AcademicContext';
import { Header } from './components/common/Header';
import { Sidebar } from './components/common/Sidebar';
import { GlobalSearchModal } from './components/common/GlobalSearchModal';
import { QRScannerVerifyModal } from './components/common/QRScannerVerifyModal';
import { SessionTimeoutWarningModal } from './components/common/SessionTimeoutWarningModal';
import { ConcurrentSessionModal } from './components/common/ConcurrentSessionModal';
import { AccessDeniedShield } from './components/common/AccessDeniedShield';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { OfflineIndicator } from './components/common/PWAInstallButton';
import { PushNotificationBanner } from './components/common/PushNotificationBanner';
import {
  getPortalComponent,
  preloadPortalView,
  preloadAllPortalsInBackground,
} from './utils/portalPreloader';
import { isSafeClientUrl } from './utils/urlSanitizer';
import {
  CLIENT_SUB_ADMIN_ROLES,
  CLIENT_VIEW_ALLOWED_ROLES,
  isAuthenticSuperAdmin,
  isUserAuthorizedForView,
} from './utils/examRoleGuards';
import { validateFirestoreConnection } from './lib/firebase-client';

const MainLayout: React.FC = () => {
  const { currentView, setCurrentView, isSidebarOpen, setIsSidebarOpen, institution, currentLanguage, currentUserRole, currentUserRoles = [], currentUserDetails, studentPortalTab, navigateToStudentTab } = useERP();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isQRVerifyOpen, setIsQRVerifyOpen] = useState(false);
  const [initialVerifyToken, setInitialVerifyToken] = useState<string | null>(null);

  const isSuperAdmin = isAuthenticSuperAdmin(currentUserDetails);

  useEffect(() => {
    document.documentElement.lang = currentLanguage;
    document.documentElement.dir = currentLanguage === 'ar' ? 'rtl' : 'ltr';
  }, [currentLanguage]);

  // Dynamic White-Label Engine Sync: Theme colors, CSS variables, Title, and Favicon
  useEffect(() => {
    const primary = institution.theme_color_primary || institution.primary_brand_color || institution.theme_color || '#047857';
    const secondary = institution.secondary_color || '#0f172a';
    const accent = institution.accent_color || '#d97706';

    document.documentElement.style.setProperty('--primary-brand-color', primary);
    document.documentElement.style.setProperty('--secondary-brand-color', secondary);
    document.documentElement.style.setProperty('--accent-brand-color', accent);

    const name = institution.name_bn || institution.name_en || 'আল-হিকমাহ্ এডু-ইআরপি';
    document.title = `${name} - স্মার্ট শিক্ষা ও প্রতিষ্ঠান ব্যবস্থাপনা`;

    if (institution.logo_url && isSafeClientUrl(institution.logo_url, false)) {
      let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = institution.logo_url;
    }
  }, [institution]);

  useEffect(() => {
    const handleOpenQR = () => setIsQRVerifyOpen(true);
    window.addEventListener('open_qr_verify_modal', handleOpenQR);

    // Live QR Verification URL Support (?verify=STD-2026-001) & PWA Shortcuts (?view=attendance)
    const params = new URLSearchParams(window.location.search);
    const verifyParam = params.get('verify');
    if (verifyParam && verifyParam.trim()) {
      setInitialVerifyToken(verifyParam.trim());
      setIsQRVerifyOpen(true);
    }

    const resolveSafeViewForCurrentUser = (rawView: string): string | null => {
      const normalized =
        rawView === 'performance_hub'
          ? 'student_performance'
          : rawView === 'diary'
          ? 'academics'
          : rawView === 'notices'
          ? 'notice_board'
          : rawView;

      if (normalized === 'public_website') return 'public_website';
      if (
        Object.prototype.hasOwnProperty.call(CLIENT_VIEW_ALLOWED_ROLES, normalized) &&
        isUserAuthorizedForView(normalized, currentUserRole, currentUserRoles, currentUserDetails)
      ) {
        return normalized;
      }
      if (currentUserRole === 'student' || currentUserRole === 'guardian') return 'student_portal';
      if (currentUserRole === 'teacher') return 'teacher_portal';
      if (currentUserRole && String(currentUserRole) !== 'guest') return 'dashboard';
      return null;
    };

    const viewParam = params.get('view');
    if (viewParam && viewParam.trim()) {
      const safeTarget = resolveSafeViewForCurrentUser(viewParam.trim());
      if (safeTarget) {
        setCurrentView(safeTarget as any);
        try {
          const nextUrl = new URL(window.location.href);
          nextUrl.searchParams.delete('view');
          window.history.replaceState({}, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
        } catch {}
      }
    }

    const handleSWMessage = (event: MessageEvent) => {
      const data = event?.data;
      if (data && data.type === 'ERP_NOTIFICATION_CLICK' && typeof data.actionView === 'string') {
        const safeTarget = resolveSafeViewForCurrentUser(data.actionView.trim());
        if (safeTarget) {
          setCurrentView(safeTarget as any);
        }
      }
    };
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSWMessage);
    }

    return () => {
      window.removeEventListener('open_qr_verify_modal', handleOpenQR);
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSWMessage);
      }
    };
  }, [setCurrentView, currentUserRole, currentUserRoles, currentUserDetails]);

  // Global Command Palette Shortcut (Ctrl+K / Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Validate Firestore connectivity once after initial paint so it does not compete with startup asset fetches
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void validateFirestoreConnection();
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  // Preload active view and gently prefetch only high-frequency portals authorized for currentUserRole
  useEffect(() => {
    void preloadPortalView(currentView);
    return preloadAllPortalsInBackground(currentUserRole);
  }, [currentUserRole]);

  // If user is previewing the Public Front Website in full mode:
  if (currentView === 'public_website') {
    const PublicWebsiteComponent = getPortalComponent('public_website');
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-700 text-white flex items-center justify-center font-bold text-xl shadow-lg animate-pulse mb-3">
              {institution.name_bn ? institution.name_bn.charAt(0) : 'এ'}
            </div>
            <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
              {institution.name_bn || 'আল-হিকমাহ্ এডু-ইআরপি'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">লোড হচ্ছে...</p>
          </div>
        }
      >
        <div className="animate-in fade-in duration-150">
          <PublicWebsiteComponent />
        </div>
      </Suspense>
    );
  }

  const getFontClass = () => {
    switch(institution.brand_typography) {
      case 'english':
      case 'sans-serif': return 'font-sans';
      case 'serif': return 'font-serif';
      case 'inter': return 'font-inter';
      default: return 'font-bangla';
    }
  };

  const isViewAuthorized = (viewName: string): boolean =>
    isUserAuthorizedForView(viewName, currentUserRole, currentUserRoles, currentUserDetails);

  const renderActiveView = () => {
    if (!isViewAuthorized(currentView)) {
      return (
        <AccessDeniedShield
          attemptedView={currentView}
          userRole={currentUserRole}
          userRoles={currentUserRoles}
        />
      );
    }

    const resolvedViewKey =
      currentView === 'super_admin' && !isSuperAdmin ? 'dashboard' : currentView;
    const ActivePortalComponent = getPortalComponent(resolvedViewKey);
    return <ActivePortalComponent />;
  };

  return (
    <div
      dir={currentLanguage === 'ar' ? 'rtl' : 'ltr'}
      className={`min-h-screen bg-slate-100/70 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col ${getFontClass()} transition-colors`}
    >
      <OfflineIndicator />
      <Header
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenQRScanner={() => setIsQRVerifyOpen(true)}
      />

      <div className="flex-1 flex overflow-hidden min-w-0">
        <Sidebar />

        <main
          className="flex-1 min-w-0 overflow-y-auto overflow-x-hidden p-3 sm:p-6 pb-20 lg:pb-6 transition-all duration-300 relative w-full"
        >
          {/* Floating Menu Reopen Button when Sidebar is closed / hidden on Desktop */}
          {!isSidebarOpen && (
            <button
              id="floating-menu-reopen-btn"
              onClick={() => setIsSidebarOpen(true)}
              className="hidden lg:flex fixed left-4 bottom-5 z-40 items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold px-3.5 py-2.5 rounded-full border border-emerald-500/50 group no-print animate-subtle-pulse transition-all duration-200 hover:scale-105 active:scale-95 shadow-md hover:shadow-xl cursor-pointer"
              title="মেনুগুলো দৃশ্যমান করুন (সব মডিউল ও ইঞ্জিন)"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-200"></span>
              </span>
              <Menu className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90 shrink-0" />
              <span className="leading-none">মেনু দেখুন</span>
            </button>
          )}

          <div className="max-w-7xl mx-auto min-w-0 w-full">
            <PushNotificationBanner />
            <div className="h-full min-w-0">
              <Suspense fallback={null}>
                <div key={currentView} className="animate-in fade-in duration-150 h-full min-w-0">
                  {renderActiveView()}
                </div>
              </Suspense>
            </div>
          </div>
        </main>
      </div>

      {/* Mobile Bottom Quick Navigation Bar (< 1024px on mobile/tablet only) */}
      <nav
        id="mobile-bottom-nav"
        aria-label="Mobile Quick Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 no-print shadow-lg"
      >
        <div className="grid grid-cols-5 gap-1 max-w-md mx-auto">
          <button
            type="button"
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
              isSidebarOpen
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40'
            }`}
          >
            <Menu className="w-4 h-4 mb-0.5" />
            <span className="truncate max-w-full">সব মেনু</span>
          </button>

          {isViewAuthorized('attendance') ? (
            <button
              type="button"
              onMouseEnter={() => void preloadPortalView('attendance')}
              onTouchStart={() => void preloadPortalView('attendance')}
              onClick={() => {
                setCurrentView('attendance');
                setIsSidebarOpen(false);
              }}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
                currentView === 'attendance'
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarCheck2 className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">হাজিরা</span>
            </button>
          ) : (
            <button
              type="button"
              onMouseEnter={() =>
                void preloadPortalView(
                  currentUserRole === 'student' || currentUserRoles.includes('student') || currentUserRole === 'guardian' || currentUserRoles.includes('guardian')
                    ? 'student_portal'
                    : 'notice_board'
                )
              }
              onTouchStart={() =>
                void preloadPortalView(
                  currentUserRole === 'student' || currentUserRoles.includes('student') || currentUserRole === 'guardian' || currentUserRoles.includes('guardian')
                    ? 'student_portal'
                    : 'notice_board'
                )
              }
              onClick={() => {
                if (
                  currentUserRole === 'student' ||
                  currentUserRoles.includes('student') ||
                  currentUserRole === 'guardian' ||
                  currentUserRoles.includes('guardian')
                ) {
                  navigateToStudentTab('notices');
                } else {
                  setCurrentView('notice_board');
                }
                setIsSidebarOpen(false);
              }}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
                currentView === 'notice_board' || (currentView === 'student_portal' && studentPortalTab === 'notices')
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CalendarCheck2 className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">নোটিশ</span>
            </button>
          )}

          {isViewAuthorized('fees') ? (
            <button
              type="button"
              onMouseEnter={() => void preloadPortalView('fees')}
              onTouchStart={() => void preloadPortalView('fees')}
              onClick={() => {
                setCurrentView('fees');
                setIsSidebarOpen(false);
              }}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
                currentView === 'fees'
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CircleDollarSign className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">ফি/হিসাব</span>
            </button>
          ) : (
            <button
              type="button"
              onMouseEnter={() => void preloadPortalView('bangla_qr')}
              onTouchStart={() => void preloadPortalView('bangla_qr')}
              onClick={() => {
                setCurrentView('bangla_qr');
                setIsSidebarOpen(false);
              }}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
                currentView === 'bangla_qr'
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <CircleDollarSign className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">ফি পেমেন্ট</span>
            </button>
          )}

          {isViewAuthorized('exams') ? (
            <button
              type="button"
              onMouseEnter={() => void preloadPortalView('exams')}
              onTouchStart={() => void preloadPortalView('exams')}
              onClick={() => {
                setCurrentView('exams');
                setIsSidebarOpen(false);
              }}
              className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
                currentView === 'exams'
                  ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Award className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">ফলাফল</span>
            </button>
          ) : (
            <button
              type="button"
              onMouseEnter={() => void preloadPortalView('public_website')}
              onTouchStart={() => void preloadPortalView('public_website')}
              onClick={() => {
                setCurrentView('public_website');
                setIsSidebarOpen(false);
              }}
              className="flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
            >
              <Globe className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">ওয়েবসাইট</span>
            </button>
          )}

          <button
            type="button"
            onMouseEnter={() => void preloadPortalView('dashboard')}
            onTouchStart={() => void preloadPortalView('dashboard')}
            onClick={() => {
              if (
                currentUserRole === 'teacher' &&
                !currentUserRoles.some((r) => CLIENT_SUB_ADMIN_ROLES.includes(r))
              ) {
                setCurrentView('teacher_portal');
              } else {
                setCurrentView('dashboard');
              }
              setIsSidebarOpen(false);
            }}
            className={`flex flex-col items-center justify-center py-1 rounded-xl text-[10px] font-bold transition-colors cursor-pointer ${
              currentView === 'dashboard' || currentView === 'teacher_portal'
                ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50/80 dark:bg-emerald-950/50'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4 mb-0.5" />
            <span className="truncate max-w-full">ড্যাশবোর্ড</span>
          </button>
        </div>
      </nav>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
      />

      <QRScannerVerifyModal
        isOpen={isQRVerifyOpen}
        initialToken={initialVerifyToken}
        onClose={() => {
          setIsQRVerifyOpen(false);
          setInitialVerifyToken(null);
          try {
            const url = new URL(window.location.href);
            if (url.searchParams.has('verify')) {
              url.searchParams.delete('verify');
              window.history.replaceState({}, '', url.pathname + url.search + url.hash);
            }
          } catch {}
        }}
      />

      <SessionTimeoutWarningModal />
      <ConcurrentSessionModal />
    </div>
  );
};

export default function App() {
  // Universal modal backdrop-click & Escape-key dismissal across all portals and views
  useEffect(() => {
    const triggerModalDismiss = (backdropEl: HTMLElement) => {
      const explicitClose = backdropEl.querySelector<HTMLButtonElement>('button[data-modal-close="true"]');
      if (explicitClose) {
        explicitClose.click();
        return;
      }

      const buttons = Array.from(backdropEl.querySelectorAll<HTMLButtonElement>('button'));
      // 1. Prefer explicit close buttons (skip inline search-input clear buttons)
      const closeIconBtn = buttons.find((btn) => {
        if (btn.closest('label') || btn.parentElement?.querySelector('input, textarea')) {
          return false;
        }
        const text = (btn.textContent || '').trim();
        const title = (btn.getAttribute('title') || '').trim();
        const aria = (btn.getAttribute('aria-label') || '').trim().toLowerCase();
        const hasXSvg = Boolean(btn.querySelector('svg.lucide-x'));
        return (
          (hasXSvg && text.length === 0) ||
          text === '×' ||
          text === '✕' ||
          text === 'ESC' ||
          title.includes('বন্ধ') ||
          title.toLowerCase().includes('close') ||
          aria.includes('close')
        );
      });
      if (closeIconBtn) {
        closeIconBtn.click();
        return;
      }

      // 2. Fallback to cancel/close action buttons ('বাতিল' or 'বন্ধ করুন')
      const cancelBtn = buttons.find((btn) => {
        const text = (btn.textContent || '').trim();
        return text === 'বাতিল' || text === 'বন্ধ করুন' || text === 'ফিরে যান' || text === 'Close' || text === 'Cancel';
      });
      if (cancelBtn) {
        cancelBtn.click();
      }
    };

    const handleGlobalBackdropClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !(target instanceof HTMLElement)) return;
      const cls = target.className;
      if (typeof cls !== 'string') return;

      const isBackdropOverlay =
        cls.includes('fixed') &&
        cls.includes('inset-0') &&
        (cls.includes('z-50') || cls.includes('z-[60]') || cls.includes('z-[70]') || cls.includes('z-40'));

      if (!isBackdropOverlay) return;

      // Wait one frame so components with their own backdrop onClick handler close normally first
      requestAnimationFrame(() => {
        if (document.body.contains(target)) {
          triggerModalDismiss(target);
        }
      });
    };

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const overlays = Array.from(
        document.querySelectorAll<HTMLElement>('div.fixed.inset-0.z-50, div.fixed.inset-0.z-\\[60\\], div.fixed.inset-0.z-\\[70\\]')
      );
      if (overlays.length === 0) return;
      const topOverlay = overlays[overlays.length - 1];
      requestAnimationFrame(() => {
        if (document.body.contains(topOverlay)) {
          triggerModalDismiss(topOverlay);
        }
      });
    };

    document.addEventListener('click', handleGlobalBackdropClick);
    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      document.removeEventListener('click', handleGlobalBackdropClick);
      document.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, []);

  return (
    <ErrorBoundary>
      <ERPProvider>
        <FinanceProvider>
          <AcademicProvider>
            <MainLayout />
          </AcademicProvider>
        </FinanceProvider>
      </ERPProvider>
    </ErrorBoundary>
  );
}
