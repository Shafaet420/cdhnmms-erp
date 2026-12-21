import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  ensureAuthStoresHydrated,
  verifyServerSessionToken,
  CMS_WRITE_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractSessionCookie } from '../../middleware/authCrypto.ts';
import {
  getNotices,
  createNotice,
  updateNoticeDb,
  deleteNotice,
  getEvents,
  createEvent,
  updateEventDb,
  deleteEvent,
  getPages,
  createPage,
  deletePage,
  getCMSMedia,
  syncCMSMedia,
} from '../../db/cms.ts';
import { getWebsiteConfig, getAllWebsiteConfigs, updateWebsiteConfigDb } from '../../db/websiteConfig.ts';
import { extractTenantId, resolveInstitutionStringId } from '../../db/tenant.ts';
import { ADMIN_INSTITUTION_ROLES, resolveAuthorizedTenantId, isSafeMediaUrl } from '../serverHelpers.ts';
import { toSafeClientError } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { createServerPortalNotification } from '../../db/portalNotifications.ts';
import { isNoticeVisibleForLearner } from './settingsBundleRoutes.ts';

const CMS_DANGEROUS_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'metaPayload',
  'institution_id',
  'institutionId',
]);

function stripCmsDangerousKeys(raw: any): Record<string, any> {
  const clean: Record<string, any> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  for (const key of Object.keys(raw)) {
    if (CMS_DANGEROUS_KEYS.has(key)) continue;
    clean[key] = raw[key];
  }
  return clean;
}

function resolveNoticeViewerScope(
  req: any,
  tenantId?: string | number
): 'staff' | 'learner' | 'public' {
  const sessionToken = String(req?.headers?.['x-session-token'] || extractSessionCookie(req) || '');
  const verifiedSession = verifyServerSessionToken(sessionToken);
  if (!verifiedSession) return 'public';
  const sameTenant =
    verifiedSession.is_super_admin ||
    resolveInstitutionStringId(verifiedSession.institution_id) ===
      resolveInstitutionStringId(tenantId || 'inst-001');
  if (!sameTenant) return 'public';
  const roles: string[] =
    Array.isArray(verifiedSession.roles) && verifiedSession.roles.length > 0
      ? verifiedSession.roles.map((r: any) => String(r))
      : verifiedSession.role
      ? [String(verifiedSession.role)]
      : [];
  const hasNonLearnerStaffRole = Boolean(
    verifiedSession.is_super_admin ||
      roles.some((r) => r !== 'student' && r !== 'guardian')
  );
  if (hasNonLearnerStaffRole) return 'staff';
  if (roles.some((r) => r === 'student' || r === 'guardian')) return 'learner';
  return 'public';
}

function isSameTenantMemberRequest(req: any, tenantId?: string | number): boolean {
  return resolveNoticeViewerScope(req, tenantId) !== 'public';
}

