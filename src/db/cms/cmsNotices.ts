import { and, eq, desc, sql } from 'drizzle-orm';
import {
  db,
  isSqlAvailable,
  isSqlConfigured,
  withDbRetry,
  withSqlWrite,
  withSequenceHeal,
  handleSqlWriteErrorWithRollback,
} from '../index.ts';
import { websiteNotices } from '../schema.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { withKeyLock } from '../../server/concurrencyLock.ts';
import { cmsMemory, normalizeNoticeRow, savePersistedCMSNoticesAsync } from './cmsStoreAndNormalizers.ts';

export async function getNotices(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return cmsMemory.notices
        .filter((n) => (n.institution_id || 'inst-001') === targetStringId || n.institutionId === targetNumId)
        .map(normalizeNoticeRow);
    }
    return cmsMemory.notices.map(normalizeNoticeRow);
  }
  try {
    const res: any[] = await withDbRetry(async () => {
      const query = db.select().from(websiteNotices).orderBy(desc(websiteNotices.publishDate));
      if (targetNumId !== null) {
        return await query.where(eq(websiteNotices.institutionId, targetNumId));
      }
      return await query;
    });
    return res.map(normalizeNoticeRow);
  } catch {
    if (targetStringId) {
      return cmsMemory.notices
        .filter((n) => (n.institution_id || 'inst-001') === targetStringId || n.institutionId === targetNumId)
        .map(normalizeNoticeRow);
    }
    return cmsMemory.notices.map(normalizeNoticeRow);
  }
}

export async function createNotice(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  return withKeyLock(`cms:notices:${instStringId}`, async () => {
    const newN = normalizeNoticeRow({
      ...data,
      id: data.id || `not-${Date.now()}`,
      institution_id: instStringId,
      institutionId: instNumericId,
      title: data.title || data.title_bn,
      content: data.content || data.content_bn,
      category: data.category || 'General',
      publish_date: data.publish_date || new Date().toISOString().split('T')[0],
    });

    const prevNotices = [...cmsMemory.notices];
    const existingIdx = cmsMemory.notices.findIndex(
      (n) => String(n.id) === String(newN.id) && (n.institution_id || 'inst-001') === instStringId
    );
    if (existingIdx >= 0) {
      cmsMemory.notices[existingIdx] = { ...cmsMemory.notices[existingIdx], ...newN };
    } else {
      cmsMemory.notices.unshift(newN);
    }
    await savePersistedCMSNoticesAsync();

    if (!isSqlConfigured || !db) {
      return newN;
    }
    try {
      const result = await withSqlWrite(() =>
        withSequenceHeal('website_notices', async () => {
          const existingSql = await db
            .select({ id: websiteNotices.id })
            .from(websiteNotices)
            .where(
              and(
                eq(websiteNotices.institutionId, instNumericId),
                sql`${websiteNotices.metaPayload}->>'id' = ${String(newN.id)}`
              )
            );

          if (existingSql.length > 0) {
            return await db
              .update(websiteNotices)
              .set({
                title: newN.title,
                content: newN.content,
                category: newN.category || 'General',
                metaPayload: newN,
              })
              .where(eq(websiteNotices.id, existingSql[0].id))
              .returning();
          }

          return await db
            .insert(websiteNotices)
            .values({
              institutionId: instNumericId,
              title: newN.title,
              content: newN.content,
              category: newN.category || 'General',
              metaPayload: newN,
            })
            .returning();
        })
      );
      return normalizeNoticeRow(result[0] || newN);
    } catch (err) {
      await handleSqlWriteErrorWithRollback('cms.notices.create', err, async () => {
        cmsMemory.notices = prevNotices;
        await savePersistedCMSNoticesAsync();
      });
      return newN;
    }
  });
}

