import { initialSecuritySettings } from '../../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { withKeyLock } from '../../server/concurrencyLock.ts';
import {
  type TenantSettingsRecord,
  memoryTenantSettings,
  resolveTenantRecord,
  savePersistedSettingsAsync,
  syncSettingsToInstitutionMeta,
} from './settingsStore.ts';

async function resolveSettingsLockKey(tenantId?: string | number): Promise<string> {
  const numId = await resolveInstitutionNumericId(tenantId || 'inst-001');
  return `settings:${resolveInstitutionStringId(numId)}`;
}

export async function getTenantSettingsBundle(tenantId?: string | number): Promise<TenantSettingsRecord> {
  return await resolveTenantRecord(tenantId);
}

/**
 * Executes an atomic read-modify-write against a tenant's settings record under
 * the per-tenant async mutex, eliminating lost-update races under concurrent traffic.
 */
export async function mutateTenantSettingsAtomic<T = TenantSettingsRecord>(
  tenantId: string | number,
  mutator: (current: TenantSettingsRecord) => {
    next: Partial<TenantSettingsRecord>;
    result?: T;
  } | Promise<{
    next: Partial<TenantSettingsRecord>;
    result?: T;
  }>
): Promise<{ updated: TenantSettingsRecord; result: T }> {
  const lockKey = await resolveSettingsLockKey(tenantId);
  return withKeyLock(lockKey, async () => {
    const current = await resolveTenantRecord(tenantId);
    const instId = current.institution_id;
    const outcome = await mutator(current);
    const updated: TenantSettingsRecord = {
      ...current,
      ...outcome.next,
      institution_id: instId,
      updated_at: new Date().toISOString(),
    };
    const hadPrevRecord = Object.prototype.hasOwnProperty.call(memoryTenantSettings, instId);
    const prevRecord = memoryTenantSettings[instId];
    memoryTenantSettings[instId] = updated;
    await savePersistedSettingsAsync(memoryTenantSettings);
    try {
      await syncSettingsToInstitutionMeta(instId, updated);
    } catch (err) {
      if (hadPrevRecord) {
        memoryTenantSettings[instId] = prevRecord;
      } else {
        delete memoryTenantSettings[instId];
      }
      await savePersistedSettingsAsync(memoryTenantSettings);
      throw err;
    }
    return {
      updated,
      result: (outcome.result !== undefined ? outcome.result : (updated as unknown as T)),
    };
  });
}

export async function updateTenantCurriculumDb(
  tenantId: string | number,
  payload: {
    departments?: any[];
    classes?: any[];
    subjects?: any[];
    routines?: any[];
  }
): Promise<TenantSettingsRecord> {
  const { updated } = await mutateTenantSettingsAtomic(tenantId, (current) => {
    const instId = current.institution_id;
    return {
      next: {
        departments: Array.isArray(payload.departments)
          ? payload.departments.map((d) => ({ ...d, institution_id: instId }))
          : current.departments,
        classes: Array.isArray(payload.classes)
          ? payload.classes.map((c) => ({ ...c, institution_id: instId }))
          : current.classes,
        subjects: Array.isArray(payload.subjects)
          ? payload.subjects.map((s) => ({ ...s, institution_id: instId }))
          : current.subjects,
        routines: Array.isArray(payload.routines)
          ? payload.routines.map((r) => ({ ...r, institution_id: instId }))
          : current.routines,
      },
    };
  });
  return updated;
}

function isMaskedSecretPlaceholder(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return /^[•*●]+$/.test(trimmed) || trimmed.includes('••••') || /^\*{4,}/.test(trimmed);
}

function resolveUpdatedSecret(incoming: unknown, existing: unknown, explicitClear = false): string {
  if (explicitClear) return '';
  if (incoming === undefined || incoming === null) {
    return typeof existing === 'string' ? existing : '';
  }
  const str = String(incoming).trim();
  if (!str || isMaskedSecretPlaceholder(str)) {
    return typeof existing === 'string' ? existing : '';
  }
  return str;
}

