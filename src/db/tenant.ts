import { db, isSqlAvailable, withDbRetry } from './index.ts';
import { institutions } from './schema.ts';
import {
  getPlatformDomainConfig,
  getTrustedRequestHost,
  normalizeHostname,
  stripWwwPrefix,
} from '../server/domainService.ts';

// Fast in-memory map for known tenant IDs
const INST_ID_MAP: Record<string, number> = {
  'inst-001': 1,
  'inst-002': 2,
  'inst-003': 3,
  'inst-004': 4,
  'inst-005': 5,
};

const NUM_TO_CODE_MAP: Record<number, string> = {
  1: 'inst-001',
  2: 'inst-002',
  3: 'inst-003',
  4: 'inst-004',
  5: 'inst-005',
};

let nextDynamicNumericId = 6;
const MAX_DYNAMIC_TENANTS = 500;
const SAFE_TENANT_CODE_REGEX = /^inst-[a-zA-Z0-9_-]{1,32}$/;
let lastDbTenantSyncAt = 0;
const DB_TENANT_SYNC_COOLDOWN_MS = 5_000;

export function registerDynamicTenantCode(strKey: string, explicitNumId?: number): number {
  const cleanKey = String(strKey || '').trim();
  if (!cleanKey) return 1;

  // Authoritative numeric ID from PostgreSQL always supersedes any earlier synthetic mapping
  if (explicitNumId && explicitNumId > 0) {
    const prevNum = INST_ID_MAP[cleanKey];
    if (prevNum && prevNum !== explicitNumId && NUM_TO_CODE_MAP[prevNum] === cleanKey) {
      delete NUM_TO_CODE_MAP[prevNum];
    }
    INST_ID_MAP[cleanKey] = explicitNumId;
    NUM_TO_CODE_MAP[explicitNumId] = cleanKey;
    if (explicitNumId >= nextDynamicNumericId) {
      nextDynamicNumericId = explicitNumId + 1;
    }
    return explicitNumId;
  }

  if (INST_ID_MAP[cleanKey]) {
    return INST_ID_MAP[cleanKey];
  }
  // Prevent memory exhaustion from unauthenticated requests passing random tenant strings
  if (!SAFE_TENANT_CODE_REGEX.test(cleanKey)) {
    return 1;
  }
  if (Object.keys(INST_ID_MAP).length >= MAX_DYNAMIC_TENANTS) {
    return 1;
  }
  while (NUM_TO_CODE_MAP[nextDynamicNumericId]) {
    nextDynamicNumericId += 1;
  }
  const assignedNum = nextDynamicNumericId;
  nextDynamicNumericId += 1;
  INST_ID_MAP[cleanKey] = assignedNum;
  NUM_TO_CODE_MAP[assignedNum] = cleanKey;
  return assignedNum;
}

/**
 * Resolves any institution identifier (string like 'inst-002' or number like 2)
 * to the database integer primary key.
 */
export async function resolveInstitutionNumericId(instKey?: string | number | null): Promise<number> {
  if (!instKey) return 1;

  if (typeof instKey === 'number') {
    return instKey;
  }

  const strKey = String(instKey).trim();
  if (!strKey) return 1;

  if (INST_ID_MAP[strKey]) {
    return INST_ID_MAP[strKey];
  }

  const parsedNum = parseInt(strKey, 10);
  if (!isNaN(parsedNum) && parsedNum > 0 && String(parsedNum) === strKey) {
    return parsedNum;
  }

  // Look up in database if dynamic institution was created (short throttle prevents repeated full-table scans)
  const now = Date.now();
  if (isSqlAvailable() && (lastDbTenantSyncAt === 0 || now - lastDbTenantSyncAt > DB_TENANT_SYNC_COOLDOWN_MS)) {
    lastDbTenantSyncAt = now;
    try {
      const records: any[] = await withDbRetry(() => db.select().from(institutions), 1, 250);
      for (const rec of records) {
        const meta = (rec.metaPayload as any) || {};
        if (meta.id && SAFE_TENANT_CODE_REGEX.test(String(meta.id))) {
          registerDynamicTenantCode(String(meta.id), rec.id);
        }
        if (meta.id === strKey || rec.shortName === strKey || rec.name === strKey) {
          return registerDynamicTenantCode(meta.id || strKey, rec.id);
        }
      }
      if (INST_ID_MAP[strKey]) {
        return INST_ID_MAP[strKey];
      }
    } catch {
      // Fallback to dynamic registration below
    }
  }

  if (strKey.startsWith('inst-')) {
    return registerDynamicTenantCode(strKey);
  }

  return 1;
}

