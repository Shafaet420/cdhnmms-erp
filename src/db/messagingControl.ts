import fs from 'fs';
import path from 'path';
import { atomicWriteJsonFile, withKeyLock } from '../server/concurrencyLock.ts';
import {
  decryptSecretAtRest,
  encryptSecretAtRest,
  isStrongEncryptionKeyConfigured,
} from '../server/secretCipher.ts';
import { findInstitutionByIdExact } from './institutions.ts';
import { isSqlConfigured, handleSqlWriteError } from './index.ts';
import { readSqlKvJsonStrict, writeSqlKvJson } from './kvSqlBridge.ts';
import type {
  GlobalMessagingConfigPublic,
  InstitutionMessagingQuota,
  MessagingChannel,
  MessagingCreditLedgerEntry,
  MessagingLedgerType,
  SMSQueueItem,
  TenantMessagingSummary,
} from '../types/securityAndComms.ts';

const DB_FILE_PATH = path.resolve(process.cwd(), 'data', 'global_messaging_control_db.json');
const LOCK_KEY = 'global_messaging_control_db';
const SAFE_INSTITUTION_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isValidInstitutionId(raw: unknown): boolean {
  const id = String(raw ?? '').trim();
  return Boolean(id) && !FORBIDDEN_OBJECT_KEYS.has(id) && SAFE_INSTITUTION_ID_REGEX.test(id);
}

function encryptSecretForDisk(plain: string): string {
  return encryptSecretAtRest(plain);
}

function decryptSecretFromDisk(stored: unknown): string {
  return decryptSecretAtRest(stored);
}

export interface GlobalMasterSmsConfigRaw {
  provider: string;
  api_key: string;
  sender_id: string;
  api_endpoint: string;
  master_enabled: boolean;
  default_rate_bdt: number;
  last_tested_at?: string;
  last_test_status?: 'ok' | 'error' | 'untested';
  last_test_message?: string;
}

export interface GlobalMasterWhatsAppConfigRaw {
  access_token: string;
  phone_number_id: string;
  business_account_id: string;
  api_version: string;
  verified_sender_name: string;
  master_enabled: boolean;
  default_rate_bdt: number;
  last_tested_at?: string;
  last_test_status?: 'ok' | 'error' | 'untested';
  last_test_message?: string;
}

interface GlobalMessagingStoreData {
  sms: GlobalMasterSmsConfigRaw;
  whatsapp: GlobalMasterWhatsAppConfigRaw;
  quotas: Record<string, InstitutionMessagingQuota>;
  ledger: MessagingCreditLedgerEntry[];
  sms_logs?: SMSQueueItem[];
  updated_at: string;
  updated_by: string;
}

