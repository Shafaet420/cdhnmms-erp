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
import { websiteEvents } from '../schema.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
import { withKeyLock } from '../../server/concurrencyLock.ts';
import { cmsMemory, normalizeEventRow, savePersistedCMSEventsAsync } from './cmsStoreAndNormalizers.ts';

export async function getEvents(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return cmsMemory.events
        .filter((e) => (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId)
        .map(normalizeEventRow);
    }
    return cmsMemory.events.map(normalizeEventRow);
  }
  try {
    const res: any[] = await withDbRetry(async () => {
      const query = db.select().from(websiteEvents).orderBy(desc(websiteEvents.eventDate));
      if (targetNumId !== null) {
        return await query.where(eq(websiteEvents.institutionId, targetNumId));
      }
      return await query;
    });
    return res.map(normalizeEventRow);
  } catch {
    if (targetStringId) {
      return cmsMemory.events
        .filter((e) => (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId)
        .map(normalizeEventRow);
    }
    return cmsMemory.events.map(normalizeEventRow);
  }
}

export async function createEvent(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  return withKeyLock(`cms:events:${instStringId}`, async () => {
    const newE = normalizeEventRow({
      ...data,
      id: data.id || `evt-${Date.now()}`,
      institution_id: instStringId,
      institutionId: instNumericId,
      title: data.title,
      description: data.description || data.content || data.summary,
      event_date: data.event_date || data.eventDate || data.date || new Date().toISOString().split('T')[0],
      location: data.location,
    });

    const prevEvents = [...cmsMemory.events];
    const existingIdx = cmsMemory.events.findIndex(
      (e) => String(e.id) === String(newE.id) && (e.institution_id || 'inst-001') === instStringId
    );
    if (existingIdx >= 0) {
      cmsMemory.events[existingIdx] = { ...cmsMemory.events[existingIdx], ...newE };
    } else {
      cmsMemory.events.unshift(newE);
    }
    await savePersistedCMSEventsAsync();

    if (!isSqlConfigured || !db) {
      return newE;
    }
    try {
      const result = await withSqlWrite(() =>
        withSequenceHeal('website_events', async () => {
          const existingSql = await db
            .select({ id: websiteEvents.id })
            .from(websiteEvents)
            .where(
              and(
                eq(websiteEvents.institutionId, instNumericId),
                sql`${websiteEvents.metaPayload}->>'id' = ${String(newE.id)}`
              )
            );

          if (existingSql.length > 0) {
            return await db
              .update(websiteEvents)
              .set({
                title: newE.title,
                description: newE.description,
                eventDate: new Date(newE.event_date || Date.now()),
                location: newE.location,
                metaPayload: newE,
              })
              .where(eq(websiteEvents.id, existingSql[0].id))
              .returning();
          }

          return await db
            .insert(websiteEvents)
            .values({
              institutionId: instNumericId,
              title: newE.title,
              description: newE.description,
              eventDate: new Date(newE.event_date || Date.now()),
              location: newE.location,
              metaPayload: newE,
            })
            .returning();
        })
      );
      return normalizeEventRow(result[0] || newE);
    } catch (err) {
      await handleSqlWriteErrorWithRollback('cms.events.create', err, async () => {
        cmsMemory.events = prevEvents;
        await savePersistedCMSEventsAsync();
      });
      return newE;
    }
  });
}

