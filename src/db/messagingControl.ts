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
  MessagingPackRequest,
  SMSQueueItem,
  SmsAuthMode,
  SmsBulkMode,
  SmsDynamicProfile,
  SmsHttpMethod,
  SmsPhoneFormat,
  SmsRequestFormat,
  TenantMessagingSummary,
  WhatsAppDeliveryLog,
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

export interface GlobalMasterSmsConfigRaw extends SmsDynamicProfile {
  provider: string;
  api_key: string;
  api_key_cleared?: boolean;
  sender_id: string;
  api_endpoint: string;
  master_enabled: boolean;
  batch_mode?: 'auto' | 'one_to_one';
  default_rate_bdt: number;
  last_tested_at?: string;
  last_test_status?: 'ok' | 'error' | 'untested';
  last_test_message?: string;
}

export interface GlobalMasterWhatsAppConfigRaw {
  access_token: string;
  access_token_cleared?: boolean;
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
  pack_requests?: MessagingPackRequest[];
  sms_logs?: SMSQueueItem[];
  whatsapp_logs?: WhatsAppDeliveryLog[];
  updated_at: string;
  updated_by: string;
}

function pruneFairByInstitution<T extends { institution_id?: string }>(
  items: T[] | undefined,
  perInstCap: number,
  globalCap: number
): T[] {
  if (!Array.isArray(items) || items.length === 0) return [];
  const counts = new Map<string, number>();
  const kept: T[] = [];
  for (const item of items) {
    const key = String(item?.institution_id || 'inst-001');
    const c = counts.get(key) || 0;
    if (c < perInstCap) {
      counts.set(key, c + 1);
      kept.push(item);
      if (kept.length >= globalCap) break;
    }
  }
  return kept;
}

