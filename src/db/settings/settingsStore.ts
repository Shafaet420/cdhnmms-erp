import fs from 'fs';
import path from 'path';
import { handleSqlWriteError } from '../index.ts';
import {
  initialInstitutions,
  initialDepartments,
  initialClasses,
  initialSubjects,
  initialRoutines,
  initialPaymentGateways,
  initialSMSGateways,
  initialSecuritySettings,
  initialDailyDiaries,
  initialFeeStructures,
  initialPayrollRecords,
  initialIssuedDocuments,
  initialSeatingPlans,
  generateDefaultGatewaysForInstitution,
} from '../../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { findInstitutionByIdExact, updateInstitutionDb } from '../institutions.ts';
import { decryptSecretAtRest, encryptSecretAtRest } from '../../server/secretCipher.ts';
import { isDemoSeedEnabled } from '../../utils/seedPolicy.ts';

const DB_FILE_PATH = path.resolve(process.cwd(), 'data', 'tenant_settings_db.json');

function transformGatewaySecrets(record: TenantSettingsRecord, mode: 'encrypt' | 'decrypt'): TenantSettingsRecord {
  const fn = mode === 'encrypt' ? encryptSecretAtRest : decryptSecretAtRest;
  return {
    ...record,
    paymentGateways: Array.isArray(record.paymentGateways)
      ? record.paymentGateways.map((g: any) =>
          g && typeof g === 'object'
            ? {
                ...g,
                ...(g.app_key ? { app_key: fn(g.app_key) } : {}),
                ...(g.app_secret ? { app_secret: fn(g.app_secret) } : {}),
              }
            : g
        )
      : record.paymentGateways,
    smsGateways: Array.isArray(record.smsGateways)
      ? record.smsGateways.map((g: any) =>
          g && typeof g === 'object'
            ? {
                ...g,
                ...(g.api_key ? { api_key: fn(g.api_key) } : {}),
              }
            : g
        )
      : record.smsGateways,
  };
}

export interface TenantSettingsRecord {
  institution_id: string;
  departments: any[];
  classes: any[];
  subjects: any[];
  routines: any[];
  paymentGateways: any[];
  smsGateways: any[];
  securitySettings: Record<string, any>;
  snapshots: any[];
  dailyDiaries?: any[];
  feeStructures?: any[];
  payrollRecords?: any[];
  issuedDocuments?: any[];
  seatingPlans?: any[];
  examRemarks?: Record<string, string>;
  syllabusItems?: any[];
  whatsappBotConfig?: Record<string, any>;
  customQuestionBank?: any[];
  savedQuestionPapers?: any[];
  futureModulesOps?: {
    books?: any[];
    issuedBooks?: any[];
    requisitions?: any[];
    inventory?: any[];
    routes?: any[];
    rooms?: any[];
  };
  proxyEngineData?: {
    assignments?: any[];
    workload?: Record<string, number>;
  };
  updated_at: string;
}

