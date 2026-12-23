import fs from 'fs';
import path from 'path';
import type { Express, Request } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  STAFF_MANAGEMENT_ROLES,
  type AuthRequest,
} from '../middleware/auth.ts';
import { rateLimiter } from '../middleware/security.ts';
import { resolveInstitutionStringId } from '../db/tenant.ts';
import { atomicWriteJsonFile, sendSafeErrorResponse, withKeyLock } from './concurrencyLock.ts';
import { calculateAuditLogHashChain } from '../utils/securityCrypto.ts';
import { resolveAuthorizedTenantId } from './serverHelpers.ts';
import { isSqlConfigured } from '../db/index.ts';
import { readSqlKvJsonStrict, writeSqlKvJson } from '../db/kvSqlBridge.ts';

export type ServerAuditActionType =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'APPROVE'
  | 'REJECT'
  | 'OVERRIDE'
  | 'VIEW'
  | 'SECURITY_VIOLATION';

export type ServerAuditSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export interface ServerAuditLogEntry {
  id: string;
  timestamp: string;
  institution_id: string;
  user_name: string;
  user_role: string;
  actor_uid: string;
  action_type: ServerAuditActionType;
  module: string;
  target_id: string;
  ip_address: string;
  details: string;
  severity: ServerAuditSeverity;
  compliance_tag?: string;
  previous_state?: string;
  new_state?: string;
  prev_hash: string;
  hash_chain: string;
  tamper_verified: boolean;
  source: 'server';
}

const AUDIT_DB_PATH = path.join(process.cwd(), 'data', 'server_audit_logs.json');
const MAX_LOGS_PER_TENANT = 400;

let memoryLogsByTenant: Record<string, ServerAuditLogEntry[]> | null = null;

function loadStoreFromDisk(): Record<string, ServerAuditLogEntry[]> {
  if (memoryLogsByTenant) return memoryLogsByTenant;
  try {
    if (fs.existsSync(AUDIT_DB_PATH)) {
      const raw = fs.readFileSync(AUDIT_DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        memoryLogsByTenant = parsed;
        return memoryLogsByTenant!;
      }
    }
  } catch {
    // Fallback to clean empty map if file is missing or unreadable
  }
  memoryLogsByTenant = {};
  return memoryLogsByTenant;
}

let sqlAuditHydrated = !isSqlConfigured;
let inFlightAuditHydration: Promise<boolean> | null = null;

async function ensureAuditLogsHydrated(): Promise<boolean> {
  if (!isSqlConfigured || sqlAuditHydrated) return true;
  if (!inFlightAuditHydration) {
    inFlightAuditHydration = (async () => {
      const res = await readSqlKvJsonStrict<Record<string, ServerAuditLogEntry[]>>('store:server_audit_logs', {
        bypassCooldown: false,
      });
      if (!res.ok) return false;
      if (res.found && res.value && typeof res.value === 'object' && !Array.isArray(res.value)) {
        const store = loadStoreFromDisk();
        for (const [tenantKey, entries] of Object.entries(res.value)) {
          if (!Array.isArray(entries)) continue;
          const localList = Array.isArray(store[tenantKey]) ? store[tenantKey] : [];
          const seen = new Set(localList.map((e) => e?.id).filter(Boolean));
          const merged = [...localList];
          for (const entry of entries) {
            if (entry && entry.id && !seen.has(entry.id)) {
              merged.push(entry);
              seen.add(entry.id);
            }
          }
          merged.sort((a, b) => Date.parse(b.timestamp || '0') - Date.parse(a.timestamp || '0'));
          store[tenantKey] = merged.slice(0, MAX_LOGS_PER_TENANT);
        }
      }
      sqlAuditHydrated = true;
      return true;
    })().finally(() => {
      inFlightAuditHydration = null;
    });
  }
  return inFlightAuditHydration;
}

void ensureAuditLogsHydrated();

/**
 * Strips any accidental password, secret, or token literals before writing to audit storage.
 */
export function redactSensitiveAuditText(text: string): string {
  const safe = String(text || '').trim().slice(0, 800);
  return safe
    .replace(/(পাসওয়ার্ড|পাসওয়ার্ড|password|passcode|token|secret)\s*[:=]\s*[^\s|,;।)]+/gi, '$1: [সুরক্ষিত/গোপন]')
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, 'Bearer [REDACTED]');
}