/**
 * Synchronous resolver for memory stores and fallback mappings.
 */
export function getInstitutionNumericIdSync(instKey?: string | number | null): number {
  if (!instKey) return 1;
  if (typeof instKey === 'number') return instKey;
  const strKey = String(instKey).trim();
  if (!strKey) return 1;
  if (INST_ID_MAP[strKey]) return INST_ID_MAP[strKey];
  const parsedNum = parseInt(strKey, 10);
  if (!isNaN(parsedNum) && parsedNum > 0 && String(parsedNum) === strKey) return parsedNum;
  if (strKey.startsWith('inst-')) {
    return registerDynamicTenantCode(strKey);
  }
  return 1;
}

/**
 * Resolves a numeric or string ID back to the canonical code (e.g. 2 -> 'inst-002').
 * Pure function: never fabricates synthetic numeric IDs for unknown dynamic codes.
 */
export function resolveInstitutionStringId(instKey?: string | number | null): string {
  if (!instKey) return 'inst-001';
  if (typeof instKey === 'string') {
    const trimmed = instKey.trim();
    if (trimmed.startsWith('inst-')) {
      return trimmed;
    }
  }
  const num = typeof instKey === 'number' ? instKey : parseInt(String(instKey), 10);
  if (!isNaN(num) && NUM_TO_CODE_MAP[num]) {
    return NUM_TO_CODE_MAP[num];
  }
  return String(instKey);
}

// Seed fallback domain/subdomain mapping table (overridden & extended by live DB records)
const SEED_HOST_TO_INST_MAP: Record<string, string> = {
  'cdhnm.top': 'inst-001',
  'www.cdhnm.top': 'inst-001',
  'institution-a': 'inst-001',
  'institution-a.cdhnm.top': 'inst-001',
  'institution-a.cdhnms.com': 'inst-001',
  'cdhnms': 'inst-001',
  'cdhnms.cdhnm.top': 'inst-001',
  'cdhnms.cdhnms.com': 'inst-001',
  'cdhnms.edu.bd': 'inst-001',
  'institution-b': 'inst-002',
  'institution-b.cdhnm.top': 'inst-002',
  'institution-b.cdhnms.com': 'inst-002',
  'duqma': 'inst-002',
  'duqma.cdhnm.top': 'inst-002',
  'duqma.cdhnms.com': 'inst-002',
  'darululoom-laksam.org': 'inst-002',
  'institution-c': 'inst-003',
  'institution-c.cdhnm.top': 'inst-003',
  'institution-c.cdhnms.com': 'inst-003',
  'alhera': 'inst-003',
  'alhera.cdhnm.top': 'inst-003',
  'alhera.cdhnms.com': 'inst-003',
  'alheracadet.edu.bd': 'inst-003',
  'institution-d': 'inst-004',
  'institution-d.cdhnm.top': 'inst-004',
  'institution-d.cdhnms.com': 'inst-004',
  'likg': 'inst-004',
  'likg.cdhnm.top': 'inst-004',
  'likg.cdhnms.com': 'inst-004',
  'laksamidealkg.edu.bd': 'inst-004',
  'institution-e': 'inst-005',
  'institution-e.cdhnm.top': 'inst-005',
  'institution-e.cdhnms.com': 'inst-005',
  'cmpti': 'inst-005',
  'cmpti.cdhnm.top': 'inst-005',
  'cmpti.cdhnms.com': 'inst-005',
  'cmpti.edu.bd': 'inst-005',
};

const DYNAMIC_HOST_TO_INST_MAP = new Map<string, string>();
const DYNAMIC_SUBDOMAIN_TO_INST_MAP = new Map<string, string>();
let dynamicHostMapInitialized = false;

const GENERIC_PLATFORM_SUFFIXES = [
  '.run.app',
  '.web.app',
  '.firebaseapp.com',
  '.aistudio.google',
  '.onrender.com',
];

function isGenericPreviewHost(cleanHost: string): boolean {
  if (!cleanHost) return true;
  if (cleanHost === 'localhost' || cleanHost === '127.0.0.1' || cleanHost === '0.0.0.0') {
    return true;
  }
  return GENERIC_PLATFORM_SUFFIXES.some((suffix) => cleanHost.endsWith(suffix));
}

