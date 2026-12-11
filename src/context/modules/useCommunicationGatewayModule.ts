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
} from '../../types';
import {
  initialSMSQueue,
  initialPaymentGateways,
  initialSMSGateways,
  generateDefaultGatewaysForInstitution,
} from '../../mock/initialData';
import { AddAuditLogFn } from './types';

interface CommunicationGatewayDeps {
  activeInstitutionId: string;
  institution: Institution;
  institutions: Institution[];
  isSuperAdminUser: boolean;
  currentUserRole?: string;
  addAuditLog: AddAuditLogFn;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useCommunicationGatewayModule({
  activeInstitutionId,
  institution,
  institutions,
  isSuperAdminUser,
  currentUserRole,
  addAuditLog,
  showToast,
}: CommunicationGatewayDeps) {
  const [smsQueue, setSmsQueue] = useState<SMSQueueItem[]>(() => {
    return safeStorage.getJSON('cdhnms_sms', initialSMSQueue);
  });

  useEffect(() => {
    const smsToPersist = smsQueue.slice(0, 20);
    safeStorage.setItem('cdhnms_sms', JSON.stringify(smsToPersist));
  }, [smsQueue]);

  const [allPaymentGateways, setAllPaymentGateways] = useState<PaymentGatewayConfig[]>(() => {
    const saved = safeStorage.getItem('cdhnms_payment_gateways');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const hasMultiInst = parsed.some((g: any) => g.institution_id && g.institution_id !== 'inst-001');
          if (hasMultiInst) return parsed;
          const inst001Items = parsed.map((g: any) => ({ ...g, institution_id: g.institution_id || 'inst-001' }));
          const others = initialPaymentGateways.filter((g) => g.institution_id !== 'inst-001');
          return [...inst001Items, ...others];
        }
      } catch {}
    }
    return initialPaymentGateways;
  });

  const [smsGatewaysByInst, setSmsGatewaysByInst] = useState<Record<string, SMSGatewayConfig[]>>(() => {
    const savedByInst = safeStorage.getJSON<Record<string, SMSGatewayConfig[]>>('cdhnms_sms_gateways_by_inst', {});
    if (savedByInst && Object.keys(savedByInst).length > 0) {
      return savedByInst;
    }
    const legacy = safeStorage.getJSON<SMSGatewayConfig[]>('cdhnms_sms_gateways', initialSMSGateways);
    return { 'inst-001': Array.isArray(legacy) && legacy.length > 0 ? legacy : initialSMSGateways };
  });

  const currentSmsInstId = activeInstitutionId || institution.id || 'inst-001';
  const smsGateways = useMemo<SMSGatewayConfig[]>(() => {
    return smsGatewaysByInst[currentSmsInstId] || initialSMSGateways.map((g) => ({ ...g }));
  }, [smsGatewaysByInst, currentSmsInstId]);

  const allPaymentGatewaysRef = useRef(allPaymentGateways);
  allPaymentGatewaysRef.current = allPaymentGateways;
  const smsGatewaysByInstRef = useRef(smsGatewaysByInst);
  smsGatewaysByInstRef.current = smsGatewaysByInst;

  useEffect(() => {
    safeStorage.setItem('cdhnms_payment_gateways', JSON.stringify(allPaymentGateways));
  }, [allPaymentGateways]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_sms_gateways_by_inst', JSON.stringify(smsGatewaysByInst));
    safeStorage.setItem('cdhnms_sms_gateways', JSON.stringify(smsGateways));
  }, [smsGatewaysByInst, smsGateways]);

  const syncGatewaysToServer = useCallback(
    async (
      targetInstId: string,
      payload: { paymentGateways?: PaymentGatewayConfig[]; smsGateways?: SMSGatewayConfig[] }
    ): Promise<{ ok: boolean; status?: number; error?: string }> => {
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
          return { ok: true, status: res.status };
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
                  merchant_id: serverGw.merchant_id || existingLocal.merchant_id,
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
            return [...mergedForInst, ...others];
          });
        }

        if (isStaffBundle && Array.isArray(bundle.smsGateways) && bundle.smsGateways.length > 0) {
          setSmsGatewaysByInst((prev) => ({
            ...prev,
            [instId]: bundle.smsGateways,
          }));
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [activeInstitutionId, institution.id, currentUserRole, isSuperAdminUser]);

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
      return generateDefaultGatewaysForInstitution(instId, instObj.name_bn, instObj.name_en, instObj.code);
    },
    [activeInstitutionId, institution, institutions, allPaymentGateways]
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
      allPaymentGatewaysRef.current = nextList;
      setAllPaymentGateways(nextList);

      const syncRes = await syncGatewaysToServer(instId, { paymentGateways: nextList });
      if (!syncRes.ok) {
        allPaymentGatewaysRef.current = prev;
        setAllPaymentGateways(prev);
        showToast(syncRes.error || `${provider} পেমেন্ট গেটওয়ে সার্ভারে সংরক্ষণ করা যায়নি।`, 'error');
        return false;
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
    [isSuperAdminUser, activeInstitutionId, institution.id, institutions, addAuditLog, showToast, syncGatewaysToServer]
  );

  const getInstitutionSmsGateways = useCallback(
    (targetInstId?: string): SMSGatewayConfig[] => {
      const instId = targetInstId || activeInstitutionId || institution.id || 'inst-001';
      return smsGatewaysByInst[instId] || initialSMSGateways.map((g) => ({ ...g }));
    },
    [activeInstitutionId, institution.id, smsGatewaysByInst]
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
      const currentList = prev[instId] || initialSMSGateways.map((g) => ({ ...g }));
      const next = currentList.map((g) => (g.provider === provider ? { ...g, ...updated } : g));
      const nextMap = { ...prev, [instId]: next };
      smsGatewaysByInstRef.current = nextMap;
      setSmsGatewaysByInst(nextMap);

      const syncRes = await syncGatewaysToServer(instId, { smsGateways: next });
      if (!syncRes.ok) {
        smsGatewaysByInstRef.current = prev;
        setSmsGatewaysByInst(prev);
        showToast(syncRes.error || `${provider} এসএমএস গেটওয়ে সার্ভারে সংরক্ষণ করা যায়নি।`, 'error');
        return false;
      }

      addAuditLog('UPDATE', 'GATEWAY_SETTINGS', provider, `${provider} এসএমএস গেটওয়ে সেটিংস পরিবর্তন করা হয়েছে।`);
      showToast(`${provider} এসএমএস গেটওয়ে কনফিগারেশন সার্ভারে সংরক্ষণ করা হয়েছে।`, 'success');
      return true;
    },
    [isSuperAdminUser, activeInstitutionId, institution.id, addAuditLog, showToast, syncGatewaysToServer]
  );

  const setActiveSMSGateway = useCallback(
    async (provider: string, targetInstitutionId?: string): Promise<boolean> => {
      const instId = isSuperAdminUser
        ? targetInstitutionId || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || activeInstitutionId || 'inst-001';
      const prev = smsGatewaysByInstRef.current;
      const currentList = prev[instId] || initialSMSGateways.map((g) => ({ ...g }));
      const next = currentList.map((g) => ({
        ...g,
        is_active_default: g.provider === provider,
        is_enabled: g.provider === provider ? true : g.is_enabled,
      }));
      const nextMap = { ...prev, [instId]: next };
      smsGatewaysByInstRef.current = nextMap;
      setSmsGatewaysByInst(nextMap);

      const syncRes = await syncGatewaysToServer(instId, { smsGateways: next });
      if (!syncRes.ok) {
        smsGatewaysByInstRef.current = prev;
        setSmsGatewaysByInst(prev);
        showToast(syncRes.error || `${provider}-কে সক্রিয় গেটওয়ে হিসেবে সংরক্ষণ করা যায়নি।`, 'error');
        return false;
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
    [isSuperAdminUser, activeInstitutionId, institution.id, addAuditLog, showToast, syncGatewaysToServer]
  );

  const testSMSGatewayConnection = useCallback(
    async (provider: string, targetInstitutionId?: string): Promise<{ success: boolean; message: string; balance: number }> => {
      const instId = isSuperAdminUser
        ? targetInstitutionId || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || activeInstitutionId || 'inst-001';
      const instList = smsGatewaysByInstRef.current[instId] || smsGateways;
      const target = instList.find((g) => g.provider === provider);
      if (!target) return { success: false, message: 'গেটওয়ে খুঁজে পাওয়া যায়নি', balance: 0 };
      if (!target.api_key || !target.api_key.trim()) {
        showToast('অনুগ্রহ করে প্রথমে সঠিক এপিআই কী (API Key) প্রদান করে সংরক্ষণ করুন।', 'warning');
        return {
          success: false,
          message: 'অনুগ্রহ করে প্রথমে সঠিক এপিআই কী (API Key) প্রদান করুন।',
          balance: Number(target.balance ?? 0),
        };
      }
      if (target.api_endpoint && target.api_endpoint.trim() && !/^https:\/\//i.test(target.api_endpoint.trim())) {
        showToast('এসএমএস এপিআই এন্ডপয়েন্ট অবশ্যই নিরাপদ https:// লিংক হতে হবে।', 'error');
        return {
          success: false,
          message: 'অবৈধ এপিআই এন্ডপয়েন্ট (https:// আবশ্যক)।',
          balance: Number(target.balance ?? 0),
        };
      }

      await new Promise((r) => setTimeout(r, 450));
      const existingBalance = Number(target.balance ?? 0);

      const prev = smsGatewaysByInstRef.current;
      const currentList = prev[instId] || initialSMSGateways.map((g) => ({ ...g }));
      const next = currentList.map((g) =>
        g.provider === provider
          ? {
              ...g,
              balance: existingBalance,
              last_checked: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
              status: 'active' as const,
            }
          : g
      );
      const nextMap = { ...prev, [instId]: next };
      smsGatewaysByInstRef.current = nextMap;
      setSmsGatewaysByInst(nextMap);
      await syncGatewaysToServer(instId, { smsGateways: next });

      addAuditLog(
        'SETTINGS_CHANGE',
        'GATEWAY_TEST',
        provider,
        `${provider} এসএমএস গেটওয়ে কনফিগারেশন যাচাই (স্যান্ডবক্স টেস্ট) সম্পন্ন। সংরক্ষিত ব্যালেন্স: ৳${existingBalance}`
      );
      showToast(
        `${provider} কনফিগারেশন যাচাই (স্যান্ডবক্স টেস্ট) সফল! সংরক্ষিত ব্যালেন্স অপরিবর্তিত: ৳${existingBalance}`,
        'success'
      );
      return { success: true, message: 'স্যান্ডবক্স কনফিগারেশন যাচাই সফল!', balance: existingBalance };
    },
    [isSuperAdminUser, activeInstitutionId, institution.id, smsGateways, addAuditLog, showToast, syncGatewaysToServer]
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
    const instPrefix = (institution.code || 'INST').split('-')[0];
    return [
      {
        id: 'notif-seed-01',
        institution_id: seedInstId,
        target_portal: 'student_guardian',
        recipient_id: `${instPrefix}-STD-001`,
        recipient_name: 'শিক্ষার্থী (রোল: ০১)',
        recipient_mobile: institution.phone || '01819876543',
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
        recipient_id: `${instPrefix}-TCH-001`,
        recipient_name: institution.principal_name || 'সিনিয়র শিক্ষক',
        recipient_mobile: institution.phone || '01711223344',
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

  const addPortalNotification = useCallback(
    (notif: Omit<PortalNotification, 'id' | 'timestamp' | 'is_read'>): PortalNotification => {
      const now = new Date();
      const newNotif: PortalNotification = {
        ...notif,
        institution_id: (notif as any).institution_id || myCurrentInstId,
        id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        timestamp: now.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
        created_at: now.toISOString(),
        is_read: false,
      };
      setPortalNotifications((prev) => {
        const updated = [newNotif, ...prev.slice(0, 99)];
        safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(updated));
        return updated;
      });
      return newNotif;
    },
    [myCurrentInstId]
  );

  const markPortalNotificationAsRead = useCallback((id: string) => {
    setPortalNotifications((prev) => {
      const updated = prev.map((n) => (n.id === id ? { ...n, is_read: true } : n));
      safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(updated));
      return updated;
    });
  }, []);

  const markAllPortalNotificationsAsRead = useCallback(() => {
    setPortalNotifications((prev) => {
      const updated = prev.map((n) =>
        (n.institution_id || 'inst-001') === myCurrentInstId ? { ...n, is_read: true } : n
      );
      safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(updated));
      return updated;
    });
  }, [myCurrentInstId]);

  const clearPortalNotifications = useCallback(() => {
    setPortalNotifications((prev) => {
      const remaining = prev.filter((n) => (n.institution_id || 'inst-001') !== myCurrentInstId);
      safeStorage.setItem('cdhnms_portal_notifications', JSON.stringify(remaining));
      return remaining;
    });
  }, [myCurrentInstId]);

  const sendSMSNotification = useCallback(
    (recipientMobile: string, nameOrMessage: string, templateOrMessage?: any, maybeMessage?: string) => {
      let finalName = nameOrMessage;
      let finalTemplate: SMSQueueItem['template_type'] = (templateOrMessage as any) || 'General';
      let finalMessage = maybeMessage || '';

      if (!maybeMessage) {
        finalName = 'ব্যবহারকারী';
        finalMessage = nameOrMessage;
        finalTemplate = (templateOrMessage as any) || 'General';
      }

      const now = new Date();
      const formatted = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
        now.getDate()
      ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const newSms: SMSQueueItem = {
        id: `sms-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        institution_id: myCurrentInstId,
        recipient_mobile: recipientMobile,
        recipient_name: finalName,
        template_type: finalTemplate,
        message: finalMessage,
        sent_at: formatted,
        status: 'Sent',
        delivery_status: 'Delivered',
      };

      setSmsQueue((prev) => [newSms, ...prev]);
      addAuditLog('CREATE', 'SMS_GATEWAY', newSms.id, `এসএমএস পাঠানো হয়েছে -> ${recipientMobile} (${finalTemplate})`);
    },
    [addAuditLog, myCurrentInstId]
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
