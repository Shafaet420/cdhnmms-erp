import React from 'react';
import { InstitutionDashboard } from '../components/portals/InstitutionDashboard';

type ModuleLoader = () => Promise<any>;

const PORTAL_LOADERS: Record<string, ModuleLoader> = {
  dashboard: () => Promise.resolve({ default: InstitutionDashboard }),
  public_website: () => import('../components/portals/PublicWebsiteView'),
  students: () => import('../components/portals/StudentManagement'),
  admissions: () => import('../components/portals/AdmissionManagement'),
  teachers: () => import('../components/portals/TeacherManagement'),
  payroll: () => import('../components/portals/PayrollManagementTab'),
  teacher_portal: () => import('../components/portals/TeacherPortal'),
  academics: () => import('../components/portals/AcademicManagement'),
  attendance: () => import('../components/portals/AttendanceManagement'),
  exams: () => import('../components/portals/ExamResultManagement'),
  fees: () => import('../components/portals/FeeFinanceManagement'),
  bangla_qr: () => import('../components/portals/BanglaQRPaymentPortal'),
  accounting: () => import('../components/portals/AccountingPortal'),
  documents: () => import('../components/portals/DocumentEnginePortal'),
  notice_board: () => import('../components/portals/UniversalNoticePortal'),
  cms_builder: () => import('../components/portals/PublicWebsiteCMS'),
  communication: () => import('../components/portals/CommunicationPortal'),
  messaging: () =>
    import('../components/common/TeacherGuardianChatHub').then((m) => ({
      default: m.TeacherGuardianChatHub,
    })),
  reports_audit: () => import('../components/portals/AuditAndReportsPortal'),
  settings: () => import('../components/portals/SettingsAndBrandingPortal'),
  student_portal: () => import('../components/portals/StudentGuardianPortal'),
  student_performance: () => import('../components/portals/StudentPerformancePortal'),
  super_admin: () => import('../components/portals/SuperAdminPortal'),
  user_permissions: () => import('../components/portals/UserPermissionPortal'),
  future_modules: () => import('../components/portals/FutureModulesPortal'),
  ai_question_generator: () => import('../components/portals/AIQuestionGeneratorPortal'),
  teacher_proxy: () => import('../components/portals/TeacherProxyEnginePortal'),
  whatsapp_bot: () => import('../components/portals/WhatsAppBotPortal'),
};

// Synchronous in-memory cache of already resolved React components
const resolvedPortalComponents = new Map<string, React.ComponentType<any>>([
  ['dashboard', InstitutionDashboard],
]);

// Deduplicated in-flight promises
const inFlightPromises = new Map<string, Promise<React.ComponentType<any>>>();

// Lazy wrappers used only if a view is requested before its promise resolves
const lazyPortalComponents = new Map<
  string,
  React.LazyExoticComponent<React.ComponentType<any>>
>();

function extractComponent(module: any): React.ComponentType<any> {
  if (!module) return InstitutionDashboard;
  if (typeof module.default === 'function' || typeof module.default === 'object') {
    return module.default;
  }
  if (typeof module === 'object') {
    const found = Object.values(module).find((v) => typeof v === 'function');
    if (found) return found as React.ComponentType<any>;
  }
  return module;
}

const FallbackErrorView: React.FC = () => (
  <div className="p-8 text-center max-w-md mx-auto my-12 bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 dark:border-rose-900/50 shadow-lg">
    <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-rose-100 dark:bg-rose-950/60 flex items-center justify-center text-rose-600 font-bold text-xl">
      !
    </div>
    <h3 className="text-base font-bold text-slate-800 dark:text-slate-100 mb-1">
      মডিউল লোড করা যায়নি
    </h3>
    <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
      নেটওয়ার্ক সংযোগ বা ক্যাশ সমস্যার কারণে সাময়িক বিলম্ব হচ্ছে।
    </p>
    <button
      onClick={() => window.location.reload()}
      className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer"
    >
      পেজ রিফ্রেশ করুন
    </button>
  </div>
);

/**
 * Preloads a portal module into the synchronous in-memory component cache.
 */
export function preloadPortalView(viewId: string): Promise<React.ComponentType<any>> {
  const existing = resolvedPortalComponents.get(viewId);
  if (existing) {
    return Promise.resolve(existing);
  }

  const inFlight = inFlightPromises.get(viewId);
  if (inFlight) {
    return inFlight;
  }

  const loader = PORTAL_LOADERS[viewId];
  if (!loader) {
    return Promise.resolve(InstitutionDashboard);
  }

  const loadPromise = (async () => {
    try {
      const mod = await loader();
      const comp = extractComponent(mod);
      resolvedPortalComponents.set(viewId, comp);
      return comp;
    } catch (err) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      try {
        const retryMod = await loader();
        const comp = extractComponent(retryMod);
        resolvedPortalComponents.set(viewId, comp);
        return comp;
      } catch (retryErr) {
        console.warn(`Module preload fallback for ${viewId}:`, retryErr);
        return FallbackErrorView;
      }
    } finally {
      inFlightPromises.delete(viewId);
    }
  })();

  inFlightPromises.set(viewId, loadPromise);
  return loadPromise;
}

/**
 * Returns the synchronously cached component if already preloaded (avoiding Suspense & skeleton flash),
 * or a resilient React.lazy component if still in flight.
 */
export function getPortalComponent(viewId: string): React.ComponentType<any> {
  const resolved = resolvedPortalComponents.get(viewId);
  if (resolved) {
    return resolved;
  }

  if (!PORTAL_LOADERS[viewId]) {
    return InstitutionDashboard;
  }

  let lazyComp = lazyPortalComponents.get(viewId);
  if (!lazyComp) {
    lazyComp = React.lazy(async () => {
      const comp = await preloadPortalView(viewId);
      return { default: comp };
    });
    lazyPortalComponents.set(viewId, lazyComp);
  }
  return lazyComp;
}

const ROLE_PRELOAD_MAP: Record<string, string[]> = {
  student: ['student_portal', 'notice_board', 'messaging'],
  guardian: ['student_portal', 'notice_board', 'messaging'],
  teacher: ['teacher_portal', 'attendance', 'exams'],
  accountant: ['fees', 'accounting'],
  office_staff: ['students', 'admissions', 'attendance'],
  admission_officer: ['admissions', 'students'],
  exam_controller: ['exams', 'academics'],
  super_admin: ['students', 'fees', 'attendance'],
  institution_admin: ['students', 'fees', 'attendance'],
  principal: ['students', 'fees', 'attendance'],
  vice_principal: ['students', 'attendance', 'exams'],
};

/**
 * Gently preloads only 2-3 high-frequency views authorized for the active user role
 * during browser idle time — avoiding unauthorized chunk downloads and proxy bursts.
 */
export function preloadAllPortalsInBackground(role?: string): () => void {
  const normalizedRole = String(role || '').trim().toLowerCase();
  const targets = ROLE_PRELOAD_MAP[normalizedRole];
  if (!targets || targets.length === 0) {
    return () => {};
  }

  let cancelled = false;
  const timers: Array<ReturnType<typeof setTimeout>> = [];

  targets.forEach((viewId, idx) => {
    const timer = setTimeout(() => {
      if (cancelled) return;
      if (typeof (window as any).requestIdleCallback === 'function') {
        (window as any).requestIdleCallback(() => {
          if (!cancelled) void preloadPortalView(viewId);
        });
      } else {
        void preloadPortalView(viewId);
      }
    }, 1800 + idx * 1200);
    timers.push(timer);
  });

  return () => {
    cancelled = true;
    timers.forEach((t) => clearTimeout(t));
  };
}
