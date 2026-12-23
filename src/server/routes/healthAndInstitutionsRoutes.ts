import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  verifyServerSessionToken,
  registerServerCustomUser,
  setServerUserPasswordHash,
  setServerUserPasswordWithVaultAsync,
  isProtectedRootAccountId,
  hasDeleteAuthoritySession,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractSessionCookie } from '../../middleware/authCrypto.ts';
import { isSqlConfigured, markSqlUnavailable, createPool } from '../../db/index.ts';
import { checkCoreSchemaHealth, ensureCoreTablesExist } from '../../db/schemaBootstrap.ts';
import { seedDatabaseIfEmpty } from '../../db/seed.ts';
import {
  extractTenantId,
  resolveInstitutionIdFromHost,
  resolveInstitutionStringId,
} from '../../db/tenant.ts';
import {
  getInstitutions,
  updateInstitutionDb,
  createInstitutionDb,
} from '../../db/institutions.ts';
import { getTrustedRequestHost, stripWwwPrefix, validateSubdomainSlug } from '../domainService.ts';
import { ADMIN_INSTITUTION_ROLES, isSafeMediaUrl } from '../serverHelpers.ts';
import { sendSafeErrorResponse } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { syncTeachersAfterInstitutionPrincipalUpdate } from '../principalSyncServer.ts';

function sessionHasAdminDomainVisibility(session: any): boolean {
  if (!session) return false;
  if (session.is_super_admin || session.role === 'super_admin') return true;
  const roles: string[] = Array.isArray(session.roles) && session.roles.length > 0
    ? session.roles
    : session.role
      ? [session.role]
      : [];
  return roles.some((r) => ADMIN_INSTITUTION_ROLES.includes(r));
}

function sanitizeInstitutionForApi(inst: any, includePrivilegedFields = false) {
  if (!inst || typeof inst !== 'object') return inst;
  const {
    _tenant_settings_sync,
    _website_config_sync,
    _global_messaging_control_sync,
    _is_seed_only,
    _persisted_from_disk,
    domain_bindings,
    ai_quota_limit,
    sms_balance,
    subscription_plan,
    subscription_status,
    ...rest
  } = inst;
  const safeInst: Record<string, any> = {};
  for (const [key, val] of Object.entries(rest)) {
    if (key.startsWith('_')) continue;
    safeInst[key] = val;
  }
  if (includePrivilegedFields) {
    return {
      ...safeInst,
      ...(domain_bindings !== undefined ? { domain_bindings } : {}),
      ...(ai_quota_limit !== undefined ? { ai_quota_limit } : {}),
      ...(sms_balance !== undefined ? { sms_balance } : {}),
      ...(subscription_plan !== undefined ? { subscription_plan } : {}),
      ...(subscription_status !== undefined ? { subscription_status } : {}),
    };
  }
  return safeInst;
}

let lastHealthPingAt = 0;
let cachedDbStatus = isSqlConfigured ? 'postgres-unreachable-fallback-active' : 'in-memory-failover';
let cachedDbPingMs = 0;
let cachedSchemaReady = !isSqlConfigured;
let cachedMissingTablesCount = 0;
const HEALTH_PING_CACHE_MS = 10_000;

