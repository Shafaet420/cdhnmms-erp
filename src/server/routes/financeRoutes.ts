import crypto from 'node:crypto';
import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  FINANCE_WRITE_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import {
  getTransactions,
  createTransaction,
  getInvoices,
  createInvoice,
  updateInvoice,
} from '../../db/finance.ts';
import {
  FINANCE_PORTAL_ROLES,
  getTodayBangladeshIsoDate,
  isTransactionOwnedByStudent,
  resolveAuthorizedTenantId,
  resolveCallerStudentIds,
  resolveEffectiveLearnerRole,
} from '../serverHelpers.ts';
import { toSafeClientError, withKeyLock } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { createServerPortalNotification } from '../../db/portalNotifications.ts';
import { getTenantSettingsBundle } from '../../db/settings.ts';
import {
  normalizeFinancePaymentMethod,
  sanitizeInvoiceWritePayload,
  sanitizeTransactionWritePayload,
} from '../financeValidators.ts';

const ALLOWED_ONLINE_PAYMENT_METHODS = new Set([
  'bKash',
  'Nagad',
  'Rocket',
  'SSLCommerz',
  'BanglaQR',
]);

function normalizeOnlineMethod(raw: unknown): string {
  return normalizeFinancePaymentMethod(raw, '');
}

function isPendingVerificationLabel(raw: unknown): boolean {
  const s = String(raw || '').trim();
  return s === 'Pending Verification' || s === 'Pending_Verification';
}

function extractCanonicalTrxKeys(raw: unknown): string[] {
  const clean = String(raw || '').trim().toLowerCase();
  if (!clean) return [];
  const keys = new Set<string>([clean]);
  const prefixed = clean.match(/^txn-[a-z0-9]+-(.+)$/);
  if (prefixed && prefixed[1]) {
    keys.add(prefixed[1]);
  }
  return Array.from(keys);
}

function findDuplicateTrxInvoice(
  existingList: any[],
  candidateInputs: Array<unknown>,
  excludeInvoice?: { id?: unknown; invoice_no?: unknown }
): any | undefined {
  const candidateKeys = new Set<string>();
  for (const input of candidateInputs) {
    for (const k of extractCanonicalTrxKeys(input)) {
      candidateKeys.add(k);
    }
  }
  if (candidateKeys.size === 0) return undefined;

  const exclIds = new Set(
    [excludeInvoice?.id, (excludeInvoice as any)?.metaPayload?.id, (excludeInvoice as any)?.db_id]
      .map((v) => String(v ?? '').trim())
      .filter(Boolean)
  );
  const exclNo = String(excludeInvoice?.invoice_no || '').trim();

  return (existingList || []).find((other: any) => {
    const otherMeta = other?.metaPayload || {};
    const otherIds = [other?.id, otherMeta.id, other?.db_id]
      .map((v) => String(v ?? '').trim())
      .filter(Boolean);
    const otherNo = String(other?.invoice_no || other?.invoiceNo || otherMeta.invoice_no || '').trim();
    if (otherIds.some((oid) => exclIds.has(oid)) || (exclNo && otherNo === exclNo)) {
      return false;
    }

    const otherStatus = String(other?.status || otherMeta.status || 'Unpaid');
    if (otherStatus === 'Cancelled' || otherStatus === 'Refunded' || otherStatus === 'Void') {
      return false;
    }

    const verifiedKeys = extractCanonicalTrxKeys(other?.transaction_id || otherMeta.transaction_id);
    if (verifiedKeys.some((k) => candidateKeys.has(k))) {
      return true;
    }

    const otherPending = other?.pending_payment || otherMeta.pending_payment;
    const otherVerStatus = other?.verification_status || otherMeta.verification_status;
    if (isPendingVerificationLabel(otherVerStatus) && otherPending) {
      const pendingKeys = [
        ...extractCanonicalTrxKeys(otherPending.reference_code),
        ...extractCanonicalTrxKeys(otherPending.transaction_id),
      ];
      if (pendingKeys.some((k) => candidateKeys.has(k))) {
        return true;
      }
    }

    return false;
  });
}

function generateUniqueVoucherNo(tag: string): string {
  const year = new Date().getFullYear();
  const tsTail = Date.now().toString().slice(-6);
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `CR-${year}-${tag}-${tsTail}-${rand}`;
}

function getInvoiceStudentIdCandidates(inv: any): string[] {
  const meta = inv?.metaPayload || {};
  return [inv?.student_id, meta.student_id, inv?.studentId, meta.studentId]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
}

function resolveCanonicalInvoiceStudentId(inv: any): string {
  const candidates = getInvoiceStudentIdCandidates(inv);
  const nonNumeric = candidates.find((c) => !/^\d+$/.test(c));
  return nonNumeric || candidates[0] || '';
}

function invoiceMatchesAllowedStudentIds(inv: any, allowedIds: Set<string>): boolean {
  return getInvoiceStudentIdCandidates(inv).some((sid) => allowedIds.has(sid));
}

function normalizeBdMobileDigits(raw: unknown): string {
  const bnMap: Record<string, string> = {
    '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4',
    '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9',
  };
  const ascii = String(raw || '').replace(/[০-৯]/g, (d) => bnMap[d] || d);
  const digits = ascii.replace(/\D/g, '');
  if (digits.length === 13 && digits.startsWith('8801')) return `0${digits.slice(3)}`;
  if (digits.length === 10 && digits.startsWith('1')) return `0${digits}`;
  return digits;
}

function getCallerRolesList(user: AuthRequest['user']): string[] {
  const primary = String(user?.role || '').trim();
  const list = Array.isArray((user as any)?.roles)
    ? (user as any).roles.map((r: any) => String(r).trim()).filter(Boolean)
    : [];
  if (list.length > 0) return list;
  return primary ? [primary] : [];
}

