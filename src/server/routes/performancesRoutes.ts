import express, { type Express } from 'express';
import fs from 'fs';
import path from 'path';
import {
  verifyTenantGuard,
  requireRoles,
  verifyServerSessionToken,
  signPerformanceMediaQuery,
  verifyPerformanceMediaSignature,
  ACADEMIC_WRITE_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractSessionCookie } from '../../middleware/authCrypto.ts';
import {
  getStudentPerformances,
  createStudentPerformance,
  updateStudentPerformance,
  deleteStudentPerformance,
  likeStudentPerformance,
} from '../../db/performances.ts';
import { extractTenantId, resolveInstitutionStringId } from '../../db/tenant.ts';
import { extractClientIp, verifyVideoMagicBytes } from '../../middleware/security.ts';
import {
  ADMIN_INSTITUTION_ROLES,
  resolveAuthorizedTenantId,
  resolveCallerStudentIds,
  isSafeMediaUrl,
} from '../serverHelpers.ts';
import { getStudents } from '../../db/students.ts';
import { toSafeClientError } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { createServerPortalNotification } from '../../db/portalNotifications.ts';

const PERF_DANGEROUS_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  'metaPayload',
  'institution_id',
  'institutionId',
  'likes_count',
  'liked_actors',
  'likedBy',
]);

const ALLOWED_PERF_STATUSES = new Set(['Pending', 'Approved', 'Rejected']);
const ALLOWED_MEDIA_TYPES = new Set(['photo', 'video']);

function sanitizePerformancePayload(raw: any, isCreate = false): Record<string, any> {
  const clean: Record<string, any> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
  for (const key of Object.keys(raw)) {
    if (PERF_DANGEROUS_KEYS.has(key)) continue;
    if (!isCreate && (key === 'id' || key === 'created_at')) continue;
    const val = raw[key];
    if (typeof val === 'string') {
      clean[key] = val.trim().slice(0, key === 'remarks' ? 2000 : key === 'media_url' || key === 'thumbnail_url' ? 400000 : 250);
    } else if (typeof val === 'boolean' || typeof val === 'number') {
      clean[key] = val;
    } else if (Array.isArray(val) && (key === 'student_ids' || key === 'student_names')) {
      clean[key] = val.slice(0, 100).map((item) => String(item ?? '').trim().slice(0, 120)).filter(Boolean);
    }
  }
  if (clean.media_type !== undefined) {
    clean.media_type = ALLOWED_MEDIA_TYPES.has(String(clean.media_type)) ? String(clean.media_type) : 'photo';
  }
  if (clean.approval_status !== undefined) {
    clean.approval_status = ALLOWED_PERF_STATUSES.has(String(clean.approval_status))
      ? String(clean.approval_status)
      : 'Pending';
  }
  if (clean.is_public !== undefined) {
    clean.is_public = Boolean(clean.is_public);
  }
  return clean;
}

export function isPublicApprovedPerformance(item: any): boolean {
  if (!item || typeof item !== 'object') return false;
  if (item.is_public !== true) return false;
  return String(item.approval_status || '').trim().toLowerCase() === 'approved';
}

