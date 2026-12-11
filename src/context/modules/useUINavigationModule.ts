import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { safeStorage } from '../../utils/safeStorage';
import { Language, ThemeMode } from '../../types';
import { TeacherPortalTab, StudentPortalTab, SuperAdminTab, ToastMessage } from './types';

export function useUINavigationModule() {
  const [currentLanguage, setCurrentLanguageState] = useState<Language>(() => {
    const saved = safeStorage.getItem('cdhnms_language');
    return saved === 'en' || saved === 'ar' || saved === 'bn' ? saved : 'bn';
  });

  const setCurrentLanguage = useCallback((lang: Language) => {
    setCurrentLanguageState(lang);
    safeStorage.setItem('cdhnms_language', lang);
  }, []);

  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = safeStorage.getItem('cdhnms_theme_mode');
      if (saved === 'dark' || saved === 'light') {
        if (typeof document !== 'undefined') {
          if (saved === 'dark') {
            document.documentElement.classList.add('dark');
          } else {
            document.documentElement.classList.remove('dark');
          }
        }
        return saved;
      }
      if (
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
      ) {
        if (typeof document !== 'undefined') {
          document.documentElement.classList.add('dark');
        }
        return 'dark';
      }
    } catch {}
    return 'light';
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (themeMode === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
      safeStorage.setItem('cdhnms_theme_mode', themeMode);
    }
  }, [themeMode]);

  const toggleThemeMode = useCallback(() => {
    setThemeMode((prev) => {
      const next = prev === 'light' ? 'dark' : 'light';
      if (typeof document !== 'undefined') {
        if (next === 'dark') {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      }
      safeStorage.setItem('cdhnms_theme_mode', next);
      return next;
    });
  }, []);

  const [currentView, setCurrentView] = useState<string>('public_website');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(() => {
    try {
      if (typeof window !== 'undefined') {
        return window.innerWidth >= 1024;
      }
    } catch {}
    return true;
  });

  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const [teacherPortalTab, setTeacherPortalTab] = useState<TeacherPortalTab>('routine');
  const [studentPortalTab, setStudentPortalTab] = useState<StudentPortalTab>('diary');
  const [superAdminTab, setSuperAdminTab] = useState<SuperAdminTab>('dashboard');

  const navigateToTeacherTab = useCallback((tab: TeacherPortalTab) => {
    setTeacherPortalTab(tab);
    setCurrentView('teacher_portal');
  }, []);

  const navigateToStudentTab = useCallback((tab: StudentPortalTab) => {
    setStudentPortalTab(tab);
    setCurrentView('student_portal');
  }, []);

  const navigateToSuperAdminTab = useCallback((tab: SuperAdminTab) => {
    setSuperAdminTab(tab);
    setCurrentView('super_admin');
  }, []);

  const [toast, setToast] = useState<ToastMessage>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info') => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
      setToast({ message, type });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 3200);
    },
    []
  );

  return useMemo(
    () => ({
      currentLanguage,
      setCurrentLanguage,
      themeMode,
      setThemeMode,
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
    }),
    [
      currentLanguage,
      setCurrentLanguage,
      themeMode,
      toggleThemeMode,
      currentView,
      selectedStudentId,
      isSidebarOpen,
      toggleSidebar,
      teacherPortalTab,
      studentPortalTab,
      superAdminTab,
      navigateToTeacherTab,
      navigateToStudentTab,
      navigateToSuperAdminTab,
      toast,
      showToast,
    ]
  );
}