function isStudentOrGuardianScopedCaller(user: AuthRequest['user']): boolean {
  if (!user) return true;
  const roles = getCallerRolesList(user);
  const isFinanceOrAdmin =
    Boolean(user.is_super_admin) ||
    roles.includes('super_admin') ||
    roles.some((r) => FINANCE_WRITE_ROLES.includes(r));
  if (isFinanceOrAdmin) return false;
  return roles.some((r) => r === 'student' || r === 'guardian');
}

function matchesInvoiceKey(inv: any, key: string): boolean {
  if (!inv || !key) return false;
  const meta = (inv.metaPayload && typeof inv.metaPayload === 'object') ? inv.metaPayload : {};
  return (
    String(inv.id ?? '') === key ||
    String(meta.id ?? '') === key ||
    String(inv.db_id ?? '') === key ||
    String(inv.invoice_no || inv.invoiceNo || meta.invoice_no || '') === key
  );
}

function buildPreservedInvoiceBase(targetInv: any): Record<string, any> {
  const origMeta =
    targetInv?.metaPayload && typeof targetInv.metaPayload === 'object'
      ? targetInv.metaPayload
      : {};
  const preservedClientId =
    origMeta.id !== undefined && origMeta.id !== null && String(origMeta.id).trim() !== ''
      ? String(origMeta.id).trim()
      : targetInv?.id !== undefined && targetInv?.id !== null
      ? String(targetInv.id).trim()
      : undefined;
  const base: Record<string, any> = {
    ...origMeta,
    ...targetInv,
    ...(preservedClientId ? { id: preservedClientId } : {}),
    ...(targetInv?.db_id !== undefined
      ? { db_id: targetInv.db_id }
      : typeof targetInv?.id === 'number'
      ? { db_id: targetInv.id }
      : {}),
  };
  delete base.metaPayload;
  return base;
}

function tenantInvoiceWriteLockKey(tenantId: string): string {
  return `finance-invoices:${tenantId}`;
}

