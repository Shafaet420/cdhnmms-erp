import { db, isSqlConfigured, isSqlAvailable, withDbRetry, withSqlWrite, withSequenceHeal, handleSqlWriteError, handleSqlWriteErrorWithRollback } from '../index.ts';
import { accountingTransactions } from '../schema.ts';
import { and, desc, eq, or, sql } from 'drizzle-orm';
import { initialTransactions } from '../../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { loadCollectionSync, persistCollectionAsync } from '../persistentStore.ts';
import { withKeyLock } from '../../server/concurrencyLock.ts';
import { roundMoney } from './financeInvoicesReadCreate.ts';

let memoryTransactions: any[] = loadCollectionSync('transactions', initialTransactions);

export async function getTransactions(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return memoryTransactions.filter(t => (t.institution_id || 'inst-001') === targetStringId || t.institutionId === targetNumId);
    }
    return memoryTransactions;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      let query = db.select().from(accountingTransactions).orderBy(desc(accountingTransactions.transactionDate));
      if (targetNumId !== null) {
        return await query.where(eq(accountingTransactions.institutionId, targetNumId));
      }
      return await query;
    });

    return res;
  } catch {
    if (targetStringId) {
      return memoryTransactions.filter(t => (t.institution_id || 'inst-001') === targetStringId || t.institutionId === targetNumId);
    }
    return memoryTransactions;
  }
}

export async function createTransaction(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  return withKeyLock(`finance:transactions:${instStringId}`, async () => {
    const voucherNo = String(data.voucher_no || data.voucherNo || `VOU-${Date.now().toString().slice(-6)}`).trim();
    const type = data.type === 'Expense' ? 'Expense' : 'Income';
    const categoryHead = data.category_head || data.categoryHead || 'General';
    const rawAmount = Number(data.amount);
    const amount = !isNaN(rawAmount) && isFinite(rawAmount) ? roundMoney(Math.max(0, Math.min(100_000_000, rawAmount))) : 0;
    const description = data.description || '';
    const loggedBy = data.handled_by || data.loggedBy || 'হিসাবরক্ষক';

    const newTx = {
      ...data,
      id: String(data.id || `tx-${Date.now()}`).trim(),
      institution_id: instStringId,
      institutionId: instNumericId,
      voucher_no: voucherNo,
      voucherNo,
      type,
      category_head: categoryHead,
      categoryHead,
      amount,
      description,
      logged_by: loggedBy,
      loggedBy,
      date: data.date || new Date().toISOString().split('T')[0],
    };

    // Enforce immutable ledger: never silently overwrite an existing transaction with the same id or voucher_no
    const existingTxIdx = memoryTransactions.findIndex(
      (t) =>
        (String(t.id || '') === newTx.id || String(t.voucher_no || t.voucherNo || '') === voucherNo) &&
        (t.institution_id || 'inst-001') === instStringId
    );
    if (existingTxIdx >= 0) {
      const err: any = new Error(
        'Immutable Audit Policy: একই ভাউচার নম্বর বা আইডি দিয়ে পুরোনো লেনদেন পরিবর্তন করা যাবে না। নতুন ভাউচার ব্যবহার করুন।'
      );
      err.code = 'DUPLICATE_TRANSACTION';
      err.statusCode = 409;
      throw err;
    }

    if (!isSqlConfigured || !db) {
      memoryTransactions.unshift(newTx);
      await persistCollectionAsync('transactions', memoryTransactions);
      return newTx;
    }

    try {
      const result = await withSqlWrite(async () => {
        const existingSql = await db
          .select({ id: accountingTransactions.id })
          .from(accountingTransactions)
          .where(
            and(
              eq(accountingTransactions.institutionId, instNumericId),
              or(
                eq(accountingTransactions.voucherNo, voucherNo),
                sql`${accountingTransactions.metaPayload}->>'id' = ${String(newTx.id)}`
              )
            )
          );
        if (existingSql.length > 0) {
          const err: any = new Error(
            'Immutable Audit Policy: একই ভাউচার নম্বর বা আইডি দিয়ে পুরোনো লেনদেন পরিবর্তন করা যাবে না। নতুন ভাউচার ব্যবহার করুন।'
          );
          err.code = 'DUPLICATE_TRANSACTION';
          err.statusCode = 409;
          throw err;
        }

        return await withSequenceHeal('accounting_transactions', () =>
          db.insert(accountingTransactions)
            .values({
              institutionId: instNumericId,
              voucherNo,
              type,
              categoryHead,
              amount,
              description,
              loggedBy,
              metaPayload: newTx,
            })
            .returning()
        );
      });
      const savedTx = {
        ...newTx,
        db_id: result[0]?.id,
      };
      memoryTransactions.unshift(savedTx);
      await persistCollectionAsync('transactions', memoryTransactions);
      return savedTx;
    } catch (err: any) {
      if (err?.statusCode === 409) {
        throw err;
      }
      handleSqlWriteError('finance.transactions.create', err);
      throw err;
    }
  });
}

export async function deleteTransaction(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(`finance:transactions:${targetStringId || 'global'}`, async () => {
    const prevTransactions = [...memoryTransactions];
    memoryTransactions = memoryTransactions.filter(t => {
      const isMatch = t.id === id || t.voucher_no === id || String(t.id) === id;
      if (!isMatch) return true;
      if (targetStringId && (t.institution_id || 'inst-001') !== targetStringId && t.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await persistCollectionAsync('transactions', memoryTransactions);

    if (!isSqlConfigured || !db) return { success: true };
    try {
      await withSqlWrite(async () => {
        const numId = Number(id);
        const strTxMatch = or(
          eq(accountingTransactions.voucherNo, id),
          sql`${accountingTransactions.metaPayload}->>'id' = ${String(id)}`
        );
        if (!isNaN(numId)) {
          if (targetNumId !== null) {
            await db.delete(accountingTransactions).where(and(eq(accountingTransactions.id, numId), eq(accountingTransactions.institutionId, targetNumId)));
          } else {
            await db.delete(accountingTransactions).where(eq(accountingTransactions.id, numId));
          }
        } else {
          if (targetNumId !== null) {
            await db.delete(accountingTransactions).where(and(strTxMatch, eq(accountingTransactions.institutionId, targetNumId)));
          } else {
            await db.delete(accountingTransactions).where(strTxMatch);
          }
        }
      });
      return { success: true };
    } catch (err) {
      await handleSqlWriteErrorWithRollback('finance.transactions.delete', err, async () => {
        memoryTransactions = prevTransactions;
        await persistCollectionAsync('transactions', memoryTransactions);
      });
      return { success: true };
    }
  });
}

export function getMemoryTransactionsSnapshot(): any[] {
  return [...memoryTransactions];
}

export async function replaceMemoryTransactionsSnapshot(next: any[]): Promise<void> {
  memoryTransactions = Array.isArray(next) ? [...next] : [];
  await persistCollectionAsync('transactions', memoryTransactions);
}