function buildDefaultSettingsForTenant(instId: string): TenantSettingsRecord {
  const allowSeed = isDemoSeedEnabled();
  const instObj = allowSeed ? initialInstitutions.find((i) => i.id === instId) || null : null;
  const matchTenant = (itemInstId?: string) =>
    (!itemInstId && instId === 'inst-001') || itemInstId === instId;

  const tenantDepts = allowSeed
    ? initialDepartments
        .filter((d) => !d.institution_id || d.institution_id === 'all' || d.institution_id === instId)
        .map((d) => ({ ...d, institution_id: instId }))
    : [];
  const tenantClasses = allowSeed
    ? initialClasses
        .filter((c) => matchTenant(c.institution_id))
        .map((c) => ({ ...c, institution_id: instId }))
    : [];
  const tenantClassIds = new Set(tenantClasses.map((c) => c.id));
  const tenantSubjects = allowSeed
    ? initialSubjects
        .filter((s) =>
          s.institution_id ? s.institution_id === instId : tenantClassIds.has(s.class_id) || s.class_id === 'all'
        )
        .map((s) => ({ ...s, institution_id: instId }))
    : [];
  const tenantRoutines = allowSeed
    ? initialRoutines
        .filter((r) =>
          r.institution_id ? r.institution_id === instId : tenantClassIds.has(r.class_id)
        )
        .map((r) => ({ ...r, institution_id: instId }))
    : [];

  const existingGws = allowSeed ? initialPaymentGateways.filter((g) => matchTenant(g.institution_id)) : [];
  const tenantPaymentGateways =
    existingGws.length > 0
      ? existingGws
      : generateDefaultGatewaysForInstitution(
          instId,
          instObj?.name_bn || 'শিক্ষা প্রতিষ্ঠান',
          instObj?.name_en || 'Institution',
          instObj?.code || instId.toUpperCase()
        );

  const tenantSmsGateways = initialSMSGateways.map((g) => ({
    ...g,
    institution_id: instId,
  }));

  const tenantDailyDiaries = allowSeed ? initialDailyDiaries.filter((d) => matchTenant(d.institution_id)) : [];
  const tenantFeeStructures = allowSeed ? initialFeeStructures.filter((f) => matchTenant(f.institution_id)) : [];
  const tenantPayrollRecords = allowSeed ? initialPayrollRecords.filter((p) => matchTenant(p.institution_id)) : [];
  const tenantIssuedDocuments = allowSeed ? initialIssuedDocuments.filter((doc) => matchTenant(doc.institution_id)) : [];
  const tenantSeatingPlans = allowSeed ? initialSeatingPlans.filter((sp) => matchTenant(sp.institution_id)) : [];

  return {
    institution_id: instId,
    departments: tenantDepts,
    classes: tenantClasses,
    subjects: tenantSubjects,
    routines: tenantRoutines,
    paymentGateways: tenantPaymentGateways,
    smsGateways: tenantSmsGateways,
    securitySettings: {
      ...initialSecuritySettings,
      institution_id: instId,
    },
    snapshots: [],
    dailyDiaries: tenantDailyDiaries,
    feeStructures: tenantFeeStructures,
    payrollRecords: tenantPayrollRecords,
    issuedDocuments: tenantIssuedDocuments,
    seatingPlans: tenantSeatingPlans,
    examRemarks: {},
    syllabusItems: [],
    whatsappBotConfig: undefined,
    customQuestionBank: [],
    savedQuestionPapers: [],
    // Empty updated_at marks factory defaults so PostgreSQL-synced tenant settings always win on boot
    updated_at: '',
  };
}

function buildInitialAllTenantSettings(): Record<string, TenantSettingsRecord> {
  if (!isDemoSeedEnabled()) {
    return {};
  }
  const map: Record<string, TenantSettingsRecord> = {};
  for (const inst of initialInstitutions) {
    map[inst.id] = buildDefaultSettingsForTenant(inst.id);
  }
  if (!map['inst-001']) {
    map['inst-001'] = buildDefaultSettingsForTenant('inst-001');
  }
  return map;
}

function loadPersistedSettingsSync(): Record<string, TenantSettingsRecord> {
  const defaults = buildInitialAllTenantSettings();
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const content = fs.readFileSync(DB_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (typeof parsed === 'object' && parsed !== null) {
        const merged: Record<string, TenantSettingsRecord> = { ...defaults };
        for (const [k, val] of Object.entries(parsed)) {
          if (val && typeof val === 'object') {
            const base = defaults[k] || buildDefaultSettingsForTenant(k);
            merged[k] = transformGatewaySecrets(
              {
                ...base,
                ...(val as any),
                institution_id: k,
              },
              'decrypt'
            );
          }
        }
        return merged;
      }
    }
  } catch (err) {
    console.error('Error reading tenant_settings_db.json from server disk:', err);
  }
  return defaults;
}

export const memoryTenantSettings: Record<string, TenantSettingsRecord> = loadPersistedSettingsSync();
let settingsWriteQueue: Promise<void> = Promise.resolve();

