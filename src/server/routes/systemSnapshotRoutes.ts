import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  DELETE_AUTHORITY_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { ALLOWED_SYSTEM_ROLES } from '../../middleware/authStores.ts';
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
  getTenantSettingsBundle,
  updateTenantExtendedCollectionsDb,
} from '../../db/settings.ts';
import { resolveAuthorizedTenantId, isSafeMediaUrl } from '../serverHelpers.ts';
import {
  sanitizePaymentGatewayEntry,
  sanitizeSmsGatewayEntry,
  isSafeExternalGatewayUrl,
  sanitizeInvoiceWritePayload,
  sanitizeTransactionWritePayload,
} from '../financeValidators.ts';
import { rateLimiter } from '../../middleware/security.ts';
import { withKeyLock, sendSafeErrorResponse } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { sanitizeAllowedIpsList } from '../tenantPolicyGuard.ts';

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

const ALLOWED_WEBSITE_THEMES = new Set(['classic_islamic', 'modern_academy', 'university_portal']);
const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function sanitizeRestoredEmployeeRecord(
  raw: Record<string, any>,
  defaultRole: 'teacher' | 'office_staff',
  tenantId: string,
  allowSuperAdmin: boolean
): Record<string, any> {
  const filterRole = (val: unknown): string | null => {
    const clean = String(val || '').trim();
    if (!clean || !ALLOWED_SYSTEM_ROLES.has(clean)) return null;
    if (!allowSuperAdmin && clean === 'super_admin') return null;
    return clean;
  };
  const copy: Record<string, any> = { ...raw, institution_id: tenantId };
  if (copy.role !== undefined) {
    copy.role = filterRole(copy.role) || defaultRole;
  }
  if (Array.isArray(copy.roles)) {
    const cleaned = Array.from(new Set(copy.roles.map(filterRole).filter((r): r is string => Boolean(r))));
    copy.roles = cleaned.length > 0 ? cleaned : [copy.role || defaultRole];
  }
  if (copy.metaPayload && typeof copy.metaPayload === 'object' && !Array.isArray(copy.metaPayload)) {
    const metaCopy: Record<string, any> = { ...copy.metaPayload, institution_id: tenantId };
    if (metaCopy.role !== undefined) {
      metaCopy.role = filterRole(metaCopy.role) || defaultRole;
    }
    if (Array.isArray(metaCopy.roles)) {
      const cleanedMeta = Array.from(new Set(metaCopy.roles.map(filterRole).filter((r): r is string => Boolean(r))));
      metaCopy.roles = cleanedMeta.length > 0 ? cleanedMeta : [metaCopy.role || defaultRole];
    }
    copy.metaPayload = metaCopy;
  }
  return copy;
}

