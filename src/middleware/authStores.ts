import fs from 'fs';
import path from 'path';
import { hashPassword } from '../utils/securityCrypto.ts';
import { ensureKvTableReady, readSqlKvJson, writeSqlKvJson } from '../db/kvSqlBridge.ts';

const CUSTOM_PASSWORDS_FILE_PATH = path.resolve(process.cwd(), 'data', 'custom_user_passwords.json');
const CUSTOM_USERS_REGISTRY_FILE_PATH = path.resolve(process.cwd(), 'data', 'custom_users_registry.json');
const REVOKED_SESSIONS_FILE_PATH = path.resolve(process.cwd(), 'data', 'revoked_sessions.json');
const REVOKED_BEFORE_FILE_PATH = path.resolve(process.cwd(), 'data', 'revoked_before.json');
const DELETED_ACCOUNTS_FILE_PATH = path.resolve(process.cwd(), 'data', 'deleted_accounts.json');

export interface RegisteredCustomUserRecord {
  id: string;
  name?: string;
  username?: string;
  email?: string;
  mobile?: string;
  status?: string;
  role: string;
  roles: string[];
  institution_id: string;
}

export interface PersistedActiveSessionRecord {
  sessionId: string;
  uid: string;
  name: string;
  role: string;
  roles: string[];
  institution_id: string;
  is_super_admin: boolean;
  issuedAt: number;
  expiresAt: number;
  tokenHash?: string;
}

const MAX_SQL_PERSISTED_SESSIONS = 5000;
let activeSessionsSqlQueue: Promise<void> = Promise.resolve();

/**
 * Persists active server sessions (storing only one-way SHA-256 token digests, never raw tokens or secrets)
 * to PostgreSQL app_kv_store so authenticated users seamlessly survive container restarts and cold starts.
 */
export async function savePersistedActiveSessionsToSqlAsync(
  map: Map<string, PersistedActiveSessionRecord>
): Promise<void> {
  const now = Date.now();
  const entries: Array<[string, PersistedActiveSessionRecord]> = [];
  for (const [sid, rec] of map.entries()) {
    if (
      rec &&
      typeof rec.tokenHash === 'string' &&
      /^[a-f0-9]{64}$/i.test(rec.tokenHash) &&
      typeof rec.expiresAt === 'number' &&
      rec.expiresAt > now
    ) {
      entries.push([sid, rec]);
    }
  }
  const trimmed =
    entries.length > MAX_SQL_PERSISTED_SESSIONS
      ? entries.slice(entries.length - MAX_SQL_PERSISTED_SESSIONS)
      : entries;
  const obj: Record<string, PersistedActiveSessionRecord> = {};
  for (const [sid, rec] of trimmed) {
    obj[sid] = rec;
  }

  const nextTask = activeSessionsSqlQueue
    .catch(() => {})
    .then(async () => {
      await writeSqlKvJson('auth:active_sessions', obj);
    });
  activeSessionsSqlQueue = nextTask;
  await nextTask;
}

const fileWriteQueues = new Map<string, Promise<void>>();

