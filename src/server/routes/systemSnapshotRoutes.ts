import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { updateStudent } from '../../db/students.ts';
import { updateAdmission } from '../../db/admissions.ts';
import { updateTeacher, updateStaff } from '../../db/teachers.ts';
import { createBulkAttendanceRecords } from '../../db/attendance.ts';
import { updateExamDb, createExamMarks } from '../../db/exams.ts';
import { getTransactions, createTransaction, updateInvoice } from '../../db/finance.ts';
import { updateNoticeDb, updateEventDb, syncCMSMedia } from '../../db/cms.ts';
import { updateInstitutionDb } from '../../db/institutions.ts';
import { updateStudentPerformance } from '../../db/performances.ts';
import { updateWebsiteConfigDb } from '../../db/websiteConfig.ts';
import {
  updateTenantCurriculumDb,
  updateTenantGatewaysDb,
  updateTenantSecuritySettingsDb,
  saveTenantSnapshotDb,
  getTenantSnapshotsDb,
  updateTenantExtendedCollectionsDb,
} from '../../db/settings.ts';
import { ADMIN_INSTITUTION_ROLES, resolveAuthorizedTenantId, isSafeMediaUrl } from '../serverHelpers.ts';
import {
  sanitizePaymentGatewayEntry,
  sanitizeSmsGatewayEntry,
  isSafeExternalGatewayUrl,
} from '../financeValidators.ts';
import { rateLimiter } from '../../middleware/security.ts';
import { withKeyLock, toSafeClientError } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';

const MEDIA_KEY_RE = /(url|photo|avatar|logo|seal|signature|image|file|attachment|thumbnail|video)$/i;
const FORBIDDEN_RESTORE_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'is_super_admin']);

function sanitizeRestoredRecord<T>(input: T, depth = 0): T {
  if (depth > 8 || input === null || input === undefined) return input;
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeRestoredRecord(item, depth + 1)) as unknown as T;
  }
  if (typeof input === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(input as Record<string, any>)) {
      if (FORBIDDEN_RESTORE_KEYS.has(k)) continue;
      if (typeof v === 'string' && MEDIA_KEY_RE.test(k)) {
        if (v !== '' && !isSafeMediaUrl(v, true)) {
          out[k] = '';
          continue;
        }
      }
      out[k] = sanitizeRestoredRecord(v, depth + 1);
    }
    return out as T;
  }
  return input;
}