export async function updateNoticeDb(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(`cms:notices:${targetStringId || 'global'}`, async () => {
    const {
      institution_id: _ignoredInstStr,
      institutionId: _ignoredInstNum,
      metaPayload: _ignoredMeta,
      ...safeData
    } = data || {};
    const prevNotices = [...cmsMemory.notices];
    let updatedRecord: any = null;
    let foundInMemory = false;
    cmsMemory.notices = cmsMemory.notices.map((n) => {
      const isMatch = String(n.id) === String(id) || String((n as any).metaPayload?.id || '') === String(id);
      const isSameTenant =
        !targetStringId || (n.institution_id || 'inst-001') === targetStringId || n.institutionId === targetNumId;
      if (isMatch && isSameTenant) {
        foundInMemory = true;
        updatedRecord = normalizeNoticeRow({
          ...n,
          ...safeData,
          id: n.id,
          institution_id: targetStringId || n.institution_id || 'inst-001',
          institutionId: targetNumId ?? n.institutionId ?? 1,
        });
        return updatedRecord;
      }
      return n;
    });

    if (foundInMemory) {
      await savePersistedCMSNoticesAsync();
    }

    if (!isSqlConfigured || !db) return foundInMemory ? updatedRecord : null;
    try {
      return await withSqlWrite(() =>
        withSequenceHeal('website_notices', async () => {
          const numId = Number(id);
          let existingSqlRow: any = null;
          if (!isNaN(numId) && Number.isInteger(numId)) {
            const cond =
              targetNumId !== null
                ? and(eq(websiteNotices.id, numId), eq(websiteNotices.institutionId, targetNumId))
                : eq(websiteNotices.id, numId);
            const rows = await db.select().from(websiteNotices).where(cond);
            existingSqlRow = rows[0] || null;
          }
          if (!existingSqlRow) {
            const idMatch = sql`${websiteNotices.metaPayload}->>'id' = ${String(id)}`;
            const cond = targetNumId !== null ? and(idMatch, eq(websiteNotices.institutionId, targetNumId)) : idMatch;
            const rows = await db.select().from(websiteNotices).where(cond);
            existingSqlRow = rows[0] || null;
          }
          if (!existingSqlRow) {
            if (foundInMemory && updatedRecord) {
              const fallbackInstNum =
                targetNumId ??
                (await resolveInstitutionNumericId(
                  updatedRecord.institution_id || updatedRecord.institutionId || 'inst-001'
                ));
              await db
                .insert(websiteNotices)
                .values({
                  institutionId: fallbackInstNum,
                  title: updatedRecord.title_bn || updatedRecord.title,
                  content: updatedRecord.content_bn || updatedRecord.content,
                  category: updatedRecord.category || 'General',
                  metaPayload: updatedRecord,
                })
                .returning();
              return updatedRecord;
            }
            return null;
          }

          const existingNormalized = normalizeNoticeRow(existingSqlRow);
          const mergedRecord = normalizeNoticeRow({
            ...existingNormalized,
            ...safeData,
            id: existingNormalized.id || String(existingSqlRow.id),
            institution_id: targetStringId || existingNormalized.institution_id || 'inst-001',
            institutionId: targetNumId ?? existingSqlRow.institutionId ?? 1,
          });
          const setPayload = {
            title: mergedRecord.title_bn || mergedRecord.title,
            content: mergedRecord.content_bn || mergedRecord.content,
            category: mergedRecord.category,
            metaPayload: mergedRecord,
            updatedAt: new Date(),
          };
          await db.update(websiteNotices).set(setPayload).where(eq(websiteNotices.id, existingSqlRow.id));
          if (!foundInMemory) {
            cmsMemory.notices.unshift(mergedRecord);
            await savePersistedCMSNoticesAsync();
          }
          return mergedRecord;
        })
      );
    } catch (err) {
      await handleSqlWriteErrorWithRollback('cms.notices.update', err, async () => {
        if (foundInMemory) {
          cmsMemory.notices = prevNotices;
          await savePersistedCMSNoticesAsync();
        }
      });
      return foundInMemory ? updatedRecord : null;
    }
  });
}

export async function deleteNotice(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(`cms:notices:${targetStringId || 'global'}`, async () => {
    const prevNotices = [...cmsMemory.notices];
    cmsMemory.notices = cmsMemory.notices.filter((n) => {
      const isMatch = n.id === id || String(n.id) === String(id);
      if (!isMatch) return true;
      if (targetStringId && (n.institution_id || 'inst-001') !== targetStringId && n.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await savePersistedCMSNoticesAsync();

    if (!isSqlConfigured || !db) {
      return { success: true };
    }
    try {
      return await withSqlWrite(async () => {
        const numId = Number(id);
        if (!isNaN(numId)) {
          const cond =
            targetNumId !== null
              ? and(eq(websiteNotices.id, numId), eq(websiteNotices.institutionId, targetNumId))
              : eq(websiteNotices.id, numId);
          const result = await db.delete(websiteNotices).where(cond).returning();
          return result[0] || { success: true };
        } else {
          const cond =
            targetNumId !== null
              ? and(sql`${websiteNotices.metaPayload}->>'id' = ${String(id)}`, eq(websiteNotices.institutionId, targetNumId))
              : sql`${websiteNotices.metaPayload}->>'id' = ${String(id)}`;
          const result = await db.delete(websiteNotices).where(cond).returning();
          return result[0] || { success: true };
        }
      });
    } catch (err) {
      await handleSqlWriteErrorWithRollback('cms.notices.delete', err, async () => {
        cmsMemory.notices = prevNotices;
        await savePersistedCMSNoticesAsync();
      });
      return { success: true };
    }
  });
}
