import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  verifyServerSessionToken,
  DELETE_AUTHORITY_ROLES,
  FINANCE_WRITE_ROLES,
  STAFF_MANAGEMENT_ROLES,
  ACADEMIC_WRITE_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractSessionCookie } from '../../middleware/authCrypto.ts';
import { rateLimiter } from '../../middleware/security.ts';
import { extractTenantId, resolveInstitutionStringId } from '../../db/tenant.ts';
import { getTenantSettingsBundle, mutateTenantSettingsAtomic } from '../../db/settings.ts';
import { getInstitutionById } from '../../db/institutions.ts';
import { getStudents } from '../../db/students.ts';
import { getTeachers, getStaff } from '../../db/teachers.ts';
import { ADMIN_INSTITUTION_ROLES, resolveAuthorizedTenantId } from '../serverHelpers.ts';
import { EXAM_CONTROLLER_ROLES } from '../examValidators.ts';
import { toSafeClientError } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { resolveServerTenantHmacSalt } from '../secretCipher.ts';
import {
  generateSignedQRPayload,
  verifySignedQRPayload,
  type SignedQRPayloadData,
} from '../../utils/securityCrypto.ts';

const DOCUMENT_ISSUER_ROLES = Array.from(
  new Set([
    ...ADMIN_INSTITUTION_ROLES,
    ...STAFF_MANAGEMENT_ROLES,
    ...FINANCE_WRITE_ROLES,
    ...EXAM_CONTROLLER_ROLES,
  ])
);

export const ALLOWED_DOCUMENT_TYPES = new Set([
  'Student ID Card',
  'Teacher ID Card',
  'Staff ID Card',
  'Admit Card',
  'Marksheet',
  'Transfer Certificate',
  'Testimonial',
  'Character Certificate',
  'Bonafide Certificate',
  'Promotion Certificate',
  'Experience Certificate',
  'Salary Certificate',
  'Salary Payslip',
  'Fee Receipt',
  'Money Receipt',
  'Admission Form',
]);

function getDhakaIsoDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    const now = new Date(Date.now() + 6 * 60 * 60 * 1000);
    return now.toISOString().split('T')[0];
  }
}

function sanitizeDocMeta(value: unknown, depth = 0): any {
  if (depth > 5 || value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(value)) {
      return value.length <= 220_000 ? value : '';
    }
    return value.slice(0, 4000);
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 120).map((item) => sanitizeDocMeta(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (typeof k !== 'string' || k.length > 80) continue;
      out[k] = sanitizeDocMeta(v, depth + 1);
    }
    return out;
  }
  return undefined;
}

function resolveQrTypeForDocument(docType: string): SignedQRPayloadData['type'] {
  if (docType === 'Student ID Card') return 'STUDENT_ID';
  if (docType === 'Teacher ID Card') return 'TEACHER_ID';
  if (docType === 'Staff ID Card') return 'STAFF_ID';
  if (docType === 'Admit Card') return 'ADMIT_CARD';
  if (docType.includes('Receipt')) return 'RECEIPT';
  return 'DOCUMENT';
}

export function buildServerSignedDocumentQr(
  doc: {
    document_type: string;
    recipient_id: string;
    recipient_name: string;
    class_or_designation?: string;
    serial_no: string;
    issue_date: string;
    meta_payload?: Record<string, any>;
  },
  tenantId: string,
  hmacSalt?: string
): string {
  const meta = doc.meta_payload || {};
  const signed = generateSignedQRPayload(
    {
      type: resolveQrTypeForDocument(doc.document_type),
      id: String(doc.recipient_id || 'ID-001'),
      serial_no: String(doc.serial_no || doc.recipient_id || 'SN-001'),
      institution_id: tenantId,
      session: String(meta.session || meta.academic_session || new Date().getFullYear()),
      roll: meta.roll_no ? String(meta.roll_no) : undefined,
      class_name: String(meta.class_name || doc.class_or_designation || ''),
      name: String(doc.recipient_name || meta.name_bn || meta.student_name || ''),
      exam_title: meta.exam_title ? String(meta.exam_title) : undefined,
      issued_at: doc.issue_date,
    },
    resolveServerTenantHmacSalt(tenantId, hmacSalt)
  );
  return signed.token;
}

