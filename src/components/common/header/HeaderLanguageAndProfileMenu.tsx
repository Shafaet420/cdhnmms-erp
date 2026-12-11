import React from 'react';
import { Globe, CheckCircle2, ChevronDown, ShieldCheck, Lock, LogOut } from 'lucide-react';
import { Language, UserRole } from '../../../types';
import { HeaderRoleMeta } from './headerNotificationsHelper';

interface HeaderLanguageAndProfileMenuProps {
  langDropdownRef: React.RefObject<HTMLDivElement | null>;
  roleDropdownRef: React.RefObject<HTMLDivElement | null>;
  showLangDropdown: boolean;
  onToggleLangDropdown: () => void;
  onSelectLanguage: (lang: Language) => void;
  currentLanguage: Language;
  showRoleDropdown: boolean;
  onToggleRoleDropdown: () => void;
  onCloseRoleDropdown: () => void;
  currentUserRole: UserRole;
  currentUserDetails: any;
  institutionPrincipalName?: string;
  currentRoleMeta: HeaderRoleMeta;
  switchableRoles: HeaderRoleMeta[];
  onRoleSelect: (role: UserRole) => void;
  onOpenPasswordModal: () => void;
  onLogout: () => void;
  t: (key: any) => string;
}

export const HeaderLanguageAndProfileMenu: React.FC<HeaderLanguageAndProfileMenuProps> = ({
  langDropdownRef,
  roleDropdownRef,
  showLangDropdown,
  onToggleLangDropdown,
  onSelectLanguage,
  currentLanguage,
  showRoleDropdown,
  onToggleRoleDropdown,
  onCloseRoleDropdown,
  currentUserRole,
  currentUserDetails,
  institutionPrincipalName,
  currentRoleMeta,
  switchableRoles,
  onRoleSelect,
  onOpenPasswordModal,
  onLogout,
  t,
}) => {
  const isPlatformSuperAdminAccount =
    currentUserRole === 'super_admin' ||
    currentUserDetails?.id === 'admin' ||
    currentUserDetails?.id === 'usr-admin-01';

  const resolvedProfileName =
    !isPlatformSuperAdminAccount &&
    (currentUserRole === 'principal' ||
      currentUserRole === 'institution_admin' ||
      currentUserDetails?.role === 'principal' ||
      (Array.isArray(currentUserDetails?.roles) && currentUserDetails.roles.includes('principal')) ||
      String(currentUserDetails?.id || '').startsWith('usr-admin-')) &&
    institutionPrincipalName
      ? institutionPrincipalName
      : currentUserDetails?.name || t(currentUserRole as any);

  return (
    <>
      {/* LANGUAGE SELECTOR */}
      <div className="relative" ref={langDropdownRef}>
        <button
          onClick={onToggleLangDropdown}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer"
          title="ভাষা পরিবর্তন করুন"
        >
          <Globe className="w-3.5 h-3.5 text-slate-400" />
          <span className="hidden sm:inline">
            {currentLanguage === 'bn' ? 'বাং' : currentLanguage === 'en' ? 'EN' : 'عر'}
          </span>
        </button>

        {showLangDropdown && (
          <div className="absolute right-0 rtl:left-0 rtl:right-auto mt-2 w-32 bg-white dark:bg-slate-900 rounded-xl shadow-lg border border-slate-200 dark:border-slate-800 py-1 z-50 animate-in fade-in zoom-in-95">
            <button
              onClick={() => onSelectLanguage('bn')}
              className={`w-full px-3 py-2 text-left rtl:text-right text-xs flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                currentLanguage === 'bn' ? 'font-bold text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>বাংলা</span>
              {currentLanguage === 'bn' && <CheckCircle2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => onSelectLanguage('en')}
              className={`w-full px-3 py-2 text-left rtl:text-right text-xs flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                currentLanguage === 'en' ? 'font-bold text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>English</span>
              {currentLanguage === 'en' && <CheckCircle2 className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => onSelectLanguage('ar')}
              className={`w-full px-3 py-2 text-left rtl:text-right text-xs flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer ${
                currentLanguage === 'ar' ? 'font-bold text-indigo-600 dark:text-indigo-400' : 'text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>العربية</span>
              {currentLanguage === 'ar' && <CheckCircle2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        )}
      </div>

      {/* USER PROFILE & ROLE SWITCHER */}
      <div className="relative" ref={roleDropdownRef}>
        <button
          onClick={onToggleRoleDropdown}
          className="flex items-center gap-2 pl-1.5 pr-2.5 py-1.5 rounded-xl text-xs font-medium bg-slate-50 hover:bg-slate-100 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 transition-colors cursor-pointer"
          title="ইউজার প্রোফাইল ও ভূমিকা"
        >
          <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
            {resolvedProfileName
              ? resolvedProfileName.charAt(0).toUpperCase()
              : (currentUserRole ? currentUserRole.charAt(0).toUpperCase() : 'U')}
          </div>
          <div className="text-left rtl:text-right hidden sm:block max-w-[120px]">
            <span className="block font-bold text-slate-800 dark:text-slate-200 truncate text-[11px] leading-tight">
              {resolvedProfileName}
            </span>
            <span className="block text-[10px] text-slate-400 truncate leading-tight mt-0.5">
              {currentLanguage === 'bn' ? currentRoleMeta.labelBn : currentRoleMeta.labelEn}
            </span>
          </div>
          <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:block" />
        </button>

        {showRoleDropdown && (
          <>
            <div
              className="fixed inset-0 z-40 bg-slate-950/20 backdrop-blur-2xs sm:hidden"
              onClick={onCloseRoleDropdown}
              aria-hidden="true"
            />
            <div className="fixed sm:absolute top-16 sm:top-full right-3 sm:right-0 rtl:left-3 sm:rtl:left-0 rtl:right-auto mt-2 w-72 max-w-[calc(100vw-1.5rem)] max-h-[82dvh] overflow-y-auto bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 py-2 z-50 animate-in fade-in zoom-in-95">
              {/* User Profile Card */}
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center text-sm font-bold shadow-xs shrink-0">
                    {resolvedProfileName
                      ? resolvedProfileName.charAt(0).toUpperCase()
                      : (currentUserRole ? currentUserRole.charAt(0).toUpperCase() : 'U')}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {resolvedProfileName}
                    </p>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      <span>{currentRoleMeta.icon} {currentLanguage === 'bn' ? currentRoleMeta.labelBn : currentRoleMeta.labelEn}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Role Switcher (If multiple roles authorized) */}
              {switchableRoles.length > 1 ? (
                <>
                  <div className="px-4 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    <span>{t('switchRole')} ({switchableRoles.length})</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400">অনুমোদিত</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto py-1">
                    {switchableRoles.map((item) => (
                      <button
                        key={item.role}
                        onClick={() => onRoleSelect(item.role)}
                        className={`w-full px-4 py-2 text-left rtl:text-right text-xs flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                          currentUserRole === item.role
                            ? 'bg-indigo-50/70 dark:bg-indigo-950/40 font-bold text-indigo-700 dark:text-indigo-300'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <span>{item.icon}</span>
                          <span className="truncate">{currentLanguage === 'bn' ? item.labelBn : item.labelEn}</span>
                        </span>
                        {currentUserRole === item.role && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                  <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>ভূমিকা সুরক্ষিত ও লক করা</span>
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="pt-1">
                <button
                  onClick={() => {
                    onCloseRoleDropdown();
                    onOpenPasswordModal();
                  }}
                  className="w-full text-left rtl:text-right px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 text-slate-400" />
                  <span>পাসওয়ার্ড ও নিরাপত্তা</span>
                </button>

                <button
                  onClick={() => {
                    onLogout();
                    onCloseRoleDropdown();
                  }}
                  className="w-full text-left rtl:text-right px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-600" />
                  <span>লগআউট করুন</span>
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
};
