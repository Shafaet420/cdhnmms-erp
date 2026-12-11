import fs from 'fs';
import path from 'path';
import type { Express, Request } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  STAFF_MANAGEMENT_ROLES,
  type AuthRequest,
} from '../middleware/auth.ts';
import { resolveInstitutionStringId } from '../db/tenant.ts';
import { atomicWriteJsonFile, withKeyLock } from './concurrencyLock.ts';
import { calculateAuditLogHashChain } from '../utils/securityCrypto.ts';
import { resolveAuthorizedTenantId } from './serverHelpers.ts';

export type ServerAuditActionType =
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'APPROVE'
  | 'REJECT'
  | 'OVERRIDE'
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
    await atomicWriteJsonFile(AUDIT_DB_PATH, store);
    return entry;
  });
}

export async function getServerAuditLogs(
  institutionId: string,
  limit = 150
): Promise<ServerAuditLogEntry[]> {
  const tenantId = resolveInstitutionStringId(institutionId || 'inst-001');
  const store = loadStoreFromDisk();
  const list = Array.isArray(store[tenantId]) ? store[tenantId] : [];
  const safeLimit = Math.max(1, Math.min(400, Number(limit) || 150));
  return list.slice(0, safeLimit);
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
      } catch {
        res.status(500).json({ success: false, error: 'অডিট লগ লোড করতে সমস্যা হয়েছে।' });
      }
    }
  );
}
