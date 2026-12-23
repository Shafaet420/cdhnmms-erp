import crypto from 'node:crypto';
import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  verifyServerSessionToken,
  STAFF_MANAGEMENT_ROLES,
  FINANCE_WRITE_ROLES,
  DELETE_AUTHORITY_ROLES,
  setServerUserPasswordHash,
  setServerUserPasswordWithVaultAsync,
  hasServerUserPasswordHash,
  clearServerUserPasswordHash,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractSessionCookie } from '../../middleware/authCrypto.ts';
import { generateRandom6DigitPin } from '../../middleware/credentialVault.ts';
import {
  createAdmission,
  getAdmissions,
  getAdmissionById,
  updateAdmission,
  deleteAdmission,
} from '../../db/admissions.ts';
import { createStudent, getStudents, deleteStudent } from '../../db/students.ts';
import {
  createInvoice,
  getInvoices,
  deleteInvoice,
  createTransaction,
  getTransactions,
  deleteTransaction,
} from '../../db/finance.ts';
import { getTenantSettingsBundle } from '../../db/settings.ts';
import { extractTenantId, resolveInstitutionStringId, resolveInstitutionNumericId } from '../../db/tenant.ts';
import { rateLimiter } from '../../middleware/security.ts';
import {
  normalizeBdMobile,
  isValidBdMobile,
  normalizeDigitsOnly,
  isValidBirthRegNo,
  isValidNid,
  isFutureDate,
} from '../../utils/numberValidation.ts';
import { generateDynamicStudentId } from '../../utils/studentIdGenerator.ts';
import { resolveAuthorizedTenantId, isSafeMediaUrl } from '../serverHelpers.ts';
import { withKeyLock, sendSafeErrorResponse } from '../concurrencyLock.ts';
import { normalizeFinancePaymentMethod } from '../financeValidators.ts';
import {
  APPROVABLE_ADMISSION_STATUSES,
  validateAdmissionUpdatePayload,
  maskPublicAdmissionRecord,
  sanitizeAdmissionSubmitBody,
  sanitizeUploadedDocumentsList,
} from '../studentAdmissionValidators.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { sendServerSideTenantSms } from '../messagingProviders.ts';
import { createServerPortalNotification } from '../../db/portalNotifications.ts';
import { findInstitutionByIdExact } from '../../db/institutions.ts';
import { getWebsiteConfig } from '../../db/websiteConfig.ts';

// Anti-SMS-bombing throttle for unauthenticated public admission confirmation SMS
const PUBLIC_ADMISSION_SMS_PHONE_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 1 SMS per phone per 24h
const PUBLIC_ADMISSION_SMS_TENANT_WINDOW_MS = 60 * 60 * 1000; // 1 hour window
const PUBLIC_ADMISSION_SMS_TENANT_MAX_PER_HOUR = 25;
const publicSmsPhoneTimestamps = new Map<string, number>();
const publicSmsTenantWindows = new Map<string, { count: number; resetAt: number }>();

function canSendPublicAdmissionSms(tenantId: string, normalizedMobile: string): boolean {
  const now = Date.now();
  if (publicSmsPhoneTimestamps.size > 2000) {
    for (const [k, ts] of publicSmsPhoneTimestamps.entries()) {
      if (now - ts > PUBLIC_ADMISSION_SMS_PHONE_COOLDOWN_MS) {
        publicSmsPhoneTimestamps.delete(k);
      }
    }
  }
  const phoneKey = `${tenantId}::${normalizedMobile}`;
  const lastSent = publicSmsPhoneTimestamps.get(phoneKey) || 0;
  if (lastSent && now - lastSent < PUBLIC_ADMISSION_SMS_PHONE_COOLDOWN_MS) {
    return false;
  }

  const tenantWin = publicSmsTenantWindows.get(tenantId);
  if (tenantWin && now < tenantWin.resetAt && tenantWin.count >= PUBLIC_ADMISSION_SMS_TENANT_MAX_PER_HOUR) {
    return false;
  }
  return true;
}

function recordPublicAdmissionSmsSent(tenantId: string, normalizedMobile: string): void {
  const now = Date.now();
  const phoneKey = `${tenantId}::${normalizedMobile}`;
  publicSmsPhoneTimestamps.set(phoneKey, now);
  const tenantWin = publicSmsTenantWindows.get(tenantId);
  if (!tenantWin || now >= tenantWin.resetAt) {
    publicSmsTenantWindows.set(tenantId, {
      count: 1,
      resetAt: now + PUBLIC_ADMISSION_SMS_TENANT_WINDOW_MS,
    });
  } else {
    tenantWin.count += 1;
  }
}

function normalizeAdmissionItem(raw: any): Record<string, any> {
  const meta = raw?.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
  return {
    ...meta,
    ...raw,
    id: meta.id || String(raw?.id || ''),
    application_no: raw?.applicationNo || raw?.application_no || meta.application_no || '',
    applicant_name_bn: raw?.applicantNameBn || raw?.applicant_name_bn || meta.applicant_name_bn || '',
    applicant_name_en: raw?.applicantNameEn || raw?.applicant_name_en || meta.applicant_name_en || '',
    guardian_mobile: raw?.guardianMobile || raw?.guardian_mobile || meta.guardian_mobile || '',
    workflow_status: raw?.workflow_status || raw?.status || meta.workflow_status || 'Submitted',
    status: raw?.workflow_status || raw?.status || meta.workflow_status || 'Submitted',
  };
}

