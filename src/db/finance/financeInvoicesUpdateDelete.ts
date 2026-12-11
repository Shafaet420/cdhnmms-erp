import { db, isSqlAvailable, withDbRetry } from '../index.ts';
import { feeInvoices } from '../schema.ts';
import { and, eq, or, sql } from 'drizzle-orm';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { createInvoice, financeInvoicesMemory, persistInvoicesMemoryAsync } from './financeInvoicesReadCreate.ts';

export async function updateInvoice(id: string, data: any, tenantId?: string | number) {
  const instNumericId = await resolveInstitutionNumericId(tenantId || data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  let updatedRecord: any = data;
  let foundInMemory = false;
  financeInvoicesMemory.items = financeInvoicesMemory.items.map(i => {
    const matchId = i.id === id || i.invoice_no === id || String(i.id) === id;
    const matchInst = !tenantId || (i.institution_id || 'inst-001') === instStringId || i.institutionId === instNumericId;
    if (matchId && matchInst) {
      foundInMemory = true;
      const { metaPayload: _incomingMeta, ...cleanData } = data || {};
      const { metaPayload: _existingMeta, ...cleanExisting } = i || {};
      const merged = { ...cleanExisting, ...cleanData };
      const totalAmt = Math.max(0, Number(merged.total_amount ?? merged.totalAmount ?? 0) || 0);
      const waiverAmt = Math.max(0, Math.min(totalAmt, Number(merged.waiver_discount ?? merged.waiverDiscount ?? 0) || 0));
      const paidAmt = Math.max(0, Math.min(totalAmt, Number(merged.paid_amount ?? merged.paidAmount ?? 0) || 0));
      const requestedStatus = typeof cleanData?.status === 'string' ? cleanData.status.trim() : '';
      const existingStatus = typeof i?.status === 'string' ? i.status.trim() : '';
      const terminalStatuses = new Set(['Cancelled', 'Refunded', 'Void']);
      const terminalStatus = terminalStatuses.has(requestedStatus)
        ? requestedStatus
        : terminalStatuses.has(existingStatus)
        ? existingStatus
        : null;
      const dueAmt = terminalStatus ? 0 : Math.max(0, totalAmt - waiverAmt - paidAmt);
      const computedStatus = terminalStatus
        ? terminalStatus
        : dueAmt <= 0
        ? 'Paid'
        : paidAmt > 0
        ? 'Partial'
        : 'Unpaid';

      const baseRecord: any = {
        ...merged,
        total_amount: totalAmt,
        totalAmount: totalAmt,
        waiver_discount: waiverAmt,
        paid_amount: paidAmt,
        paidAmount: paidAmt,
        due_amount: dueAmt,
        dueAmount: dueAmt,
        status: computedStatus,
        institution_id: i.institution_id || instStringId,
      };
      const mergedMeta: any = { ...(i.metaPayload || {}), ...baseRecord };
      delete mergedMeta.metaPayload;
      updatedRecord = {
        ...baseRecord,
        metaPayload: mergedMeta,
      };
      return updatedRecord;
    }
    return i;
  });

  if (!foundInMemory) {
    return await createInvoice({
      ...data,
      id: data.id || id,
      institution_id: instStringId,
    });
  }
  await persistInvoicesMemoryAsync();

  if (!isSqlAvailable()) return updatedRecord;

  try {
    await withDbRetry(async () => {
      const updatePayload: any = {
        metaPayload: updatedRecord.metaPayload || updatedRecord,
        totalAmount: Number(updatedRecord.total_amount ?? updatedRecord.totalAmount ?? 0),
        paidAmount: Number(updatedRecord.paid_amount ?? updatedRecord.paidAmount ?? 0),
        dueAmount: Number(updatedRecord.due_amount ?? updatedRecord.dueAmount ?? 0),
        status: updatedRecord.status || 'Unpaid',
      };

      const numId = Number(id);
      if (!isNaN(numId)) {
        await db
          .update(feeInvoices)
          .set(updatePayload)
          .where(and(eq(feeInvoices.id, numId), eq(feeInvoices.institutionId, instNumericId)));
      } else {
        await db
          .update(feeInvoices)
          .set(updatePayload)
          .where(
            and(
              eq(feeInvoices.institutionId, instNumericId),
              or(
                eq(feeInvoices.invoiceNo, id),
                sql`${feeInvoices.metaPayload}->>'id' = ${id}`
              )
            )
          );
      }
    });
    return updatedRecord;
  } catch {
    return updatedRecord;
  }
}

export async function deleteInvoice(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  financeInvoicesMemory.items = financeInvoicesMemory.items.filter(i => {
    const isMatch = i.id === id || i.invoice_no === id || String(i.id) === id;
    if (!isMatch) return true;
    if (targetStringId && (i.institution_id || 'inst-001') !== targetStringId && i.institutionId !== targetNumId) {
      return true;
    }
    return false;
  });
  await persistInvoicesMemoryAsync();

  if (!isSqlAvailable()) return { success: true };
  try {
    await withDbRetry(async () => {
      const numId = Number(id);
      const strInvMatch = or(
        eq(feeInvoices.invoiceNo, id),
        sql`${feeInvoices.metaPayload}->>'id' = ${String(id)}`
      );
      if (!isNaN(numId)) {
        if (targetNumId !== null) {
          await db.delete(feeInvoices).where(and(eq(feeInvoices.id, numId), eq(feeInvoices.institutionId, targetNumId)));
        } else {
          await db.delete(feeInvoices).where(eq(feeInvoices.id, numId));
        }
      } else {
        if (targetNumId !== null) {
          await db.delete(feeInvoices).where(and(strInvMatch, eq(feeInvoices.institutionId, targetNumId)));
        } else {
          await db.delete(feeInvoices).where(strInvMatch);
        }
      }
    });
    return { success: true };
  } catch {
    return { success: true };
  }
}