function maskSecret(secret: string): string {
  const clean = String(secret || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••••${clean.slice(-4)}`;
}

function buildSeedStore(): GlobalMessagingStoreData {
  const now = new Date().toISOString();
  const d1 = new Date(Date.now() - 18 * 86400000).toISOString();
  const d2 = new Date(Date.now() - 10 * 86400000).toISOString();
  const d3 = new Date(Date.now() - 4 * 86400000).toISOString();

  return {
    sms: {
      provider: 'GreenwebBD',
      api_key: process.env.MASTER_SMS_API_KEY || '',
      sender_id: process.env.MASTER_SMS_SENDER_ID || '8809617612345',
      api_endpoint: process.env.MASTER_SMS_API_ENDPOINT || 'https://api.greenweb.com.bd/api.php',
      master_enabled: true,
      default_rate_bdt: 0.35,
      last_test_status: 'untested',
    },
    whatsapp: {
      access_token: process.env.WHATSAPP_API_TOKEN || '',
      phone_number_id: process.env.WHATSAPP_PHONE_NUMBER_ID || '',
      business_account_id: process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '',
      api_version: 'v21.0',
      verified_sender_name: 'CDHNMS Smart Edu Cloud',
      master_enabled: true,
      default_rate_bdt: 0.65,
      last_test_status: 'untested',
    },
    quotas: {
      'inst-001': {
        institution_id: 'inst-001',
        sms_enabled: true,
        whatsapp_enabled: true,
        sms_total_allocated: 5000,
        sms_used: 1420,
        sms_remaining: 3580,
        whatsapp_total_allocated: 1500,
        whatsapp_used: 310,
        whatsapp_remaining: 1190,
        updated_at: d3,
        updated_by: 'Super Admin',
      },
      'inst-002': {
        institution_id: 'inst-002',
        sms_enabled: true,
        whatsapp_enabled: true,
        sms_total_allocated: 2500,
        sms_used: 640,
        sms_remaining: 1860,
        whatsapp_total_allocated: 800,
        whatsapp_used: 120,
        whatsapp_remaining: 680,
        updated_at: d2,
        updated_by: 'Super Admin',
      },
      'inst-003': {
        institution_id: 'inst-003',
        sms_enabled: true,
        whatsapp_enabled: false,
        sms_total_allocated: 1000,
        sms_used: 150,
        sms_remaining: 850,
        whatsapp_total_allocated: 300,
        whatsapp_used: 0,
        whatsapp_remaining: 300,
        updated_at: d1,
        updated_by: 'Super Admin',
      },
    },
    ledger: [
      {
        id: 'led-seed-001',
        institution_id: 'inst-001',
        channel: 'sms',
        type: 'purchase',
        quantity: 3000,
        unit_price_bdt: 0.35,
        total_price_bdt: 1050,
        note: 'প্রাথমিক বাল্ক SMS প্যাক ক্রয় (নূরানী ও হিফজ)',
        balance_after: 3000,
        performed_by: 'Super Admin',
        created_at: d1,
      },
      {
        id: 'led-seed-002',
        institution_id: 'inst-001',
        channel: 'sms',
        type: 'purchase',
        quantity: 2000,
        unit_price_bdt: 0.35,
        total_price_bdt: 700,
        note: 'ভর্তি ও পরীক্ষার ফলাফল SMS রিচার্জ',
        balance_after: 3580,
        performed_by: 'Super Admin',
        created_at: d3,
      },
      {
        id: 'led-seed-003',
        institution_id: 'inst-001',
        channel: 'whatsapp',
        type: 'purchase',
        quantity: 1500,
        unit_price_bdt: 0.65,
        total_price_bdt: 975,
        note: 'অভিভাবক WhatsApp অ্যালার্ট প্যাক',
        balance_after: 1190,
        performed_by: 'Super Admin',
        created_at: d2,
      },
      {
        id: 'led-seed-004',
        institution_id: 'inst-002',
        channel: 'sms',
        type: 'purchase',
        quantity: 2500,
        unit_price_bdt: 0.35,
        total_price_bdt: 875,
        note: 'ষাণ্মাসিক SMS প্যাক বরাদ্দ',
        balance_after: 1860,
        performed_by: 'Super Admin',
        created_at: d2,
      },
      {
        id: 'led-seed-005',
        institution_id: 'inst-002',
        channel: 'whatsapp',
        type: 'allocation',
        quantity: 800,
        unit_price_bdt: 0,
        total_price_bdt: 0,
        note: 'প্ল্যাটফর্ম স্টার্টার WhatsApp বোনাস',
        balance_after: 680,
        performed_by: 'Super Admin',
        created_at: d2,
      },
      {
        id: 'led-seed-006',
        institution_id: 'inst-003',
        channel: 'sms',
        type: 'purchase',
        quantity: 1000,
        unit_price_bdt: 0.35,
        total_price_bdt: 350,
        note: 'স্কুল হাজিরা ও ফি রিমাইন্ডার SMS প্যাক',
        balance_after: 850,
        performed_by: 'Super Admin',
        created_at: d1,
      },
      {
        id: 'led-seed-007',
        institution_id: 'inst-003',
        channel: 'whatsapp',
        type: 'allocation',
        quantity: 300,
        unit_price_bdt: 0,
        total_price_bdt: 0,
        note: 'প্রাথমিক WhatsApp ট্রায়াল কোটা',
        balance_after: 300,
        performed_by: 'Super Admin',
        created_at: d1,
      },
    ],
    updated_at: now,
    updated_by: 'System Seed',
  };
}

function loadStoreSync(): GlobalMessagingStoreData {
  const seed = buildSeedStore();
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object') {
        const loadedSms = { ...seed.sms, ...(parsed.sms || {}) };
        const loadedWa = { ...seed.whatsapp, ...(parsed.whatsapp || {}) };
        loadedSms.api_key = decryptSecretFromDisk(parsed.sms?.api_key) || seed.sms.api_key;
        loadedWa.access_token = decryptSecretFromDisk(parsed.whatsapp?.access_token) || seed.whatsapp.access_token;
        const safeQuotas: Record<string, InstitutionMessagingQuota> = { ...seed.quotas };
        if (parsed.quotas && typeof parsed.quotas === 'object' && !Array.isArray(parsed.quotas)) {
          for (const [key, val] of Object.entries(parsed.quotas)) {
            if (isValidInstitutionId(key) && val && typeof val === 'object') {
              safeQuotas[key] = val as InstitutionMessagingQuota;
            }
          }
        }
        return {
          sms: loadedSms,
          whatsapp: loadedWa,
          quotas: safeQuotas,
          ledger: Array.isArray(parsed.ledger) ? parsed.ledger : seed.ledger,
          sms_logs: Array.isArray(parsed.sms_logs) ? parsed.sms_logs : [],
          updated_at: parsed.updated_at || seed.updated_at,
          updated_by: parsed.updated_by || seed.updated_by,
        };
      }
    }
  } catch (err) {
    console.error('Error loading global_messaging_control_db.json:', err);
  }
  return { ...seed, sms_logs: [] };
}

const store: GlobalMessagingStoreData = loadStoreSync();
let hydratedFromDb = !isSqlConfigured;
let inFlightHydration: Promise<boolean> | null = null;

function snapshotStore(): GlobalMessagingStoreData {
  return JSON.parse(JSON.stringify(store));
}

function restoreStore(prev: GlobalMessagingStoreData): void {
  store.sms = prev.sms;
  store.whatsapp = prev.whatsapp;
  store.quotas = prev.quotas;
  store.ledger = prev.ledger;
  store.sms_logs = prev.sms_logs;
  store.updated_at = prev.updated_at;
  store.updated_by = prev.updated_by;
}

function buildEncryptedDiskPayload(): GlobalMessagingStoreData {
  return {
    ...store,
    sms: {
      ...store.sms,
      api_key: encryptSecretForDisk(store.sms.api_key),
    },
    whatsapp: {
      ...store.whatsapp,
      access_token: encryptSecretForDisk(store.whatsapp.access_token),
    },
    sms_logs: Array.isArray(store.sms_logs) ? store.sms_logs.slice(0, 2000) : [],
  };
}

export async function ensureMessagingControlHydrated(strict = false): Promise<boolean> {
  if (!isSqlConfigured || hydratedFromDb) return true;
  if (!inFlightHydration) {
    inFlightHydration = (async () => {
      try {
        const res = await readSqlKvJsonStrict<any>('global:messaging_control', { bypassCooldown: strict });
        if (!res.ok) {
          return false;
        }
        let synced = res.found ? res.value : null;
        let migratedFromLegacyInst = false;
        if (!synced || typeof synced !== 'object') {
          // One-time backward-compatible read from legacy inst-001 sync field
          const inst = await findInstitutionByIdExact('inst-001');
          const legacy = inst?._global_messaging_control_sync;
          if (legacy && typeof legacy === 'object') {
            synced = legacy;
            migratedFromLegacyInst = true;
          }
        }
        if (synced && typeof synced === 'object') {
          if (
            synced.updated_at &&
            (!store.updated_at || store.updated_by === 'System Seed' || synced.updated_at > store.updated_at)
          ) {
            if (synced.sms && typeof synced.sms === 'object') {
              store.sms = {
                ...store.sms,
                ...synced.sms,
                api_key: decryptSecretFromDisk(synced.sms.api_key) || store.sms.api_key,
              };
            }
            if (synced.whatsapp && typeof synced.whatsapp === 'object') {
              store.whatsapp = {
                ...store.whatsapp,
                ...synced.whatsapp,
                access_token: decryptSecretFromDisk(synced.whatsapp.access_token) || store.whatsapp.access_token,
              };
            }
            if (synced.quotas && typeof synced.quotas === 'object' && !Array.isArray(synced.quotas)) {
              for (const [key, val] of Object.entries(synced.quotas)) {
                if (isValidInstitutionId(key) && val && typeof val === 'object') {
                  store.quotas[key] = val as InstitutionMessagingQuota;
                }
              }
            }
            if (Array.isArray(synced.ledger)) {
              store.ledger = synced.ledger;
            }
            if (Array.isArray(synced.sms_logs)) {
              store.sms_logs = synced.sms_logs;
            }
            store.updated_at = String(synced.updated_at);
            store.updated_by = String(synced.updated_by || store.updated_by);
            const encrypted = buildEncryptedDiskPayload();
            await atomicWriteJsonFile(DB_FILE_PATH, encrypted);
            if (migratedFromLegacyInst) {
              await writeSqlKvJson('global:messaging_control', {
                ...encrypted,
                ledger: encrypted.ledger.slice(0, 500),
                sms_logs: (encrypted.sms_logs || []).slice(0, 500),
              });
            }
          }
        }
        hydratedFromDb = true;
        return true;
      } catch {
        return false;
      }
    })().finally(() => {
      inFlightHydration = null;
    });
  }

  const ok = await inFlightHydration;
  if (!ok && strict) {
    const err = new Error(
      'ডাটাবেজ থেকে মেসেজিং কোটা ও কনফিগারেশন লোড করা যায়নি; সুরক্ষার স্বার্থে সেভ বাতিল করা হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন। [কোড: DB_CONN_ERR]'
    ) as Error & { statusCode?: number; code?: string };
    err.statusCode = 503;
    err.code = 'DB_CONN_ERR';
    throw err;
  }
  return ok;
}

void ensureMessagingControlHydrated(false);

async function persistStore(): Promise<void> {
  const diskPayload = buildEncryptedDiskPayload();
  if (isSqlConfigured) {
    try {
      await writeSqlKvJson(
        'global:messaging_control',
        {
          ...diskPayload,
          ledger: diskPayload.ledger.slice(0, 500),
          sms_logs: (diskPayload.sms_logs || []).slice(0, 500),
        },
        { throwOnSqlError: true }
      );
    } catch (err) {
      handleSqlWriteError('messagingControl.persist', err);
    }
  }
  await atomicWriteJsonFile(DB_FILE_PATH, diskPayload);
}

export async function recordSmsDispatchLog(entry: Omit<SMSQueueItem, 'id'> & { id?: string }): Promise<SMSQueueItem> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const instId = String(entry.institution_id || 'inst-001').trim() || 'inst-001';
      const item: SMSQueueItem = {
        ...entry,
        id: entry.id || `sms-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        institution_id: instId,
      };
      if (!Array.isArray(store.sms_logs)) store.sms_logs = [];
      store.sms_logs.unshift(item);

      // Keep up to 300 logs per institution and 2000 total
      const perInstCount = new Map<string, number>();
      const pruned: SMSQueueItem[] = [];
      for (const log of store.sms_logs) {
        const key = String(log.institution_id || 'inst-001');
        const count = perInstCount.get(key) || 0;
        if (count < 300) {
          perInstCount.set(key, count + 1);
          pruned.push(log);
        }
        if (pruned.length >= 2000) break;
      }
      store.sms_logs = pruned;
      store.updated_at = new Date().toISOString();
      await persistStore();
      return item;
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export function getTenantSmsLogs(institutionId: string, limit = 200): SMSQueueItem[] {
  const instId = String(institutionId || 'inst-001').trim() || 'inst-001';
  const max = Math.min(300, Math.max(1, limit));
  return (store.sms_logs || [])
    .filter((l) => (l.institution_id || 'inst-001') === instId)
    .slice(0, max);
}

export function ensureInstitutionQuotaSync(institutionId: string): InstitutionMessagingQuota {
  const id = String(institutionId || 'inst-001').trim() || 'inst-001';
  if (!isValidInstitutionId(id)) {
    throw new Error('অবৈধ প্রতিষ্ঠানের আইডি প্রদান করা হয়েছে।');
  }
  if (!Object.prototype.hasOwnProperty.call(store.quotas, id)) {
    store.quotas[id] = {
      institution_id: id,
      sms_enabled: true,
      whatsapp_enabled: false,
      sms_total_allocated: 0,
      sms_used: 0,
      sms_remaining: 0,
      whatsapp_total_allocated: 0,
      whatsapp_used: 0,
      whatsapp_remaining: 0,
      updated_at: new Date().toISOString(),
      updated_by: 'System Init',
    };
  }
  return store.quotas[id];
}

export function calculateSmsUnits(message: string): number {
  const text = String(message || '');
  if (!text.length) return 1;
  // Non-ASCII (Bengali/Arabic/Unicode) uses UCS-2 (70 single / 67 multipart)
  const isUnicode = /[^\x00-\x7F]/.test(text);
  const singleLimit = isUnicode ? 70 : 160;
  const multiLimit = isUnicode ? 67 : 153;
  if (text.length <= singleLimit) return 1;
  return Math.max(1, Math.ceil(text.length / multiLimit));
}

export function getGlobalMessagingConfigRaw() {
  const smsApiKey = store.sms.api_key || process.env.MASTER_SMS_API_KEY || '';
  const waToken = store.whatsapp.access_token || process.env.WHATSAPP_API_TOKEN || '';
  const waPhoneId = store.whatsapp.phone_number_id || process.env.WHATSAPP_PHONE_NUMBER_ID || '';
  return {
    sms: { ...store.sms, api_key: smsApiKey },
    whatsapp: { ...store.whatsapp, access_token: waToken, phone_number_id: waPhoneId },
    updated_at: store.updated_at,
    updated_by: store.updated_by,
  };
}

export function getGlobalMessagingConfigMasked(): GlobalMessagingConfigPublic {
  const raw = getGlobalMessagingConfigRaw();
  return {
    sms: {
      provider: raw.sms.provider,
      sender_id: raw.sms.sender_id,
      api_endpoint: raw.sms.api_endpoint,
      master_enabled: Boolean(raw.sms.master_enabled),
      default_rate_bdt: Number(raw.sms.default_rate_bdt) || 0.35,
      has_api_key: Boolean(raw.sms.api_key),
      api_key_masked: maskSecret(raw.sms.api_key),
      last_tested_at: raw.sms.last_tested_at,
      last_test_status: raw.sms.last_test_status || 'untested',
      last_test_message: raw.sms.last_test_message,
    },
    whatsapp: {
      phone_number_id: raw.whatsapp.phone_number_id,
      business_account_id: raw.whatsapp.business_account_id,
      api_version: raw.whatsapp.api_version || 'v21.0',
      verified_sender_name: raw.whatsapp.verified_sender_name,
      master_enabled: Boolean(raw.whatsapp.master_enabled),
      default_rate_bdt: Number(raw.whatsapp.default_rate_bdt) || 0.65,
      has_access_token: Boolean(raw.whatsapp.access_token),
      access_token_masked: maskSecret(raw.whatsapp.access_token),
      last_tested_at: raw.whatsapp.last_tested_at,
      last_test_status: raw.whatsapp.last_test_status || 'untested',
      last_test_message: raw.whatsapp.last_test_message,
    },
    updated_at: raw.updated_at,
    updated_by: raw.updated_by,
    encryption_key_configured: isStrongEncryptionKeyConfigured(),
  } as GlobalMessagingConfigPublic;
}

export async function updateGlobalMessagingConfig(
  patch: {
    sms?: Partial<GlobalMasterSmsConfigRaw> & { clear_api_key?: boolean };
    whatsapp?: Partial<GlobalMasterWhatsAppConfigRaw> & { clear_access_token?: boolean };
  },
  actor: string
): Promise<GlobalMessagingConfigPublic> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      if (patch.sms) {
        const s = patch.sms;
        if (typeof s.provider === 'string' && s.provider.trim()) store.sms.provider = s.provider.trim().slice(0, 80);
        if (typeof s.sender_id === 'string') store.sms.sender_id = s.sender_id.trim().slice(0, 60);
        if (typeof s.api_endpoint === 'string') store.sms.api_endpoint = s.api_endpoint.trim().slice(0, 500);
        if (typeof s.master_enabled === 'boolean') store.sms.master_enabled = s.master_enabled;
        if (s.default_rate_bdt !== undefined && Number.isFinite(Number(s.default_rate_bdt))) {
          store.sms.default_rate_bdt = Math.max(0, Math.min(100, Number(s.default_rate_bdt)));
        }
        if (s.clear_api_key) {
          store.sms.api_key = '';
        } else if (typeof s.api_key === 'string' && s.api_key.trim() && !s.api_key.includes('••••')) {
          store.sms.api_key = s.api_key.trim().slice(0, 500);
        }
        if (s.last_tested_at !== undefined) store.sms.last_tested_at = s.last_tested_at;
        if (s.last_test_status !== undefined) store.sms.last_test_status = s.last_test_status;
        if (s.last_test_message !== undefined) store.sms.last_test_message = s.last_test_message;
      }
      if (patch.whatsapp) {
        const w = patch.whatsapp;
        if (typeof w.phone_number_id === 'string') store.whatsapp.phone_number_id = w.phone_number_id.trim().slice(0, 120);
        if (typeof w.business_account_id === 'string') store.whatsapp.business_account_id = w.business_account_id.trim().slice(0, 120);
        if (typeof w.api_version === 'string' && /^v\d+\.\d+$/.test(w.api_version.trim())) {
          store.whatsapp.api_version = w.api_version.trim();
        }
        if (typeof w.verified_sender_name === 'string') store.whatsapp.verified_sender_name = w.verified_sender_name.trim().slice(0, 120);
        if (typeof w.master_enabled === 'boolean') store.whatsapp.master_enabled = w.master_enabled;
        if (w.default_rate_bdt !== undefined && Number.isFinite(Number(w.default_rate_bdt))) {
          store.whatsapp.default_rate_bdt = Math.max(0, Math.min(100, Number(w.default_rate_bdt)));
        }
        if (w.clear_access_token) {
          store.whatsapp.access_token = '';
        } else if (typeof w.access_token === 'string' && w.access_token.trim() && !w.access_token.includes('••••')) {
          store.whatsapp.access_token = w.access_token.trim().slice(0, 800);
        }
        if (w.last_tested_at !== undefined) store.whatsapp.last_tested_at = w.last_tested_at;
        if (w.last_test_status !== undefined) store.whatsapp.last_test_status = w.last_test_status;
        if (w.last_test_message !== undefined) store.whatsapp.last_test_message = w.last_test_message;
      }
      store.updated_at = new Date().toISOString();
      store.updated_by = actor || 'Super Admin';
      await persistStore();
      return getGlobalMessagingConfigMasked();
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export function getAllInstitutionQuotas(institutionIds: string[]): InstitutionMessagingQuota[] {
  const uniqueIds = Array.from(
    new Set([...Object.keys(store.quotas), ...institutionIds].filter((id) => isValidInstitutionId(id)))
  );
  return uniqueIds.map((id) => ({ ...ensureInstitutionQuotaSync(id) }));
}

export function getAllMessagingLedger(limit = 300): MessagingCreditLedgerEntry[] {
  return [...store.ledger]
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, limit);
}

