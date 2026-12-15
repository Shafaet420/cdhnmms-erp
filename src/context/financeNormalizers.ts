import { FeeInvoice, AccountingTransaction } from '../types';

export const normalizeInstitutionId = (rawId: any, fallback = 'inst-001'): string => {
  if (!rawId) return fallback;
  const s = String(rawId).trim();
  if (/^\d+$/.test(s)) {
    return `inst-${s.padStart(3, '0')}`;
  }
  return s;
};

export const normalizePaymentMethodLabel = (rawMethod: any, fallback = 'Cash'): string => {
  const clean = String(rawMethod || '').trim();
  if (!clean) return fallback;
  const lower = clean.toLowerCase();
  if (lower === 'bangla qr' || lower === 'banglaqr' || lower.startsWith('banglaqr (') || clean.includes('বাংলা কিউআর')) {
    return 'BanglaQR';
  }
  if (lower === 'bank' || lower === 'bank transfer') return 'Bank Transfer';
  if (clean === 'ক্যাশ কাউন্টার' || clean === 'ক্যাশ' || clean === 'নগদ ক্যাশ' || clean === 'ক্যাশ / অনলাইন' || lower === 'cash') {
    return 'Cash';
  }
  return clean;
};

export const normalizeInvoice = (inv: any): FeeInvoice => {
  const meta = inv?.metaPayload || {};
  const invNo = inv?.invoiceNo || inv?.invoice_no || meta.invoice_no || `INV-${inv?.id || Date.now()}`;
  const total = Math.max(0, Number(inv?.totalAmount ?? inv?.total_amount ?? meta.total_amount) || 0);
  const waiver = Math.min(
    total,
    Math.max(0, Number(inv?.waiver_discount ?? inv?.discount_amount ?? meta.waiver_discount ?? meta.discount_amount) || 0)
  );
  const netPayable = Math.max(0, total - waiver);
  const rawPaid = Math.max(0, Number(inv?.paidAmount ?? inv?.paid_amount ?? meta.paid_amount) || 0);
  const paid = Math.min(netPayable, rawPaid);
  const rawStatus = inv?.status || meta.status;
  const isVoided = rawStatus === 'Cancelled' || rawStatus === 'Refunded' || rawStatus === 'Void';
  const due = isVoided ? 0 : Math.max(0, netPayable - paid);

  // Prefer canonical student code (e.g. STD-2026-0001) over SQL numeric foreign key (inv.studentId)
  const rawMetaSid = meta.student_id ? String(meta.student_id).trim() : '';
  const rawInvSid = inv?.student_id ? String(inv.student_id).trim() : '';
  const rawFkSid = inv?.studentId ? String(inv.studentId).trim() : '';
  const studentId =
    (rawInvSid && !/^\d+$/.test(rawInvSid) ? rawInvSid : '') ||
    (rawMetaSid && !/^\d+$/.test(rawMetaSid) ? rawMetaSid : '') ||
    rawInvSid ||
    rawMetaSid ||
    rawFkSid ||
    'std-001';

  const resolvedInstId = normalizeInstitutionId(inv?.institution_id || meta.institution_id || inv?.institutionId);
  const defaultClassId =
    resolvedInstId === 'inst-003'
      ? 'cls-cdt-01'
      : resolvedInstId === 'inst-004'
      ? 'cls-kg-01'
      : resolvedInstId === 'inst-005'
      ? 'cls-tec-01'
      : resolvedInstId === 'inst-002'
      ? 'cls-qwm-01'
      : 'cls-nurani-1';
  const rawClassId = inv?.class_id || inv?.classId || meta.class_id;
  const legacyClassMap: Record<string, string> = {
    'cls-ahca-6': 'cls-cdt-01',
    'cls-cdt-6': 'cls-cdt-01',
    'cls-likg-play': 'cls-kg-01',
    'cls-cmpti-cst1': 'cls-tec-01',
    'cls-duq-mishkat': 'cls-qwm-01',
  };

  const normalizedPaymentDate =
    inv?.payment_date !== undefined
      ? inv.payment_date
      : meta.payment_date !== undefined
      ? meta.payment_date
      : paid > 0
      ? inv?.issueDate || inv?.issue_date || new Date().toISOString().split('T')[0]
      : '';

  const pendingPayment = inv?.pending_payment ?? meta.pending_payment ?? undefined;

  return {
    ...meta,
    id: String(meta.id || inv?.id || `inv-${Date.now()}`),
    institution_id: resolvedInstId,
    invoice_no: invNo,
    student_id: studentId,
    student_name: inv?.student_name || inv?.studentName || meta.student_name || 'শিক্ষার্থী',
    class_id: (rawClassId && legacyClassMap[rawClassId]) || rawClassId || defaultClassId,
    month: inv?.month || meta.month || 'জানুয়ারি',
    year: inv?.year || meta.year || new Date().getFullYear(),
    items: inv?.items || meta.items || [
      { head_id: 'fee-01', head_name: 'টিউশন ফি', amount: total },
    ],
    total_amount: total,
    paid_amount: paid,
    due_amount: due,
    waiver_discount: waiver > 0 ? waiver : meta.waiver_discount,
    status: inv?.status || meta.status || (due === 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid'),
    payment_method: (
      inv?.paymentMethod || inv?.payment_method || meta.payment_method
        ? normalizePaymentMethodLabel(
            inv?.paymentMethod || inv?.payment_method || meta.payment_method,
            'Cash'
          )
        : paid > 0
        ? 'Cash'
        : ''
    ) as any,
    payment_date: normalizedPaymentDate ? String(normalizedPaymentDate).slice(0, 10) : '',
    pending_payment: pendingPayment || undefined,
    verification_status: inv?.verification_status ?? meta.verification_status ?? undefined,
    verification_note: inv?.verification_note ?? meta.verification_note ?? undefined,
    qr_token: inv?.qr_token || meta.qr_token || `QR-REC-${invNo}-VERIFIED`,
  };
};

export const normalizeTransaction = (tx: any): AccountingTransaction => {
  const meta = tx?.metaPayload || {};
  return {
    ...meta,
    id: String(meta.id || tx?.id || `tx-${Date.now()}`),
    institution_id: normalizeInstitutionId(tx?.institution_id || meta.institution_id || tx?.institutionId),
    voucher_no: tx?.voucherNo || tx?.voucher_no || meta.voucher_no || `VOU-${tx?.id || Date.now()}`,
    type: tx?.type || meta.type || 'Income',
    category_head: tx?.categoryHead || tx?.category_head || meta.category_head || 'সাধারণ আয়',
    amount: Number(tx?.amount ?? meta.amount) || 0,
    description: tx?.description || meta.description || '',
    date: String(tx?.transactionDate || tx?.date || meta.date || new Date().toISOString().split('T')[0]).slice(0, 10),
    handled_by: tx?.loggedBy || tx?.handled_by || meta.handled_by || 'হিসাবরক্ষক',
    payment_method: normalizePaymentMethodLabel(
      tx?.paymentMethod || tx?.payment_method || meta.payment_method,
      'Cash'
    ),
  };
};