export function registerSystemSnapshotRoutes(app: Express) {
  app.get('/api/system/snapshots', verifyTenantGuard, requireRoles(DELETE_AUTHORITY_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const snapshots = await getTenantSnapshotsDb(tenantId);
      res.json({ success: true, data: snapshots });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'ব্যাকআপ স্ন্যাপশট লোড করা যায়নি।');
    }
  });

  app.post('/api/system/snapshots', rateLimiter(60000, 15, 'system_snapshots_write'), verifyTenantGuard, requireRoles(DELETE_AUTHORITY_ROLES), async (req: AuthRequest, res) => {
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
      return sendSafeErrorResponse(res, error, 'ব্যাকআপ স্ন্যাপশট সংরক্ষণ করা যায়নি।');
    }
  });

  // Disaster Recovery Snapshot Restore Endpoint (Syncs restored backup package to server DB/stores)
  app.post('/api/system/restore-snapshot', rateLimiter(60000, 8, 'system_snapshot_restore'), verifyTenantGuard, requireRoles(DELETE_AUTHORITY_ROLES), async (req: AuthRequest, res) => {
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
          for (const key of Object.keys(safeInstPatch)) {
            if (key.startsWith('_')) {
              delete safeInstPatch[key];
            }
          }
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
        if (payload.websiteConfig && typeof payload.websiteConfig === 'object' && !Array.isArray(payload.websiteConfig)) {
          const safeWebsitePatch: Record<string, any> = { ...payload.websiteConfig, institution_id: tenantId };
          if (safeWebsitePatch.primary_color !== undefined && !HEX_COLOR_RE.test(String(safeWebsitePatch.primary_color))) {
            delete safeWebsitePatch.primary_color;
          }
          if (safeWebsitePatch.layout_theme !== undefined && !ALLOWED_WEBSITE_THEMES.has(String(safeWebsitePatch.layout_theme))) {
            delete safeWebsitePatch.layout_theme;
          }
          if (Array.isArray(safeWebsitePatch.banner_slides)) {
            safeWebsitePatch.banner_slides = safeWebsitePatch.banner_slides.slice(0, 15);
          }
          await updateWebsiteConfigDb(tenantId, safeWebsitePatch);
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
        const isSuperAdminRestore = Boolean(
          req.user?.is_super_admin ||
            req.user?.role === 'super_admin' ||
            (Array.isArray((req.user as any)?.roles) && (req.user as any).roles.includes('super_admin'))
        );
        const sanitizedPayGateways = Array.isArray(payload.paymentGateways)
          ? payload.paymentGateways
              .filter((g: any) => g && ((!g.institution_id && tenantId === 'inst-001') || g.institution_id === tenantId))
              .slice(0, 20)
              .map((g: any) => sanitizePaymentGatewayEntry(g, isSafeExternalGatewayUrl))
              .filter((r): r is { ok: true; data: Record<string, any> } => r.ok)
              .map((r) => ({ ...r.data, institution_id: tenantId }))
          : undefined;
        const sanitizedSmsGateways =
          isSuperAdminRestore && Array.isArray(payload.smsGateways)
            ? payload.smsGateways
                .filter((g: any) => g && ((!g.institution_id && tenantId === 'inst-001') || g.institution_id === tenantId))
                .slice(0, 20)
                .map((g: any) => sanitizeSmsGatewayEntry(g, tenantId, isSafeExternalGatewayUrl))
                .filter((r): r is { ok: true; data: Record<string, any> } => r.ok)
                .map((r) => r.data)
            : undefined;

        if (sanitizedPayGateways || sanitizedSmsGateways) {
          await updateTenantGatewaysDb(tenantId, {
            paymentGateways: sanitizedPayGateways,
            smsGateways: sanitizedSmsGateways,
          });
        }
      }
      if (payload.securitySettings && typeof payload.securitySettings === 'object' && !Array.isArray(payload.securitySettings)) {
        const rawSec = payload.securitySettings as Record<string, any>;
        const safeSecPatch: Record<string, any> = {};
        if (typeof rawSec.enable_inactivity_timeout === 'boolean') {
          safeSecPatch.enable_inactivity_timeout = rawSec.enable_inactivity_timeout;
        }
        if (rawSec.inactivity_timeout_minutes !== undefined && Number.isFinite(Number(rawSec.inactivity_timeout_minutes))) {
          safeSecPatch.inactivity_timeout_minutes = Math.min(120, Math.max(5, Math.round(Number(rawSec.inactivity_timeout_minutes))));
        }
        if (typeof rawSec.enable_concurrent_session_block === 'boolean') {
          safeSecPatch.enable_concurrent_session_block = rawSec.enable_concurrent_session_block;
        }
        if (typeof rawSec.maintenance_mode === 'boolean') {
          safeSecPatch.maintenance_mode = rawSec.maintenance_mode;
        }
        if (typeof rawSec.maintenance_message === 'string') {
          safeSecPatch.maintenance_message = rawSec.maintenance_message.trim().slice(0, 300);
        }
        if (typeof rawSec.require_2fa === 'boolean') {
          safeSecPatch.require_2fa = rawSec.require_2fa;
        }
        if (typeof rawSec.strict_ip_whitelist === 'boolean') {
          safeSecPatch.strict_ip_whitelist = rawSec.strict_ip_whitelist;
        }
        if (rawSec.allowed_ips !== undefined) {
          const parsedIps = sanitizeAllowedIpsList(rawSec.allowed_ips);
          if (parsedIps.valid) {
            safeSecPatch.allowed_ips = parsedIps.ips;
          }
        }
        if (typeof rawSec.hmac_secret_salt === 'string') {
          const salt = rawSec.hmac_secret_salt.trim();
          if (salt.length >= 16 && salt.length <= 128 && !/\s/.test(salt)) {
            safeSecPatch.hmac_secret_salt = salt;
          }
        }
        if (Object.keys(safeSecPatch).length > 0) {
          await updateTenantSecuritySettingsDb(tenantId, safeSecPatch);
        }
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
          .filter((tc: any) => tc && typeof tc === 'object' && matchRestoreTenant(tc.institution_id));
        await runInBatches(validTeachers, 25, (tc: any) =>
          updateTeacher(
            tc.id || tc.teacher_id,
            sanitizeRestoredEmployeeRecord(tc, 'teacher', tenantId, isSuper),
            tenantId
          )
        );
      }
      if (Array.isArray(payload.staff)) {
        const validStaff = payload.staff
          .slice(0, 200)
          .filter((sf: any) => sf && typeof sf === 'object' && matchRestoreTenant(sf.institution_id));
        await runInBatches(validStaff, 25, (sf: any) =>
          updateStaff(
            sf.id || sf.employee_id,
            sanitizeRestoredEmployeeRecord(sf, 'office_staff', tenantId, isSuper),
            tenantId
          )
        );
      }
      if (Array.isArray(payload.invoices)) {
        const validInvoices = payload.invoices
          .slice(0, 500)
          .filter((inv: any) => inv && typeof inv === 'object' && matchRestoreTenant(inv.institution_id))
          .map((inv: any) => sanitizeInvoiceWritePayload(inv, tenantId))
          .filter((res): res is { ok: true; data: Record<string, any> } => res.ok)
          .map((res) => res.data);
        await runInBatches(validInvoices, 25, (inv: any) =>
          updateInvoice(inv.id || inv.invoice_no, inv, tenantId)
        );
      }
      if (Array.isArray(payload.transactions)) {
        const existingTxList = await getTransactions(tenantId);
        const existingKeys = new Set<string>();
        for (const t of existingTxList || []) {
          const meta = t?.metaPayload && typeof t.metaPayload === 'object' ? t.metaPayload : {};
          [t?.id, meta.id, t?.voucher_no, t?.voucherNo, meta.voucher_no]
            .map((v) => String(v ?? '').trim())
            .filter(Boolean)
            .forEach((k) => existingKeys.add(k));
        }

        const validTxs: Record<string, any>[] = [];
        for (const tx of payload.transactions.slice(0, 500)) {
          if (!tx || typeof tx !== 'object' || !matchRestoreTenant(tx.institution_id)) continue;
          const txType = tx.type === 'Income' || tx.type === 'Expense' ? tx.type : null;
          const txAmount = Number(tx.amount);
          if (!txType || !Number.isFinite(txAmount) || txAmount <= 0 || txAmount > 100_000_000) continue;

          const candidateKeys = [tx.id, tx.voucher_no, tx.voucherNo, tx.metaPayload?.voucher_no]
            .map((v) => String(v ?? '').trim())
            .filter(Boolean);
          if (candidateKeys.some((k) => existingKeys.has(k))) continue;

          const safeTx = sanitizeTransactionWritePayload(tx, tenantId, txType, txAmount);
          candidateKeys.forEach((k) => existingKeys.add(k));
          if (safeTx.voucher_no) existingKeys.add(String(safeTx.voucher_no));
          validTxs.push(safeTx);
        }

        await runInBatches(validTxs, 25, async (tx: any) => {
          try {
            await createTransaction(tx);
          } catch (err: any) {
            if (err?.code === 'DUPLICATE_TRANSACTION') return;
            throw err;
          }
        });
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
        let sanitizedFeeStructures: any[] | undefined;
        if (Array.isArray(payload.feeStructures)) {
          sanitizedFeeStructures = payload.feeStructures
            .slice(0, 300)
            .filter(
              (f: any) =>
                Boolean(f) &&
                typeof f === 'object' &&
                !Array.isArray(f) &&
                matchRestoreTenant(f.institution_id) &&
                Number.isFinite(Number(f.amount)) &&
                Number(f.amount) >= 0 &&
                Number(f.amount) <= 100_000_000
            )
            .map((f: any) => ({
              ...f,
              institution_id: tenantId,
              amount: Math.round(Number(f.amount)),
            }));
        }

        let sanitizedPayrollRecords: any[] | undefined;
        if (Array.isArray(payload.payrollRecords)) {
          const isNonNegMoney = (v: unknown) => {
            const n = Number(v ?? 0);
            return Number.isFinite(n) && n >= 0 && n <= 50_000_000;
          };
          const existingBundle = await getTenantSettingsBundle(tenantId);
          const existingPaidById = new Map<string, any>();
          if (Array.isArray(existingBundle?.payrollRecords)) {
            for (const rec of existingBundle.payrollRecords) {
              if (rec && typeof rec === 'object' && String(rec.status || '').trim() === 'Paid' && rec.id) {
                existingPaidById.set(String(rec.id), rec);
              }
            }
          }

          const mergedPayroll: any[] = [];
          const includedIds = new Set<string>();
          for (const rawRec of payload.payrollRecords.slice(0, 500)) {
            if (!rawRec || typeof rawRec !== 'object' || Array.isArray(rawRec) || !matchRestoreTenant(rawRec.institution_id)) {
              continue;
            }
            const recId = String(rawRec.id || '').trim();
            if (recId && existingPaidById.has(recId)) {
              // Preserve existing immutable Paid payroll record unchanged
              mergedPayroll.push(existingPaidById.get(recId));
              includedIds.add(recId);
              continue;
            }
            if (
              !isNonNegMoney(rawRec.basic_salary) ||
              !isNonNegMoney(rawRec.housing_allowance) ||
              !isNonNegMoney(rawRec.medical_allowance) ||
              !isNonNegMoney(rawRec.special_bonus) ||
              !isNonNegMoney(rawRec.provident_fund) ||
              !isNonNegMoney(rawRec.attendance_deduction) ||
              !isNonNegMoney(rawRec.advance_deduction) ||
              !isNonNegMoney(rawRec.net_salary)
            ) {
              continue;
            }
            const basic = Math.round(Number(rawRec.basic_salary ?? 0));
            const housing = Math.round(Number(rawRec.housing_allowance ?? 0));
            const medical = Math.round(Number(rawRec.medical_allowance ?? 0));
            const bonus = Math.round(Number(rawRec.special_bonus ?? 0));
            const pf = Math.round(Number(rawRec.provident_fund ?? 0));
            const attDed = Math.round(Number(rawRec.attendance_deduction ?? 0));
            const advDed = Math.round(Number(rawRec.advance_deduction ?? 0));
            const computedNet = Math.max(0, basic + housing + medical + bonus - pf - attDed - advDed);
            if (recId) includedIds.add(recId);
            mergedPayroll.push({
              ...rawRec,
              institution_id: tenantId,
              basic_salary: basic,
              housing_allowance: housing,
              medical_allowance: medical,
              special_bonus: bonus,
              provident_fund: pf,
              attendance_deduction: attDed,
              advance_deduction: advDed,
              net_salary: computedNet,
              status: String(rawRec.status || '').trim() === 'Paid' ? 'Paid' : 'Pending',
            });
          }
          // Retain any existing Paid payroll records not present in the snapshot
          for (const [paidId, paidRec] of existingPaidById.entries()) {
            if (!includedIds.has(paidId)) {
              mergedPayroll.push(paidRec);
            }
          }
          sanitizedPayrollRecords = mergedPayroll;
        }

        await updateTenantExtendedCollectionsDb(tenantId, {
          dailyDiaries: Array.isArray(payload.dailyDiaries)
            ? payload.dailyDiaries.filter((d: any) => matchRestoreTenant(d?.institution_id))
            : undefined,
          feeStructures: sanitizedFeeStructures,
          payrollRecords: sanitizedPayrollRecords,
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
      return sendSafeErrorResponse(res, error, 'ব্যাকআপ স্ন্যাপশট পুনরুদ্ধার করা যায়নি।');
    }
  });
}