export function getTenantMessagingSummary(institutionId: string): TenantMessagingSummary {
  const quota = { ...ensureInstitutionQuotaSync(institutionId) };
  const raw = getGlobalMessagingConfigRaw();
  const ledger = store.ledger
    .filter((entry) => entry.institution_id === quota.institution_id)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, 150);

  return {
    quota,
    ledger,
    global_sms_enabled: Boolean(raw.sms.master_enabled),
    global_whatsapp_enabled: Boolean(raw.whatsapp.master_enabled),
    sms_configured: Boolean(raw.sms.api_key && raw.sms.api_endpoint),
    whatsapp_configured: Boolean(raw.whatsapp.access_token && raw.whatsapp.phone_number_id),
    sms_provider_label: raw.sms.provider || 'Central Master SMS',
    whatsapp_sender_label: raw.whatsapp.verified_sender_name || 'Central WhatsApp Cloud',
  };
}

export async function toggleInstitutionMessagingStatus(
  institutionId: string,
  patch: { sms_enabled?: boolean; whatsapp_enabled?: boolean },
  actor: string
): Promise<InstitutionMessagingQuota> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const quota = ensureInstitutionQuotaSync(institutionId);
      if (typeof patch.sms_enabled === 'boolean') quota.sms_enabled = patch.sms_enabled;
      if (typeof patch.whatsapp_enabled === 'boolean') quota.whatsapp_enabled = patch.whatsapp_enabled;
      const now = new Date().toISOString();
      quota.updated_at = now;
      quota.updated_by = actor || 'Super Admin';
      store.updated_at = now;
      store.updated_by = actor || 'Super Admin';
      await persistStore();
      return { ...quota };
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export async function adjustInstitutionMessagingQuota(params: {
  institution_id: string;
  channel: MessagingChannel;
  type: MessagingLedgerType;
  quantity: number;
  unit_price_bdt?: number;
  total_price_bdt?: number;
  note: string;
  actor: string;
}): Promise<{ quota: InstitutionMessagingQuota; entry: MessagingCreditLedgerEntry }> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const quota = ensureInstitutionQuotaSync(params.institution_id);
      const qty = Math.floor(Math.abs(Number(params.quantity) || 0));
      if (qty <= 0 || qty > 10_000_000) {
        throw new Error('পরিমাণ অবশ্যই ১ থেকে ১ কোটির মধ্যে পূর্ণসংখ্যা হতে হবে।');
      }

      const isDeduct = params.type === 'deduction';
      let balanceAfter = 0;
      let effectiveQty = qty;

      if (params.channel === 'sms') {
        if (isDeduct) {
          const deductAmount = Math.min(quota.sms_remaining, qty);
          if (deductAmount <= 0) {
            throw new Error('এই প্রতিষ্ঠানের অবশিষ্ট SMS ব্যালেন্স শূন্য, তাই আর কর্তন করা সম্ভব নয়।');
          }
          effectiveQty = deductAmount;
          quota.sms_remaining = Math.max(0, quota.sms_remaining - deductAmount);
          quota.sms_total_allocated = Math.max(quota.sms_used, quota.sms_total_allocated - deductAmount);
        } else {
          quota.sms_total_allocated += qty;
          quota.sms_remaining += qty;
        }
        balanceAfter = quota.sms_remaining;
      } else {
        if (isDeduct) {
          const deductAmount = Math.min(quota.whatsapp_remaining, qty);
          if (deductAmount <= 0) {
            throw new Error('এই প্রতিষ্ঠানের অবশিষ্ট WhatsApp ব্যালেন্স শূন্য, তাই আর কর্তন করা সম্ভব নয়।');
          }
          effectiveQty = deductAmount;
          quota.whatsapp_remaining = Math.max(0, quota.whatsapp_remaining - deductAmount);
          quota.whatsapp_total_allocated = Math.max(quota.whatsapp_used, quota.whatsapp_total_allocated - deductAmount);
        } else {
          quota.whatsapp_total_allocated += qty;
          quota.whatsapp_remaining += qty;
        }
        balanceAfter = quota.whatsapp_remaining;
      }

      const now = new Date().toISOString();
      quota.updated_at = now;
      quota.updated_by = params.actor || 'Super Admin';
      store.updated_at = now;
      store.updated_by = params.actor || 'Super Admin';

      const unitPrice =
        params.unit_price_bdt !== undefined && Number.isFinite(Number(params.unit_price_bdt))
          ? Math.max(0, Number(params.unit_price_bdt))
          : undefined;
      const totalPrice =
        params.total_price_bdt !== undefined && Number.isFinite(Number(params.total_price_bdt))
          ? Math.max(0, Number(params.total_price_bdt))
          : unitPrice !== undefined
          ? Number((unitPrice * effectiveQty).toFixed(2))
          : undefined;

      const entry: MessagingCreditLedgerEntry = {
        id: `mled-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        institution_id: quota.institution_id,
        channel: params.channel,
        type: params.type,
        quantity: isDeduct ? -effectiveQty : effectiveQty,
        ...(unitPrice !== undefined ? { unit_price_bdt: unitPrice } : {}),
        ...(totalPrice !== undefined ? { total_price_bdt: totalPrice } : {}),
        note: String(params.note || '').trim().slice(0, 300) || (isDeduct ? 'কোটা কর্তন' : 'ক্রেডিট বরাদ্দ'),
        balance_after: balanceAfter,
        performed_by: params.actor || 'Super Admin',
        created_at: now,
      };

      store.ledger.unshift(entry);
      if (store.ledger.length > 5000) {
        store.ledger = store.ledger.slice(0, 5000);
      }

      await persistStore();
      return { quota: { ...quota }, entry };
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export type ConsumeQuotaResult =
  | { ok: true; quota: InstitutionMessagingQuota; units_consumed: number }
  | {
      ok: false;
      status: 402 | 403;
      code: 'GLOBAL_DISABLED' | 'TENANT_DISABLED' | 'INSUFFICIENT_QUOTA';
      error: string;
      quota: InstitutionMessagingQuota;
    };

export async function checkInstitutionMessagingQuotaOnly(
  institutionId: string,
  channel: MessagingChannel,
  units = 1
): Promise<ConsumeQuotaResult> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(false);
    const quota = ensureInstitutionQuotaSync(institutionId);
    const needed = Math.max(1, Math.floor(Number(units) || 1));
    const channelBn = channel === 'sms' ? 'বাল্ক SMS' : 'WhatsApp';

    const globalEnabled = channel === 'sms' ? store.sms.master_enabled : store.whatsapp.master_enabled;
    if (!globalEnabled) {
      return {
        ok: false,
        status: 403,
        code: 'GLOBAL_DISABLED',
        error: `কেন্দ্রীয় ${channelBn} সার্ভিস বর্তমানে সুপার এডমিন কর্তৃক সাময়িকভাবে বন্ধ রয়েছে।`,
        quota: { ...quota },
      };
    }

    const tenantEnabled = channel === 'sms' ? quota.sms_enabled : quota.whatsapp_enabled;
    if (!tenantEnabled) {
      return {
        ok: false,
        status: 403,
        code: 'TENANT_DISABLED',
        error: `আপনার প্রতিষ্ঠানের জন্য ${channelBn} সার্ভিসটি সুপার এডমিন কর্তৃক বন্ধ রয়েছে। চালু করতে সুপার এডমিনের সাথে যোগাযোগ করুন।`,
        quota: { ...quota },
      };
    }

    const remaining = channel === 'sms' ? quota.sms_remaining : quota.whatsapp_remaining;
    if (remaining < needed) {
      return {
        ok: false,
        status: 402,
        code: 'INSUFFICIENT_QUOTA',
        error: `পর্যাপ্ত ${channelBn} ব্যালেন্স নেই (বাকি: ${remaining}, প্রয়োজন: ${needed})। নতুন প্যাক নিতে সুপার এডমিনের সাথে যোগাযোগ করুন।`,
        quota: { ...quota },
      };
    }

    return { ok: true, quota: { ...quota }, units_consumed: 0 };
  });
}

export async function consumeInstitutionMessagingQuotaAtomic(
  institutionId: string,
  channel: MessagingChannel,
  units = 1
): Promise<ConsumeQuotaResult> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const quota = ensureInstitutionQuotaSync(institutionId);
      const needed = Math.max(1, Math.floor(Number(units) || 1));
      const channelBn = channel === 'sms' ? 'বাল্ক SMS' : 'WhatsApp';

      const globalEnabled = channel === 'sms' ? store.sms.master_enabled : store.whatsapp.master_enabled;
      if (!globalEnabled) {
        return {
          ok: false,
          status: 403,
          code: 'GLOBAL_DISABLED',
          error: `কেন্দ্রীয় ${channelBn} সার্ভিস বর্তমানে সুপার এডমিন কর্তৃক সাময়িকভাবে বন্ধ রয়েছে।`,
          quota: { ...quota },
        };
      }

      const tenantEnabled = channel === 'sms' ? quota.sms_enabled : quota.whatsapp_enabled;
      if (!tenantEnabled) {
        return {
          ok: false,
          status: 403,
          code: 'TENANT_DISABLED',
          error: `আপনার প্রতিষ্ঠানের জন্য ${channelBn} সার্ভিসটি সুপার এডমিন কর্তৃক বন্ধ রয়েছে। চালু করতে সুপার এডমিনের সাথে যোগাযোগ করুন।`,
          quota: { ...quota },
        };
      }

      const remaining = channel === 'sms' ? quota.sms_remaining : quota.whatsapp_remaining;
      if (remaining < needed) {
        return {
          ok: false,
          status: 402,
          code: 'INSUFFICIENT_QUOTA',
          error: `পর্যাপ্ত ${channelBn} ব্যালেন্স নেই (বাকি: ${remaining}, প্রয়োজন: ${needed})। নতুন প্যাক নিতে সুপার এডমিনের সাথে যোগাযোগ করুন।`,
          quota: { ...quota },
        };
      }

      if (channel === 'sms') {
        quota.sms_remaining -= needed;
        quota.sms_used += needed;
      } else {
        quota.whatsapp_remaining -= needed;
        quota.whatsapp_used += needed;
      }
      const now = new Date().toISOString();
      quota.updated_at = now;
      store.updated_at = now;
      await persistStore();

      return { ok: true, quota: { ...quota }, units_consumed: needed };
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export async function refundInstitutionMessagingQuotaAtomic(
  institutionId: string,
  channel: MessagingChannel,
  units = 1
): Promise<InstitutionMessagingQuota> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const quota = ensureInstitutionQuotaSync(institutionId);
      const refund = Math.max(1, Math.floor(Number(units) || 1));
      if (channel === 'sms') {
        quota.sms_remaining += refund;
        quota.sms_used = Math.max(0, quota.sms_used - refund);
      } else {
        quota.whatsapp_remaining += refund;
        quota.whatsapp_used = Math.max(0, quota.whatsapp_used - refund);
      }
      const now = new Date().toISOString();
      quota.updated_at = now;
      store.updated_at = now;
      await persistStore();
      return { ...quota };
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}
