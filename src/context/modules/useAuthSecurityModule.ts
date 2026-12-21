import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { auth, signInWithEmailAndPassword, syncUserProfileToFirestore } from '../../lib/firebase-client';
import {
  safeStorage,
  getApiHeaders,
  invalidateSettingsBundleCache,
  fetchWithAuthRetry,
  extractNonSecretSessionMarker,
  ensureServerSessionToken,
  resetSessionRefreshCooldown,
} from '../../utils/safeStorage';
import {
  Institution,
  User,
  UserRole,
  InstitutionSecuritySettings,
} from '../../types';
import { initialSecuritySettings } from '../../mock/initialData';
import { setInstitutionUrlHash } from '../../utils/tenantRouting';
import {
  hashPassword,
  verifyPasswordHash,
  validatePasswordStrength,
} from '../../utils/securityCrypto';
import {
  canDeleteTarget,
  canManageUserTarget,
  hasDeleteAuthority,
  isAutoLogoutExemptActor,
  TOP_ADMIN_ROLES,
} from '../../utils/deletePermissions';
import { AddAuditLogFn } from './types';
import { DEFAULT_SYSTEM_USERS, createDefaultUserPasswordsMap } from './defaultSystemUsers';

const DELETED_CUSTOM_USER_IDS_KEY = 'cdhnms_deleted_custom_user_ids';

const readDeletedCustomUserIds = (): Set<string> => {
  const arr = safeStorage.getJSON<string[]>(DELETED_CUSTOM_USER_IDS_KEY, []);
  return new Set(Array.isArray(arr) ? arr.filter(Boolean) : []);
};

const addDeletedCustomUserId = (id: string) => {
  if (!id) return;
  const set = readDeletedCustomUserIds();
  set.add(id);
  safeStorage.setJSON(DELETED_CUSTOM_USER_IDS_KEY, Array.from(set));
};

const removeDeletedCustomUserId = (id: string) => {
  if (!id) return;
  const set = readDeletedCustomUserIds();
  if (set.delete(id)) {
    safeStorage.setJSON(DELETED_CUSTOM_USER_IDS_KEY, Array.from(set));
  }
};

export const useAuthBaseState = (opts?: {
  showToast?: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}) => {
  const showBaseToast = opts?.showToast;
  const [currentUserDetails, setCurrentUserDetailsState] = useState<any>(() => {
    const saved = safeStorage.getItem('cdhnms_user_details');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.id) return parsed;
      } catch (e) {}
    }
    return null;
  });

  const [currentUserRole, setCurrentUserRoleState] = useState<UserRole>(() => {
    const savedDetails = safeStorage.getItem('cdhnms_user_details');
    if (savedDetails) {
      try {
        const parsed = JSON.parse(savedDetails);
        if (parsed && (parsed.role || (Array.isArray(parsed.roles) && parsed.roles.length > 0))) {
          const savedRole = safeStorage.getItem('cdhnms_current_role');
          const validRoles: UserRole[] = Array.isArray(parsed.roles) && parsed.roles.length > 0 ? parsed.roles : [parsed.role];
          if (savedRole && validRoles.includes(savedRole as UserRole)) {
            return savedRole as UserRole;
          }
          return (parsed.role || validRoles[0]) as UserRole;
        }
      } catch (e) {}
    }
    return 'guest' as any;
  });

  const [currentUserRoles, setCurrentUserRoles] = useState<UserRole[]>(() => {
    const saved = safeStorage.getItem('cdhnms_user_roles');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return ['guest' as any];
  });

  const setCurrentUserDetails = useCallback((details: any) => {
    setCurrentUserDetailsState(details);
    if (details) {
      safeStorage.setItem('cdhnms_user_details', JSON.stringify(details));
    } else {
      safeStorage.removeItem('cdhnms_user_details');
    }
  }, []);

  const isSuperAdminUser = Boolean(
    currentUserDetails &&
      ((Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
        currentUserDetails.role === 'super_admin')
  );

  // Security Sanitizer: Prevent persisted role mismatch or privilege escalation
  useEffect(() => {
    if (!currentUserDetails) {
      if ((currentUserRole as string) !== 'guest') {
        setCurrentUserRoleState('guest' as any);
        safeStorage.removeItem('cdhnms_current_role');
      }
      return;
    }

    if (!isSuperAdminUser) {
      const assignedRoles: UserRole[] =
        Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.length > 0
          ? currentUserDetails.roles
          : currentUserDetails.role
          ? [currentUserDetails.role]
          : [];
      if (assignedRoles.length > 0 && !assignedRoles.includes(currentUserRole)) {
        console.warn(`[Security Check] Resetting invalid role '${currentUserRole}' to authorized role '${assignedRoles[0]}'.`);
        setCurrentUserRoleState(assignedRoles[0]);
        safeStorage.setItem('cdhnms_current_role', assignedRoles[0]);
      }
    }
  }, [currentUserDetails, currentUserRole, isSuperAdminUser]);

  const [securitySettings, setSecuritySettings] = useState<InstitutionSecuritySettings>(() => {
    const activeInstId = safeStorage.getItem('cdhnms_active_institution_id') || 'inst-001';
    const perTenant = safeStorage.getJSON<InstitutionSecuritySettings | null>(
      `cdhnms_security_settings_${activeInstId}`,
      null
    );
    if (perTenant) {
      return { ...initialSecuritySettings, ...perTenant, institution_id: activeInstId };
    }
    const legacy = safeStorage.getJSON('cdhnms_security_settings', initialSecuritySettings);
    if (!legacy.institution_id || legacy.institution_id === activeInstId) {
      return { ...initialSecuritySettings, ...legacy, institution_id: activeInstId };
    }
    return { ...initialSecuritySettings, institution_id: activeInstId };
  });

  const securitySettingsRef = useRef(securitySettings);
  securitySettingsRef.current = securitySettings;

  const stripSecuritySecretsForStorage = (sec: InstitutionSecuritySettings) => {
    const copy: Record<string, any> = { ...sec };
    delete copy.hmac_secret_salt;
    return copy;
  };

  const updateSecuritySettings = useCallback(
    async (updated: Partial<InstitutionSecuritySettings>): Promise<boolean> => {
      const prev = securitySettingsRef.current;
      const activeInstId =
        updated.institution_id ||
        safeStorage.getItem('cdhnms_active_institution_id') ||
        prev.institution_id ||
        'inst-001';
      const base =
        prev.institution_id === activeInstId
          ? prev
          : {
              ...initialSecuritySettings,
              ...safeStorage.getJSON<Partial<InstitutionSecuritySettings>>(
                `cdhnms_security_settings_${activeInstId}`,
                {}
              ),
              institution_id: activeInstId,
            };
      const next: InstitutionSecuritySettings = {
        ...base,
        ...updated,
        institution_id: activeInstId,
      };
      securitySettingsRef.current = next;
      setSecuritySettings(next);
      const nextForStorage = stripSecuritySecretsForStorage(next);
      safeStorage.setJSON(`cdhnms_security_settings_${activeInstId}`, nextForStorage);
      safeStorage.setJSON('cdhnms_security_settings', nextForStorage);

      try {
        const res = await fetchWithAuthRetry(
          '/api/settings/security',
          {
            method: 'PUT',
            headers: getApiHeaders(activeInstId, { 'Content-Type': 'application/json' }),
            body: JSON.stringify(next),
          },
          activeInstId
        );
        const json = await res.json().catch(() => ({}));
        if (res.ok && json?.success !== false) {
          const authoritative =
            json?.data && typeof json.data === 'object'
              ? { ...next, ...json.data, institution_id: activeInstId }
              : next;
          securitySettingsRef.current = authoritative;
          setSecuritySettings(authoritative);
          const authForStorage = stripSecuritySecretsForStorage(authoritative);
          safeStorage.setJSON(`cdhnms_security_settings_${activeInstId}`, authForStorage);
          safeStorage.setJSON('cdhnms_security_settings', authForStorage);
          invalidateSettingsBundleCache(activeInstId);
          return true;
        }
        // Rollback local state on server rejection
        securitySettingsRef.current = prev;
        setSecuritySettings(prev);
        safeStorage.setJSON(`cdhnms_security_settings_${activeInstId}`, stripSecuritySecretsForStorage(base));
        safeStorage.setJSON('cdhnms_security_settings', stripSecuritySecretsForStorage(prev));
        showBaseToast?.(
          String(json?.error || 'সার্ভারে নিরাপত্তা নীতিমালা সংরক্ষণ করা যায়নি।'),
          'error'
        );
        return false;
      } catch (err) {
        console.warn('Security settings server sync error:', err);
        securitySettingsRef.current = prev;
        setSecuritySettings(prev);
        safeStorage.setJSON(`cdhnms_security_settings_${activeInstId}`, stripSecuritySecretsForStorage(base));
        safeStorage.setJSON('cdhnms_security_settings', stripSecuritySecretsForStorage(prev));
        showBaseToast?.('নেটওয়ার্ক ত্রুটির কারণে নিরাপত্তা নীতিমালা সংরক্ষণ করা যায়নি।', 'error');
        return false;
      }
    },
    [showBaseToast]
  );

  return {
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
  };
};

