import { FeeInvoice } from '../../../types';

export type FeeFinanceTab =
  | 'collection'
  | 'invoices'
  | 'structures'
  | 'cashbook'
  | 'bangla_qr'
  | 'due_reminders';

export type PaymentMethodType = 'Cash' | 'bKash' | 'Nagad' | 'Bank Transfer' | 'Bank' | 'BanglaQR';

export const DEFAULT_DUE_SMS_TEMPLATE =
  'আসসালামু আলাইকুম, {institution}-এ আপনার সন্তান {student_name} (শ্রেণি: {class}, রোল: {roll}) এর {month} মাসের ফি বাবদ ৳{due_amount} টাকা বকেয়া রয়েছে। অনুগ্রহ করে বাংলা কিউআর বা বিকাশে দ্রুত পরিশোধ করুন। ধন্যবাদ।';

export function getDynamicFeeMonths(currentSession?: string) {
  const sessionYearEn =
    Number(
      String(currentSession || new Date().getFullYear()).replace(/[০-৯]/g, (d) =>
        String('০১২৩৪৫৬৭৮৯'.indexOf(d))
      )
    ) || new Date().getFullYear();
  const sessionYearBn = String(sessionYearEn).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
  const dynamicFeeMonths = [
    'জানুয়ারি',
    'ফেব্রুয়ারি',
    'মার্চ',
    'এপ্রিল',
    'মে',
    'জুন',
    'জুলাই',
    'আগস্ট',
    'সেপ্টেম্বর',
    'অক্টোবর',
    'নভেম্বর',
    'ডিসেম্বর',
  ].map((m) => `${m} ${sessionYearBn}`);

  return { sessionYearEn, sessionYearBn, dynamicFeeMonths };
}

export function isInvoiceCancelled(inv?: Partial<FeeInvoice> | null): boolean {
  return (
    inv?.status === 'Cancelled' ||
    inv?.status === 'Refunded' ||
    (inv?.status as string) === 'Void'
  );
}

export const isInvoiceCancelledOrRefunded = isInvoiceCancelled;

export function isInvoicePendingVerification(inv?: Partial<FeeInvoice> | null): boolean {
  if (!inv || isInvoiceCancelled(inv) || inv.status === 'Paid') return false;
  return (
    inv.verification_status === 'Pending Verification' ||
    inv.verification_status === 'Pending_Verification' ||
    Boolean(inv.pending_payment)
  );
}

export function matchesInstitutionId(recordInstId?: string | null, currentInstId?: string): boolean {
  const active = currentInstId || 'inst-001';
  return (!recordInstId && active === 'inst-001') || recordInstId === active;
}

export function getInvoiceWaiverAmount(inv?: Partial<FeeInvoice> | null): number {
  if (!inv) return 0;
  return Math.max(0, Number(inv.waiver_discount ?? inv.discount_amount ?? 0) || 0);
}

export function getInvoiceNetPayable(inv?: Partial<FeeInvoice> | null): number {
  if (!inv) return 0;
  const total = Math.max(0, Number(inv.total_amount) || 0);
  const waiver = Math.min(total, getInvoiceWaiverAmount(inv));
  return Math.max(0, total - waiver);
}

export function getInvoiceDueAmount(inv: FeeInvoice): number {
  if (isInvoiceCancelled(inv)) return 0;
  if (inv.due_amount !== undefined && inv.due_amount !== null && !isNaN(Number(inv.due_amount))) {
    return Math.max(0, Number(inv.due_amount));
  }
  const paid = Math.max(0, Number(inv.paid_amount) || 0);
  return Math.max(0, getInvoiceNetPayable(inv) - paid);
}

export function formatDueSmsMessage(params: {
  template: string;
  inv: FeeInvoice;
  student?: any;
  classObj?: any;
  institutionName?: string;
}): string {
  const { template, inv, student, classObj, institutionName } = params;
  const dueAmt = getInvoiceDueAmount(inv);
  return template
    .replaceAll('{institution}', institutionName || 'আমাদের প্রতিষ্ঠান')
    .replaceAll('{student_name}', inv.student_name || 'শিক্ষার্থী')
    .replaceAll('{roll}', student?.roll_no || inv.roll_no || '—')
    .replaceAll('{class}', classObj?.name_bn || 'নির্ধারিত শ্রেণি')
    .replaceAll('{month}', inv.month || 'চলতি মাস')
    .replaceAll('{due_amount}', dueAmt.toLocaleString('bn-BD'))
    .replaceAll('{due_amount_en}', dueAmt.toString())
    .replaceAll('{invoice_no}', inv.invoice_no);
}
