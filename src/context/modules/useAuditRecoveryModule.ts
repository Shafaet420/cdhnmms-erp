import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { safeStorage, fetchSettingsBundle, fetchWithAuthRetry, invalidateSettingsBundleCache } from '../../utils/safeStorage';
import {
  Institution,
  UserRole,
  IssuedDocument,
  AuditLog,
  WebsiteConfig,
  OfflineSyncQueueItem,
  RecycleBinItem,
  InstitutionSecuritySettings,
  DatabaseSnapshot,
} from '../../types';
import {
  initialStudents,
  initialTeachers,
  initialStaff,
  initialClasses,
  initialDepartments,
  initialSubjects,
  initialRoutines,
  initialAdmissions,
  initialExams,
  initialMarks,
  initialSeatingPlans,
  initialNotices,
  initialTransactions,
  initialInvoices,
  initialFeeStructures,
  initialPayrollRecords,
  initialIssuedDocuments,
  initialAuditLogs,
  initialWebsiteConfig,
  initialRecycleBin,
  initialGuardians,
  initialDailyDiaries,
  initialStudentPerformances,
  initialSecuritySettings,
} from '../../mock/initialData';
import {
  getDeviceFingerprint,
  getSimulatedClientIP,
  calculateAuditLogHashChain,
  verifyAuditLogChain,
  createDatabaseSnapshotPackage,
  verifySnapshotPackage,
  DEFAULT_INSTITUTION_HMAC_SALT,
} from '../../utils/securityCrypto';
import { AddAuditLogFn } from './types';
import { getLocalIsoDate, hasDeleteAuthority } from '../../utils/deletePermissions';
import { getDefaultSeedList, isDemoSeedEnabled } from '../../utils/seedPolicy';
import { CLIENT_INSTITUTION_ADMIN_ROLES, hasAnyRole } from '../../utils/examRoleGuards';

interface UseAuditRecoveryModuleParams {
  activeInstitutionId: string;
  institution: Institution;
  setInstitution: React.Dispatch<React.SetStateAction<Institution>>;
  currentUserDetails: any;
  currentUserRole: UserRole;
  currentUserRoles?: UserRole[];
  isSuperAdminUser: boolean;
  securitySettings: InstitutionSecuritySettings;
  setSecuritySettings: React.Dispatch<React.SetStateAction<InstitutionSecuritySettings>>;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  onRestoreWebsiteConfig?: (targetInstId: string, config: WebsiteConfig) => void;
}

