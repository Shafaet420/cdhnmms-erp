import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  safeStorage,
  getApiHeaders,
  fetchSettingsBundle,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../utils/safeStorage';
import {
  Institution,
  SMSQueueItem,
  PortalNotification,
  PaymentGatewayConfig,
  SMSGatewayConfig,
  InstitutionMessagingQuota,
  TenantMessagingSummary,
} from '../../types';
import {
  initialSMSQueue,
  initialPaymentGateways,
  initialSMSGateways,
  generateDefaultGatewaysForInstitution,
} from '../../mock/initialData';
import { AddAuditLogFn } from './types';
import { formatDynamicInstitutionCode3, normalizeStudentIdYear } from '../../utils/studentIdGenerator';
import {
  hasActiveServerWebPush,
  triggerForegroundDeviceNotification,
} from '../../hooks/useWebPushNotifications';
import { getDefaultSeedList } from '../../utils/seedPolicy';

interface CommunicationGatewayDeps {
  activeInstitutionId: string;
  institution: Institution;
  institutions: Institution[];
  isSuperAdminUser: boolean;
  currentUserRole?: string;
  currentUserId?: string;
  addAuditLog: AddAuditLogFn;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useCommunicationGatewayModule({
  activeInstitutionId,
  institution,
  institutions,
  isSuperAdminUser,
  currentUserRole,
  currentUserId,
  addAuditLog,
  showToast,
}: CommunicationGatewayDeps) {
  const [smsQueue, setSmsQueue] = useState<SMSQueueItem[]>(() => {
    const cached = safeStorage.getJSON<SMSQueueItem[]>('cdhnms_sms', getDefaultSeedList(initialSMSQueue));
    if (!Array.isArray(cached)) return [];
    return cached.filter((item) => item?.id !== 'sms-001' && item?.id !== 'sms-002');
  });

  useEffect(() => {
    // Keep up to 200 recent SMS logs per tenant (max 400 total) so one tenant never evicts another
    const countsByTenant: Record<string, number> = {};
    const smsToPersist: SMSQueueItem[] = [];
    for (const item of smsQueue) {
      const tid = item?.institution_id || 'inst-001';
      const c = countsByTenant[tid] || 0;
      if (c < 200) {
        countsByTenant[tid] = c + 1;
        smsToPersist.push(item);
        if (smsToPersist.length >= 400) break;
      }
    }
    safeStorage.setItem('cdhnms_sms', JSON.stringify(smsToPersist));
  }, [smsQueue]);

  const sanitizePaymentListForLocalCache = useCallback((list: PaymentGatewayConfig[]): PaymentGatewayConfig[] => {
    return (list || []).map((g) => {
      const isBanglaQR = String(g.provider || '').toLowerCase() === 'banglaqr';
      const rawKey = typeof g.app_key === 'string' ? g.app_key.trim() : '';
      const rawSecret = typeof g.app_secret === 'string' ? g.app_secret.trim() : '';
      const hasKey = Boolean(g.has_app_key || rawKey.length > 0);
      const hasSecret = Boolean(g.has_app_secret || rawSecret.length > 0);
      const keyMasked = isBanglaQR
        ? rawKey
        : g.app_key_masked || (rawKey.length > 4 ? `••••${rawKey.slice(-4)}` : rawKey.length > 0 ? '••••' : '');
      const secretMasked =
        g.app_secret_masked ||
        (rawSecret.length > 4 ? `••••${rawSecret.slice(-4)}` : rawSecret.length > 0 ? '••••' : '');
      const copy: PaymentGatewayConfig = { ...g };
      delete copy.clear_app_key;
      delete copy.clear_app_secret;
      return {
        ...copy,
        app_key: isBanglaQR ? rawKey : '',
        has_app_key: hasKey,
        app_key_masked: keyMasked,
        app_secret: '',
        has_app_secret: hasSecret,
        app_secret_masked: secretMasked,
      };
    });
  }, []);

  const [allPaymentGateways, setAllPaymentGateways] = useState<PaymentGatewayConfig[]>(() => {
    const stripSecrets = (items: PaymentGatewayConfig[]) =>
      (items || []).map((g) => {
        const isBanglaQR = String(g.provider || '').toLowerCase() === 'banglaqr';
        const rawKey = typeof g.app_key === 'string' ? g.app_key.trim() : '';
        const rawSecret = typeof g.app_secret === 'string' ? g.app_secret.trim() : '';
        return {
          ...g,
          app_key: isBanglaQR ? rawKey : '',
          has_app_key: Boolean(g.has_app_key || rawKey.length > 0),
          app_key_masked: isBanglaQR
            ? rawKey
            : g.app_key_masked || (rawKey.length > 4 ? `••••${rawKey.slice(-4)}` : rawKey.length > 0 ? '••••' : ''),
          app_secret: '',
          has_app_secret: Boolean(g.has_app_secret || rawSecret.length > 0),
          app_secret_masked:
            g.app_secret_masked ||
            (rawSecret.length > 4 ? `••••${rawSecret.slice(-4)}` : rawSecret.length > 0 ? '••••' : ''),
        };
      });
    const saved = safeStorage.getItem('cdhnms_payment_gateways');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasMultiInst = parsed.some((g: any) => g.institution_id && g.institution_id !== 'inst-001');
          if (hasMultiInst) return stripSecrets(parsed);
          const inst001Items = parsed.map((g: any) => ({ ...g, institution_id: g.institution_id || 'inst-001' }));
          const others = initialPaymentGateways.filter((g) => g.institution_id !== 'inst-001');
          return stripSecrets([...inst001Items, ...others]);
        }
      } catch {}
    }
    return stripSecrets(initialPaymentGateways);
  });

  const sanitizeSmsListForLocalCache = useCallback((list: SMSGatewayConfig[]): SMSGatewayConfig[] => {
    return (list || []).map((g) => {
      const rawKey = typeof g.api_key === 'string' ? g.api_key.trim() : '';
      const hasKey = Boolean(g.has_api_key || rawKey.length > 0);
      const masked =
        g.api_key_masked ||
        (rawKey.length > 4 ? `••••${rawKey.slice(-4)}` : rawKey.length > 0 ? '••••' : '');
      const copy = { ...g };
      delete copy.clear_api_key;
      return {
        ...copy,
        api_key: '',
        has_api_key: hasKey,
        api_key_masked: masked,
      };
    });
  }, []);

  const [smsGatewaysByInst, setSmsGatewaysByInst] = useState<Record<string, SMSGatewayConfig[]>>(() => {
    const stripRaw = (items: SMSGatewayConfig[]) =>
      (items || []).map((g) => {
        const rawKey = typeof g.api_key === 'string' ? g.api_key.trim() : '';
        return {
          ...g,
          api_key: '',
          has_api_key: Boolean(g.has_api_key || rawKey.length > 0),
          api_key_masked:
            g.api_key_masked ||
            (rawKey.length > 4 ? `••••${rawKey.slice(-4)}` : rawKey.length > 0 ? '••••' : ''),
        };
      });
    const savedByInst = safeStorage.getJSON<Record<string, SMSGatewayConfig[]>>('cdhnms_sms_gateways_by_inst', {});
    if (savedByInst && Object.keys(savedByInst).length > 0) {
      const cleaned: Record<string, SMSGatewayConfig[]> = {};
      for (const [k, v] of Object.entries(savedByInst)) {
        cleaned[k] = Array.isArray(v) ? stripRaw(v) : stripRaw(initialSMSGateways);
      }
      return cleaned;
    }
    const legacy = safeStorage.getJSON<SMSGatewayConfig[]>('cdhnms_sms_gateways', initialSMSGateways);
    return { 'inst-001': stripRaw(Array.isArray(legacy) && legacy.length > 0 ? legacy : initialSMSGateways) };
  });

  const currentSmsInstId = activeInstitutionId || institution.id || 'inst-001';
  const smsGateways = useMemo<SMSGatewayConfig[]>(() => {
    return smsGatewaysByInst[currentSmsInstId] || sanitizeSmsListForLocalCache(initialSMSGateways);
  }, [smsGatewaysByInst, currentSmsInstId, sanitizeSmsListForLocalCache]);

  const allPaymentGatewaysRef = useRef(allPaymentGateways);
  allPaymentGatewaysRef.current = allPaymentGateways;
  const smsGatewaysByInstRef = useRef(smsGatewaysByInst);
  smsGatewaysByInstRef.current = smsGatewaysByInst;

  // Centralized Super Admin SMS & WhatsApp Quota + Purchase Ledger (Read-Only for Tenants)
  const [messagingSummaryByInst, setMessagingSummaryByInst] = useState<
    Record<string, TenantMessagingSummary>
  >(() => {
    const cached = safeStorage.getJSON<Record<string, TenantMessagingSummary>>(
      'cdhnms_messaging_summary_by_inst',
      {}
    );
    if (!cached || typeof cached !== 'object') return {};
    const cleaned: Record<string, TenantMessagingSummary> = {};
    for (const [k, v] of Object.entries(cached)) {
      const ledger = Array.isArray(v?.ledger) ? v.ledger : [];
      const q = v?.quota;
      const isStaleSeedLedger =
        ledger.length > 0 && ledger.every((entry) => String(entry?.id || '').startsWith('led-seed-'));
      const isStaleNonAdminSeedQuota =
        !v?.sms_configured &&
        !v?.whatsapp_configured &&
        ((q?.sms_total_allocated === 5000 && q?.sms_used === 1420) ||
          (q?.sms_total_allocated === 2500 && q?.sms_used === 640) ||
          (q?.sms_total_allocated === 1000 && q?.sms_used === 150));
      if (!isStaleSeedLedger && !isStaleNonAdminSeedQuota) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  });
  const [isMessagingQuotaLoading, setIsMessagingQuotaLoading] = useState(false);

  const tenantMessagingSummary = useMemo<TenantMessagingSummary | null>(() => {
    return messagingSummaryByInst[currentSmsInstId] || null;
  }, [messagingSummaryByInst, currentSmsInstId]);

  const applyQuotaUpdate = useCallback(
    (quota: InstitutionMessagingQuota, targetInstId?: string) => {
      if (!quota) return;
      const instId = targetInstId || quota.institution_id || currentSmsInstId;
      setMessagingSummaryByInst((prev) => {
        const existing = prev[instId];
        const nextSummary: TenantMessagingSummary = existing
          ? { ...existing, quota }
          : {
              quota,
              ledger: [],
              global_sms_enabled: false,
              global_whatsapp_enabled: false,
              sms_configured: false,
              whatsapp_configured: false,
              sms_provider_label: 'Central Master SMS',
              whatsapp_sender_label: 'Central WhatsApp Cloud',
            };
        const updated = { ...prev, [instId]: nextSummary };
        safeStorage.setJSON('cdhnms_messaging_summary_by_inst', updated);
        return updated;
      });
    },
    [currentSmsInstId]
  );

  const refreshMessagingQuota = useCallback(
    async (targetInstId?: string): Promise<TenantMessagingSummary | null> => {
      const instId = targetInstId || activeInstitutionId || institution.id || 'inst-001';
      setIsMessagingQuotaLoading(true);
      try {
        const res = await fetchWithAuthRetry(
          '/api/messaging/quota',
          { method: 'GET', headers: getApiHeaders(instId) },
          instId
        );
        if (!res.ok) return null;
        const json = await res.json().catch(() => null);
        if (json?.success && json?.data?.quota) {
          const summary: TenantMessagingSummary = json.data;
          setMessagingSummaryByInst((prev) => {
            const updated = { ...prev, [instId]: summary };
            safeStorage.setJSON('cdhnms_messaging_summary_by_inst', updated);
            return updated;
          });
          return summary;
        }
        return null;
      } catch {
        return null;
      } finally {
        setIsMessagingQuotaLoading(false);
      }
    },
    [activeInstitutionId, institution.id]
  );

  useEffect(() => {
    const handleQuotaEvent = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      const instId = detail?.institution_id || currentSmsInstId;
      if (detail?.quota) {
        applyQuotaUpdate(detail.quota, instId);
      }
      void refreshMessagingQuota(instId);
    };
    window.addEventListener('cdhnms_messaging_quota_updated', handleQuotaEvent);
    return () => window.removeEventListener('cdhnms_messaging_quota_updated', handleQuotaEvent);
  }, [currentSmsInstId, applyQuotaUpdate, refreshMessagingQuota]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_payment_gateways', JSON.stringify(sanitizePaymentListForLocalCache(allPaymentGateways)));
  }, [allPaymentGateways, sanitizePaymentListForLocalCache]);

  useEffect(() => {
    const sanitizedMap: Record<string, SMSGatewayConfig[]> = {};
    for (const [instKey, list] of Object.entries(smsGatewaysByInst)) {
      sanitizedMap[instKey] = sanitizeSmsListForLocalCache(list);
    }
    safeStorage.setItem('cdhnms_sms_gateways_by_inst', JSON.stringify(sanitizedMap));
    safeStorage.setItem('cdhnms_sms_gateways', JSON.stringify(sanitizeSmsListForLocalCache(smsGateways)));
  }, [smsGatewaysByInst, smsGateways, sanitizeSmsListForLocalCache]);

  const syncGatewaysToServer = useCallback(
    async (
      targetInstId: string,
      payload: { paymentGateways?: PaymentGatewayConfig[]; smsGateways?: SMSGatewayConfig[] }
    ): Promise<{
      ok: boolean;
      status?: number;
      error?: string;
      paymentGateways?: PaymentGatewayConfig[];
      smsGateways?: SMSGatewayConfig[];
    }> => {
      const instId = targetInstId || activeInstitutionId || institution.id || 'inst-001';
      const bodyPayload: Record<string, any> = {};
      if (payload.paymentGateways) {
        bodyPayload.paymentGateways = payload.paymentGateways.filter(
          (g) => (g.institution_id || 'inst-001') === instId
        );
      }
      if (payload.smsGateways) {
        bodyPayload.smsGateways = payload.smsGateways;
      }
      try {
        const res = await fetchWithAuthRetry(
          '/api/settings/gateways',
          {
            method: 'PUT',
            headers: getApiHeaders(instId, { 'Content-Type': 'application/json' }),
            body: JSON.stringify(bodyPayload),
          },
          instId
        );
        if (res.ok) {
          invalidateSettingsBundleCache(instId);
          let returnedPayment: PaymentGatewayConfig[] | undefined;
          let returnedSms: SMSGatewayConfig[] | undefined;
          try {
            const json = await res.json();
            if (Array.isArray(json?.data?.paymentGateways)) {
              returnedPayment = json.data.paymentGateways;
            }
            if (Array.isArray(json?.data?.smsGateways)) {
              returnedSms = json.data.smsGateways;
            }
          } catch {
            // ignore json parse issue
          }
          return {
            ok: true,
            status: res.status,
            paymentGateways: returnedPayment,
            smsGateways: returnedSms,
          };
        }
        let serverError = 'সার্ভারে গেটওয়ে কনফিগারেশন সংরক্ষণ করা যায়নি।';
        try {
          const errJson = await res.json();
          if (errJson?.error) serverError = String(errJson.error);
        } catch {
          // keep default message
        }
        return { ok: false, status: res.status, error: serverError };
      } catch (err: any) {
        console.warn('Gateway settings server sync error:', err);
        return { ok: false, error: 'নেটওয়ার্ক ত্রুটির কারণে সার্ভারে গেটওয়ে সংরক্ষণ করা যায়নি।' };
      }
    },
    [activeInstitutionId, institution.id]
  );

  // Hydrate payment and SMS gateways from server settings bundle on mount / tenant switch / login
  useEffect(() => {
    const instId = activeInstitutionId || institution.id || 'inst-001';
    let isMounted = true;

    const isStaffRole =
      isSuperAdminUser ||
      (Boolean(currentUserRole) &&
        currentUserRole !== 'guest' &&
        currentUserRole !== 'student' &&
        currentUserRole !== 'guardian');

    fetchSettingsBundle(instId, isStaffRole)
      .then((json) => {
        if (!isMounted || !json?.success || !json?.data) return;
        const bundle = json.data;
        const isStaffBundle = json.isAuthorizedStaff === true;

        if (Array.isArray(bundle.paymentGateways) && bundle.paymentGateways.length > 0) {
          setAllPaymentGateways((prev) => {
            const others = prev.filter((g) => (g.institution_id || 'inst-001') !== instId);
            const mergedForInst = bundle.paymentGateways.map((serverGw: any) => {
              const existingLocal = prev.find(
                (p) =>
                  p.provider === serverGw.provider &&
                  (p.institution_id || 'inst-001') === instId
              );
              if (!isStaffBundle && existingLocal) {
                return {
                  ...existingLocal,
                  is_enabled: serverGw.is_enabled ?? existingLocal.is_enabled,
                  mode: serverGw.mode || existingLocal.mode,
                  merchant_id: serverGw.merchant_id !== undefined ? serverGw.merchant_id : existingLocal.merchant_id,
                  terminal_id: serverGw.terminal_id !== undefined ? serverGw.terminal_id : existingLocal.terminal_id,
                  bank_name: serverGw.bank_name !== undefined ? serverGw.bank_name : existingLocal.bank_name,
                  bank_account_no:
                    serverGw.bank_account_no !== undefined ? serverGw.bank_account_no : existingLocal.bank_account_no,
                  routing_no: serverGw.routing_no !== undefined ? serverGw.routing_no : existingLocal.routing_no,
                  merchant_name_bn:
                    serverGw.merchant_name_bn !== undefined ? serverGw.merchant_name_bn : existingLocal.merchant_name_bn,
                  merchant_name_en:
                    serverGw.merchant_name_en !== undefined ? serverGw.merchant_name_en : existingLocal.merchant_name_en,
                  institution_id: instId,
                };
              }
              return {
                ...existingLocal,
                ...serverGw,
                app_key: serverGw.app_key !== undefined ? serverGw.app_key : (existingLocal?.app_key || ''),
                app_secret: serverGw.app_secret !== undefined ? serverGw.app_secret : (existingLocal?.app_secret || ''),
                webhook_url: serverGw.webhook_url !== undefined ? serverGw.webhook_url : (existingLocal?.webhook_url || ''),
                institution_id: instId,
              };
            });
            return [...sanitizePaymentListForLocalCache(mergedForInst), ...others];
          });
        }

        if (isStaffBundle && Array.isArray(bundle.smsGateways) && bundle.smsGateways.length > 0) {
          setSmsGatewaysByInst((prev) => ({
            ...prev,
            [instId]: bundle.smsGateways,
          }));
        }

        if (isStaffBundle && bundle.messagingSummary?.quota) {
          setMessagingSummaryByInst((prev) => {
            const updated = { ...prev, [instId]: bundle.messagingSummary };
            safeStorage.setJSON('cdhnms_messaging_summary_by_inst', updated);
            return updated;
          });
        }
      })
      .catch(() => {});

    const activeRoleLower = String(currentUserRole || '').trim().toLowerCase();
    const bulkSmsLogRoles = new Set([
      'super_admin',
      'institution_admin',
      'principal',
      'vice_principal',
      'madrasa_admin',
      'nurani_admin',
      'hifz_admin',
      'school_admin',
      'cadet_admin',
      'coaching_admin',
      'branch_admin',
      'office_staff',
      'accountant',
      'admission_officer',
    ]);
    const canReadQuota = isSuperAdminUser || bulkSmsLogRoles.has(activeRoleLower) || activeRoleLower === 'teacher';
    const canReadSmsLogs = isSuperAdminUser || bulkSmsLogRoles.has(activeRoleLower);

    if (canReadQuota) {
      void refreshMessagingQuota(instId);
    }
    if (canReadSmsLogs) {
      fetchWithAuthRetry(
        '/api/messaging/sms/logs?limit=200',
        { method: 'GET', headers: getApiHeaders(instId) },
        instId
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (!isMounted || !json?.success || !Array.isArray(json.data)) return;
          const serverLogs = json.data as SMSQueueItem[];
          setSmsQueue((prev) => {
            const others = prev.filter((item) => (item.institution_id || 'inst-001') !== instId);
            return [...serverLogs, ...others];
          });
        })
        .catch(() => {});
    }

    return () => {
      isMounted = false;
    };
  }, [activeInstitutionId, institution.id, currentUserRole, isSuperAdminUser, refreshMessagingQuota]);

  useEffect(() => {
    const handleDatabaseRestored = (e: Event) => {
      const payload = (e as CustomEvent)?.detail;
      if (!payload) return;
      const targetInstId = payload?.institution?.id || activeInstitutionId || institution.id || 'inst-001';
      if (Array.isArray(payload.paymentGateways)) {
        setAllPaymentGateways((prev) => {
          const others = prev.filter(
            (gw) => (gw.institution_id || 'inst-001') !== targetInstId
          );
          return [...others, ...payload.paymentGateways];
        });
      }
      if (Array.isArray(payload.smsGateways)) {
        setSmsGatewaysByInst((prev) => ({
          ...prev,
          [targetInstId]: payload.smsGateways,
        }));
      }
    };
    window.addEventListener('cdhnms_database_restored', handleDatabaseRestored);
    return () => window.removeEventListener('cdhnms_database_restored', handleDatabaseRestored);
  }, [activeInstitutionId, institution.id]);

  const getInstitutionPaymentGateways = useCallback(
    (targetInstId?: string): PaymentGatewayConfig[] => {
      const instId = targetInstId || activeInstitutionId || institution.id || 'inst-001';
      const filtered = allPaymentGateways.filter((g) => g.institution_id === instId);
      if (filtered.length > 0) return filtered;
      const instObj = institutions.find((i) => i.id === instId) || institution;
      return sanitizePaymentListForLocalCache(
        generateDefaultGatewaysForInstitution(instId, instObj.name_bn, instObj.name_en, instObj.code)
      );
    },
    [activeInstitutionId, institution, institutions, allPaymentGateways, sanitizePaymentListForLocalCache]
  );

  const paymentGateways = useMemo(
    () => getInstitutionPaymentGateways(activeInstitutionId),
    [getInstitutionPaymentGateways, activeInstitutionId]
  );

  const updatePaymentGateway = useCallback(
    async (
      provider: string,
      updated: Partial<PaymentGatewayConfig>,
      targetInstitutionId?: string
    ): Promise<boolean> => {
      const instId = isSuperAdminUser
        ? targetInstitutionId || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || activeInstitutionId || 'inst-001';
      const prev = allPaymentGatewaysRef.current;
      const exists = prev.some(
        (g) =>
          g.provider === provider &&
          (g.institution_id === instId || (!g.institution_id && instId === 'inst-001'))
      );
      let nextList: PaymentGatewayConfig[];
      if (exists) {
        nextList = prev.map((g) => {
          if (
            g.provider === provider &&
            (g.institution_id === instId || (!g.institution_id && instId === 'inst-001'))
          ) {
            return { ...g, ...updated, institution_id: instId };
          }
          return g;
        });
      } else {
        const newGw: PaymentGatewayConfig = {
          institution_id: instId,
          provider: provider as any,
          title_bn: updated.title_bn || `${provider} গেটওয়ে`,
          is_enabled: updated.is_enabled ?? true,
          mode: updated.mode || 'sandbox',
          merchant_id: updated.merchant_id || '',
          app_key: updated.app_key || '',
          app_secret: updated.app_secret || '',
          webhook_url: updated.webhook_url || '',
          ...updated,
        };
        nextList = [...prev, newGw];
      }
      const optimisticSanitized = sanitizePaymentListForLocalCache(nextList);
      allPaymentGatewaysRef.current = optimisticSanitized;
      setAllPaymentGateways(optimisticSanitized);

      const syncRes = await syncGatewaysToServer(instId, { paymentGateways: nextList });
      if (!syncRes.ok) {
        allPaymentGatewaysRef.current = prev;
        setAllPaymentGateways(prev);
        showToast(syncRes.error || `${provider} পেমেন্ট গেটওয়ে সার্ভারে সংরক্ষণ করা যায়নি।`, 'error');
        return false;
      }

      if (Array.isArray(syncRes.paymentGateways) && syncRes.paymentGateways.length > 0) {
        const others = allPaymentGatewaysRef.current.filter((g) => (g.institution_id || 'inst-001') !== instId);
        const syncedList = [...sanitizePaymentListForLocalCache(syncRes.paymentGateways), ...others];
        allPaymentGatewaysRef.current = syncedList;
        setAllPaymentGateways(syncedList);
      }

      const targetInst = institutions.find((i) => i.id === instId);
      const instName = targetInst?.name_bn || 'প্রতিষ্ঠান';
      addAuditLog(
        'UPDATE',
        'GATEWAY_SETTINGS',
        provider,
        `[${instName}] ${provider} পেমেন্ট গেটওয়ে সেটিংস পরিবর্তন করা হয়েছে (আইসোলেটেড একাউন্ট)।`
      );
      showToast(`[${instName}] ${provider} পেমেন্ট গেটওয়ে কনফিগারেশন সার্ভারে সংরক্ষণ করা হয়েছে।`, 'success');
      return true;
    },
    [
      isSuperAdminUser,
      activeInstitutionId,
      institution.id,
      institutions,
      addAuditLog,
      showToast,
      syncGatewaysToServer,
      sanitizePaymentListForLocalCache,
    ]
  );

  const getInstitutionSmsGateways = useCallback(
    (targetInstId?: string): SMSGatewayConfig[] => {
      const instId = targetInstId || activeInstitutionId || institution.id || 'inst-001';
      return smsGatewaysByInst[instId] || sanitizeSmsListForLocalCache(initialSMSGateways);
    },
    [activeInstitutionId, institution.id, smsGatewaysByInst, sanitizeSmsListForLocalCache]
  );

  const updateSMSGateway = useCallback(
    async (
      provider: string,
      updated: Partial<SMSGatewayConfig>,
      targetInstitutionId?: string
    ): Promise<boolean> => {
      const instId = isSuperAdminUser
        ? targetInstitutionId || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || activeInstitutionId || 'inst-001';
      const prev = smsGatewaysByInstRef.current;
      const currentList = prev[instId] || sanitizeSmsListForLocalCache(initialSMSGateways);
      const payloadList = currentList.map((g) => (g.provider === provider ? { ...g, ...updated } : g));
      const optimisticSanitized = sanitizeSmsListForLocalCache(payloadList);
      const optimisticMap = { ...prev, [instId]: optimisticSanitized };
      smsGatewaysByInstRef.current = optimisticMap;
      setSmsGatewaysByInst(optimisticMap);

      const syncRes = await syncGatewaysToServer(instId, { smsGateways: payloadList });
      if (!syncRes.ok) {
        smsGatewaysByInstRef.current = prev;
        setSmsGatewaysByInst(prev);
        showToast(syncRes.error || `${provider} এসএমএস গেটওয়ে সার্ভারে সংরক্ষণ করা যায়নি।`, 'error');
        return false;
      }

      if (Array.isArray(syncRes.smsGateways) && syncRes.smsGateways.length > 0) {
        const syncedMap = { ...smsGatewaysByInstRef.current, [instId]: sanitizeSmsListForLocalCache(syncRes.smsGateways) };
        smsGatewaysByInstRef.current = syncedMap;
        setSmsGatewaysByInst(syncedMap);
      }

      addAuditLog('UPDATE', 'GATEWAY_SETTINGS', provider, `${provider} এসএমএস গেটওয়ে সেটিংস পরিবর্তন করা হয়েছে।`);
      showToast(`${provider} এসএমএস গেটওয়ে কনফিগারেশন সার্ভারে সংরক্ষণ করা হয়েছে।`, 'success');
      return true;
    },
    [isSuperAdminUser, activeInstitutionId, institution.id, addAuditLog, showToast, syncGatewaysToServer, sanitizeSmsListForLocalCache]
  );

  const setActiveSMSGateway = useCallback(
    async (provider: string, targetInstitutionId?: string): Promise<boolean> => {
      const instId = isSuperAdminUser
        ? targetInstitutionId || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || activeInstitutionId || 'inst-001';
      const prev = smsGatewaysByInstRef.current;
      const currentList = prev[instId] || sanitizeSmsListForLocalCache(initialSMSGateways);
      const next = currentList.map((g) => ({
        ...g,
        is_active_default: g.provider === provider,
        is_enabled: g.provider === provider ? true : g.is_enabled,
      }));
      const nextMap = { ...prev, [instId]: sanitizeSmsListForLocalCache(next) };
      smsGatewaysByInstRef.current = nextMap;
      setSmsGatewaysByInst(nextMap);

      const syncRes = await syncGatewaysToServer(instId, { smsGateways: next });
      if (!syncRes.ok) {
        smsGatewaysByInstRef.current = prev;
        setSmsGatewaysByInst(prev);
        showToast(syncRes.error || `${provider}-কে সক্রিয় গেটওয়ে হিসেবে সংরক্ষণ করা যায়নি।`, 'error');
        return false;
      }

      if (Array.isArray(syncRes.smsGateways) && syncRes.smsGateways.length > 0) {
        const syncedMap = { ...smsGatewaysByInstRef.current, [instId]: sanitizeSmsListForLocalCache(syncRes.smsGateways) };
        smsGatewaysByInstRef.current = syncedMap;
        setSmsGatewaysByInst(syncedMap);
      }

      addAuditLog(
        'UPDATE',
        'GATEWAY_SETTINGS',
        provider,
        `${provider}-কে মূল সক্রিয় এসএমএস গেটওয়ে হিসেবে নির্ধারণ করা হয়েছে।`
      );
      showToast(`${provider}-কে সক্রিয় এসএমএস গেটওয়ে হিসেবে সেট করা হয়েছে।`, 'success');
      return true;
    },
    [isSuperAdminUser, activeInstitutionId, institution.id, addAuditLog, showToast, syncGatewaysToServer, sanitizeSmsListForLocalCache]
  );

  const testSMSGatewayConnection = useCallback(
    async (provider: string, targetInstitutionId?: string): Promise<{ success: boolean; message: string; balance: number }> => {
      const instId = isSuperAdminUser
        ? targetInstitutionId || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || activeInstitutionId || 'inst-001';
      const instList = smsGatewaysByInstRef.current[instId] || smsGateways;
      const target = instList.find((g) => g.provider === provider);
      if (!target) return { success: false, message: 'গেটওয়ে খুঁজে পাওয়া যায়নি', balance: 0 };

      try {
        const res = await fetchWithAuthRetry(
          '/api/settings/sms/test',
          {
            method: 'POST',
            headers: getApiHeaders(instId, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ provider }),
          },
          instId
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json?.success) {
          const errMsg = String(json?.error || 'গেটওয়ে যাচাই ব্যর্থ হয়েছে। আগে সঠিক API Key সংরক্ষণ করুন।');
          showToast(errMsg, 'warning');
          return {
            success: false,
            message: errMsg,
            balance: Number(json?.balance ?? target.balance ?? 0),
          };
        }

        if (Array.isArray(json.smsGateways)) {
          const syncedMap = {
            ...smsGatewaysByInstRef.current,
            [instId]: sanitizeSmsListForLocalCache(json.smsGateways),
          };
          smsGatewaysByInstRef.current = syncedMap;
          setSmsGatewaysByInst(syncedMap);
          invalidateSettingsBundleCache(instId);
        }

        const existingBalance = Number(json.balance ?? target.balance ?? 0);
        addAuditLog(
          'SETTINGS_CHANGE',
          'GATEWAY_TEST',
          provider,
          `${provider} এসএমএস গেটওয়ে সার্ভার-সাইড যাচাই সম্পন্ন। ব্যালেন্স: ৳${existingBalance}`
        );
        showToast(
          `${provider} সার্ভার-সাইড কনফিগারেশন যাচাই সফল! ব্যালেন্স: ৳${existingBalance}`,
          'success'
        );
        return { success: true, message: String(json.message || 'যাচাই সফল!'), balance: existingBalance };
      } catch {
        showToast('নেটওয়ার্ক ত্রুটির কারণে SMS গেটওয়ে যাচাই করা যায়নি।', 'error');
        return { success: false, message: 'নেটওয়ার্ক ত্রুটি', balance: Number(target.balance ?? 0) };
      }
    },
    [isSuperAdminUser, activeInstitutionId, institution.id, smsGateways, addAuditLog, showToast, sanitizeSmsListForLocalCache]
  );

  const [portalNotifications, setPortalNotifications] = useState<PortalNotification[]>(() => {
    const saved = safeStorage.getItem('cdhnms_portal_notifications');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    const today = new Date().toISOString().split('T')[0];
    const seedInstId = activeInstitutionId || institution.id || 'inst-001';
    const instCode3 = formatDynamicInstitutionCode3(seedInstId);
    const seedYear = normalizeStudentIdYear(institution.current_session);
    return [
      {
        id: 'notif-seed-01',
        institution_id: seedInstId,
        target_portal: 'student_guardian',
        recipient_id: `STD-${instCode3}-${seedYear}-001`,
        recipient_name: 'শিক্ষার্থী (রোল: ০১)',
        recipient_mobile: institution.phone || '',
        title: 'হাজিরা নিশ্চিতকরণ (ডিভাইস পাঞ্চ)',
        message:
          `আপনার সন্তান (রোল: ০১) আজ সকাল ০৮:১০ এ ${institution.name_bn || 'ক্যাম্পাসে'} প্রবেশ করেছে এবং কার্ড পাঞ্চ সফল হয়েছে।`,
        type: 'attendance_punch',
        timestamp: '০৮:১০ AM',
        created_at: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
        is_read: false,
        meta: {
          person_type: 'student',
          status: 'present',
          method: 'Card Punch',
          in_time: '08:10 AM',
          date: today,
          deviceName: 'Main Gate ZKTeco',
          roll_no: '০১',
        },
      },
      {
        id: 'notif-seed-02',
        institution_id: seedInstId,
        target_portal: 'teacher',
        recipient_id: `TCH-${instCode3}-${seedYear}-001`,
        recipient_name: institution.principal_name || 'সিনিয়র শিক্ষক',
        recipient_mobile: institution.phone || '',
        title: 'শিক্ষক উপস্থিতি নিশ্চিতকরণ (বায়োমেট্রিক ফিঙ্গারপ্রিন্ট)',
        message:
          `শ্রদ্ধেয় ${institution.principal_name || 'শিক্ষক'}, আপনার প্রাতঃকালীন ডিজিটাল হাজিরা গৃহীত হয়েছে। সময়: ০৭:৫৫ AM।`,
        type: 'attendance_punch',
        timestamp: '০৭:৫৫ AM',
        created_at: new Date(Date.now() - 1000 * 60 * 60).toISOString(),
        is_read: false,
        meta: {
          person_type: 'teacher',
          status: 'present',
          method: 'Fingerprint',
          in_time: '07:55 AM',
          date: today,
          deviceName: 'Faculty Gate ZKTeco',
        },
      },
      {
        id: 'notif-seed-03',
        institution_id: seedInstId,
        target_portal: 'admin',
        title: 'ডিজিটাল হাজিরা ও ভর্তি সিঙ্ক সম্পন্ন',
        message: 'আজকের ক্লাসের শিক্ষার্থীদের প্রবেশ ও নোটিশ বোর্ড সফলভাবে হালনাগাদ করা হয়েছে।',
        type: 'system',
        timestamp: '০৮:১৫ AM',
        created_at: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
        is_read: false,
      },
    ];
  });

  const playBiometricBeep = useCallback((type: 'success' | 'alert' = 'success') => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      if (type === 'success') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.12);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
        osc.start();
        osc.stop(ctx.currentTime + 0.2);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320, ctx.currentTime);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      }
    } catch {}
  }, []);

  const myCurrentInstId = activeInstitutionId || institution.id || 'inst-001';
  const isAuthenticatedUser = Boolean(currentUserRole && currentUserRole !== 'guest');
  const canPersistNotificationsToServer =
    isSuperAdminUser ||
    (isAuthenticatedUser && currentUserRole !== 'student' && currentUserRole !== 'guardian');

  // Hydrate & periodically sync cross-device portal notifications from server
  useEffect(() => {
    if (!isAuthenticatedUser) return;
    let isMounted = true;
    const instId = myCurrentInstId;

    let hasHydratedOnce = false;
    const seenServerNotifIds = new Set<string>();

    const syncNotifications = async () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      try {
        const res = await fetchWithAuthRetry(
          '/api/notifications?limit=100',
          { method: 'GET', headers: getApiHeaders(instId) },
          instId
        );
        if (!res.ok || !isMounted) return;
        const json = await res.json().catch(() => null);
        if (!isMounted || !json?.success || !Array.isArray(json.data)) return;
        const serverItems = json.data as PortalNotification[];

        if (hasHydratedOnce && !hasActiveServerWebPush()) {
          const freshUnread = serverItems
            .filter((n) => n?.id && !n.is_read && !seenServerNotifIds.has(n.id))
            .slice(0, 3);
          freshUnread.forEach((n) => {
            triggerForegroundDeviceNotification({
              id: n.id,
              title: n.title,
              message: n.message,
              actionView:
                typeof (n.meta as any)?.action_view === 'string'
                  ? String((n.meta as any).action_view)
                  : undefined,
            });
          });
        }
        serverItems.forEach((n) => {
          if (n?.id) seenServerNotifIds.add(n.id);
        });
        hasHydratedOnce = true;

        setPortalNotifications((prev) => {
          const others = prev.filter((n) => (n.institution_id || 'inst-001') !== instId);
          const merged = [...serverItems, ...others];
          safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(merged.slice(0, 200)));
          return merged;
        });
      } catch {
        // Keep local cache on offline/network error
      }
    };

    void syncNotifications();
    const interval = window.setInterval(() => {
      void syncNotifications();
    }, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncNotifications();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      isMounted = false;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [myCurrentInstId, currentUserRole, currentUserId, isAuthenticatedUser]);

  const addPortalNotification = useCallback(
    (notif: Omit<PortalNotification, 'id' | 'timestamp' | 'is_read'>): PortalNotification => {
      const now = new Date();
      const targetInstId = (notif as any).institution_id || myCurrentInstId;
      const tempId = `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const newNotif: PortalNotification = {
        ...notif,
        institution_id: targetInstId,
        id: tempId,
        timestamp: now.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
        created_at: now.toISOString(),
        is_read: false,
      };
      setPortalNotifications((prev) => {
        const updated = [newNotif, ...prev.slice(0, 149)];
        safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(updated));
        return updated;
      });

      if (canPersistNotificationsToServer) {
        void fetchWithAuthRetry(
          '/api/notifications',
          {
            method: 'POST',
            headers: getApiHeaders(targetInstId, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              target_portal: notif.target_portal,
              target_roles: notif.target_roles,
              recipient_id: notif.recipient_id,
              recipient_name: notif.recipient_name,
              recipient_mobile: notif.recipient_mobile,
              title: notif.title,
              message: notif.message,
              category: notif.category,
              type: notif.type || 'system',
              meta: notif.meta,
            }),
          },
          targetInstId
        )
          .then((res) => (res.ok ? res.json() : null))
          .then((json) => {
            if (json?.success && json?.data?.id) {
              const serverNotif = json.data as PortalNotification;
              setPortalNotifications((prev) => {
                const updated = prev.map((n) => (n.id === tempId ? { ...serverNotif, is_read: n.is_read } : n));
                safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(updated));
                return updated;
              });
            }
          })
          .catch(() => {});
      }

      return newNotif;
    },
    [myCurrentInstId, canPersistNotificationsToServer]
  );

  const markPortalNotificationAsRead = useCallback(
    (id: string) => {
      setPortalNotifications((prev) => {
        const updated = prev.map((n) => (n.id === id ? { ...n, is_read: true } : n));
        safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(updated));
        return updated;
      });
      if (isAuthenticatedUser && id && !id.startsWith('sys-')) {
        void fetchWithAuthRetry(
          '/api/notifications/read',
          {
            method: 'POST',
            headers: getApiHeaders(myCurrentInstId, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ id }),
          },
          myCurrentInstId
        ).catch(() => {});
      }
    },
    [isAuthenticatedUser, myCurrentInstId]
  );

  const markAllPortalNotificationsAsRead = useCallback(() => {
    setPortalNotifications((prev) => {
      const updated = prev.map((n) =>
        (n.institution_id || 'inst-001') === myCurrentInstId ? { ...n, is_read: true } : n
      );
      safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(updated));
      return updated;
    });
    if (isAuthenticatedUser) {
      void fetchWithAuthRetry(
        '/api/notifications/read',
        {
          method: 'POST',
          headers: getApiHeaders(myCurrentInstId, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({}),
        },
        myCurrentInstId
      ).catch(() => {});
    }
  }, [myCurrentInstId, isAuthenticatedUser]);

  const clearPortalNotifications = useCallback(() => {
    setPortalNotifications((prev) => {
      const remaining = prev.filter((n) => (n.institution_id || 'inst-001') !== myCurrentInstId);
      safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(remaining));
      return remaining;
    });
    if (isAuthenticatedUser) {
      void fetchWithAuthRetry(
        '/api/notifications',
        {
          method: 'DELETE',
          headers: getApiHeaders(myCurrentInstId),
        },
        myCurrentInstId
      ).catch(() => {});
    }
  }, [myCurrentInstId, isAuthenticatedUser]);

  const dispatchServerSMS = useCallback(
    async (params: {
      to: string;
      recipient_name?: string;
      template_type?: SMSQueueItem['template_type'];
      message: string;
      silent?: boolean;
      institution_id?: string;
    }): Promise<{
      success: boolean;
      error?: string;
      code?: string;
      units_used?: number;
      mode?: 'live_master_api' | 'central_sandbox';
      quota?: InstitutionMessagingQuota;
    }> => {
      const targetInstId = params.institution_id || myCurrentInstId;
      const now = new Date();
      const formatted = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const smsId = `sms-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const templateType = params.template_type || 'General';
      const recipientName = params.recipient_name || 'ব্যবহারকারী';

      try {
        const res = await fetchWithAuthRetry(
          '/api/messaging/sms/dispatch',
          {
            method: 'POST',
            headers: getApiHeaders(targetInstId, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              to: params.to,
              recipient_name: recipientName,
              template_type: templateType,
              message: params.message,
            }),
          },
          targetInstId
        );
        const json = await res.json().catch(() => ({}));
        if (json?.quota) {
          applyQuotaUpdate(json.quota, targetInstId);
        }

        if (!res.ok || !json?.success) {
          const errMsg = String(json?.error || 'SMS পাঠানো যায়নি। কোটা বা সার্ভিস স্ট্যাটাস যাচাই করুন।');
          const failedSms: SMSQueueItem = json?.log || {
            id: smsId,
            institution_id: targetInstId,
            recipient_mobile: params.to,
            recipient_name: recipientName,
            template_type: templateType,
            message: params.message,
            sent_at: formatted,
            status: 'Failed',
            delivery_status: json?.code === 'INSUFFICIENT_QUOTA' ? 'ব্যালেন্স শূন্য' : 'বন্ধ / ব্যর্থ',
            units_used: 0,
          };
          setSmsQueue((prev) => [failedSms, ...prev]);
          if (!params.silent) {
            showToast(errMsg, 'warning');
          }
          return {
            success: false,
            error: errMsg,
            code: json?.code,
            quota: json?.quota,
          };
        }

        const sentSms: SMSQueueItem = json?.log || {
          id: smsId,
          institution_id: targetInstId,
          recipient_mobile: params.to,
          recipient_name: recipientName,
          template_type: templateType,
          message: params.message,
          sent_at: formatted,
          status: 'Sent',
          delivery_status: json?.delivery_status || 'Delivered',
          mode: json?.mode,
          units_used: Number(json?.units_used ?? 0),
        };
        setSmsQueue((prev) => [sentSms, ...prev]);
        addAuditLog(
          'CREATE',
          'SMS_GATEWAY',
          sentSms.id,
          `এসএমএস পাঠানো হয়েছে -> ${params.to} (${templateType}, ${Number(json?.units_used ?? 0)} ক্রেডিট)`
        );
        return {
          success: true,
          units_used: Number(json?.units_used ?? 0),
          mode: json?.mode,
          quota: json?.quota,
        };
      } catch {
        const errMsg = 'নেটওয়ার্ক ত্রুটির কারণে কেন্দ্রীয় SMS সার্ভারে সংযোগ করা যায়নি।';
        if (!params.silent) {
          showToast(errMsg, 'error');
        }
        return { success: false, error: errMsg };
      }
    },
    [myCurrentInstId, applyQuotaUpdate, addAuditLog, showToast]
  );

  const dispatchServerSMSBatch = useCallback(
    async (params: {
      items: Array<{
        to: string;
        recipient_name?: string;
        template_type?: SMSQueueItem['template_type'];
        message: string;
      }>;
      silent?: boolean;
      institution_id?: string;
    }): Promise<{
      success: boolean;
      sent_count: number;
      failed_count: number;
      units_used: number;
      mode?: 'live_master_api' | 'central_sandbox';
      error?: string;
      code?: string;
      quota?: InstitutionMessagingQuota;
    }> => {
      const targetInstId = params.institution_id || myCurrentInstId;
      const validItems = (params.items || []).filter(
        (it) => String(it?.to || '').trim().length >= 8 && String(it?.message || '').trim().length > 0
      );
      if (validItems.length === 0) {
        const errMsg = 'বৈধ মোবাইল নম্বরসহ কোনো প্রাপক পাওয়া যায়নি।';
        if (!params.silent) showToast(errMsg, 'warning');
        return { success: false, sent_count: 0, failed_count: 0, units_used: 0, error: errMsg };
      }

      const CHUNK_SIZE = 50;
      let totalSent = 0;
      let totalFailed = 0;
      let totalUnits = 0;
      let lastMode: 'live_master_api' | 'central_sandbox' | undefined;
      let lastQuota: InstitutionMessagingQuota | undefined;
      let lastError: string | undefined;
      let lastCode: string | undefined;
      const collectedLogs: SMSQueueItem[] = [];

      try {
        for (let i = 0; i < validItems.length; i += CHUNK_SIZE) {
          const chunk = validItems.slice(i, i + CHUNK_SIZE);
          let res!: Response;
          let json: any = {};
          const MAX_429_RETRIES = 2;

          for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt++) {
            res = await fetchWithAuthRetry(
              '/api/messaging/sms/dispatch-batch',
              {
                method: 'POST',
                headers: getApiHeaders(targetInstId, { 'Content-Type': 'application/json' }),
                body: JSON.stringify({ items: chunk }),
              },
              targetInstId
            );
            json = await res.json().catch(() => ({}));
            if (res.status === 429 && attempt < MAX_429_RETRIES) {
              const retryAfterSec = Number(res.headers.get('Retry-After'));
              const delayMs =
                Number.isFinite(retryAfterSec) && retryAfterSec > 0
                  ? Math.min(15000, Math.round(retryAfterSec * 1000))
                  : 2500 * (attempt + 1);
              await new Promise((resolve) => window.setTimeout(resolve, delayMs));
              continue;
            }
            break;
          }

          if (json?.quota) {
            lastQuota = json.quota;
            applyQuotaUpdate(json.quota, targetInstId);
          }
          if (Array.isArray(json?.logs) && json.logs.length > 0) {
            collectedLogs.push(...json.logs);
          }
          if (!res.ok || !json?.success) {
            lastError =
              res.status === 429
                ? 'সার্ভারের মিনিট-প্রতি রেট-লিমিট পূর্ণ হওয়ায় অবশিষ্ট প্রাপক স্থগিত করা হয়েছে। ১ মিনিট পর বাকিগুলো পাঠান।'
                : String(json?.error || 'বাল্ক SMS পাঠানো যায়নি। কোটা বা সার্ভিস স্ট্যাটাস যাচাই করুন।');
            lastCode = res.status === 429 ? 'RATE_LIMITED' : json?.code;
            const remainingCount = validItems.length - i;
            const shouldStopLoop =
              res.status === 429 ||
              res.status === 401 ||
              res.status === 403 ||
              json?.code === 'INSUFFICIENT_QUOTA' ||
              json?.code === 'GLOBAL_DISABLED' ||
              json?.code === 'MASTER_DISABLED' ||
              json?.code === 'TENANT_DISABLED' ||
              json?.code === 'TEACHER_SMS_SCOPE_RESTRICTED';
            totalFailed += shouldStopLoop ? remainingCount : Number(json?.failed_count ?? chunk.length);
            if (shouldStopLoop) {
              break;
            }
          } else {
            totalSent += Number(json?.sent_count ?? 0);
            totalFailed += Number(json?.failed_count ?? 0);
            totalUnits += Number(json?.units_used ?? 0);
            if (json?.mode) lastMode = json.mode;
          }
        }

        if (collectedLogs.length > 0) {
          setSmsQueue((prev) => {
            const newIds = new Set(collectedLogs.map((l) => l.id));
            return [...collectedLogs, ...prev.filter((p) => !newIds.has(p.id))];
          });
        }

        if (totalSent > 0) {
          addAuditLog(
            'CREATE',
            'SMS_GATEWAY',
            `batch-${Date.now()}`,
            `বাল্ক এসএমএস প্রেরণ: সফল ${totalSent} জন, ব্যর্থ ${totalFailed} জন (${totalUnits} ক্রেডিট)`
          );
          return {
            success: true,
            sent_count: totalSent,
            failed_count: totalFailed,
            units_used: totalUnits,
            mode: lastMode,
            quota: lastQuota,
            ...(lastError ? { error: lastError, code: lastCode } : {}),
          };
        }

        const errMsg = lastError || 'কোনো SMS পাঠানো যায়নি।';
        if (!params.silent) showToast(errMsg, 'warning');
        return {
          success: false,
          sent_count: 0,
          failed_count: totalFailed || validItems.length,
          units_used: totalUnits,
          mode: lastMode,
          error: errMsg,
          code: lastCode,
          quota: lastQuota,
        };
      } catch {
        const errMsg = 'নেটওয়ার্ক ত্রুটির কারণে বাল্ক SMS সার্ভারে সংযোগ করা যায়নি।';
        if (!params.silent) showToast(errMsg, 'error');
        return {
          success: false,
          sent_count: totalSent,
          failed_count: validItems.length - totalSent,
          units_used: totalUnits,
          error: errMsg,
        };
      }
    },
    [myCurrentInstId, applyQuotaUpdate, addAuditLog, showToast]
  );

  const sendSMSNotification = useCallback(
    (
      recipientMobile: string,
      nameOrMessage: string,
      templateOrMessage?: any,
      maybeMessage?: string,
      options?: { institution_id?: string; silent?: boolean }
    ) => {
      let finalName = nameOrMessage;
      let finalTemplate: SMSQueueItem['template_type'] = (templateOrMessage as any) || 'General';
      let finalMessage = maybeMessage || '';

      if (!maybeMessage) {
        finalName = 'ব্যবহারকারী';
        finalMessage = nameOrMessage;
        finalTemplate = (templateOrMessage as any) || 'General';
      }

      return dispatchServerSMS({
        to: recipientMobile,
        recipient_name: finalName,
        template_type: finalTemplate,
        message: finalMessage,
        institution_id: options?.institution_id,
        silent: options?.silent,
      });
    },
    [dispatchServerSMS]
  );

  const accessibleSmsQueue = useMemo(() => {
    return smsQueue.filter(
      (item: any) => (!item.institution_id && myCurrentInstId === 'inst-001') || item.institution_id === myCurrentInstId
    );
  }, [smsQueue, myCurrentInstId]);

  const accessiblePortalNotifications = useMemo(() => {
    return portalNotifications.filter(
      (n: any) => (!n.institution_id && myCurrentInstId === 'inst-001') || n.institution_id === myCurrentInstId
    );
  }, [portalNotifications, myCurrentInstId]);

  const accessiblePaymentGateways = useMemo(() => {
    if (isSuperAdminUser) return allPaymentGateways;
    return allPaymentGateways.filter((g: any) => g.institution_id === myCurrentInstId);
  }, [isSuperAdminUser, allPaymentGateways, myCurrentInstId]);

  return {
    smsQueue: accessibleSmsQueue,
    smsLogs: accessibleSmsQueue,
    setSmsQueue,
    sendSMSNotification,
    dispatchServerSMS,
    dispatchServerSMSBatch,
    tenantMessagingSummary,
    isMessagingQuotaLoading,
    refreshMessagingQuota,
    applyQuotaUpdate,
    allPaymentGateways: accessiblePaymentGateways,
    setAllPaymentGateways,
    paymentGateways,
    smsGateways,
    getInstitutionPaymentGateways,
    getInstitutionSmsGateways,
    updatePaymentGateway,
    updateSMSGateway,
    setActiveSMSGateway,
    testSMSGatewayConnection,
    portalNotifications: accessiblePortalNotifications,
    addPortalNotification,
    markPortalNotificationAsRead,
    markAllPortalNotificationsAsRead,
    clearPortalNotifications,
    playBiometricBeep,
  };
}