export async function updateTenantGatewaysDb(
  tenantId: string | number,
  payload: {
    paymentGateways?: any[];
    smsGateways?: any[];
  }
): Promise<TenantSettingsRecord> {
  const { updated } = await mutateTenantSettingsAtomic(tenantId, (current) => {
    const instId = current.institution_id;
    const existingGwMap = new Map(
      (current.paymentGateways || []).map((g: any) => [g.provider, g])
    );
    const existingSmsMap = new Map(
      (current.smsGateways || []).map((g: any) => [g.provider, g])
    );

    return {
      next: {
        paymentGateways: Array.isArray(payload.paymentGateways)
          ? payload.paymentGateways.map((g) => {
              const prevGw = existingGwMap.get(g.provider) || {};
              const nextGw: Record<string, any> = {
                ...prevGw,
                ...g,
                app_key: resolveUpdatedSecret(g.app_key, prevGw.app_key, Boolean(g.clear_app_key)),
                app_secret: resolveUpdatedSecret(g.app_secret, prevGw.app_secret, Boolean(g.clear_app_secret)),
                webhook_url: g.webhook_url !== undefined ? String(g.webhook_url).trim() : prevGw.webhook_url,
                institution_id: instId,
              };
              delete nextGw.clear_app_key;
              delete nextGw.clear_app_secret;
              delete nextGw.has_app_key;
              delete nextGw.app_key_masked;
              delete nextGw.has_app_secret;
              delete nextGw.app_secret_masked;
              return nextGw;
            })
          : current.paymentGateways,
        smsGateways: Array.isArray(payload.smsGateways)
          ? payload.smsGateways.map((g) => {
              const prevSms = existingSmsMap.get(g.provider) || {};
              const nextSms = {
                ...prevSms,
                ...g,
                api_key: resolveUpdatedSecret(g.api_key, prevSms.api_key, Boolean(g.clear_api_key)),
                sender_id: g.sender_id !== undefined ? String(g.sender_id).trim() : prevSms.sender_id,
                api_endpoint: g.api_endpoint !== undefined ? String(g.api_endpoint).trim() : prevSms.api_endpoint,
                institution_id: instId,
              };
              delete nextSms.clear_api_key;
              delete nextSms.has_api_key;
              delete nextSms.api_key_masked;
              return nextSms;
            })
          : current.smsGateways,
      },
    };
  });
  return updated;
}

export async function updateTenantSecuritySettingsDb(
  tenantId: string | number,
  securityPayload: Record<string, any>
): Promise<TenantSettingsRecord> {
  const { updated } = await mutateTenantSettingsAtomic(tenantId, (current) => {
    const instId = current.institution_id;
    const defaultSalt = initialSecuritySettings.hmac_secret_salt;
    const existingSalt = current.securitySettings?.hmac_secret_salt;
    const rawIncomingSalt =
      typeof securityPayload?.hmac_secret_salt === 'string'
        ? securityPayload.hmac_secret_salt.trim()
        : '';
    const incomingSalt = isMaskedSecretPlaceholder(rawIncomingSalt) ? '' : rawIncomingSalt;
    const isPublicDefaultIncoming = incomingSalt === defaultSalt;
    const resolvedSalt =
      incomingSalt && !isPublicDefaultIncoming
        ? incomingSalt
        : existingSalt && existingSalt !== defaultSalt
        ? existingSalt
        : existingSalt || defaultSalt;

    const rawTimeout = securityPayload?.inactivity_timeout_minutes;
    const parsedTimeout =
      rawTimeout !== undefined && Number.isFinite(Number(rawTimeout))
        ? Math.min(120, Math.max(5, Math.round(Number(rawTimeout))))
        : current.securitySettings?.inactivity_timeout_minutes ?? 15;

    const nextAllowedIps = Array.isArray(securityPayload?.allowed_ips)
      ? securityPayload.allowed_ips
          .map((ip: unknown) => String(ip || '').trim())
          .filter(Boolean)
          .slice(0, 50)
      : Array.isArray(current.securitySettings?.allowed_ips)
      ? current.securitySettings.allowed_ips
      : [];

    return {
      next: {
        securitySettings: {
          ...current.securitySettings,
          enable_inactivity_timeout:
            typeof securityPayload?.enable_inactivity_timeout === 'boolean'
              ? securityPayload.enable_inactivity_timeout
              : current.securitySettings?.enable_inactivity_timeout ?? true,
          inactivity_timeout_minutes: parsedTimeout,
          enable_concurrent_session_block:
            typeof securityPayload?.enable_concurrent_session_block === 'boolean'
              ? securityPayload.enable_concurrent_session_block
              : current.securitySettings?.enable_concurrent_session_block ?? true,
          maintenance_mode:
            typeof securityPayload?.maintenance_mode === 'boolean'
              ? securityPayload.maintenance_mode
              : current.securitySettings?.maintenance_mode ?? false,
          maintenance_message:
            typeof securityPayload?.maintenance_message === 'string'
              ? securityPayload.maintenance_message.trim().slice(0, 300)
              : current.securitySettings?.maintenance_message ?? '',
          require_2fa:
            typeof securityPayload?.require_2fa === 'boolean'
              ? securityPayload.require_2fa
              : current.securitySettings?.require_2fa ?? false,
          strict_ip_whitelist:
            typeof securityPayload?.strict_ip_whitelist === 'boolean'
              ? securityPayload.strict_ip_whitelist
              : current.securitySettings?.strict_ip_whitelist ?? false,
          allowed_ips: nextAllowedIps,
          last_snapshot_at:
            typeof securityPayload?.last_snapshot_at === 'string' && securityPayload.last_snapshot_at.trim()
              ? securityPayload.last_snapshot_at.trim().slice(0, 64)
              : current.securitySettings?.last_snapshot_at,
          hmac_secret_salt: resolvedSalt,
          institution_id: instId,
        },
      },
    };
  });
  return updated;
}

