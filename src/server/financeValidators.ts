import { isSafeMediaUrl } from './serverHelpers.ts';

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype', 'metaPayload']);

export const ALLOWED_INVOICE_STATUSES = new Set([
  'Paid',
  'Partial',
  'Unpaid',
  'Cancelled',
  'Refunded',
]);

const ALLOWED_TRANSACTION_WRITE_FIELDS = new Set([
  'id',
  'voucher_no',
  'date',
  'type',
  'category_head',
  'head',
  'amount',
  'description',
  'payment_method',
  'handled_by',
  'student_id',
  'reference_invoice_no',
  'status',
  'reversed_voucher_no',
]);

const ALLOWED_INVOICE_WRITE_FIELDS = new Set([
  'id',
  'invoice_no',
  'student_id',
  'student_name',
  'class_id',
  'roll_no',
  'month',
  'year',
  'items',
  'total_amount',
  'waiver_discount',
  'discount_amount',
  'payable_amount',
  'paid_amount',
  'due_amount',
  'status',
  'payment_method',
  'payment_date',
  'transaction_id',
  'collected_by',
  'qr_token',
  'verification_status',
  'remarks',
  'cancel_reason',
  'refund_reason',
  'cancelled_at',
  'cancelled_by',
  'contra_voucher_no',
  'payer_mobile',
]);

function cleanShortText(val: unknown, maxLen: number): string | undefined {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim();
  return s ? s.slice(0, maxLen) : '';
}

export function sanitizeTransactionWritePayload(
  rawBody: any,
  tenantId: string,
  txType: 'Income' | 'Expense',
  amount: number
): Record<string, any> {
  const safe: Record<string, any> = {
    institution_id: tenantId,
    type: txType,
    amount,
  };
  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return safe;
  }

  for (const key of Object.keys(rawBody)) {
    if (DANGEROUS_KEYS.has(key) || !ALLOWED_TRANSACTION_WRITE_FIELDS.has(key)) continue;
    const val = rawBody[key];
    if (val === undefined || val === null) continue;
    if (key === 'type' || key === 'amount') continue;
    if (key === 'date') {
      safe.date = String(val).trim().slice(0, 20) || new Date().toISOString().split('T')[0];
    } else if (key === 'description') {
      safe.description = cleanShortText(val, 600);
    } else if (key === 'category_head' || key === 'head') {
      safe[key] = cleanShortText(val, 140);
    } else {
      safe[key] = cleanShortText(val, 120);
    }
  }

  if (!safe.date) {
    safe.date = new Date().toISOString().split('T')[0];
  }
  return safe;
}