function normalizeIncomingIssuedDocument(
  raw: any,
  tenantId: string,
  hmacSalt: string,
  idx: number
): { ok: true; doc: any } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'অবৈধ ডকুমেন্ট পেলোড।' };
  }
  const documentType = String(raw.document_type || '').trim().slice(0, 100);
  const recipientId = String(raw.recipient_id || '').trim().slice(0, 80);
  const recipientName = String(raw.recipient_name || '').trim().slice(0, 140);

  if (!documentType || !ALLOWED_DOCUMENT_TYPES.has(documentType)) {
    return { ok: false, error: 'অননুমোদিত বা অবৈধ ডকুমেন্টের ধরন।' };
  }
  if (!recipientId || !recipientName) {
    return { ok: false, error: 'প্রাপকের আইডি ও নাম আবশ্যক।' };
  }

  const sanitizedMeta =
    raw.meta_payload && typeof raw.meta_payload === 'object' && !Array.isArray(raw.meta_payload)
      ? sanitizeDocMeta(raw.meta_payload)
      : {};
  if (Buffer.byteLength(JSON.stringify(sanitizedMeta || {}), 'utf8') > 128 * 1024) {
    return { ok: false, error: 'ডকুমেন্টের মেটাডেটা সর্বোচ্চ সীমা (128KB) অতিক্রম করেছে।' };
  }

  const rawStatus = String(raw.status || 'Valid').trim();
  const safeStatus = rawStatus === 'Pending' ? 'Pending' : 'Valid';
  const dhakaToday = getDhakaIsoDate();
  const issueDate = String(raw.issue_date || dhakaToday).trim().slice(0, 32);
  const serialNo =
    String(raw.serial_no || '').trim().slice(0, 64) ||
    `DOC-${dhakaToday.slice(0, 4)}-${Date.now().toString().slice(-5)}${idx}-${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
  const safeId =
    typeof raw.id === 'string' && raw.id.trim().length >= 3
      ? raw.id.trim().slice(0, 80)
      : `doc-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;
  const classOrDesignation = String(raw.class_or_designation || '').trim().slice(0, 120);

  const signedToken =
    safeStatus === 'Valid'
      ? buildServerSignedDocumentQr(
          {
            document_type: documentType,
            recipient_id: recipientId,
            recipient_name: recipientName,
            class_or_designation: classOrDesignation,
            serial_no: serialNo,
            issue_date: issueDate,
            meta_payload: sanitizedMeta,
          },
          tenantId,
          hmacSalt
        )
      : String(raw.qr_token || `PENDING-${recipientId}-${serialNo}`).slice(0, 256);

  return {
    ok: true,
    doc: {
      id: safeId,
      institution_id: tenantId,
      document_type: documentType,
      recipient_id: recipientId,
      recipient_name: recipientName,
      class_or_designation: classOrDesignation,
      issue_date: issueDate,
      serial_no: serialNo,
      qr_token: signedToken,
      status: safeStatus,
      digital_signature_present: safeStatus === 'Valid' ? Boolean(raw.digital_signature_present ?? true) : false,
      meta_payload: {
        ...sanitizedMeta,
        ...(safeStatus === 'Valid' ? { signed_token: signedToken } : {}),
      },
    },
  };
}

