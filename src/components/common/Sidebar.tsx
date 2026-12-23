import React, { useState, useMemo } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { ChevronRight, Menu, X, Search } from 'lucide-react';
import { buildSidebarMainGroups, SidebarMenuGroup, SidebarMenuItem } from './sidebar/sidebarMainGroups';
import { buildSidebarPortalGroups } from './sidebar/sidebarPortalGroups';
import { SidebarMenuGroupList } from './sidebar/SidebarMenuGroupList';

interface SidebarProps {
  collapsed?: boolean;
  setCollapsed?: (collapsed: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ collapsed: propCollapsed, setCollapsed: propSetCollapsed }) => {
  const {
    currentView,
    setCurrentView,
    currentLanguage,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
    issuedDocuments,
    isSidebarOpen,
    setIsSidebarOpen,
    institution,
    teacherPortalTab,
    studentPortalTab,
    superAdminTab,
    navigateToTeacherTab,
    navigateToStudentTab,
    navigateToSuperAdminTab,
  } = useERP();

  const { admissions, students, teachers, studentPerformances = [] } = useAcademic();
  const { invoices } = useFinance();

  const [menuSearch, setMenuSearch] = useState('');

  const collapsed = propCollapsed !== undefined ? propCollapsed : !isSidebarOpen;
  const setCollapsed = propSetCollapsed || ((val: boolean) => setIsSidebarOpen(!val));

  const pendingAdmissions = admissions.filter(
    (a) => a.workflow_status === 'Submitted' || a.workflow_status === 'Verified'
  ).length;

  const dueCount = invoices.filter((i) => i.status !== 'Paid' && (i.due_amount ?? i.total_amount ?? 0) > 0).length;

  const isSuper = Boolean(
    currentUserDetails && (
      (Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
      currentUserDetails.role === 'super_admin' ||
      (currentUserDetails.type === 'admin' && currentUserDetails.id === 'admin')
    )
  );

  const isStudentOrGuardian = currentUserRole === 'student' || currentUserRole === 'guardian';

  // Organized Flat Menu Groups: Primary modules at the top, Portals at the very bottom
  const menuGroups: SidebarMenuGroup[] = useMemo(
    () => [
      ...buildSidebarMainGroups({
        studentsCount: students.length,
        pendingAdmissions,
        studentPerformancesCount: studentPerformances.length,
        teachersCount: teachers.length,
        dueCount,
        issuedDocsCount: issuedDocuments.length,
      }),
      ...buildSidebarPortalGroups(),
    ],
    [students.length, pendingAdmissions, studentPerformances.length, dueCount, teachers.length, issuedDocuments.length]
  );

  // Filter groups and items based on role & search query (Role-tailored experience)
  const filteredGroups = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();

    const isActiveSuperAdmin = isSuper && currentUserRole === 'super_admin';

    return menuGroups
      .map((grp) => {
        // Strict Multi-Tenant Security Isolation: Super Admin platform is 100% hidden unless active super_admin
        if (grp.groupKey === 'super_admin' && !isActiveSuperAdmin) {
          return null;
        }

        // Role-tailored filtering for student and guardian: show Main Dashboard (core) and Student & Guardian Panel
        if (isStudentOrGuardian) {
          if (grp.groupKey !== 'core' && grp.groupKey !== 'student_portal') {
            return null;
          }
        }

        // Role check strictly against active currentUserRole
        if (grp.roles && !grp.roles.includes('all')) {
          const hasGroupRole =
            isActiveSuperAdmin ||
            grp.roles.includes(currentUserRole);
          if (!hasGroupRole) return null;
        }

        // Filter individual items strictly against active currentUserRole
        const allowedItems = grp.items.filter((item) => {
          if (item.targetView === 'super_admin' && !isActiveSuperAdmin) {
            return false;
          }

          const hasItemRole =
            item.roles.includes('all') ||
            isActiveSuperAdmin ||
            item.roles.includes(currentUserRole);

          if (!hasItemRole) return false;

          if (q) {
            return (
              item.labelBn.toLowerCase().includes(q) ||
              item.labelEn.toLowerCase().includes(q) ||
              item.id.toLowerCase().includes(q)
            );
          }
          return true;
        });

        if (allowedItems.length === 0) return null;

        return { ...grp, items: allowedItems };
      })
      .filter((grp): grp is NonNullable<typeof grp> => grp !== null);
  }, [menuGroups, currentUserRole, isSuper, isStudentOrGuardian, menuSearch]);

  const handleItemClick = (item: SidebarMenuItem) => {
    if (item.targetView === 'teacher_portal') {
      navigateToTeacherTab((item.targetTab || 'routine') as any);
    } else if (item.targetView === 'student_portal') {
      navigateToStudentTab((item.targetTab || 'diary') as any);
    } else if (item.targetView === 'super_admin') {
      navigateToSuperAdminTab((item.targetTab || 'dashboard') as any);
    } else {
      setCurrentView(item.id as any);
    }

    if (window.innerWidth < 1280) {
      setCollapsed(true);
    }
  };

  const isItemActive = (item: SidebarMenuItem) => {
    if (item.targetView === 'teacher_portal') {
      return currentView === 'teacher_portal' && (teacherPortalTab || 'routine') === item.targetTab;
    }
    if (item.targetView === 'student_portal') {
      return currentView === 'student_portal' && (studentPortalTab || 'diary') === item.targetTab;
    }
    if (item.targetView === 'super_admin') {
      return currentView === 'super_admin' && (superAdminTab || 'dashboard') === item.targetTab;
    }
    return currentView === item.id;
  };

  const brandColor = institution.theme_color || institution.primary_brand_color || '#047857';

  return (
    <>
      {/* Mobile Overlay */}
      {!collapsed && (
        <div
          className="lg:hidden fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40"
          onClick={() => setCollapsed(true)}
        />
      )}
      <aside
        className={`fixed lg:sticky top-16 h-[calc(100dvh-4rem)] bg-white dark:bg-slate-900 border-r rtl:border-l rtl:border-r-0 border-slate-200 dark:border-slate-800 transition-all duration-300 z-50 flex flex-col shrink-0 no-print ${
          collapsed ? '-translate-x-full lg:translate-x-0 w-16' : 'translate-x-0 w-64 sm:w-72 max-w-[84vw]'
        }`}
      >
        {/* Sidebar Header with Title & Close/Expand Icon */}
        <div className="px-3 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-800/40">
          {!collapsed ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-2 h-2 rounded-full bg-emerald-600 shrink-0"></div>
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                  {currentLanguage === 'en' ? 'Modules & Portals' : 'মডিউল ও পোর্টাল ডিরেক্টরি'}
                </span>
              </div>
              <button
                id="sidebar-close-btn"
                onClick={() => setCollapsed(true)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                title="মেনু সংকুচিত / লুকান"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <button
              id="sidebar-expand-top-btn"
              onClick={() => setCollapsed(false)}
              className="w-full flex items-center justify-center p-1 rounded-lg text-emerald-600 dark:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="মেনু প্রসারিত করুন"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Search input when expanded */}
        {!collapsed && (
          <div className="px-2.5 pt-2.5 pb-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
              <input
                type="text"
                placeholder={currentLanguage === 'en' ? 'Search module or tab...' : 'মডিউল বা ট্যাব খুঁজুন...'}
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-800 dark:text-slate-200 placeholder:text-slate-400"
              />
              {menuSearch && (
                <button
                  onClick={() => setMenuSearch('')}
                  className="absolute right-2 top-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        )}

        <SidebarMenuGroupList
          filteredGroups={filteredGroups}
          collapsed={collapsed}
          currentLanguage={currentLanguage}
          brandColor={brandColor}
          isItemActive={isItemActive}
          onItemClick={handleItemClick}
        />

        {/* Collapse Toggle Footer */}
        <div className="p-2 border-t border-slate-100 dark:border-slate-800">
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-xs font-medium cursor-pointer"
            title={collapsed ? 'প্রসারিত করুন' : 'সংকুচিত করুন'}
          >
            <ChevronRight
              className={`w-4 h-4 transition-transform duration-200 ${
                collapsed ? 'rotate-0' : 'rotate-180 rtl:rotate-0'
              }`}
            />
          </button>
        </div>
      </aside>
    </>
  );
};
