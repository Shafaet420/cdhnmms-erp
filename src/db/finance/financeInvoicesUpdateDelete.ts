import { db, isSqlAvailable, withDbRetry, handleSqlWriteErrorWithRollback } from '../index.ts';
import { feeInvoices } from '../schema.ts';
import { and, eq, or, sql } from 'drizzle-orm';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { createInvoice, financeInvoicesMemory, persistInvoicesMemoryAsync } from './financeInvoicesReadCreate.ts';

export async function updateInvoice(id: string, data: any, tenantId?: string | number) {
  const instNumericId = await resolveInstitutionNumericId(tenantId || data?.institution_id || data?.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);
  const targetInvNoHint = String(data?.invoice_no || data?.invoiceNo || '').trim();
  const targetIdHint = String(data?.id || '').trim();

  const mergeInvoiceFields = (existing: any, incoming: any) => {
    const { metaPayload: _incomingMeta, ...cleanData } = incoming || {};
    const { metaPayload: _existingMeta, ...cleanExisting } = existing || {};
    const merged: any = { ...(existing?.metaPayload || {}), ...cleanExisting, ...cleanData };

    // Allow explicit null/undefined clearing for pending_payment, verification_status, and verification_note
    if (cleanData.pending_payment === null || ('pending_payment' in cleanData && cleanData.pending_payment === undefined)) {
      delete merged.pending_payment;
    }
    if (
      cleanData.verification_status === null ||
      cleanData.verification_status === '' ||
      ('verification_status' in cleanData && cleanData.verification_status === undefined)
    ) {
      delete merged.verification_status;
    }
    if (cleanData.verification_note === null || cleanData.verification_note === '') {
      delete merged.verification_note;
    }

    const totalAmt = Math.max(0, Number(merged.total_amount ?? merged.totalAmount ?? 0) || 0);
    const waiverAmt = Math.max(0, Math.min(totalAmt, Number(merged.waiver_discount ?? merged.waiverDiscount ?? 0) || 0));
    const netPayable = Math.max(0, totalAmt - waiverAmt);
    const paidAmt = Math.max(0, Math.min(netPayable, Number(merged.paid_amount ?? merged.paidAmount ?? 0) || 0));
    const requestedStatus = typeof cleanData?.status === 'string' ? cleanData.status.trim() : '';
    const existingStatus = typeof existing?.status === 'string' ? existing.status.trim() : '';
    const terminalStatuses = new Set(['Cancelled', 'Refunded', 'Void']);
    const terminalStatus = terminalStatuses.has(requestedStatus)
      ? requestedStatus
      : terminalStatuses.has(existingStatus)
      ? existingStatus
      : null;
    const dueAmt = terminalStatus ? 0 : Math.max(0, netPayable - paidAmt);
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
      institution_id: existing?.institution_id || instStringId,
    };
    const mergedMeta: any = { ...(existing?.metaPayload || {}), ...baseRecord };
    if (cleanData.pending_payment === null || ('pending_payment' in cleanData && cleanData.pending_payment === undefined)) {
      delete mergedMeta.pending_payment;
    }
    if (
      cleanData.verification_status === null ||
      cleanData.verification_status === '' ||
      ('verification_status' in cleanData && cleanData.verification_status === undefined)
    ) {
      delete mergedMeta.verification_status;
    }
    if (cleanData.verification_note === null || cleanData.verification_note === '') {
      delete mergedMeta.verification_note;
    }
    delete mergedMeta.metaPayload;
    return {
      ...baseRecord,
      metaPayload: mergedMeta,
    };
  };

  const memorySnapshot = [...financeInvoicesMemory.items];
  let updatedRecord: any = data;
  let foundInMemory = false;
  financeInvoicesMemory.items = financeInvoicesMemory.items.map((i) => {
    const matchId =
      i.id === id ||
      String(i.id) === id ||
      (i.db_id !== undefined && String(i.db_id) === id) ||
      i.invoice_no === id ||
      (targetInvNoHint !== '' && (i.invoice_no === targetInvNoHint || i.invoiceNo === targetInvNoHint)) ||
      (targetIdHint !== '' && String(i.id) === targetIdHint);
    const matchInst = !tenantId || (i.institution_id || 'inst-001') === instStringId || i.institutionId === instNumericId;
    if (matchId && matchInst) {
      foundInMemory = true;
      updatedRecord = mergeInvoiceFields(i, data);
      return updatedRecord;
    }
    return i;
  });

  // If SQL is available and the row was not found in memory (e.g. SQL-numeric id), load existing SQL row before falling back
  if (!foundInMemory && isSqlAvailable()) {
    try {
      const sqlMatch = await withDbRetry(async () => {
        const numId = Number(id);
        const conditions: any[] = [
          eq(feeInvoices.invoiceNo, targetInvNoHint || id),
          sql`${feeInvoices.metaPayload}->>'id' = ${targetIdHint || id}`,
        ];
        if (!isNaN(numId) && Number.isInteger(numId) && numId > 0) {
          conditions.unshift(eq(feeInvoices.id, numId));
        }
        return await db
          .select()
          .from(feeInvoices)
          .where(and(eq(feeInvoices.institutionId, instNumericId), or(...conditions)));
      });

      if (sqlMatch.length > 0) {
        const existingSqlRow = sqlMatch[0];
        const existingMeta = (existingSqlRow.metaPayload && typeof existingSqlRow.metaPayload === 'object'
          ? existingSqlRow.metaPayload
          : {}) as Record<string, any>;
        const preservedId = existingMeta.id ? String(existingMeta.id) : String(existingSqlRow.id);
        updatedRecord = mergeInvoiceFields(
          { ...existingMeta, ...existingSqlRow, id: preservedId, db_id: existingSqlRow.id },
          data
        );
        financeInvoicesMemory.items.unshift(updatedRecord);
        foundInMemory = true;
      }
    } catch {
      // fall through to createInvoice
    }
  }

  if (!foundInMemory) {
    financeInvoicesMemory.items = memorySnapshot;
    return await createInvoice({
      ...data,
      id: data?.id || id,
      institution_id: instStringId,
    });
  }

  if (!isSqlAvailable()) {
    await persistInvoicesMemoryAsync();
    return updatedRecord;
  }

  try {
    await withDbRetry(async () => {
      const updatePayload: any = {
        metaPayload: updatedRecord.metaPayload || updatedRecord,
        totalAmount: Number(updatedRecord.total_amount ?? updatedRecord.totalAmount ?? 0),
        paidAmount: Number(updatedRecord.paid_amount ?? updatedRecord.paidAmount ?? 0),
        dueAmount: Number(updatedRecord.due_amount ?? updatedRecord.dueAmount ?? 0),
        status: updatedRecord.status || 'Unpaid',
      };

      const numId = Number(updatedRecord.db_id ?? id);
      const matchClauses: any[] = [
        eq(feeInvoices.invoiceNo, String(updatedRecord.invoice_no || id)),
        sql`${feeInvoices.metaPayload}->>'id' = ${String(updatedRecord.id || id)}`,
      ];
      if (!isNaN(numId) && Number.isInteger(numId) && numId > 0) {
        matchClauses.unshift(eq(feeInvoices.id, numId));
      }
      const updatedRows = await db
        .update(feeInvoices)
        .set(updatePayload)
        .where(and(eq(feeInvoices.institutionId, instNumericId), or(...matchClauses)))
        .returning({ id: feeInvoices.id });

      if (updatedRows.length > 0) {
        updatedRecord.db_id = updatedRows[0].id;
      } else {
        const insertedRows = await db
          .insert(feeInvoices)
          .values({
            institutionId: instNumericId,
            invoiceNo: String(updatedRecord.invoice_no || updatedRecord.invoiceNo || id),
            studentId: null,
            totalAmount: updatePayload.totalAmount,
            paidAmount: updatePayload.paidAmount,
            dueAmount: updatePayload.dueAmount,
            status: updatePayload.status,
            metaPayload: updatePayload.metaPayload,
          })
          .returning({ id: feeInvoices.id });
        if (insertedRows.length > 0) {
          updatedRecord.db_id = insertedRows[0].id;
        }
      }
    });
    financeInvoicesMemory.items = financeInvoicesMemory.items.map((item) =>
      item === updatedRecord || String(item.id) === String(updatedRecord.id)
        ? { ...item, db_id: updatedRecord.db_id }
        : item
    );
    await persistInvoicesMemoryAsync();
    return updatedRecord;
  } catch (err) {
    financeInvoicesMemory.items = memorySnapshot;
    throw err;
  }
}

export async function deleteInvoice(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  const prevInvoices = [...financeInvoicesMemory.items];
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
  } catch (err) {
    await handleSqlWriteErrorWithRollback('finance.invoices.delete', err, async () => {
      financeInvoicesMemory.items = prevInvoices;
      await persistInvoicesMemoryAsync();
    });
    return { success: true };
  }
}