function maskSecret(secret: string): string {
  const clean = String(secret || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••••${clean.slice(-4)}`;
}

function isPureLegacySeedPayload(data: any): boolean {
  if (!data || typeof data !== 'object') return false;
  if (String(data.updated_by || '') !== 'System Seed') return false;
  const hasSmsLogs = Array.isArray(data.sms_logs) && data.sms_logs.length > 0;
  const hasWaLogs = Array.isArray(data.whatsapp_logs) && data.whatsapp_logs.length > 0;
  if (hasSmsLogs || hasWaLogs) return false;
  const hasSmsKey = Boolean(decryptSecretFromDisk(data.sms?.api_key));
  const hasWaToken = Boolean(decryptSecretFromDisk(data.whatsapp?.access_token));
  if (hasSmsKey || hasWaToken) return false;
  const ledger = Array.isArray(data.ledger) ? data.ledger : [];
  return ledger.every((entry: any) => String(entry?.id || '').startsWith('led-seed-'));
}

function stripLegacySeedArtifacts(target: GlobalMessagingStoreData): boolean {
  let changed = false;
  const rawLedger = Array.isArray(target.ledger) ? target.ledger : [];
  const seedTotals: Record<string, { sms: number; whatsapp: number }> = {};
  const keptLedger: MessagingCreditLedgerEntry[] = [];

  for (const entry of rawLedger) {
    if (String(entry?.id || '').startsWith('led-seed-')) {
      const instId = String(entry?.institution_id || '');
      if (instId) {
        if (!seedTotals[instId]) seedTotals[instId] = { sms: 0, whatsapp: 0 };
        const amt = Math.max(0, Number(entry?.quantity || 0));
        if (entry?.channel === 'whatsapp') seedTotals[instId].whatsapp += amt;
        else seedTotals[instId].sms += amt;
      }
      changed = true;
    } else {
      keptLedger.push(entry);
    }
  }

  if (changed) {
    target.ledger = keptLedger;
    const smsLogs = Array.isArray(target.sms_logs) ? target.sms_logs : [];
    const waLogs = Array.isArray(target.whatsapp_logs) ? target.whatsapp_logs : [];
    const hasSmsCreds = Boolean(target.sms?.api_key && target.sms?.api_endpoint);
    const hasWaCreds = Boolean(target.whatsapp?.access_token && target.whatsapp?.phone_number_id);

    for (const [instId, totals] of Object.entries(seedTotals)) {
      const q = target.quotas?.[instId];
      if (!q) continue;
      if (totals.sms > 0) {
        const hasLiveSms = smsLogs.some(
          (l) => (l.institution_id || 'inst-001') === instId && l.mode === 'live_master_api'
        );
        q.sms_total_allocated = Math.max(0, Number(q.sms_total_allocated || 0) - totals.sms);
        if (!hasLiveSms) q.sms_used = 0;
        q.sms_remaining = Math.max(0, q.sms_total_allocated - Number(q.sms_used || 0));
        if (!hasSmsCreds && q.sms_total_allocated === 0 && q.sms_used === 0) {
          q.sms_enabled = false;
        }
      }
      if (totals.whatsapp > 0) {
        const hasLiveWa = waLogs.some(
          (l) => (l.institution_id || 'inst-001') === instId && l.mode === 'live_master_api'
        );
        q.whatsapp_total_allocated = Math.max(0, Number(q.whatsapp_total_allocated || 0) - totals.whatsapp);
        if (!hasLiveWa) q.whatsapp_used = 0;
        q.whatsapp_remaining = Math.max(0, q.whatsapp_total_allocated - Number(q.whatsapp_used || 0));
        if (!hasWaCreds && q.whatsapp_total_allocated === 0 && q.whatsapp_used === 0) {
          q.whatsapp_enabled = false;
        }
      }
    }
  }

  const effectiveSmsKey = target.sms.api_key_cleared
    ? ''
    : target.sms.api_key || String(process.env.MASTER_SMS_API_KEY || '').trim();
  if (target.sms.master_enabled && (!effectiveSmsKey || !target.sms.api_endpoint)) {
    target.sms.master_enabled = false;
    changed = true;
  }

  const effectiveWaToken = target.whatsapp.access_token_cleared
    ? ''
    : target.whatsapp.access_token || String(process.env.WHATSAPP_API_TOKEN || '').trim();
  const effectiveWaPhone =
    target.whatsapp.phone_number_id || String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  if (target.whatsapp.master_enabled && (!effectiveWaToken || !effectiveWaPhone)) {
    target.whatsapp.master_enabled = false;
    changed = true;
  }

  return changed;
}

function buildSeedStore(): GlobalMessagingStoreData {
  const now = new Date().toISOString();
  const envSmsKey = String(process.env.MASTER_SMS_API_KEY || '').trim();
  const envSmsEndpoint = String(process.env.MASTER_SMS_API_ENDPOINT || '').trim();
  const envWaToken = String(process.env.WHATSAPP_API_TOKEN || '').trim();
  const envWaPhoneId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();

  return {
    sms: {
      provider: 'GreenwebBD',
      api_key: envSmsKey,
      sender_id: String(process.env.MASTER_SMS_SENDER_ID || '').trim(),
      api_endpoint: envSmsEndpoint,
      master_enabled: Boolean(envSmsKey && envSmsEndpoint),
      batch_mode: 'auto',
      default_rate_bdt: 0.35,
      last_test_status: 'untested',
    },
    whatsapp: {
      access_token: envWaToken,
      phone_number_id: envWaPhoneId,
      business_account_id: String(process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || '').trim(),
      api_version: 'v21.0',
      verified_sender_name: '',
      master_enabled: Boolean(envWaToken && envWaPhoneId),
      default_rate_bdt: 0.65,
      last_test_status: 'untested',
    },
    quotas: {},
    ledger: [],
    updated_at: now,
    updated_by: 'System Init',
  };
}

function loadStoreSync(): GlobalMessagingStoreData {
  const seed = buildSeedStore();
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE_PATH, 'utf-8'));
      if (parsed && typeof parsed === 'object' && !isPureLegacySeedPayload(parsed)) {
        const loadedSms = { ...seed.sms, ...(parsed.sms || {}) };
        const loadedWa = { ...seed.whatsapp, ...(parsed.whatsapp || {}) };
        const smsCleared = Boolean(parsed.sms?.api_key_cleared);
        const waCleared = Boolean(parsed.whatsapp?.access_token_cleared);
        loadedSms.api_key_cleared = smsCleared;
        loadedWa.access_token_cleared = waCleared;
        loadedSms.api_key = smsCleared ? '' : decryptSecretFromDisk(parsed.sms?.api_key) || seed.sms.api_key;
        loadedWa.access_token = waCleared
          ? ''
          : decryptSecretFromDisk(parsed.whatsapp?.access_token) || seed.whatsapp.access_token;
        const safeQuotas: Record<string, InstitutionMessagingQuota> = { ...seed.quotas };
        if (parsed.quotas && typeof parsed.quotas === 'object' && !Array.isArray(parsed.quotas)) {
          for (const [key, val] of Object.entries(parsed.quotas)) {
            if (isValidInstitutionId(key) && val && typeof val === 'object') {
              safeQuotas[key] = val as InstitutionMessagingQuota;
            }
          }
        }
        const loadedStore: GlobalMessagingStoreData = {
          sms: loadedSms,
          whatsapp: loadedWa,
          quotas: safeQuotas,
          ledger: Array.isArray(parsed.ledger) ? parsed.ledger : seed.ledger,
          pack_requests: Array.isArray(parsed.pack_requests) ? parsed.pack_requests : [],
          sms_logs: Array.isArray(parsed.sms_logs) ? parsed.sms_logs : [],
          whatsapp_logs: Array.isArray(parsed.whatsapp_logs) ? parsed.whatsapp_logs : [],
          updated_at: parsed.updated_at || seed.updated_at,
          updated_by: parsed.updated_by || seed.updated_by,
        };
        stripLegacySeedArtifacts(loadedStore);
        return loadedStore;
      }
    }
  } catch (err) {
    console.error('Error loading global_messaging_control_db.json:', err);
  }
  return { ...seed, pack_requests: [], sms_logs: [], whatsapp_logs: [] };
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
  store.pack_requests = prev.pack_requests;
  store.sms_logs = prev.sms_logs;
  store.whatsapp_logs = prev.whatsapp_logs;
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
    ledger: pruneFairByInstitution(store.ledger, 300, 2000),
    pack_requests: pruneFairByInstitution(store.pack_requests, 100, 1000),
    sms_logs: pruneFairByInstitution(store.sms_logs, 250, 1500),
    whatsapp_logs: pruneFairByInstitution(store.whatsapp_logs, 200, 1000),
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
          if (isPureLegacySeedPayload(synced)) {
            const encryptedClean = buildEncryptedDiskPayload();
            await writeSqlKvJson('global:messaging_control', encryptedClean).catch(() => {});
            await atomicWriteJsonFile(DB_FILE_PATH, encryptedClean).catch(() => {});
          } else if (
            synced.updated_at &&
            (!store.updated_at ||
              store.updated_by === 'System Seed' ||
              store.updated_by === 'System Init' ||
              synced.updated_at > store.updated_at)
          ) {
            if (synced.sms && typeof synced.sms === 'object') {
              const smsCleared = Boolean(synced.sms.api_key_cleared);
              store.sms = {
                ...store.sms,
                ...synced.sms,
                api_key_cleared: smsCleared,
                api_key: smsCleared ? '' : decryptSecretFromDisk(synced.sms.api_key) || store.sms.api_key,
              };
            }
            if (synced.whatsapp && typeof synced.whatsapp === 'object') {
              const waCleared = Boolean(synced.whatsapp.access_token_cleared);
              store.whatsapp = {
                ...store.whatsapp,
                ...synced.whatsapp,
                access_token_cleared: waCleared,
                access_token: waCleared
                  ? ''
                  : decryptSecretFromDisk(synced.whatsapp.access_token) || store.whatsapp.access_token,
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
            if (Array.isArray(synced.pack_requests)) {
              store.pack_requests = synced.pack_requests;
            }
            if (Array.isArray(synced.sms_logs)) {
              store.sms_logs = synced.sms_logs;
            }
            if (Array.isArray(synced.whatsapp_logs)) {
              store.whatsapp_logs = synced.whatsapp_logs;
            }
            store.updated_at = String(synced.updated_at);
            store.updated_by = String(synced.updated_by || store.updated_by);
            const cleanedSeedArtifacts = stripLegacySeedArtifacts(store);
            const encrypted = buildEncryptedDiskPayload();
            await atomicWriteJsonFile(DB_FILE_PATH, encrypted);
            if (migratedFromLegacyInst || cleanedSeedArtifacts) {
              await writeSqlKvJson('global:messaging_control', encrypted).catch(() => {});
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
      await writeSqlKvJson('global:messaging_control', diskPayload, { throwOnSqlError: true });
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

      store.sms_logs = pruneFairByInstitution(store.sms_logs, 250, 1500);
      store.updated_at = new Date().toISOString();
      await persistStore();
      return item;
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export async function recordSmsDispatchLogsBatch(
  entries: Array<Omit<SMSQueueItem, 'id'> & { id?: string }>
): Promise<SMSQueueItem[]> {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const nowBase = Date.now();
      const created: SMSQueueItem[] = entries.map((entry, idx) => {
        const instId = String(entry.institution_id || 'inst-001').trim() || 'inst-001';
        return {
          ...entry,
          id: entry.id || `sms-${nowBase}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          institution_id: instId,
        };
      });
      if (!Array.isArray(store.sms_logs)) store.sms_logs = [];
      const orderedDesc = created.slice().reverse();
      store.sms_logs = pruneFairByInstitution([...orderedDesc, ...store.sms_logs], 250, 1500);
      store.updated_at = new Date().toISOString();
      await persistStore();
      return orderedDesc;
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export function getTenantSmsLogs(institutionId: string, limit = 200): SMSQueueItem[] {
  const instId = String(institutionId || 'inst-001').trim() || 'inst-001';
  const max = Math.min(250, Math.max(1, limit));
  return (store.sms_logs || [])
    .filter((l) => (l.institution_id || 'inst-001') === instId)
    .slice(0, max);
}