export async function atomicWriteJsonFile(filePath: string, data: any): Promise<void> {
  const serializedPayload = JSON.stringify(data, null, 2);
  const previousTask = fileWriteQueues.get(filePath) || Promise.resolve();
  const nextTask = previousTask
    .catch(() => {})
    .then(async () => {
      try {
        const dir = path.dirname(filePath);
        await fs.promises.mkdir(dir, { recursive: true });
        const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 7)}.tmp`;
        await fs.promises.writeFile(tmpPath, serializedPayload, 'utf-8');
        await fs.promises.rename(tmpPath, filePath);
      } catch (err) {
        console.error(`Error writing ${path.basename(filePath)}:`, err);
      }
    });
  fileWriteQueues.set(filePath, nextTask);
  await nextTask;
}

export function loadPersistedCustomPasswordsSync(): Map<string, string> {
  const map = new Map<string, string>();
  try {
    if (fs.existsSync(CUSTOM_PASSWORDS_FILE_PATH)) {
      const raw = fs.readFileSync(CUSTOM_PASSWORDS_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (typeof v === 'string' && v.trim()) {
            map.set(k, v.trim());
          }
        }
      }
    }
  } catch (err) {
    console.error('Error loading custom_user_passwords.json:', err);
  }
  return map;
}

export async function savePersistedCustomPasswordsAsync(map: Map<string, string>): Promise<void> {
  const obj: Record<string, string> = {};
  for (const [k, v] of map.entries()) {
    obj[k] = v;
  }
  await Promise.all([
    atomicWriteJsonFile(CUSTOM_PASSWORDS_FILE_PATH, obj),
    writeSqlKvJson('auth:custom_user_passwords', obj),
  ]);
}

export function loadPersistedCustomUsersRegistrySync(): Map<string, RegisteredCustomUserRecord> {
  const map = new Map<string, RegisteredCustomUserRecord>();
  try {
    if (fs.existsSync(CUSTOM_USERS_REGISTRY_FILE_PATH)) {
      const raw = fs.readFileSync(CUSTOM_USERS_REGISTRY_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (v && typeof v === 'object' && (v as any).role) {
            const rec = v as RegisteredCustomUserRecord;
            const instPrefix = rec.institution_id ? String(rec.institution_id).trim() : 'inst-001';
            const scopedKey = k.includes('::') ? k : `${instPrefix}::${k}`;
            map.set(scopedKey, rec);
          }
        }
      }
    }
  } catch (err) {
    console.error('Error loading custom_users_registry.json:', err);
  }
  return map;
}

export async function savePersistedCustomUsersRegistryAsync(
  map: Map<string, RegisteredCustomUserRecord>
): Promise<void> {
  const obj: Record<string, RegisteredCustomUserRecord> = {};
  for (const [k, v] of map.entries()) {
    obj[k] = v;
  }
  await Promise.all([
    atomicWriteJsonFile(CUSTOM_USERS_REGISTRY_FILE_PATH, obj),
    writeSqlKvJson('auth:custom_users_registry', obj),
  ]);
}

export function loadPersistedRevokedSessionsSync(): Map<string, number> {
  const map = new Map<string, number>();
  const now = Date.now();
  try {
    if (fs.existsSync(REVOKED_SESSIONS_FILE_PATH)) {
      const raw = fs.readFileSync(REVOKED_SESSIONS_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [sid, exp] of Object.entries(parsed)) {
          if (typeof exp === 'number' && exp > now) {
            map.set(sid, exp);
          }
        }
      }
    }
  } catch (err) {
    console.error('Error loading revoked_sessions.json:', err);
  }
  return map;
}

export async function savePersistedRevokedSessionsAsync(map: Map<string, number>): Promise<void> {
  const now = Date.now();
  const obj: Record<string, number> = {};
  for (const [sid, exp] of map.entries()) {
    if (exp > now) {
      obj[sid] = exp;
    }
  }
  await Promise.all([
    atomicWriteJsonFile(REVOKED_SESSIONS_FILE_PATH, obj),
    writeSqlKvJson('auth:revoked_sessions', obj),
  ]);
}

const REVOKED_BEFORE_RETENTION_MS = 31 * 24 * 60 * 60 * 1000; // 31 days (> 30-day max portal session TTL)

export function loadPersistedRevokedBeforeSync(): Map<string, number> {
  const map = new Map<string, number>();
  const cutoff = Date.now() - REVOKED_BEFORE_RETENTION_MS;
  try {
    if (fs.existsSync(REVOKED_BEFORE_FILE_PATH)) {
      const raw = fs.readFileSync(REVOKED_BEFORE_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [key, ts] of Object.entries(parsed)) {
          if (typeof ts === 'number' && ts > cutoff) {
            map.set(key, ts);
          }
        }
      }
    }
  } catch (err) {
    console.error('Error loading revoked_before.json:', err);
  }
  return map;
}

export async function savePersistedRevokedBeforeAsync(map: Map<string, number>): Promise<void> {
  const cutoff = Date.now() - REVOKED_BEFORE_RETENTION_MS;
  const obj: Record<string, number> = {};
  for (const [key, ts] of map.entries()) {
    if (ts > cutoff) {
      obj[key] = ts;
    }
  }
  await Promise.all([
    atomicWriteJsonFile(REVOKED_BEFORE_FILE_PATH, obj),
    writeSqlKvJson('auth:revoked_before', obj),
  ]);
}

export function loadPersistedDeletedAccountsSync(): Set<string> {
  const set = new Set<string>();
  try {
    if (fs.existsSync(DELETED_ACCOUNTS_FILE_PATH)) {
      const raw = fs.readFileSync(DELETED_ACCOUNTS_FILE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const clean = String(item || '').trim().toLowerCase();
          if (clean) set.add(clean);
        }
      }
    }
  } catch (err) {
    console.error('Error loading deleted_accounts.json:', err);
  }
  return set;
}

export async function savePersistedDeletedAccountsAsync(set: Set<string>): Promise<void> {
  const arr = Array.from(set.values());
  await Promise.all([
    atomicWriteJsonFile(DELETED_ACCOUNTS_FILE_PATH, arr),
    writeSqlKvJson('auth:deleted_accounts', arr),
  ]);
}

/**
 * Hydrates in-memory auth stores from PostgreSQL app_kv_store on startup when SQL is configured,
 * ensuring password changes, custom users, and session revocations survive stateless container restarts.
 */
export async function hydrateAuthStoresFromSql(targets: {
  customPasswords: Map<string, string>;
  customUsersRegistry: Map<string, RegisteredCustomUserRecord>;
  revokedSessions: Map<string, number>;
  revokedBefore: Map<string, number>;
  deletedAccounts: Set<string>;
  activeSessions?: Map<string, PersistedActiveSessionRecord>;
}): Promise<boolean> {
  try {
    const kvReady = await ensureKvTableReady();
    if (!kvReady) return false;
    const [passwords, users, revoked, revokedBefore, deleted, activeSessions] = await Promise.all([
      readSqlKvJson<Record<string, string>>('auth:custom_user_passwords'),
      readSqlKvJson<Record<string, RegisteredCustomUserRecord>>('auth:custom_users_registry'),
      readSqlKvJson<Record<string, number>>('auth:revoked_sessions'),
      readSqlKvJson<Record<string, number>>('auth:revoked_before'),
      readSqlKvJson<string[]>('auth:deleted_accounts'),
      targets.activeSessions
        ? readSqlKvJson<Record<string, PersistedActiveSessionRecord>>('auth:active_sessions')
        : Promise.resolve(null),
    ]);

    if (passwords && typeof passwords === 'object') {
      for (const [k, v] of Object.entries(passwords)) {
        if (typeof v === 'string' && v.trim() && !targets.customPasswords.has(k)) {
          targets.customPasswords.set(k, v.trim());
        }
      }
    }
    if (users && typeof users === 'object') {
      for (const [k, v] of Object.entries(users)) {
        if (v && typeof v === 'object' && (v as any).role && !targets.customUsersRegistry.has(k)) {
          targets.customUsersRegistry.set(k, v);
        }
      }
    }
    const now = Date.now();
    if (revoked && typeof revoked === 'object') {
      for (const [sid, exp] of Object.entries(revoked)) {
        if (typeof exp === 'number' && exp > now) {
          targets.revokedSessions.set(sid, exp);
        }
      }
    }
    const cutoff = now - REVOKED_BEFORE_RETENTION_MS;
    if (revokedBefore && typeof revokedBefore === 'object') {
      for (const [k, ts] of Object.entries(revokedBefore)) {
        if (typeof ts === 'number' && ts > cutoff) {
          const cur = targets.revokedBefore.get(k) || 0;
          if (ts > cur) targets.revokedBefore.set(k, ts);
        }
      }
    }
    if (Array.isArray(deleted)) {
      for (const item of deleted) {
        const clean = String(item || '').trim().toLowerCase();
        if (clean) targets.deletedAccounts.add(clean);
      }
    }
    if (targets.activeSessions && activeSessions && typeof activeSessions === 'object') {
      for (const [sid, rawRec] of Object.entries(activeSessions as Record<string, PersistedActiveSessionRecord>)) {
        const rec = rawRec as PersistedActiveSessionRecord | null;
        if (
          rec &&
          typeof rec === 'object' &&
          rec.sessionId === sid &&
          typeof rec.uid === 'string' &&
          typeof rec.role === 'string' &&
          typeof rec.tokenHash === 'string' &&
          /^[a-f0-9]{64}$/i.test(rec.tokenHash) &&
          typeof rec.expiresAt === 'number' &&
          rec.expiresAt > now &&
          !targets.revokedSessions.has(sid) &&
          !targets.activeSessions.has(sid)
        ) {
          targets.activeSessions.set(sid, rec);
        }
      }
    }
    return true;
  } catch {
    // Non-fatal when SQL is not configured
    return false;
  }
}

export const SEED_DEFAULT_PASSWORD_HASH = hashPassword('123456');
export const SEED_ADMIN_ALT_HASH = hashPassword('admin');

export function isDemoSeedLoginEnabled(): boolean {
  const raw = String(process.env.ALLOW_DEMO_SEED_LOGIN || '').trim().toLowerCase();
  if (raw === 'false' || raw === '0') return false;
  if (raw === 'true' || raw === '1') return true;
  return process.env.NODE_ENV !== 'production';
}

export const SYSTEM_ACCOUNT_DIRECTORY: Record<
  string,
  { canonicalId: string; role: string; institution_id: string; defaultSecrets: string[] }
> = {
  'admin': { canonicalId: 'usr-admin-01', role: 'super_admin', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, SEED_ADMIN_ALT_HASH, hashPassword('01700000000')] },
  'usr-admin-01': { canonicalId: 'usr-admin-01', role: 'super_admin', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, SEED_ADMIN_ALT_HASH, hashPassword('01700000000')] },
  'admin@cdhnms.edu.bd': { canonicalId: 'usr-admin-01', role: 'super_admin', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, SEED_ADMIN_ALT_HASH, hashPassword('01700000000')] },
  'shafaet1111@gmail.com': { canonicalId: 'usr-admin-01', role: 'super_admin', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, SEED_ADMIN_ALT_HASH, hashPassword('01700000000')] },
  'usr-admin-01-inst': { canonicalId: 'usr-admin-01-inst', role: 'institution_admin', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01712345678')] },
  'admin_cdhnms': { canonicalId: 'usr-admin-01-inst', role: 'institution_admin', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01712345678')] },
  'admin.inst@cdhnms.edu.bd': { canonicalId: 'usr-admin-01-inst', role: 'institution_admin', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01712345678')] },
  'usr-acct-01': { canonicalId: 'usr-acct-01', role: 'accountant', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01822334401')] },
  'accountant': { canonicalId: 'usr-acct-01', role: 'accountant', institution_id: 'inst-001', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01822334401')] },
  'usr-admin-02': { canonicalId: 'usr-admin-02', role: 'principal', institution_id: 'inst-002', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01718990011')] },
  'admin_duqma': { canonicalId: 'usr-admin-02', role: 'principal', institution_id: 'inst-002', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01718990011')] },
  'usr-acct-02': { canonicalId: 'usr-acct-02', role: 'accountant', institution_id: 'inst-002', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01718990022')] },
  'accountant_duqma': { canonicalId: 'usr-acct-02', role: 'accountant', institution_id: 'inst-002', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01718990022')] },
  'usr-admin-03': { canonicalId: 'usr-admin-03', role: 'institution_admin', institution_id: 'inst-003', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01715889900'), hashPassword('01819223344')] },
  'admin_alhera': { canonicalId: 'usr-admin-03', role: 'institution_admin', institution_id: 'inst-003', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01715889900'), hashPassword('01819223344')] },
  'usr-acct-03': { canonicalId: 'usr-acct-03', role: 'accountant', institution_id: 'inst-003', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01715889922')] },
  'accountant_alhera': { canonicalId: 'usr-acct-03', role: 'accountant', institution_id: 'inst-003', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01715889922')] },
  'usr-admin-04': { canonicalId: 'usr-admin-04', role: 'principal', institution_id: 'inst-004', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01911556677')] },
  'admin_likg': { canonicalId: 'usr-admin-04', role: 'principal', institution_id: 'inst-004', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01911556677')] },
  'usr-acct-04': { canonicalId: 'usr-acct-04', role: 'accountant', institution_id: 'inst-004', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01911556688')] },
  'accountant_likg': { canonicalId: 'usr-acct-04', role: 'accountant', institution_id: 'inst-004', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01911556688')] },
  'usr-admin-05': { canonicalId: 'usr-admin-05', role: 'principal', institution_id: 'inst-005', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01612889900')] },
  'admin_cmpti': { canonicalId: 'usr-admin-05', role: 'principal', institution_id: 'inst-005', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01612889900')] },
  'usr-acct-05': { canonicalId: 'usr-acct-05', role: 'accountant', institution_id: 'inst-005', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01612889911')] },
  'accountant_cmpti': { canonicalId: 'usr-acct-05', role: 'accountant', institution_id: 'inst-005', defaultSecrets: [SEED_DEFAULT_PASSWORD_HASH, hashPassword('01612889911')] },
};

export function getSystemAccountAliases(identifier: string): string[] {
  const clean = String(identifier || '').trim();
  if (!clean) return [];
  const entry = SYSTEM_ACCOUNT_DIRECTORY[clean] || SYSTEM_ACCOUNT_DIRECTORY[clean.toLowerCase()];
  if (!entry) return [];
  return Object.entries(SYSTEM_ACCOUNT_DIRECTORY)
    .filter(([, meta]) => meta.canonicalId === entry.canonicalId && meta.institution_id === entry.institution_id)
    .map(([alias]) => alias);
}

export const ALLOWED_SYSTEM_ROLES = new Set<string>([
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
  'teacher',
  'accountant',
  'office_staff',
  'admission_officer',
  'exam_controller',
  'librarian',
  'hostel_super',
  'student',
  'guardian',
]);

export const AUTHORIZED_SUPER_ADMIN_UIDS = new Set<string>([
  'admin',
  'usr-admin-01',
  'admin@cdhnms.edu.bd',
  'shafaet1111@gmail.com',
]);

export const DELETE_AUTHORITY_ROLES = [
  'super_admin',
  'institution_admin',
  'principal',
];