/**
 * Rebuilds the fast in-memory host -> institution_id lookup table from authoritative institution records.
 * Only active/approved custom domains and assigned institution subdomains are registered for routing.
 */
export function refreshDynamicHostMap(institutionsList: any[]): void {
  if (!Array.isArray(institutionsList)) return;
  DYNAMIC_HOST_TO_INST_MAP.clear();
  DYNAMIC_SUBDOMAIN_TO_INST_MAP.clear();
  dynamicHostMapInitialized = true;

  const { base_domain, root_domain_institution_id } = getPlatformDomainConfig();
  const normalizedRootInstId = root_domain_institution_id
    ? resolveInstitutionStringId(root_domain_institution_id).toLowerCase()
    : '';

  for (const inst of institutionsList) {
    if (!inst || !inst.id) continue;
    const instId = resolveInstitutionStringId(inst.id);
    if (String(inst.status || 'active').toLowerCase() === 'suspended') {
      continue;
    }

    // 0. Bind bare platform root domain (and www.) to configured root institution (e.g. inst-001 on cdhnm.top)
    if (normalizedRootInstId && instId.toLowerCase() === normalizedRootInstId) {
      DYNAMIC_HOST_TO_INST_MAP.set(base_domain, instId);
      DYNAMIC_HOST_TO_INST_MAP.set(`www.${base_domain}`, instId);
    }

    // 1. Register institution subdomain slug
    if (inst.subdomain && typeof inst.subdomain === 'string') {
      const cleanSub = inst.subdomain.trim().toLowerCase();
      if (cleanSub) {
        DYNAMIC_SUBDOMAIN_TO_INST_MAP.set(cleanSub, instId);
        DYNAMIC_HOST_TO_INST_MAP.set(`${cleanSub}.${base_domain}`, instId);
        DYNAMIC_HOST_TO_INST_MAP.set(`${cleanSub}.cdhnms.com`, instId);
      }
    }

    // 2. Register active domain bindings (verified + Super Admin approved)
    if (Array.isArray(inst.domain_bindings)) {
      for (const binding of inst.domain_bindings) {
        if (binding && binding.status === 'active' && binding.hostname) {
          const clean = stripWwwPrefix(binding.hostname);
          if (clean) {
            DYNAMIC_HOST_TO_INST_MAP.set(clean, instId);
            DYNAMIC_HOST_TO_INST_MAP.set(`www.${clean}`, instId);
          }
        }
      }
    }

    // 3. Backward compatibility for legacy/seed approved domain & custom_domains
    const registerLegacyHost = (raw?: string) => {
      if (!raw || typeof raw !== 'string') return;
      const clean = stripWwwPrefix(raw);
      if (!clean || isGenericPreviewHost(clean)) return;
      // Do not activate a domain explicitly marked pending/rejected in domain_bindings
      if (Array.isArray(inst.domain_bindings)) {
        const bindingMatch = inst.domain_bindings.find(
          (b: any) => b && stripWwwPrefix(b.hostname) === clean
        );
        if (bindingMatch && bindingMatch.status !== 'active') return;
      }
      if (!DYNAMIC_HOST_TO_INST_MAP.has(clean)) {
        DYNAMIC_HOST_TO_INST_MAP.set(clean, instId);
        DYNAMIC_HOST_TO_INST_MAP.set(`www.${clean}`, instId);
      }
    };

    registerLegacyHost(inst.domain);
    if (Array.isArray(inst.custom_domains)) {
      for (const d of inst.custom_domains) {
        registerLegacyHost(d);
      }
    }
  }
}

/**
 * Resolves a request Host / X-Forwarded-Host header to its bound institution ID, or null if not domain-bound.
 */