export function sanitizeInvoiceItems(rawItems: unknown): any[] | undefined {
  if (!Array.isArray(rawItems)) return undefined;
  return rawItems
    .slice(0, 40)
    .filter((item) => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    .map((item: any) => ({
      head_id: cleanShortText(item.head_id, 64) || 'ft-01',
      head_name: cleanShortText(item.head_name, 140) || 'টিউশন ফি',
      fee_type_id: cleanShortText(item.fee_type_id, 64),
      description: cleanShortText(item.description, 240),
      amount: Math.max(0, Math.min(100_000_000, Number(item.amount) || 0)),
    }));
}

export function sanitizeInvoiceWritePayload(
  rawBody: any,
  tenantId: string,
  existingInv?: any
): { ok: true; data: Record<string, any> } | { ok: false; error: string } {
  const origMeta = (existingInv && typeof existingInv.metaPayload === 'object' && existingInv.metaPayload) || {};
  const baseTotal = existingInv
    ? Number(existingInv.totalAmount ?? existingInv.total_amount ?? origMeta.total_amount ?? 0)
    : 0;
  const baseWaiver = existingInv
    ? Number(existingInv.waiver_discount ?? existingInv.discount_amount ?? origMeta.waiver_discount ?? origMeta.discount_amount ?? 0)
    : 0;
  const basePaid = existingInv
    ? Number(existingInv.paidAmount ?? existingInv.paid_amount ?? origMeta.paid_amount ?? 0)
    : 0;

  const totalAmt =
    rawBody?.total_amount !== undefined || rawBody?.totalAmount !== undefined
      ? Number(rawBody.total_amount ?? rawBody.totalAmount)
      : baseTotal;
  const rawWaiver =
    rawBody?.waiver_discount !== undefined || rawBody?.discount_amount !== undefined
      ? Number(rawBody.waiver_discount ?? rawBody.discount_amount)
      : baseWaiver;
  const paidAmt =
    rawBody?.paid_amount !== undefined || rawBody?.paidAmount !== undefined
      ? Number(rawBody.paid_amount ?? rawBody.paidAmount)
      : basePaid;

  if (
    !Number.isFinite(totalAmt) ||
    totalAmt < 0 ||
    totalAmt > 100_000_000 ||
    !Number.isFinite(rawWaiver) ||
    rawWaiver < 0 ||
    !Number.isFinite(paidAmt) ||
    paidAmt < 0 ||
    (!existingInv && totalAmt <= 0 && paidAmt <= 0)
  ) {
    return { ok: false, error: 'অবৈধ আর্থিক পরিমাণ (টাকার অঙ্ক অ-ঋণাত্মক ও বৈধ হতে হবে)।' };
  }

  const effectiveTotal = totalAmt > 0 ? totalAmt : paidAmt;
  const clampedWaiver = Math.min(effectiveTotal, rawWaiver);
  const netPayable = Math.max(0, effectiveTotal - clampedWaiver);
  const clampedPaid = Math.min(paidAmt, netPayable);

  const requestedStatus = rawBody?.status ? String(rawBody.status).trim() : undefined;
  if (requestedStatus && !ALLOWED_INVOICE_STATUSES.has(requestedStatus)) {
    return { ok: false, error: 'অবৈধ ইনভয়েস স্ট্যাটাস।' };
  }

  const isVoiding = requestedStatus === 'Cancelled' || requestedStatus === 'Refunded';
  const computedDue = isVoiding ? 0 : Math.max(0, netPayable - clampedPaid);
  const computedStatus = isVoiding
    ? requestedStatus
    : computedDue === 0
    ? 'Paid'
    : clampedPaid > 0
    ? 'Partial'
    : 'Unpaid';

  const safe: Record<string, any> = existingInv
    ? { ...origMeta, ...existingInv }
    : {};
  delete safe.metaPayload;

  if (rawBody && typeof rawBody === 'object' && !Array.isArray(rawBody)) {
    for (const key of Object.keys(rawBody)) {
      if (DANGEROUS_KEYS.has(key) || !ALLOWED_INVOICE_WRITE_FIELDS.has(key)) continue;
      const val = rawBody[key];
      if (val === undefined || val === null) continue;
      if (
        key === 'total_amount' ||
        key === 'waiver_discount' ||
        key === 'discount_amount' ||
        key === 'payable_amount' ||
        key === 'paid_amount' ||
        key === 'due_amount' ||
        key === 'status'
      ) {
        continue;
      }
      if (key === 'items') {
        const sanitizedItems = sanitizeInvoiceItems(val);
        if (sanitizedItems) safe.items = sanitizedItems;
      } else if (key === 'year') {
        const y = Number(val);
        if (Number.isFinite(y) && y >= 1990 && y <= 2100) safe.year = Math.round(y);
      } else if (key === 'cancel_reason' || key === 'refund_reason' || key === 'remarks') {
        safe[key] = cleanShortText(val, 400);
      } else if (key === 'qr_token') {
        safe.qr_token = cleanShortText(val, 180);
      } else {
        safe[key] = cleanShortText(val, 140);
      }
    }
  }

  safe.institution_id = tenantId;
  safe.total_amount = effectiveTotal;
  safe.waiver_discount = clampedWaiver;
  safe.discount_amount = clampedWaiver;
  safe.payable_amount = netPayable;
  safe.paid_amount = clampedPaid;
  safe.due_amount = computedDue;
  safe.status = computedStatus;

  return { ok: true, data: safe };
}

export function normalizeCanonicalPaymentProvider(raw: unknown): string | null {
  const key = String(raw || '').trim().toLowerCase();
  const map: Record<string, string> = {
    bkash: 'bKash',
    nagad: 'Nagad',
    sslcommerz: 'SSLCommerz',
    shurjopay: 'Shurjopay',
    banglaqr: 'BanglaQR',
    rocket: 'Rocket',
    upay: 'Upay',
  };
  return map[key] || null;
}

export function sanitizePaymentGatewayEntry(
  gw: any,
  isSafeUrlFn: (u: unknown) => boolean
): { ok: true; data: Record<string, any> } | { ok: false; error: string } {
  const canonicalProvider = normalizeCanonicalPaymentProvider(gw?.provider);
  if (!canonicalProvider) {
    return {
      ok: false,
      error: `অননুমোদিত পেমেন্ট প্রোভাইডার: ${String(gw?.provider || 'unknown')}`,
    };
  }
  if (!isSafeUrlFn(gw?.webhook_url)) {
    return {
      ok: false,
      error: `অবৈধ Webhook URL (${canonicalProvider})। কেবল পাবলিক https:// লিংক অনুমোদিত।`,
    };
  }
  if (gw?.logo !== undefined && gw?.logo !== '' && !isSafeMediaUrl(gw.logo, true)) {
    return {
      ok: false,
      error: `অবৈধ লোগো লিংক (${canonicalProvider})।`,
    };
  }
  const safeLogo =
    gw?.logo !== undefined && typeof gw.logo === 'string' && gw.logo.trim()
      ? gw.logo.trim().slice(0, 150_000)
      : undefined;
  return {
    ok: true,
    data: {
      provider: canonicalProvider,
      title_bn: typeof gw.title_bn === 'string' ? gw.title_bn.trim().slice(0, 120) : canonicalProvider,
      is_enabled: Boolean(gw.is_enabled),
      mode: gw.mode === 'live' ? 'live' : 'sandbox',
      merchant_id: typeof gw.merchant_id === 'string' ? gw.merchant_id.trim().slice(0, 160) : '',
      ...(gw.terminal_id !== undefined ? { terminal_id: String(gw.terminal_id).trim().slice(0, 80) } : {}),
      ...(gw.merchant_name_bn !== undefined ? { merchant_name_bn: String(gw.merchant_name_bn).trim().slice(0, 180) } : {}),
      ...(gw.merchant_name_en !== undefined ? { merchant_name_en: String(gw.merchant_name_en).trim().slice(0, 180) } : {}),
      ...(gw.bank_name !== undefined ? { bank_name: String(gw.bank_name).trim().slice(0, 180) } : {}),
      ...(gw.bank_branch !== undefined ? { bank_branch: String(gw.bank_branch).trim().slice(0, 180) } : {}),
      ...(gw.bank_account_no !== undefined ? { bank_account_no: String(gw.bank_account_no).trim().slice(0, 80) } : {}),
      ...(gw.routing_no !== undefined ? { routing_no: String(gw.routing_no).trim().slice(0, 40) } : {}),
      ...(safeLogo ? { logo: safeLogo } : {}),
      app_key: gw.app_key !== undefined ? String(gw.app_key).trim().slice(0, 260) : undefined,
      app_secret: gw.app_secret !== undefined ? String(gw.app_secret).trim().slice(0, 260) : undefined,
      webhook_url: gw.webhook_url !== undefined ? String(gw.webhook_url).trim().slice(0, 500) : undefined,
    },
  };
}

export function isSafeExternalGatewayUrl(rawUrl: unknown): boolean {
  if (rawUrl === undefined || rawUrl === null || rawUrl === '') return true;
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500 || /[\x00-\x1f\x7f\s]/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      /^(fc|fd|fe80)/i.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function sanitizeSmsGatewayEntry(
  gw: any,
  tenantId: string,
  isSafeUrlFn: (u: unknown) => boolean = isSafeExternalGatewayUrl
): { ok: true; data: Record<string, any> } | { ok: false; error: string } {
  if (!gw || typeof gw !== 'object' || Array.isArray(gw)) {
    return { ok: false, error: 'অবৈধ SMS গেটওয়ে ফরম্যাট।' };
  }
  const urlFields = ['api_url', 'api_endpoint', 'webhook_url', 'callback_url', 'endpoint', 'base_url'];
  for (const field of urlFields) {
    if (gw[field] !== undefined && !isSafeUrlFn(gw[field])) {
      return { ok: false, error: `অবৈধ SMS গেটওয়ে URL (${field})। কেবল পাবলিক https:// লিংক অনুমোদিত।` };
    }
  }
  const out: Record<string, any> = {
    ...gw,
    institution_id: tenantId,
  };
  for (const field of urlFields) {
    if (typeof out[field] === 'string') {
      out[field] = out[field].trim().slice(0, 500);
    }
  }
  return { ok: true, data: out };
}