export const useAuditRecoveryModule = ({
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
  onRestoreWebsiteConfig,
}: UseAuditRecoveryModuleParams) => {
  // Offline and PWA states
  const [isOnlineState, setIsOnlineState] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' ? navigator.onLine : true;
  });
  const [isSimulatedOffline, setIsSimulatedOffline] = useState<boolean>(false);
  const isSimulatedOfflineRef = useRef<boolean>(false);
  isSimulatedOfflineRef.current = isSimulatedOffline;
  const isOnline = isOnlineState && !isSimulatedOffline;

  const [offlineSyncQueue, setOfflineSyncQueue] = useState<OfflineSyncQueueItem[]>(() => {
    return safeStorage.getJSON('cdhnms_offline_queue', []);
  });
  const offlineSyncQueueRef = useRef<OfflineSyncQueueItem[]>(offlineSyncQueue);
  offlineSyncQueueRef.current = offlineSyncQueue;
  const isSyncingRef = useRef<boolean>(false);

  const [lastSyncedAt, setLastSyncedAt] = useState<string>(() => {
    return safeStorage.getItem('cdhnms_last_synced') || new Date().toLocaleTimeString('bn-BD');
  });

  const [deferredPWAInstallPrompt, setDeferredPWAInstallPrompt] = useState<any>(null);
  const [isPWAInstallable, setIsPWAInstallable] = useState<boolean>(false);
  const [, setIsPWAInstalled] = useState<boolean>(false);

  const [allIssuedDocuments, setAllIssuedDocuments] = useState<IssuedDocument[]>(() => {
    return safeStorage.getJSON('cdhnms_docs', getDefaultSeedList(initialIssuedDocuments));
  });
  const allIssuedDocumentsRef = useRef<IssuedDocument[]>(allIssuedDocuments);
  allIssuedDocumentsRef.current = allIssuedDocuments;

  const issuedDocuments: IssuedDocument[] = useMemo(() => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    return allIssuedDocuments.filter((d) => (d.institution_id || 'inst-001') === currentId);
  }, [allIssuedDocuments, activeInstitutionId, institution.id]);

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    return safeStorage.getJSON('cdhnms_audit', getDefaultSeedList(initialAuditLogs));
  });
  const auditLogsRef = useRef<AuditLog[]>(auditLogs);
  auditLogsRef.current = auditLogs;

  const [recycleBin, setRecycleBin] = useState<RecycleBinItem[]>(() => {
    return safeStorage.getJSON('cdhnms_recycle_bin', getDefaultSeedList(initialRecycleBin));
  });

  const [databaseSnapshots, setDatabaseSnapshots] = useState<DatabaseSnapshot[]>(() => {
    return safeStorage.getJSON('cdhnms_db_snapshots', []);
  });

  useEffect(() => {
    safeStorage.setJSON('cdhnms_recycle_bin', recycleBin);
  }, [recycleBin]);

  useEffect(() => {
    safeStorage.setJSON('cdhnms_db_snapshots', databaseSnapshots);
  }, [databaseSnapshots]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_docs', JSON.stringify(allIssuedDocuments));
  }, [allIssuedDocuments]);

  useEffect(() => {
    const logsToPersist = auditLogs.slice(0, 25);
    safeStorage.setItem('cdhnms_audit', JSON.stringify(logsToPersist));
  }, [auditLogs]);

  // Hydrate security settings and cloud snapshots from server bundle on tenant switch / load
  useEffect(() => {
    const instId = activeInstitutionId || institution.id || 'inst-001';
    let isMounted = true;

    setSecuritySettings((prev) => {
      if (prev.institution_id === instId) return prev;
      const savedTenantSec = safeStorage.getJSON<InstitutionSecuritySettings | null>(
        `cdhnms_security_settings_${instId}`,
        null
      );
      return savedTenantSec
        ? { ...initialSecuritySettings, ...savedTenantSec, institution_id: instId }
        : { ...initialSecuritySettings, institution_id: instId };
    });

    const isAuthenticatedUser = Boolean(currentUserDetails?.id || isSuperAdminUser);
    fetchSettingsBundle(instId, isAuthenticatedUser)
      .then((json) => {
        if (!isMounted || !json?.success || !json?.data) return;
        const bundle = json.data;
        const isStaffBundle = json.isAuthorizedStaff === true;

        if (bundle.securitySettings && typeof bundle.securitySettings === 'object') {
          setSecuritySettings((prev) => {
            const savedTenantSec = safeStorage.getJSON<Partial<InstitutionSecuritySettings>>(
              `cdhnms_security_settings_${instId}`,
              {}
            );
            const sameTenantPrev = prev.institution_id === instId ? prev : undefined;
            // If bundle is public/unauthenticated, do NOT overwrite richer saved/local staff security settings
            const merged = isStaffBundle
              ? {
                  ...initialSecuritySettings,
                  ...savedTenantSec,
                  ...(sameTenantPrev || {}),
                  ...bundle.securitySettings,
                  hmac_secret_salt:
                    bundle.securitySettings.hmac_secret_salt ||
                    sameTenantPrev?.hmac_secret_salt ||
                    savedTenantSec.hmac_secret_salt ||
                    initialSecuritySettings.hmac_secret_salt,
                  institution_id: instId,
                }
              : {
                  ...initialSecuritySettings,
                  ...bundle.securitySettings,
                  ...savedTenantSec,
                  ...(sameTenantPrev || {}),
                  hmac_secret_salt:
                    sameTenantPrev?.hmac_secret_salt ||
                    savedTenantSec.hmac_secret_salt ||
                    initialSecuritySettings.hmac_secret_salt,
                  institution_id: instId,
                };
            if (isStaffBundle) {
              const { hmac_secret_salt: _omitSalt, ...storageSafeSec } = merged;
              safeStorage.setJSON(`cdhnms_security_settings_${instId}`, storageSafeSec);
              safeStorage.setJSON('cdhnms_security_settings', storageSafeSec);
            }
            return merged;
          });
        }

        if (Array.isArray(bundle.snapshots) && bundle.snapshots.length > 0) {
          setDatabaseSnapshots((prev) => {
            const others = prev.filter((s) => (s.institution_id || 'inst-001') !== instId);
            const serverIds = new Set(bundle.snapshots.map((s: any) => s.id));
            const localOnly = prev.filter(
              (s) => (s.institution_id || 'inst-001') === instId && !serverIds.has(s.id)
            );
            return [...bundle.snapshots, ...localOnly, ...others].slice(0, 20);
          });
        }

        if (Array.isArray(bundle.issuedDocuments)) {
          setAllIssuedDocuments((prev) => {
            const others = prev.filter((d) => (d.institution_id || 'inst-001') !== instId);
            return [...bundle.issuedDocuments, ...others];
          });
        }

        if (Array.isArray(bundle.serverAuditLogs) && bundle.serverAuditLogs.length > 0) {
          setAuditLogs((prev) => {
            const incomingIds = new Set(bundle.serverAuditLogs.map((l: any) => String(l.id)));
            const normalizedServer: AuditLog[] = bundle.serverAuditLogs.map((l: any) => ({
              id: String(l.id),
              timestamp: String(l.timestamp || new Date().toISOString()),
              user_name: String(l.user_name || 'System'),
              user_role: (l.user_role || 'institution_admin') as UserRole,
              action_type: (l.action_type || 'UPDATE') as AuditLog['action_type'],
              module: String(l.module || 'SYSTEM'),
              target_id: String(l.target_id || ''),
              ip_address: String(l.ip_address || 'server'),
              details: String(l.details || ''),
              severity: l.severity || 'info',
              prev_hash: l.prev_hash,
              hash_chain: l.hash_chain,
              checksum: l.hash_chain ? `sha256:${l.hash_chain}` : undefined,
              tamper_verified: l.tamper_verified !== false,
              previous_state: l.previous_state,
              new_state: l.new_state,
              compliance_tag: l.compliance_tag,
              institution_id: l.institution_id || instId,
            }));
            const remaining = prev.filter((item) => !incomingIds.has(String(item.id)));
            return [...normalizedServer, ...remaining].slice(0, 200);
          });
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [activeInstitutionId, institution.id, currentUserRole, currentUserDetails?.id, isSuperAdminUser, setSecuritySettings]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_offline_queue', JSON.stringify(offlineSyncQueue));
  }, [offlineSyncQueue]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_last_synced', lastSyncedAt);
  }, [lastSyncedAt]);

  const addAuditLog: AddAuditLogFn = useCallback(
    (action_type, module, target_id, details, extra) => {
      const now = new Date();
      const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';

      const fp = getDeviceFingerprint();
      const ip = (extra as any)?.ip_address || getSimulatedClientIP();

      const targetLogInstId = (extra as any)?.institution_id || currentInstId;
      const latestTenantLog = auditLogsRef.current.find((l) => (l.institution_id || 'inst-001') === targetLogInstId);
      const prevHash =
        latestTenantLog?.hash_chain ||
        `GENESIS_BLOCK_${institution.code || 'ERP'}_${institution.current_session || new Date().getFullYear()}`;
      const logId = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

      let complianceTag = extra?.compliance_tag;
      let severity = extra?.severity || 'info';

      if (action_type === 'DELETE') {
        severity = 'high';
        complianceTag = complianceTag || 'SENSITIVE_RECORD_DELETION';
      } else if (module.includes('RESULT') || module.includes('EXAM') || details.includes('নম্বর') || details.includes('গ্রেড')) {
        severity = 'critical';
        complianceTag = complianceTag || 'EXAM_GRADE_ALTERATION';
      } else if (module.includes('FEE') || details.includes('মওকুফ') || details.includes('ছাড়') || details.includes('ওয়েভার')) {
        severity = 'high';
        complianceTag = complianceTag || 'FINANCIAL_FEE_WAIVER';
      }

      const newLogBase = {
        id: logId,
        timestamp: formattedDate,
        user_name: currentUserDetails?.name || 'System Administrator',
        user_role: currentUserRole,
        institution_id: targetLogInstId,
        action_type: action_type as any,
        module,
        target_id,
        details,
        ip_address: ip,
        severity,
        compliance_tag: complianceTag,
        browser_device: `${fp.browser} on ${fp.os} (${fp.screen})`,
        device_fingerprint: {
          browser: fp.browser,
          os: fp.os,
          screen: fp.screen,
          device_id: fp.device_id,
          user_agent: fp.user_agent,
          platform: fp.platform,
        },
        prev_hash: prevHash,
        is_sensitive: severity === 'high' || severity === 'critical' || action_type === 'DELETE',
        tamper_verified: true,
        ...extra,
      };

      const hashChain = calculateAuditLogHashChain(newLogBase, prevHash);
      const finalLog: AuditLog = {
        ...newLogBase,
        checksum: `sha256:${hashChain}`,
        hash_chain: hashChain,
      };

      setAuditLogs((prev) => [finalLog, ...prev].slice(0, 200));
      return finalLog;
    },
    [activeInstitutionId, institution.id, institution.code, institution.current_session, currentUserDetails?.name, currentUserRole]
  );

  const verifyAuditIntegrity = useCallback(() => {
    const currentInstId = activeInstitutionId || institution.id || 'inst-001';
    const tenantScopedLogs = auditLogs.filter((l) => (l.institution_id || 'inst-001') === currentInstId);
    return verifyAuditLogChain(tenantScopedLogs);
  }, [auditLogs, activeInstitutionId, institution.id]);

  const clearAuditLogs = (targetInstId?: string) => {
    if (
      !isSuperAdminUser &&
      !hasDeleteAuthority({
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId,
      })
    ) {
      showToast('অডিট লগ মুছে ফেলার অনুমতি শুধু সুপার এডমিন, প্রতিষ্ঠান এডমিন ও প্রধান শিক্ষকের রয়েছে।', 'error');
      return;
    }
    if (isSuperAdminUser && targetInstId === 'ALL') {
      setAuditLogs([]);
      return;
    }
    const scopeInstId =
      isSuperAdminUser && targetInstId && targetInstId !== 'ALL'
        ? targetInstId
        : activeInstitutionId || institution.id || 'inst-001';
    setAuditLogs((prev) =>
      prev.filter((l) => (l.institution_id || 'inst-001') !== scopeInstId)
    );
  };

  const lastAutoSyncAttemptRef = useRef<number>(0);

  const syncOfflineQueue = useCallback(
    async (forceOnline = false): Promise<{ syncedCount: number; failedCount: number }> => {
      const effectiveOnline = !isSimulatedOfflineRef.current && (forceOnline || isOnline);
      if (!effectiveOnline) {
        if (!forceOnline) {
          showToast('ইন্টারনেট সংযোগ নেই। সিঙ্ক করা যাচ্ছে না।', 'error');
        }
        return { syncedCount: 0, failedCount: 0 };
      }

      if (isSyncingRef.current) {
        return { syncedCount: 0, failedCount: 0 };
      }

      const pendingQueue = offlineSyncQueueRef.current
        .filter((q) => !q.synced)
        .sort((a, b) => {
          const ta = Date.parse(a.created_at || '') || 0;
          const tb = Date.parse(b.created_at || '') || 0;
          return ta - tb;
        });
      if (pendingQueue.length === 0) {
        return { syncedCount: 0, failedCount: 0 };
      }

      isSyncingRef.current = true;
      lastAutoSyncAttemptRef.current = Date.now();
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const succeededIds = new Set<string>();
      const failedErrors = new Map<string, string>();

      try {
        for (const item of pendingQueue) {
          try {
            const payload: any = (item as any).payload ?? (item as any).data ?? item;
            const itemInstId = String(
              (item as any).institution_id ||
                payload?.institution_id ||
                (Array.isArray(payload) ? payload[0]?.institution_id : undefined) ||
                (Array.isArray(payload?.records) ? payload.records[0]?.institution_id : undefined) ||
                currentInstId
            );
            const actionType = String(
              (item as any).action_type || (item as any).entity_type || (item as any).type || ''
            ).toUpperCase();
            const verb = String((item as any).action || 'CREATE').toUpperCase();
            const entityId = String(payload?.id || payload?.invoice_no || payload?.voucher_no || '').trim();
            const explicitEndpoint =
              typeof (item as any).endpoint === 'string' && (item as any).endpoint.startsWith('/api/')
                ? String((item as any).endpoint)
                : '';
            let res: Response | null = null;

            const postJson = (url: string, bodyObj: any, method = 'POST') =>
              fetchWithAuthRetry(
                url,
                {
                  method,
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(bodyObj),
                },
                itemInstId
              );

            if (explicitEndpoint) {
              const explicitMethod = String(
                (item as any).method ||
                  (verb === 'DELETE' ? 'DELETE' : verb === 'UPDATE' ? 'PUT' : verb === 'PATCH' ? 'PATCH' : 'POST')
              ).toUpperCase();
              if (explicitMethod === 'DELETE') {
                res = await fetchWithAuthRetry(explicitEndpoint, { method: 'DELETE' }, itemInstId);
              } else {
                res = await postJson(explicitEndpoint, payload, explicitMethod);
              }
            } else if (actionType.includes('ATTENDANCE')) {
              const attPayload =
                Array.isArray(payload) || (payload && typeof payload === 'object' && Array.isArray(payload.records))
                  ? payload
                  : [payload];
              res = await postJson('/api/attendance/bulk', attPayload);
            } else if (actionType.includes('FEE') || actionType.includes('INVOICE')) {
              if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/finance/invoices/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/finance/invoices', payload);
              }
            } else if (actionType.includes('TRANSACTION') || actionType.includes('VOUCHER')) {
              res = await postJson('/api/finance/transactions', payload);
            } else if (actionType.includes('STUDENT')) {
              if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/students/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/students', payload);
              }
            } else if (actionType.includes('TEACHER')) {
              if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/teachers/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/teachers', payload);
              }
            } else if (actionType.includes('STAFF')) {
              if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/staff/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/staff', payload);
              }
            } else if (actionType.includes('ADMISSION')) {
              if (payload?._approve_atomic && entityId) {
                const { _approve_atomic: _flag, ...approveBody } = payload;
                res = await postJson(
                  `/api/admissions/${encodeURIComponent(entityId)}/approve`,
                  approveBody,
                  'POST'
                );
              } else if (verb === 'DELETE' && entityId) {
                res = await fetchWithAuthRetry(
                  `/api/admissions/${encodeURIComponent(entityId)}`,
                  { method: 'DELETE' },
                  itemInstId
                );
              } else if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/admissions/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/admissions', payload);
              }
            } else if (actionType.includes('EXAM_MARK') || actionType.includes('MARK')) {
              const targetEndpoint = verb === 'DELETE' ? '/api/exams/marks/delete' : '/api/exams/marks/bulk';
              res = await postJson(targetEndpoint, Array.isArray(payload) ? payload : [payload]);
            } else if (actionType.includes('EXAM')) {
              if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/exams/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/exams', payload);
              }
            } else if (actionType.includes('NOTICE')) {
              if (verb === 'DELETE' && entityId) {
                res = await fetchWithAuthRetry(
                  `/api/cms/notices/${encodeURIComponent(entityId)}`,
                  { method: 'DELETE' },
                  itemInstId
                );
              } else if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/cms/notices/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/cms/notices', payload);
              }
            } else if (actionType.includes('DIARY_INTERACTION')) {
              res = await postJson('/api/settings/diary-interaction', payload, 'PATCH');
            } else if (actionType.includes('DIARY')) {
              if (verb === 'DELETE' && entityId) {
                res = await fetchWithAuthRetry(
                  `/api/settings/daily-diaries/${encodeURIComponent(entityId)}`,
                  { method: 'DELETE' },
                  itemInstId
                );
              } else if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/settings/daily-diaries/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                const diaryItems = Array.isArray(payload) ? payload : [payload];
                let allOk = true;
                for (const diaryEntry of diaryItems) {
                  if (!diaryEntry) continue;
                  const dRes = await postJson(
                    '/api/settings/daily-diaries',
                    {
                      ...diaryEntry,
                      institution_id: diaryEntry.institution_id || itemInstId,
                    },
                    'POST'
                  );
                  if (!dRes || !dRes.ok) allOk = false;
                  res = dRes;
                }
                if (!allOk) {
                  failedErrors.set(item.id, 'ডাইরী সিঙ্ক ব্যর্থ হয়েছে');
                  continue;
                }
              }
            } else if (actionType.includes('PERFORMANCE')) {
              if (verb === 'DELETE' && entityId) {
                res = await fetchWithAuthRetry(
                  `/api/student-performances/${encodeURIComponent(entityId)}`,
                  { method: 'DELETE' },
                  itemInstId
                );
              } else if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/student-performances/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/student-performances', payload);
              }
            } else if (actionType.includes('CMS_EVENT')) {
              if (verb === 'DELETE' && entityId) {
                res = await fetchWithAuthRetry(
                  `/api/cms/events/${encodeURIComponent(entityId)}`,
                  { method: 'DELETE' },
                  itemInstId
                );
              } else if (verb === 'UPDATE' && entityId) {
                res = await postJson(`/api/cms/events/${encodeURIComponent(entityId)}`, payload, 'PUT');
              } else {
                res = await postJson('/api/cms/events', payload);
              }
            } else if (actionType.includes('CMS_MEDIA')) {
              res = await postJson('/api/cms/media', payload, 'PUT');
            } else if (actionType.includes('SETTINGS')) {
              res = await postJson('/api/settings/collections', payload, 'PUT');
            } else {
              // Unknown entity type: keep pending instead of silently dropping data
              failedErrors.set(item.id, 'অজানা সিঙ্ক ফরম্যাট');
              continue;
            }

            if (res && res.ok) {
              succeededIds.add(item.id);
            } else {
              let errText = res ? `HTTP ${res.status}` : 'নেটওয়ার্ক ত্রুটি';
              if (res) {
                const errJson = await res.json().catch(() => null);
                if (errJson?.error) errText = String(errJson.error).slice(0, 120);
              }
              failedErrors.set(item.id, errText);
            }
          } catch (e: any) {
            failedErrors.set(item.id, String(e?.message || 'নেটওয়ার্ক সংযোগ বিচ্ছিন্ন').slice(0, 120));
            console.warn('Offline queue item sync notice:', e);
          }
        }

        const now = new Date().toISOString();
        if (succeededIds.size > 0 || failedErrors.size > 0) {
          if (succeededIds.size > 0) {
            setLastSyncedAt(new Date().toLocaleTimeString('bn-BD'));
            invalidateSettingsBundleCache(currentInstId);
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('cdhnms_offline_synced', {
                  detail: { syncedCount: succeededIds.size, institutionId: currentInstId },
                })
              );
            }
          }
          setOfflineSyncQueue((prev) => {
            const updated = prev.map((q) => {
              if (succeededIds.has(q.id)) {
                return { ...q, synced: true, synced_at: now, last_error: undefined };
              }
              if (failedErrors.has(q.id)) {
                return {
                  ...q,
                  retry_count: (q.retry_count || 0) + 1,
                  last_error: failedErrors.get(q.id),
                };
              }
              return q;
            });
            // Keep all unsynced items intact and retain only the 25 most recent synced items to prevent storage bloat
            const unsynced = updated.filter((q) => !q.synced);
            const recentSynced = updated.filter((q) => q.synced).slice(0, 25);
            return [...unsynced, ...recentSynced];
          });
        }

        if (succeededIds.size > 0 && failedErrors.size === 0) {
          showToast(
            `অফলাইন কিউয়ের ${succeededIds.size}টি তথ্য সফলভাবে সার্ভারে সিঙ্ক হয়েছে।`,
            'success'
          );
        } else if (succeededIds.size > 0 && failedErrors.size > 0) {
          showToast(
            `${succeededIds.size}টি রেকর্ড সিঙ্ক হয়েছে, ${failedErrors.size}টি রেকর্ড পরবর্তীতে পুনরায় চেষ্টা করা হবে।`,
            'warning'
          );
        } else if (!forceOnline) {
          showToast('সার্ভারের সাথে সিঙ্ক সম্পন্ন হয়নি। পরবর্তীতে স্বয়ংক্রিয়ভাবে চেষ্টা করা হবে।', 'warning');
        }

        return { syncedCount: succeededIds.size, failedCount: failedErrors.size };
      } finally {
        isSyncingRef.current = false;
      }
    },
    [isOnline, activeInstitutionId, institution.id, showToast]
  );

  // Auto-sync pending queue on app mount/reload, reconnect, simulated-offline toggle off, or tab focus
  const retryablePendingCount = useMemo(
    () => offlineSyncQueue.filter((q) => !q.synced && (q.retry_count || 0) < 8).length,
    [offlineSyncQueue]
  );

  useEffect(() => {
    if (!isOnline || isSimulatedOffline || retryablePendingCount === 0) return;
    const elapsed = Date.now() - lastAutoSyncAttemptRef.current;
    const delayMs = elapsed >= 15000 ? 700 : Math.max(15000 - elapsed, 1500);
    const timer = window.setTimeout(() => {
      if (!isSimulatedOfflineRef.current && (typeof navigator === 'undefined' || navigator.onLine)) {
        void syncOfflineQueue(true);
      }
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [isOnline, isSimulatedOffline, retryablePendingCount, currentUserDetails?.id, syncOfflineQueue]);

  // Network, Visibility and PWA Event Listeners
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const handleOnline = () => {
        setIsOnlineState(true);
        const hasPending = offlineSyncQueueRef.current.some((q) => !q.synced);
        if (hasPending && !isSimulatedOfflineRef.current) {
          showToast('ইন্টারনেট সংযোগ ফিরে এসেছে। অফলাইন ডেটা অটো সিঙ্ক হচ্ছে...', 'info');
          void syncOfflineQueue(true);
        }
      };

      const handleOffline = () => {
        setIsOnlineState(false);
        showToast('ইন্টারনেট সংযোগ বিচ্ছিন্ন! অফলাইন মোড চালু হয়েছে।', 'warning');
      };

      const handleVisibilityChange = () => {
        if (document.visibilityState !== 'visible') return;
        const browserOnline = typeof navigator === 'undefined' || navigator.onLine;
        const hasRetryable = offlineSyncQueueRef.current.some(
          (q) => !q.synced && (q.retry_count || 0) < 8
        );
        if (browserOnline && !isSimulatedOfflineRef.current && hasRetryable) {
          if (Date.now() - lastAutoSyncAttemptRef.current >= 10000) {
            void syncOfflineQueue(true);
          }
        }
      };

      const handleBeforeInstallPrompt = (e: any) => {
        e.preventDefault();
        setDeferredPWAInstallPrompt(e);
        setIsPWAInstallable(true);
      };

      const handleAppInstalled = () => {
        setIsPWAInstallable(false);
        setIsPWAInstalled(true);
        setDeferredPWAInstallPrompt(null);
        showToast('অ্যাপ সফলভাবে ইনস্টল হয়েছে!', 'success');
      };

      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      document.addEventListener('visibilitychange', handleVisibilityChange);
      window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.addEventListener('appinstalled', handleAppInstalled);

      return () => {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
        window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.removeEventListener('appinstalled', handleAppInstalled);
      };
    }
  }, [syncOfflineQueue, showToast]);

  const toggleSimulatedOffline = () => {
    setIsSimulatedOffline((prev) => {
      const next = !prev;
      showToast(next ? 'কৃত্রিম অফলাইন মোড চালু হয়েছে।' : 'কৃত্রিম অফলাইন মোড বন্ধ হয়েছে।', 'info');
      return next;
    });
  };

  const clearOfflineQueue = () => {
    if (isSuperAdminUser) {
      setOfflineSyncQueue([]);
      return;
    }
    const currentInstId = activeInstitutionId || institution.id || 'inst-001';
    setOfflineSyncQueue((prev) =>
      prev.filter((item: any) => {
        const itemInstId =
          item?.payload?.institution_id ||
          (Array.isArray(item?.payload) ? item.payload[0]?.institution_id : undefined) ||
          item?.institution_id ||
          'inst-001';
        return itemInstId !== currentInstId;
      })
    );
  };

  const promptPWAInstall = async (): Promise<boolean> => {
    if (!deferredPWAInstallPrompt) return false;
    try {
      deferredPWAInstallPrompt.prompt();
      const { outcome } = await deferredPWAInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPWAInstallPrompt(null);
        setIsPWAInstallable(false);
        return true;
      }
    } catch (err) {
      console.error(err);
    }
    return false;
  };

  // Recycle Bin / Soft Delete Handlers
  const moveToRecycleBin = useCallback(
    (item: {
      item_type: 'student' | 'teacher' | 'staff' | 'transaction' | 'invoice' | 'notice' | 'exam' | string;
      item_id: string;
      item_name: string;
      item_subtext?: string;
      item_data: any;
      institution_id?: string;
      reason?: string;
      silent?: boolean;
    }) => {
      const currentInstId = item.institution_id || activeInstitutionId || institution.id || 'inst-001';
      const now = new Date();
      const retentionDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

      const binItem: RecycleBinItem = {
        id: `bin-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        item_type: item.item_type,
        item_id: item.item_id,
        item_name: item.item_name,
        item_subtext: item.item_subtext,
        item_data: item.item_data,
        institution_id: currentInstId,
        deleted_at: now.toISOString(),
        deleted_by_name: currentUserDetails?.name || 'Administrator',
        deleted_by_role: currentUserRole,
        retention_until: retentionDate.toISOString(),
        days_left: 30,
        reason: item.reason || 'সফট-ডিলিট সুরক্ষা (৩০ দিন সংরক্ষিত থাকবে)',
      };

      setRecycleBin((prev) => [binItem, ...prev]);
      if (!item.silent) {
        addAuditLog(
          'DELETE',
          'RECYCLE_BIN',
          item.item_id,
          `রেকর্ড "${item.item_name}" (${item.item_type}) সফট-ডিলিট করে রিসাইকেল বিনে সংরক্ষণ করা হয়েছে। ৩০ দিনের মধ্যে পুনরুদ্ধার করা যাবে।`,
          { severity: 'medium', compliance_tag: 'SOFT_DELETE_PROTECTION' }
        );
        showToast(`"${item.item_name}" রিসাইকেল বিনে সরানো হয়েছে (৩০ দিন সংরক্ষিত থাকবে)।`, 'warning');
      }
    },
    [activeInstitutionId, institution.id, currentUserDetails?.name, currentUserRole, addAuditLog, showToast]
  );

  const restoreFromRecycleBin = useCallback(
    (binId: string): boolean => {
      const canRestore = hasDeleteAuthority({
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
      });
      if (!canRestore) {
        showToast('শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন এবং প্রধান শিক্ষক রিসাইকেল বিন থেকে পুনরুদ্ধার করতে পারেন।', 'error');
        return false;
      }

      const target = recycleBin.find((b) => b.id === binId);
      if (!target) return false;

      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      if (!isSuperAdminUser && (target.institution_id || 'inst-001') !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের রেকর্ড পুনরুদ্ধার করার অনুমতি আপনার নেই।', 'error');
        return false;
      }

      const prevBinSnapshot = recycleBin;
      setRecycleBin((prev) => prev.filter((b) => b.id !== binId));

      if (target.item_type === 'document' && target.item_data) {
        const prevDocsSnapshot = allIssuedDocumentsRef.current;
        const preservedStatus =
          target.item_data.status === 'Pending' ? 'Pending' : 'Revoked';
        const restoredDoc: IssuedDocument = {
          ...target.item_data,
          status: preservedStatus,
          institution_id: target.institution_id || currentInstId,
        };
        setAllIssuedDocuments((prev) => {
          const next = [restoredDoc, ...prev.filter((d) => d.id !== restoredDoc.id)];
          safeStorage.setItem('cdhnms_docs', JSON.stringify(next));
          return next;
        });

        void fetchWithAuthRetry(
          '/api/documents/restore',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ document: restoredDoc }),
          },
          restoredDoc.institution_id
        )
          .then(async (res) => {
            const json = await res.json().catch(() => null);
            if (res.ok && json?.success) {
              if (Array.isArray(json?.data?.issuedDocuments)) {
                applyServerTenantDocs(json.data.issuedDocuments, restoredDoc.institution_id);
              }
              addAuditLog(
                'RESTORE',
                'RECYCLE_BIN',
                target.item_id,
                `রেকর্ড "${target.item_name}" (${target.item_type}) রিসাইকেল বিন থেকে মূল স্ট্যাটাসে (${preservedStatus}) সফলভাবে পুনরুদ্ধার করা হয়েছে।`,
                { severity: 'low', compliance_tag: 'RECYCLE_BIN_RESTORATION' }
              );
              window.dispatchEvent(new CustomEvent('cdhnms_recycle_bin_restore', { detail: target }));
              showToast(`"${target.item_name}" মূল স্ট্যাটাসে (${preservedStatus}) সফলভাবে পুনরুদ্ধার করা হয়েছে।`, 'success');
            } else {
              setAllIssuedDocuments(prevDocsSnapshot);
              safeStorage.setItem('cdhnms_docs', JSON.stringify(prevDocsSnapshot));
              setRecycleBin(prevBinSnapshot);
              showToast(String(json?.error || 'সার্ভারে ডকুমেন্ট পুনরুদ্ধার করা যায়নি।'), 'error');
            }
          })
          .catch(() => {
            setAllIssuedDocuments(prevDocsSnapshot);
            safeStorage.setItem('cdhnms_docs', JSON.stringify(prevDocsSnapshot));
            setRecycleBin(prevBinSnapshot);
            showToast('নেটওয়ার্ক ত্রুটির কারণে সার্ভারে ডকুমেন্ট পুনরুদ্ধার করা যায়নি।', 'error');
          });
        return true;
      }

      addAuditLog(
        'RESTORE',
        'RECYCLE_BIN',
        target.item_id,
        `রেকর্ড "${target.item_name}" (${target.item_type}) রিসাইকেল বিন থেকে সক্রিয় অবস্থায় সফলভাবে পুনরুদ্ধার করা হয়েছে।`,
        { severity: 'low', compliance_tag: 'RECYCLE_BIN_RESTORATION' }
      );

      window.dispatchEvent(new CustomEvent('cdhnms_recycle_bin_restore', { detail: target }));

      showToast(`"${target.item_name}" সফলভাবে পুনরুদ্ধার করা হয়েছে।`, 'success');
      return true;
    },
    [
      recycleBin,
      addAuditLog,
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
      institution.id,
      isSuperAdminUser,
      showToast,
    ]
  );

  const permanentDeleteFromRecycleBin = useCallback(
    (binId: string) => {
      const canPurge = hasDeleteAuthority({
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
      });
      if (!canPurge) {
        showToast('শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন এবং প্রধান শিক্ষক স্থায়ীভাবে ডিলিট করতে পারেন।', 'error');
        return;
      }
      const target = recycleBin.find((b) => b.id === binId);
      if (!target) return;
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      if (!isSuperAdminUser && (target.institution_id || 'inst-001') !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের রেকর্ড স্থায়ীভাবে ডিলিট করার অনুমতি আপনার নেই।', 'error');
        return;
      }

      setRecycleBin((prev) => prev.filter((b) => b.id !== binId));
      addAuditLog(
        'DELETE',
        'RECYCLE_BIN_PERMANENT',
        target.item_id,
        `রিসাইকেল বিন থেকে "${target.item_name}" স্থায়ীভাবে ডাটাবেস থেকে মুছে ফেলা হয়েছে।`,
        { severity: 'high', compliance_tag: 'PERMANENT_RECORD_EXPUNGED' }
      );
      showToast(`রেকর্ডটি স্থায়ীভাবে মুছে ফেলা হয়েছে।`, 'error');
    },
    [
      recycleBin,
      addAuditLog,
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
      institution.id,
      isSuperAdminUser,
      showToast,
    ]
  );

  const emptyRecycleBin = useCallback(() => {
    const canPurge = hasDeleteAuthority({
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
    });
    if (!canPurge) {
      showToast('শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন এবং প্রধান শিক্ষক রিসাইকেল বিন খালি করতে পারেন।', 'error');
      return;
    }
    const currentInstId = activeInstitutionId || institution.id || 'inst-001';
    const tenantItems = recycleBin.filter(
      (b) => (b.institution_id || 'inst-001') === currentInstId
    );
    setRecycleBin((prev) =>
      prev.filter((b) => (b.institution_id || 'inst-001') !== currentInstId)
    );
    addAuditLog(
      'DELETE',
      'RECYCLE_BIN_EMPTY',
      'ALL',
      `রিসাইকেল বিনে থাকা মোট ${tenantItems.length} টি রেকর্ড স্থায়ীভাবে পরিষ্কার (Empty Recycle Bin) করা হয়েছে।`,
      { severity: 'critical', compliance_tag: 'BULK_TRASH_PURGE' }
    );
    showToast(`রিসাইকেল বিন সম্পূর্ণ খালি করা হয়েছে।`, 'info');
  }, [
    activeInstitutionId,
    institution.id,
    recycleBin,
    addAuditLog,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    showToast,
  ]);

  // Disaster Recovery Snapshot & Encrypted Backup
  const createDatabaseSnapshot = useCallback(
    (notes?: string): DatabaseSnapshot => {
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const matchSnapTenant = (itemInstId?: string) =>
        (!itemInstId && currentInstId === 'inst-001') || itemInstId === currentInstId;
      const filterSnapList = <T extends { institution_id?: string }>(list: T[]): T[] =>
        Array.isArray(list) ? list.filter((item) => matchSnapTenant(item?.institution_id)) : [];

      const liveStudents = filterSnapList(safeStorage.getJSON('cdhnms_students', getDefaultSeedList(initialStudents)));
      const liveTeachers = filterSnapList(safeStorage.getJSON('cdhnms_teachers', getDefaultSeedList(initialTeachers)));
      const liveStaff = filterSnapList(safeStorage.getJSON('cdhnms_staff', getDefaultSeedList(initialStaff)));
      const liveClasses = filterSnapList(safeStorage.getJSON('cdhnms_classes', getDefaultSeedList(initialClasses)));
      const liveDepartments = safeStorage
        .getJSON<any[]>('cdhnms_departments', getDefaultSeedList(initialDepartments))
        .filter((d) => !d?.institution_id || d.institution_id === 'all' || d.institution_id === currentInstId);
      const liveSubjects = filterSnapList(safeStorage.getJSON('cdhnms_subjects', getDefaultSeedList(initialSubjects)));
      const liveRoutines = filterSnapList(safeStorage.getJSON('cdhnms_routines', getDefaultSeedList(initialRoutines)));
      const liveAdmissions = filterSnapList(safeStorage.getJSON('cdhnms_admissions', getDefaultSeedList(initialAdmissions)));
      const liveExams = filterSnapList(safeStorage.getJSON('cdhnms_exams', getDefaultSeedList(initialExams)));
      const liveExamMarks = filterSnapList(safeStorage.getJSON('cdhnms_exam_marks', getDefaultSeedList(initialMarks)));
      const liveSeatingPlans = filterSnapList(
        safeStorage.getJSON('cdhnms_seating_plans', getDefaultSeedList(initialSeatingPlans))
      );
      const liveNotices = filterSnapList(
        safeStorage.getJSON(
          'cdhnms_all_notices',
          safeStorage.getJSON('cdhnms_notices', getDefaultSeedList(initialNotices))
        )
      );
      const liveNewsEvents = filterSnapList(safeStorage.getJSON('cdhnms_all_news_events', []));
      const liveGalleryAlbums = filterSnapList(safeStorage.getJSON('cdhnms_all_gallery_albums', []));
      const liveVideoGallery = filterSnapList(safeStorage.getJSON('cdhnms_all_video_gallery', []));
      const liveDownloads = filterSnapList(safeStorage.getJSON('cdhnms_all_downloads', []));
      const liveTransactions = filterSnapList(
        safeStorage.getJSON('cdhnms_transactions', getDefaultSeedList(initialTransactions))
      );
      const liveInvoices = filterSnapList(safeStorage.getJSON('cdhnms_invoices', getDefaultSeedList(initialInvoices)));
      const liveFeeStructures = filterSnapList(
        safeStorage.getJSON('cdhnms_fee_structures', getDefaultSeedList(initialFeeStructures))
      );
      const livePayrollRecords = filterSnapList(
        safeStorage.getJSON('cdhnms_payroll_records', getDefaultSeedList(initialPayrollRecords))
      );
      const liveGuardians = filterSnapList(safeStorage.getJSON('cdhnms_guardians', getDefaultSeedList(initialGuardians)));
      const liveAttendance = filterSnapList(safeStorage.getJSON('cdhnms_attendance', []));
      const liveDailyDiaries = filterSnapList(
        safeStorage.getJSON('cdhnms_daily_diaries', getDefaultSeedList(initialDailyDiaries))
      );
      const liveStudentPerformances = filterSnapList(
        safeStorage.getJSON('cdhnms_student_performances', getDefaultSeedList(initialStudentPerformances))
      );
      const liveIssuedDocuments = filterSnapList(safeStorage.getJSON('cdhnms_docs', allIssuedDocuments));
      const savedAllWebConfigs = safeStorage.getJSON<Record<string, WebsiteConfig>>('cdhnms_all_website_configs', {});
      const liveWebsiteConfig =
        savedAllWebConfigs[currentInstId] || safeStorage.getJSON('cdhnms_website_config', initialWebsiteConfig);

      const livePaymentGateways = filterSnapList(safeStorage.getJSON('cdhnms_payment_gateways', []));
      const savedSmsByInst = safeStorage.getJSON<Record<string, any[]>>('cdhnms_sms_gateways_by_inst', {});
      const liveSmsGateways =
        savedSmsByInst[currentInstId] || safeStorage.getJSON('cdhnms_sms_gateways', []);

      const snapshotPkg = createDatabaseSnapshotPackage(
        {
          institution,
          students: liveStudents,
          teachers: liveTeachers,
          staff: liveStaff,
          classes: liveClasses,
          departments: liveDepartments,
          subjects: liveSubjects,
          routines: liveRoutines,
          admissions: liveAdmissions,
          exams: liveExams,
          examMarks: liveExamMarks,
          seatingPlans: liveSeatingPlans,
          notices: liveNotices,
          newsEvents: liveNewsEvents,
          galleryAlbums: liveGalleryAlbums,
          videoGallery: liveVideoGallery,
          downloads: liveDownloads,
          transactions: liveTransactions,
          invoices: liveInvoices,
          feeStructures: liveFeeStructures,
          payrollRecords: livePayrollRecords,
          guardians: liveGuardians,
          attendanceRecords: liveAttendance,
          dailyDiaries: liveDailyDiaries,
          studentPerformances: liveStudentPerformances,
          issuedDocuments: liveIssuedDocuments,
          auditLogs: filterSnapList(auditLogs),
          recycleBin: filterSnapList(recycleBin),
          websiteConfig: liveWebsiteConfig,
          paymentGateways: livePaymentGateways,
          smsGateways: liveSmsGateways,
          securitySettings,
        } as any,
        currentUserDetails?.name || 'Super Admin',
        securitySettings.hmac_secret_salt || DEFAULT_INSTITUTION_HMAC_SALT
      );

      const totalRecords = Object.values(snapshotPkg.record_counts || {}).reduce(
        (sum, n) => sum + (Number(n) || 0),
        0
      );
      const payloadSizeKb = Math.max(1, Math.round(JSON.stringify(snapshotPkg).length / 1024));
      const cleanLabel = (notes || '').trim() || 'ম্যানুয়াল ডাটাবেস স্ন্যাপশট';

      const snapshotRecord: DatabaseSnapshot = {
        id: `snap-${Date.now()}`,
        label: cleanLabel,
        trigger: cleanLabel.includes('দৈনিক') || cleanLabel.includes('ক্রোন') ? 'daily_cron' : 'manual',
        size_kb: payloadSizeKb,
        records_count: totalRecords,
        created_at: snapshotPkg.created_at,
        institution_id: currentInstId,
        institution_name: institution.name_bn,
        version: snapshotPkg.version,
        record_counts: snapshotPkg.record_counts,
        checksum: snapshotPkg.checksum,
        encrypted: true,
        created_by: snapshotPkg.created_by,
        data_payload: snapshotPkg,
      };

      setDatabaseSnapshots((prev) => [snapshotRecord, ...prev.slice(0, 19)]);
      setSecuritySettings((prev) => {
        const nextSec = { ...prev, institution_id: currentInstId, last_snapshot_at: snapshotPkg.created_at };
        const { hmac_secret_salt: _omitSalt, ...storageSafeSec } = nextSec;
        safeStorage.setJSON(`cdhnms_security_settings_${currentInstId}`, storageSafeSec);
        safeStorage.setJSON('cdhnms_security_settings', storageSafeSec);
        return nextSec;
      });

      fetchWithAuthRetry(
        '/api/system/snapshots',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(snapshotRecord),
        },
        currentInstId
      ).catch((err) => console.warn('Cloud snapshot server sync fallback:', err));

      addAuditLog(
        'SNAPSHOT',
        'DISASTER_RECOVERY',
        snapshotRecord.id,
        `স্বয়ংক্রিয় ক্লাউড স্ন্যাপশট ও এনক্রিপ্টেড ডাটাবেস ব্যাকআপ সম্পন্ন। মোট রেকর্ড: ${totalRecords} টি। ${notes ? `(${notes})` : ''}`,
        { severity: 'low', compliance_tag: 'AUTOMATED_DATABASE_SNAPSHOT' }
      );

      showToast('এনক্রিপ্টেড ডাটাবেস স্ন্যাপশট সফলভাবে সার্ভার ও লোকাল স্টোরেজে সংরক্ষিত হয়েছে।', 'success');
      return snapshotRecord;
    },
    [
      activeInstitutionId,
      institution,
      auditLogs,
      recycleBin,
      currentUserDetails?.name,
      securitySettings,
      addAuditLog,
      setSecuritySettings,
    ]
  );

  const downloadEncryptedBackup = useCallback(() => {
    const canBackup = hasDeleteAuthority({
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
    });
    if (!canBackup) {
      showToast('এনক্রিপ্টেড ব্যাকআপ ডাউনলোডের অনুমতি শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন ও প্রধান শিক্ষকের রয়েছে।', 'error');
      return;
    }
    const snap = createDatabaseSnapshot('ব্যবহারকারী কর্তৃক অফসাইট ডাউনলোড');
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(snap.data_payload, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    const codePrefix = (institution.code || 'ERP').split('-')[0];
    downloadAnchor.setAttribute('download', `${codePrefix}-BACKUP-${institution.code || 'INST'}-${getLocalIsoDate()}.cdhnms-backup`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    addAuditLog(
      'EXPORT',
      'DISASTER_RECOVERY',
      snap.id,
      `এনক্রিপ্টেড ডাটাবেস ব্যাকআপ প্যাকেজ অফসাইট স্টোরেজের জন্য সফলভাবে ডাউনলোড করা হয়েছে।`,
      { severity: 'medium', compliance_tag: 'OFFSITE_BACKUP_DOWNLOAD' }
    );
    showToast('এনক্রিপ্টেড ব্যাকআপ ফাইল (.cdhnms-backup) ডাউনলোড সম্পন্ন!', 'success');
  }, [
    createDatabaseSnapshot,
    institution.code,
    institution.id,
    activeInstitutionId,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    addAuditLog,
    showToast,
  ]);

  const restoreFromSnapshotPackage = useCallback(
    async (pkg: any): Promise<{ success: boolean; message: string }> => {
      const canRestore = hasDeleteAuthority({
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId: activeInstitutionId || institution.id || 'inst-001',
      });
      if (!canRestore) {
        return {
          success: false,
          message: 'ডাটাবেস রিস্টোর করার অনুমতি শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন ও প্রধান শিক্ষকের রয়েছে।',
        };
      }

      const verified = verifySnapshotPackage(pkg, securitySettings.hmac_secret_salt || DEFAULT_INSTITUTION_HMAC_SALT);
      if (!verified.isValid) {
        return { success: false, message: verified.message };
      }

      try {
        const rawPayload = pkg.payload || {};
        const currentInstId = activeInstitutionId || institution.id || 'inst-001';
        const packageInstId = rawPayload?.institution?.id || pkg.institution_id || currentInstId;
        if (!isSuperAdminUser && packageInstId !== currentInstId) {
          return {
            success: false,
            message: 'অন্য প্রতিষ্ঠানের ব্যাকআপ ফাইল বর্তমান প্রতিষ্ঠানে রিস্টোর করার অনুমতি নেই।',
          };
        }
        const targetInstId = isSuperAdminUser ? packageInstId : currentInstId;
        const filterTenantOnly = (arr: any[]) =>
          arr
            .filter((item) => item && (!item.institution_id || item.institution_id === targetInstId || item.institution_id === 'all'))
            .map((item) => ({
              ...item,
              institution_id: item.institution_id === 'all' ? 'all' : targetInstId,
            }));

        // Build an isolated tenant-only payload for the server so other institutions' localStorage rows are NEVER sent or re-tagged
        const serverTenantPayload: Record<string, any> = {
          ...(rawPayload.institution ? { institution: { ...rawPayload.institution, id: targetInstId } } : {}),
          ...(rawPayload.websiteConfig ? { websiteConfig: { ...rawPayload.websiteConfig, institution_id: targetInstId } } : {}),
          ...(rawPayload.securitySettings ? { securitySettings: { ...rawPayload.securitySettings, institution_id: targetInstId } } : {}),
          ...(Array.isArray(rawPayload.smsGateways) ? { smsGateways: rawPayload.smsGateways } : {}),
        };
        const tenantArrayKeys = [
          'students', 'teachers', 'staff', 'classes', 'departments', 'subjects', 'routines',
          'admissions', 'exams', 'examMarks', 'seatingPlans', 'notices', 'newsEvents',
          'galleryAlbums', 'videoGallery', 'downloads', 'transactions', 'invoices',
          'feeStructures', 'payrollRecords', 'guardians', 'attendanceRecords', 'dailyDiaries',
          'studentPerformances', 'issuedDocuments', 'paymentGateways',
        ];
        for (const key of tenantArrayKeys) {
          if (Array.isArray(rawPayload[key])) {
            serverTenantPayload[key] = filterTenantOnly(rawPayload[key]);
          }
        }

        // Shallow clone for local multi-tenant localStorage hydration without mutating serverTenantPayload
        const payload: Record<string, any> = { ...rawPayload };

        if (payload.institution) {
          setInstitution(payload.institution);
          safeStorage.setJSON('cdhnms_institution', payload.institution);
        }
        if (payload.websiteConfig) {
          if (onRestoreWebsiteConfig) {
            onRestoreWebsiteConfig(targetInstId, payload.websiteConfig);
          } else {
            safeStorage.setJSON('cdhnms_website_config', payload.websiteConfig);
          }
        }
        const mergeTenantStorageList = (storageKey: string, incomingList: any[], fallbackInit: any[] = []) => {
          const safeFallback = isDemoSeedEnabled() ? fallbackInit : [];
          const existing = safeStorage.getJSON<any[]>(storageKey, safeFallback);
          const others = Array.isArray(existing)
            ? existing.filter((item) => (item?.institution_id || 'inst-001') !== targetInstId)
            : [];
          const normalizedIncoming = filterTenantOnly(incomingList);
          const merged = [...normalizedIncoming, ...others];
          safeStorage.setJSON(storageKey, merged);
          return merged;
        };

        if (Array.isArray(payload.students)) {
          payload.students = mergeTenantStorageList('cdhnms_students', payload.students, initialStudents);
        }
        if (Array.isArray(payload.teachers)) {
          payload.teachers = mergeTenantStorageList('cdhnms_teachers', payload.teachers, initialTeachers);
        }
        if (Array.isArray(payload.staff)) {
          payload.staff = mergeTenantStorageList('cdhnms_staff', payload.staff, initialStaff);
        }
        if (Array.isArray(payload.classes)) {
          payload.classes = mergeTenantStorageList('cdhnms_classes', payload.classes, initialClasses);
        }
        if (Array.isArray(payload.departments)) {
          const existingDepts = safeStorage.getJSON<any[]>('cdhnms_departments', []);
          const otherDepts = existingDepts.filter(
            (d) => d && d.institution_id && d.institution_id !== 'all' && d.institution_id !== targetInstId
          );
          const restoredIds = new Set(payload.departments.map((d: any) => d?.id));
          const mergedDepts = [
            ...otherDepts.filter((d) => !restoredIds.has(d.id)),
            ...payload.departments,
          ];
          safeStorage.setJSON('cdhnms_departments', mergedDepts);
          payload.departments = mergedDepts;
        }
        if (Array.isArray(payload.subjects)) {
          payload.subjects = mergeTenantStorageList('cdhnms_subjects', payload.subjects, initialSubjects);
        }
        if (Array.isArray(payload.routines)) {
          payload.routines = mergeTenantStorageList('cdhnms_routines', payload.routines, initialRoutines);
        }
        if (Array.isArray(payload.admissions)) {
          payload.admissions = mergeTenantStorageList('cdhnms_admissions', payload.admissions, initialAdmissions);
        }
        if (Array.isArray(payload.exams)) {
          payload.exams = mergeTenantStorageList('cdhnms_exams', payload.exams, initialExams);
        }
        if (Array.isArray(payload.examMarks)) {
          payload.examMarks = mergeTenantStorageList('cdhnms_exam_marks', payload.examMarks, initialMarks);
        }
        if (Array.isArray(payload.seatingPlans)) {
          payload.seatingPlans = mergeTenantStorageList('cdhnms_seating_plans', payload.seatingPlans, initialSeatingPlans);
        }
        if (Array.isArray(payload.notices)) {
          const mergedNotices = mergeTenantStorageList('cdhnms_all_notices', payload.notices, initialNotices);
          safeStorage.setJSON('cdhnms_notices', mergedNotices.filter((n) => (n.institution_id || 'inst-001') === targetInstId));
          payload.notices = mergedNotices;
        }
        if (Array.isArray(payload.newsEvents)) {
          payload.newsEvents = mergeTenantStorageList('cdhnms_all_news_events', payload.newsEvents, []);
        }
        if (Array.isArray(payload.galleryAlbums)) {
          payload.galleryAlbums = mergeTenantStorageList('cdhnms_all_gallery_albums', payload.galleryAlbums, []);
        }
        if (Array.isArray(payload.videoGallery)) {
          payload.videoGallery = mergeTenantStorageList('cdhnms_all_video_gallery', payload.videoGallery, []);
        }
        if (Array.isArray(payload.downloads)) {
          payload.downloads = mergeTenantStorageList('cdhnms_all_downloads', payload.downloads, []);
        }
        if (Array.isArray(payload.transactions)) {
          payload.transactions = mergeTenantStorageList('cdhnms_transactions', payload.transactions, initialTransactions);
        }
        if (Array.isArray(payload.invoices)) {
          payload.invoices = mergeTenantStorageList('cdhnms_invoices', payload.invoices, initialInvoices);
        }
        if (Array.isArray(payload.feeStructures)) {
          payload.feeStructures = mergeTenantStorageList('cdhnms_fee_structures', payload.feeStructures, initialFeeStructures);
        }
        if (Array.isArray(payload.payrollRecords)) {
          payload.payrollRecords = mergeTenantStorageList('cdhnms_payroll_records', payload.payrollRecords, initialPayrollRecords);
        }
        if (Array.isArray(payload.guardians)) {
          payload.guardians = mergeTenantStorageList('cdhnms_guardians', payload.guardians, initialGuardians);
        }
        if (Array.isArray(payload.attendanceRecords)) {
          payload.attendanceRecords = mergeTenantStorageList('cdhnms_attendance', payload.attendanceRecords, []);
        }
        if (Array.isArray(payload.dailyDiaries)) {
          payload.dailyDiaries = mergeTenantStorageList('cdhnms_daily_diaries', payload.dailyDiaries, initialDailyDiaries);
        }
        if (Array.isArray(payload.studentPerformances)) {
          payload.studentPerformances = mergeTenantStorageList('cdhnms_student_performances', payload.studentPerformances, initialStudentPerformances);
        }
        if (Array.isArray(payload.issuedDocuments)) {
          const mergedDocs = mergeTenantStorageList('cdhnms_docs', payload.issuedDocuments, allIssuedDocuments);
          setAllIssuedDocuments(mergedDocs);
          payload.issuedDocuments = mergedDocs;
        }
        if (Array.isArray(payload.auditLogs)) {
          const mergedLogs = mergeTenantStorageList('cdhnms_audit', payload.auditLogs, auditLogs);
          setAuditLogs(mergedLogs);
          payload.auditLogs = mergedLogs;
        }
        if (Array.isArray(payload.recycleBin)) {
          const mergedBin = mergeTenantStorageList('cdhnms_recycle_bin', payload.recycleBin, recycleBin);
          setRecycleBin(mergedBin);
          payload.recycleBin = mergedBin;
        }
        if (Array.isArray(payload.paymentGateways)) {
          payload.paymentGateways = mergeTenantStorageList('cdhnms_payment_gateways', payload.paymentGateways, []);
        }
        if (Array.isArray(payload.smsGateways)) {
          const savedByInst = safeStorage.getJSON<Record<string, any[]>>('cdhnms_sms_gateways_by_inst', {});
          savedByInst[targetInstId] = payload.smsGateways;
          safeStorage.setJSON('cdhnms_sms_gateways_by_inst', savedByInst);
          safeStorage.setJSON('cdhnms_sms_gateways', payload.smsGateways);
        }
        if (payload.securitySettings && typeof payload.securitySettings === 'object') {
          setSecuritySettings((prev) => {
            const base =
              prev.institution_id === targetInstId
                ? prev
                : { ...initialSecuritySettings, institution_id: targetInstId };
            const nextSec = { ...base, ...payload.securitySettings, institution_id: targetInstId };
            const { hmac_secret_salt: _omitSalt, ...storageSafeSec } = nextSec;
            safeStorage.setJSON(`cdhnms_security_settings_${targetInstId}`, storageSafeSec);
            safeStorage.setJSON('cdhnms_security_settings', storageSafeSec);
            return nextSec;
          });
        }

        await fetchWithAuthRetry(
          '/api/system/restore-snapshot',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ institution_id: targetInstId, payload: serverTenantPayload }),
          },
          targetInstId
        ).catch((err) => {
          console.warn('Snapshot server sync warning:', err);
        });

        addAuditLog(
          'RESTORE',
          'DISASTER_RECOVERY',
          targetInstId,
          `দুর্যোগ পুনরুদ্ধার সম্পন্ন: ব্যাকআপ স্ন্যাপশট (তারিখ: ${pkg.created_at}) থেকে ডাটাবেস ও সার্ভার সফলভাবে রিস্টোর করা হয়েছে।`,
          { severity: 'critical', compliance_tag: 'DISASTER_RECOVERY_EXECUTION' }
        );

        window.dispatchEvent(new CustomEvent('cdhnms_database_restored', { detail: payload }));

        showToast('ডাটাবেস দুর্যোগ পুনরুদ্ধার সফলভাবে সম্পন্ন হয়েছে!', 'success');
        return { success: true, message: 'সফলভাবে পুনরুদ্ধার সম্পন্ন হয়েছে।' };
      } catch (err: any) {
        return { success: false, message: `পুনরুদ্ধার প্রক্রিয়া ব্যর্থ: ${err.message}` };
      }
    },
    [
      securitySettings.hmac_secret_salt,
      activeInstitutionId,
      institution.id,
      isSuperAdminUser,
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      addAuditLog,
      setInstitution,
      onRestoreWebsiteConfig,
    ]
  );

  // Issued Documents handlers — atomic dedicated routes with rollback & audit logging
  const applyServerTenantDocs = (serverTenantDocs: IssuedDocument[], targetInstId: string) => {
    setAllIssuedDocuments((prev) => {
      const others = prev.filter((d) => (d.institution_id || 'inst-001') !== targetInstId);
      const next = [...serverTenantDocs, ...others];
      safeStorage.setItem('cdhnms_docs', JSON.stringify(next));
      return next;
    });
    invalidateSettingsBundleCache(targetInstId);
  };

  const buildOptimisticDoc = (
    doc: Partial<IssuedDocument> & { recipient_id: string; recipient_name: string; document_type: any },
    currentId: string,
    idx = 0
  ): IssuedDocument => {
    const isPendingRequest = doc.status === 'Pending';
    return {
      id: doc.id || `doc-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
      institution_id: currentId,
      document_type: doc.document_type,
      recipient_id: doc.recipient_id,
      recipient_name: doc.recipient_name,
      class_or_designation: doc.class_or_designation || '',
      issue_date: doc.issue_date || getLocalIsoDate(),
      serial_no: doc.serial_no || `${isPendingRequest ? 'REQ' : 'DOC'}${Date.now().toString().substring(5)}${idx}`,
      qr_token: doc.qr_token || `VERIFY-${doc.recipient_id}-${Date.now().toString(36).toUpperCase()}-${idx}`,
      status: doc.status || 'Valid',
      digital_signature_present: isPendingRequest ? false : (doc.digital_signature_present ?? true),
      meta_payload: doc.meta_payload || {},
    };
  };

  const issueDocument = async (
    doc: Partial<IssuedDocument> & { recipient_id: string; recipient_name: string; document_type: any }
  ): Promise<{ success: boolean; document?: IssuedDocument; error?: string }> => {
    const currentId = doc.institution_id || activeInstitutionId || institution.id || 'inst-001';
    const isPendingRequest = doc.status === 'Pending';
    const newDoc = buildOptimisticDoc(doc, currentId, 0);
    const prevSnapshot = allIssuedDocumentsRef.current;

    setAllIssuedDocuments((prev) => {
      const next = [
        newDoc,
        ...prev.filter((d) => {
          if (d.id === newDoc.id) return false;
          if (
            !isPendingRequest &&
            d.status === 'Pending' &&
            (d.institution_id || 'inst-001') === currentId &&
            d.recipient_id === newDoc.recipient_id &&
            d.document_type === newDoc.document_type
          ) {
            return false;
          }
          return true;
        }),
      ];
      safeStorage.setItem('cdhnms_docs', JSON.stringify(next));
      return next;
    });

    const isAuthenticatedSession = Boolean(currentUserDetails?.id || isSuperAdminUser);
    if (!isAuthenticatedSession) {
      return { success: true, document: newDoc };
    }

    const endpoint = isPendingRequest ? '/api/settings/document-request' : '/api/documents/issue';
    const bodyPayload = isPendingRequest ? newDoc : { document: newDoc };
    try {
      const res = await fetchWithAuthRetry(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        },
        currentId
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        if (Array.isArray(json?.data?.issuedDocuments)) {
          applyServerTenantDocs(json.data.issuedDocuments, currentId);
        }
        const confirmedDoc: IssuedDocument = json?.data?.document || newDoc;
        addAuditLog(
          'CREATE',
          'DocumentEngine',
          confirmedDoc.serial_no,
          `${isPendingRequest ? 'ডকুমেন্ট আবেদন' : 'ডকুমেন্ট ইস্যু/অনুমোদন'}: ${confirmedDoc.document_type} (#${confirmedDoc.serial_no}) — ${confirmedDoc.recipient_name}`,
          { severity: 'low', compliance_tag: isPendingRequest ? 'DOCUMENT_REQUEST' : 'DOCUMENT_ISSUED' }
        );
        return { success: true, document: confirmedDoc };
      }
      // Rollback optimistic update on server rejection (e.g. 403 / 409)
      setAllIssuedDocuments(prevSnapshot);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(prevSnapshot));
      const errMsg = String(json?.error || 'সার্ভারে ডকুমেন্ট সংরক্ষণ করা যায়নি।');
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    } catch {
      setAllIssuedDocuments(prevSnapshot);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(prevSnapshot));
      const errMsg = 'নেটওয়ার্ক ত্রুটির কারণে সার্ভারে ডকুমেন্ট সংরক্ষণ করা যায়নি। পুনরায় চেষ্টা করুন।';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
  };

  const issueDocumentsBatch = async (
    docs: Array<Partial<IssuedDocument> & { recipient_id: string; recipient_name: string; document_type: any }>
  ): Promise<{ success: boolean; count: number; error?: string }> => {
    if (!Array.isArray(docs) || docs.length === 0) {
      return { success: false, count: 0, error: 'ইস্যু করার জন্য কোনো ডকুমেন্ট নির্বাচন করা হয়নি।' };
    }
    const currentId = docs[0]?.institution_id || activeInstitutionId || institution.id || 'inst-001';
    const prevSnapshot = allIssuedDocumentsRef.current;
    const optimisticBatch = docs.map((d, idx) => buildOptimisticDoc(d, d.institution_id || currentId, idx));
    const batchIds = new Set(optimisticBatch.map((d) => d.id));

    setAllIssuedDocuments((prev) => {
      const next = [...optimisticBatch, ...prev.filter((d) => !batchIds.has(d.id))];
      safeStorage.setItem('cdhnms_docs', JSON.stringify(next));
      return next;
    });

    try {
      const res = await fetchWithAuthRetry(
        '/api/documents/issue',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documents: optimisticBatch }),
        },
        currentId
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        if (Array.isArray(json?.data?.issuedDocuments)) {
          applyServerTenantDocs(json.data.issuedDocuments, currentId);
        }
        addAuditLog(
          'CREATE',
          'DocumentEngine',
          `batch-${optimisticBatch.length}`,
          `বাল্ক ডকুমেন্ট আর্কাইভ: ${optimisticBatch.length}টি ${optimisticBatch[0]?.document_type || 'ডকুমেন্ট'} ইস্যু ও সংরক্ষিত।`,
          { severity: 'low', compliance_tag: 'BULK_DOCUMENTS_ISSUED' }
        );
        return { success: true, count: optimisticBatch.length };
      }
      setAllIssuedDocuments(prevSnapshot);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(prevSnapshot));
      const errMsg = String(json?.error || 'সার্ভারে বাল্ক ডকুমেন্ট সংরক্ষণ করা যায়নি।');
      showToast(errMsg, 'error');
      return { success: false, count: 0, error: errMsg };
    } catch {
      setAllIssuedDocuments(prevSnapshot);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(prevSnapshot));
      const errMsg = 'নেটওয়ার্ক ত্রুটির কারণে সার্ভারে বাল্ক ডকুমেন্ট সংরক্ষণ করা যায়নি।';
      showToast(errMsg, 'error');
      return { success: false, count: 0, error: errMsg };
    }
  };

  const deleteDocument = async (id: string): Promise<{ success: boolean; error?: string }> => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    const prevSnapshot = allIssuedDocumentsRef.current;
    const target = prevSnapshot.find((d) => d.id === id);
    if (!target) return { success: false, error: 'ডকুমেন্টটি খুঁজে পাওয়া যায়নি।' };

    const canDelete =
      isSuperAdminUser ||
      hasDeleteAuthority({
        currentUserRole,
        currentUserRoles,
        currentUserDetails,
        activeInstitutionId: currentId,
      });
    if (!canDelete) {
      const errMsg = 'অননুমোদিত: আর্কাইভ থেকে ডকুমেন্ট মুছে ফেলার অনুমতি কেবল অধ্যক্ষ বা প্রতিষ্ঠান অ্যাডমিনের।';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }

    if (target.status === 'Valid') {
      const errMsg = 'বৈধ (Valid) সনদ সরাসরি মুছা যাবে না। প্রথমে সনদটি বাতিল (Revoke) করুন।';
      showToast(errMsg, 'warning');
      return { success: false, error: errMsg };
    }

    const targetInstId = target.institution_id || currentId;
    setAllIssuedDocuments((prev) => {
      const next = prev.filter((d) => d.id !== id);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(next));
      return next;
    });

    try {
      const res = await fetchWithAuthRetry(
        `/api/documents/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        targetInstId
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        if (Array.isArray(json?.data?.issuedDocuments)) {
          applyServerTenantDocs(json.data.issuedDocuments, targetInstId);
        }
        moveToRecycleBin({
          item_type: 'document',
          item_id: target.id,
          item_name: `${target.document_type} (#${target.serial_no}) — ${target.recipient_name}`,
          item_subtext: target.class_or_designation || target.recipient_id,
          item_data: target,
          institution_id: targetInstId,
          reason: 'আর্কাইভ থেকে ডকুমেন্ট অপসারণ',
          silent: true,
        });
        addAuditLog(
          'DELETE',
          'DocumentEngine',
          target.serial_no || target.id,
          `আর্কাইভ থেকে ডকুমেন্ট অপসারণ (রিসাইকেল বিনে সংরক্ষিত): ${target.document_type} (#${target.serial_no}) — ${target.recipient_name}`,
          { severity: 'high', compliance_tag: 'DOCUMENT_DELETED' }
        );
        showToast('ডকুমেন্টটি আর্কাইভ থেকে অপসারণ করে রিসাইকেল বিনে সংরক্ষণ করা হয়েছে।', 'info');
        return { success: true };
      }
      setAllIssuedDocuments(prevSnapshot);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(prevSnapshot));
      const errMsg = String(json?.error || 'সার্ভার থেকে ডকুমেন্ট মুছা যায়নি।');
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    } catch {
      setAllIssuedDocuments(prevSnapshot);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(prevSnapshot));
      const errMsg = 'নেটওয়ার্ক ত্রুটির কারণে সার্ভার থেকে ডকুমেন্ট মুছা যায়নি।';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
  };

  const revokeDocument = async (
    id: string,
    reason?: string
  ): Promise<{ success: boolean; error?: string }> => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    const canRevoke =
      isSuperAdminUser ||
      hasAnyRole(currentUserRole, currentUserRoles, [
        ...CLIENT_INSTITUTION_ADMIN_ROLES,
        'office_staff',
        'accountant',
        'exam_controller',
        'admission_officer',
      ]);
    if (!canRevoke) {
      const errMsg = 'অননুমোদিত: ডকুমেন্ট বাতিল (Revoke) করার অনুমতি আপনার নেই।';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
    const prevSnapshot = allIssuedDocumentsRef.current;
    const target = prevSnapshot.find((d) => d.id === id);
    if (!target) return { success: false, error: 'ডকুমেন্টটি খুঁজে পাওয়া যায়নি।' };

    const targetInstId = target.institution_id || currentId;
    const cleanReason = reason || 'অফিসিয়াল প্রত্যাহার ও বাতিল';

    setAllIssuedDocuments((prev) => {
      const next = prev.map((d) => {
        if (d.id === id) {
          return {
            ...d,
            status: 'Revoked' as const,
            meta_payload: {
              ...(d.meta_payload || {}),
              revocation_reason: cleanReason,
              revoked_at: new Date().toISOString(),
            },
          };
        }
        return d;
      });
      safeStorage.setItem('cdhnms_docs', JSON.stringify(next));
      return next;
    });

    try {
      const res = await fetchWithAuthRetry(
        `/api/documents/${encodeURIComponent(id)}/revoke`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ reason: cleanReason }),
        },
        targetInstId
      );
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        if (Array.isArray(json?.data?.issuedDocuments)) {
          applyServerTenantDocs(json.data.issuedDocuments, targetInstId);
        }
        addAuditLog(
          'UPDATE',
          'DocumentEngine',
          target.serial_no || target.id,
          `ডকুমেন্ট বাতিল (Revoked): ${target.document_type} (#${target.serial_no}) — ${target.recipient_name} | কারণ: ${cleanReason}`,
          { severity: 'medium', compliance_tag: 'DOCUMENT_REVOKED' }
        );
        return { success: true };
      }
      setAllIssuedDocuments(prevSnapshot);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(prevSnapshot));
      const errMsg = String(json?.error || 'সার্ভারে ডকুমেন্ট বাতিল করা যায়নি।');
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    } catch {
      setAllIssuedDocuments(prevSnapshot);
      safeStorage.setItem('cdhnms_docs', JSON.stringify(prevSnapshot));
      const errMsg = 'নেটওয়ার্ক ত্রুটির কারণে সার্ভারে ডকুমেন্ট বাতিল করা যায়নি।';
      showToast(errMsg, 'error');
      return { success: false, error: errMsg };
    }
  };

  const myCurrentInstId = activeInstitutionId || institution.id || 'inst-001';

  const accessibleAuditLogs = useMemo(() => {
    return auditLogs.filter(
      (log: any) =>
        (!log.institution_id && myCurrentInstId === 'inst-001') ||
        log.institution_id === myCurrentInstId
    );
  }, [auditLogs, myCurrentInstId]);

  const accessibleRecycleBin = useMemo(() => {
    return recycleBin.filter(
      (item: any) =>
        (!item.institution_id && myCurrentInstId === 'inst-001') ||
        item.institution_id === myCurrentInstId
    );
  }, [recycleBin, myCurrentInstId]);

  return {
    auditLogs: accessibleAuditLogs,
    rawAuditLogs: auditLogs,
    setAuditLogs,
    addAuditLog,
    clearAuditLogs,
    verifyAuditIntegrity,
    recycleBin: accessibleRecycleBin,
    moveToRecycleBin,
    restoreFromRecycleBin,
    permanentDeleteFromRecycleBin,
    emptyRecycleBin,
    databaseSnapshots,
    createDatabaseSnapshot,
    downloadEncryptedBackup,
    restoreFromSnapshotPackage,
    allIssuedDocuments,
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
  };
};
