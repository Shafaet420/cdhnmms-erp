import { db, isSqlAvailable, withDbRetry } from '../index.ts';
import { feeInvoices, students } from '../schema.ts';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { initialInvoices } from '../../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { loadCollectionSync, persistCollectionAsync } from '../persistentStore.ts';

export const financeInvoicesMemory = {
  items: loadCollectionSync<any>('invoices', initialInvoices),
};

export function persistInvoicesMemoryAsync(): Promise<void> {
  return persistCollectionAsync('invoices', financeInvoicesMemory.items);
}

export async function getInvoices(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return financeInvoicesMemory.items.filter(i => (i.institution_id || 'inst-001') === targetStringId || i.institutionId === targetNumId);
    }
    return financeInvoicesMemory.items;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      let query = db.select().from(feeInvoices).orderBy(desc(feeInvoices.issueDate));
      if (targetNumId !== null) {
        return await query.where(eq(feeInvoices.institutionId, targetNumId));
      }
      return await query;
    });

    return res;
  } catch {
    if (targetStringId) {
      return financeInvoicesMemory.items.filter(i => (i.institution_id || 'inst-001') === targetStringId || i.institutionId === targetNumId);
    }
    return financeInvoicesMemory.items;
  }
}

export async function createInvoice(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  const invoiceNo = data.invoice_no || data.invoiceNo || `INV-${Date.now().toString().slice(-6)}`;
  const rawTotal = Number(data.total_amount ?? data.totalAmount);
  const totalAmount = !isNaN(rawTotal) && isFinite(rawTotal) ? Math.max(0, Math.min(100_000_000, rawTotal)) : 0;
  const rawWaiver = Number(data.waiver_discount ?? data.waiverDiscount ?? 0);
  const waiverDiscount = !isNaN(rawWaiver) && isFinite(rawWaiver) ? Math.max(0, Math.min(totalAmount, rawWaiver)) : 0;
  const netPayable = Math.max(0, totalAmount - waiverDiscount);
  const rawPaid = Number(data.paid_amount ?? data.paidAmount);
  const paidAmount = !isNaN(rawPaid) && isFinite(rawPaid) ? Math.max(0, Math.min(netPayable, rawPaid)) : 0;
  const requestedStatus = typeof data.status === 'string' ? data.status.trim() : '';
  const isTerminalStatus = requestedStatus === 'Cancelled' || requestedStatus === 'Refunded' || requestedStatus === 'Void';
  const dueAmount = isTerminalStatus ? 0 : Math.max(0, netPayable - paidAmount);
  const status = isTerminalStatus
    ? requestedStatus
    : dueAmount <= 0
    ? 'Paid'
    : paidAmount > 0
    ? 'Partial'
    : 'Unpaid';

  const newInv = {
    ...data,
    id: data.id || `inv-${Date.now()}`,
    institution_id: instStringId,
    institutionId: instNumericId,
    invoice_no: invoiceNo,
    invoiceNo,
    total_amount: totalAmount,
    totalAmount,
    waiver_discount: waiverDiscount,
    paid_amount: paidAmount,
    paidAmount,
    due_amount: dueAmount,
    dueAmount,
    status,
    issue_date: data.issue_date || data.issueDate || new Date().toISOString().split('T')[0],
  };

  const TERMINAL_STATUSES = new Set(['Cancelled', 'Refunded', 'Void']);

  // Guard against overwriting any existing invoice (immutable or active) in memory
  const existingIdx = financeInvoicesMemory.items.findIndex(
    i => (i.id === newInv.id || i.invoice_no === invoiceNo) && (i.institution_id || 'inst-001') === instStringId
  );
  if (existingIdx >= 0) {
    const isTerminal = TERMINAL_STATUSES.has(String(financeInvoicesMemory.items[existingIdx]?.status || ''));
    const err: any = new Error(
      isTerminal
        ? 'বাতিল বা রিফান্ডকৃত ইনভয়েস আর পরিবর্তন বা ওভাররাইট করা যাবে না।'
        : 'একই রশিদ নম্বর বা আইডি দিয়ে ইতিমধ্যে একটি ইনভয়েস বিদ্যমান রয়েছে।'
    );
    err.code = isTerminal ? 'IMMUTABLE_INVOICE' : 'DUPLICATE_INVOICE';
    err.statusCode = 409;
    throw err;
  }

  if (!isSqlAvailable()) {
    financeInvoicesMemory.items.unshift(newInv);
    await persistInvoicesMemoryAsync();
    return newInv;
  }

  try {
    const sqlSaved = await withDbRetry(async () => {
      let studentDbId: number | null = null;
      const rawSid = data.student_id ?? data.studentId;
      if (rawSid !== undefined && rawSid !== null && rawSid !== '') {
        try {
          const numSid = Number(rawSid);
          if (!isNaN(numSid) && Number.isInteger(numSid) && numSid > 0) {
            const matchById = await db
              .select({ id: students.id })
              .from(students)
              .where(and(eq(students.id, numSid), eq(students.institutionId, instNumericId)));
            if (matchById.length > 0) {
              studentDbId = matchById[0].id;
            }
          } else {
            const strSid = String(rawSid);
            const match = await db
              .select({ id: students.id })
              .from(students)
              .where(
                and(
                  eq(students.institutionId, instNumericId),
                  or(
                    eq(students.studentId, strSid),
                    sql`${students.metaPayload}->>'id' = ${strSid}`
                  )
                )
              );
            if (match.length > 0) {
              studentDbId = match[0].id;
            }
          }
        } catch {
          studentDbId = null;
        }
      }

      // Check if invoice already exists for this tenant in SQL
      const existingSql = await db
        .select({ id: feeInvoices.id, status: feeInvoices.status })
        .from(feeInvoices)
        .where(
          and(
            eq(feeInvoices.institutionId, instNumericId),
            or(
              eq(feeInvoices.invoiceNo, invoiceNo),
              sql`${feeInvoices.metaPayload}->>'id' = ${String(newInv.id)}`
            )
          )
        );

      if (existingSql.length > 0) {
        const isTerminal = TERMINAL_STATUSES.has(String(existingSql[0]?.status || ''));
        const err: any = new Error(
          isTerminal
            ? 'বাতিল বা রিফান্ডকৃত ইনভয়েস আর পরিবর্তন বা ওভাররাইট করা যাবে না।'
            : 'একই রশিদ নম্বর বা আইডি দিয়ে ইতিমধ্যে একটি ইনভয়েস বিদ্যমান রয়েছে।'
        );
        err.code = isTerminal ? 'IMMUTABLE_INVOICE' : 'DUPLICATE_INVOICE';
        err.statusCode = 409;
        throw err;
      }

      const result = await db.insert(feeInvoices)
        .values({
          institutionId: instNumericId,
          invoiceNo,
          studentId: studentDbId,
          totalAmount,
          paidAmount,
          dueAmount,
          status,
          metaPayload: newInv,
        })
        .returning();
      return {
        ...newInv,
        db_id: result[0]?.id,
      };
    });

    financeInvoicesMemory.items.unshift(sqlSaved);
    await persistInvoicesMemoryAsync();
    return sqlSaved;
  } catch (err) {
    throw err;
  }
}