export function registerHealthAndInstitutionsRoutes(app: Express) {
  // API Routes with Fullstack Health Diagnostics (DB ping + schema check cached for 10s; detailed telemetry restricted to Super Admin)
  app.get('/api/health', async (req, res) => {
    const uptime = process.uptime();
    const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
    const verifiedSession = verifyServerSessionToken(sessionToken);
    const isSuper = Boolean(verifiedSession && verifiedSession.is_super_admin);

    const payload: Record<string, any> = {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };

    if (isSuper) {
      const now = Date.now();
      if (now - lastHealthPingAt >= HEALTH_PING_CACHE_MS) {
        lastHealthPingAt = now;
        if (isSqlConfigured) {
          const start = Date.now();
          let client: any = null;
          try {
            const pool = createPool();
            if (pool) {
              client = await pool.connect();
              await client.query('SELECT 1');
              client.release();
              client = null;
              cachedDbPingMs = Date.now() - start;

              let schemaHealth = await checkCoreSchemaHealth(pool);
              if (!schemaHealth.ready) {
                const bootstrap = await ensureCoreTablesExist();
                schemaHealth = await checkCoreSchemaHealth(pool);
                if (bootstrap.createdTables.length > 0 && schemaHealth.ready) {
                  void seedDatabaseIfEmpty().catch(() => {});
                }
              }

              cachedSchemaReady = schemaHealth.ready;
              cachedMissingTablesCount = schemaHealth.missingTables.length;
              cachedDbStatus = schemaHealth.ready ? 'postgres-healthy' : 'postgres-schema-missing';
            }
          } catch {
            if (client) {
              try {
                client.release();
              } catch {
                // ignore double-release
              }
            }
            markSqlUnavailable(15000);
            cachedDbStatus = 'postgres-unreachable-fallback-active';
            cachedDbPingMs = 0;
            cachedSchemaReady = false;
          }
        } else {
          cachedDbStatus = 'in-memory-failover';
          cachedDbPingMs = 0;
          cachedSchemaReady = true;
          cachedMissingTablesCount = 0;
        }
      }

      const memoryUsage = process.memoryUsage();
      payload.uptimeSeconds = Math.floor(uptime);
      payload.database = {
        mode: cachedDbStatus,
        isSqlConfigured,
        pingMs: cachedDbPingMs,
        schemaReady: cachedSchemaReady,
        missingTablesCount: cachedMissingTablesCount,
      };
      payload.system = {
        nodeVersion: process.version,
        rssMb: Math.round(memoryUsage.rss / 1024 / 1024),
        heapUsedMb: Math.round(memoryUsage.heapUsed / 1024 / 1024),
      };
    }

    res.json(payload);
  });

  // Multi-tenant Institutions Routes with Strict White-Label Isolation
  app.get('/api/institutions', async (req, res) => {
    try {
      const rawList = await getInstitutions();
      const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
      const verifiedSession = verifyServerSessionToken(sessionToken);
      const hasValidSuperSession = Boolean(verifiedSession && verifiedSession.is_super_admin);

      if (hasValidSuperSession) {
        return res.json({ success: true, data: rawList.map((i) => sanitizeInstitutionForApi(i, true)) });
      }

      // Authenticated non-super-admin callers are strictly pinned to their own institution
      if (verifiedSession && verifiedSession.institution_id) {
        const pinnedId = resolveInstitutionStringId(verifiedSession.institution_id).toLowerCase();
        const canSeeBindings = sessionHasAdminDomainVisibility(verifiedSession);
        const ownMatched = rawList
          .filter((i) => String(i.id || '').toLowerCase() === pinnedId)
          .map((i) => sanitizeInstitutionForApi(i, canSeeBindings));
        return res.json({ success: true, data: ownMatched });
      }

      const list = rawList.map((i) => sanitizeInstitutionForApi(i, false));

      // Public / unauthenticated request: Trusted Host / X-Forwarded-Host custom domain takes highest priority
      const rawHost = getTrustedRequestHost(req);
      const hostBoundInstId = resolveInstitutionIdFromHost(rawHost);
      if (hostBoundInstId) {
        const hostMatched = list.filter(
          (i) => String(i.id || '').toLowerCase() === hostBoundInstId.toLowerCase()
        );
        if (hostMatched.length > 0) {
          return res.json({ success: true, data: hostMatched });
        }
      }

      // Public / unauthenticated request with explicit tenant filter: match id, code, subdomain, domain, or custom_domains
      const tenantId = (req.headers['x-institution-id'] as string) || (req.query.inst as string);
      if (tenantId && tenantId.trim()) {
        const normalized = tenantId.trim().toLowerCase();
        const bareNormalized = stripWwwPrefix(normalized);
        const matched = list.filter((i) =>
          String(i.id || '').toLowerCase() === normalized ||
          (i.code && String(i.code).toLowerCase() === normalized) ||
          (i.subdomain && String(i.subdomain).toLowerCase() === normalized) ||
          (i.domain && stripWwwPrefix(String(i.domain)) === bareNormalized) ||
          (Array.isArray(i.custom_domains) &&
            i.custom_domains.some((d: string) => stripWwwPrefix(d) === bareNormalized))
        );
        return res.json({ success: true, data: matched });
      }

      // Default public landing without explicit tenant context: resolve via Host or return default institution
      const resolvedDefault = resolveInstitutionStringId(extractTenantId(req) || 'inst-001').toLowerCase();
      const defaultMatched = list.filter((i) => String(i.id || '').toLowerCase() === resolvedDefault);
      res.json({ success: true, data: defaultMatched.length > 0 ? defaultMatched : list.slice(0, 1) });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });

  app.get('/api/institutions/:id', async (req, res) => {
    try {
      const rawParam = String(req.params.id || '').trim();
      const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
      const verifiedSession = verifyServerSessionToken(sessionToken);
      const isSuper = Boolean(verifiedSession && verifiedSession.is_super_admin);

      // Authenticated non-super-admin callers cannot probe other institutions by ID
      if (verifiedSession && !isSuper && verifiedSession.institution_id) {
        const targetId = resolveInstitutionStringId(rawParam).toLowerCase();
        const callerId = resolveInstitutionStringId(verifiedSession.institution_id).toLowerCase();
        if (targetId !== callerId) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: Cross-tenant institution lookup blocked',
          });
        }
      }

      const all = await getInstitutions();
      const numId = parseInt(rawParam, 10);
      const normalized = rawParam.toLowerCase();
      const matched = all.find(
        (i) =>
          String(i.id || '').toLowerCase() === normalized ||
          (!Number.isNaN(numId) && String(numId) === rawParam && i.db_id === numId) ||
          (i.code && String(i.code).toLowerCase() === normalized)
      );
      if (!matched) {
        return res.status(404).json({ success: false, error: 'প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।' });
      }
      const canSeeBindings = Boolean(
        isSuper ||
          (verifiedSession &&
            sessionHasAdminDomainVisibility(verifiedSession) &&
            resolveInstitutionStringId(verifiedSession.institution_id) === resolveInstitutionStringId(matched.id))
      );
      res.json({ success: true, data: sanitizeInstitutionForApi(matched, canSeeBindings) });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });

  app.put('/api/institutions/:id', verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
    try {
      const isSuper = Boolean(
        req.user?.is_super_admin ||
          req.user?.role === 'super_admin' ||
          (Array.isArray(req.user?.roles) && req.user.roles.includes('super_admin'))
      );
      const targetInstId = resolveInstitutionStringId(req.params.id);
      const callerInstId = resolveInstitutionStringId(req.user?.institution_id || extractTenantId(req));
      if (!isSuper && targetInstId !== callerInstId) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Cannot modify another institution\'s profile',
        });
      }

      const raw = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      const allowedProfileKeys = new Set([
        'name_bn',
        'name_en',
        'name_ar',
        'code',
        'category',
        'institution_type',
        'type',
        'established_year',
        'address_bn',
        'address_en',
        'address',
        'phone',
        'email',
        'website',
        'principal_teacher_id',
        'principal_name',
        'principal_designation',
        'principal_photo',
        'principal_speech',
        'eiin_or_reg_no',
        'eiin',
        'logo_url',
        'signature_url',
        'controller_signature_url',
        'seal_url',
        'primary_brand_color',
        'brand_typography',
        'theme_color',
        'theme_color_primary',
        'secondary_color',
        'accent_color',
        'id_card_template',
        'teacher_id_card_template',
        'staff_id_card_template',
        'id_card_use_brand_colors',
        'current_session',
        'hijri_session',
        'semester_mode',
        'motto',
        'motto_bn',
        'footer_text',
      ]);
      const superOnlyKeys = new Set([
        'status',
        'subscription_plan',
        'subscription_status',
        'ai_quota_limit',
        'sms_balance',
        'is_verified',
      ]);
      const mediaAssetKeys = new Set([
        'logo_url',
        'seal_url',
        'signature_url',
        'controller_signature_url',
        'principal_photo',
      ]);
      const colorKeys = new Set([
        'theme_color',
        'theme_color_primary',
        'primary_brand_color',
        'secondary_color',
        'accent_color',
      ]);
      const maxLengths: Record<string, number> = {
        principal_speech: 3000,
        footer_text: 500,
        address_bn: 500,
        address_en: 500,
        address: 500,
        motto: 300,
        motto_bn: 300,
      };

      const sanitizedPayload: Record<string, any> = {};
      for (const [key, value] of Object.entries(raw)) {
        if (!allowedProfileKeys.has(key) && !(isSuper && superOnlyKeys.has(key))) {
          continue;
        }
        if (value === undefined) continue;

        if (mediaAssetKeys.has(key)) {
          if (value !== '' && !isSafeMediaUrl(value, true)) {
            return res.status(400).json({
              success: false,
              error: `অবৈধ ইমেজ বা অ্যাসেট URL (${key})। নিরাপদ https:// বা বৈধ ইমেজ আপলোড ব্যবহার করুন।`,
            });
          }
          if (typeof value === 'string' && value.trim().startsWith('data:')) {
            const commaIdx = value.indexOf(',');
            const base64Body = commaIdx !== -1 ? value.slice(commaIdx + 1) : '';
            const estimatedBytes = Math.floor((base64Body.length * 3) / 4);
            if (estimatedBytes > 150 * 1024) {
              return res.status(400).json({
                success: false,
                error: 'অ্যাসেট ইমেজের সাইজ ১৫০ KB-এর নিচে হতে হবে।',
              });
            }
          }
          sanitizedPayload[key] = typeof value === 'string' ? value.trim() : '';
          continue;
        }

        if (key === 'website') {
          const site = typeof value === 'string' ? value.trim() : '';
          if (site) {
            if (/[\x00-\x1f\x7f\s]/.test(site) || /^(javascript|vbscript|data):/i.test(site)) {
              return res.status(400).json({
                success: false,
                error: 'অবৈধ ওয়েবসাইট লিংক। https:// দিয়ে সঠিক ওয়েবসাইট ঠিকানা দিন।',
              });
            }
            const normalizedSite = /^https?:\/\//i.test(site) ? site : `https://${site}`;
            try {
              const parsed = new URL(normalizedSite);
              if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
                return res.status(400).json({
                  success: false,
                  error: 'ওয়েবসাইট লিংক অবশ্যই http:// বা https:// হতে হবে।',
                });
              }
            } catch {
              return res.status(400).json({
                success: false,
                error: 'সঠিক ওয়েবসাইট ঠিকানা দিন (যেমন: https://example.edu.bd)।',
              });
            }
          }
          sanitizedPayload[key] = site.slice(0, 260);
          continue;
        }

        if (colorKeys.has(key)) {
          const color = typeof value === 'string' ? value.trim() : '';
          if (color && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)) {
            return res.status(400).json({
              success: false,
              error: `অবৈধ কালার কোড (${key})। সঠিক হেক্স কালার দিন (যেমন: #047857)।`,
            });
          }
          if (color) sanitizedPayload[key] = color;
          continue;
        }

        if (key === 'semester_mode') {
          if (value !== '2-semester' && value !== '3-semester' && value !== '4-semester') {
            return res.status(400).json({
              success: false,
              error: 'অবৈধ সেমিস্টার মোড নির্বাচন করা হয়েছে।',
            });
          }
          sanitizedPayload[key] = value;
          continue;
        }

        if (
          key === 'id_card_template' ||
          key === 'teacher_id_card_template' ||
          key === 'staff_id_card_template'
        ) {
          const validTemplates = new Set([
            'emerald_arch',
            'golden_crescent',
            'sunset_coral',
            'sapphire_sky',
            'aurora_landscape',
            'solar_ribbon',
          ]);
          const tpl = typeof value === 'string' ? value.trim() : '';
          if (!validTemplates.has(tpl)) {
            return res.status(400).json({
              success: false,
              error: 'অবৈধ আইডি কার্ড টেম্পলেট নির্বাচন করা হয়েছে।',
            });
          }
          sanitizedPayload[key] = tpl;
          continue;
        }

        if (key === 'id_card_use_brand_colors') {
          sanitizedPayload[key] = Boolean(value);
          continue;
        }

        if (key === 'status') {
          const st = String(value || '').trim().toLowerCase();
          if (st !== 'active' && st !== 'suspended') {
            return res.status(400).json({
              success: false,
              error: 'অবৈধ স্ট্যাটাস। কেবল active অথবা suspended অনুমোদিত।',
            });
          }
          if (st === 'suspended') {
            const allInsts = await getInstitutions();
            const otherActiveCount = allInsts.filter(
              (i) =>
                resolveInstitutionStringId(i.id) !== targetInstId &&
                String(i.status || 'active').toLowerCase() === 'active'
            ).length;
            if (otherActiveCount === 0) {
              return res.status(400).json({
                success: false,
                error: 'সিস্টেমের সর্বশেষ সক্রিয় প্রতিষ্ঠানটি স্থগিত (Suspend) করা যাবে না।',
              });
            }
          }
          sanitizedPayload.status = st;
          continue;
        }

        if (key === 'subscription_plan') {
          const plan = String(value || '').trim().slice(0, 48);
          if (!plan) continue;
          sanitizedPayload.subscription_plan = plan;
          continue;
        }

        if (key === 'subscription_status') {
          const subStatus = String(value || '').trim().toLowerCase();
          if (!['active', 'trial', 'expired', 'suspended'].includes(subStatus)) {
            return res.status(400).json({
              success: false,
              error: 'অবৈধ সাবস্ক্রিপশন স্ট্যাটাস।',
            });
          }
          sanitizedPayload.subscription_status = subStatus;
          continue;
        }

        if (key === 'ai_quota_limit' || key === 'sms_balance') {
          const num = Number(value);
          if (!Number.isFinite(num) || num < 0 || num > 10_000_000) {
            return res.status(400).json({
              success: false,
              error: `অবৈধ সংখ্যাসূচক মান (${key})।`,
            });
          }
          sanitizedPayload[key] = Math.round(num);
          continue;
        }

        if (key === 'is_verified') {
          sanitizedPayload.is_verified = Boolean(value);
          continue;
        }

        if (typeof value === 'string') {
          const maxLen = maxLengths[key] ?? 240;
          sanitizedPayload[key] = value.trim().slice(0, maxLen);
        } else {
          sanitizedPayload[key] = value;
        }
      }

      if (!isSuper) {
        sanitizedPayload.id = callerInstId;
      }

      const updated = await updateInstitutionDb(targetInstId, sanitizedPayload);

      const canManagePrincipalRole = Boolean(isSuper || hasDeleteAuthoritySession(req.user));
      await syncTeachersAfterInstitutionPrincipalUpdate(
        targetInstId,
        updated,
        sanitizedPayload,
        canManagePrincipalRole
      ).catch(() => {});

      const changedFields = Object.keys(sanitizedPayload).filter((k) => k !== 'id');
      if (changedFields.length > 0) {
        const isSuspendAction = sanitizedPayload.status === 'suspended';
        await appendServerAuditLog(req, {
          institution_id: targetInstId,
          action_type: 'UPDATE',
          module: 'Institution Governance',
          target_id: targetInstId,
          severity: isSuspendAction ? 'high' : 'medium',
          compliance_tag: isSuspendAction ? 'INSTITUTION_SUSPENDED' : 'INSTITUTION_UPDATED',
          details: `প্রতিষ্ঠান (${updated?.name_bn || targetInstId}) হালনাগাদ: ${changedFields.join(', ')}${
            sanitizedPayload.status ? ` (স্ট্যাটাস: ${sanitizedPayload.status})` : ''
          }`,
        });
      }

      res.json({ success: true, data: sanitizeInstitutionForApi(updated, true) });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });

  app.post('/api/institutions', verifyTenantGuard, requireRoles(['super_admin']), async (req: AuthRequest, res) => {
    try {
      const raw = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      const nameBn = typeof raw.name_bn === 'string' ? raw.name_bn.trim().slice(0, 200) : '';
      const nameEn = typeof raw.name_en === 'string' ? raw.name_en.trim().slice(0, 200) : '';
      if (!nameBn && !nameEn) {
        return res.status(400).json({ success: false, error: 'প্রতিষ্ঠানের বাংলা বা ইংরেজি নাম আবশ্যক।' });
      }
      if (raw.logo_url !== undefined && raw.logo_url !== '' && !isSafeMediaUrl(raw.logo_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ লোগো URL।' });
      }
      if (raw.signature_url !== undefined && raw.signature_url !== '' && !isSafeMediaUrl(raw.signature_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ স্বাক্ষর URL।' });
      }
      if (raw.seal_url !== undefined && raw.seal_url !== '' && !isSafeMediaUrl(raw.seal_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ সিল URL।' });
      }
      if (raw.theme_color !== undefined && raw.theme_color !== '' && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(raw.theme_color).trim())) {
        return res.status(400).json({ success: false, error: 'অবৈধ থিম কালার কোড।' });
      }

      // Validate optional initial institution_admin credentials before creating the institution
      let pendingInitialAdmin: {
        username: string;
        password: string;
        name: string;
        email?: string;
        mobile?: string;
      } | null = null;

      if (raw.initial_admin && typeof raw.initial_admin === 'object' && !Array.isArray(raw.initial_admin)) {
        const adminUsername = String(raw.initial_admin.username || '').trim();
        const adminPassword = String(raw.initial_admin.password || '').trim();
        if (adminUsername || adminPassword) {
          if (!/^[a-zA-Z0-9._@-]{3,40}$/.test(adminUsername)) {
            return res.status(400).json({
              success: false,
              error: 'অ্যাডমিন ইউজারনেম ৩ থেকে ৪০ অক্ষরের ইংরেজি অক্ষর, সংখ্যা বা . _ @ - হতে হবে।',
            });
          }
          if (isProtectedRootAccountId(adminUsername)) {
            return res.status(400).json({
              success: false,
              error: 'এই ইউজারনেমটি সিস্টেমের জন্য সংরক্ষিত; অনুগ্রহ করে অন্য ইউজারনেম দিন।',
            });
          }
          if (adminPassword.length < 6 || adminPassword.length > 128) {
            return res.status(400).json({
              success: false,
              error: 'অ্যাডমিন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
            });
          }
          pendingInitialAdmin = {
            username: adminUsername,
            password: adminPassword,
            name: String(raw.initial_admin.name || raw.principal_name || 'প্রতিষ্ঠান অ্যাডমিন').trim().slice(0, 120),
            email: typeof raw.initial_admin.email === 'string' && raw.initial_admin.email.trim()
              ? raw.initial_admin.email.trim().slice(0, 120)
              : undefined,
            mobile: typeof raw.initial_admin.mobile === 'string' && raw.initial_admin.mobile.trim()
              ? raw.initial_admin.mobile.trim().slice(0, 40)
              : undefined,
          };
        }
      }

      // Explicit field allowlist to prevent mass-assignment
      const createAllowedStringKeys: Array<[string, number]> = [
        ['name_ar', 200],
        ['code', 40],
        ['category', 60],
        ['institution_type', 60],
        ['type', 60],
        ['established_year', 16],
        ['address_bn', 500],
        ['address_en', 500],
        ['address', 500],
        ['phone', 40],
        ['email', 120],
        ['principal_name', 120],
        ['principal_designation', 120],
        ['principal_speech', 1500],
        ['eiin_or_reg_no', 60],
        ['eiin', 60],
        ['logo_url', 210_000],
        ['signature_url', 210_000],
        ['seal_url', 210_000],
        ['primary_brand_color', 16],
        ['theme_color', 16],
        ['theme_color_primary', 16],
        ['secondary_color', 16],
        ['accent_color', 16],
        ['current_session', 40],
        ['hijri_session', 40],
        ['motto', 300],
        ['motto_bn', 300],
        ['footer_text', 500],
        ['subscription_plan', 48],
      ];

      const existing = await getInstitutions();

      const payload: Record<string, any> = {
        name_bn: nameBn || nameEn,
        name_en: nameEn || nameBn,
        status: raw.status === 'suspended' ? 'suspended' : 'active',
        is_verified: Boolean(raw.is_verified),
      };

      // Preserve client-proposed ID only if safe format AND guaranteed not to collide with an existing institution
      const requestedId = typeof raw.id === 'string' ? raw.id.trim() : '';
      if (
        /^inst-[a-zA-Z0-9_-]{3,32}$/.test(requestedId) &&
        !existing.some((i) => String(i.id || '').toLowerCase() === requestedId.toLowerCase())
      ) {
        payload.id = requestedId;
      }

      for (const [field, maxLen] of createAllowedStringKeys) {
        if (typeof raw[field] === 'string' && raw[field].trim()) {
          payload[field] = raw[field].trim().slice(0, maxLen);
        }
      }

      if (typeof raw.website === 'string' && raw.website.trim()) {
        const site = raw.website.trim();
        if (!/[\x00-\x1f\x7f\s]/.test(site) && !/^(javascript|vbscript|data):/i.test(site)) {
          payload.website = site.slice(0, 260);
        }
      }
      if (raw.semester_mode === '2-semester' || raw.semester_mode === '3-semester' || raw.semester_mode === '4-semester') {
        payload.semester_mode = raw.semester_mode;
      }
      const validIdTemplates = new Set([
        'emerald_arch',
        'golden_crescent',
        'sunset_coral',
        'sapphire_sky',
        'aurora_landscape',
        'solar_ribbon',
      ]);
      const requestedIdTpl = typeof raw.id_card_template === 'string' ? raw.id_card_template.trim() : '';
      payload.id_card_template = validIdTemplates.has(requestedIdTpl) ? requestedIdTpl : 'emerald_arch';
      const requestedTeacherTpl =
        typeof raw.teacher_id_card_template === 'string' ? raw.teacher_id_card_template.trim() : '';
      if (validIdTemplates.has(requestedTeacherTpl)) {
        payload.teacher_id_card_template = requestedTeacherTpl;
      }
      const requestedStaffTpl =
        typeof raw.staff_id_card_template === 'string' ? raw.staff_id_card_template.trim() : '';
      if (validIdTemplates.has(requestedStaffTpl)) {
        payload.staff_id_card_template = requestedStaffTpl;
      }
      payload.id_card_use_brand_colors = Boolean(raw.id_card_use_brand_colors);
      if (raw.ai_quota_limit !== undefined && Number.isFinite(Number(raw.ai_quota_limit))) {
        payload.ai_quota_limit = Math.max(0, Math.min(10_000_000, Math.round(Number(raw.ai_quota_limit))));
      }
      if (raw.sms_balance !== undefined && Number.isFinite(Number(raw.sms_balance))) {
        payload.sms_balance = Math.max(0, Math.min(10_000_000, Math.round(Number(raw.sms_balance))));
      }
      if (typeof raw.subscription_status === 'string' && ['active', 'trial', 'expired', 'suspended'].includes(raw.subscription_status)) {
        payload.subscription_status = raw.subscription_status;
      }

      if (raw.subdomain && String(raw.subdomain).trim()) {
        const subCheck = validateSubdomainSlug(String(raw.subdomain));
        if (!subCheck.ok) {
          return res.status(400).json({ success: false, error: subCheck.error });
        }
        if (existing.some((i) => String(i.subdomain || '').toLowerCase() === subCheck.slug)) {
          return res.status(409).json({
            success: false,
            error: `"${subCheck.slug}" সাব-ডোমেইনটি ইতিমধ্যে অন্য প্রতিষ্ঠানে ব্যবহৃত হচ্ছে।`,
          });
        }
        payload.subdomain = subCheck.slug;
      }

      const created = await createInstitutionDb(payload);

      let provisionedAdmin: {
        id: string;
        username: string;
        name: string;
        email?: string;
        mobile?: string;
        role: 'institution_admin';
        roles: ['institution_admin'];
        institution_id: string;
        created_at: string;
      } | null = null;

      if (pendingInitialAdmin && created?.id) {
        const adminId = `usr-admin-${created.id}-${Date.now().toString(36)}`;
        const effectiveEmail = pendingInitialAdmin.email || payload.email;
        const effectiveMobile = pendingInitialAdmin.mobile || payload.phone;

        registerServerCustomUser({
          id: adminId,
          name: pendingInitialAdmin.name,
          username: pendingInitialAdmin.username,
          email: effectiveEmail,
          mobile: effectiveMobile,
          role: 'institution_admin',
          roles: ['institution_admin'],
          institution_id: created.id,
        });
        await setServerUserPasswordWithVaultAsync({
          uid: adminId,
          passOrHash: pendingInitialAdmin.password,
          plainPassword: pendingInitialAdmin.password,
          institutionId: created.id,
          extraAliases: [
            pendingInitialAdmin.username,
            effectiveEmail,
          ],
        });

        provisionedAdmin = {
          id: adminId,
          username: pendingInitialAdmin.username,
          name: pendingInitialAdmin.name,
          email: effectiveEmail,
          mobile: effectiveMobile,
          role: 'institution_admin',
          roles: ['institution_admin'],
          institution_id: created.id,
          created_at: new Date().toISOString(),
        };
      }

      await appendServerAuditLog(req, {
        institution_id: created?.id || 'inst-001',
        action_type: 'CREATE',
        module: 'Institution Governance',
        target_id: String(created?.id || ''),
        severity: 'high',
        compliance_tag: 'INSTITUTION_CREATED',
        details: `নতুন প্রতিষ্ঠান তৈরি করা হয়েছে: ${created?.name_bn || payload.name_bn} (ID: ${created?.id}, Subdomain: ${created?.subdomain || 'N/A'}${provisionedAdmin ? `, Initial Admin: ${provisionedAdmin.username}` : ''})`,
      });

      res.json({
        success: true,
        data: sanitizeInstitutionForApi(created, true),
        ...(provisionedAdmin ? { provisioned_admin: provisionedAdmin } : {}),
      });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });
}