export async function savePersistedSettingsAsync(data: Record<string, TenantSettingsRecord>): Promise<void> {
  const encryptedMap: Record<string, TenantSettingsRecord> = {};
  for (const [k, rec] of Object.entries(data)) {
    encryptedMap[k] = transformGatewaySecrets(rec, 'encrypt');
  }
  const serialized = JSON.stringify(encryptedMap, null, 2);
  settingsWriteQueue = settingsWriteQueue
    .catch(() => {})
    .then(async () => {
      try {
        const dir = path.dirname(DB_FILE_PATH);
        await fs.promises.mkdir(dir, { recursive: true });
        const tmpPath = `${DB_FILE_PATH}.${process.pid}.${Date.now()}.${Math.random()
          .toString(36)
          .slice(2, 7)}.tmp`;
        await fs.promises.writeFile(tmpPath, serialized, 'utf-8');
        await fs.promises.rename(tmpPath, DB_FILE_PATH);
      } catch (err) {
        console.error('Error writing tenant_settings_db.json to server disk:', err);
      }
    });
  await settingsWriteQueue;
}

export async function resolveTenantRecord(tenantId?: string | number): Promise<TenantSettingsRecord> {
  const instId = tenantId
    ? resolveInstitutionStringId(await resolveInstitutionNumericId(tenantId))
    : 'inst-001';

  if (!memoryTenantSettings[instId]) {
    memoryTenantSettings[instId] = buildDefaultSettingsForTenant(instId);
  }

  // Also check if institution row in PostgreSQL/disk has synced settings metadata
  try {
    const inst = await findInstitutionByIdExact(instId);
    if (
      inst &&
      inst.id === instId &&
      inst._tenant_settings_sync &&
      typeof inst._tenant_settings_sync === 'object'
    ) {
      const synced = inst._tenant_settings_sync;
      const syncedOwner = synced.institution_id ? String(synced.institution_id) : instId;
      if (syncedOwner === instId) {
        const current = memoryTenantSettings[instId];
        if (synced.updated_at && (!current.updated_at || synced.updated_at > current.updated_at)) {
          memoryTenantSettings[instId] = transformGatewaySecrets(
            {
              ...current,
              ...synced,
              institution_id: instId,
            },
            'decrypt'
          );
        }
      }
    }
  } catch {
    // Ignore metadata fallback error
  }

  const record = memoryTenantSettings[instId];
  if (Array.isArray(record.departments)) {
    record.departments = record.departments.map((d: any) => ({ ...d, institution_id: instId }));
  }
  if (Array.isArray(record.classes)) {
    record.classes = record.classes.map((c: any) => ({ ...c, institution_id: instId }));
  }
  if (Array.isArray(record.subjects)) {
    record.subjects = record.subjects.map((s: any) => ({ ...s, institution_id: instId }));
  }
  if (Array.isArray(record.routines)) {
    record.routines = record.routines.map((r: any) => ({ ...r, institution_id: instId }));
  }

  return record;
}

export async function syncSettingsToInstitutionMeta(instId: string, record: TenantSettingsRecord): Promise<void> {
  try {
    const encryptedRec = transformGatewaySecrets(record, 'encrypt');
    const lightweightSync = {
      institution_id: instId,
      departments: encryptedRec.departments,
      classes: encryptedRec.classes,
      subjects: encryptedRec.subjects,
      routines: encryptedRec.routines,
      paymentGateways: encryptedRec.paymentGateways,
      smsGateways: encryptedRec.smsGateways,
      securitySettings: encryptedRec.securitySettings,
      snapshots: encryptedRec.snapshots,
      dailyDiaries: encryptedRec.dailyDiaries,
      feeStructures: encryptedRec.feeStructures,
      payrollRecords: encryptedRec.payrollRecords,
      issuedDocuments: encryptedRec.issuedDocuments,
      seatingPlans: encryptedRec.seatingPlans,
      examRemarks: encryptedRec.examRemarks || {},
      syllabusItems: encryptedRec.syllabusItems,
      whatsappBotConfig: encryptedRec.whatsappBotConfig,
      customQuestionBank: encryptedRec.customQuestionBank,
      savedQuestionPapers: encryptedRec.savedQuestionPapers,
      futureModulesOps: encryptedRec.futureModulesOps,
      proxyEngineData: encryptedRec.proxyEngineData,
      updated_at: encryptedRec.updated_at,
    };
    await updateInstitutionDb(instId, { _tenant_settings_sync: lightweightSync });
  } catch (err) {
    handleSqlWriteError('settingsStore.sync', err);
  }
}