export function registerCmsRoutes(app: Express) {
  // CMS Routes
  app.get('/api/cms/notices', async (req, res) => {
    try {
      const tenantId = extractTenantId(req);
      const notices = await getNotices(tenantId);
      const viewerScope = resolveNoticeViewerScope(req, tenantId);
      if (viewerScope === 'staff') {
        return res.json({ success: true, data: notices });
      }
      if (viewerScope === 'learner') {
        return res.json({
          success: true,
          data: (notices || []).filter(isNoticeVisibleForLearner),
        });
      }

      const publicNotices = (notices || []).filter((n: any) => {
        const meta = n?.metaPayload || {};
        const publishedToWeb = n?.published_to_web ?? meta.published_to_web;
        const distributeToWeb = n?.distribute_to_web ?? meta.distribute_to_web;
        const isPublished = n?.is_published ?? meta.is_published;
        const isPublic = n?.is_public ?? meta.is_public;
        return (
          publishedToWeb !== false &&
          distributeToWeb !== false &&
          isPublished !== false &&
          isPublic !== false
        );
      });
      res.json({ success: true, data: publicNotices });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'নোটিশ লোড করা যায়নি।') });
    }
  });

  app.post('/api/cms/notices', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = stripCmsDangerousKeys(req.body);
      const title = String(body.title_bn || body.title || body.title_en || '').trim();
      if (!title || title.length > 300) {
        return res.status(400).json({ success: false, error: 'নোটিশের শিরোনাম বাধ্যতামূলক (সর্বোচ্চ ৩০০ অক্ষর)।' });
      }
      if (!isSafeMediaUrl(body.attachment_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ সংযুক্তি ফাইল লিংক প্রদান করা হয়েছে।' });
      }
      const notice = await createNotice({
        ...body,
        institution_id: tenantId,
      });
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'CMS_NOTICES',
        target_id: String(notice?.id || ''),
        details: `নোটিশ তৈরি: ${title}`,
      });
      res.json({ success: true, data: notice });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'নোটিশ সংরক্ষণ করা যায়নি।') });
    }
  });

  app.put('/api/cms/notices/:id', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = stripCmsDangerousKeys(req.body);
      if (body.attachment_url !== undefined && !isSafeMediaUrl(body.attachment_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ সংযুক্তি ফাইল লিংক প্রদান করা হয়েছে।' });
      }
      const updated = await updateNoticeDb(req.params.id, body, tenantId);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'CMS_NOTICES',
        target_id: String(req.params.id || ''),
        details: `নোটিশ আপডেট: ${String(updated?.title_bn || updated?.title || req.params.id)}`,
      });
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ success: false, error: toSafeClientError(e, 'নোটিশ আপডেট করা যায়নি।') });
    }
  });

  app.delete('/api/cms/notices/:id', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      await deleteNotice(req.params.id, tenantId);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'DELETE',
        module: 'CMS_NOTICES',
        target_id: String(req.params.id || ''),
        details: `নোটিশ মুছে ফেলা হয়েছে: ${req.params.id}`,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ success: false, error: toSafeClientError(e, 'নোটিশ মুছে ফেলা যায়নি।') });
    }
  });

  app.get('/api/cms/events', async (req, res) => {
    try {
      const tenantId = extractTenantId(req);
      const events = await getEvents(tenantId);
      if (isSameTenantMemberRequest(req, tenantId)) {
        return res.json({ success: true, data: events });
      }
      const publicEvents = (events || []).filter((ev: any) => {
        const meta = ev?.metaPayload || {};
        return ev?.is_published !== false && meta.is_published !== false;
      });
      res.json({ success: true, data: publicEvents });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ইভেন্ট লোড করা যায়নি।') });
    }
  });

  app.post('/api/cms/events', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = stripCmsDangerousKeys(req.body);
      const title = String(body.title || body.title_bn || '').trim();
      if (!title || title.length > 300) {
        return res.status(400).json({ success: false, error: 'ইভেন্ট বা সংবাদের শিরোনাম বাধ্যতামূলক (সর্বোচ্চ ৩০০ অক্ষর)।' });
      }
      if (!isSafeMediaUrl(body.image_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ ইভেন্ট ছবির লিংক প্রদান করা হয়েছে।' });
      }
      const eventItem = await createEvent({
        ...body,
        institution_id: tenantId,
      });
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'CMS_EVENTS',
        target_id: String(eventItem?.id || ''),
        details: `ইভেন্ট তৈরি: ${title}`,
      });
      createServerPortalNotification(tenantId, {
        institution_id: tenantId,
        target_portal: 'all',
        title: `নতুন আয়োজন: ${title}`,
        message: `${title}${body.date ? ` (তারিখ: ${String(body.date)})` : ''}। বিস্তারিত নোটিশ ও ইভেন্ট বোর্ডে দেখুন।`,
        category: 'notice',
        type: 'notice',
        meta: { date: body.date ? String(body.date) : undefined, method: 'Institutional Event', action_view: 'notice_board' },
      });
      res.json({ success: true, data: eventItem });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ইভেন্ট সংরক্ষণ করা যায়নি।') });
    }
  });

  app.put('/api/cms/events/:id', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = stripCmsDangerousKeys(req.body);
      if (body.image_url !== undefined && !isSafeMediaUrl(body.image_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ ইভেন্ট ছবির লিংক প্রদান করা হয়েছে।' });
      }
      const updated = await updateEventDb(req.params.id, body, tenantId);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'CMS_EVENTS',
        target_id: String(req.params.id || ''),
        details: `ইভেন্ট আপডেট: ${String(updated?.title || req.params.id)}`,
      });
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ success: false, error: toSafeClientError(e, 'ইভেন্ট আপডেট করা যায়নি।') });
    }
  });

  app.delete('/api/cms/events/:id', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      await deleteEvent(req.params.id, tenantId);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'DELETE',
        module: 'CMS_EVENTS',
        target_id: String(req.params.id || ''),
        details: `ইভেন্ট মুছে ফেলা হয়েছে: ${req.params.id}`,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ success: false, error: toSafeClientError(e, 'ইভেন্ট মুছে ফেলা যায়নি।') });
    }
  });

  app.get('/api/cms/pages', async (req, res) => {
    try {
      const tenantId = extractTenantId(req);
      const pages = await getPages(tenantId);
      if (isSameTenantMemberRequest(req, tenantId)) {
        return res.json({ success: true, data: pages });
      }
      const publicPages = (pages || []).filter((p: any) => {
        const meta = p?.metaPayload || {};
        return p?.is_published !== false && meta.is_published !== false && p?.is_public !== false && meta.is_public !== false;
      });
      res.json({ success: true, data: publicPages });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'পৃষ্ঠা লোড করা যায়নি।') });
    }
  });

  app.post('/api/cms/pages', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = stripCmsDangerousKeys(req.body);
      const title = String(body.title || '').trim();
      const slug = String(body.slug || '').trim();
      const content = String(body.content || '');
      if (!title || title.length > 200) {
        return res.status(400).json({ success: false, error: 'পৃষ্ঠার শিরোনাম বাধ্যতামূলক (সর্বোচ্চ ২০০ অক্ষর)।' });
      }
      if (slug.length > 120 || content.length > 50000) {
        return res.status(400).json({ success: false, error: 'পৃষ্ঠার স্লাগ বা কনটেন্ট অনুমোদিত সীমা অতিক্রম করেছে।' });
      }
      const page = await createPage({
        ...body,
        title,
        slug: slug || undefined,
        content,
        institution_id: tenantId,
      });
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'CMS_PAGES',
        target_id: String(page?.id || slug || title),
        details: `ওয়েব পৃষ্ঠা সংরক্ষণ: ${title}`,
      });
      res.json({ success: true, data: page });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'পৃষ্ঠা সংরক্ষণ করা যায়নি।') });
    }
  });

  app.delete('/api/cms/pages/:id', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      await deletePage(req.params.id, tenantId);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'DELETE',
        module: 'CMS_PAGES',
        target_id: String(req.params.id || ''),
        details: `ওয়েব পৃষ্ঠা মুছে ফেলা হয়েছে: ${req.params.id}`,
      });
      res.json({ success: true });
    } catch (e: any) {
      res.status(500).json({ success: false, error: toSafeClientError(e, 'পৃষ্ঠা মুছে ফেলা যায়নি।') });
    }
  });

  app.get('/api/cms/media', async (req, res) => {
    try {
      const tenantId = extractTenantId(req);
      const media = await getCMSMedia(tenantId);
      if (isSameTenantMemberRequest(req, tenantId)) {
        return res.json({ success: true, data: media });
      }
      const filterPublic = (list: any[]) =>
        (Array.isArray(list) ? list : []).filter(
          (item: any) => item?.is_published !== false && item?.is_public !== false
        );
      res.json({
        success: true,
        data: {
          gallery: filterPublic(media?.gallery),
          videos: filterPublic(media?.videos),
          downloads: filterPublic(media?.downloads),
        },
      });
    } catch (e: any) {
      res.status(500).json({ success: false, error: toSafeClientError(e, 'মিডিয়া লোড করা যায়নি।') });
    }
  });

  app.put('/api/cms/media', verifyTenantGuard, requireRoles(CMS_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const { type, items } = req.body || {};
      if (!type || !['gallery', 'videos', 'downloads'].includes(type) || !Array.isArray(items)) {
        return res.status(400).json({ success: false, error: 'Invalid media type or items array' });
      }
      if (items.length > 100) {
        return res.status(400).json({ success: false, error: 'একসাথে সর্বোচ্চ ১০০টি মিডিয়া আইটেম সংরক্ষণ করা যাবে।' });
      }
      const ytIdPattern = /^[a-zA-Z0-9_-]{11}$/;
      const sanitizedItems: any[] = [];
      for (const rawIt of items) {
        if (!rawIt || typeof rawIt !== 'object' || Array.isArray(rawIt)) continue;
        const it = stripCmsDangerousKeys(rawIt);
        if (
          !isSafeMediaUrl(it.cover_image, true) ||
          !isSafeMediaUrl(it.video_url, true) ||
          !isSafeMediaUrl(it.thumbnail_url, true) ||
          !isSafeMediaUrl(it.file_url, true)
        ) {
          return res.status(400).json({ success: false, error: 'অবৈধ মিডিয়া বা ডাউনলোড লিংক পাওয়া গেছে।' });
        }
        if (it.youtube_id !== undefined && it.youtube_id !== '' && !ytIdPattern.test(String(it.youtube_id))) {
          return res.status(400).json({ success: false, error: 'অবৈধ YouTube ভিডিও আইডি প্রদান করা হয়েছে।' });
        }
        if (Array.isArray(it.images)) {
          if (it.images.length > 30) {
            return res.status(400).json({ success: false, error: 'প্রতিটি অ্যালবামে সর্বোচ্চ ৩০টি ছবি সংরক্ষণ করা যাবে।' });
          }
          if (it.images.some((img: any) => !isSafeMediaUrl(img, true))) {
            return res.status(400).json({ success: false, error: 'অ্যালবামে অবৈধ ছবির লিংক পাওয়া গেছে।' });
          }
        }
        sanitizedItems.push(it);
      }
      const updated = await syncCMSMedia(type, sanitizedItems, tenantId);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'CMS_MEDIA',
        target_id: String(type),
        details: `সিএমএস মিডিয়া (${type}) আপডেট: ${sanitizedItems.length} টি আইটেম`,
      });
      res.json({ success: true, data: updated });
    } catch (e: any) {
      res.status(500).json({ success: false, error: toSafeClientError(e, 'মিডিয়া সংরক্ষণ করা যায়নি।') });
    }
  });

  // Website Config Routes (Server Persisted for Settings & CMS)
  app.get('/api/website-config', async (req, res) => {
    try {
      const tenantId = extractTenantId(req);
      const config = await getWebsiteConfig(tenantId);
      res.json({ success: true, data: config });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ওয়েবসাইট কনফিগারেশন লোড করা যায়নি।') });
    }
  });

  app.get('/api/website-config/all', async (req, res) => {
    try {
      await ensureAuthStoresHydrated();
      const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
      const verifiedSession = verifyServerSessionToken(sessionToken);
      const hasValidSuperSession = Boolean(
        verifiedSession &&
          (verifiedSession.is_super_admin ||
            verifiedSession.role === 'super_admin' ||
            (Array.isArray(verifiedSession.roles) && verifiedSession.roles.includes('super_admin')))
      );

      if (hasValidSuperSession) {
        const all = await getAllWebsiteConfigs();
        return res.json({ success: true, data: all });
      }

      const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
      const singleConfig = await getWebsiteConfig(tenantId);
      res.json({ success: true, data: { [tenantId]: singleConfig } });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ওয়েবসাইট কনফিগারেশন লোড করা যায়নি।') });
    }
  });

  app.put('/api/website-config', verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = stripCmsDangerousKeys(req.body);
      if (
        !isSafeMediaUrl(body.hero_banner_image, true) ||
        !isSafeMediaUrl(body.featured_video_url, true) ||
        !isSafeMediaUrl(body.principal_photo, true) ||
        !isSafeMediaUrl(body.logo_url, true)
      ) {
        return res.status(400).json({ success: false, error: 'অবৈধ ব্যানার বা মিডিয়া লিংক প্রদান করা হয়েছে।' });
      }
      if (body.primary_color !== undefined && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(String(body.primary_color))) {
        return res.status(400).json({ success: false, error: 'অবৈধ ব্র্যান্ড কালার কোড (সঠিক Hex কালার দিন)।' });
      }
      const allowedThemes = ['classic_islamic', 'modern_academy', 'university_portal'];
      if (body.layout_theme !== undefined && !allowedThemes.includes(String(body.layout_theme))) {
        return res.status(400).json({ success: false, error: 'অবৈধ ওয়েবসাইট লেআউট থিম নির্বাচন করা হয়েছে।' });
      }
      if (Array.isArray(body.banner_slides)) {
        if (body.banner_slides.length > 15) {
          return res.status(400).json({ success: false, error: 'স্লাইডারে সর্বোচ্চ ১৫টি স্লাইড যুক্ত করা যাবে।' });
        }
        if (body.banner_slides.some((s: any) => s && !isSafeMediaUrl(s.image_url, true))) {
          return res.status(400).json({ success: false, error: 'স্লাইডারে অবৈধ ছবির লিংক পাওয়া গেছে।' });
        }
        body.banner_slides = body.banner_slides.map((s: any) => stripCmsDangerousKeys(s));
      }
      if (body.social_links && typeof body.social_links === 'object') {
        const cleanSocial: Record<string, string> = {};
        for (const [k, u] of Object.entries(body.social_links)) {
          if (CMS_DANGEROUS_KEYS.has(k)) continue;
          if (u && !isSafeMediaUrl(u, true)) {
            return res.status(400).json({ success: false, error: 'অবৈধ সোশ্যাল মিডিয়া লিংক প্রদান করা হয়েছে।' });
          }
          if (typeof u === 'string') cleanSocial[k] = u.trim().slice(0, 500);
        }
        body.social_links = cleanSocial;
      }
      const updated = await updateWebsiteConfigDb(tenantId, body);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'WEBSITE_CONFIG',
        target_id: tenantId,
        details: `ওয়েবসাইট থিম ও কনফিগারেশন আপডেট করা হয়েছে`,
      });
      res.json({ success: true, data: updated });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ওয়েবসাইট কনফিগারেশন সংরক্ষণ করা যায়নি।') });
    }
  });
}
