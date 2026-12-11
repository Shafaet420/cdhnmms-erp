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
  resolveAuthorizedTenantId,
  resolveCallerStudentIds,
} from '../serverHelpers.ts';
import { toSafeClientError, withKeyLock } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import {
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

async function resolveCanonicalInvoiceLockKey(tenantId: string, rawInvoiceKey: string): Promise<string> {
  const cleanKey = String(rawInvoiceKey || '').trim();
  if (!cleanKey) return `invoice:${tenantId}:unknown`;
  const existingList = await getInvoices(tenantId);
  const matched = (existingList || []).find(
    (i: any) =>
      String(i.id || '') === cleanKey ||
      String(i.invoice_no || i.invoiceNo || i.metaPayload?.invoice_no || '') === cleanKey
  );
  const canonicalId = String(matched?.id || matched?.invoice_no || matched?.invoiceNo || cleanKey).trim();
  return `invoice:${tenantId}:${canonicalId}`;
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
        const allowedIds = await resolveCallerStudentIds(tenantId, callerUid);
        const ownTx = (tx || []).filter((t: any) => {
          const desc = String(t.description || t.metaPayload?.description || '');
          const studentId = String(t.student_id || t.metaPayload?.student_id || '');
          if (allowedIds.has(studentId)) return true;
          for (const aid of allowedIds) {
            if (aid && desc.includes(aid)) return true;
          }
          return false;
        });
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
        const allowedIds = await resolveCallerStudentIds(tenantId, callerUid);
        const ownInvoices = (inv || []).filter((i: any) => {
          const sid = String(i.student_id || i.studentId || i.metaPayload?.student_id || '');
          return allowedIds.has(sid);
        });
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

      const inv = await createInvoice(sanitized.data);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'FeeInvoice',
        target_id: String(inv?.invoice_no || inv?.id || ''),
        details: `নতুন ফি ইনভয়েস ${inv?.invoice_no || inv?.id} তৈরি (মোট: ৳${inv?.total_amount ?? 0}, পরিশোধিত: ৳${inv?.paid_amount ?? 0})।`,
        severity: 'low',
        compliance_tag: 'FEE_INVOICE_CREATED',
      });
      res.json({ success: true, data: inv });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'ইনভয়েস তৈরি করা যায়নি।') });
    }
  });

  // Updating invoice amounts/status is strictly restricted to Finance/Admin staff (students submit payment proof via /api/finance/student-pay)
  app.put('/api/finance/invoices/:id', verifyTenantGuard, requireRoles(FINANCE_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const invoiceKey = String(req.params.id || '').trim();
      const canonicalLockKey = await resolveCanonicalInvoiceLockKey(tenantId, invoiceKey);
      const outcome = await withKeyLock(canonicalLockKey, async () => {
        const existingList = await getInvoices(tenantId);
        const targetInv = (existingList || []).find(
          (i: any) =>
            String(i.id || '') === invoiceKey ||
            String(i.invoice_no || i.invoiceNo || i.metaPayload?.invoice_no || '') === invoiceKey
        );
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

        const inv = await updateInvoice(invoiceKey, sanitized.data, tenantId);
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
      const paymentMethod = String(req.body?.payment_method || '').trim();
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

      const canonicalLockKey = await resolveCanonicalInvoiceLockKey(tenantId, invoiceIdKey);
      const result = await withKeyLock(canonicalLockKey, async () => {
        const existingList = await getInvoices(tenantId);
        const targetInv = (existingList || []).find(
          (i: any) =>
            String(i.id || '') === invoiceIdKey ||
            String(i.invoice_no || i.invoiceNo || i.metaPayload?.invoice_no || '') === invoiceIdKey
        );

        if (!targetInv) {
          return { status: 404, error: 'ইনভয়েসটি খুঁজে পাওয়া যায়নি।' };
        }

        const ownerSid = String(
          targetInv.student_id || targetInv.studentId || targetInv.metaPayload?.student_id || ''
        ).trim();

        if (!isFinanceStaff) {
          const allowedIds = await resolveCallerStudentIds(tenantId, callerUid);
          if (!ownerSid || !callerUid || !allowedIds.has(ownerSid)) {
            return {
              status: 403,
              error: 'অননুমোদিত: অন্য শিক্ষার্থীর ইনভয়েস পরিশোধ করার অনুমতি নেই।',
            };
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

        const todayDate = new Date().toISOString().split('T')[0];
        const invNo = String(targetInv.invoice_no || targetInv.invoiceNo || origMeta.invoice_no || targetInv.id);
        const studentName = String(targetInv.student_name || targetInv.studentName || origMeta.student_name || 'শিক্ষার্থী');
        const monthLabel = String(targetInv.month || origMeta.month || 'চলতি মাস');
        const txnId = `TXN-${paymentMethod.toUpperCase()}-${referenceCode}`;
        const qrToken = String(targetInv.qr_token || origMeta.qr_token || `QR-REC-${invNo}-VERIFIED`);

        // Security Gate: Student/Guardian submissions require Accountant/Admin verification before marking Paid
        if (!isFinanceStaff) {
          const pendingSubmissionPayload = {
            ...origMeta,
            ...targetInv,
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
            payment_method: paymentMethod,
            transaction_id: txnId,
            payer_mobile: payerMobileNormalized,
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

          const updatedInv = await updateInvoice(String(targetInv.id || invNo), pendingSubmissionPayload, tenantId);
          await appendServerAuditLog(req, {
            institution_id: tenantId,
            action_type: 'UPDATE',
            module: 'StudentOnlinePayment',
            target_id: invNo,
            details: `${studentName} (${ownerSid}) ইনভয়েস ${invNo}-এর ৳${remainingDue} (${paymentMethod}, Ref: ${referenceCode}) যাচাইয়ের জন্য জমা দিয়েছেন।`,
            severity: 'info',
            compliance_tag: 'ONLINE_FEE_SUBMITTED_PENDING',
          });

          return {
            status: 200,
            data: {
              invoice: updatedInv || pendingSubmissionPayload,
              transaction: null,
              pendingVerification: true,
            },
          };
        }

        // Authorized Finance/Admin immediate verified settlement
        const voucherNo = `CR-${new Date().getFullYear()}-ONL-${Date.now().toString().slice(-6)}`;
        const nextPaid = origPaid + remainingDue;
        const safeUpdatedPayload = {
          ...origMeta,
          ...targetInv,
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
          pending_payment: undefined,
          payment_method: paymentMethod,
          payment_date: todayDate,
          transaction_id: txnId,
          payer_mobile: payerMobileNormalized,
          qr_token: qrToken,
          collected_by: `${req.user?.name || req.user?.uid || 'হিসাবরক্ষক'} (${paymentMethod})`,
        };

        const updatedInv = await updateInvoice(String(targetInv.id || invNo), safeUpdatedPayload, tenantId);
        const createdTx = await createTransaction({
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

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'APPROVE',
          module: 'StudentOnlinePayment',
          target_id: invNo,
          details: `${studentName} (${ownerSid})-এর ইনভয়েস ${invNo} ${paymentMethod} মাধ্যমে ৳${remainingDue} যাচাই ও পরিশোধ সম্পন্ন (ভাউচার: ${voucherNo})।`,
          severity: 'info',
          compliance_tag: 'ONLINE_FEE_VERIFIED',
        });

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

        const canonicalLockKey = await resolveCanonicalInvoiceLockKey(tenantId, invoiceIdKey);
        const result = await withKeyLock(canonicalLockKey, async () => {
          const existingList = await getInvoices(tenantId);
          const targetInv = (existingList || []).find(
            (i: any) =>
              String(i.id || '') === invoiceIdKey ||
              String(i.invoice_no || i.invoiceNo || i.metaPayload?.invoice_no || '') === invoiceIdKey
          );
          if (!targetInv) {
            return { status: 404, error: 'ইনভয়েসটি খুঁজে পাওয়া যায়নি।' };
          }

          const origMeta = targetInv.metaPayload || {};
          const origStatus = String(targetInv.status || origMeta.status || 'Unpaid');
          if (origStatus === 'Paid' || origStatus === 'Cancelled' || origStatus === 'Refunded' || origStatus === 'Void') {
            return {
              status: 409,
              error: 'ইতিমধ্যে পরিশোধিত বা বাতিলকৃত ইনভয়েসের পেমেন্ট স্ট্যাটাস পরিবর্তন করা যাবে না।',
            };
          }

          const invNo = String(targetInv.invoice_no || targetInv.invoiceNo || origMeta.invoice_no || targetInv.id);
          const ownerSid = String(targetInv.student_id || targetInv.studentId || origMeta.student_id || '');
          const studentName = String(targetInv.student_name || targetInv.studentName || origMeta.student_name || 'শিক্ষার্থী');
          const pending = targetInv.pending_payment || origMeta.pending_payment;

          const currentVerificationStatus = String(targetInv.verification_status || origMeta.verification_status || '').trim();
          if (currentVerificationStatus !== 'Pending Verification' && !pending) {
            return { status: 409, error: 'এই ইনভয়েসে যাচাইয়ের জন্য কোনো পেন্ডিং অনলাইন পেমেন্ট পাওয়া যায়নি।' };
          }

          if (action === 'reject') {
            const rejectedPayload = {
              ...origMeta,
              ...targetInv,
              institution_id: tenantId,
              verification_status: 'Rejected',
              verification_note: reason || 'হিসাব বিভাগ কর্তৃক পেমেন্ট রেফারেন্স যাচাইয়ে অমিল পাওয়া গেছে।',
              pending_payment: undefined,
            };
            const updatedInv = await updateInvoice(String(targetInv.id || invNo), rejectedPayload, tenantId);
            await appendServerAuditLog(req, {
              institution_id: tenantId,
              action_type: 'REJECT',
              module: 'StudentOnlinePayment',
              target_id: invNo,
              details: `ইনভয়েস ${invNo}-এর পেন্ডিং অনলাইন পেমেন্ট প্রত্যাখ্যাত হয়েছে। কারণ: ${rejectedPayload.verification_note}`,
              severity: 'medium',
              compliance_tag: 'ONLINE_FEE_REJECTED',
            });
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
          const todayDate = new Date().toISOString().split('T')[0];
          const method = String(pending?.payment_method || targetInv.payment_method || origMeta.payment_method || 'Online');
          const txnId = String(pending?.transaction_id || targetInv.transaction_id || origMeta.transaction_id || `TXN-VER-${Date.now().toString().slice(-6)}`);
          const voucherNo = `CR-${new Date().getFullYear()}-VER-${Date.now().toString().slice(-6)}`;

          const verifiedPayload = {
            ...origMeta,
            ...targetInv,
            institution_id: tenantId,
            invoice_no: invNo,
            total_amount: origTotal,
            waiver_discount: origWaiver,
            paid_amount: nextPaid,
            due_amount: nextDue,
            status: nextStatus,
            verification_status: 'Verified',
            verification_note: reason || 'হিসাব বিভাগ কর্তৃক যাচাই ও অনুমোদিত',
            pending_payment: undefined,
            payment_method: method,
            payment_date: todayDate,
            transaction_id: txnId,
            collected_by: `${req.user?.name || req.user?.uid || 'হিসাবরক্ষক'} (অনলাইন যাচাই)`,
          };

          const updatedInv = await updateInvoice(String(targetInv.id || invNo), verifiedPayload, tenantId);
          const createdTx = await createTransaction({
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

          await appendServerAuditLog(req, {
            institution_id: tenantId,
            action_type: 'APPROVE',
            module: 'StudentOnlinePayment',
            target_id: invNo,
            details: `ইনভয়েস ${invNo}-এর ৳${payAmount} অনলাইন পেমেন্ট অনুমোদন সম্পন্ন (ভাউচার: ${voucherNo})।`,
            severity: 'info',
            compliance_tag: 'ONLINE_FEE_VERIFIED',
          });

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