interface UseAuthSecurityModuleParams {
  currentUserDetails: any;
  setCurrentUserDetailsState: React.Dispatch<React.SetStateAction<any>>;
  setCurrentUserDetails: (details: any) => void;
  currentUserRole: UserRole;
  setCurrentUserRoleState: React.Dispatch<React.SetStateAction<UserRole>>;
  currentUserRoles: UserRole[];
  setCurrentUserRoles: React.Dispatch<React.SetStateAction<UserRole[]>>;
  isSuperAdminUser: boolean;
  securitySettings: InstitutionSecuritySettings;
  activeInstitutionId: string;
  institution: Institution;
  institutions: Institution[];
  setInstitution: React.Dispatch<React.SetStateAction<Institution>>;
  setActiveInstitutionId: React.Dispatch<React.SetStateAction<string>>;
  setCurrentView: (view: string) => void;
  setSelectedStudentId: (id: string | null) => void;
  addAuditLog: AddAuditLogFn;
  moveToRecycleBin: (item: any) => void;
  isOnline?: boolean;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export const useAuthSecurityModule = ({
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
}: UseAuthSecurityModuleParams) => {
  const hasRole = (role: UserRole | string): boolean => {
    if (isSuperAdminUser) return true;
    return currentUserRole === role || (Array.isArray(currentUserRoles) && currentUserRoles.includes(role as UserRole));
  };

  const hasPermission = (permissionKey: string): boolean => {
    if (isSuperAdminUser) return true;
    if (currentUserDetails?.permissions?.includes('all') || currentUserDetails?.permissions?.includes(permissionKey)) return true;
    return false;
  };

  const [userPasswords, setUserPasswords] = useState<Record<string, string>>(() => {
    const defaultHashed = hashPassword('123456');
    const doubleHashed123456 = hashPassword(defaultHashed);
    const tripleHashed123456 = hashPassword(doubleHashed123456);
    const quadHashed123456 = hashPassword(tripleHashed123456);
    const adminHashed = hashPassword('admin');
    const doubleHashedAdmin = hashPassword(adminHashed);
    const tripleHashedAdmin = hashPassword(doubleHashedAdmin);

    const saved = safeStorage.getItem('cdhnms_user_passwords');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const upgraded: Record<string, string> = {};
          let healedAny = false;
          for (const [k, v] of Object.entries(parsed)) {
            const strVal = String(v || '').trim();
            const rawHex = strVal.replace(/^sha256\$/, '');
            if (
              rawHex === doubleHashed123456 ||
              rawHex === tripleHashed123456 ||
              rawHex === quadHashed123456
            ) {
              upgraded[k] = defaultHashed;
              healedAny = true;
            } else if (rawHex === doubleHashedAdmin || rawHex === tripleHashedAdmin) {
              upgraded[k] = adminHashed;
              healedAny = true;
            } else if (/^[a-f0-9]{64}$/i.test(rawHex)) {
              upgraded[k] = rawHex.toLowerCase();
            } else {
              upgraded[k] = hashPassword(strVal || '123456');
              healedAny = true;
            }
          }
          if (healedAny) {
            safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(upgraded));
          }
          return upgraded;
        }
      } catch (e) {}
    }
    return createDefaultUserPasswordsMap(defaultHashed);
  });

  const [failedLoginAttempts, setFailedLoginAttempts] = useState<Record<string, { count: number; lockUntil: number }>>({});

  const [customUsers, setCustomUsers] = useState<User[]>(() => {
    const deletedIds = readDeletedCustomUserIds();
    const saved = safeStorage.getItem('cdhnms_custom_users');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const existingIds = new Set(parsed.map((u: any) => u.id));
          const missing = DEFAULT_SYSTEM_USERS.filter((u) => !existingIds.has(u.id) && !deletedIds.has(u.id));
          return missing.length > 0 ? [...parsed, ...missing] : parsed;
        }
      } catch (e) {}
    }
    return DEFAULT_SYSTEM_USERS.filter((u) => !deletedIds.has(u.id));
  });

  // Sync newly provisioned initial institution admin from server into local customUsers list
  useEffect(() => {
    const handleProvisionedAdmin = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!detail || !detail.id || !detail.username) return;
      const newUser: User = {
        id: String(detail.id),
        username: String(detail.username),
        name: String(detail.name || 'প্রতিষ্ঠান অ্যাডমিন'),
        email: detail.email ? String(detail.email) : '',
        mobile: detail.mobile ? String(detail.mobile) : '',
        role: 'institution_admin',
        roles: ['institution_admin'],
        status: 'active',
        institution_id: String(detail.institution_id || 'inst-001'),
        created_at: String(detail.created_at || new Date().toISOString()),
      };
      setCustomUsers((prev) => {
        if (prev.some((u) => u.id === newUser.id)) return prev;
        const next = [newUser, ...prev];
        safeStorage.setItem('cdhnms_custom_users', JSON.stringify(next));
        return next;
      });
    };
    window.addEventListener('cdhnms_provisioned_admin_user', handleProvisionedAdmin);
    return () => window.removeEventListener('cdhnms_provisioned_admin_user', handleProvisionedAdmin);
  }, []);

  // Automatically sync principal/institution_admin user records & active session with institution.principal_name
  useEffect(() => {
    const instId = institution?.id || activeInstitutionId || 'inst-001';
    const principalName = institution?.principal_name?.trim();
    if (!principalName) return;

    const designationLabel = institution?.principal_designation?.trim() || 'মুহতামিম ও এডমিন';
    const formattedAdminName = `${principalName} (${designationLabel})`;

    setCustomUsers((prev) => {
      let changed = false;
      const next = prev.map((u) => {
        const uInst = u.institution_id || 'inst-001';
        const isInstPrincipalAdmin =
          uInst === instId &&
          u.role !== 'super_admin' &&
          !u.roles?.includes('super_admin') &&
          (u.role === 'principal' ||
            u.role === 'institution_admin' ||
            u.roles?.includes('principal') ||
            String(u.id || '').startsWith('usr-admin-'));
        if (isInstPrincipalAdmin && u.name !== formattedAdminName) {
          changed = true;
          return { ...u, name: formattedAdminName };
        }
        return u;
      });
      if (changed) {
        safeStorage.setItem('cdhnms_custom_users', JSON.stringify(next));
        return next;
      }
      return prev;
    });

    if (currentUserDetails) {
      const uInst = currentUserDetails.institution_id || 'inst-001';
      const isSuper =
        currentUserDetails.role === 'super_admin' ||
        (Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
        currentUserDetails.id === 'admin' ||
        currentUserDetails.id === 'usr-admin-01';
      const isPrincipalOrInstAdmin =
        !isSuper &&
        uInst === instId &&
        (currentUserDetails.role === 'principal' ||
          currentUserDetails.role === 'institution_admin' ||
          (Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('principal')) ||
          String(currentUserDetails.id || '').startsWith('usr-admin-'));

      if (isPrincipalOrInstAdmin) {
        const desiredName =
          currentUserDetails.type === 'teacher' ? principalName : formattedAdminName;
        if (currentUserDetails.name !== desiredName) {
          const updatedDetails = { ...currentUserDetails, name: desiredName };
          setCurrentUserDetailsState(updatedDetails);
          safeStorage.setItem('cdhnms_user_details', JSON.stringify(updatedDetails));
        }
      }
    }
  }, [
    institution?.id,
    institution?.principal_name,
    institution?.principal_designation,
    activeInstitutionId,
    currentUserDetails,
    setCurrentUserDetailsState,
  ]);

  // Session Security States: Inactivity & Single Device Concurrency
  const [isIdleWarningOpen, setIsIdleWarningOpen] = useState<boolean>(false);
  const isIdleWarningOpenRef = useRef<boolean>(false);
  isIdleWarningOpenRef.current = isIdleWarningOpen;
  const [idleSecondsRemaining, setIdleSecondsRemaining] = useState<number>(60);
  const lastActivityRef = useRef<number>(Date.now());
  const [isConcurrentSessionModalOpen, setIsConcurrentSessionModalOpen] = useState<boolean>(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(() => {
    const savedDetails = safeStorage.getJSON<any>('cdhnms_user_details', null);
    if (savedDetails?.id) {
      const marker = safeStorage.getItem(`cdhnms_active_session_${savedDetails.id}`);
      if (marker) return extractNonSecretSessionMarker(marker);
    }
    const memToken = safeStorage.getItem('cdhnms_current_session_token');
    return memToken ? extractNonSecretSessionMarker(memToken) : null;
  });

  const resetInactivityTimer = useCallback(() => {
    lastActivityRef.current = Date.now();
    if (isIdleWarningOpenRef.current) {
      setIsIdleWarningOpen(false);
    }
  }, []);

  const dismissConcurrentSessionModal = useCallback(() => {
    setIsConcurrentSessionModalOpen(false);
  }, []);

  const checkPassword = (userId: string, inputPass: string, defaultPass: string, altId?: string) => {
    const cleanInput = (inputPass || '').trim();
    const cleanDefault = (defaultPass || '').trim();
    if (!cleanInput) return false;
    const isPhoneStyleInput = /^[\d+\-\s()]+$/.test(cleanInput);
    const storedPass = userPasswords[userId] ?? (altId ? userPasswords[altId] : undefined);
    const singleHashInput = hashPassword(cleanInput);

    if (storedPass !== undefined) {
      const cleanStored = storedPass.trim().replace(/^sha256\$/, '');
      if (
        verifyPasswordHash(cleanInput, cleanStored) ||
        cleanStored === hashPassword(singleHashInput) ||
        cleanStored === hashPassword(hashPassword(singleHashInput))
      ) {
        if (cleanStored !== singleHashInput) {
          setUserPasswords((prev) => {
            const next = { ...prev, [userId]: singleHashInput };
            if (altId) next[altId] = singleHashInput;
            safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(next));
            return next;
          });
        }
        return true;
      }
      const numInput = cleanInput.replace(/\D/g, '');
      const numStored = cleanStored.replace(/\D/g, '');
      if (isPhoneStyleInput && numInput.length >= 6 && numStored.length >= 6 && numInput === numStored && !/^[a-f0-9]{64}$/i.test(cleanStored)) {
        return true;
      }
    } else {
      // No custom password override stored for this account: accept standard seed default digest
      if (cleanInput === '123456' || verifyPasswordHash(cleanInput, hashPassword('123456'))) {
        return true;
      }
    }

    if (cleanDefault) {
      if (cleanInput === cleanDefault || verifyPasswordHash(cleanInput, cleanDefault)) return true;
      const numInput = cleanInput.replace(/\D/g, '');
      const numDefault = cleanDefault.replace(/\D/g, '');
      if (isPhoneStyleInput && numInput.length >= 6 && numDefault.length >= 6 && numInput === numDefault) return true;
    }

    return false;
  };

  const purgeSensitiveSessionCache = useCallback(() => {
    const exactKeysToPurge = [
      'cdhnms_user_roles',
      'cdhnms_current_role',
      'cdhnms_user_details',
      'cdhnms_current_session_token',
      'cdhnms_session_auth_proof',
      'cdhnms_user_passwords',
      'cdhnms_custom_users',
      'cdhnms_deleted_custom_user_ids',
      'cdhnms_payment_gateways',
      'cdhnms_sms_gateways',
      'cdhnms_sms_gateways_by_inst',
      'cdhnms_security_settings',
      'cdhnms_students',
      'cdhnms_teachers',
      'cdhnms_staff',
      'cdhnms_guardians',
      'cdhnms_admissions',
      'cdhnms_invoices',
      'cdhnms_transactions',
      'cdhnms_payroll_records',
      'cdhnms_exam_marks',
      'cdhnms_attendance',
      'cdhnms_audit',
      'cdhnms_docs',
      'cdhnms_daily_diaries',
      'cdhnms_seating_plans',
      'cdhnms_student_performances',
      'cdhnms_sms',
      'cdhnms_portal_notifications',
      'cdhnms_recycle_bin',
      'cdhnms_db_snapshots',
      'cdhnms_offline_queue',
    ];
    exactKeysToPurge.forEach((k) => safeStorage.removeItem(k));

    const prefixesToPurge = [
      'cdhnms_security_settings_',
      'cdhnms_ai_remarks_',
      'cdhnms_whatsapp_bot_',
      'cdhnms_biometric_devices_',
      'cdhnms_active_session_',
      'cdhnms_proxy_assignments_',
      'cdhnms_proxy_workload_',
      'cdhnms_saved_papers_',
    ];
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const keysToPurge: string[] = [];
        for (let i = 0; i < window.localStorage.length; i++) {
          const k = window.localStorage.key(i);
          if (k && prefixesToPurge.some((prefix) => k.startsWith(prefix))) {
            keysToPurge.push(k);
          }
        }
        keysToPurge.forEach((k) => safeStorage.removeItem(k));
      }
    } catch {
      // ignore storage enumeration errors
    }
    invalidateSettingsBundleCache();
  }, []);

  const logout = useCallback(() => {
    const existingToken = safeStorage.getItem('cdhnms_current_session_token');
    fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(existingToken ? { 'x-session-token': existingToken } : {}),
      },
      body: JSON.stringify(existingToken ? { sessionToken: existingToken } : {}),
    }).catch(() => {});
    setCurrentUserDetails(null);
    setCurrentUserRoleState('guest' as any);
    setCurrentUserRoles([]);
    purgeSensitiveSessionCache();
    setCurrentSessionId(null);
    setIsIdleWarningOpen(false);
    setCurrentView('public_website');
    if (institution?.id) {
      setInstitutionUrlHash(institution.id);
    }
    showToast('সফলভাবে লগআউট হয়েছে এবং নিরাপদভাবে সেশন ক্যাশ পরিষ্কার করা হয়েছে।', 'info');
  }, [institution?.id, purgeSensitiveSessionCache, setCurrentUserDetails, setCurrentUserRoleState, setCurrentUserRoles, setCurrentView, showToast]);

  const setCurrentUserRole = useCallback(
    (role: UserRole) => {
      if ((role as string) === 'guest') {
        setCurrentUserRoleState('guest' as any);
        safeStorage.removeItem('cdhnms_current_role');
        return;
      }

      if (!currentUserDetails) {
        showToast('❌ অনুগ্রহ করে প্রথমে সিস্টেমে লগইন করুন।', 'error');
        return;
      }

      const isSuper = Boolean(
        currentUserDetails &&
          ((Array.isArray(currentUserDetails.roles) && currentUserDetails.roles.includes('super_admin')) ||
            currentUserDetails.role === 'super_admin')
      );

      if (isSuper) {
        setCurrentUserRoleState(role);
        safeStorage.setItem('cdhnms_current_role', role);
        return;
      }

      if (role === 'super_admin') {
        console.warn(`[RBAC Security Alert] Blocked unauthorized super_admin escalation attempt by '${currentUserDetails.id}'.`);
        addAuditLog(
          'OVERRIDE',
          'SECURITY_RBAC',
          currentUserDetails.id,
          `অননুমোদিত সুপার অ্যাডমিন রোলে পরিবর্তনের চেষ্টা প্রতিহত করা হয়েছে! ব্যবহারকারী '${currentUserDetails.id}' (${currentUserDetails.name || 'অজ্ঞাত'})।`,
          { severity: 'critical', compliance_tag: 'PRIVILEGE_ESCALATION_PREVENTED' }
        );
        showToast('❌ অনুমতি নেই: আপনি সুপার অ্যাডমিন রোলে প্রবেশ করতে পারবেন না।', 'error');
        return;
      }

      const assignedRoles: UserRole[] =
        Array.isArray(currentUserDetails?.roles) && currentUserDetails.roles.length > 0
          ? currentUserDetails.roles
          : currentUserDetails?.role
          ? [currentUserDetails.role]
          : [];

      if (assignedRoles.includes(role)) {
        setCurrentUserRoleState(role);
        safeStorage.setItem('cdhnms_current_role', role);
        addAuditLog('UPDATE', 'ROLE_SWITCH', currentUserDetails.id, `রোল পরিবর্তন করা হয়েছে: ${role}`);
      } else {
        console.warn(`[RBAC Security Alert] Blocked unauthorized role escalation attempt by user '${currentUserDetails.id}' to '${role}'.`);
        addAuditLog(
          'OVERRIDE',
          'SECURITY_RBAC',
          currentUserDetails.id,
          `অননুমোদিত রোল পরিবর্তনের চেষ্টা প্রতিহত করা হয়েছে! ব্যবহারকারী '${currentUserDetails.id}' (${currentUserDetails.name || 'অজ্ঞাত'}) অনুমোদনহীন রোল '${role}'-এ সুইচ করার চেষ্টা করেছিলেন।`,
          { severity: 'critical', compliance_tag: 'PRIVILEGE_ESCALATION_PREVENTED' }
        );
        showToast('❌ অনুমতি নেই: এই রোল ব্যবহারের অধিকার আপনার অ্যাকাউন্টে নেই।', 'error');
      }
    },
    [currentUserDetails, addAuditLog, showToast, setCurrentUserRoleState]
  );

  const isAutoLogoutExempt = useMemo(
    () =>
      isAutoLogoutExemptActor({
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
      }),
    [currentUserDetails, currentUserRole, currentUserRoles]
  );

  // 1. Session Inactivity Auto-Logout Effect (Ref-driven: zero re-renders on mousemove/scroll)
  useEffect(() => {
    if (isAutoLogoutExempt || !securitySettings.enable_inactivity_timeout) {
      if (isIdleWarningOpenRef.current) {
        setIsIdleWarningOpen(false);
      }
      return;
    }
    if (!currentUserDetails || (currentUserRole as string) === 'guest') return;

    lastActivityRef.current = Date.now();

    const onUserActivity = () => {
      lastActivityRef.current = Date.now();
      if (isIdleWarningOpenRef.current) {
        setIsIdleWarningOpen(false);
      }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, onUserActivity, { passive: true }));

    const timeoutMs = (securitySettings.inactivity_timeout_minutes || 15) * 60 * 1000;
    const warningMs = (securitySettings.inactivity_warning_seconds || 60) * 1000;

    const interval = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remainingMs = timeoutMs - elapsed;

      if (remainingMs <= 0) {
        setIsIdleWarningOpen(false);
        addAuditLog(
          'LOGIN',
          'SECURITY_SESSION',
          currentUserDetails.id,
          `সেশন নিষ্ক্রিয়তার কারণে (${securitySettings.inactivity_timeout_minutes} মিনিট কোনো অ্যাক্টিভিটি না থাকায়) স্বয়ংক্রিয় লগআউট সম্পন্ন হয়েছে।`,
          { severity: 'medium', compliance_tag: 'INACTIVITY_TIMEOUT_ENFORCEMENT' }
        );
        logout();
        showToast('নিষ্ক্রিয়তার কারণে সেশন বন্ধ হয়েছে। অনুগ্রহ করে পুনরায় লগইন করুন।', 'warning');
      } else if (remainingMs <= warningMs) {
        if (!isIdleWarningOpenRef.current) {
          setIsIdleWarningOpen(true);
        }
        setIdleSecondsRemaining(Math.max(1, Math.ceil(remainingMs / 1000)));
      } else if (isIdleWarningOpenRef.current) {
        setIsIdleWarningOpen(false);
      }
    }, 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onUserActivity));
      clearInterval(interval);
    };
  }, [
    isAutoLogoutExempt,
    currentUserDetails,
    currentUserRole,
    securitySettings.enable_inactivity_timeout,
    securitySettings.inactivity_timeout_minutes,
    securitySettings.inactivity_warning_seconds,
    logout,
    addAuditLog,
    showToast,
  ]);

  // 2. Concurrent Session Control Effect
  useEffect(() => {
    if (isAutoLogoutExempt || !securitySettings.enable_concurrent_session_block) {
      setIsConcurrentSessionModalOpen(false);
      return;
    }
    if (!currentUserDetails?.id || !currentSessionId) return;

    const userId = currentUserDetails.id;
    const storageKey = `cdhnms_active_session_${userId}`;

    const checkSessionAuthority = () => {
      const activeToken = safeStorage.getItem(storageKey);
      if (activeToken && activeToken !== currentSessionId) {
        setIsConcurrentSessionModalOpen(true);
        addAuditLog(
          'LOGIN',
          'SECURITY_SESSION',
          userId,
          `একযোগে একাধিক ডিভাইস লগইন শনাক্ত! অন্য ব্রাউজার/ডিভাইস থেকে লগইন করায় বর্তমান সেশনটি বাতিল করা হলো।`,
          { severity: 'high', compliance_tag: 'CONCURRENT_DEVICE_SESSION_PREVENTION' }
        );
        setCurrentUserDetails(null);
        setCurrentUserRoleState('guest' as any);
        setCurrentUserRoles([]);
        purgeSensitiveSessionCache();
        setCurrentSessionId(null);
        setIsIdleWarningOpen(false);
        setCurrentView('public_website');
      }
    };

    const interval = setInterval(checkSessionAuthority, 15000);

    const onStorageChange = (e: StorageEvent) => {
      if (e.key === storageKey && e.newValue && e.newValue !== currentSessionId) {
        checkSessionAuthority();
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkSessionAuthority();
      }
    };

    const onSameTabRefresh = (e: Event) => {
      const detail = (e as CustomEvent<{ uid?: string; sessionToken?: string }>)?.detail;
      if (detail?.uid === userId && detail?.sessionToken && detail.sessionToken !== currentSessionId) {
        setCurrentSessionId(detail.sessionToken);
      }
    };

    window.addEventListener('storage', onStorageChange);
    window.addEventListener('cdhnms_session_token_refreshed', onSameTabRefresh);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener('storage', onStorageChange);
      window.removeEventListener('cdhnms_session_token_refreshed', onSameTabRefresh);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [
    isAutoLogoutExempt,
    currentUserDetails?.id,
    currentSessionId,
    securitySettings.enable_concurrent_session_block,
    addAuditLog,
    purgeSensitiveSessionCache,
    setCurrentUserDetails,
    setCurrentUserRoleState,
    setCurrentUserRoles,
    setCurrentView,
  ]);

  // 3. Server Session Hydration & Expiry Handler (prevents zombie logged-in UI after expiry or server restart)
  useEffect(() => {
    if (!currentUserDetails?.id) return;

    const handleSessionExpired = () => {
      setCurrentUserDetails(null);
      setCurrentUserRoleState('guest' as any);
      setCurrentUserRoles([]);
      purgeSensitiveSessionCache();
      setCurrentSessionId(null);
      setIsIdleWarningOpen(false);
      setCurrentView('public_website');
      if (institution?.id) {
        setInstitutionUrlHash(institution.id);
      }
      showToast(
        'আপনার লগইন সেশনের মেয়াদ শেষ হয়েছে। নিরাপদে তথ্য সংরক্ষণ করতে অনুগ্রহ করে পুনরায় লগইন করুন।',
        'warning'
      );
    };

    window.addEventListener('cdhnms_session_expired', handleSessionExpired);

    const existingMemToken = safeStorage.getItem('cdhnms_current_session_token');
    if (!existingMemToken || !existingMemToken.startsWith('cdh_sess.v1.')) {
      const targetInst = currentUserDetails.institution_id || activeInstitutionId || institution?.id || 'inst-001';
      void ensureServerSessionToken(targetInst, false);
    }

    return () => {
      window.removeEventListener('cdhnms_session_expired', handleSessionExpired);
    };
  }, [
    currentUserDetails?.id,
    currentUserDetails?.institution_id,
    activeInstitutionId,
    institution?.id,
    purgeSensitiveSessionCache,
    setCurrentUserDetails,
    setCurrentUserRoleState,
    setCurrentUserRoles,
    setCurrentView,
    showToast,
  ]);

  const login = async (userId: string, inputPass: string, students: any[] = [], teachers: any[] = [], staffList: any[] = []) => {
    userId = userId.trim();
    if (!userId || !inputPass) {
      return { success: false, message: 'ইউজার আইডি এবং পাসওয়ার্ড দিন' };
    }

    const lockKey = userId.toLowerCase();
    const attemptRecord = failedLoginAttempts[lockKey] || { count: 0, lockUntil: 0 };
    const now = Date.now();
    if (attemptRecord.lockUntil > now) {
      const remainingSeconds = Math.ceil((attemptRecord.lockUntil - now) / 1000);
      addAuditLog(
        'LOGIN_FAILED',
        'AUTHENTICATION',
        userId,
        `লকআউট সক্রিয় থাকা অবস্থায় বারবার অননুমোদিত লগইনের চেষ্টা প্রতিরোধ করা হয়েছে (${remainingSeconds} সেকেন্ড বাকি)।`,
        { severity: 'high', compliance_tag: 'BRUTE_FORCE_PREVENTION' }
      );
      return {
        success: false,
        message: `⚠️ বারবার ভুল পাসওয়ার্ড দেওয়ার কারণে এই অ্যাকাউন্টে লগইন সাময়িকভাবে লক করা হয়েছে। অনুগ্রহ করে ${remainingSeconds} সেকেন্ড অপেক্ষা করুন।`,
      };
    }

    const registerFailure = (reason: string = 'পাসওয়ার্ড সঠিক নয়') => {
      const nextCount = (attemptRecord.count || 0) + 1;
      let nextLockUntil = 0;
      if (nextCount >= 5) {
        nextLockUntil = Date.now() + 5 * 60 * 1000;
      }
      setFailedLoginAttempts((prev) => ({
        ...prev,
        [lockKey]: { count: nextCount >= 5 ? 0 : nextCount, lockUntil: nextLockUntil },
      }));

      addAuditLog(
        'LOGIN_FAILED',
        'AUTHENTICATION',
        userId,
        `ব্যর্থ লগইন প্রচেষ্টা (#${nextCount}): ${reason}। ক্লায়েন্ট এনভায়রনমেন্ট চিহ্নিত করা হয়েছে।`,
        { severity: nextCount >= 4 ? 'high' : 'medium', compliance_tag: 'FAILED_AUTHENTICATION_ATTEMPT' }
      );

      if (nextCount >= 5) {
        return {
          success: false,
          message: '❌ পরপর ৫ বার ভুল পাসওয়ার্ড দেওয়ার কারণে এই অ্যাকাউন্টে লগইন ৫ মিনিটের জন্য লক করা হয়েছে।',
        };
      }
      const attemptsLeft = 5 - nextCount;
      return {
        success: false,
        message: `${reason} (অবশিষ্ট সুযোগ: ${attemptsLeft} বার)`,
      };
    };

    const registerSuccess = () => {
      setFailedLoginAttempts((prev) => {
        const next = { ...prev };
        delete next[lockKey];
        return next;
      });
    };

    const syncLoginInstitution = (instId?: string) => {
      if (!instId) return;
      const target = institutions.find((i) => i.id === instId);
      if (target) {
        setInstitution(target);
        setActiveInstitutionId(target.id);
        safeStorage.setItem('cdhnms_active_institution_id', target.id);
        safeStorage.setItem('cdhnms_institution', JSON.stringify(target));
      }
    };

    const currentInstId = institution?.id || activeInstitutionId || 'inst-001';

    const establishSession = async (
      uid: string,
      userName: string,
      role: string,
      rolesList: string[] = [role],
      instId: string = currentInstId,
      preIssuedToken?: string,
      verifiedPassword: string = inputPass,
      _allowOfflineFallback: boolean = false
    ): Promise<{ ok: boolean; error?: string }> => {
      let sessionToken = preIssuedToken || '';

      if (!sessionToken || !sessionToken.startsWith('cdh_sess.v1.')) {
        try {
          const res = await fetch('/api/auth/session', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
              'x-institution-id': instId,
            },
            body: JSON.stringify({
              uid,
              name: userName,
              role,
              roles: rolesList,
              institution_id: instId,
              password: verifiedPassword,
            }),
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success && data.sessionToken) {
            sessionToken = data.sessionToken;
          } else {
            return {
              ok: false,
              error: data?.error || 'পাসওয়ার্ড সঠিক নয় বা অ্যাকাউন্ট অনুমোদিত নয়',
            };
          }
        } catch {
          return {
            ok: false,
            error: 'সার্ভারের সাথে সংযোগ পাওয়া যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।',
          };
        }
      }

      if (!sessionToken || !sessionToken.startsWith('cdh_sess.v1.')) {
        return {
          ok: false,
          error: 'নিরাপদ সার্ভার সেশন তৈরি করা যায়নি।',
        };
      }

      registerSuccess();
      resetSessionRefreshCooldown();
      const sessionMarker = extractNonSecretSessionMarker(sessionToken);
      safeStorage.removeItem('cdhnms_session_auth_proof');
      safeStorage.setItem('cdhnms_current_session_token', sessionToken);
      safeStorage.setItem(`cdhnms_active_session_${uid}`, sessionMarker);
      invalidateSettingsBundleCache(instId);
      setCurrentSessionId(sessionMarker);
      lastActivityRef.current = Date.now();
      setIsIdleWarningOpen(false);
      setIsConcurrentSessionModalOpen(false);
      addAuditLog(
        'LOGIN',
        'AUTHENTICATION',
        uid,
        `${userName} (${role}) সফলভাবে সিস্টেমে লগইন করেছেন। HMAC-SHA256 স্বাক্ষরযুক্ত সেশন সুরক্ষিত করা হয়েছে।`,
        { severity: 'low', compliance_tag: 'USER_AUTHENTICATION_SUCCESS' }
      );
      return { ok: true };
    };

    try {
      if (userId.includes('@')) {
        const userCredential = await signInWithEmailAndPassword(auth, userId, inputPass);
        const token = await userCredential.user.getIdToken();
        const res = await fetch('/api/users/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            Authorization: `Bearer ${token}`,
            'X-Requested-With': 'XMLHttpRequest',
            'x-institution-id': currentInstId,
            'Content-Type': 'application/json',
          },
        });
        const data = await res.json();
        if (data.success) {
          const userRole = data.user.role || 'super_admin';
          const assignedRoles: UserRole[] = data.user.roles && data.user.roles.length > 0 ? data.user.roles : [userRole];

          const userInstId = data.user.institutionId ? String(data.user.institutionId) : data.user.institution_id || currentInstId;
          if (userRole !== 'super_admin' && userInstId !== currentInstId) {
            await auth.signOut();
            return registerFailure('ইউজার আইডি অথবা পাসওয়ার্ড সঠিক নয়');
          }

          const verifiedInstId = userRole === 'super_admin' ? currentInstId : userInstId;
          await syncUserProfileToFirestore(userCredential.user.uid, {
            email: data.user.email,
            role: userRole,
            institution_id: verifiedInstId,
            name: data.user.email,
          });

          const primaryRole: UserRole = (userRole || 'office_staff') as UserRole;
          const userObj = {
            id: data.user.uid,
            name: data.user.email,
            type: data.user.role || 'admin',
            role: primaryRole,
            institution_id: verifiedInstId,
            mobile: '',
            roles: assignedRoles,
            permissions: data.user.permissions || ['all'],
          };
          const sessRes = await establishSession(
            data.user.uid,
            data.user.email,
            primaryRole,
            assignedRoles,
            verifiedInstId,
            data.sessionToken,
            inputPass
          );
          if (!sessRes.ok) {
            await auth.signOut().catch(() => {});
            return registerFailure(sessRes.error || 'সেশন তৈরি করা যায়নি। পুনরায় চেষ্টা করুন।');
          }
          setCurrentUserRoleState(primaryRole);
          safeStorage.setItem('cdhnms_current_role', primaryRole);
          setCurrentUserRoles(assignedRoles);
          safeStorage.setItem('cdhnms_user_roles', JSON.stringify(assignedRoles));
          setCurrentUserDetailsState(userObj);
          safeStorage.setItem('cdhnms_user_details', JSON.stringify(userObj));
          setCurrentView('dashboard');
          return { success: true, message: 'লগইন সফল হয়েছে (Firebase Auth + Firestore Scoped)' };
        }
      }
    } catch (e: any) {
      console.log('Firebase login failed, checking server account authentication...', e.message);
    }

    // Admin check (strictly verified on server; never bypassed client-side)
    if (userId === 'admin') {
      const primaryRole: UserRole = 'super_admin';
      const assignedRoles: UserRole[] = ['super_admin'];
      const sessRes = await establishSession('admin', 'Super Admin', primaryRole, assignedRoles, currentInstId, undefined, inputPass, false);
      if (sessRes.ok) {
        const adminObj = {
          id: 'admin',
          name: 'Super Admin',
          type: 'admin',
          role: primaryRole,
          institution_id: currentInstId,
          mobile: 'admin',
          roles: assignedRoles,
          permissions: ['all'],
        };
        setCurrentUserRoleState(primaryRole);
        safeStorage.setItem('cdhnms_current_role', primaryRole);
        setCurrentUserRoles(assignedRoles);
        safeStorage.setItem('cdhnms_user_roles', JSON.stringify(assignedRoles));
        setCurrentUserDetailsState(adminObj);
        safeStorage.setItem('cdhnms_user_details', JSON.stringify(adminObj));
        setCurrentView('dashboard');
        return { success: true, message: 'লগইন সফল হয়েছে (অ্যাডমিন)' };
      }
      return registerFailure(sessRes.error || 'পাসওয়ার্ড সঠিক নয়');
    }

    // Student or Guardian check (prioritizing active institution first to prevent cross-tenant guardian_id collision)
    const matchesStudentOrGuardian = (s: any) =>
      s.student_id === userId ||
      s.id === userId ||
      s.admission_no === userId ||
      s.mobile === userId ||
      s.guardian_mobile === userId ||
      s.guardian_id === userId ||
      (s.guardian_mobile && userId.toUpperCase() === `G-${s.guardian_mobile.slice(-6)}`);

    const student =
      students.find((s) => (s.institution_id || 'inst-001') === currentInstId && matchesStudentOrGuardian(s)) ||
      students.find(matchesStudentOrGuardian);
    if (student) {
      if (student.login_disabled) {
        return { success: false, message: 'আপনার পোর্টাল লগইন এক্সেস অ্যাডমিন কর্তৃক বাতিল করা হয়েছে।' };
      }
      if (student.status !== 'active' && student.status !== 'Active') {
        return { success: false, message: 'আপনার ইউজার একাউন্টটি নিষ্ক্রিয় করা হয়েছে।' };
      }
      const studentInstId = student.institution_id || 'inst-001';
      if (studentInstId !== currentInstId) {
        return registerFailure('ইউজার আইডি অথবা পাসওয়ার্ড সঠিক নয়');
      }
      const isGuardianLoginMatch =
        userId === student.guardian_id ||
        userId === student.guardian_mobile ||
        (student.guardian_mobile && userId.toUpperCase() === `G-${student.guardian_mobile.slice(-6)}`);

      const primaryRole: UserRole = isGuardianLoginMatch ? 'guardian' : ((student.role || 'student') as UserRole);
      const assignedRoles: UserRole[] =
        student.roles && student.roles.length > 0
          ? student.roles
          : isGuardianLoginMatch
          ? ['guardian', 'student']
          : ['student', 'guardian'];
      const studentObj = {
        id: student.student_id,
        student_id: student.student_id,
        guardian_id: student.guardian_id,
        name: isGuardianLoginMatch ? (student.father_name || `${student.name_bn}-এর অভিভাবক`) : student.name_bn,
        type: isGuardianLoginMatch ? 'guardian' : 'student',
        role: primaryRole,
        institution_id: studentInstId,
        mobile: student.guardian_mobile || student.mobile,
        roles: assignedRoles,
        permissions: student.permissions || [],
      };
      const localMatched = checkPassword(student.student_id, inputPass, student.guardian_mobile || student.mobile || '123456', student.id);
      const sessRes = (localMatched || (typeof navigator !== 'undefined' && navigator.onLine !== false))
        ? await establishSession(student.student_id, studentObj.name, primaryRole, assignedRoles, studentInstId, undefined, inputPass, localMatched)
        : { ok: false };
      if (sessRes.ok) {
        setCurrentUserRoleState(primaryRole);
        safeStorage.setItem('cdhnms_current_role', primaryRole);
        setCurrentUserRoles(assignedRoles);
        safeStorage.setItem('cdhnms_user_roles', JSON.stringify(assignedRoles));
        setSelectedStudentId(student.id);
        syncLoginInstitution(studentInstId);
        setCurrentUserDetailsState(studentObj);
        safeStorage.setItem('cdhnms_user_details', JSON.stringify(studentObj));
        setCurrentView('dashboard');
        setInstitutionUrlHash(currentInstId);
        return {
          success: true,
          message: isGuardianLoginMatch
            ? 'লগইন সফল হয়েছে (অভিভাবক ড্যাশবোর্ড)'
            : 'লগইন সফল হয়েছে (শিক্ষার্থী ড্যাশবোর্ড)',
        };
      }
      return registerFailure('পাসওয়ার্ড সঠিক নয়');
    }

    // Teacher check (prioritizing active institution first)
    const matchesTeacher = (t: any) =>
      t.teacher_id === userId || t.id === userId || t.mobile === userId || t.email === userId;
    const teacher =
      teachers.find((t) => (t.institution_id || 'inst-001') === currentInstId && matchesTeacher(t)) ||
      teachers.find(matchesTeacher);
    if (teacher) {
      if (teacher.login_disabled) {
        return { success: false, message: 'আপনার পোর্টাল লগইন এক্সেস অ্যাডমিন কর্তৃক বাতিল করা হয়েছে।' };
      }
      if (teacher.status !== 'active' && teacher.status !== 'Active') {
        return { success: false, message: 'আপনার ইউজার একাউন্টটি নিষ্ক্রিয় করা হয়েছে।' };
      }
      const teacherInstId = teacher.institution_id || 'inst-001';
      if (teacherInstId !== currentInstId) {
        return registerFailure('ইউজার আইডি অথবা পাসওয়ার্ড সঠিক নয়');
      }
      const primaryRole: UserRole = (teacher.role || 'teacher') as UserRole;
      const assignedRoles: UserRole[] = teacher.roles && teacher.roles.length > 0 ? teacher.roles : [primaryRole];
      const teacherObj = {
        id: teacher.teacher_id,
        name: teacher.name_bn,
        type: 'teacher',
        role: primaryRole,
        institution_id: teacherInstId,
        mobile: teacher.mobile,
        roles: assignedRoles,
        permissions: teacher.permissions || [],
      };
      const localMatched = checkPassword(teacher.teacher_id, inputPass, teacher.mobile || '123456', teacher.id);
      const sessRes = (localMatched || (typeof navigator !== 'undefined' && navigator.onLine !== false))
        ? await establishSession(teacher.teacher_id, teacher.name_bn, primaryRole, assignedRoles, teacherInstId, undefined, inputPass, localMatched)
        : { ok: false };
      if (sessRes.ok) {
        setCurrentUserRoleState(primaryRole);
        safeStorage.setItem('cdhnms_current_role', primaryRole);
        setCurrentUserRoles(assignedRoles);
        safeStorage.setItem('cdhnms_user_roles', JSON.stringify(assignedRoles));
        syncLoginInstitution(teacherInstId);
        setCurrentUserDetailsState(teacherObj);
        safeStorage.setItem('cdhnms_user_details', JSON.stringify(teacherObj));
        setCurrentView('teacher_portal');
        setInstitutionUrlHash(currentInstId);
        return { success: true, message: 'লগইন সফল হয়েছে (শিক্ষক)' };
      }
      return registerFailure('পাসওয়ার্ড সঠিক নয়');
    }

    // Staff check (prioritize current tenant first to avoid cross-tenant mobile/ID collision)
    const staffMatches = (s: (typeof staffList)[number]) =>
      s.employee_id === userId || s.id === userId || (s as any).staff_id === userId || s.mobile === userId || s.email === userId;
    const staff =
      staffList.find((s) => (s.institution_id || 'inst-001') === currentInstId && staffMatches(s)) ||
      staffList.find(staffMatches);
    if (staff) {
      if (staff.login_disabled) {
        return { success: false, message: 'আপনার পোর্টাল লগইন এক্সেস অ্যাডমিন কর্তৃক বাতিল করা হয়েছে।' };
      }
      if (staff.status !== 'active' && staff.status !== 'Active') {
        return { success: false, message: 'আপনার ইউজার একাউন্টটি নিষ্ক্রিয় করা হয়েছে।' };
      }
      const staffInstId = staff.institution_id || 'inst-001';
      if (staffInstId !== currentInstId) {
        return registerFailure('ইউজার আইডি অথবা পাসওয়ার্ড সঠিক নয়');
      }
      const staffLoginId = staff.employee_id || staff.id;
      const primaryRole: UserRole = (staff.role || 'office_staff') as UserRole;
      const assignedRoles: UserRole[] = staff.roles && staff.roles.length > 0 ? staff.roles : [primaryRole];
      const staffObj = {
        id: staffLoginId,
        username: staff.id,
        name: staff.name_bn,
        type: 'staff',
        role: primaryRole,
        institution_id: staffInstId,
        mobile: staff.mobile,
        roles: assignedRoles,
        permissions: staff.permissions || [],
      };
      const localMatched = checkPassword(staffLoginId, inputPass, staff.mobile || '123456', staff.id);
      const sessRes = (localMatched || (typeof navigator !== 'undefined' && navigator.onLine !== false))
        ? await establishSession(staffLoginId, staff.name_bn, primaryRole, assignedRoles, staffInstId, undefined, inputPass, localMatched)
        : { ok: false };
      if (sessRes.ok) {
        setCurrentUserRoleState(primaryRole);
        safeStorage.setItem('cdhnms_current_role', primaryRole);
        setCurrentUserRoles(assignedRoles);
        safeStorage.setItem('cdhnms_user_roles', JSON.stringify(assignedRoles));
        syncLoginInstitution(staffInstId);
        setCurrentUserDetailsState(staffObj);
        safeStorage.setItem('cdhnms_user_details', JSON.stringify(staffObj));
        setCurrentView('dashboard');
        setInstitutionUrlHash(currentInstId);
        return { success: true, message: 'লগইন সফল হয়েছে (স্টাফ)' };
      }
      return registerFailure('পাসওয়ার্ড সঠিক নয়');
    }

    // Custom / System User check (prioritize current tenant or super_admin first)
    const customUserMatches = (u: (typeof customUsers)[number]) =>
      u.username === userId || u.id === userId || u.mobile === userId || u.email === userId;
    const customUser =
      customUsers.find(
        (u) =>
          ((u.institution_id || 'inst-001') === currentInstId ||
            u.role === 'super_admin' ||
            u.roles?.includes('super_admin')) &&
          customUserMatches(u)
      ) || customUsers.find(customUserMatches);
    if (customUser) {
      if (customUser.status !== 'active') {
        return { success: false, message: 'আপনার ইউজার একাউন্টটি নিষ্ক্রিয় করা হয়েছে।' };
      }
      const isSuper = customUser.role === 'super_admin' || customUser.roles?.includes('super_admin');
      const userInstId = customUser.institution_id || 'inst-001';
      if (!isSuper && userInstId !== currentInstId) {
        return registerFailure('ইউজার আইডি অথবা পাসওয়ার্ড সঠিক নয়');
      }
      const primaryRole: UserRole = customUser.role;
      const assignedRoles: UserRole[] = customUser.roles && customUser.roles.length > 0 ? customUser.roles : [customUser.role];
      const customObj = {
        id: customUser.id,
        username: customUser.username,
        name: customUser.name,
        type: isSuper ? 'admin' : customUser.role === 'teacher' ? 'teacher' : 'staff',
        role: primaryRole,
        institution_id: userInstId,
        mobile: customUser.mobile,
        roles: assignedRoles,
        permissions: customUser.permissions || [],
      };
      const localMatched = checkPassword(customUser.username, inputPass, customUser.mobile || '123456', customUser.id);
      const sessRes = (localMatched || (typeof navigator !== 'undefined' && navigator.onLine !== false))
        ? await establishSession(customUser.id, customUser.name, primaryRole, assignedRoles, userInstId, undefined, inputPass, localMatched)
        : { ok: false };
      if (sessRes.ok) {
        setCurrentUserRoleState(primaryRole);
        safeStorage.setItem('cdhnms_current_role', primaryRole);
        setCurrentUserRoles(assignedRoles);
        safeStorage.setItem('cdhnms_user_roles', JSON.stringify(assignedRoles));
        syncLoginInstitution(userInstId);
        setCurrentUserDetailsState(customObj);
        safeStorage.setItem('cdhnms_user_details', JSON.stringify(customObj));
        if (primaryRole === 'super_admin') {
          setCurrentView('super_admin');
        } else if (primaryRole === 'student' || primaryRole === 'guardian') {
          const linkedChild = students.find(
            (s) =>
              (s.institution_id || 'inst-001') === userInstId &&
              (s.student_id === customUser.username ||
                s.id === customUser.id ||
                (customUser.mobile && (s.guardian_mobile === customUser.mobile || s.mobile === customUser.mobile)))
          );
          if (linkedChild) {
            setSelectedStudentId(linkedChild.id);
          }
          setCurrentView('dashboard');
        } else if (primaryRole === 'teacher') {
          setCurrentView('teacher_portal');
        } else {
          setCurrentView('dashboard');
        }
        setInstitutionUrlHash(currentInstId);
        return { success: true, message: `লগইন সফল হয়েছে (${customUser.name})` };
      }
      return registerFailure('পাসওয়ার্ড সঠিক নয়');
    }

    return registerFailure('ইউজার আইডি খুঁজে পাওয়া যায়নি');
  };

  const changePassword = (oldPass: string, newPass: string) => {
    if (!currentUserDetails || !newPass.trim()) return false;
    const cleanOldPass = (oldPass || '').trim();
    if (!cleanOldPass) {
      showToast('নিরাপত্তার জন্য বর্তমান পাসওয়ার্ড প্রদান করা আবশ্যক।', 'error');
      return false;
    }
    const cleanNewPass = newPass.trim();
    const strength = validatePasswordStrength(cleanNewPass);
    if (!strength.isValid) {
      showToast(strength.message || 'পাসওয়ার্ড অত্যন্ত দুর্বল। ন্যূনতম ৬ অক্ষরের হতে হবে।', 'error');
      return false;
    }
    const userId = currentUserDetails.id;
    const altUsername = currentUserDetails.username || currentUserDetails.student_id;
    if (checkPassword(altUsername || userId, cleanOldPass, currentUserDetails.mobile || '123456', userId)) {
      const hashed = hashPassword(cleanNewPass);
      const keysToSync = Array.from(
        new Set([userId, currentUserDetails.username, currentUserDetails.student_id].filter(Boolean))
      ) as string[];
      setUserPasswords((prev) => {
        const next = { ...prev };
        keysToSync.forEach((k) => {
          next[k] = hashed;
        });
        safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(next));
        return next;
      });
      const targetInst = currentUserDetails.institution_id || activeInstitutionId || institution.id || 'inst-001';
      safeStorage.removeItem('cdhnms_session_auth_proof');
      fetchWithAuthRetry(
        '/api/auth/password-sync',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId, passwordHash: hashed }),
        },
        targetInst
      ).catch(() => {});
      addAuditLog(
        'UPDATE',
        'SECURITY',
        userId,
        `ব্যবহারকারী ${userId} নিজের পাসওয়ার্ড সল্টেড SHA-256 ক্রিপ্টোগ্রাফিক হ্যাশে পরিবর্তন করেছেন।`,
        { severity: 'medium', compliance_tag: 'PASSWORD_CHANGE' }
      );
      return true;
    }
    return false;
  };

  const resetUserPassword = (userId: string, newPass: string, opts?: { silent?: boolean }) => {
    const cleanPass = (newPass || '').trim();
    if (!cleanPass) {
      showToast('বৈধ পাসওয়ার্ড প্রদান করুন।', 'error');
      return;
    }
    const hashed = hashPassword(cleanPass);
    setUserPasswords((prev) => {
      const updated = { ...prev, [userId]: hashed };
      safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(updated));
      return updated;
    });
    const targetInst = activeInstitutionId || institution.id || 'inst-001';
    fetchWithAuthRetry(
      '/api/auth/password-sync',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, passwordHash: hashed }),
      },
      targetInst
    ).catch(() => {});
    addAuditLog('UPDATE', 'SECURITY', userId, `ব্যবহারকারী ${userId}-এর পাসওয়ার্ড ক্রিপ্টোগ্রাফিক সল্টেড হ্যাশসহ রিসেট করা হয়েছে।`, {
      severity: 'high',
      compliance_tag: 'PASSWORD_RESET',
    });
    if (!opts?.silent) {
      showToast(`পাসওয়ার্ড সফলভাবে রিসেট করা হয়েছে।`, 'success');
    }
  };

  const batchResetPasswords = (records: Record<string, string>) => {
    const targetInst = activeInstitutionId || institution.id || 'inst-001';
    const hashedRecords: Record<string, string> = {};
    for (const [uid, rawPass] of Object.entries(records)) {
      const clean = String(rawPass || '').trim();
      const hashed = /^[a-f0-9]{64}$/i.test(clean.replace(/^sha256\$/, '')) ? clean : hashPassword(clean || '123456');
      hashedRecords[uid] = hashed;
      fetchWithAuthRetry(
        '/api/auth/password-sync',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: uid, passwordHash: hashed }),
        },
        targetInst
      ).catch(() => {});
    }
    setUserPasswords((prev) => {
      const updated = { ...prev, ...hashedRecords };
      safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(updated));
      return updated;
    });
    addAuditLog('UPDATE', 'SECURITY', 'BATCH', `${Object.keys(records).length} জন ইউজারের পাসওয়ার্ড অটো-জেনারেট ও রিসেট করা হয়েছে।`);
  };

  const addCustomUser = (data: Omit<User, 'id' | 'created_at'>): User => {
    const actorCtx = {
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
    };
    const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
    const hasTopAuthority = hasDeleteAuthority(actorCtx);
    const requestedRoles = Array.from(
      new Set([data.role, ...(Array.isArray(data.roles) ? data.roles : [])].filter(Boolean))
    ) as string[];
    if (!isSuper && requestedRoles.includes('super_admin')) {
      showToast('সুপার অ্যাডমিন ইউজার তৈরি করার অনুমতি আপনার নেই।', 'error');
      throw new Error('Unauthorized');
    }
    if (!hasTopAuthority && requestedRoles.some((r) => TOP_ADMIN_ROLES.includes(r))) {
      showToast('প্রতিষ্ঠান অ্যাডমিন বা মুহতামিম/অধ্যক্ষ রোল প্রদান করার অনুমতি আপনার নেই।', 'error');
      throw new Error('Unauthorized');
    }
    const currentInstId = isSuper ? data.institution_id || activeInstitutionId || institution.id || 'inst-001' : institution.id;
    const newUser: User = {
      ...data,
      institution_id: currentInstId,
      id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      created_at: new Date().toISOString(),
    };
    const defaultPassHash = hashPassword(newUser.mobile || '123456');
    setUserPasswords((prev) => {
      const next = {
        ...prev,
        [newUser.id]: defaultPassHash,
        ...(newUser.username ? { [newUser.username]: defaultPassHash } : {}),
      };
      safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(next));
      return next;
    });
    fetchWithAuthRetry(
      '/api/auth/password-sync',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: newUser.id,
          username: newUser.username,
          email: newUser.email,
          mobile: newUser.mobile,
          role: newUser.role,
          roles: newUser.roles && newUser.roles.length > 0 ? newUser.roles : [newUser.role],
          institution_id: currentInstId,
          passwordHash: defaultPassHash,
        }),
      },
      currentInstId
    ).catch(() => {});
    setCustomUsers((prev) => {
      const updated = [newUser, ...prev];
      safeStorage.setItem('cdhnms_custom_users', JSON.stringify(updated));
      return updated;
    });
    addAuditLog('CREATE', 'USER_MANAGEMENT', newUser.username || newUser.id, `ম্যানুয়ালি নতুন ইউজার ${newUser.name} (${newUser.role}) তৈরি করা হয়েছে।`);
    showToast(`নতুন ব্যবহারকারী ${newUser.name} সফলভাবে তৈরি হয়েছে।`, 'success');
    return newUser;
  };

  const updateCustomUser = (id: string, updated: Partial<User>) => {
    const actorCtx = {
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
    };
    const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
    const hasTopAuthority = hasDeleteAuthority(actorCtx);
    const targetUser = customUsers.find((u) => u.id === id);
    const isDeactivating =
      typeof updated.status === 'string' && updated.status.toLowerCase() !== 'active';
    if (targetUser) {
      const managePerm = canManageUserTarget(
        actorCtx,
        {
          id: targetUser.id,
          username: targetUser.username,
          email: targetUser.email,
          role: targetUser.role,
          roles: targetUser.roles,
          institution_id: targetUser.institution_id || institution.id || 'inst-001',
          type: 'custom',
        },
        { forDeactivate: isDeactivating }
      );
      if (!managePerm.allowed) {
        showToast(managePerm.reason || 'এই ইউজার পরিবর্তন করার অনুমতি আপনার নেই।', 'error');
        return;
      }
    }
    const requestedRoles = Array.from(
      new Set([updated.role, ...(Array.isArray(updated.roles) ? updated.roles : [])].filter(Boolean))
    ) as string[];
    if (!isSuper && requestedRoles.includes('super_admin')) {
      showToast('সুপার অ্যাডমিন রোল প্রদান করার অনুমতি নেই।', 'error');
      return;
    }
    if (!hasTopAuthority && requestedRoles.some((r) => TOP_ADMIN_ROLES.includes(r))) {
      showToast('প্রতিষ্ঠান অ্যাডমিন বা মুহতামিম/অধ্যক্ষ রোল প্রদান করার অনুমতি নেই।', 'error');
      return;
    }
    const mergedUser = targetUser ? { ...targetUser, ...updated } : null;
    if (mergedUser) {
      const targetInstId = mergedUser.institution_id || institution.id || 'inst-001';
      fetchWithAuthRetry(
        '/api/auth/password-sync',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: mergedUser.id,
            username: mergedUser.username,
            email: mergedUser.email,
            mobile: mergedUser.mobile,
            role: mergedUser.role,
            roles: mergedUser.roles && mergedUser.roles.length > 0 ? mergedUser.roles : [mergedUser.role],
            institution_id: targetInstId,
          }),
        },
        targetInstId
      ).catch(() => {});
    }
    setCustomUsers((prev) => {
      const next = prev.map((u) => (u.id === id ? { ...u, ...updated } : u));
      safeStorage.setItem('cdhnms_custom_users', JSON.stringify(next));
      return next;
    });
    addAuditLog('UPDATE', 'USER_MANAGEMENT', id, `ব্যবহারকারী তথ্য আপডেট করা হয়েছে।`);
    showToast(`ইউজার তথ্য আপডেট হয়েছে।`, 'success');
  };

  const deleteCustomUser = async (id: string, reason?: string): Promise<boolean> => {
    const targetUser = customUsers.find((u) => u.id === id);
    if (!targetUser) return false;

    const permission = canDeleteTarget(
      {
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
      },
      {
        id: targetUser.id,
        username: targetUser.username,
        email: targetUser.email,
        role: targetUser.role,
        roles: targetUser.roles,
        institution_id: targetUser.institution_id || 'inst-001',
        type: 'custom',
      }
    );

    if (!permission.allowed) {
      showToast(permission.reason || 'এই ইউজার ডিলিট করার অনুমতি আপনার নেই।', 'error');
      return false;
    }

    const targetInstId = targetUser.institution_id || institution.id || 'inst-001';
    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          '/api/auth/password-sync',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: targetUser.id,
              username: targetUser.username,
              mobile: targetUser.mobile,
              email: targetUser.email,
              action: 'delete',
            }),
          },
          targetInstId
        );
        if (!res.ok && res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'ইউজার ডিলিট করার অনুমতি নেই।', 'error');
          return false;
        }
      } catch (err) {
        console.warn('API sync fallback on deleteCustomUser:', err);
      }
    }

    addDeletedCustomUserId(targetUser.id);
    setUserPasswords((prev) => {
      const next = { ...prev };
      delete next[targetUser.id];
      if (targetUser.username) delete next[targetUser.username];
      safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(next));
      return next;
    });
    setCustomUsers((prev) => {
      const next = prev.filter((u) => u.id !== id);
      safeStorage.setItem('cdhnms_custom_users', JSON.stringify(next));
      return next;
    });
    moveToRecycleBin({
      item_type: 'user',
      item_id: targetUser.id,
      item_name: targetUser.name || targetUser.username || 'ইউজার অ্যাকাউন্ট',
      item_subtext: `ইউজারনেম: ${targetUser.username || targetUser.id} | রোল: ${targetUser.role}`,
      item_data: targetUser,
      institution_id: targetInstId,
      reason: reason?.trim() || 'ইউজার ও পারমিশন ম্যানেজার থেকে মোছা হয়েছে',
    });
    addAuditLog(
      'DELETE',
      'USER_MANAGEMENT',
      targetUser.username || targetUser.id,
      `ইউজার একাউন্ট "${targetUser.name}" (${targetUser.role}) রিসাইকেল বিনে সরানো হয়েছে।`
    );
    return true;
  };

  const revokeEntityLoginAccess = async (params: {
    entityType: 'teacher' | 'staff' | 'student';
    id: string;
    displayId?: string;
    name: string;
    mobile?: string;
    email?: string;
    institution_id?: string;
    reason?: string;
  }): Promise<boolean> => {
    const targetInstId = params.institution_id || activeInstitutionId || institution.id || 'inst-001';
    const permission = canDeleteTarget(
      {
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
      },
      {
        id: params.id,
        displayId: params.displayId,
        email: params.email,
        institution_id: targetInstId,
        type: params.entityType,
      }
    );

    if (!permission.allowed) {
      showToast(permission.reason || 'লগইন এক্সেস বাতিল করার অনুমতি আপনার নেই।', 'error');
      return false;
    }

    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          '/api/auth/password-sync',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: params.displayId || params.id,
              username: params.id,
              mobile: params.mobile,
              email: params.email,
              action: 'revoke_login',
            }),
          },
          targetInstId
        );
        if (!res.ok && res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'লগইন এক্সেস বাতিল করার অনুমতি নেই।', 'error');
          return false;
        }
      } catch (err) {
        console.warn('API sync fallback on revokeEntityLoginAccess:', err);
      }
    }

    setUserPasswords((prev) => {
      const next = { ...prev };
      delete next[params.id];
      if (params.displayId) delete next[params.displayId];
      safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(next));
      return next;
    });

    const entityLabel =
      params.entityType === 'teacher'
        ? 'শিক্ষক'
        : params.entityType === 'staff'
        ? 'কর্মকর্তা/কর্মচারী'
        : 'শিক্ষার্থী';

    moveToRecycleBin({
      item_type: 'user_access',
      item_id: params.displayId || params.id,
      item_name: `${params.name} (লগইন এক্সেস)`,
      item_subtext: `${entityLabel} | আইডি: ${params.displayId || params.id} | মূল প্রোফাইল অক্ষত আছে`,
      item_data: {
        entityType: params.entityType,
        id: params.id,
        displayId: params.displayId,
        name: params.name,
        mobile: params.mobile,
        email: params.email,
        institution_id: targetInstId,
      },
      institution_id: targetInstId,
      reason: params.reason?.trim() || 'শুধুমাত্র পোর্টাল লগইন এক্সেস বাতিল করা হয়েছে (প্রোফাইল অক্ষত)',
    });

    addAuditLog(
      'DELETE',
      'USER_ACCESS_REVOKE',
      params.displayId || params.id,
      `${entityLabel} "${params.name}"-এর শুধুমাত্র পোর্টাল লগইন এক্সেস বাতিল করা হয়েছে (মূল প্রোফাইল সংরক্ষিত আছে)।`
    );
    return true;
  };

  // Restore soft-deleted custom user accounts from Recycle Bin
  useEffect(() => {
    const handleRecycleRestore = (e: Event) => {
      const item = (e as CustomEvent)?.detail;
      if (!item || item.item_type !== 'user' || !item.item_data) return;
      const restoredUser: User = item.item_data;
      const targetInstId = item.institution_id || restoredUser.institution_id || activeInstitutionId || 'inst-001';

      removeDeletedCustomUserId(restoredUser.id);
      setCustomUsers((prev) => {
        if (prev.some((u) => u.id === restoredUser.id)) return prev;
        const next = [{ ...restoredUser, institution_id: targetInstId }, ...prev];
        safeStorage.setItem('cdhnms_custom_users', JSON.stringify(next));
        return next;
      });

      const defaultPassHash = hashPassword(restoredUser.mobile || '123456');
      setUserPasswords((prev) => {
        const next = {
          ...prev,
          [restoredUser.id]: prev[restoredUser.id] || defaultPassHash,
          ...(restoredUser.username ? { [restoredUser.username]: prev[restoredUser.username] || defaultPassHash } : {}),
        };
        safeStorage.setItem('cdhnms_user_passwords', JSON.stringify(next));
        return next;
      });

      fetchWithAuthRetry(
        '/api/auth/password-sync',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: restoredUser.id,
            username: restoredUser.username,
            email: restoredUser.email,
            mobile: restoredUser.mobile,
            role: restoredUser.role,
            roles: restoredUser.roles && restoredUser.roles.length > 0 ? restoredUser.roles : [restoredUser.role],
            institution_id: targetInstId,
            passwordHash: defaultPassHash,
          }),
        },
        targetInstId
      ).catch(() => {});
    };

    window.addEventListener('cdhnms_recycle_bin_restore', handleRecycleRestore);
    return () => window.removeEventListener('cdhnms_recycle_bin_restore', handleRecycleRestore);
  }, [activeInstitutionId]);

  const myCurrentInstId = activeInstitutionId || institution.id || 'inst-001';

  const accessibleCustomUsers = useMemo(() => {
    if (isSuperAdminUser) return customUsers;
    return customUsers.filter((u: any) => (!u.institution_id && myCurrentInstId === 'inst-001') || u.institution_id === myCurrentInstId);
  }, [isSuperAdminUser, customUsers, myCurrentInstId]);

  return {
    setCurrentUserRole,
    hasRole,
    hasPermission,
    userPasswords,
    checkPassword,
    changePassword,
    resetUserPassword,
    batchResetPasswords,
    customUsers: accessibleCustomUsers,
    rawCustomUsers: customUsers,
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
  };
};
