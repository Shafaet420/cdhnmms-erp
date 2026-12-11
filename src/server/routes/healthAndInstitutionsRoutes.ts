import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  verifyServerSessionToken,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractSessionCookie } from '../../middleware/authCrypto.ts';
import { isSqlConfigured, isSqlAvailable, markSqlUnavailable, createPool } from '../../db/index.ts';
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
import { toSafeClientError } from '../concurrencyLock.ts';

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
    _is_seed_only,
    _persisted_from_disk,
    domain_bindings,
    ai_quota_limit,
    sms_balance,
    subscription_plan,
    subscription_status,
    ...safeInst
  } = inst;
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

export function registerHealthAndInstitutionsRoutes(app: Express) {
  // API Routes with Fullstack Health Diagnostics
  app.get('/api/health', async (req, res) => {
    const uptime = process.uptime();
    let dbStatus = isSqlConfigured ? 'postgres-unreachable-fallback-active' : 'in-memory-failover';
    let dbPingMs = 0;

    if (isSqlAvailable()) {
      const start = Date.now();
      try {
        const pool = createPool();
        if (pool) {
          const client = await pool.connect();
          await client.query('SELECT 1');
          client.release();
          dbPingMs = Date.now() - start;
          dbStatus = 'postgres-healthy';
        }
      } catch {
        markSqlUnavailable(30000);
        dbStatus = 'postgres-unreachable-fallback-active';
      }
    }

    const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
    const verifiedSession = verifyServerSessionToken(sessionToken);
    const isSuper = Boolean(verifiedSession && verifiedSession.is_super_admin);

    const payload: Record<string, any> = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(uptime),
      database: {
        mode: dbStatus,
        isSqlConfigured,
        pingMs: dbPingMs,
      },
    };

    if (isSuper) {
      const memoryUsage = process.memoryUsage();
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
      res.status(500).json({ success: false, error: toSafeClientError(error) });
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
      res.status(500).json({ success: false, error: toSafeClientError(error) });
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
      res.json({ success: true, data: sanitizeInstitutionForApi(updated, true) });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.post('/api/institutions', verifyTenantGuard, requireRoles(['super_admin']), async (req, res) => {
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
      if (raw.theme_color !== undefined && raw.theme_color !== '' && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(raw.theme_color).trim())) {
        return res.status(400).json({ success: false, error: 'অবৈধ থিম কালার কোড।' });
      }
      const payload = { ...raw };
      delete payload._tenant_settings_sync;
      delete payload._website_config_sync;

      if (payload.subdomain && String(payload.subdomain).trim()) {
        const subCheck = validateSubdomainSlug(String(payload.subdomain));
        if (!subCheck.ok) {
          return res.status(400).json({ success: false, error: subCheck.error });
        }
        const existing = await getInstitutions();
        if (existing.some((i) => String(i.subdomain || '').toLowerCase() === subCheck.slug)) {
          return res.status(409).json({
            success: false,
            error: `"${subCheck.slug}" সাব-ডোমেইনটি ইতিমধ্যে অন্য প্রতিষ্ঠানে ব্যবহৃত হচ্ছে।`,
          });
        }
        payload.subdomain = subCheck.slug;
      }

      const created = await createInstitutionDb(payload);
      res.json({ success: true, data: sanitizeInstitutionForApi(created, true) });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });
}