function resolveRequestIp(req?: Request): string {
  if (!req) return 'server-internal';
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.trim()) {
    return fwd.split(',')[0].trim().slice(0, 64);
  }
  return String(req.socket?.remoteAddress || req.ip || 'server-internal').slice(0, 64);
}

export async function appendServerAuditLog(
  req: AuthRequest | undefined,
  params: {
    institution_id: string;
    action_type: ServerAuditActionType;
    module: string;
    target_id: string;
    details: string;
    severity?: ServerAuditSeverity;
    compliance_tag?: string;
    previous_state?: string;
    new_state?: string;
  }
): Promise<ServerAuditLogEntry> {
  const tenantId = resolveInstitutionStringId(params.institution_id || 'inst-001');
  const actorName = String(req?.user?.name || req?.user?.uid || 'System').slice(0, 120);
  const actorRole = String(req?.user?.role || 'institution_admin').slice(0, 48);
  const actorUid = String(req?.user?.uid || 'system').slice(0, 128);
  const ip = resolveRequestIp(req);

  return withKeyLock(`server_audit:${tenantId}`, async () => {
    const hydrated = await ensureAuditLogsHydrated();
    const store = loadStoreFromDisk();
    const tenantLogs = Array.isArray(store[tenantId]) ? store[tenantId] : [];
    const latestPrevHash = tenantLogs[0]?.hash_chain || 'GENESIS_SERVER_AUDIT_CHAIN';
    const timestamp = new Date().toISOString();
    const id = `srv-aud-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const safeDetails = redactSensitiveAuditText(params.details);

    const hashChain = calculateAuditLogHashChain(
      {
        id,
        timestamp,
        institution_id: tenantId,
        user_name: actorName,
        user_role: actorRole,
        action_type: params.action_type,
        module: params.module,
        target_id: String(params.target_id || '').slice(0, 128),
        details: safeDetails,
        ip_address: ip,
      },
      latestPrevHash
    );

    const entry: ServerAuditLogEntry = {
      id,
      timestamp,
      institution_id: tenantId,
      user_name: actorName,
      user_role: actorRole,
      actor_uid: actorUid,
      action_type: params.action_type,
      module: params.module,
      target_id: String(params.target_id || '').slice(0, 128),
      ip_address: ip,
      details: safeDetails,
      severity: params.severity || (params.action_type === 'DELETE' ? 'high' : 'info'),
      compliance_tag: params.compliance_tag,
      previous_state: params.previous_state ? redactSensitiveAuditText(params.previous_state) : undefined,
      new_state: params.new_state ? redactSensitiveAuditText(params.new_state) : undefined,
      prev_hash: latestPrevHash,
      hash_chain: hashChain,
      tamper_verified: true,
      source: 'server',
    };

    store[tenantId] = [entry, ...tenantLogs].slice(0, MAX_LOGS_PER_TENANT);
    try {
      await atomicWriteJsonFile(AUDIT_DB_PATH, store);
    } catch (diskErr: any) {
      console.warn('[Audit] Disk persistence skipped:', diskErr?.code || diskErr?.message || diskErr);
    }
    if (hydrated) {
      await writeSqlKvJson('store:server_audit_logs', store).catch(() => {});
    }
    return entry;
  });
}

export async function getServerAuditLogs(
  institutionId: string,
  limit = 150
): Promise<ServerAuditLogEntry[]> {
  await ensureAuditLogsHydrated();
  const tenantId = resolveInstitutionStringId(institutionId || 'inst-001');
  const store = loadStoreFromDisk();
  const list = Array.isArray(store[tenantId]) ? store[tenantId] : [];
  const safeLimit = Math.max(1, Math.min(400, Number(limit) || 150));
  return list.slice(0, safeLimit);
}

export async function getAllServerAuditLogs(limit = 300): Promise<ServerAuditLogEntry[]> {
  await ensureAuditLogsHydrated();
  const store = loadStoreFromDisk();
  const safeLimit = Math.max(1, Math.min(600, Number(limit) || 300));
  const combined: ServerAuditLogEntry[] = [];
  for (const entries of Object.values(store)) {
    if (Array.isArray(entries)) {
      combined.push(...entries);
    }
  }
  combined.sort((a, b) => Date.parse(b.timestamp || '0') - Date.parse(a.timestamp || '0'));
  return combined.slice(0, safeLimit);
}

export async function archiveServerAuditLogs(
  req: AuthRequest,
  targetInstitutionId: string = 'ALL'
): Promise<{ archivedCount: number; archivedLogs: ServerAuditLogEntry[]; archiveEvent: ServerAuditLogEntry }> {
  const isAll = !targetInstitutionId || targetInstitutionId === 'ALL';
  const resolvedTenant = isAll ? 'inst-001' : resolveInstitutionStringId(targetInstitutionId);

  return withKeyLock('server_audit:archive_global', async () => {
    const hydrated = await ensureAuditLogsHydrated();
    if (isSqlConfigured && !hydrated) {
      const err = new Error('ডাটাবেস সংযোগ নিশ্চিত না হওয়া পর্যন্ত অডিট লগ আর্কাইভ করা যাবে না।') as Error & {
        statusCode?: number;
        code?: string;
      };
      err.statusCode = 503;
      err.code = 'DB_CONN_ERR';
      throw err;
    }
    const store = loadStoreFromDisk();
    const archivedLogs: ServerAuditLogEntry[] = [];

    if (isAll) {
      for (const [instKey, entries] of Object.entries(store)) {
        if (Array.isArray(entries) && entries.length > 0) {
          archivedLogs.push(...entries);
          store[instKey] = [];
        }
      }
    } else {
      const existing = Array.isArray(store[resolvedTenant]) ? store[resolvedTenant] : [];
      archivedLogs.push(...existing);
      store[resolvedTenant] = [];
    }

    archivedLogs.sort((a, b) => Date.parse(b.timestamp || '0') - Date.parse(a.timestamp || '0'));
    try {
      await atomicWriteJsonFile(AUDIT_DB_PATH, store);
    } catch (diskErr: any) {
      console.warn('[Audit] Archive disk persistence skipped:', diskErr?.code || diskErr?.message || diskErr);
    }
    await writeSqlKvJson('store:server_audit_logs', store, { throwOnSqlError: true });

    const archiveEvent = await appendServerAuditLog(req, {
      institution_id: resolvedTenant,
      action_type: 'OVERRIDE',
      module: 'Audit Governance',
      target_id: isAll ? 'ALL_INSTITUTIONS' : resolvedTenant,
      severity: 'critical',
      compliance_tag: 'AUDIT_LOGS_ARCHIVED',
      details: `সুপার অ্যাডমিন কর্তৃক ${archivedLogs.length}টি অডিট লগ আর্কাইভ ও রিসেট করা হয়েছে (স্কোপ: ${isAll ? 'সকল প্রতিষ্ঠান' : resolvedTenant})`,
    });

    return {
      archivedCount: archivedLogs.length,
      archivedLogs,
      archiveEvent,
    };
  });
}

export function registerServerAuditRoutes(app: Express) {
  app.get(
    '/api/audit-logs',
    verifyTenantGuard,
    requireRoles(STAFF_MANAGEMENT_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const limit = Number(req.query.limit || 150);
        const logs = await getServerAuditLogs(tenantId, limit);
        res.json({ success: true, data: logs });
      } catch (err) {
        return sendSafeErrorResponse(res, err, 'অডিট লগ লোড করতে সমস্যা হয়েছে।');
      }
    }
  );

  // Super Admin cross-institution global audit stream
  app.get(
    '/api/audit-logs/global',
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const limit = Number(req.query.limit || 300);
        const instFilter = typeof req.query.institution_id === 'string' ? req.query.institution_id.trim() : '';
        const logs =
          instFilter && instFilter !== 'ALL'
            ? await getServerAuditLogs(instFilter, limit)
            : await getAllServerAuditLogs(limit);
        res.json({ success: true, data: logs });
      } catch (err) {
        return sendSafeErrorResponse(res, err, 'গ্লোবাল অডিট লগ লোড করতে সমস্যা হয়েছে।');
      }
    }
  );

  // Super Admin audited archive & prune route (records immutable AUDIT_LOGS_ARCHIVED event)
  app.post(
    '/api/audit-logs/archive',
    rateLimiter(60000, 10, 'audit_archive'),
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const scope =
          typeof req.body?.institution_id === 'string' && req.body.institution_id.trim()
            ? req.body.institution_id.trim()
            : 'ALL';
        const result = await archiveServerAuditLogs(req, scope);
        res.json({
          success: true,
          archivedCount: result.archivedCount,
          archivedLogs: result.archivedLogs,
          archiveEvent: result.archiveEvent,
        });
      } catch (err) {
        return sendSafeErrorResponse(res, err, 'অডিট লগ আর্কাইভ করতে সমস্যা হয়েছে।');
      }
    }
  );
}