export async function updateEventDb(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(`cms:events:${targetStringId || 'global'}`, async () => {
    const {
      institution_id: _ignoredInstStr,
      institutionId: _ignoredInstNum,
      metaPayload: _ignoredMeta,
      ...safeData
    } = data || {};
    const prevEvents = [...cmsMemory.events];
    let updatedRecord: any = null;
    let foundInMemory = false;
    cmsMemory.events = cmsMemory.events.map((e) => {
      const isMatch = String(e.id) === String(id) || String((e as any).metaPayload?.id || '') === String(id);
      const isSameTenant =
        !targetStringId || (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId;
      if (isMatch && isSameTenant) {
        foundInMemory = true;
        updatedRecord = normalizeEventRow({
          ...e,
          ...safeData,
          id: e.id,
          institution_id: targetStringId || e.institution_id || 'inst-001',
          institutionId: targetNumId ?? e.institutionId ?? 1,
        });
        return updatedRecord;
      }
      return e;
    });

    if (foundInMemory) {
      await savePersistedCMSEventsAsync();
    }

    if (!isSqlConfigured || !db) return foundInMemory ? updatedRecord : null;
    try {
      return await withSqlWrite(() =>
        withSequenceHeal('website_events', async () => {
          const numId = Number(id);
          let existingSqlRow: any = null;
          if (!isNaN(numId) && Number.isInteger(numId)) {
            const cond =
              targetNumId !== null
                ? and(eq(websiteEvents.id, numId), eq(websiteEvents.institutionId, targetNumId))
                : eq(websiteEvents.id, numId);
            const rows = await db.select().from(websiteEvents).where(cond);
            existingSqlRow = rows[0] || null;
          }
          if (!existingSqlRow) {
            const idMatch = sql`${websiteEvents.metaPayload}->>'id' = ${String(id)}`;
            const cond = targetNumId !== null ? and(idMatch, eq(websiteEvents.institutionId, targetNumId)) : idMatch;
            const rows = await db.select().from(websiteEvents).where(cond);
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
                .insert(websiteEvents)
                .values({
                  institutionId: fallbackInstNum,
                  title: updatedRecord.title,
                  description: updatedRecord.content || updatedRecord.description,
                  eventDate: new Date(updatedRecord.event_date || updatedRecord.date || Date.now()),
                  location: updatedRecord.location,
                  metaPayload: updatedRecord,
                })
                .returning();
              return updatedRecord;
            }
            return null;
          }

          const existingNormalized = normalizeEventRow(existingSqlRow);
          const mergedRecord = normalizeEventRow({
            ...existingNormalized,
            ...safeData,
            id: existingNormalized.id || String(existingSqlRow.id),
            institution_id: targetStringId || existingNormalized.institution_id || 'inst-001',
            institutionId: targetNumId ?? existingSqlRow.institutionId ?? 1,
          });
          const parsedEventDate = new Date(mergedRecord.event_date || mergedRecord.date || Date.now());
          const setPayload = {
            title: mergedRecord.title,
            description: mergedRecord.content || mergedRecord.description,
            eventDate: Number.isNaN(parsedEventDate.getTime()) ? new Date() : parsedEventDate,
            location: mergedRecord.location,
            metaPayload: mergedRecord,
            updatedAt: new Date(),
          };
          await db.update(websiteEvents).set(setPayload).where(eq(websiteEvents.id, existingSqlRow.id));
          if (!foundInMemory) {
            cmsMemory.events.unshift(mergedRecord);
            await savePersistedCMSEventsAsync();
          }
          return mergedRecord;
        })
      );
    } catch (err) {
      await handleSqlWriteErrorWithRollback('cms.events.update', err, async () => {
        if (foundInMemory) {
          cmsMemory.events = prevEvents;
          await savePersistedCMSEventsAsync();
        }
      });
      return foundInMemory ? updatedRecord : null;
    }
  });
}

export async function deleteEvent(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(`cms:events:${targetStringId || 'global'}`, async () => {
    const prevEvents = [...cmsMemory.events];
    cmsMemory.events = cmsMemory.events.filter((e) => {
      const isMatch = e.id === id || String(e.id) === String(id);
      if (!isMatch) return true;
      if (targetStringId && (e.institution_id || 'inst-001') !== targetStringId && e.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await savePersistedCMSEventsAsync();

    if (!isSqlConfigured || !db) {
      return { success: true };
    }
    try {
      return await withSqlWrite(async () => {
        const numId = Number(id);
        if (!isNaN(numId)) {
          const cond =
            targetNumId !== null
              ? and(eq(websiteEvents.id, numId), eq(websiteEvents.institutionId, targetNumId))
              : eq(websiteEvents.id, numId);
          const result = await db.delete(websiteEvents).where(cond).returning();
          return result[0] || { success: true };
        } else {
          const cond =
            targetNumId !== null
              ? and(sql`${websiteEvents.metaPayload}->>'id' = ${String(id)}`, eq(websiteEvents.institutionId, targetNumId))
              : sql`${websiteEvents.metaPayload}->>'id' = ${String(id)}`;
          const result = await db.delete(websiteEvents).where(cond).returning();
          return result[0] || { success: true };
        }
      });
    } catch (err) {
      await handleSqlWriteErrorWithRollback('cms.events.delete', err, async () => {
        cmsMemory.events = prevEvents;
        await savePersistedCMSEventsAsync();
      });
      return { success: true };
    }
  });
}
