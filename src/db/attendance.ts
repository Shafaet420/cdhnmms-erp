import { db, isSqlAvailable, withDbRetry } from './index.ts';
import { attendanceRecords } from './schema.ts';
import { and, eq, or } from 'drizzle-orm';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';

let memoryAttendance: any[] = loadCollectionSync('attendance', []);

export interface AttendanceQueryFilters {
  month?: string; // YYYY-MM
  date?: string; // YYYY-MM-DD
  person_type?: string; // student | teacher | staff
}

function normalizeAttendanceRow(raw: any, instStringId: string, instNumericId: number) {
  const base = raw?.metaPayload && typeof raw.metaPayload === 'object' ? { ...raw.metaPayload, ...raw } : { ...raw };
  delete base.metaPayload;

  const recordId = String(
    base.id || base.recordId || base.record_id || `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
  );
  const personId = String(
    base.person_id ||
      base.student_id ||
      base.teacher_id ||
      base.employee_id ||
      base.staff_id ||
      base.studentId ||
      'unknown'
  );
  const dateStr =
    typeof base.date === 'string'
      ? base.date.slice(0, 10)
      : base.date
      ? new Date(base.date).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];

  const cleanMeta = {
    ...base,
    id: recordId,
    recordId,
    person_id: personId,
    studentId: personId,
    person_type: base.person_type || 'student',
    date: dateStr,
    status: base.status || 'present',
    remarks: base.remarks || '',
    institution_id: instStringId,
    institutionId: instNumericId,
  };

  return {
    ...cleanMeta,
    metaPayload: cleanMeta,
  };
}

function applyAttendanceFilters(list: any[], filters?: AttendanceQueryFilters): any[] {
  if (!filters) return list;
  const { month, date, person_type } = filters;
  if (!month && !date && !person_type) return list;
  return list.filter((row: any) => {
    const meta = row?.metaPayload || {};
    const rowDate = String(row?.date || meta.date || '');
    const rowType = String(row?.person_type || meta.person_type || 'student').toLowerCase();
    if (date && rowDate !== date) return false;
    if (month && !rowDate.startsWith(month)) return false;
    if (person_type && rowType !== person_type.toLowerCase()) return false;
    return true;
  });
}

export async function createAttendanceRecord(data: any, authorizedTenantId?: string | number) {
  const instNumericId = await resolveInstitutionNumericId(
    authorizedTenantId ?? data.institution_id ?? data.institutionId
  );
  const instStringId = resolveInstitutionStringId(instNumericId);

  return withKeyLock(`attendance:${instStringId}`, async () => {
    const newRec = normalizeAttendanceRow(data, instStringId, instNumericId);
    const { id: recordId, studentId, date: dateStr } = newRec;

    const existingIdx = memoryAttendance.findIndex(
      (a) =>
        ((a.institution_id || 'inst-001') === instStringId || a.institutionId === instNumericId) &&
        (a.id === recordId ||
          a.recordId === recordId ||
          ((a.person_id || a.studentId || a.student_id) === studentId && a.date === dateStr))
    );
    if (existingIdx >= 0) {
      memoryAttendance[existingIdx] = { ...memoryAttendance[existingIdx], ...newRec, id: memoryAttendance[existingIdx].id };
    } else {
      memoryAttendance.unshift(newRec);
    }
    await persistCollectionAsync('attendance', memoryAttendance);

    if (!isSqlAvailable()) {
      return newRec;
    }

    try {
      const result = await withDbRetry(async () => {
        const existing = await db
          .select()
          .from(attendanceRecords)
          .where(
            and(
              eq(attendanceRecords.institutionId, instNumericId),
              or(
                eq(attendanceRecords.recordId, recordId),
                and(eq(attendanceRecords.studentId, studentId), eq(attendanceRecords.date, dateStr))
              )
            )
          );
        if (existing.length > 0) {
          return await db
            .update(attendanceRecords)
            .set({
              status: newRec.status,
              remarks: newRec.remarks,
              metaPayload: newRec.metaPayload,
            })
            .where(eq(attendanceRecords.id, existing[0].id))
            .returning();
        }
        return await db
          .insert(attendanceRecords)
          .values({
            institutionId: instNumericId,
            recordId,
            studentId,
            date: dateStr,
            status: newRec.status,
            remarks: newRec.remarks,
            metaPayload: newRec.metaPayload,
          })
          .returning();
      });
      return result[0] || newRec;
    } catch {
      return newRec;
    }
  });
}

export async function getAttendanceRecords(tenantId?: string | number, filters?: AttendanceQueryFilters) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    const scoped = targetStringId
      ? memoryAttendance.filter(
          (a) => (a.institution_id || 'inst-001') === targetStringId || a.institutionId === targetNumId
        )
      : memoryAttendance;
    return applyAttendanceFilters(scoped, filters);
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      const query = db.select().from(attendanceRecords);
      if (targetNumId !== null) {
        return await query.where(eq(attendanceRecords.institutionId, targetNumId));
      }
      return await query;
    });

    return applyAttendanceFilters(res, filters);
  } catch {
    const scoped = targetStringId
      ? memoryAttendance.filter(
          (a) => (a.institution_id || 'inst-001') === targetStringId || a.institutionId === targetNumId
        )
      : memoryAttendance;
    return applyAttendanceFilters(scoped, filters);
  }
}

/**
 * Atomically saves a batch of attendance records strictly pinned to the caller's authorized tenantId.
 * Item-level institution_id fields are NEVER trusted to prevent cross-tenant write injection.
 */
export async function createBulkAttendanceRecords(dataArray: any[], tenantId: string | number) {
  if (!Array.isArray(dataArray) || dataArray.length === 0) return [];
  const defaultNumId = await resolveInstitutionNumericId(tenantId);
  const defaultStringId = resolveInstitutionStringId(defaultNumId);

  return withKeyLock(`attendance:${defaultStringId}`, async () => {
    const enrichedData = dataArray.map((item) => normalizeAttendanceRow(item, defaultStringId, defaultNumId));

    const incomingKeys = new Set(
      enrichedData.map((a) => `${defaultStringId}|${a.person_id || a.studentId}|${a.date}`)
    );
    const incomingIds = new Set(enrichedData.map((a) => String(a.id)));
    const filteredExisting = memoryAttendance.filter((a) => {
      const aInst = a.institution_id || 'inst-001';
      if (aInst !== defaultStringId && a.institutionId !== defaultNumId) return true;
      return (
        !incomingIds.has(String(a.id)) &&
        !incomingKeys.has(`${defaultStringId}|${a.person_id || a.studentId || a.student_id}|${a.date}`)
      );
    });
    memoryAttendance = [...enrichedData, ...filteredExisting];
    await persistCollectionAsync('attendance', memoryAttendance);

    if (!isSqlAvailable()) {
      return enrichedData;
    }

    const results: any[] = [];
    const BATCH_SIZE = 20;

    for (let i = 0; i < enrichedData.length; i += BATCH_SIZE) {
      if (!isSqlAvailable()) break;
      const chunk = enrichedData.slice(i, i + BATCH_SIZE);
      const chunkResults = await Promise.all(
        chunk.map(async (data) => {
          if (!isSqlAvailable()) return null;
          try {
            const recordId = String(data.id || data.recordId);
            const studentId = String(data.person_id || data.studentId || 'unknown');
            const dateStr = data.date;

            const res = await withDbRetry(async () => {
              const existing = await db
                .select()
                .from(attendanceRecords)
                .where(
                  and(
                    eq(attendanceRecords.institutionId, defaultNumId),
                    or(
                      eq(attendanceRecords.recordId, recordId),
                      and(eq(attendanceRecords.studentId, studentId), eq(attendanceRecords.date, dateStr))
                    )
                  )
                );
              if (existing.length > 0) {
                return await db
                  .update(attendanceRecords)
                  .set({
                    status: data.status || 'present',
                    remarks: data.remarks || '',
                    metaPayload: data.metaPayload,
                  })
                  .where(eq(attendanceRecords.id, existing[0].id))
                  .returning();
              }
              return await db
                .insert(attendanceRecords)
                .values({
                  institutionId: defaultNumId,
                  recordId,
                  studentId,
                  date: dateStr,
                  status: data.status || 'present',
                  remarks: data.remarks || '',
                  metaPayload: data.metaPayload,
                })
                .returning();
            });
            return res.length > 0 ? res[0] : null;
          } catch {
            return null;
          }
        })
      );
      for (const item of chunkResults) {
        if (item) results.push(item);
      }
    }
    return results.length > 0 ? results : enrichedData;
  });
}

export async function deleteAttendanceRecord(recordId: string, tenantId: string | number): Promise<boolean> {
  const targetNumId = await resolveInstitutionNumericId(tenantId);
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return withKeyLock(`attendance:${targetStringId}`, async () => {
    const beforeLen = memoryAttendance.length;
    memoryAttendance = memoryAttendance.filter((a) => {
      const sameTenant = (a.institution_id || 'inst-001') === targetStringId || a.institutionId === targetNumId;
      if (!sameTenant) return true;
      return String(a.id) !== String(recordId) && String(a.recordId || '') !== String(recordId);
    });
    let deleted = memoryAttendance.length < beforeLen;
    if (deleted) {
      await persistCollectionAsync('attendance', memoryAttendance);
    }

    if (!isSqlAvailable()) {
      return deleted;
    }

    try {
      const res = await withDbRetry(async () => {
        const numId = Number(recordId);
        const matchCond =
          !isNaN(numId) && Number.isInteger(numId)
            ? or(eq(attendanceRecords.id, numId), eq(attendanceRecords.recordId, String(recordId)))
            : eq(attendanceRecords.recordId, String(recordId));
        return await db
          .delete(attendanceRecords)
          .where(and(eq(attendanceRecords.institutionId, targetNumId), matchCond))
          .returning();
      });
      return deleted || res.length > 0;
    } catch {
      return deleted;
    }
  });
}