export function registerSystemSnapshotRoutes(app: Express) {
  app.get('/api/system/snapshots', verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const snapshots = await getTenantSnapshotsDb(tenantId);
      res.json({ success: true, data: snapshots });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.post('/api/system/snapshots', rateLimiter(60000, 15, 'system_snapshots_write'), verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const rawBody = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      const sanitizedSnapshot = sanitizeRestoredRecord(rawBody);
      const snapshots = await saveTenantSnapshotDb(tenantId, sanitizedSnapshot);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'DISASTER_RECOVERY',
        target_id: String((sanitizedSnapshot as any).id || tenantId),
        details: `প্রতিষ্ঠানের সিস্টেম ব্যাকআপ স্ন্যাপশট সংরক্ষণ করা হয়েছে (${tenantId})।`,
        severity: 'medium',
        compliance_tag: 'SNAPSHOT_CREATED',
      });
      res.json({ success: true, data: snapshots });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  // Disaster Recovery Snapshot Restore Endpoint (Syncs restored backup package to server DB/stores)
  app.post('/api/system/restore-snapshot', rateLimiter(60000, 8, 'system_snapshot_restore'), verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const userRoles = Array.isArray((req.user as any)?.roles) ? (req.user as any).roles : [];
      const isSuper = Boolean(req.user?.is_super_admin || req.user?.role === 'super_admin' || userRoles.includes('super_admin'));
      const rawPayload = req.body?.payload || req.body || {};
      if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
        return res.status(400).json({ success: false, error: 'অবৈধ ব্যাকআপ স্ন্যাপশট প্যাকেজ।' });
      }
      const payload = sanitizeRestoredRecord(rawPayload);

      await withKeyLock(`restore:${tenantId}`, async () => {
        if (payload.institution && typeof payload.institution === 'object') {
          const safeInstPatch = { ...payload.institution, id: tenantId };
          delete safeInstPatch._tenant_settings_sync;
          delete safeInstPatch._website_config_sync;
          if (!isSuper) {
            delete safeInstPatch.status;
            delete safeInstPatch.subscription_plan;
            delete safeInstPatch.subscription_status;
            delete safeInstPatch.ai_quota_limit;
            delete safeInstPatch.sms_balance;
            delete safeInstPatch.is_verified;
            // Block tenant-level domain hijacking via snapshot restore
            delete safeInstPatch.domain;
            delete safeInstPatch.subdomain;
            delete safeInstPatch.custom_domain;
            delete safeInstPatch.custom_domains;
            delete safeInstPatch.domain_bindings;
            delete safeInstPatch.verified_domains;
          }
          await updateInstitutionDb(tenantId, safeInstPatch);
        }
        if (payload.websiteConfig && typeof payload.websiteConfig === 'object') {
          await updateWebsiteConfigDb(tenantId, { ...payload.websiteConfig, institution_id: tenantId });
        }
      if (
        Array.isArray(payload.departments) ||
        Array.isArray(payload.classes) ||
        Array.isArray(payload.subjects) ||
        Array.isArray(payload.routines)
      ) {
        await updateTenantCurriculumDb(tenantId, {
          departments: Array.isArray(payload.departments)
            ? payload.departments.filter((d: any) => !d.institution_id || d.institution_id === 'all' || d.institution_id === tenantId)
            : undefined,
          classes: Array.isArray(payload.classes)
            ? payload.classes.filter((c: any) => (!c.institution_id && tenantId === 'inst-001') || c.institution_id === tenantId)
            : undefined,
          subjects: Array.isArray(payload.subjects)
            ? payload.subjects.filter((s: any) => (!s.institution_id && tenantId === 'inst-001') || s.institution_id === tenantId)
            : undefined,
          routines: Array.isArray(payload.routines)
            ? payload.routines.filter((r: any) => (!r.institution_id && tenantId === 'inst-001') || r.institution_id === tenantId)
            : undefined,
        });
      }
      if (Array.isArray(payload.paymentGateways) || Array.isArray(payload.smsGateways)) {
        const sanitizedPayGateways = Array.isArray(payload.paymentGateways)
          ? payload.paymentGateways
              .filter((g: any) => g && ((!g.institution_id && tenantId === 'inst-001') || g.institution_id === tenantId))
              .slice(0, 20)
              .map((g: any) => sanitizePaymentGatewayEntry(g, isSafeExternalGatewayUrl))
              .filter((r): r is { ok: true; data: Record<string, any> } => r.ok)
              .map((r) => ({ ...r.data, institution_id: tenantId }))
          : undefined;
        const sanitizedSmsGateways = Array.isArray(payload.smsGateways)
          ? payload.smsGateways
              .filter((g: any) => g && ((!g.institution_id && tenantId === 'inst-001') || g.institution_id === tenantId))
              .slice(0, 20)
              .map((g: any) => sanitizeSmsGatewayEntry(g, tenantId, isSafeExternalGatewayUrl))
              .filter((r): r is { ok: true; data: Record<string, any> } => r.ok)
              .map((r) => r.data)
          : undefined;

        await updateTenantGatewaysDb(tenantId, {
          paymentGateways: sanitizedPayGateways,
          smsGateways: sanitizedSmsGateways,
        });
      }
      if (payload.securitySettings && typeof payload.securitySettings === 'object') {
        await updateTenantSecuritySettingsDb(tenantId, payload.securitySettings);
      }
      const runInBatches = async <T>(items: T[], batchSize: number, fn: (item: T) => Promise<any>) => {
        for (let i = 0; i < items.length; i += batchSize) {
          await Promise.all(items.slice(i, i + batchSize).map(fn));
        }
      };

      const matchRestoreTenant = (instId?: string, altInstId?: string) => {
        const effective = instId || altInstId;
        return (!effective && tenantId === 'inst-001') || effective === tenantId;
      };

      if (Array.isArray(payload.students)) {
        const validStudents = payload.students
          .slice(0, 500)
          .filter((st: any) => st && matchRestoreTenant(st.institution_id));
        await runInBatches(validStudents, 25, (st: any) =>
          updateStudent(st.id || st.student_id, { ...st, institution_id: tenantId, _upsertOnRestore: true }, tenantId)
        );
      }
      if (Array.isArray(payload.teachers)) {
        const validTeachers = payload.teachers
          .slice(0, 200)
          .filter((tc: any) => tc && matchRestoreTenant(tc.institution_id));
        await runInBatches(validTeachers, 25, (tc: any) =>
          updateTeacher(tc.id || tc.teacher_id, { ...tc, institution_id: tenantId }, tenantId)
        );
      }
      if (Array.isArray(payload.staff)) {
        const validStaff = payload.staff
          .slice(0, 200)
          .filter((sf: any) => sf && matchRestoreTenant(sf.institution_id));
        await runInBatches(validStaff, 25, (sf: any) =>
          updateStaff(sf.id || sf.employee_id, { ...sf, institution_id: tenantId }, tenantId)
        );
      }
      if (Array.isArray(payload.invoices)) {
        const validInvoices = payload.invoices
          .slice(0, 500)
          .filter((inv: any) => inv && matchRestoreTenant(inv.institution_id));
        await runInBatches(validInvoices, 25, (inv: any) =>
          updateInvoice(inv.id || inv.invoice_no, { ...inv, institution_id: tenantId }, tenantId)
        );
      }
      if (Array.isArray(payload.transactions)) {
        const existingTxList = await getTransactions(tenantId);
        const existingIds = new Set(
          (existingTxList || []).map((t: any) => String(t.id || t.voucherNo || t.voucher_no || ''))
        );
        const validTxs = payload.transactions
          .slice(0, 500)
          .filter((tx: any) => {
            if (!tx || !matchRestoreTenant(tx.institution_id)) return false;
            const txKey = String(tx.id || tx.voucher_no || tx.voucherNo || '');
            return !txKey || !existingIds.has(txKey);
          });
        await runInBatches(validTxs, 25, (tx: any) =>
          createTransaction({ ...tx, institution_id: tenantId })
        );
      }
      if (Array.isArray(payload.exams)) {
        const validExams = payload.exams
          .slice(0, 200)
          .filter((ex: any) => ex && matchRestoreTenant(ex.institution_id));
        await runInBatches(validExams, 25, (ex: any) =>
          updateExamDb(ex.id || ex.exam_id, { ...ex, institution_id: tenantId, _upsertOnRestore: true }, tenantId)
        );
      }
      if (Array.isArray(payload.admissions)) {
        const validAdmissions = payload.admissions
          .slice(0, 300)
          .filter((adm: any) => adm && matchRestoreTenant(adm.institution_id));
        await runInBatches(validAdmissions, 25, (adm: any) =>
          updateAdmission(adm.id || adm.application_no, { ...adm, institution_id: tenantId }, tenantId)
        );
      }
      if (Array.isArray(payload.notices)) {
        const validNotices = payload.notices
          .slice(0, 200)
          .filter((nt: any) => nt && matchRestoreTenant(nt.institution_id));
        await runInBatches(validNotices, 25, (nt: any) =>
          updateNoticeDb(nt.id, { ...nt, institution_id: tenantId }, tenantId)
        );
      }
      if (Array.isArray(payload.newsEvents)) {
        const validEvents = payload.newsEvents
          .slice(0, 200)
          .filter((ev: any) => ev && matchRestoreTenant(ev.institution_id));
        await runInBatches(validEvents, 25, (ev: any) =>
          updateEventDb(ev.id, { ...ev, institution_id: tenantId }, tenantId)
        );
      }
      if (Array.isArray(payload.galleryAlbums)) {
        const validGallery = payload.galleryAlbums
          .slice(0, 300)
          .filter((g: any) => g && matchRestoreTenant(g.institution_id));
        await syncCMSMedia('gallery', validGallery, tenantId);
      }
      if (Array.isArray(payload.videoGallery)) {
        const validVideos = payload.videoGallery
          .slice(0, 300)
          .filter((v: any) => v && matchRestoreTenant(v.institution_id));
        await syncCMSMedia('videos', validVideos, tenantId);
      }
      if (Array.isArray(payload.downloads)) {
        const validDownloads = payload.downloads
          .slice(0, 300)
          .filter((d: any) => d && matchRestoreTenant(d.institution_id));
        await syncCMSMedia('downloads', validDownloads, tenantId);
      }
      if (Array.isArray(payload.examMarks) && payload.examMarks.length > 0) {
        const tenantMarks = payload.examMarks
          .slice(0, 1000)
          .filter((m: any) => m && matchRestoreTenant(m.institution_id))
          .map((m: any) => ({ ...m, institution_id: tenantId }));
        if (tenantMarks.length > 0) {
          await createExamMarks(tenantMarks, tenantId);
        }
      }
      if (Array.isArray(payload.attendanceRecords) && payload.attendanceRecords.length > 0) {
        const tenantAttendance = payload.attendanceRecords
          .slice(0, 1000)
          .filter((a: any) => a && matchRestoreTenant(a.institution_id))
          .map((a: any) => ({ ...a, institution_id: tenantId }));
        if (tenantAttendance.length > 0) {
          await createBulkAttendanceRecords(tenantAttendance, tenantId);
        }
      }
      if (Array.isArray(payload.studentPerformances)) {
        const validPerfs = payload.studentPerformances
          .slice(0, 300)
          .filter((sp: any) => sp && matchRestoreTenant(sp.institution_id));
        await runInBatches(validPerfs, 25, (sp: any) =>
          updateStudentPerformance(sp.id, { ...sp, institution_id: tenantId }, tenantId)
        );
      }
      if (
        Array.isArray(payload.dailyDiaries) ||
        Array.isArray(payload.feeStructures) ||
        Array.isArray(payload.payrollRecords) ||
        Array.isArray(payload.issuedDocuments) ||
        Array.isArray(payload.seatingPlans)
      ) {
        await updateTenantExtendedCollectionsDb(tenantId, {
          dailyDiaries: Array.isArray(payload.dailyDiaries)
            ? payload.dailyDiaries.filter((d: any) => matchRestoreTenant(d?.institution_id))
            : undefined,
          feeStructures: Array.isArray(payload.feeStructures)
            ? payload.feeStructures.filter((f: any) => matchRestoreTenant(f?.institution_id))
            : undefined,
          payrollRecords: Array.isArray(payload.payrollRecords)
            ? payload.payrollRecords.filter((p: any) => matchRestoreTenant(p?.institution_id))
            : undefined,
          issuedDocuments: Array.isArray(payload.issuedDocuments)
            ? payload.issuedDocuments.filter((doc: any) => matchRestoreTenant(doc?.institution_id))
            : undefined,
          seatingPlans: Array.isArray(payload.seatingPlans)
            ? payload.seatingPlans.filter((sp: any) => matchRestoreTenant(sp?.institution_id))
            : undefined,
        });
      }
      });

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'OVERRIDE',
        module: 'DISASTER_RECOVERY',
        target_id: tenantId,
        details: `ব্যাকআপ স্ন্যাপশট রিস্টোর সম্পন্ন হয়েছে (${tenantId})।`,
        severity: 'high',
        compliance_tag: 'SNAPSHOT_RESTORED',
      });

      res.json({ success: true, restoredTenant: tenantId });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });
}