export function registerFinanceRoutes(app: Express) {
  // Finance Routes (Protected by verifyTenantGuard & Least-Privilege Intra-Tenant RBAC)
  app.get('/api/finance/transactions', verifyTenantGuard, requireRoles(FINANCE_PORTAL_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const tx = await getTransactions(tenantId);
      const callerUid = String(req.user?.uid || '');

      if (isStudentOrGuardianScopedCaller(req.user)) {
        if (!callerUid) {
          return res.json({ success: true, data: [] });
        }
        const allowedIds = await resolveCallerStudentIds(
          tenantId,
          callerUid,
          resolveEffectiveLearnerRole(req.user)
        );
        const allInvoices = await getInvoices(tenantId);
        const ownInvoiceNos = new Set<string>(
          (allInvoices || [])
            .filter((inv: any) => invoiceMatchesAllowedStudentIds(inv, allowedIds))
            .map((inv: any) => String(inv.invoice_no || inv.invoiceNo || inv.metaPayload?.invoice_no || '').trim())
            .filter(Boolean)
        );
        const ownTx = (tx || []).filter((t: any) =>
          isTransactionOwnedByStudent(t, allowedIds, ownInvoiceNos)
        );
        return res.json({ success: true, data: ownTx });
      }

      res.json({ success: true, data: tx });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'লেনদেন তালিকা লোড করা যায়নি।') });
    }
  });

  app.post('/api/finance/transactions', verifyTenantGuard, requireRoles(FINANCE_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const staffTxAmount = Number(req.body?.amount);
      const staffTxType = String(req.body?.type || 'Income');
      if (
        (staffTxType !== 'Income' && staffTxType !== 'Expense') ||
        isNaN(staffTxAmount) ||
        staffTxAmount <= 0 ||
        staffTxAmount > 100000000
      ) {
        return res.status(400).json({
          success: false,
          error: 'Invalid transaction type or amount (must be a positive number)',
        });
      }

      const safeTxPayload = sanitizeTransactionWritePayload(
        req.body,
        tenantId,
        staffTxType as 'Income' | 'Expense',
        staffTxAmount
      );
      const tx = await createTransaction(safeTxPayload);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'AccountingTransaction',
        target_id: String(tx?.voucher_no || tx?.id || ''),
        details: `ভাউচার ${tx?.voucher_no || tx?.id} (${staffTxType}, ৳${staffTxAmount}) সংরক্ষণ করা হয়েছে।`,
        severity: 'low',
        compliance_tag: 'FINANCE_LEDGER_WRITE',
      });
      res.json({ success: true, data: tx });
    } catch (error: any) {
      if (error?.code === 'DUPLICATE_TRANSACTION' || error?.statusCode === 409) {
        return res.status(409).json({
          success: false,
          error: error.message || 'একই ভাউচার নম্বর দিয়ে পুরোনো লেনদেন পরিবর্তন করা যাবে না।',
        });
      }
      res.status(500).json({ success: false, error: toSafeClientError(error, 'লেনদেন সংরক্ষণ করা যায়নি।') });
    }
  });

  // Immutable financial audit trail: hard-deleting transactions is disabled; record a Contra/Refund entry instead
  app.delete('/api/finance/transactions/:id', verifyTenantGuard, requireRoles(FINANCE_WRITE_ROLES), async (_req: AuthRequest, res) => {
    return res.status(403).json({
      success: false,
      error: 'Immutable Audit Policy: Financial transactions cannot be permanently deleted. Record a Contra/Refund transaction instead.',
    });
  });

  app.get('/api/finance/invoices', verifyTenantGuard, requireRoles(FINANCE_PORTAL_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const inv = await getInvoices(tenantId);
      const callerUid = String(req.user?.uid || '');

      if (isStudentOrGuardianScopedCaller(req.user)) {
        if (!callerUid) {
          return res.json({ success: true, data: [] });
        }
        const allowedIds = await resolveCallerStudentIds(
          tenantId,
          callerUid,
          resolveEffectiveLearnerRole(req.user)
        );
        const ownInvoices = (inv || []).filter((i: any) =>
          invoiceMatchesAllowedStudentIds(i, allowedIds)
        );
        return res.json({ success: true, data: ownInvoices });
      }

      res.json({ success: true, data: inv });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ইনভয়েস তালিকা লোড করা যায়নি।') });
    }
  });

  // Creating new invoices is restricted strictly to Finance/Admin staff
  app.post('/api/finance/invoices', verifyTenantGuard, requireRoles(FINANCE_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const sanitized = sanitizeInvoiceWritePayload(req.body, tenantId);
      if ('error' in sanitized) {
        return res.status(400).json({
          success: false,
          error: sanitized.error,
        });
      }

      const outcome = await withKeyLock(tenantInvoiceWriteLockKey(tenantId), async () => {
        if (sanitized.data.transaction_id) {
          const existingList = await getInvoices(tenantId);
          const dup = findDuplicateTrxInvoice(existingList, [sanitized.data.transaction_id], {
            id: sanitized.data.id,
            invoice_no: sanitized.data.invoice_no,
          });
          if (dup) {
            return {
              status: 409 as const,
              error: 'এই ট্রানজেকশন আইডি (TrxID) ইতিমধ্যে অন্য একটি সক্রিয় ইনভয়েসে ব্যবহৃত হয়েছে।',
            };
          }
        }

        const inv = await createInvoice(sanitized.data);
        return { status: 200 as const, data: inv };
      });

      if (outcome.status !== 200) {
        return res.status(outcome.status).json({ success: false, error: outcome.error });
      }
      const inv = outcome.data;
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'FeeInvoice',
        target_id: String(inv?.invoice_no || inv?.id || ''),
        details: `নতুন ফি ইনভয়েস ${inv?.invoice_no || inv?.id} তৈরি (মোট: ৳${inv?.total_amount ?? 0}, পরিশোধিত: ৳${inv?.paid_amount ?? 0})।`,
        severity: 'low',
        compliance_tag: 'FEE_INVOICE_CREATED',
      });

      const invMeta = (inv as any)?.metaPayload || {};
      const invStudentId = String((inv as any)?.student_id || (inv as any)?.studentId || invMeta.student_id || '').trim();
      const invStudentName = String((inv as any)?.student_name || (inv as any)?.studentName || invMeta.student_name || 'শিক্ষার্থী');
      const invNoLabel = String((inv as any)?.invoice_no || (inv as any)?.invoiceNo || invMeta.invoice_no || inv?.id || '');
      const invPaid = Number((inv as any)?.paid_amount ?? (inv as any)?.paidAmount ?? invMeta.paid_amount ?? 0);
      const invDue = Number((inv as any)?.due_amount ?? (inv as any)?.dueAmount ?? invMeta.due_amount ?? 0);
      const invMonth = String((inv as any)?.month || invMeta.month || 'চলতি মাস');

      if (invStudentId) {
        if (invPaid > 0) {
          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'student_guardian',
            recipient_id: invStudentId,
            recipient_name: invStudentName,
            title: `ফি পরিশোধ নিশ্চিত (${invNoLabel})`,
            message: `${invStudentName}-এর ${invMonth} ফি ৳${invPaid} সফলভাবে জমা হয়েছে${invDue > 0 ? ` (বকেয়া: ৳${invDue})` : ''}।`,
            category: 'fee',
            type: 'fee',
            meta: { method: 'Fee Collection', action_view: 'student_portal' },
          });
        } else if (invDue > 0) {
          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'student_guardian',
            recipient_id: invStudentId,
            recipient_name: invStudentName,
            title: `নতুন ফি ইনভয়েস (${invMonth})`,
            message: `${invStudentName}-এর ${invMonth} মাসের ৳${invDue} ফি ইনভয়েস (${invNoLabel}) তৈরি হয়েছে।`,
            category: 'fee',
            type: 'fee',
            meta: { method: 'Fee Billing', action_view: 'student_portal' },
          });
        }
      }
      if (invPaid > 0) {
        createServerPortalNotification(tenantId, {
          institution_id: tenantId,
          target_portal: 'admin',
          target_roles: ['super_admin', 'institution_admin', 'principal', 'accountant'],
          title: `ফি আদায় সম্পন্ন (${invNoLabel})`,
          message: `${invStudentName} (${invStudentId || '-'}) থেকে ৳${invPaid} ফি সংগ্রহ করা হয়েছে।`,
          category: 'fee',
          type: 'fee',
          meta: { method: 'Fee Collection', action_view: 'fees' },
        });
      }

      res.json({ success: true, data: inv });
    } catch (error: any) {
      if (
        error?.code === 'DUPLICATE_INVOICE' ||
        error?.code === 'IMMUTABLE_INVOICE' ||
        error?.statusCode === 409
      ) {
        return res.status(409).json({
          success: false,
          error: error.message || 'একই রশিদ নম্বর বা আইডি দিয়ে পুরোনো ইনভয়েস পরিবর্তন করা যাবে না।',
        });
      }
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ইনভয়েস তৈরি করা যায়নি।') });
    }
  });

  // Updating invoice amounts/status is strictly restricted to Finance/Admin staff (students submit payment proof via /api/finance/student-pay)
  app.put('/api/finance/invoices/:id', verifyTenantGuard, requireRoles(FINANCE_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const invoiceKey = String(req.params.id || '').trim();
      const outcome = await withKeyLock(tenantInvoiceWriteLockKey(tenantId), async () => {
        const existingList = await getInvoices(tenantId);
        const targetInv = (existingList || []).find((i: any) => matchesInvoiceKey(i, invoiceKey));
        if (!targetInv) {
          return { status: 404, error: 'ইনভয়েসটি পাওয়া যায়নি।' };
        }

        const origStatus = String(targetInv.status || targetInv.metaPayload?.status || 'Unpaid');
        if (origStatus === 'Cancelled' || origStatus === 'Refunded' || origStatus === 'Void') {
          return { status: 409, error: 'বাতিল বা রিফান্ডকৃত ইনভয়েস পরিবর্তন করা যাবে না।' };
        }

        const sanitized = sanitizeInvoiceWritePayload(req.body, tenantId, targetInv);
        if ('error' in sanitized) {
          return { status: 400, error: sanitized.error };
        }

        if (req.body?.transaction_id && sanitized.data.transaction_id) {
          const dup = findDuplicateTrxInvoice(existingList, [sanitized.data.transaction_id], {
            id: targetInv.metaPayload?.id || targetInv.id,
            invoice_no: targetInv.invoice_no || targetInv.invoiceNo || targetInv.metaPayload?.invoice_no,
          });
          if (dup) {
            return {
              status: 409,
              error: 'এই ট্রানজেকশন আইডি (TrxID) ইতিমধ্যে অন্য একটি সক্রিয় ইনভয়েসে ব্যবহৃত হয়েছে।',
            };
          }
        }

        const inv = await updateInvoice(String(targetInv.metaPayload?.id || targetInv.id || invoiceKey), sanitized.data, tenantId);
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'FeeInvoice',
          target_id: String(inv?.invoice_no || invoiceKey),
          details: `ইনভয়েস ${inv?.invoice_no || invoiceKey} আপডেট (স্ট্যাটাস: ${sanitized.data.status}, আদায়: ৳${sanitized.data.paid_amount})।`,
          severity:
            sanitized.data.status === 'Cancelled' || sanitized.data.status === 'Refunded'
              ? 'medium'
              : 'low',
          compliance_tag: 'FEE_INVOICE_UPDATED',
        });
        const prevPaidAmt = Math.max(0, Number(targetInv.paidAmount ?? targetInv.paid_amount ?? targetInv.metaPayload?.paid_amount ?? 0));
        const nextPaidAmt = Math.max(0, Number(sanitized.data.paid_amount ?? 0));
        if (nextPaidAmt > prevPaidAmt) {
          const addedPay = nextPaidAmt - prevPaidAmt;
          const sid = String(sanitized.data.student_id || targetInv.student_id || targetInv.studentId || targetInv.metaPayload?.student_id || '').trim();
          const sname = String(sanitized.data.student_name || targetInv.student_name || targetInv.studentName || targetInv.metaPayload?.student_name || 'শিক্ষার্থী');
          const invNoLabel = String(inv?.invoice_no || invoiceKey);
          if (sid) {
            createServerPortalNotification(tenantId, {
              institution_id: tenantId,
              target_portal: 'student_guardian',
              recipient_id: sid,
              recipient_name: sname,
              title: `ফি জমা নিশ্চিত (${invNoLabel})`,
              message: `${sname}-এর ইনভয়েস ${invNoLabel}-এ ৳${addedPay} জমা হয়েছে (মোট পরিশোধিত: ৳${nextPaidAmt})।`,
              category: 'fee',
              type: 'fee',
              meta: { method: 'Fee Collection', action_view: 'student_portal' },
            });
          }
          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'admin',
            target_roles: ['super_admin', 'institution_admin', 'principal', 'accountant'],
            title: `ফি আদায় হালনাগাদ (${invNoLabel})`,
            message: `${sname}-এর ইনভয়েসে ৳${addedPay} ফি সংগ্রহ হয়েছে (স্ট্যাটাস: ${sanitized.data.status})।`,
            category: 'fee',
            type: 'fee',
            meta: { method: 'Fee Collection', action_view: 'fees' },
          });
        }

        return { status: 200, data: inv };
      });

      if (outcome.status !== 200) {
        return res.status(outcome.status).json({ success: false, error: outcome.error });
      }
      res.json({ success: true, data: outcome.data });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ইনভয়েস আপডেট করা যায়নি।') });
    }
  });

  // Online fee payment submission:
  // - Student/Guardian submissions are strictly recorded as Pending Verification (never self-approved Paid)
  // - Finance staff (accountant/admin) can settle directly or verify pending student submissions via /verify-payment
  app.post('/api/finance/student-pay', verifyTenantGuard, requireRoles(FINANCE_PORTAL_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const callerRole = String(req.user?.role || '');
      const callerRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
        ? (req.user as any).roles
        : (callerRole ? [callerRole] : []);
      const callerUid = String(req.user?.uid || '');
      const isFinanceStaff =
        Boolean(req.user?.is_super_admin) ||
        callerRoles.some((r) => FINANCE_WRITE_ROLES.includes(String(r)));

      const invoiceIdKey = String(req.body?.invoice_id || req.body?.invoice_no || '').trim();
      const paymentMethod = normalizeOnlineMethod(req.body?.payment_method);
      const payerMobileNormalized = normalizeBdMobileDigits(req.body?.payer_mobile);
      const referenceCode = String(req.body?.reference_code || '').trim().slice(0, 40);

      if (!invoiceIdKey) {
        return res.status(400).json({
          success: false,
          error: 'সঠিক ইনভয়েস আইডি প্রদান করুন।',
        });
      }

      if (!ALLOWED_ONLINE_PAYMENT_METHODS.has(paymentMethod)) {
        return res.status(400).json({
          success: false,
          error: 'অননুমোদিত পেমেন্ট মাধ্যম নির্বাচন করা হয়েছে।',
        });
      }

      // Enforce payer mobile & transaction reference across ALL online methods (including BanglaQR)
      if (!/^01[3-9]\d{8}$/.test(payerMobileNormalized)) {
        return res.status(400).json({
          success: false,
          error: 'সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর (01XXXXXXXXX) দিন।',
        });
      }
      if (referenceCode.length < 4 || !/^[A-Za-z0-9_-]{4,40}$/.test(referenceCode)) {
        return res.status(400).json({
          success: false,
          error: 'সঠিক ট্রানজেকশন আইডি বা পেমেন্ট রেফারেন্স কোড (৪-৪০ অক্ষর) প্রদান করুন।',
        });
      }

      const result = await withKeyLock(tenantInvoiceWriteLockKey(tenantId), async () => {
        const existingList = await getInvoices(tenantId);
        const targetInv = (existingList || []).find((i: any) => matchesInvoiceKey(i, invoiceIdKey));

        if (!targetInv) {
          return { status: 404, error: 'ইনভয়েসটি খুঁজে পাওয়া যায়নি।' };
        }

        const ownerSid = resolveCanonicalInvoiceStudentId(targetInv);

        if (!isFinanceStaff) {
          const allowedIds = await resolveCallerStudentIds(
            tenantId,
            callerUid,
            resolveEffectiveLearnerRole(req.user)
          );
          if (!callerUid || !invoiceMatchesAllowedStudentIds(targetInv, allowedIds)) {
            return {
              status: 403,
              error: 'অননুমোদিত: অন্য শিক্ষার্থীর ইনভয়েস পরিশোধ করার অনুমতি নেই।',
            };
          }

          const tenantBundle = await getTenantSettingsBundle(tenantId);
          const configuredGateways = Array.isArray(tenantBundle?.paymentGateways)
            ? tenantBundle.paymentGateways
            : [];
          if (configuredGateways.length > 0) {
            const matchedGw = configuredGateways.find((gw: any) => {
              const providerRaw = String(gw?.provider || '').trim();
              const normalizedProvider = normalizeOnlineMethod(providerRaw);
              return (
                normalizedProvider === paymentMethod ||
                providerRaw.toLowerCase() === paymentMethod.toLowerCase()
              );
            });
            if (!matchedGw || matchedGw.is_enabled === false) {
              return {
                status: 400,
                error: `${paymentMethod} পেমেন্ট মাধ্যমটি বর্তমানে বন্ধ রয়েছে। অন্য সক্রিয় মাধ্যম নির্বাচন করুন।`,
              };
            }
          }
        }

        const origMeta = targetInv.metaPayload || {};
        const origStatus = String(targetInv.status || origMeta.status || 'Unpaid');
        if (origStatus === 'Cancelled' || origStatus === 'Refunded' || origStatus === 'Void') {
          return {
            status: 409,
            error: 'বাতিল বা রিফান্ডকৃত ইনভয়েসে পেমেন্ট করা যাবে না।',
          };
        }

        const origVerificationStatus = String(
          targetInv.verification_status || origMeta.verification_status || ''
        ).trim();
        if (!isFinanceStaff && isPendingVerificationLabel(origVerificationStatus)) {
          return {
            status: 409,
            error: 'এই ইনভয়েসের একটি অনলাইন পেমেন্ট ইতিমধ্যে হিসাব বিভাগের যাচাইয়ের অপেক্ষায় রয়েছে।',
          };
        }

        const origTotal = Math.max(0, Number(targetInv.totalAmount ?? targetInv.total_amount ?? origMeta.total_amount ?? 0));
        const origWaiver = Math.min(
          origTotal,
          Math.max(0, Number(targetInv.waiver_discount ?? targetInv.discount_amount ?? origMeta.waiver_discount ?? origMeta.discount_amount ?? 0))
        );
        const origPaid = Math.max(0, Number(targetInv.paidAmount ?? targetInv.paid_amount ?? origMeta.paid_amount ?? 0));
        const netPayable = Math.max(0, origTotal - origWaiver);
        const remainingDue = Math.max(0, netPayable - origPaid);

        if (origStatus === 'Paid' || remainingDue <= 0) {
          return {
            status: 409,
            error: 'এই ইনভয়েসের সম্পূর্ণ ফি ইতিমধ্যে পরিশোধ করা হয়েছে।',
          };
        }

        const todayDate = getTodayBangladeshIsoDate();
        const invNo = String(targetInv.invoice_no || targetInv.invoiceNo || origMeta.invoice_no || targetInv.id);
        const studentName = String(targetInv.student_name || targetInv.studentName || origMeta.student_name || 'শিক্ষার্থী');
        const monthLabel = String(targetInv.month || origMeta.month || 'চলতি মাস');
        const txnId = `TXN-${paymentMethod.toUpperCase()}-${referenceCode}`;

        // Prevent TrxID replay across invoices of the same institution (exact token matching, zero false positives)
        const duplicateTrxInv = findDuplicateTrxInvoice(existingList, [referenceCode, txnId]);

        if (duplicateTrxInv) {
          return {
            status: 409,
            error: 'এই ট্রানজেকশন আইডি / রেফারেন্স কোড ইতিমধ্যে ব্যবহৃত হয়েছে। অনুগ্রহ করে সঠিক নতুন TrxID দিন।',
          };
        }

        const qrToken = String(targetInv.qr_token || origMeta.qr_token || `QR-REC-${invNo}-VERIFIED`);

        const preservedBase = buildPreservedInvoiceBase(targetInv);
        const targetUpdateKey = String(preservedBase.id || targetInv.id || invNo);

        // Security Gate: Student/Guardian submissions require Accountant/Admin verification before marking Paid.
        // Keep unverified payment proof strictly inside pending_payment so verified top-level invoice fields stay untouched.
        if (!isFinanceStaff) {
          const pendingSubmissionPayload = {
            ...preservedBase,
            institution_id: tenantId,
            invoice_no: invNo,
            student_id: ownerSid,
            student_name: studentName,
            total_amount: origTotal,
            waiver_discount: origWaiver,
            paid_amount: origPaid,
            due_amount: remainingDue,
            status: origStatus,
            verification_status: 'Pending Verification',
            verification_note: null,
            pending_payment: {
              payment_method: paymentMethod,
              payer_mobile: payerMobileNormalized,
              reference_code: referenceCode,
              transaction_id: txnId,
              amount: remainingDue,
              submitted_at: new Date().toISOString(),
              submitted_by: callerUid,
            },
            qr_token: qrToken,
          };

          const updatedInv = await updateInvoice(targetUpdateKey, pendingSubmissionPayload, tenantId);
          await appendServerAuditLog(req, {
            institution_id: tenantId,
            action_type: 'UPDATE',
            module: 'StudentOnlinePayment',
            target_id: invNo,
            details: `${studentName} (${ownerSid}) ইনভয়েস ${invNo}-এর ৳${remainingDue} (${paymentMethod}, Ref: ${referenceCode}) যাচাইয়ের জন্য জমা দিয়েছেন।`,
            severity: 'info',
            compliance_tag: 'ONLINE_FEE_SUBMITTED_PENDING',
          });

          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'admin',
            target_roles: ['super_admin', 'institution_admin', 'principal', 'accountant'],
            title: `নতুন অনলাইন ফি যাচাইাধীন (${invNo})`,
            message: `${studentName} (${ownerSid}) ${paymentMethod}-এর মাধ্যমে ৳${remainingDue} জমা দিয়েছেন (Ref: ${referenceCode})। যাচাই করুন।`,
            category: 'fee',
            type: 'fee',
            meta: { method: paymentMethod, action_view: 'fees' },
          });
          if (ownerSid) {
            createServerPortalNotification(tenantId, {
              institution_id: tenantId,
              target_portal: 'student_guardian',
              recipient_id: ownerSid,
              recipient_name: studentName,
              title: `অনলাইন পেমেন্ট গৃহীত (${invNo})`,
              message: `আপনার ৳${remainingDue} (${paymentMethod}, Ref: ${referenceCode}) পেমেন্ট তথ্য জমা হয়েছে এবং হিসাব বিভাগে যাচাইাধীন আছে।`,
              category: 'fee',
              type: 'fee',
              meta: { method: paymentMethod, action_view: 'student_portal' },
            });
          }

          return {
            status: 200,
            data: {
              invoice: updatedInv || pendingSubmissionPayload,
              transaction: null,
              pendingVerification: true,
            },
          };
        }

        // Authorized Finance/Admin immediate verified settlement (with compensating rollback if ledger write fails)
        const voucherNo = generateUniqueVoucherNo('ONL');
        const nextPaid = origPaid + remainingDue;
        const safeUpdatedPayload = {
          ...preservedBase,
          institution_id: tenantId,
          invoice_no: invNo,
          student_id: ownerSid,
          student_name: studentName,
          total_amount: origTotal,
          waiver_discount: origWaiver,
          paid_amount: nextPaid,
          due_amount: 0,
          status: 'Paid',
          verification_status: 'Verified',
          pending_payment: null,
          payment_method: paymentMethod,
          payment_date: todayDate,
          transaction_id: txnId,
          payer_mobile: payerMobileNormalized,
          qr_token: qrToken,
          collected_by: `${req.user?.name || req.user?.uid || 'হিসাবরক্ষক'} (${paymentMethod})`,
        };

        const updatedInv = await updateInvoice(targetUpdateKey, safeUpdatedPayload, tenantId);
        let createdTx: any;
        try {
          createdTx = await createTransaction({
            voucher_no: voucherNo,
            date: todayDate,
            type: 'Income',
            category_head: 'শিক্ষার্থী ফি আদায় (অনলাইন যাচাইকৃত)',
            amount: remainingDue,
            description: `${studentName} (${ownerSid})-এর ${monthLabel} ফি যাচাইকৃত অনলাইন আদায় (${paymentMethod}, রশিদ: ${invNo}, ট্রানজেকশন: ${txnId})`,
            payment_method: paymentMethod,
            student_id: ownerSid,
            reference_invoice_no: invNo,
            handled_by: req.user?.name || 'হিসাবরক্ষক',
            institution_id: tenantId,
          });
        } catch (txErr) {
          // Roll back invoice state so Paid invoice never exists without its Cashbook voucher
          const rollbackPayload = {
            ...preservedBase,
            institution_id: tenantId,
            paid_amount: origPaid,
            due_amount: remainingDue,
            status: origStatus,
            verification_status: origVerificationStatus || null,
            pending_payment: targetInv.pending_payment ?? origMeta.pending_payment ?? null,
          };
          await updateInvoice(targetUpdateKey, rollbackPayload, tenantId).catch(() => {});
          throw txErr;
        }

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'APPROVE',
          module: 'StudentOnlinePayment',
          target_id: invNo,
          details: `${studentName} (${ownerSid})-এর ইনভয়েস ${invNo} ${paymentMethod} মাধ্যমে ৳${remainingDue} যাচাই ও পরিশোধ সম্পন্ন (ভাউচার: ${voucherNo})।`,
          severity: 'info',
          compliance_tag: 'ONLINE_FEE_VERIFIED',
        });

        if (ownerSid) {
          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'student_guardian',
            recipient_id: ownerSid,
            recipient_name: studentName,
            title: `অনলাইন ফি পরিশোধ নিশ্চিত (${invNo})`,
            message: `${studentName}-এর ${monthLabel} ফি ৳${remainingDue} (${paymentMethod}, TrxID: ${txnId}) সফলভাবে পরিশোধ হয়েছে।`,
            category: 'fee',
            type: 'fee',
            meta: { method: paymentMethod, action_view: 'student_portal' },
          });
        }

        return {
          status: 200,
          data: {
            invoice: updatedInv || safeUpdatedPayload,
            transaction: createdTx,
            pendingVerification: false,
          },
        };
      });

      if (result.status !== 200) {
        return res.status(result.status).json({ success: false, error: result.error });
      }

      return res.json({ success: true, data: result.data });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'অনলাইন পেমেন্ট প্রক্রিয়াকরণে ত্রুটি হয়েছে।') });
    }
  });

  // Accountant/Admin verification endpoint for pending student/guardian online payments
  app.post(
    '/api/finance/invoices/:id/verify-payment',
    verifyTenantGuard,
    requireRoles(FINANCE_WRITE_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const invoiceIdKey = String(req.params.id || '').trim();
        const action = String(req.body?.action || 'approve').trim().toLowerCase();
        const reason = String(req.body?.reason || '').trim().slice(0, 240);

        if (!invoiceIdKey || (action !== 'approve' && action !== 'reject')) {
          return res.status(400).json({
            success: false,
            error: 'সঠিক ইনভয়েস আইডি ও অনুমোদন/প্রত্যাখ্যান নির্দেশনা দিন।',
          });
        }

        const result = await withKeyLock(tenantInvoiceWriteLockKey(tenantId), async () => {
          const existingList = await getInvoices(tenantId);
          const targetInv = (existingList || []).find((i: any) => matchesInvoiceKey(i, invoiceIdKey));
          if (!targetInv) {
            return { status: 404, error: 'ইনভয়েসটি খুঁজে পাওয়া যায়নি।' };
          }

          const origMeta = targetInv.metaPayload || {};
          const preservedBase = buildPreservedInvoiceBase(targetInv);
          const origStatus = String(targetInv.status || origMeta.status || 'Unpaid');
          if (origStatus === 'Paid' || origStatus === 'Cancelled' || origStatus === 'Refunded' || origStatus === 'Void') {
            return {
              status: 409,
              error: 'ইতিমধ্যে পরিশোধিত বা বাতিলকৃত ইনভয়েসের পেমেন্ট স্ট্যাটাস পরিবর্তন করা যাবে না।',
            };
          }

          const invNo = String(targetInv.invoice_no || targetInv.invoiceNo || origMeta.invoice_no || preservedBase.id || targetInv.id);
          const targetUpdateKey = String(preservedBase.id || targetInv.id || invNo);
          const ownerSid = resolveCanonicalInvoiceStudentId(targetInv);
          const studentName = String(targetInv.student_name || targetInv.studentName || origMeta.student_name || 'শিক্ষার্থী');
          const pending = targetInv.pending_payment || origMeta.pending_payment;

          const currentVerificationStatus = String(targetInv.verification_status || origMeta.verification_status || '').trim();
          if (!isPendingVerificationLabel(currentVerificationStatus) && !pending) {
            return { status: 409, error: 'এই ইনভয়েসে যাচাইয়ের জন্য কোনো পেন্ডিং অনলাইন পেমেন্ট পাওয়া যায়নি।' };
          }

          if (action === 'reject') {
            const rejectedPayload = {
              ...preservedBase,
              institution_id: tenantId,
              student_id: ownerSid,
              verification_status: 'Rejected',
              verification_note: reason || 'হিসাব বিভাগ কর্তৃক পেমেন্ট রেফারেন্স যাচাইয়ে অমিল পাওয়া গেছে।',
              pending_payment: null,
            };
            const updatedInv = await updateInvoice(targetUpdateKey, rejectedPayload, tenantId);
            await appendServerAuditLog(req, {
              institution_id: tenantId,
              action_type: 'REJECT',
              module: 'StudentOnlinePayment',
              target_id: invNo,
              details: `ইনভয়েস ${invNo}-এর পেন্ডিং অনলাইন পেমেন্ট প্রত্যাখ্যাত হয়েছে। কারণ: ${rejectedPayload.verification_note}`,
              severity: 'medium',
              compliance_tag: 'ONLINE_FEE_REJECTED',
            });
            if (ownerSid) {
              createServerPortalNotification(tenantId, {
                institution_id: tenantId,
                target_portal: 'student_guardian',
                recipient_id: ownerSid,
                recipient_name: studentName,
                title: `অনলাইন পেমেন্ট প্রত্যাখ্যাত (${invNo})`,
                message: `আপনার ইনভয়েস ${invNo}-এর পেমেন্ট যাচাই অনুমোদিত হয়নি। কারণ: ${rejectedPayload.verification_note}`,
                category: 'fee',
                type: 'fee',
                meta: { method: 'Payment Verification', action_view: 'student_portal' },
              });
            }
            return { status: 200, data: { invoice: updatedInv || rejectedPayload, transaction: null } };
          }

          const origTotal = Math.max(0, Number(targetInv.totalAmount ?? targetInv.total_amount ?? origMeta.total_amount ?? 0));
          const origWaiver = Math.min(
            origTotal,
            Math.max(0, Number(targetInv.waiver_discount ?? targetInv.discount_amount ?? origMeta.waiver_discount ?? origMeta.discount_amount ?? 0))
          );
          const origPaid = Math.max(0, Number(targetInv.paidAmount ?? targetInv.paid_amount ?? origMeta.paid_amount ?? 0));
          const netPayable = Math.max(0, origTotal - origWaiver);
          const remainingDue = Math.max(0, netPayable - origPaid);

          if (remainingDue <= 0) {
            return { status: 409, error: 'এই ইনভয়েসটি ইতিমধ্যেই সম্পূর্ণ পরিশোধিত।' };
          }

          const payAmount = Math.min(remainingDue, Math.max(1, Number(pending?.amount || remainingDue)));
          const nextPaid = origPaid + payAmount;
          const nextDue = Math.max(0, netPayable - nextPaid);
          const nextStatus = nextDue === 0 ? 'Paid' : 'Partial';
          const todayDate = getTodayBangladeshIsoDate();
          const method = normalizeOnlineMethod(pending?.payment_method || targetInv.payment_method || origMeta.payment_method || 'Online') || 'Online';
          const txnId = String(pending?.transaction_id || targetInv.transaction_id || origMeta.transaction_id || `TXN-VER-${Date.now().toString().slice(-6)}`);
          const dupTrx = findDuplicateTrxInvoice(existingList, [txnId], {
            id: preservedBase.id || targetInv.id,
            invoice_no: invNo,
          });
          if (dupTrx) {
            return {
              status: 409,
              error: 'এই ট্রানজেকশন আইডি (TrxID) ইতিমধ্যে অন্য একটি সক্রিয় ইনভয়েসে ব্যবহৃত হয়েছে — অনুমোদন করা যাবে না।',
            };
          }
          const payerMobile = String(pending?.payer_mobile || targetInv.payer_mobile || origMeta.payer_mobile || '');
          const voucherNo = generateUniqueVoucherNo('VER');

          const verifiedPayload = {
            ...preservedBase,
            institution_id: tenantId,
            invoice_no: invNo,
            student_id: ownerSid,
            total_amount: origTotal,
            waiver_discount: origWaiver,
            paid_amount: nextPaid,
            due_amount: nextDue,
            status: nextStatus,
            verification_status: 'Verified',
            verification_note: reason || 'হিসাব বিভাগ কর্তৃক যাচাই ও অনুমোদিত',
            pending_payment: null,
            payment_method: method,
            payment_date: todayDate,
            transaction_id: txnId,
            payer_mobile: payerMobile || undefined,
            collected_by: `${req.user?.name || req.user?.uid || 'হিসাবরক্ষক'} (অনলাইন যাচাই)`,
          };

          const updatedInv = await updateInvoice(targetUpdateKey, verifiedPayload, tenantId);
          let createdTx: any;
          try {
            createdTx = await createTransaction({
              voucher_no: voucherNo,
              date: todayDate,
              type: 'Income',
              category_head: 'শিক্ষার্থী ফি আদায় (অনলাইন যাচাইকৃত)',
              amount: payAmount,
              description: `${studentName} (${ownerSid})-এর ইনভয়েস ${invNo} অনলাইন পেমেন্ট অনুমোদিত (${method}, Ref: ${txnId})`,
              payment_method: method,
              student_id: ownerSid,
              reference_invoice_no: invNo,
              handled_by: req.user?.name || 'হিসাবরক্ষক',
              institution_id: tenantId,
            });
          } catch (txErr) {
            // Roll back invoice to prior Pending Verification state if Cashbook voucher write fails
            const rollbackPayload = {
              ...preservedBase,
              institution_id: tenantId,
              paid_amount: origPaid,
              due_amount: remainingDue,
              status: origStatus,
              verification_status: currentVerificationStatus || 'Pending Verification',
              pending_payment: pending || null,
            };
            await updateInvoice(targetUpdateKey, rollbackPayload, tenantId).catch(() => {});
            throw txErr;
          }

          await appendServerAuditLog(req, {
            institution_id: tenantId,
            action_type: 'APPROVE',
            module: 'StudentOnlinePayment',
            target_id: invNo,
            details: `ইনভয়েস ${invNo}-এর ৳${payAmount} অনলাইন পেমেন্ট অনুমোদন সম্পন্ন (ভাউচার: ${voucherNo})।`,
            severity: 'info',
            compliance_tag: 'ONLINE_FEE_VERIFIED',
          });

          if (ownerSid) {
            createServerPortalNotification(tenantId, {
              institution_id: tenantId,
              target_portal: 'student_guardian',
              recipient_id: ownerSid,
              recipient_name: studentName,
              title: `অনলাইন ফি অনুমোদিত (${invNo})`,
              message: `${studentName}-এর ৳${payAmount} অনলাইন পেমেন্ট (${method}, Ref: ${txnId}) যাচাই ও অনুমোদন সম্পন্ন হয়েছে।`,
              category: 'fee',
              type: 'fee',
              meta: { method, action_view: 'student_portal' },
            });
          }

          return { status: 200, data: { invoice: updatedInv || verifiedPayload, transaction: createdTx } };
        });

        if (result.status !== 200) {
          return res.status(result.status).json({ success: false, error: result.error });
        }
        return res.json({ success: true, data: result.data });
      } catch (error: any) {
        return res.status(500).json({ success: false, error: toSafeClientError(error, 'পেমেন্ট যাচাই করতে সমস্যা হয়েছে।') });
      }
    }
  );

  // Immutable financial audit trail: hard-deleting invoices is disabled; use PUT status Cancelled/Refunded instead
  app.delete('/api/finance/invoices/:id', verifyTenantGuard, requireRoles(FINANCE_WRITE_ROLES), async (_req: AuthRequest, res) => {
    return res.status(403).json({
      success: false,
      error: 'Immutable Audit Policy: Invoices cannot be permanently deleted. Use Cancelled or Refunded status instead.',
    });
  });
}