export async function recordWhatsAppDispatchLog(
  entry: Omit<WhatsAppDeliveryLog, 'id'> & { id?: string }
): Promise<WhatsAppDeliveryLog> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const instId = String(entry.institution_id || 'inst-001').trim() || 'inst-001';
      const item: WhatsAppDeliveryLog = {
        ...entry,
        id: entry.id || `wa-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        institution_id: instId,
        updated_at: entry.updated_at || new Date().toISOString(),
      };
      if (!Array.isArray(store.whatsapp_logs)) store.whatsapp_logs = [];
      store.whatsapp_logs.unshift(item);
      store.whatsapp_logs = pruneFairByInstitution(store.whatsapp_logs, 200, 1000);
      store.updated_at = new Date().toISOString();
      await persistStore();
      return item;
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export async function recordWhatsAppDispatchLogsBatch(
  entries: Array<Omit<WhatsAppDeliveryLog, 'id'> & { id?: string }>
): Promise<WhatsAppDeliveryLog[]> {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const nowBase = Date.now();
      const nowIso = new Date().toISOString();
      const created: WhatsAppDeliveryLog[] = entries.map((entry, idx) => {
        const instId = String(entry.institution_id || 'inst-001').trim() || 'inst-001';
        return {
          ...entry,
          id: entry.id || `wa-${nowBase}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          institution_id: instId,
          updated_at: entry.updated_at || nowIso,
        };
      });
      if (!Array.isArray(store.whatsapp_logs)) store.whatsapp_logs = [];
      const orderedDesc = created.slice().reverse();
      store.whatsapp_logs = pruneFairByInstitution([...orderedDesc, ...store.whatsapp_logs], 200, 1000);
      store.updated_at = nowIso;
      await persistStore();
      return orderedDesc;
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export function getTenantWhatsAppLogs(institutionId: string, limit = 150): WhatsAppDeliveryLog[] {
  const instId = String(institutionId || 'inst-001').trim() || 'inst-001';
  const max = Math.min(200, Math.max(1, limit));
  return (store.whatsapp_logs || [])
    .filter((l) => (l.institution_id || 'inst-001') === instId)
    .slice(0, max);
}