export function resolveInstitutionIdFromHost(rawHost?: string | string[] | null): string | null {
  if (!rawHost) return null;
  const firstHost = Array.isArray(rawHost) ? rawHost[0] : String(rawHost).split(',')[0];
  const cleanHost = normalizeHostname(firstHost);
  if (!cleanHost || isGenericPreviewHost(cleanHost)) return null;

  const bareHost = stripWwwPrefix(cleanHost);

  // 1. Live database-backed exact or bare host match
  const dynExact = DYNAMIC_HOST_TO_INST_MAP.get(cleanHost) || DYNAMIC_HOST_TO_INST_MAP.get(bareHost);
  if (dynExact) return dynExact;

  // 2. Subdomain match ONLY under the configured platform base domain (or legacy cdhnms.com)
  const { base_domain, root_domain_institution_id } = getPlatformDomainConfig();
  const matchedPlatformSuffix = cleanHost.endsWith(`.${base_domain}`)
    ? `.${base_domain}`
    : cleanHost.endsWith('.cdhnms.com')
      ? '.cdhnms.com'
      : null;

  if (matchedPlatformSuffix) {
    const subPart = cleanHost.slice(0, -matchedPlatformSuffix.length);
    if (subPart && !subPart.includes('.')) {
      const dynSub = DYNAMIC_SUBDOMAIN_TO_INST_MAP.get(subPart);
      if (dynSub) return dynSub;
      // Only fall back to static seed/ID maps before authoritative DB/disk records have loaded
      if (!dynamicHostMapInitialized) {
        if (SEED_HOST_TO_INST_MAP[subPart]) return SEED_HOST_TO_INST_MAP[subPart];
        if (INST_ID_MAP[subPart]) return subPart;
      }
    }
  }

  // 3. Pre-hydration fallback for configured root domain institution & seed maps
  if (!dynamicHostMapInitialized) {
    if (root_domain_institution_id && bareHost === base_domain) {
      return resolveInstitutionStringId(root_domain_institution_id);
    }
    if (SEED_HOST_TO_INST_MAP[cleanHost]) return SEED_HOST_TO_INST_MAP[cleanHost];
    if (SEED_HOST_TO_INST_MAP[bareHost]) return SEED_HOST_TO_INST_MAP[bareHost];
  }

  return null;
}

/**
 * Returns true if the given hostname belongs to an active approved institution custom domain or platform subdomain.
 */
export function isApprovedTenantHost(rawHost?: string | null): boolean {
  return Boolean(resolveInstitutionIdFromHost(rawHost));
}

/**
 * Extracts the tenant ID from an Express request (Host/domain, headers, query, or body).
 */
export function extractTenantId(req: any): string {
  // 1. Highest priority: Authoritative trusted Host / X-Forwarded-Host header for custom domain or subdomain
  const rawHost = getTrustedRequestHost(req);
  const hostMatchedInst = resolveInstitutionIdFromHost(rawHost);
  if (hostMatchedInst) {
    return hostMatchedInst;
  }

  // 2. Check headers
  const headerId = req.headers ? (req.headers['x-institution-id'] || req.headers['x-tenant-id']) : undefined;
  if (headerId && String(headerId).trim()) {
    const trimmed = String(headerId).trim();
    const lower = trimmed.toLowerCase();
    return DYNAMIC_HOST_TO_INST_MAP.get(lower) || DYNAMIC_SUBDOMAIN_TO_INST_MAP.get(lower) || SEED_HOST_TO_INST_MAP[lower] || trimmed;
  }

  // 3. Check query parameter
  const queryId = req.query ? (req.query.institution_id || req.query.institutionId || req.query.tenant_id) : undefined;
  if (queryId && String(queryId).trim()) {
    const trimmed = String(queryId).trim();
    const lower = trimmed.toLowerCase();
    return DYNAMIC_HOST_TO_INST_MAP.get(lower) || DYNAMIC_SUBDOMAIN_TO_INST_MAP.get(lower) || SEED_HOST_TO_INST_MAP[lower] || trimmed;
  }

  // 4. Check body
  const bodyId = req.body ? (req.body.institution_id || req.body.institutionId || req.body.institution) : undefined;
  if (bodyId && String(bodyId).trim()) {
    const trimmed = String(bodyId).trim();
    const lower = trimmed.toLowerCase();
    return DYNAMIC_HOST_TO_INST_MAP.get(lower) || DYNAMIC_SUBDOMAIN_TO_INST_MAP.get(lower) || SEED_HOST_TO_INST_MAP[lower] || trimmed;
  }

  return 'inst-001';
}

/**
 * Verifies that the authenticated user has access to the requested tenantId.
 * Blocks cross-tenant manipulation attacks at the server level.
 */
export function validateTenantAccess(reqUser: any, targetTenantId: string): boolean {
  if (!reqUser) return false;
  if (reqUser.role === 'super_admin' || reqUser.is_super_admin) return true;
  const userTenant = reqUser.institution_id || reqUser.institutionId;
  if (!userTenant) return false;
  return resolveInstitutionStringId(userTenant) === resolveInstitutionStringId(targetTenantId);
}