export async function saveTenantSnapshotDb(
  tenantId: string | number,
  snapshotRecord: any
): Promise<any[]> {
  const { result } = await mutateTenantSettingsAtomic<any[]>(tenantId, (current) => {
    const instId = current.institution_id;
    const safeSnap = {
      ...snapshotRecord,
      institution_id: instId,
    };
    const existing = Array.isArray(current.snapshots) ? current.snapshots : [];
    const nextSnapshots = [
      safeSnap,
      ...existing.filter((s) => s.id !== safeSnap.id),
    ].slice(0, 10);

    return {
      next: {
        snapshots: nextSnapshots,
        securitySettings: {
          ...current.securitySettings,
          last_snapshot_at: safeSnap.created_at || new Date().toISOString(),
        },
      },
      result: nextSnapshots,
    };
  });
  return result;
}

export async function getTenantSnapshotsDb(tenantId?: string | number): Promise<any[]> {
  const current = await resolveTenantRecord(tenantId);
  return Array.isArray(current.snapshots) ? current.snapshots : [];
}

export async function updateTenantExtendedCollectionsDb(
  tenantId: string | number,
  payload: {
    dailyDiaries?: any[];
    feeStructures?: any[];
    payrollRecords?: any[];
    issuedDocuments?: any[];
    seatingPlans?: any[];
    examRemarks?: Record<string, string>;
    syllabusItems?: any[];
    whatsappBotConfig?: Record<string, any>;
  }
): Promise<TenantSettingsRecord> {
  const { updated } = await mutateTenantSettingsAtomic(tenantId, (current) => {
    const instId = current.institution_id;

    let nextExamRemarks = current.examRemarks || {};
    if (payload.examRemarks && typeof payload.examRemarks === 'object' && !Array.isArray(payload.examRemarks)) {
      const sanitized: Record<string, string> = {};
      for (const [k, v] of Object.entries(payload.examRemarks)) {
        if (typeof k === 'string' && k.trim().length > 0 && k.length <= 160 && typeof v === 'string') {
          sanitized[k.trim()] = v.slice(0, 1000);
        }
      }
      nextExamRemarks = sanitized;
    }

    const nextWhatsappBotConfig =
      payload.whatsappBotConfig && typeof payload.whatsappBotConfig === 'object' && !Array.isArray(payload.whatsappBotConfig)
        ? {
            ...(current.whatsappBotConfig || {}),
            ...payload.whatsappBotConfig,
            institution_id: instId,
            updated_at: new Date().toISOString(),
          }
        : current.whatsappBotConfig;

    return {
      next: {
        dailyDiaries: Array.isArray(payload.dailyDiaries)
          ? payload.dailyDiaries.map((d) => ({ ...d, institution_id: instId }))
          : current.dailyDiaries,
        feeStructures: Array.isArray(payload.feeStructures)
          ? payload.feeStructures.map((f) => ({ ...f, institution_id: instId }))
          : current.feeStructures,
        payrollRecords: Array.isArray(payload.payrollRecords)
          ? payload.payrollRecords.map((p) => ({ ...p, institution_id: instId }))
          : current.payrollRecords,
        issuedDocuments: Array.isArray(payload.issuedDocuments)
          ? payload.issuedDocuments.map((doc) => ({ ...doc, institution_id: instId }))
          : current.issuedDocuments,
        seatingPlans: Array.isArray(payload.seatingPlans)
          ? payload.seatingPlans.map((sp) => ({ ...sp, institution_id: instId }))
          : current.seatingPlans,
        examRemarks: nextExamRemarks,
        syllabusItems: Array.isArray(payload.syllabusItems)
          ? payload.syllabusItems.map((item) => ({ ...item, institution_id: instId }))
          : current.syllabusItems,
        whatsappBotConfig: nextWhatsappBotConfig,
      },
    };
  });
  return updated;
}
