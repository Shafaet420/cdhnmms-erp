import { and, eq, desc, sql } from 'drizzle-orm';
import { db, isSqlAvailable, withDbRetry } from '../index.ts';
import { websiteEvents } from '../schema.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from '../tenant.ts';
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
      return cmsMemory.events.filter(e => (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId).map(normalizeEventRow);
    }
    return cmsMemory.events.map(normalizeEventRow);
  }
  try {
    const res: any[] = await withDbRetry(async () => {
      let query = db.select().from(websiteEvents).orderBy(desc(websiteEvents.eventDate));
      if (targetNumId !== null) {
        return await query.where(eq(websiteEvents.institutionId, targetNumId));
      }
      return await query;
    });
    return res.map(normalizeEventRow);
  } catch {
    if (targetStringId) {
      return cmsMemory.events.filter(e => (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId).map(normalizeEventRow);
    }
    return cmsMemory.events.map(normalizeEventRow);
  }
}

export async function createEvent(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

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

  const existingIdx = cmsMemory.events.findIndex(
    e => String(e.id) === String(newE.id) && (e.institution_id || 'inst-001') === instStringId
  );
  if (existingIdx >= 0) {
    cmsMemory.events[existingIdx] = { ...cmsMemory.events[existingIdx], ...newE };
  } else {
    cmsMemory.events.unshift(newE);
  }
  await savePersistedCMSEventsAsync();

  if (!isSqlAvailable()) {
    return newE;
  }
  try {
    const result = await withDbRetry(async () => {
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

      return await db.insert(websiteEvents)
        .values({
          institutionId: instNumericId,
          title: newE.title,
          description: newE.description,
          eventDate: new Date(newE.event_date || Date.now()),
          location: newE.location,
          metaPayload: newE,
        })
        .returning();
    });
    return normalizeEventRow(result[0]);
  } catch {
    return newE;
  }
}

export async function updateEventDb(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  const { institution_id: _ignoredInstStr, institutionId: _ignoredInstNum, ...safeData } = data || {};
  let updatedRecord = safeData;
  let foundInMemory = false;
  cmsMemory.events = cmsMemory.events.map(e => {
    const isMatch = String(e.id) === String(id);
    const isSameTenant = !targetStringId || (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId;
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

  if (!foundInMemory) {
    return await createEvent({
      ...safeData,
      id: safeData.id || id,
      institution_id: targetStringId || 'inst-001',
    });
  }
  await savePersistedCMSEventsAsync();

  if (!isSqlAvailable()) return updatedRecord;
  try {
    await withDbRetry(async () => {
      const numId = Number(id);
      const setPayload = {
        title: updatedRecord.title,
        description: updatedRecord.content || updatedRecord.description,
        location: updatedRecord.location,
        metaPayload: updatedRecord,
      };
      if (!isNaN(numId)) {
        const cond = targetNumId !== null ? and(eq(websiteEvents.id, numId), eq(websiteEvents.institutionId, targetNumId)) : eq(websiteEvents.id, numId);
        await db.update(websiteEvents).set(setPayload).where(cond);
      } else {
        const cond = targetNumId !== null
          ? and(sql`${websiteEvents.metaPayload}->>'id' = ${String(id)}`, eq(websiteEvents.institutionId, targetNumId))
          : sql`${websiteEvents.metaPayload}->>'id' = ${String(id)}`;
        await db.update(websiteEvents).set(setPayload).where(cond);
      }
    });
    return updatedRecord;
  } catch {
    return updatedRecord;
  }
}

export async function deleteEvent(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  cmsMemory.events = cmsMemory.events.filter(e => {
    const isMatch = e.id === id || String(e.id) === String(id);
    if (!isMatch) return true;
    if (targetStringId && (e.institution_id || 'inst-001') !== targetStringId && e.institutionId !== targetNumId) {
      return true;
    }
    return false;
  });
  await savePersistedCMSEventsAsync();

  if (!isSqlAvailable()) {
    return { success: true };
  }
  try {
    return await withDbRetry(async () => {
      const numId = Number(id);
      if (!isNaN(numId)) {
        const cond = targetNumId !== null ? and(eq(websiteEvents.id, numId), eq(websiteEvents.institutionId, targetNumId)) : eq(websiteEvents.id, numId);
        const result = await db.delete(websiteEvents).where(cond).returning();
        return result[0];
      } else {
        const cond = targetNumId !== null
          ? and(sql`${websiteEvents.metaPayload}->>'id' = ${String(id)}`, eq(websiteEvents.institutionId, targetNumId))
          : sql`${websiteEvents.metaPayload}->>'id' = ${String(id)}`;
        const result = await db.delete(websiteEvents).where(cond).returning();
        return result[0] || { success: true };
      }
    });
  } catch {
    return { success: true };
  }
}