function attachSignedMediaUrlIfPrivate(item: any): any {
  if (!item || typeof item !== 'object' || isPublicApprovedPerformance(item)) return item;
  const rawUrl = typeof item.media_url === 'string' ? item.media_url.trim() : '';
  const match = rawUrl.match(/^\/api\/media\/performances\/([^/?#]+)\/([^/?#]+)$/);
  if (!match) return item;
  const tenantPart = decodeURIComponent(match[1]);
  const filePart = decodeURIComponent(match[2]);
  const signedQuery = signPerformanceMediaQuery(tenantPart, filePart, 2 * 60 * 60);
  return {
    ...item,
    media_url: `${rawUrl}?${signedQuery}`,
  };
}

export function sanitizePerformanceForViewer(
  item: any,
  viewerActorKey?: string,
  allowPrivateSignedUrl = false
) {
  if (!item || typeof item !== 'object') return item;
  const { liked_actors, ...rest } = item;
  const withSigned = allowPrivateSignedUrl ? attachSignedMediaUrlIfPrivate(rest) : rest;
  if (viewerActorKey && Array.isArray(liked_actors) && liked_actors.includes(viewerActorKey)) {
    return { ...withSigned, liked_actors: [viewerActorKey] };
  }
  return withSigned;
}

export function registerPerformancesRoutes(app: Express) {
  // Student Performance Routes (Server Persisted)
  app.get('/api/student-performances', async (req, res) => {
    try {
      const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
      const list = await getStudentPerformances(tenantId);
      const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
      const verifiedSession = verifyServerSessionToken(sessionToken);
      const callerRole = String(verifiedSession?.role || '');
      const callerRoles: string[] = verifiedSession
        ? Array.isArray(verifiedSession.roles) && verifiedSession.roles.length > 0
          ? verifiedSession.roles
          : [callerRole]
        : [];
      const callerUid = String(verifiedSession?.uid || '');

      const isAuthorizedStaff = Boolean(
        verifiedSession &&
          (verifiedSession.is_super_admin ||
            callerRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(r) || ACADEMIC_WRITE_ROLES.includes(r))) &&
          (verifiedSession.is_super_admin ||
            resolveInstitutionStringId(verifiedSession.institution_id) === tenantId)
      );

      if (isAuthorizedStaff) {
        return res.json({
          success: true,
          data: (list || []).map((item: any) => sanitizePerformanceForViewer(item, callerUid, true)),
        });
      }

      const isSameTenantLearner = Boolean(
        verifiedSession &&
          callerUid &&
          callerRoles.some((r) => r === 'student' || r === 'guardian') &&
          resolveInstitutionStringId(verifiedSession.institution_id || tenantId) === tenantId
      );

      if (isSameTenantLearner) {
        const allowedIds = await resolveCallerStudentIds(tenantId, callerUid);
        const scoped = (list || [])
          .filter((item: any) => {
            if (isPublicApprovedPerformance(item)) return true;
            const linkedIds = Array.isArray(item.student_ids) ? item.student_ids : [];
            return linkedIds.some((sid: any) => allowedIds.has(String(sid)));
          })
          .map((item: any) => sanitizePerformanceForViewer(item, callerUid, true));
        return res.json({ success: true, data: scoped });
      }

      const publicList = (list || [])
        .filter(isPublicApprovedPerformance)
        .map((item: any) => sanitizePerformanceForViewer(item));
      res.json({ success: true, data: publicList });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'পারফরম্যান্স তালিকা লোড করা যায়নি।') });
    }
  });

  app.post('/api/student-performances', verifyTenantGuard, requireRoles(ACADEMIC_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = req.body || {};
      const title = String(body.title || '').trim();
      if (!title || title.length > 250) {
        return res.status(400).json({ success: false, error: 'পারফরম্যান্সের শিরোনাম বাধ্যতামূলক (সর্বোচ্চ ২৫০ অক্ষর)।' });
      }
      if (!isSafeMediaUrl(body.media_url, true) || !isSafeMediaUrl(body.thumbnail_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ মিডিয়া বা থাম্বনেইল লিংক প্রদান করা হয়েছে।' });
      }
      const cleanPayload = sanitizePerformancePayload(body, true);
      const userRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
        ? (req.user as any).roles
        : req.user?.role
        ? [String(req.user.role)]
        : [];
      const canApprovePublic = Boolean(
        req.user?.is_super_admin || userRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(String(r)))
      );
      if (!canApprovePublic) {
        cleanPayload.is_public = false;
        cleanPayload.approval_status = 'Pending';
      } else if (cleanPayload.approval_status === undefined) {
        cleanPayload.approval_status = cleanPayload.is_public ? 'Approved' : 'Pending';
      }
      if (Array.isArray(cleanPayload.student_ids) && cleanPayload.student_ids.length > 0) {
        const tenantStudents = await getStudents(tenantId);
        if (tenantStudents.length > 0) {
          const validStudentKeys = new Set<string>();
          for (const st of tenantStudents) {
            if (st?.id) validStudentKeys.add(String(st.id));
            if (st?.student_id) validStudentKeys.add(String(st.student_id));
            if (st?.studentId) validStudentKeys.add(String(st.studentId));
          }
          const matchedIds = cleanPayload.student_ids.filter((sid: string) => validStudentKeys.has(sid));
          if (matchedIds.length === 0) {
            return res.status(400).json({ success: false, error: 'নির্বাচিত শিক্ষার্থী এই প্রতিষ্ঠানে পাওয়া যায়নি।' });
          }
          cleanPayload.student_ids = matchedIds;
        }
      }
      const clampedScore =
        body.score !== undefined && body.score !== '' && Number.isFinite(Number(body.score))
          ? Math.max(0, Math.min(100, Number(body.score)))
          : undefined;
      const item = await createStudentPerformance({
        ...cleanPayload,
        title,
        score: clampedScore,
        institution_id: tenantId,
      });
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'STUDENT_PERFORMANCE',
        target_id: String(item?.id || ''),
        details: `পারফরম্যান্স যুক্ত: ${title}`,
      });
      createServerPortalNotification(tenantId, {
        institution_id: tenantId,
        target_portal: 'admin',
        title: `নতুন শিক্ষার্থী পারফরম্যান্স: ${title}`,
        message: `${title} যুক্ত করা হয়েছে${cleanPayload.is_public ? ' (পাবলিক অনুমোদিত)' : ' (অনুমোদনের অপেক্ষায়)'}।`,
        category: 'performance',
        type: 'system',
        meta: { method: 'Performance Hub', action_view: 'student_performance' },
      });
      if (cleanPayload.is_public || cleanPayload.approval_status === 'Approved') {
        const linkedIds: string[] = Array.isArray(cleanPayload.student_ids) ? cleanPayload.student_ids : [];
        if (linkedIds.length > 0) {
          linkedIds.slice(0, 15).forEach((sid) => {
            createServerPortalNotification(tenantId, {
              institution_id: tenantId,
              target_portal: 'student_guardian',
              recipient_id: sid,
              title: `পারফরম্যান্স প্রকাশিত: ${title}`,
              message: `অভিনন্দন! "${title}" পারফরম্যান্সটি অনুমোদিত হয়ে পোর্টাল ও পাবলিক গ্যালারিতে প্রকাশিত হয়েছে।`,
              category: 'performance',
              type: 'notice',
              meta: { method: 'Performance Approved', action_view: 'student_portal' },
            });
          });
        }
      }

      res.json({ success: true, data: item });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'পারফরম্যান্স সংরক্ষণ করা যায়নি।') });
    }
  });

  app.put('/api/student-performances/:id', verifyTenantGuard, requireRoles(ACADEMIC_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = req.body || {};
      if (body.title !== undefined && (!String(body.title).trim() || String(body.title).trim().length > 250)) {
        return res.status(400).json({ success: false, error: 'পারফরম্যান্সের শিরোনাম খালি বা অতিরিক্ত দীর্ঘ রাখা যাবে না।' });
      }
      if (
        (body.media_url !== undefined && !isSafeMediaUrl(body.media_url, true)) ||
        (body.thumbnail_url !== undefined && !isSafeMediaUrl(body.thumbnail_url, true))
      ) {
        return res.status(400).json({ success: false, error: 'অবৈধ মিডিয়া বা থাম্বনেইল লিংক প্রদান করা হয়েছে।' });
      }
      const patch = sanitizePerformancePayload(body, false);
      const userRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
        ? (req.user as any).roles
        : req.user?.role
        ? [String(req.user.role)]
        : [];
      const canApprovePublic = Boolean(
        req.user?.is_super_admin || userRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(String(r)))
      );
      if (!canApprovePublic) {
        delete patch.approval_status;
        if (patch.is_public === true) {
          patch.is_public = false;
        }
      }
      if (Array.isArray(patch.student_ids) && patch.student_ids.length > 0) {
        const tenantStudents = await getStudents(tenantId);
        if (tenantStudents.length > 0) {
          const validStudentKeys = new Set<string>();
          for (const st of tenantStudents) {
            if (st?.id) validStudentKeys.add(String(st.id));
            if (st?.student_id) validStudentKeys.add(String(st.student_id));
            if (st?.studentId) validStudentKeys.add(String(st.studentId));
          }
          const matchedIds = patch.student_ids.filter((sid: string) => validStudentKeys.has(sid));
          if (matchedIds.length === 0) {
            return res.status(400).json({ success: false, error: 'নির্বাচিত শিক্ষার্থী এই প্রতিষ্ঠানে পাওয়া যায়নি।' });
          }
          patch.student_ids = matchedIds;
        }
      }
      if (patch.score !== undefined && patch.score !== '' && Number.isFinite(Number(patch.score))) {
        patch.score = Math.max(0, Math.min(100, Number(patch.score)));
      }
      const item = await updateStudentPerformance(req.params.id, patch, tenantId);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'STUDENT_PERFORMANCE',
        target_id: String(req.params.id || ''),
        details: `পারফরম্যান্স আপডেট: ${String(item?.title || req.params.id)}`,
      });
      if (patch.is_public === true || patch.approval_status === 'Approved') {
        const linkedIds: string[] = Array.isArray((item as any)?.student_ids)
          ? (item as any).student_ids
          : Array.isArray((item as any)?.metaPayload?.student_ids)
          ? (item as any).metaPayload.student_ids
          : Array.isArray(patch.student_ids)
          ? patch.student_ids
          : [];
        const perfTitle = String((item as any)?.title || patch.title || 'শিক্ষার্থী পারফরম্যান্স');
        linkedIds.slice(0, 15).forEach((sid) => {
          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'student_guardian',
            recipient_id: String(sid),
            title: `পারফরম্যান্স অনুমোদিত: ${perfTitle}`,
            message: `অভিনন্দন! "${perfTitle}" পাবলিক প্রদর্শনের জন্য অনুমোদিত হয়েছে।`,
            category: 'performance',
            type: 'notice',
            meta: { method: 'Performance Approved', action_view: 'student_portal' },
          });
        });
      }

      res.json({ success: true, data: item });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'পারফরম্যান্স আপডেট করা যায়নি।') });
    }
  });

  app.delete('/api/student-performances/:id', verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      await deleteStudentPerformance(req.params.id, tenantId);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'DELETE',
        module: 'STUDENT_PERFORMANCE',
        target_id: String(req.params.id || ''),
        details: `পারফরম্যান্স মুছে ফেলা হয়েছে: ${req.params.id}`,
      });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'পারফরম্যান্স মুছে ফেলা যায়নি।') });
    }
  });

  // Dedicated Student Performance Binary Video Upload (MP4/WebM/MOV <= 25MB, stored outside JSON DB)
  app.post(
    '/api/student-performances/upload-video',
    verifyTenantGuard,
    requireRoles(ACADEMIC_WRITE_ROLES),
    express.raw({
      type: ['video/mp4', 'video/webm', 'video/quicktime', 'application/octet-stream'],
      limit: '26mb',
    }),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const rawBody = req.body;
        if (!Buffer.isBuffer(rawBody) || rawBody.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'বৈধ ভিডিও ফাইল পাওয়া যায়নি। অনুগ্রহ করে MP4, WebM বা MOV ভিডিও নির্বাচন করুন।',
          });
        }
        const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
        if (rawBody.length > MAX_VIDEO_BYTES) {
          return res.status(413).json({
            success: false,
            error: 'ভিডিও ফাইলটি সর্বোচ্চ ২৫ মেগাবাইট (25 MB) হতে পারবে।',
          });
        }

        const detected = verifyVideoMagicBytes(rawBody);
        if (!detected) {
          return res.status(400).json({
            success: false,
            error: 'ফাইলটি বৈধ MP4, WebM বা MOV ভিডিও নয়। অনুগ্রহ করে সঠিক ভিডিও ফাইল দিন।',
          });
        }

        const safeTenantDir = tenantId.replace(/[^a-zA-Z0-9_-]/g, '') || 'inst-001';
        const baseUploadsDir = path.resolve(process.cwd(), 'data', 'uploads');
        const perfDir = path.resolve(baseUploadsDir, safeTenantDir, 'performances');
        if (!perfDir.startsWith(baseUploadsDir + path.sep)) {
          return res.status(400).json({ success: false, error: 'Invalid tenant storage path' });
        }

        await fs.promises.mkdir(perfDir, { recursive: true });
        const randSuffix = Math.random().toString(36).slice(2, 8);
        const fileName = `perf_${Date.now()}_${randSuffix}.${detected.ext}`;
        const fullFilePath = path.resolve(perfDir, fileName);
        if (!fullFilePath.startsWith(perfDir + path.sep)) {
          return res.status(400).json({ success: false, error: 'Invalid file destination path' });
        }

        await fs.promises.writeFile(fullFilePath, rawBody);
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'CREATE',
          module: 'STUDENT_PERFORMANCE',
          target_id: fileName,
          details: `পারফরম্যান্স ভিডিও আপলোড (${Math.round(rawBody.length / 1024)} KB)`,
        });

        const publicStreamUrl = `/api/media/performances/${encodeURIComponent(safeTenantDir)}/${encodeURIComponent(fileName)}`;
        res.json({
          success: true,
          data: {
            url: publicStreamUrl,
            mimeType: detected.mime,
            sizeBytes: rawBody.length,
            fileName,
          },
        });
      } catch (error: any) {
        res.status(500).json({ success: false, error: toSafeClientError(error, 'ভিডিও আপলোড করতে সমস্যা হয়েছে।') });
      }
    }
  );

  // HTTP 206 Byte-Range Video Streaming Route for Student Performance Videos
  app.get('/api/media/performances/:tenantId/:fileName', async (req, res) => {
    try {
      const rawTenant = String(req.params.tenantId || '').trim();
      const rawFile = String(req.params.fileName || '').trim();
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(rawTenant) || !/^[a-zA-Z0-9_.-]+\.(mp4|webm|mov)$/i.test(rawFile)) {
        return res.status(400).json({ success: false, error: 'Invalid media path' });
      }

      const tenantId = resolveInstitutionStringId(rawTenant);
      const baseUploadsDir = path.resolve(process.cwd(), 'data', 'uploads');
      const perfDir = path.resolve(baseUploadsDir, rawTenant, 'performances');
      const targetFile = path.resolve(perfDir, rawFile);
      if (!perfDir.startsWith(baseUploadsDir + path.sep) || !targetFile.startsWith(perfDir + path.sep)) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }

      // Authorize against persisted performance metadata: public only if explicitly public & approved
      const tenantPerfs = await getStudentPerformances(tenantId);
      const expectedSuffix = `/api/media/performances/${rawTenant}/${rawFile}`;
      const matchedPerf = (tenantPerfs || []).find((p: any) => {
        const rawUrl = String(p?.media_url || '').trim();
        if (!rawUrl) return false;
        let decoded = rawUrl;
        try {
          decoded = decodeURIComponent(rawUrl);
        } catch {
          // ignore malformed URI sequence
        }
        return rawUrl === expectedSuffix || decoded === expectedSuffix || decoded.endsWith(`/${rawFile}`);
      });

      const isPublicStream = Boolean(matchedPerf && isPublicApprovedPerformance(matchedPerf));
      const hasValidSignedQuery = verifyPerformanceMediaSignature(
        rawTenant,
        rawFile,
        req.query.exp,
        req.query.sig
      );
      if (!isPublicStream && !hasValidSignedQuery) {
        const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
        const verifiedSession = verifyServerSessionToken(sessionToken);
        const callerRole = String(verifiedSession?.role || '');
        const callerRoles: string[] = verifiedSession
          ? Array.isArray(verifiedSession.roles) && verifiedSession.roles.length > 0
            ? verifiedSession.roles.map(String)
            : callerRole
            ? [callerRole]
            : []
          : [];
        const callerUid = String(verifiedSession?.uid || '');

        const isAuthorizedStaff = Boolean(
          verifiedSession &&
            (verifiedSession.is_super_admin ||
              callerRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(r) || ACADEMIC_WRITE_ROLES.includes(r))) &&
            (verifiedSession.is_super_admin ||
              resolveInstitutionStringId(verifiedSession.institution_id) === tenantId)
        );

        let isAuthorizedLearner = false;
        if (
          !isAuthorizedStaff &&
          verifiedSession &&
          callerUid &&
          matchedPerf &&
          callerRoles.some((r) => r === 'student' || r === 'guardian') &&
          resolveInstitutionStringId(verifiedSession.institution_id || tenantId) === tenantId
        ) {
          const allowedIds = await resolveCallerStudentIds(tenantId, callerUid);
          const linkedIds = Array.isArray(matchedPerf.student_ids) ? matchedPerf.student_ids : [];
          isAuthorizedLearner = linkedIds.some((sid: any) => allowedIds.has(String(sid)));
        }

        if (!isAuthorizedStaff && !isAuthorizedLearner) {
          return res.status(403).json({ success: false, error: 'এই মিডিয়া ফাইলটি দেখার অনুমতি নেই।' });
        }
      }

      if (!fs.existsSync(targetFile)) {
        return res.status(404).json({ success: false, error: 'ভিডিও ফাইলটি খুঁজে পাওয়া যায়নি।' });
      }

      const stat = await fs.promises.stat(targetFile);
      const fileSize = stat.size;
      const lower = rawFile.toLowerCase();
      const contentType = lower.endsWith('.webm')
        ? 'video/webm'
        : lower.endsWith('.mov')
        ? 'video/quicktime'
        : 'video/mp4';

      const rangeHeader = req.headers.range;
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', isPublicStream ? 'public, max-age=86400' : 'private, no-store');

      if (rangeHeader) {
        const parts = rangeHeader.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : Math.min(start + 2 * 1024 * 1024 - 1, fileSize - 1);
        if (Number.isNaN(start) || start < 0 || start >= fileSize || end >= fileSize || start > end) {
          res.status(416).setHeader('Content-Range', `bytes */${fileSize}`);
          return res.end();
        }
        const chunkSize = end - start + 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Content-Type': contentType,
        });
        const stream = fs.createReadStream(targetFile, { start, end });
        stream.on('error', () => {
          if (!res.headersSent) res.status(500).end();
        });
        return stream.pipe(res);
      }

      res.writeHead(200, {
        'Content-Length': fileSize,
        'Content-Type': contentType,
        'Accept-Ranges': 'bytes',
      });
      const stream = fs.createReadStream(targetFile);
      stream.on('error', () => {
        if (!res.headersSent) res.status(500).end();
      });
      return stream.pipe(res);
    } catch (error: any) {
      if (!res.headersSent) {
        res.status(500).json({ success: false, error: toSafeClientError(error, 'ভিডিও স্ট্রিমিংয়ে সমস্যা হয়েছে।') });
      }
    }
  });

  app.post('/api/student-performances/:id/like', async (req, res) => {
    try {
      const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
      const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
      const verifiedSession = verifyServerSessionToken(sessionToken);
      const callerRole = String(verifiedSession?.role || '');
      const callerRoles: string[] = verifiedSession
        ? Array.isArray(verifiedSession.roles) && verifiedSession.roles.length > 0
          ? verifiedSession.roles.map(String)
          : callerRole
          ? [callerRole]
          : []
        : [];
      const callerUid = String(verifiedSession?.uid || '');

      const list = await getStudentPerformances(tenantId);
      const target = (list || []).find((p: any) => p.id === req.params.id);
      if (!target) {
        return res.status(404).json({ success: false, error: 'পারফরম্যান্স পাওয়া যায়নি।' });
      }

      if (!isPublicApprovedPerformance(target)) {
        const isSameTenantMember = Boolean(
          verifiedSession &&
            (verifiedSession.is_super_admin ||
              resolveInstitutionStringId(verifiedSession.institution_id) === tenantId)
        );
        if (!isSameTenantMember) {
          return res.status(403).json({ success: false, error: 'এই পারফরম্যান্সটি পাবলিকের জন্য উন্মুক্ত নয়।' });
        }
        const isStaffMember = Boolean(
          verifiedSession?.is_super_admin ||
            callerRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(r) || ACADEMIC_WRITE_ROLES.includes(r))
        );
        if (!isStaffMember && callerRoles.some((r) => r === 'student' || r === 'guardian')) {
          const allowedIds = await resolveCallerStudentIds(tenantId, callerUid);
          const linkedIds = Array.isArray(target.student_ids) ? target.student_ids : [];
          if (!linkedIds.some((sid: any) => allowedIds.has(String(sid)))) {
            return res.status(403).json({ success: false, error: 'এই পারফরম্যান্সে অ্যাক্সেসের অনুমতি নেই।' });
          }
        }
      }

      const actorKey = verifiedSession?.uid || extractClientIp(req);
      const item = await likeStudentPerformance(req.params.id, tenantId, actorKey);
      res.json({ success: true, data: sanitizePerformanceForViewer(item, actorKey) });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'লাইক সংরক্ষণ করা যায়নি।') });
    }
  });
}