function isSafeImagePhoto(url?: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (/^https?:\/\//i.test(trimmed) || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

export function registerDocumentEngineRoutes(app: Express) {
  // 1. Atomic Single & Batch Document Issue / Approve with Server-Side HMAC Signing
  app.post(
    '/api/documents/issue',
    rateLimiter(60000, 60, 'doc_issue'),
    verifyTenantGuard,
    requireRoles(DOCUMENT_ISSUER_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const rawList = Array.isArray(body.documents)
          ? body.documents
          : body.document && typeof body.document === 'object'
          ? [body.document]
          : null;

        if (!rawList || rawList.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'ইস্যু করার জন্য কমপক্ষে একটি ডকুমেন্ট প্রয়োজন।',
          });
        }
        if (rawList.length > 250) {
          return res.status(400).json({
            success: false,
            error: 'একবারে সর্বোচ্চ ২৫০টি ডকুমেন্ট ব্যাচ ইস্যু করা যাবে।',
          });
        }

        let validationError: string | null = null;
        let issuedDocs: any[] = [];

        const { updated } = await mutateTenantSettingsAtomic(tenantId, (bundle) => {
          const hmacSalt = resolveServerTenantHmacSalt(tenantId, bundle.securitySettings?.hmac_secret_salt);
          const normalized: any[] = [];

          for (let i = 0; i < rawList.length; i++) {
            const parsed = normalizeIncomingIssuedDocument(rawList[i], tenantId, hmacSalt, i);
            if (parsed.ok === false) {
              validationError = parsed.error;
              return { next: {} };
            }
            normalized.push(parsed.doc);
          }

          const existingDocs = Array.isArray(bundle.issuedDocuments) ? bundle.issuedDocuments : [];
          const incomingIds = new Set(normalized.map((d) => String(d.id)));
          const approvedKeys = new Set(
            normalized
              .filter((d) => d.status === 'Valid')
              .map((d) => `${String(d.recipient_id)}::${String(d.document_type)}`)
          );

          const remaining = existingDocs.filter((d: any) => {
            if (incomingIds.has(String(d?.id || ''))) return false;
            if (
              String(d?.status || '') === 'Pending' &&
              approvedKeys.has(`${String(d?.recipient_id || '')}::${String(d?.document_type || '')}`)
            ) {
              return false;
            }
            return true;
          });

          issuedDocs = normalized;
          return {
            next: {
              issuedDocuments: [...normalized, ...remaining].slice(0, 2000),
            },
          };
        });

        if (validationError) {
          return res.status(400).json({ success: false, error: validationError });
        }

        const primary = issuedDocs[0];
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: issuedDocs.length === 1 ? 'APPROVE' : 'CREATE',
          module: 'DocumentEngine',
          target_id: issuedDocs.length === 1 ? String(primary?.serial_no || primary?.id) : `batch-${issuedDocs.length}`,
          details:
            issuedDocs.length === 1
              ? `ডকুমেন্ট ইস্যু ও ডিজিটাল সাইন সম্পন্ন: ${primary?.document_type} (#${primary?.serial_no}) — ${primary?.recipient_name}`
              : `বাল্ক ডকুমেন্ট ইস্যু ও ডিজিটাল সাইন: ${issuedDocs.length}টি ${primary?.document_type || 'ডকুমেন্ট'}`,
          severity: 'low',
          compliance_tag: issuedDocs.length === 1 ? 'DOCUMENT_ISSUED' : 'BULK_DOCUMENTS_ISSUED',
        });

        return res.json({
          success: true,
          data: {
            document: primary,
            documents: issuedDocs,
            issuedDocuments: updated.issuedDocuments || [],
          },
        });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'ডকুমেন্ট ইস্যু করতে সার্ভার ত্রুটি ঘটেছে।'),
        });
      }
    }
  );

  // 2. Revoke an Issued Document (Immutable Archive Trail)
  app.post(
    '/api/documents/:id/revoke',
    rateLimiter(60000, 40, 'doc_revoke'),
    verifyTenantGuard,
    requireRoles(DOCUMENT_ISSUER_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const docId = String(req.params?.id || '').trim();
        if (!docId) {
          return res.status(400).json({ success: false, error: 'ডকুমেন্ট আইডি আবশ্যক।' });
        }
        const reason = String(req.body?.reason || 'কর্তৃপক্ষ কর্তৃক প্রত্যাহার ও বাতিল')
          .trim()
          .slice(0, 300);

        let revokedDoc: any = null;
        const { updated } = await mutateTenantSettingsAtomic(tenantId, (bundle) => {
          const existingDocs = Array.isArray(bundle.issuedDocuments) ? bundle.issuedDocuments : [];
          const found = existingDocs.find((d: any) => String(d?.id || '') === docId);
          if (!found) {
            return { next: {} };
          }
          revokedDoc = {
            ...found,
            institution_id: tenantId,
            status: 'Revoked',
            meta_payload: {
              ...(found.meta_payload || {}),
              revocation_reason: reason,
              revoked_at: new Date().toISOString(),
              revoked_by: req.user?.name || req.user?.uid || 'Admin',
            },
          };
          return {
            next: {
              issuedDocuments: existingDocs.map((d: any) =>
                String(d?.id || '') === docId ? revokedDoc : d
              ),
            },
          };
        });

        if (!revokedDoc) {
          return res.status(404).json({
            success: false,
            error: 'সার্ভার আর্কাইভে ডকুমেন্টটি খুঁজে পাওয়া যায়নি।',
          });
        }

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'DocumentEngine',
          target_id: String(revokedDoc.serial_no || revokedDoc.id),
          details: `ডকুমেন্ট বাতিল (Revoked): ${revokedDoc.document_type} (#${revokedDoc.serial_no}) — ${revokedDoc.recipient_name} | কারণ: ${reason}`,
          severity: 'medium',
          compliance_tag: 'DOCUMENT_REVOKED',
        });

        return res.json({
          success: true,
          data: {
            document: revokedDoc,
            issuedDocuments: updated.issuedDocuments || [],
          },
        });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'ডকুমেন্ট বাতিল করতে সমস্যা হয়েছে।'),
        });
      }
    }
  );

  // 3. Delete Pending or Revoked Document (Top Delete Authority Only; Valid Docs Blocked)
  app.delete(
    '/api/documents/:id',
    rateLimiter(60000, 30, 'doc_delete'),
    verifyTenantGuard,
    requireRoles(DELETE_AUTHORITY_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const docId = String(req.params?.id || '').trim();
        if (!docId) {
          return res.status(400).json({ success: false, error: 'ডকুমেন্ট আইডি আবশ্যক।' });
        }

        let targetDoc: any = null;
        let blockedValid = false;

        const { updated } = await mutateTenantSettingsAtomic(tenantId, (bundle) => {
          const existingDocs = Array.isArray(bundle.issuedDocuments) ? bundle.issuedDocuments : [];
          const found = existingDocs.find((d: any) => String(d?.id || '') === docId);
          if (!found) {
            return { next: {} };
          }
          if (String(found.status || '') === 'Valid') {
            blockedValid = true;
            return { next: {} };
          }
          targetDoc = found;
          return {
            next: {
              issuedDocuments: existingDocs.filter((d: any) => String(d?.id || '') !== docId),
            },
          };
        });

        if (blockedValid) {
          return res.status(409).json({
            success: false,
            error: 'বৈধ (Valid) সনদ সরাসরি মুছা যাবে না। প্রথমে সনদটি বাতিল (Revoke) করুন।',
          });
        }
        if (!targetDoc) {
          return res.status(404).json({
            success: false,
            error: 'আর্কাইভে ডকুমেন্টটি খুঁজে পাওয়া যায়নি।',
          });
        }

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'DELETE',
          module: 'DocumentEngine',
          target_id: String(targetDoc.serial_no || targetDoc.id),
          details: `আর্কাইভ থেকে ডকুমেন্ট অপসারণ: ${targetDoc.document_type} (#${targetDoc.serial_no}) — ${targetDoc.recipient_name}`,
          severity: 'high',
          compliance_tag: 'DOCUMENT_DELETED',
        });

        return res.json({
          success: true,
          data: {
            deletedId: docId,
            issuedDocuments: updated.issuedDocuments || [],
          },
        });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'ডকুমেন্ট অপসারণ করতে সমস্যা হয়েছে।'),
        });
      }
    }
  );

  // 3b. Restore Soft-Deleted Document from Recycle Bin (Preserves Original Pending/Revoked Status — NEVER Auto-Promotes to Valid)
  app.post(
    '/api/documents/restore',
    rateLimiter(60000, 30, 'doc_restore'),
    verifyTenantGuard,
    requireRoles(DELETE_AUTHORITY_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const raw = req.body?.document && typeof req.body.document === 'object' ? req.body.document : req.body;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
          return res.status(400).json({ success: false, error: 'পুনরুদ্ধারের জন্য বৈধ ডকুমেন্ট পেলোড আবশ্যক।' });
        }

        const documentType = String(raw.document_type || '').trim().slice(0, 100);
        const recipientId = String(raw.recipient_id || '').trim().slice(0, 80);
        const recipientName = String(raw.recipient_name || '').trim().slice(0, 140);
        if (!documentType || !ALLOWED_DOCUMENT_TYPES.has(documentType) || !recipientId || !recipientName) {
          return res.status(400).json({ success: false, error: 'ডকুমেন্টের আবশ্যিক তথ্য সঠিক নয়।' });
        }

        const rawStatus = String(raw.status || 'Revoked').trim();
        // Only Pending or Revoked documents can ever have been soft-deleted; never auto-promote Revoked -> Valid
        const preservedStatus =
          rawStatus === 'Pending'
            ? 'Pending'
            : rawStatus === 'Invalid' || rawStatus === 'Cancelled' || rawStatus === 'Revoked'
            ? 'Revoked'
            : 'Revoked';

        const sanitizedMeta =
          raw.meta_payload && typeof raw.meta_payload === 'object' && !Array.isArray(raw.meta_payload)
            ? sanitizeDocMeta(raw.meta_payload)
            : {};
        if (Buffer.byteLength(JSON.stringify(sanitizedMeta || {}), 'utf8') > 128 * 1024) {
          return res.status(400).json({ success: false, error: 'ডকুমেন্টের মেটাডেটা সর্বোচ্চ সীমা (128KB) অতিক্রম করেছে।' });
        }

        const safeId =
          typeof raw.id === 'string' && raw.id.trim().length >= 3
            ? raw.id.trim().slice(0, 80)
            : `doc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const serialNo =
          String(raw.serial_no || '').trim().slice(0, 64) ||
          `DOC-${getDhakaIsoDate().slice(0, 4)}-${Date.now().toString().slice(-5)}`;
        const issueDate = String(raw.issue_date || getDhakaIsoDate()).trim().slice(0, 32);

        const restoredDoc = {
          id: safeId,
          institution_id: tenantId,
          document_type: documentType,
          recipient_id: recipientId,
          recipient_name: recipientName,
          class_or_designation: String(raw.class_or_designation || '').trim().slice(0, 120),
          issue_date: issueDate,
          serial_no: serialNo,
          qr_token: String(raw.qr_token || `RESTORED-${recipientId}-${serialNo}`).slice(0, 512),
          status: preservedStatus,
          digital_signature_present: preservedStatus === 'Pending' ? false : Boolean(raw.digital_signature_present),
          meta_payload: {
            ...sanitizedMeta,
            restored_at: new Date().toISOString(),
            restored_by: req.user?.name || req.user?.uid || 'Admin',
          },
        };

        const { updated } = await mutateTenantSettingsAtomic(tenantId, (bundle) => {
          const existingDocs = Array.isArray(bundle.issuedDocuments) ? bundle.issuedDocuments : [];
          return {
            next: {
              issuedDocuments: [
                restoredDoc,
                ...existingDocs.filter((d: any) => String(d?.id || '') !== safeId),
              ].slice(0, 2000),
            },
          };
        });

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'DocumentEngine',
          target_id: String(restoredDoc.serial_no || restoredDoc.id),
          details: `রিসাইকেল বিন থেকে ডকুমেন্ট পুনরুদ্ধার (${preservedStatus}): ${restoredDoc.document_type} (#${restoredDoc.serial_no}) — ${restoredDoc.recipient_name}`,
          severity: 'medium',
          compliance_tag: 'DOCUMENT_RESTORED',
        });

        return res.json({
          success: true,
          data: {
            document: restoredDoc,
            issuedDocuments: updated.issuedDocuments || [],
          },
        });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'ডকুমেন্ট পুনরুদ্ধার করতে সমস্যা হয়েছে।'),
        });
      }
    }
  );

  // 4. Authoritative Server-Side Cryptographic & Archive Verification (Public + Authenticated)
  app.post(
    '/api/documents/verify',
    rateLimiter(60000, 30, 'doc_verify'),
    async (req, res) => {
      try {
        const token = String(req.body?.token || '').trim();
        if (!token || token.length > 2048) {
          return res.status(400).json({
            success: false,
            error: 'যাচাইয়ের জন্য বৈধ সিরিয়াল নম্বর বা QR টোকেন দিন।',
          });
        }

        const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
        const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
        const verifiedSession = verifyServerSessionToken(sessionToken);
        const sessionRoles: string[] = verifiedSession
          ? Array.isArray(verifiedSession.roles) && verifiedSession.roles.length > 0
            ? verifiedSession.roles.map(String)
            : [String(verifiedSession.role || '')]
          : [];
        const isAuthenticatedTenantStaff = Boolean(
          verifiedSession &&
            (verifiedSession.is_super_admin ||
              (resolveInstitutionStringId(verifiedSession.institution_id) === tenantId &&
                sessionRoles.some(
                  (r) =>
                    ADMIN_INSTITUTION_ROLES.includes(r) ||
                    STAFF_MANAGEMENT_ROLES.includes(r) ||
                    ACADEMIC_WRITE_ROLES.includes(r) ||
                    FINANCE_WRITE_ROLES.includes(r)
                )))
        );

        const [bundle, institution, students, teachers, staffList] = await Promise.all([
          getTenantSettingsBundle(tenantId),
          getInstitutionById(tenantId),
          getStudents(tenantId),
          getTeachers(tenantId),
          getStaff(tenantId),
        ]);

        const instNameBn = String(institution?.name_bn || 'শিক্ষা প্রতিষ্ঠান');
        const hmacSalt = resolveServerTenantHmacSalt(tenantId, bundle.securitySettings?.hmac_secret_salt);
        const issuedDocuments = Array.isArray(bundle.issuedDocuments) ? bundle.issuedDocuments : [];
        const classes = Array.isArray(bundle.classes) ? bundle.classes : [];

        // A. Cryptographic Signed QR Token (CDH-SIG:v1:...)
        if (token.startsWith('CDH-SIG:v1:')) {
          const cryptoResult = verifySignedQRPayload(token, hmacSalt);
          if (cryptoResult.isTampered) {
            const tamperReason =
              cryptoResult.errorReason ||
              'ডিজিটাল সিগনেচার অমিল! এই কিউআর কোডটি জাল বা এর ডাটা অননুমোদিতভাবে পরিবর্তন করা হয়েছে।';
            return res.json({
              success: true,
              tamperError: tamperReason,
              result: {
                type: 'জাল বা বিকৃত কার্ড (Tampered / Counterfeit QR)',
                isValid: false,
                status: 'TAMPER_DETECTED',
                title: 'জালিয়াতি শনাক্ত: ক্রিপ্টোগ্রাফিক সিগনেচার ব্যর্থ',
                serialNo: cryptoResult.payload?.s || 'UNKNOWN',
                recipient: cryptoResult.payload?.n || 'অজ্ঞাত / সংশোধিত',
                recipientId: cryptoResult.payload?.id || 'UNKNOWN',
                issueDate: cryptoResult.payload?.iss || 'N/A',
                institution: instNameBn,
                hasDigitalSignature: false,
                isCryptoVerified: false,
                tamperReason,
              },
            });
          }

          if (cryptoResult.isValid && cryptoResult.payload) {
            const payload = cryptoResult.payload;
            const isInstMatch =
              !payload.inst || resolveInstitutionStringId(payload.inst) === tenantId;
            const matchedStudent = (students || []).find(
              (s: any) =>
                String(s.student_id || s.studentId || '') === String(payload.id || '') ||
                String(s.id || '') === String(payload.id || '')
            );
            const matchedTeacher = (teachers || []).find(
              (t: any) =>
                String(t.teacher_id || t.teacherId || '') === String(payload.id || '') ||
                String(t.id || '') === String(payload.id || '')
            );
            const matchedStaff = (staffList || []).find(
              (st: any) =>
                String(st.employee_id || st.staff_id || '') === String(payload.id || '') ||
                String(st.id || '') === String(payload.id || '')
            );
            const matchedDoc = issuedDocuments.find(
              (d: any) =>
                (payload.s && (String(d.serial_no) === String(payload.s) || String(d.qr_token) === token)) ||
                String(d.meta_payload?.signed_token || '') === token ||
                (payload.id && String(d.serial_no) === String(payload.id))
            );

            const isDocRevokedOrPending = matchedDoc ? String(matchedDoc.status) !== 'Valid' : false;
            const isStudentInactive = matchedStudent
              ? String(matchedStudent.status || 'active').toLowerCase() !== 'active'
              : false;
            const isTeacherInactive =
              payload.t === 'TEACHER_ID' && matchedTeacher
                ? String(matchedTeacher.status || 'active').toLowerCase() !== 'active'
                : false;
            const isStaffInactive =
              payload.t === 'STAFF_ID' && matchedStaff
                ? String(matchedStaff.status || 'active').toLowerCase() !== 'active'
                : false;
            const isUnverifiedArchiveCert = payload.t === 'DOCUMENT' && !matchedDoc;
            const overallValid =
              isInstMatch &&
              !isDocRevokedOrPending &&
              !isStudentInactive &&
              !isTeacherInactive &&
              !isStaffInactive &&
              !isUnverifiedArchiveCert;

            const resolvedClassName =
              payload.c ||
              (matchedStudent
                ? classes.find((c: any) => String(c.id) === String(matchedStudent.class_id))?.name_bn ||
                  matchedStudent.class_id
                : undefined) ||
              matchedTeacher?.designation ||
              matchedStaff?.designation ||
              matchedDoc?.class_or_designation ||
              (payload.t === 'TEACHER_ID' || payload.t === 'STAFF_ID' ? 'প্রযোজ্য পদবী' : 'প্রযোজ্য শ্রেণি');

            const resolvedStatus = !isInstMatch
              ? 'ভুল প্রতিষ্ঠান (Wrong Institution)'
              : isDocRevokedOrPending
              ? `অকার্যকর সনদ (${matchedDoc?.status})`
              : isUnverifiedArchiveCert
              ? 'আর্কাইভে পাওয়া যায়নি (Unarchived / Removed)'
              : isStudentInactive
              ? `নিষ্ক্রিয় শিক্ষার্থী (${matchedStudent?.status})`
              : isTeacherInactive
              ? `নিষ্ক্রিয় শিক্ষক (${matchedTeacher?.status})`
              : isStaffInactive
              ? `নিষ্ক্রিয় স্টাফ (${matchedStaff?.status})`
              : 'বৈধ ও সুরক্ষিত (Server HMAC Verified)';

            const photoCandidate =
              matchedStudent?.photo_url ||
              matchedTeacher?.photo_url ||
              matchedStaff?.photo_url ||
              matchedDoc?.meta_payload?.photo_url;

            return res.json({
              success: true,
              tamperError: null,
              result: {
                type:
                  payload.t === 'STUDENT_ID'
                    ? 'শিক্ষার্থী ডিজিটাল পরিচয়পত্র'
                    : payload.t === 'TEACHER_ID'
                    ? 'শিক্ষক ডিজিটাল পরিচয়পত্র'
                    : payload.t === 'STAFF_ID'
                    ? 'কর্মচারী ডিজিটাল পরিচয়পত্র'
                    : payload.t === 'ADMIT_CARD'
                    ? 'পরীক্ষার প্রবেশপত্র'
                    : 'ডিজিটাল অফিসিয়াল সনদ',
                isValid: overallValid,
                status: resolvedStatus,
                title:
                  payload.t === 'STUDENT_ID'
                    ? 'ডিজিটাল স্টুডেন্ট আইডি কার্ড'
                    : payload.t === 'TEACHER_ID'
                    ? 'শিক্ষক পরিচয়পত্র'
                    : payload.t === 'STAFF_ID'
                    ? 'কর্মচারী পরিচয়পত্র'
                    : payload.t === 'ADMIT_CARD'
                    ? 'এডমিট কার্ড (প্রবেশপত্র)'
                    : matchedDoc?.document_type || 'সার্টিফিকেট',
                serialNo: payload.s || payload.id,
                recipient:
                  payload.n ||
                  matchedStudent?.name_bn ||
                  matchedTeacher?.name_bn ||
                  matchedStaff?.name_bn ||
                  matchedDoc?.recipient_name ||
                  'প্রাপক',
                recipientId: payload.id,
                photoUrl: isSafeImagePhoto(photoCandidate),
                issueDate:
                  payload.iss ||
                  matchedDoc?.issue_date ||
                  institution?.current_session ||
                  String(new Date().getFullYear()),
                institution: instNameBn,
                details: {
                  শ্রেণি_বা_পদবী: resolvedClassName,
                  ...(payload.r || matchedStudent?.roll_no ? { রোল: payload.r || matchedStudent?.roll_no } : {}),
                  সেশন: payload.sess || institution?.current_session || String(new Date().getFullYear()),
                  ...(payload.ex ? { পরীক্ষা: payload.ex } : {}),
                  ডকুমেন্ট_স্ট্যাটাস: matchedDoc
                    ? matchedDoc.status
                    : matchedStudent?.status || matchedTeacher?.status || matchedStaff?.status || 'Valid',
                  ...(matchedDoc?.meta_payload?.revocation_reason
                    ? { বাতিলের_কারণ: matchedDoc.meta_payload.revocation_reason }
                    : {}),
                  সিকিউরিটি: 'সার্ভার HMAC-SHA256 ডিজিটাল সিগনেচার যাচাইকৃত',
                },
                hasDigitalSignature: true,
                isCryptoVerified: true,
              },
            });
          }
        }

        // B. Direct Exact Archive Lookup (serial_no / qr_token / signed_token)
        const q = token.toLowerCase();
        const doc = issuedDocuments.find(
          (d: any) =>
            String(d?.qr_token || '').toLowerCase() === q ||
            String(d?.serial_no || '').toLowerCase() === q ||
            String(d?.meta_payload?.signed_token || '').toLowerCase() === q
        );
        if (doc) {
          const docStudent = (students || []).find(
            (s: any) =>
              String(s.student_id || '') === String(doc.recipient_id) ||
              String(s.id || '') === String(doc.recipient_id)
          );
          const docTeacher = !docStudent
            ? (teachers || []).find(
                (t: any) =>
                  String(t.teacher_id || '') === String(doc.recipient_id) ||
                  String(t.id || '') === String(doc.recipient_id)
              )
            : undefined;
          const docStaff =
            !docStudent && !docTeacher
              ? (staffList || []).find(
                  (st: any) =>
                    String(st.employee_id || st.staff_id || '') === String(doc.recipient_id) ||
                    String(st.id || '') === String(doc.recipient_id)
                )
              : undefined;
          const archivePhotoCandidate =
            docStudent?.photo_url ||
            docTeacher?.photo_url ||
            docStaff?.photo_url ||
            doc.meta_payload?.photo_url;
          return res.json({
            success: true,
            tamperError: null,
            result: {
              type: 'Official Document',
              isValid: String(doc.status) === 'Valid',
              status: String(doc.status || 'Unknown'),
              title: String(doc.document_type || 'Official Document'),
              serialNo: String(doc.serial_no || token),
              recipient: String(doc.recipient_name || 'প্রাপক'),
              recipientId: String(doc.recipient_id || '—'),
              photoUrl: isSafeImagePhoto(archivePhotoCandidate),
              issueDate: String(doc.issue_date || '—'),
              institution: instNameBn,
              details: {
                শ্রেণি_বা_পদবী: doc.class_or_designation || '—',
                ডকুমেন্ট_স্ট্যাটাস: doc.status || 'Unknown',
                ...(doc.meta_payload?.revocation_reason
                  ? { বাতিলের_কারণ: doc.meta_payload.revocation_reason }
                  : {}),
              },
              hasDigitalSignature: Boolean(doc.digital_signature_present),
              isCryptoVerified: String(doc.qr_token || '').startsWith('CDH-SIG:v1:'),
            },
          });
        }

        // C. Student / Teacher / Staff ID exact lookup
        // To prevent unauthenticated sequential ID scraping, public callers must match an explicit qr_token;
        // plain student_id / teacher_id / employee_id lookup is restricted to authenticated same-tenant staff.
        const std = (students || []).find((s: any) => {
          const qrMatch = Boolean(s.qr_token) && String(s.qr_token).toLowerCase() === q;
          const idMatch = isAuthenticatedTenantStaff && String(s.student_id || '').toLowerCase() === q;
          return qrMatch || idMatch;
        });
        if (std) {
          const clsName =
            classes.find((c: any) => String(c.id) === String(std.class_id))?.name_bn ||
            std.class_id ||
            'প্রযোজ্য শ্রেণি';
          return res.json({
            success: true,
            tamperError: null,
            result: {
              type: 'Student Identity Card',
              isValid: String(std.status || 'active').toLowerCase() === 'active',
              status: String(std.status || 'active').toLowerCase() === 'active' ? 'Valid & Active' : 'Inactive',
              title: 'শিক্ষার্থী ডিজিটাল পরিচয়পত্র (Student Digital ID)',
              serialNo: String(std.student_id || std.id),
              recipient: String(std.name_bn || 'শিক্ষার্থী'),
              recipientId: String(std.student_id || std.id),
              photoUrl: isAuthenticatedTenantStaff ? isSafeImagePhoto(std.photo_url) : undefined,
              issueDate: isAuthenticatedTenantStaff ? String(std.admission_date || '—') : String(institution?.current_session || new Date().getFullYear()),
              institution: instNameBn,
              details: {
                রোল: std.roll_no || '—',
                শ্রেণি: clsName,
                ...(isAuthenticatedTenantStaff && std.blood_group ? { রক্তের_গ্রুপ: std.blood_group } : {}),
              },
              hasDigitalSignature: true,
            },
          });
        }

        const tch = (teachers || []).find((t: any) => {
          const qrMatch = Boolean(t.qr_token) && String(t.qr_token).toLowerCase() === q;
          const idMatch = isAuthenticatedTenantStaff && String(t.teacher_id || '').toLowerCase() === q;
          return qrMatch || idMatch;
        });
        if (tch) {
          return res.json({
            success: true,
            tamperError: null,
            result: {
              type: 'Teacher / Faculty Identity',
              isValid: String(tch.status || 'active').toLowerCase() === 'active',
              status: String(tch.status || 'active').toLowerCase() === 'active' ? 'Active & Verified' : 'Inactive',
              title: 'শিক্ষক ও উস্তাদ পরিচিতিপত্র',
              serialNo: String(tch.teacher_id || tch.id),
              recipient: String(tch.name_bn || 'শিক্ষক'),
              recipientId: String(tch.teacher_id || tch.id),
              photoUrl: isAuthenticatedTenantStaff ? isSafeImagePhoto(tch.photo_url) : undefined,
              issueDate: isAuthenticatedTenantStaff ? String(tch.joining_date || '—') : String(institution?.current_session || new Date().getFullYear()),
              institution: instNameBn,
              details: {
                পদবী: tch.designation || '—',
                বিভাগ: tch.department || '—',
              },
              hasDigitalSignature: true,
            },
          });
        }

        const stf = (staffList || []).find((s: any) => {
          const qrMatch = Boolean(s.qr_token) && String(s.qr_token).toLowerCase() === q;
          const idMatch =
            isAuthenticatedTenantStaff &&
            String(s.employee_id || s.staff_id || '').toLowerCase() === q;
          return qrMatch || idMatch;
        });
        if (stf) {
          const staffCode = String(stf.employee_id || stf.staff_id || stf.id);
          return res.json({
            success: true,
            tamperError: null,
            result: {
              type: 'Staff / Employee Identity',
              isValid: String(stf.status || 'active').toLowerCase() === 'active',
              status: String(stf.status || 'active'),
              title: 'কর্মচারী ও অফিস স্টাফ কার্ড',
              serialNo: staffCode,
              recipient: String(stf.name_bn || 'কর্মচারী'),
              recipientId: staffCode,
              photoUrl: isAuthenticatedTenantStaff ? isSafeImagePhoto(stf.photo_url) : undefined,
              issueDate: isAuthenticatedTenantStaff ? String(stf.joining_date || '—') : String(institution?.current_session || new Date().getFullYear()),
              institution: instNameBn,
              details: {
                পদবী: stf.designation || '—',
                বিভাগ: stf.department || '—',
              },
              hasDigitalSignature: true,
            },
          });
        }

        return res.json({ success: true, result: null, tamperError: null });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'ডকুমেন্ট যাচাই করতে সার্ভার ত্রুটি ঘটেছে।'),
        });
      }
    }
  );
}