export function registerAdmissionsRoutes(app: Express) {
  // Public & Staff Admission Tracking Endpoint
  // - Unauthenticated callers MUST provide BOTH exact application_no AND 11-digit guardian mobile
  //   and receive strictly allowlisted, partially masked PII.
  // - Authenticated STAFF_MANAGEMENT_ROLES callers for the same tenant may search by single query.
  app.get('/api/admissions/track', rateLimiter(60000, 25, 'admissions_track'), async (req, res) => {
    try {
      const tenantId = extractTenantId(req);
      const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
      const verifiedSession = verifyServerSessionToken(sessionToken);
      const sessionRoles = verifiedSession
        ? Array.isArray(verifiedSession.roles) && verifiedSession.roles.length > 0
          ? verifiedSession.roles
          : [verifiedSession.role]
        : [];
      const isAuthorizedStaff = Boolean(
        verifiedSession &&
          (verifiedSession.is_super_admin ||
            (sessionRoles.some((r) => STAFF_MANAGEMENT_ROLES.includes(r)) &&
              resolveInstitutionStringId(verifiedSession.institution_id) ===
                resolveInstitutionStringId(tenantId)))
      );

      const admissionsList = await getAdmissions(tenantId);

      if (isAuthorizedStaff && req.query.q && !req.query.mobile) {
        const q = String(req.query.q || '').trim().toLowerCase();
        if (q.length < 4) {
          return res.json({ success: true, data: [] });
        }
        const cleanDigits = q.replace(/\D/g, '');
        const matched = (admissionsList || []).filter((appItem: any) => {
          const norm = normalizeAdmissionItem(appItem);
          const appId = String(norm.id || '').toLowerCase();
          const appNo = String(norm.application_no || '').toLowerCase();
          const mobile = normalizeBdMobile(String(norm.guardian_mobile || '')).replace(/\D/g, '');
          const birthReg = normalizeDigitsOnly(String(norm.birth_reg_no || '')).toLowerCase();
          return (
            appId === q ||
            appNo === q ||
            (cleanDigits.length >= 11 && mobile.slice(-11) === cleanDigits.slice(-11)) ||
            (birthReg && birthReg.length >= 8 && birthReg === q)
          );
        });
        return res.json({ success: true, data: matched.map(normalizeAdmissionItem) });
      }

      // Public 2-factor verification: Application No + Guardian Mobile MUST BOTH match
      const rawAppNo = String(req.query.application_no || '').trim().toLowerCase();
      const rawMobile = String(req.query.mobile || req.query.guardian_mobile || '').trim();
      const normalizedMobile = normalizeBdMobile(rawMobile);

      if (!rawAppNo || rawAppNo.length < 4 || !isValidBdMobile(normalizedMobile)) {
        return res.status(400).json({
          success: false,
          error:
            'নিরাপত্তার স্বার্থে ভর্তি স্ট্যাটাস জানতে সঠিক আবেদন নম্বর (Application No) এবং অভিভাবকের ১১ ডিজিটের মোবাইল নম্বর—উভয়ই প্রদান করুন।',
        });
      }

      const matched = (admissionsList || []).filter((appItem: any) => {
        const norm = normalizeAdmissionItem(appItem);
        const appNo = String(norm.application_no || '').trim().toLowerCase();
        const appId = String(norm.id || '').trim().toLowerCase();
        const storedMob = normalizeBdMobile(String(norm.guardian_mobile || ''));
        const appMatches = appNo === rawAppNo || appId === rawAppNo;
        const mobileMatches =
          storedMob.length >= 11 && storedMob.slice(-11) === normalizedMobile.slice(-11);
        return appMatches && mobileMatches;
      });

      return res.json({
        success: true,
        isMaskedPublic: true,
        data: matched.map(maskPublicAdmissionRecord),
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'ভর্তি স্ট্যাটাস অনুসন্ধান করা যায়নি।');
    }
  });

  // Full Admissions List (Strictly restricted to STAFF_MANAGEMENT_ROLES)
  app.get(
    '/api/admissions',
    verifyTenantGuard,
    requireRoles(STAFF_MANAGEMENT_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const admissionsList = await getAdmissions(tenantId);
        res.json({ success: true, data: admissionsList });
      } catch (error: any) {
        return sendSafeErrorResponse(res, error, 'ভর্তি আবেদন তালিকা লোড করা যায়নি।');
      }
    }
  );

  app.post('/api/admissions', rateLimiter(60000, 15, 'admissions_submit'), async (req, res) => {
    try {
      const tenantId = extractTenantId(req);
      const applicantName = String(
        req.body?.applicant_name_bn || req.body?.applicant_name_en || req.body?.applicantNameBn || ''
      ).trim();
      if (!applicantName || applicantName.length > 200) {
        return res.status(400).json({
          success: false,
          error: 'আবেদনকারীর নাম (সর্বোচ্চ ২০০ অক্ষর) প্রদান করা বাধ্যতামূলক।',
        });
      }
      if (
        !isSafeMediaUrl(req.body?.photo_url, true) ||
        !isSafeMediaUrl(req.body?.birth_cert_url, true) ||
        !isSafeMediaUrl(req.body?.previous_marksheet_url, true)
      ) {
        return res.status(400).json({
          success: false,
          error: 'অবৈধ সংযুক্তি বা ছবির লিংক প্রদান করা হয়েছে।',
        });
      }
      if (Array.isArray(req.body?.uploaded_documents)) {
        for (const docItem of req.body.uploaded_documents) {
          if (docItem && typeof docItem === 'object' && !isSafeMediaUrl(docItem.url, true)) {
            return res.status(400).json({
              success: false,
              error: 'আপলোডকৃত ডকুমেন্টের লিংক নিরাপদ নয়।',
            });
          }
        }
      }

      // Check if caller holds a verified STAFF_MANAGEMENT_ROLES session token
      const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
      const verifiedSession = verifyServerSessionToken(sessionToken);
      const submitRoles = verifiedSession
        ? Array.isArray(verifiedSession.roles) && verifiedSession.roles.length > 0
          ? verifiedSession.roles
          : [verifiedSession.role]
        : [];
      const isAuthorizedStaff = Boolean(
        verifiedSession &&
          (verifiedSession.is_super_admin ||
            (submitRoles.some((r) => STAFF_MANAGEMENT_ROLES.includes(r)) &&
              resolveInstitutionStringId(verifiedSession.institution_id) ===
                resolveInstitutionStringId(tenantId)))
      );

      const safeBody = sanitizeAdmissionSubmitBody(req.body, {
        allowClientIdentifiers: isAuthorizedStaff,
      });
      if (!isAuthorizedStaff) {
        // Force public online admission submissions into 'Submitted' + 'Unpaid' and strip privileged fields
        safeBody.workflow_status = 'Submitted';
        safeBody.status = 'Submitted';
        safeBody.payment_status = 'Unpaid';
        delete safeBody.id;
        delete safeBody.application_no;
        delete safeBody.applicationNo;
        delete safeBody.admission_fee_paid;
        delete safeBody.official_admission_fee;
        delete safeBody.payment_method;
        delete safeBody.transaction_id;
        delete safeBody.verified_by;
        delete safeBody.approved_by;
        delete safeBody.admitted_student_id;
        delete safeBody.admitted_roll_no;
        delete safeBody.admission_invoice_no;
        delete safeBody.review_notes;
        delete safeBody.rejection_reason;
        delete safeBody.interview_date;
        delete safeBody.interview_time;
        delete safeBody.interview_venue;
      } else if (safeBody.workflow_status === 'Approved' || safeBody.status === 'Approved') {
        safeBody.workflow_status = 'Submitted';
        safeBody.status = 'Submitted';
      }

      // Normalize Bengali digits & validate fields on server
      const rawMobile = String(
        safeBody.guardian_mobile || safeBody.mobile || safeBody.guardianMobile || ''
      ).trim();
      if (!rawMobile) {
        return res.status(400).json({
          success: false,
          error: 'অভিভাবকের ১১ ডিজিটের মোবাইল নম্বর প্রদান করা আবশ্যক।',
        });
      }
      const normalizedMobile = normalizeBdMobile(rawMobile);
      if (!isValidBdMobile(normalizedMobile)) {
        return res.status(400).json({
          success: false,
          error: 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর প্রদান করুন (যেমন: 017XXXXXXXX)।',
        });
      }
      safeBody.guardian_mobile = normalizedMobile;

      const rawBrn = String(safeBody.birth_reg_no || '').trim();
      if (rawBrn) {
        const normalizedBrn = normalizeDigitsOnly(rawBrn);
        if (!isValidBirthRegNo(normalizedBrn)) {
          return res.status(400).json({
            success: false,
            error: 'জন্ম নিবন্ধন নম্বর অবশ্যই সঠিক ১৭ ডিজিটের হতে হবে।',
          });
        }
        safeBody.birth_reg_no = normalizedBrn;
      }

      const rawFatherNid = String(safeBody.father_nid || '').trim();
      if (rawFatherNid) {
        const normalizedFatherNid = normalizeDigitsOnly(rawFatherNid);
        if (!isValidNid(normalizedFatherNid)) {
          return res.status(400).json({
            success: false,
            error: 'পিতার এনআইডি (NID) নম্বর অবশ্যই ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।',
          });
        }
        safeBody.father_nid = normalizedFatherNid;
      }

      const rawMotherNid = String(safeBody.mother_nid || '').trim();
      if (rawMotherNid) {
        const normalizedMotherNid = normalizeDigitsOnly(rawMotherNid);
        if (!isValidNid(normalizedMotherNid)) {
          return res.status(400).json({
            success: false,
            error: 'মাতার এনআইডি (NID) নম্বর অবশ্যই ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।',
          });
        }
        safeBody.mother_nid = normalizedMotherNid;
      }

      if (safeBody.dob && isFutureDate(String(safeBody.dob))) {
        return res.status(400).json({
          success: false,
          error: 'জন্ম তারিখ ভবিষ্যতের কোনো তারিখ হতে পারবে না।',
        });
      }

      const targetInst =
        isAuthorizedStaff && verifiedSession && !verifiedSession.is_super_admin
          ? resolveInstitutionStringId(verifiedSession.institution_id)
          : resolveInstitutionStringId(safeBody.institution_id || safeBody.institutionId || tenantId);

      // Verify target institution exists and public admissions are open for non-staff submissions
      if (!isAuthorizedStaff) {
        const targetInstRecord = await findInstitutionByIdExact(targetInst).catch(() => null);
        if (!targetInstRecord) {
          return res.status(404).json({
            success: false,
            error: 'সংশ্লিষ্ট শিক্ষা প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।',
          });
        }
        const webConfig = await getWebsiteConfig(targetInst).catch(() => null);
        if (webConfig && webConfig.admission_open === false) {
          return res.status(403).json({
            success: false,
            error: 'বর্তমানে এই প্রতিষ্ঠানে অনলাইন ভর্তি আবেদন সাময়িকভাবে বন্ধ রয়েছে। বিস্তারিত জানতে অফিসে যোগাযোগ করুন।',
          });
        }
      }

      // Concurrency-locked duplicate BRN check + non-overwriting creation
      const submitOutcome = await withKeyLock(`admissions-submit:${targetInst}`, async () => {
        if (safeBody.birth_reg_no) {
          const existingAdmissions = await getAdmissions(targetInst);
          const incomingSession = String(
            safeBody.session_id || safeBody.session || new Date().getFullYear()
          ).trim();
          const incomingId = String(safeBody.id || '').trim();
          const duplicate = (existingAdmissions || []).find((a: any) => {
            const payload =
              a?.metaPayload && typeof a.metaPayload === 'object' ? { ...a.metaPayload, ...a } : a;
            const existingId = String(payload?.metaPayload?.id || payload?.id || '').trim();
            if (isAuthorizedStaff && incomingId && existingId && incomingId === existingId) return false;
            const status = String(payload?.workflow_status || payload?.status || '').trim();
            if (status === 'Rejected') return false;
            const existingBrn = normalizeDigitsOnly(
              payload?.birth_reg_no || payload?.metaPayload?.birth_reg_no || ''
            );
            if (!existingBrn || existingBrn !== safeBody.birth_reg_no) return false;
            const existingSession = String(
              payload?.session_id || payload?.metaPayload?.session_id || payload?.session || incomingSession
            ).trim();
            return existingSession === incomingSession;
          });

          if (duplicate) {
            const dupAppNo =
              duplicate.application_no || duplicate.applicationNo || duplicate.metaPayload?.application_no || '';
            return {
              conflict: `এই শিক্ষাবর্ষে (${incomingSession}) এই জন্ম নিবন্ধন নম্বর দিয়ে ইতোমধ্যে একটি ভর্তি আবেদন${dupAppNo ? ` (${dupAppNo})` : ''} জমা দেওয়া হয়েছে।`,
            };
          }
        }

        const created = await createAdmission(
          {
            ...safeBody,
            institution_id: targetInst,
          },
          { allowOverwrite: false }
        );
        return { admission: created };
      });

      if ('conflict' in submitOutcome) {
        return res.status(409).json({
          success: false,
          error: submitOutcome.conflict,
        });
      }

      const admission = submitOutcome.admission;

      await appendServerAuditLog(
        isAuthorizedStaff ? ({ user: verifiedSession, headers: req.headers, socket: req.socket } as any) : undefined,
        {
          institution_id: targetInst,
          action_type: 'CREATE',
          module: 'AdmissionManagement',
          target_id: String(admission.application_no || admission.id || ''),
          details: `নতুন ভর্তি আবেদন গৃহীত হয়েছে (${isAuthorizedStaff ? 'স্টাফ এন্ট্রি' : 'পাবলিক অনলাইন ফর্ম'}): ${applicantName} (${admission.application_no})।`,
          severity: 'info',
          compliance_tag: 'ADMISSION_SUBMITTED',
        }
      );

      // Server-side cross-device admin notification + safe confirmation SMS for public/staff admissions
      const appNo = String(admission.application_no || admission.id || '');
      createServerPortalNotification(targetInst, {
        institution_id: targetInst,
        target_portal: 'admin',
        target_roles: ['super_admin', 'institution_admin', 'principal', 'admission_officer'],
        title: `নতুন ভর্তি আবেদন (${appNo})`,
        message: `আবেদনকারী: ${applicantName} • অভিভাবক মোবাইল: ${normalizedMobile}`,
        type: 'system',
        meta: { method: isAuthorizedStaff ? 'Staff Entry' : 'Online Admission' },
      });

      if (isAuthorizedStaff || canSendPublicAdmissionSms(targetInst, normalizedMobile)) {
        void (async () => {
          try {
            const instInfo = await findInstitutionByIdExact(targetInst).catch(() => null);
            const instShort = String(instInfo?.name_bn || instInfo?.name_en || 'শিক্ষা প্রতিষ্ঠান').trim().slice(0, 38);
            const applicantShort = String(applicantName || 'আবেদনকারী').trim().slice(0, 30);
            const submitKind = isAuthorizedStaff ? 'ভর্তি আবেদন' : 'অনলাইন ভর্তি আবেদন';
            const smsRes = await sendServerSideTenantSms({
              tenantId: targetInst,
              to: normalizedMobile,
              recipientName: applicantName,
              templateType: 'Admission',
              message: `${instShort}: ${applicantShort}-এর ${submitKind} গৃহীত। নং: ${appNo}।`,
            });
            if (!isAuthorizedStaff && smsRes.ok) {
              recordPublicAdmissionSmsSent(targetInst, normalizedMobile);
            }
          } catch {
            // Non-blocking confirmation SMS
          }
        })();
      }

      res.json({ success: true, data: admission });
    } catch (error: any) {
      if (error?.code === 'DUPLICATE_ADMISSION_ID' || error?.statusCode === 409) {
        return res.status(409).json({
          success: false,
          code: error?.code || 'DB_CONFLICT_ERR',
          error: error.message || 'এই আইডি দিয়ে ইতোমধ্যেই একটি ভর্তি আবেদন সংরক্ষিত রয়েছে। [কোড: DB_CONFLICT_ERR]',
        });
      }
      return sendSafeErrorResponse(res, error, 'ভর্তি আবেদন সংরক্ষণ করা যায়নি।');
    }
  });

  // Update Admission with Workflow State-Machine Enforcement
  app.put(
    '/api/admissions/:id',
    verifyTenantGuard,
    requireRoles(STAFF_MANAGEMENT_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const existing = await getAdmissionById(req.params.id, tenantId);
        if (!existing) {
          return res.status(404).json({
            success: false,
            error: 'সংশ্লিষ্ট ভর্তি আবেদন খুঁজে পাওয়া যায়নি।',
          });
        }

        const normExisting = normalizeAdmissionItem(existing);
        const callerRoles =
          Array.isArray(req.user?.roles) && req.user.roles.length > 0
            ? req.user.roles
            : req.user?.role
            ? [req.user.role]
            : [];
        const canManageFinance = Boolean(
          req.user?.is_super_admin || callerRoles.some((r) => FINANCE_WRITE_ROLES.includes(r))
        );
        const validation = validateAdmissionUpdatePayload(normExisting.workflow_status, req.body, {
          canManageFinance,
          existingFee: normExisting.official_admission_fee,
          existingPaymentStatus: normExisting.payment_status,
        });
        if ('error' in validation) {
          return res
            .status(validation.statusCode || 400)
            .json({ success: false, error: validation.error });
        }

        const patchData = { ...validation.data };
        if (patchData.workflow_status === 'Verified' && normExisting.workflow_status !== 'Verified') {
          patchData.verified_by = req.user?.name || req.user?.uid || 'ভর্তি কর্মকর্তা';
        } else {
          delete patchData.verified_by;
        }

        const updated = await updateAdmission(req.params.id, patchData, tenantId);
        if (!updated) {
          return res.status(404).json({
            success: false,
            error: 'ভর্তি আবেদন আপডেট করা যায়নি।',
          });
        }

        const nextStatus = validation.data.workflow_status || normExisting.workflow_status;
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: nextStatus === 'Rejected' ? 'REJECT' : 'UPDATE',
          module: 'AdmissionManagement',
          target_id: String(normExisting.application_no || req.params.id),
          details: `ভর্তি আবেদন (${normExisting.application_no}) অবস্থা হালনাগাদ: ${normExisting.workflow_status} → ${nextStatus}${validation.data.rejection_reason ? ` | কারণ: ${validation.data.rejection_reason}` : ''}।`,
          severity: nextStatus === 'Rejected' ? 'medium' : 'info',
          previous_state: normExisting.workflow_status,
          new_state: nextStatus,
          compliance_tag: 'ADMISSION_STATUS_UPDATED',
        });

        let smsNotification: { sent: boolean; mode?: string; code?: string; error?: string } | undefined;
        if (nextStatus !== normExisting.workflow_status) {
          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'admin',
            target_roles: ['super_admin', 'institution_admin', 'principal', 'admission_officer'],
            title: `ভর্তি আবেদন হালনাগাদ (${normExisting.application_no})`,
            message: `${normExisting.applicant_name_bn || 'আবেদনকারী'}-এর অবস্থা: ${normExisting.workflow_status} → ${nextStatus}।`,
            category: 'admission',
            type: 'admission',
            meta: { method: 'Admission Workflow', action_view: 'admissions' },
          });

          const guardianMob = normalizeBdMobile(String(normExisting.guardian_mobile || ''));
          if (
            guardianMob &&
            (nextStatus === 'Verified' || nextStatus === 'Need Correction' || nextStatus === 'Rejected')
          ) {
            const instInfo = await findInstitutionByIdExact(tenantId).catch(() => null);
            const instShort = String(instInfo?.name_bn || instInfo?.name_en || 'শিক্ষা প্রতিষ্ঠান').trim().slice(0, 38);
            const appNameShort = String(normExisting.applicant_name_bn || normExisting.applicant_name_en || 'আবেদনকারী')
              .trim()
              .slice(0, 30);
            const appNo = String(normExisting.application_no || req.params.id).trim();
            const statusSmsText =
              nextStatus === 'Verified'
                ? `${instShort}: ${appNameShort}-এর ভর্তি আবেদন (${appNo}) যাচাই সম্পন্ন হয়েছে। পরবর্তী নির্দেশনার অপেক্ষা করুন।`
                : nextStatus === 'Need Correction'
                ? `${instShort}: ${appNameShort}-এর ভর্তি আবেদনে (${appNo}) সংশোধনী প্রয়োজন। অফিসে যোগাযোগ করুন।`
                : `${instShort}: দুঃখিত, ${appNameShort}-এর ভর্তি আবেদন (${appNo}) গ্রহণ করা সম্ভব হয়নি।`;
            const smsRes = await sendServerSideTenantSms({
              tenantId,
              to: guardianMob,
              recipientName: String(normExisting.applicant_name_bn || 'অভিভাবক'),
              templateType: 'Admission',
              message: statusSmsText,
            }).catch((err: any) => ({
              ok: false,
              mode: undefined,
              code: 'SMS_ERROR',
              quota: undefined,
              error: String(err?.message || 'SMS error'),
            }));
            smsNotification = {
              sent: Boolean(smsRes.ok),
              mode: smsRes.mode,
              code: smsRes.code,
              ...(smsRes.quota ? { quota: smsRes.quota } : {}),
              error: smsRes.ok ? undefined : smsRes.error,
            };
          }
        }

        res.json({ success: true, data: updated, ...(smsNotification ? { sms_notification: smsNotification } : {}) });
      } catch (error: any) {
        return sendSafeErrorResponse(res, error, 'ভর্তি আবেদন হালনাগাদ করা যায়নি।');
      }
    }
  );

  // Server-Atomic Admission Approval Endpoint (Concurrency-Locked & Idempotent)
  app.post(
    '/api/admissions/:id/approve',
    verifyTenantGuard,
    requireRoles(STAFF_MANAGEMENT_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const outcome = await withKeyLock(`admission_approve:${tenantId}`, async () => {
          const existing = await getAdmissionById(req.params.id, tenantId);
          if (!existing) {
            return {
              status: 404,
              body: { success: false, error: 'ভর্তি আবেদনটি খুঁজে পাওয়া যায়নি।' },
            };
          }

          const appItem = normalizeAdmissionItem(existing);
          const currentStatus = String(appItem.workflow_status || 'Submitted').trim();
          if (currentStatus === 'Approved') {
            return {
              status: 409,
              body: {
                success: false,
                error: `এই আবেদনটি (${appItem.application_no}) ইতোমধ্যেই অনুমোদিত হয়েছে (স্টুডেন্ট আইডি: ${appItem.admitted_student_id || 'নথিভুক্ত'})।`,
              },
            };
          }
          if (!APPROVABLE_ADMISSION_STATUSES.has(currentStatus)) {
            return {
              status: 409,
              body: {
                success: false,
                error: `"${currentStatus}" অবস্থায় থাকা আবেদন সরাসরি অনুমোদন করা যাবে না। প্রথমে "Under Review" অবস্থায় আনুন।`,
              },
            };
          }

          const existingStudents = await getStudents(tenantId);
          const sessionYear = String(
            appItem.session_id || appItem.session || new Date().getFullYear()
          ).trim();
          const targetClassId = String(
            req.body?.class_id || appItem.applied_class_id || appItem.class_id || 'cls-nurani-1'
          ).trim();
          const targetSectionId =
            String(req.body?.section_id || req.body?.section || appItem.section_id || appItem.section || 'ক').trim() || 'ক';

          // Validate optional uploaded_documents BEFORE mutating any record
          let nextUploadedDocs: Array<{ name: string; url: string }> | undefined;
          if (req.body?.uploaded_documents !== undefined) {
            if (!Array.isArray(req.body.uploaded_documents)) {
              return {
                status: 400,
                body: { success: false, error: 'নথিপত্রের তালিকা সঠিক ফরম্যাটে নেই।' },
              };
            }
            for (const docItem of req.body.uploaded_documents) {
              if (docItem && typeof docItem === 'object' && !isSafeMediaUrl(docItem.url, true)) {
                return {
                  status: 400,
                  body: { success: false, error: 'আপলোডকৃত ডকুমেন্টের লিংক নিরাপদ নয়।' },
                };
              }
            }
            nextUploadedDocs = sanitizeUploadedDocumentsList(req.body.uploaded_documents);
          }

          // Duplicate active BRN check against already admitted students
          const appBrn = appItem.birth_reg_no ? normalizeDigitsOnly(String(appItem.birth_reg_no)) : '';
          if (appBrn) {
            const dupStudent = (existingStudents || []).find((s: any) => {
              const sMeta = s.metaPayload || {};
              const sStatus = String(s.status || sMeta.status || 'active').toLowerCase();
              if (sStatus === 'transferred' || sStatus === 'archived') return false;
              const sBrn = normalizeDigitsOnly(String(sMeta.birth_reg_no || s.birth_reg_no || ''));
              return Boolean(sBrn && sBrn === appBrn);
            });
            if (dupStudent) {
              return {
                status: 409,
                body: {
                  success: false,
                  error: `এই জন্ম নিবন্ধন নম্বর (${appBrn}) দিয়ে ইতোমধ্যে একজন শিক্ষার্থী (${dupStudent.fullNameBn || dupStudent.metaPayload?.name_bn || dupStudent.studentId}) ভর্তি আছে।`,
                },
              };
            }
          }

          // Pre-validate admission fee & Finance RBAC BEFORE creating student record
          const callerRoles =
            Array.isArray(req.user?.roles) && req.user.roles.length > 0
              ? req.user.roles
              : req.user?.role
              ? [req.user.role]
              : [];
          const canManageFinance = Boolean(
            req.user?.is_super_admin || callerRoles.some((r) => FINANCE_WRITE_ROLES.includes(r))
          );

          const [bundle, instInfo] = await Promise.all([
            getTenantSettingsBundle(tenantId),
            findInstitutionByIdExact(tenantId).catch(() => null),
          ]);
          const feeStructures = Array.isArray(bundle?.feeStructures) ? bundle.feeStructures : [];
          const isAdmissionFeeHead = (fs: any) => {
            if (!fs || fs.is_active === false) return false;
            const feeType = String(fs.fee_type || '').trim();
            if (feeType === 'Admission' || feeType === 'Session') return true;
            const label = String(
              fs.fee_name_bn || fs.fee_name_en || fs.fee_head || fs.title || fs.category || ''
            );
            return /ভর্তি|admission|সেশন|session/i.test(label);
          };
          const matchingFee =
            feeStructures.find((fs: any) => fs.class_id === targetClassId && isAdmissionFeeHead(fs)) ||
            feeStructures.find((fs: any) => (fs.class_id === 'all' || !fs.class_id) && isAdmissionFeeHead(fs));

          const configuredFeeAmount =
            Number(matchingFee?.amount) > 0 ? Math.round(Number(matchingFee.amount)) : 0;
          const admissionFeeHeadLabel = String(
            matchingFee?.fee_name_bn || matchingFee?.fee_name_en || 'ভর্তি ও সেশন ফি'
          );
          const hasExplicitFee =
            req.body?.admission_fee_amount !== undefined &&
            req.body?.admission_fee_amount !== null &&
            req.body?.admission_fee_amount !== '';
          const requestedFee = hasExplicitFee ? Number(req.body.admission_fee_amount) : NaN;
          const requestedPaidRaw = Number(req.body?.paid_amount ?? appItem.admission_fee_paid ?? 0);
          const wantsCashCollection =
            Number.isFinite(requestedPaidRaw) && requestedPaidRaw > 0;

          if (!canManageFinance) {
            if (wantsCashCollection) {
              return {
                status: 403,
                body: {
                  success: false,
                  error:
                    'ভর্তি ফি নগদ আদায় (Paid) ও ক্যাশবুক এন্ট্রির অনুমতি কেবল হিসাবরক্ষক বা অ্যাডমিনের রয়েছে। অনুগ্রহ করে বকেয়া (Due) হিসেবে ভর্তি অনুমোদন করুন।',
                },
              };
            }
            if (
              hasExplicitFee &&
              Number.isFinite(requestedFee) &&
              configuredFeeAmount > 0 &&
              Math.round(requestedFee) !== configuredFeeAmount
            ) {
              return {
                status: 403,
                body: {
                  success: false,
                  error:
                    'নির্ধারিত অফিশিয়াল ভর্তি ফি পরিবর্তন বা মওকুফের অনুমতি কেবল হিসাবরক্ষক বা অ্যাডমিনের রয়েছে।',
                },
              };
            }
          }

          const totalAdmissionFee = canManageFinance
            ? Number.isFinite(requestedFee) && requestedFee >= 0
              ? Math.min(500_000, Math.round(requestedFee))
              : configuredFeeAmount
            : configuredFeeAmount > 0
            ? configuredFeeAmount
            : Number.isFinite(requestedFee) && requestedFee >= 0
            ? Math.min(500_000, Math.round(requestedFee))
            : 0;
          const paidAmount =
            canManageFinance && wantsCashCollection
              ? Math.min(totalAdmissionFee, Math.round(requestedPaidRaw))
              : 0;
          const rawPayMethod = String(req.body?.payment_method || appItem.payment_method || '').trim();
          const normalizedPayMethod = normalizeFinancePaymentMethod(
            rawPayMethod === 'ক্যাশ / অনলাইন' ? 'Cash' : rawPayMethod,
            'Cash'
          );

          const numericInstId = await resolveInstitutionNumericId(tenantId);
          const generatedStudentId = generateDynamicStudentId({
            existingStudents,
            tenantId,
            numericInstId,
            sessionOrYear: sessionYear,
          });
          const todayIso = new Date().toISOString().split('T')[0];
          const guardianMobile = normalizeBdMobile(String(appItem.guardian_mobile || ''));
          const studentRecordId = `std-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

          // 1. Create student atomically with unique (class_id, section_id) roll_no
          const createdStudent = await createStudent({
            id: studentRecordId,
            institution_id: tenantId,
            student_id: generatedStudentId,
            name_bn: appItem.applicant_name_bn || appItem.applicant_name_en || 'শিক্ষার্থী',
            name_en: appItem.applicant_name_en || appItem.applicant_name_bn || 'Student',
            class_id: targetClassId,
            section_id: targetSectionId,
            shift: appItem.shift || 'Morning',
            gender: appItem.gender || 'Male',
            dob: appItem.dob || '',
            blood_group: appItem.blood_group || '',
            religion: appItem.religion || '',
            nationality: 'Bangladeshi',
            birth_reg_no: appBrn || undefined,
            present_address: appItem.present_address || '',
            permanent_address: appItem.permanent_address || appItem.present_address || '',
            admission_no: appItem.application_no,
            admission_date: todayIso,
            father_name: appItem.father_name || appItem.father_name_bn || '',
            father_nid: appItem.father_nid || undefined,
            mother_name: appItem.mother_name || appItem.mother_name_bn || '',
            mother_nid: appItem.mother_nid || undefined,
            guardian_name: appItem.guardian_name || appItem.father_name || 'অভিভাবক',
            guardian_mobile: guardianMobile,
            mobile: guardianMobile,
            guardian_id: `grd-${generatedStudentId}`,
            photo_url: appItem.photo_url || undefined,
            previous_school: appItem.previous_school || appItem.previous_institution || '',
            qr_token: `QR-${generatedStudentId}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
            status: 'active',
            session_id: sessionYear,
            _auto_roll: true,
          });

          const finalStudentId = String(createdStudent.student_id || generatedStudentId);
          const finalRollNo = String(createdStudent.roll_no || '01');
          const createdStudentKey = String(createdStudent.id || studentRecordId);

          // Track newly created artifacts for full compensating rollback on any downstream error
          const provisionedAuthKeys: string[] = [];
          let newlyCreatedInvKey: string | null = null;
          let newlyCreatedTxKey: string | null = null;

          try {
            // 2. Provision tenant-scoped random 6-digit PIN (never using mobile number as password)
            const newStudentAliases: string[] = [
              createdStudentKey,
              appItem.application_no,
              `grd-${finalStudentId}`,
            ].filter(Boolean);

            const generatedPin = generateRandom6DigitPin();
            await setServerUserPasswordWithVaultAsync({
              uid: finalStudentId,
              passOrHash: generatedPin,
              plainPassword: generatedPin,
              institutionId: tenantId,
              extraAliases: newStudentAliases,
            });
            provisionedAuthKeys.push(finalStudentId, ...newStudentAliases);

            // 3. Create idempotent admission fee invoice & optional cashbook voucher
            const invoiceNo = `ADM-INV-${finalStudentId}`;
            const { createdInvoice, effectiveInvoiceNo, createdTransaction } = await withKeyLock(
              `finance-invoices:${tenantId}`,
              async () => {
                const existingInvoices = await getInvoices(tenantId);
                const alreadyHasInv = (existingInvoices || []).find(
                  (i: any) =>
                    String(i.invoice_no || i.invoiceNo || i.metaPayload?.invoice_no || '') === invoiceNo
                );
                const inv =
                  alreadyHasInv ||
                  (totalAdmissionFee > 0
                    ? await createInvoice({
                        id: `inv-adm-${finalStudentId}`,
                        institution_id: tenantId,
                        invoice_no: invoiceNo,
                        student_id: finalStudentId,
                        student_name: createdStudent.name_bn,
                        roll_no: finalRollNo,
                        class_id: targetClassId,
                        month: 'ভর্তি ফি',
                        year: new Date().getFullYear(),
                        fee_head: admissionFeeHeadLabel,
                        items: [
                          {
                            head_id: String(matchingFee?.id || 'fee-admission'),
                            head_name: admissionFeeHeadLabel,
                            description: admissionFeeHeadLabel,
                            amount: totalAdmissionFee,
                          },
                        ],
                        total_amount: totalAdmissionFee,
                        waiver_discount: 0,
                        paid_amount: paidAmount,
                        due_amount: Math.max(0, totalAdmissionFee - paidAmount),
                        status: paidAmount >= totalAdmissionFee ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Unpaid',
                        payment_method: paidAmount > 0 ? normalizedPayMethod : undefined,
                        payment_date: paidAmount > 0 ? todayIso : '',
                        issue_date: todayIso,
                        due_date: todayIso,
                      })
                    : null);
                const createdNewInv = !alreadyHasInv && Boolean(inv);
                if (createdNewInv && inv) {
                  newlyCreatedInvKey = String(inv.id || inv.metaPayload?.id || invoiceNo);
                }
                const effInvNo = inv ? invoiceNo : undefined;

                // 3b. Atomically record idempotent Income cashbook voucher when admission fee is paid on approval
                let tx: any = null;
                if (paidAmount > 0 && effInvNo) {
                  const admVoucherNo = `CR-ADM-${finalStudentId}`;
                  const existingTxs = await getTransactions(tenantId);
                  const alreadyHasTx = (existingTxs || []).find(
                    (t: any) =>
                      String(t.voucher_no || t.voucherNo || t.metaPayload?.voucher_no || '') === admVoucherNo ||
                      String(t.reference_invoice_no || t.metaPayload?.reference_invoice_no || '') === effInvNo
                  );
                  tx =
                    alreadyHasTx ||
                    (await createTransaction({
                      id: `tx-adm-${finalStudentId}`,
                      voucher_no: admVoucherNo,
                      date: todayIso,
                      type: 'Income',
                      category_head: admissionFeeHeadLabel,
                      amount: paidAmount,
                      description: `${createdStudent.name_bn} (${finalStudentId})-এর ভর্তি ফি আদায় (রশিদ: ${effInvNo})`,
                      payment_method: normalizedPayMethod,
                      student_id: finalStudentId,
                      reference_invoice_no: effInvNo,
                      handled_by: req.user?.name || req.user?.uid || 'ভর্তি শাখা',
                      institution_id: tenantId,
                    }));
                  if (!alreadyHasTx && tx) {
                    newlyCreatedTxKey = String(tx.id || tx.metaPayload?.id || admVoucherNo);
                  }
                }

                return {
                  createdInvoice: inv,
                  effectiveInvoiceNo: effInvNo,
                  createdTransaction: tx,
                };
              }
            );

            const resolvedPaymentStatus =
              totalAdmissionFee === 0
                ? 'Paid'
                : paidAmount >= totalAdmissionFee
                ? 'Paid'
                : paidAmount > 0
                ? 'Partial'
                : 'Unpaid';

            // 4. Mark admission as Approved atomically with linked student, invoice, fee & documents
            const updatedAdmission = await updateAdmission(
              req.params.id,
              {
                workflow_status: 'Approved',
                status: 'Approved',
                section: targetSectionId,
                section_id: targetSectionId,
                admitted_student_id: finalStudentId,
                admitted_roll_no: finalRollNo,
                official_admission_fee: totalAdmissionFee,
                payment_status: resolvedPaymentStatus,
                ...(effectiveInvoiceNo ? { admission_invoice_no: effectiveInvoiceNo } : {}),
                ...(nextUploadedDocs !== undefined ? { uploaded_documents: nextUploadedDocs } : {}),
                approved_by: req.user?.name || req.user?.uid || 'Admin',
                approved_at: new Date().toISOString(),
                review_notes:
                  typeof req.body?.review_notes === 'string'
                    ? req.body.review_notes.trim().slice(0, 500)
                    : appItem.review_notes,
              },
              tenantId
            );

            if (!updatedAdmission) {
              throw new Error('ভর্তি আবেদনের চূড়ান্ত স্ট্যাটাস হালনাগাদ ব্যর্থ হয়েছে।');
            }

            // 5. Server-side tamper-evident audit entry (ZERO plaintext passwords)
            await appendServerAuditLog(req, {
              institution_id: tenantId,
              action_type: 'APPROVE',
              module: 'AdmissionManagement',
              target_id: String(appItem.application_no || req.params.id),
              details: `ভর্তি অনুমোদন সম্পন্ন: ${createdStudent.name_bn} (আবেদন নং: ${appItem.application_no}) → স্টুডেন্ট আইডি: ${finalStudentId}, রোল: ${finalRollNo}, শাখা: ${targetSectionId}${effectiveInvoiceNo ? `, ইনভয়েস: ${effectiveInvoiceNo}` : ' (ভর্তি ফি প্রযোজ্য নয়)'}। স্টুডেন্ট ও অভিভাবক পোর্টাল অ্যাকাউন্ট নিরাপদভাবে সক্রিয় করা হয়েছে (পাসওয়ার্ড গোপন)।`,
              severity: 'medium',
              previous_state: currentStatus,
              new_state: 'Approved',
              compliance_tag: 'ADMISSION_ATOMIC_APPROVE',
            });

            const classList = Array.isArray((bundle as any)?.classes) ? (bundle as any).classes : [];
            const matchedClassObj = classList.find((c: any) => String(c?.id || '') === targetClassId);
            const resolvedClassNameBn = String(matchedClassObj?.name_bn || matchedClassObj?.name || '').trim();

            return {
              status: 200,
              smsPayload: guardianMobile
                ? {
                    to: guardianMobile,
                    instName: String(instInfo?.name_bn || instInfo?.name_en || 'শিক্ষা প্রতিষ্ঠান').trim(),
                    studentName: String(createdStudent.name_bn || appItem.applicant_name_bn || 'শিক্ষার্থী').trim(),
                    classNameBn: resolvedClassNameBn,
                    rollNo: finalRollNo,
                    studentId: finalStudentId,
                  }
                : null,
              body: {
                success: true,
                data: {
                  admission: updatedAdmission,
                  student: createdStudent,
                  invoice: createdInvoice,
                  transaction: createdTransaction,
                },
              },
            };
          } catch (approveStepErr) {
            // Compensating rollback so partial failure never leaves orphan student/invoice/tx/passwords
            if (newlyCreatedTxKey) {
              await deleteTransaction(newlyCreatedTxKey, tenantId).catch(() => {});
            }
            if (newlyCreatedInvKey) {
              await deleteInvoice(newlyCreatedInvKey, tenantId).catch(() => {});
            }
            for (const key of provisionedAuthKeys) {
              clearServerUserPasswordHash(key, tenantId);
            }
            await deleteStudent(createdStudentKey, tenantId).catch(() => {});
            throw approveStepErr;
          }
        });

        // Dispatch concise admission approval SMS server-side OUTSIDE the tenant concurrency lock
        if (outcome.status === 200 && (outcome as any).smsPayload) {
          const sp = (outcome as any).smsPayload as {
            to: string;
            instName: string;
            studentName: string;
            classNameBn: string;
            rollNo: string;
            studentId: string;
          };
          const instShort = sp.instName.slice(0, 36);
          const studentShort = sp.studentName.slice(0, 28);
          const clsPart = sp.classNameBn ? `শ্রেণি: ${sp.classNameBn.slice(0, 24)}, ` : '';
          const approveSmsMsg = `${instShort}: অভিনন্দন! ${studentShort} ভর্তি নিশ্চিত। ${clsPart}রোল: ${sp.rollNo}, আইডি: ${sp.studentId}। পিন অফিস থেকে নিন।`;
          const smsRes = await sendServerSideTenantSms({
            tenantId,
            to: sp.to,
            recipientName: sp.studentName,
            templateType: 'Admission',
            message: approveSmsMsg,
          }).catch((err: any) => ({
            ok: false,
            mode: undefined,
            code: 'SMS_ERROR',
            quota: undefined,
            error: String(err?.message || 'SMS error'),
          }));
          if ((outcome.body as any)?.data) {
            (outcome.body as any).data.sms_notification = {
              sent: Boolean(smsRes.ok),
              mode: smsRes.mode,
              code: smsRes.code,
              ...(smsRes.quota ? { quota: smsRes.quota } : {}),
              error: smsRes.ok ? undefined : smsRes.error,
            };
          }
        }

        return res.status(outcome.status).json(outcome.body);
      } catch (error: any) {
        return sendSafeErrorResponse(res, error, 'ভর্তি আবেদন অনুমোদন করা যায়নি।');
      }
    }
  );

  app.delete(
    '/api/admissions/:id',
    verifyTenantGuard,
    requireRoles(DELETE_AUTHORITY_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const existing = await getAdmissionById(req.params.id, tenantId);
        if (!existing) {
          return res.status(404).json({
            success: false,
            error: 'মুছে ফেলার জন্য ভর্তি আবেদন খুঁজে পাওয়া যায়নি।',
          });
        }
        const normExisting = normalizeAdmissionItem(existing);
        if (normExisting.workflow_status === 'Approved' || normExisting.status === 'Approved') {
          return res.status(409).json({
            success: false,
            error:
              'চূড়ান্তভাবে অনুমোদিত (Approved) ভর্তি আবেদন মুছে ফেলা যাবে না; এটি শিক্ষার্থী ও ফি লেজারের স্থায়ী অডিট রেকর্ড।',
          });
        }
        await deleteAdmission(req.params.id, tenantId);

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'DELETE',
          module: 'AdmissionManagement',
          target_id: String(normExisting.application_no || req.params.id),
          details: `ভর্তি আবেদন অপসারণ করা হয়েছে: ${normExisting.applicant_name_bn || req.params.id} (${normExisting.application_no})।`,
          severity: 'high',
          compliance_tag: 'ADMISSION_DELETED',
        });

        res.json({ success: true });
      } catch (error: any) {
        return sendSafeErrorResponse(res, error, 'ভর্তি আবেদন মুছে ফেলা যায়নি।');
      }
    }
  );
}