export async function reconcileWhatsAppWebhookStatus(params: {
  metaMessageId: string;
  status: 'sent' | 'delivered' | 'read' | 'failed';
  errorMessage?: string;
}): Promise<{ matched: boolean; refunded: boolean; institution_id?: string }> {
  const msgId = String(params.metaMessageId || '').trim();
  if (!msgId) return { matched: false, refunded: false };

  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(false);
    const logs = Array.isArray(store.whatsapp_logs) ? store.whatsapp_logs : [];
    const target = logs.find((l) => l.meta_message_id === msgId);
    if (!target) return { matched: false, refunded: false };

    const prev = snapshotStore();
    try {
      const rank: Record<string, number> = { sandbox: 0, sent: 1, delivered: 2, read: 3, failed: 4 };
      const currRank = rank[target.status] ?? 0;
      const nextRank = rank[params.status] ?? 0;
      let refunded = false;

      if (nextRank >= currRank || params.status === 'failed') {
        target.status = params.status;
      }
      if (params.errorMessage) {
        target.error_message = String(params.errorMessage).slice(0, 240);
      }
      target.updated_at = new Date().toISOString();

      if (params.status === 'failed' && target.units_used > 0 && !target.refunded) {
        const quota = ensureInstitutionQuotaSync(target.institution_id);
        const refundUnits = Math.max(1, Math.floor(target.units_used));
        quota.whatsapp_remaining += refundUnits;
        quota.whatsapp_used = Math.max(0, quota.whatsapp_used - refundUnits);
        quota.updated_at = target.updated_at;
        target.refunded = true;
        refunded = true;
      }

      store.updated_at = target.updated_at;
      await persistStore();
      return { matched: true, refunded, institution_id: target.institution_id };
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export function ensureInstitutionQuotaSync(institutionId: string): InstitutionMessagingQuota {
  const id = String(institutionId || 'inst-001').trim() || 'inst-001';
  if (!isValidInstitutionId(id)) {
    throw new Error('অবৈধ প্রতিষ্ঠানের আইডি প্রদান করা হয়েছে।');
  }
  if (!Object.prototype.hasOwnProperty.call(store.quotas, id)) {
    store.quotas[id] = {
      institution_id: id,
      sms_enabled: false,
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
  const smsApiKey = store.sms.api_key_cleared ? '' : store.sms.api_key || process.env.MASTER_SMS_API_KEY || '';
  const waToken = store.whatsapp.access_token_cleared
    ? ''
    : store.whatsapp.access_token || process.env.WHATSAPP_API_TOKEN || '';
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
      bulk_endpoint: raw.sms.bulk_endpoint || '',
      balance_endpoint: raw.sms.balance_endpoint || '',
      http_method: raw.sms.http_method,
      request_format: raw.sms.request_format,
      auth_mode: raw.sms.auth_mode,
      auth_header_name: raw.sms.auth_header_name || '',
      auth_param_name: raw.sms.auth_param_name || '',
      to_field: raw.sms.to_field || '',
      message_field: raw.sms.message_field || '',
      sender_field: raw.sms.sender_field || '',
      phone_format: raw.sms.phone_format,
      bulk_mode: raw.sms.bulk_mode,
      payload_template: raw.sms.payload_template || '',
      extra_params: raw.sms.extra_params || '',
      success_key: raw.sms.success_key || '',
      success_value: raw.sms.success_value || '',
      master_enabled: Boolean(raw.sms.master_enabled),
      batch_mode: raw.sms.batch_mode === 'one_to_one' ? 'one_to_one' : 'auto',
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
        if (typeof s.bulk_endpoint === 'string') store.sms.bulk_endpoint = s.bulk_endpoint.trim().slice(0, 500);
        if (typeof s.balance_endpoint === 'string') store.sms.balance_endpoint = s.balance_endpoint.trim().slice(0, 500);
        if (s.http_method === 'POST' || s.http_method === 'GET') store.sms.http_method = s.http_method as SmsHttpMethod;
        if (s.request_format === 'json' || s.request_format === 'form' || s.request_format === 'query') {
          store.sms.request_format = s.request_format as SmsRequestFormat;
        }
        if (s.auth_mode === 'bearer' || s.auth_mode === 'header' || s.auth_mode === 'body' || s.auth_mode === 'query') {
          store.sms.auth_mode = s.auth_mode as SmsAuthMode;
        }
        if (typeof s.auth_header_name === 'string') store.sms.auth_header_name = s.auth_header_name.trim().slice(0, 64);
        if (typeof s.auth_param_name === 'string') store.sms.auth_param_name = s.auth_param_name.trim().slice(0, 64);
        if (typeof s.to_field === 'string') store.sms.to_field = s.to_field.trim().slice(0, 64);
        if (typeof s.message_field === 'string') store.sms.message_field = s.message_field.trim().slice(0, 64);
        if (typeof s.sender_field === 'string') store.sms.sender_field = s.sender_field.trim().slice(0, 64);
        if (s.phone_format === '880' || s.phone_format === '01' || s.phone_format === '+880') {
          store.sms.phone_format = s.phone_format as SmsPhoneFormat;
        }
        if (
          s.bulk_mode === 'none' ||
          s.bulk_mode === 'comma' ||
          s.bulk_mode === 'plus' ||
          s.bulk_mode === 'json_array' ||
          s.bulk_mode === 'json_messages'
        ) {
          store.sms.bulk_mode = s.bulk_mode as SmsBulkMode;
        }
        if (typeof s.payload_template === 'string') store.sms.payload_template = s.payload_template.trim().slice(0, 2000);
        if (typeof s.extra_params === 'string') store.sms.extra_params = s.extra_params.trim().slice(0, 1000);
        if (typeof s.success_key === 'string') store.sms.success_key = s.success_key.trim().slice(0, 80);
        if (typeof s.success_value === 'string') store.sms.success_value = s.success_value.trim().slice(0, 80);
        if (typeof s.master_enabled === 'boolean') store.sms.master_enabled = s.master_enabled;
        if (s.batch_mode === 'auto' || s.batch_mode === 'one_to_one') {
          store.sms.batch_mode = s.batch_mode;
        }
        if (s.default_rate_bdt !== undefined && Number.isFinite(Number(s.default_rate_bdt))) {
          store.sms.default_rate_bdt = Math.max(0, Math.min(100, Number(s.default_rate_bdt)));
        }
        if (s.clear_api_key) {
          store.sms.api_key = '';
          store.sms.api_key_cleared = true;
        } else if (typeof s.api_key === 'string' && s.api_key.trim() && !s.api_key.includes('••••')) {
          store.sms.api_key = s.api_key.trim().slice(0, 500);
          store.sms.api_key_cleared = false;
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
          store.whatsapp.access_token_cleared = true;
        } else if (typeof w.access_token === 'string' && w.access_token.trim() && !w.access_token.includes('••••')) {
          store.whatsapp.access_token = w.access_token.trim().slice(0, 800);
          store.whatsapp.access_token_cleared = false;
        }
        if (w.last_tested_at !== undefined) store.whatsapp.last_tested_at = w.last_tested_at;
        if (w.last_test_status !== undefined) store.whatsapp.last_test_status = w.last_test_status;
        if (w.last_test_message !== undefined) store.whatsapp.last_test_message = w.last_test_message;
      }
      const effectiveSmsKey = store.sms.api_key_cleared
        ? ''
        : store.sms.api_key || String(process.env.MASTER_SMS_API_KEY || '').trim();
      if (!effectiveSmsKey || !store.sms.api_endpoint) {
        store.sms.master_enabled = false;
      }
      const effectiveWaToken = store.whatsapp.access_token_cleared
        ? ''
        : store.whatsapp.access_token || String(process.env.WHATSAPP_API_TOKEN || '').trim();
      const effectiveWaPhone =
        store.whatsapp.phone_number_id || String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
      if (!effectiveWaToken || !effectiveWaPhone) {
        store.whatsapp.master_enabled = false;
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

export function getAllMessagingLedger(limit = 500): MessagingCreditLedgerEntry[] {
  const safeLimit = Math.min(2000, Math.max(1, Math.floor(Number(limit) || 500)));
  return [...store.ledger]
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, safeLimit);
}

export function getAllMessagingPackRequests(limit = 300): MessagingPackRequest[] {
  const safeLimit = Math.min(1000, Math.max(1, Math.floor(Number(limit) || 300)));
  return [...(store.pack_requests || [])]
    .sort((a, b) => (b.requested_at || '').localeCompare(a.requested_at || ''))
    .slice(0, safeLimit);
}

export function getTenantMessagingPackRequests(institutionId: string, limit = 100): MessagingPackRequest[] {
  const instId = String(institutionId || '').trim();
  if (!isValidInstitutionId(instId)) return [];
  const safeLimit = Math.min(100, Math.max(1, Math.floor(Number(limit) || 100)));
  return (store.pack_requests || [])
    .filter((r) => r.institution_id === instId)
    .sort((a, b) => (b.requested_at || '').localeCompare(a.requested_at || ''))
    .slice(0, safeLimit);
}

export function getTenantMessagingSummary(institutionId: string): TenantMessagingSummary {
  const quota = { ...ensureInstitutionQuotaSync(institutionId) };
  const raw = getGlobalMessagingConfigRaw();
  const ledger = store.ledger
    .filter((entry) => entry.institution_id === quota.institution_id)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))
    .slice(0, 150);
  const packRequests = getTenantMessagingPackRequests(quota.institution_id, 100);

  return {
    quota,
    ledger,
    pack_requests: packRequests,
    sms_default_rate_bdt: Number.isFinite(Number(raw.sms.default_rate_bdt)) ? Number(raw.sms.default_rate_bdt) : 0.35,
    whatsapp_default_rate_bdt: Number.isFinite(Number(raw.whatsapp.default_rate_bdt)) ? Number(raw.whatsapp.default_rate_bdt) : 0.65,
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
  auto_enable?: boolean;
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
          if (params.auto_enable) {
            quota.sms_enabled = true;
          }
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
          if (params.auto_enable) {
            quota.whatsapp_enabled = true;
          }
        }
        balanceAfter = quota.whatsapp_remaining;
      }

      const now = new Date().toISOString();
      quota.updated_at = now;
      quota.updated_by = params.actor || 'Super Admin';
      store.updated_at = now;
      store.updated_by = params.actor || 'Super Admin';

      let unitPrice: number | undefined;
      let totalPrice: number | undefined;
      if (params.type === 'purchase') {
        const fallbackRate =
          params.channel === 'sms'
            ? Number.isFinite(Number(store.sms.default_rate_bdt))
              ? Number(store.sms.default_rate_bdt)
              : 0.35
            : Number.isFinite(Number(store.whatsapp.default_rate_bdt))
            ? Number(store.whatsapp.default_rate_bdt)
            : 0.65;
        const rawRate = params.unit_price_bdt !== undefined ? Number(params.unit_price_bdt) : fallbackRate;
        if (!Number.isFinite(rawRate) || rawRate < 0 || rawRate > 100) {
          throw new Error('প্রতি মেসেজের দর অবশ্যই ০ থেকে ১০০ টাকার মধ্যে হতে হবে।');
        }
        unitPrice = Number(rawRate.toFixed(4));
        totalPrice = Number((unitPrice * effectiveQty).toFixed(2));
      }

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

export async function createMessagingPackRequest(params: {
  institution_id: string;
  institution_name?: string;
  channel: MessagingChannel;
  quantity: number;
  payment_method: string;
  trx_id: string;
  sender_number?: string;
  note?: string;
  requested_by: string;
}): Promise<MessagingPackRequest> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const instId = String(params.institution_id || '').trim();
      if (!isValidInstitutionId(instId)) {
        throw new Error('বৈধ প্রতিষ্ঠানের আইডি পাওয়া যায়নি।');
      }
      const qty = Math.floor(Number(params.quantity) || 0);
      if (qty < 10 || qty > 10_000_000) {
        throw new Error('প্যাকের পরিমাণ অবশ্যই ১০ থেকে ১,০০,০০,০০০ এর মধ্যে হতে হবে।');
      }
      const trxId = String(params.trx_id || '').trim().slice(0, 80);
      if (trxId.length < 3) {
        throw new Error('পেমেন্টের বৈধ ট্রানজেকশন আইডি (TrxID / রেফারেন্স) প্রদান করুন।');
      }
      if (!Array.isArray(store.pack_requests)) store.pack_requests = [];

      const pendingCount = store.pack_requests.filter(
        (r) => r.institution_id === instId && r.status === 'pending'
      ).length;
      if (pendingCount >= 5) {
        throw new Error('ইতিমধ্যে ৫টি প্যাক রিকোয়েস্ট অপেক্ষমাণ রয়েছে। অনুমোদনের পর নতুন রিকোয়েস্ট পাঠান।');
      }

      const methodLower = String(params.payment_method || '').trim().toLowerCase();
      const duplicateTrx = store.pack_requests.find(
        (r) =>
          r.status !== 'rejected' &&
          r.trx_id.toLowerCase() === trxId.toLowerCase() &&
          r.payment_method.toLowerCase() === methodLower &&
          (methodLower !== 'cash' || r.institution_id === instId)
      );
      if (duplicateTrx) {
        throw new Error('এই ট্রানজেকশন আইডি (TrxID) দিয়ে ইতিমধ্যে একটি রিকোয়েস্ট জমা দেওয়া হয়েছে।');
      }

      const rawRate =
        params.channel === 'sms'
          ? Number.isFinite(Number(store.sms.default_rate_bdt))
            ? Number(store.sms.default_rate_bdt)
            : 0.35
          : Number.isFinite(Number(store.whatsapp.default_rate_bdt))
          ? Number(store.whatsapp.default_rate_bdt)
          : 0.65;
      const unitPrice = Number(Math.max(0, rawRate).toFixed(4));
      const totalPrice = Number((unitPrice * qty).toFixed(2));
      const now = new Date().toISOString();

      const requestItem: MessagingPackRequest = {
        id: `mreq-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        institution_id: instId,
        institution_name: String(params.institution_name || '').trim().slice(0, 140) || undefined,
        channel: params.channel,
        quantity: qty,
        unit_price_bdt: unitPrice,
        total_price_bdt: totalPrice,
        payment_method: String(params.payment_method || 'bKash').trim().slice(0, 40) || 'bKash',
        trx_id: trxId,
        sender_number: String(params.sender_number || '').trim().slice(0, 30) || undefined,
        note: String(params.note || '').trim().slice(0, 260) || undefined,
        status: 'pending',
        requested_by: String(params.requested_by || 'Institution Admin').trim().slice(0, 100),
        requested_at: now,
      };

      store.pack_requests.unshift(requestItem);
      store.pack_requests = pruneFairByInstitution(store.pack_requests, 100, 1000);
      store.updated_at = now;
      await persistStore();
      return { ...requestItem };
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export async function approveMessagingPackRequest(params: {
  request_id: string;
  unit_price_bdt?: number;
  auto_enable?: boolean;
  review_note?: string;
  actor: string;
}): Promise<{
  request: MessagingPackRequest;
  quota: InstitutionMessagingQuota;
  entry: MessagingCreditLedgerEntry;
}> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const reqId = String(params.request_id || '').trim();
      const list = Array.isArray(store.pack_requests) ? store.pack_requests : [];
      const target = list.find((r) => r.id === reqId);
      if (!target) {
        const err = new Error('প্যাক রিকোয়েস্টটি পাওয়া যায়নি।') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }
      if (target.status !== 'pending') {
        const err = new Error('এই রিকোয়েস্টটি ইতিমধ্যে প্রক্রিয়াকরণ করা হয়েছে।') as Error & { statusCode?: number };
        err.statusCode = 409;
        throw err;
      }

      const rawRate =
        params.unit_price_bdt !== undefined ? Number(params.unit_price_bdt) : Number(target.unit_price_bdt);
      if (!Number.isFinite(rawRate) || rawRate < 0 || rawRate > 100) {
        throw new Error('প্রতি মেসেজের দর অবশ্যই ০ থেকে ১০০ টাকার মধ্যে হতে হবে।');
      }
      const unitPrice = Number(rawRate.toFixed(4));
      const totalPrice = Number((unitPrice * target.quantity).toFixed(2));
      const quota = ensureInstitutionQuotaSync(target.institution_id);
      const shouldAutoEnable = params.auto_enable !== false;

      let balanceAfter = 0;
      if (target.channel === 'sms') {
        quota.sms_total_allocated += target.quantity;
        quota.sms_remaining += target.quantity;
        if (shouldAutoEnable) quota.sms_enabled = true;
        balanceAfter = quota.sms_remaining;
      } else {
        quota.whatsapp_total_allocated += target.quantity;
        quota.whatsapp_remaining += target.quantity;
        if (shouldAutoEnable) quota.whatsapp_enabled = true;
        balanceAfter = quota.whatsapp_remaining;
      }

      const now = new Date().toISOString();
      const actorName = String(params.actor || 'Super Admin').trim().slice(0, 100);
      quota.updated_at = now;
      quota.updated_by = actorName;

      const reviewNote = String(params.review_note || '').trim().slice(0, 220);
      const ledgerNote = [
        `${target.payment_method} TrxID: ${target.trx_id}`,
        target.sender_number ? `প্রেরক: ${target.sender_number}` : '',
        reviewNote || target.note || `${target.channel === 'sms' ? 'SMS' : 'WhatsApp'} প্যাক অনুমোদন`,
      ]
        .filter(Boolean)
        .join(' • ')
        .slice(0, 300);

      const entry: MessagingCreditLedgerEntry = {
        id: `mled-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        institution_id: quota.institution_id,
        channel: target.channel,
        type: 'purchase',
        quantity: target.quantity,
        unit_price_bdt: unitPrice,
        total_price_bdt: totalPrice,
        note: ledgerNote,
        balance_after: balanceAfter,
        performed_by: actorName,
        created_at: now,
      };

      store.ledger.unshift(entry);
      if (store.ledger.length > 5000) {
        store.ledger = store.ledger.slice(0, 5000);
      }

      target.unit_price_bdt = unitPrice;
      target.total_price_bdt = totalPrice;
      target.status = 'approved';
      target.reviewed_by = actorName;
      target.reviewed_at = now;
      target.review_note = reviewNote || 'অনুমোদিত ও ক্রেডিট যুক্ত হয়েছে';
      target.ledger_entry_id = entry.id;

      store.updated_at = now;
      store.updated_by = actorName;
      await persistStore();
      return { request: { ...target }, quota: { ...quota }, entry };
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}

export async function rejectMessagingPackRequest(params: {
  request_id: string;
  review_note?: string;
  actor: string;
}): Promise<MessagingPackRequest> {
  return withKeyLock(LOCK_KEY, async () => {
    await ensureMessagingControlHydrated(true);
    const prev = snapshotStore();
    try {
      const reqId = String(params.request_id || '').trim();
      const list = Array.isArray(store.pack_requests) ? store.pack_requests : [];
      const target = list.find((r) => r.id === reqId);
      if (!target) {
        const err = new Error('প্যাক রিকোয়েস্টটি পাওয়া যায়নি।') as Error & { statusCode?: number };
        err.statusCode = 404;
        throw err;
      }
      if (target.status !== 'pending') {
        const err = new Error('এই রিকোয়েস্টটি ইতিমধ্যে প্রক্রিয়াকরণ করা হয়েছে।') as Error & { statusCode?: number };
        err.statusCode = 409;
        throw err;
      }

      const now = new Date().toISOString();
      const actorName = String(params.actor || 'Super Admin').trim().slice(0, 100);
      target.status = 'rejected';
      target.reviewed_by = actorName;
      target.reviewed_at = now;
      target.review_note = String(params.review_note || '').trim().slice(0, 240) || 'পেমেন্ট যাচাই করা যায়নি';
      store.updated_at = now;
      store.updated_by = actorName;
      await persistStore();
      return { ...target };
    } catch (err) {
      restoreStore(prev);
      throw err;
    }
  });
}
