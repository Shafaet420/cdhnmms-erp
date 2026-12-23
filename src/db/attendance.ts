import { db, isSqlAvailable, isSqlConfigured, withDbRetry, withSqlWrite, withSequenceHeal, handleSqlWriteError } from './index.ts';
import { attendanceRecords } from './schema.ts';
import { and, eq, inArray, or } from 'drizzle-orm';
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
    const personType = String(newRec.person_type || 'student').toLowerCase();
    let sqlSavedRow: any = null;

    if (isSqlConfigured && db) {
      try {
        const result = await withSqlWrite(() =>
          withSequenceHeal('attendance_records', async () => {
            const candidates = await db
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
            const existing = candidates.find((row: any) => {
              if (row.recordId === recordId) return true;
              const rowType = String((row.metaPayload as any)?.person_type || 'student').toLowerCase();
              return rowType === personType;
            });
            if (existing) {
              return await db
                .update(attendanceRecords)
                .set({
                  status: newRec.status,
                  remarks: newRec.remarks,
                  metaPayload: newRec.metaPayload,
                })
                .where(eq(attendanceRecords.id, existing.id))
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
          })
        );
        sqlSavedRow = result[0] || null;
      } catch (err) {
        handleSqlWriteError('attendance.create', err);
      }
    }

    const existingIdx = memoryAttendance.findIndex((a) => {
      const sameInst = (a.institution_id || 'inst-001') === instStringId || a.institutionId === instNumericId;
      if (!sameInst) return false;
      if (a.id === recordId || a.recordId === recordId) return true;
      const aType = String(a.person_type || a.metaPayload?.person_type || 'student').toLowerCase();
      return (a.person_id || a.studentId || a.student_id) === studentId && a.date === dateStr && aType === personType;
    });
    if (existingIdx >= 0) {
      memoryAttendance[existingIdx] = { ...memoryAttendance[existingIdx], ...newRec, id: memoryAttendance[existingIdx].id };
    } else {
      memoryAttendance.unshift(newRec);
    }
    await persistCollectionAsync('attendance', memoryAttendance);

    return sqlSavedRow || newRec;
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
    // Deduplicate incoming batch (last-write-wins per person+type+date) to avoid duplicate inserts
    const rawEnriched = dataArray.map((item) => normalizeAttendanceRow(item, defaultStringId, defaultNumId));
    const dedupMap = new Map<string, any>();
    for (const row of rawEnriched) {
      const pType = String(row.person_type || 'student').toLowerCase();
      const key = `${pType}|${row.person_id || row.studentId}|${row.date}`;
      dedupMap.set(key, row);
    }
    const enrichedData = Array.from(dedupMap.values());

    const results: any[] = [];
    if (isSqlConfigured && db) {
      try {
        const txResults = await withSqlWrite(() =>
          withSequenceHeal('attendance_records', () =>
            db.transaction(async (tx: any) => {
              const uniqueDates = Array.from(new Set(enrichedData.map((d) => String(d.date)).filter(Boolean)));
              const uniqueRecordIds = Array.from(
                new Set(enrichedData.map((d) => String(d.id || d.recordId)).filter(Boolean))
              );

              const matchParts: any[] = [];
              if (uniqueDates.length > 0) matchParts.push(inArray(attendanceRecords.date, uniqueDates));
              if (uniqueRecordIds.length > 0) matchParts.push(inArray(attendanceRecords.recordId, uniqueRecordIds));

              const existingRows =
                matchParts.length > 0
                  ? await tx
                      .select()
                      .from(attendanceRecords)
                      .where(
                        and(
                          eq(attendanceRecords.institutionId, defaultNumId),
                          matchParts.length === 1 ? matchParts[0] : or(...matchParts)
                        )
                      )
                  : [];

              const byRecordId = new Map<string, any>();
              const byPersonDate = new Map<string, any>();
              for (const row of existingRows) {
                if (row.recordId) byRecordId.set(String(row.recordId), row);
                const rType = String((row.metaPayload as any)?.person_type || 'student').toLowerCase();
                byPersonDate.set(`${rType}|${row.studentId}|${row.date}`, row);
              }

              const savedRows: any[] = [];
              const toInsert: any[] = [];
              const matchedExistingIds = new Set<number>();

              for (const data of enrichedData) {
                const recordId = String(data.id || data.recordId);
                const studentId = String(data.person_id || data.studentId || 'unknown');
                const personType = String(data.person_type || 'student').toLowerCase();
                const dateStr = data.date;

                const existing =
                  byRecordId.get(recordId) || byPersonDate.get(`${personType}|${studentId}|${dateStr}`);

                if (existing && !matchedExistingIds.has(existing.id)) {
                  matchedExistingIds.add(existing.id);
                  const updatedRows = await tx
                    .update(attendanceRecords)
                    .set({
                      status: data.status || 'present',
                      remarks: data.remarks || '',
                      metaPayload: data.metaPayload,
                    })
                    .where(eq(attendanceRecords.id, existing.id))
                    .returning();
                  if (updatedRows[0]) savedRows.push(updatedRows[0]);
                } else if (!existing) {
                  toInsert.push({
                    institutionId: defaultNumId,
                    recordId,
                    studentId,
                    date: dateStr,
                    status: data.status || 'present',
                    remarks: data.remarks || '',
                    metaPayload: data.metaPayload,
                  });
                }
              }

              const CHUNK_SIZE = 50;
              for (let i = 0; i < toInsert.length; i += CHUNK_SIZE) {
                const chunk = toInsert.slice(i, i + CHUNK_SIZE);
                const insertedRows = await tx.insert(attendanceRecords).values(chunk).returning();
                savedRows.push(...insertedRows);
              }

              return savedRows;
            })
          )
        );
        results.push(...txResults);
      } catch (err) {
        handleSqlWriteError('attendance.bulkCreate', err);
      }
    }

    const incomingKeys = new Set(
      enrichedData.map(
        (a) =>
          `${defaultStringId}|${String(a.person_type || 'student').toLowerCase()}|${a.person_id || a.studentId}|${a.date}`
      )
    );
    const incomingIds = new Set(enrichedData.map((a) => String(a.id)));
    const filteredExisting = memoryAttendance.filter((a) => {
      const aInst = a.institution_id || 'inst-001';
      if (aInst !== defaultStringId && a.institutionId !== defaultNumId) return true;
      const aType = String(a.person_type || a.metaPayload?.person_type || 'student').toLowerCase();
      return (
        !incomingIds.has(String(a.id)) &&
        !incomingKeys.has(`${defaultStringId}|${aType}|${a.person_id || a.studentId || a.student_id}|${a.date}`)
      );
    });
    memoryAttendance = [...enrichedData, ...filteredExisting];
    await persistCollectionAsync('attendance', memoryAttendance);

    return results.length > 0 ? results : enrichedData;
  });
}

export async function deleteAttendanceRecord(recordId: string, tenantId: string | number): Promise<boolean> {
  const targetNumId = await resolveInstitutionNumericId(tenantId);
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return withKeyLock(`attendance:${targetStringId}`, async () => {
    let sqlDeleted = false;
    if (isSqlConfigured && db) {
      try {
        const res = await withSqlWrite(async () => {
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
        sqlDeleted = res.length > 0;
      } catch (err) {
        handleSqlWriteError('attendance.delete', err);
      }
    }

    const beforeLen = memoryAttendance.length;
    memoryAttendance = memoryAttendance.filter((a) => {
      const sameTenant = (a.institution_id || 'inst-001') === targetStringId || a.institutionId === targetNumId;
      if (!sameTenant) return true;
      return String(a.id) !== String(recordId) && String(a.recordId || '') !== String(recordId);
    });
    const memDeleted = memoryAttendance.length < beforeLen;
    if (memDeleted) {
      await persistCollectionAsync('attendance', memoryAttendance);
    }

    return sqlDeleted || memDeleted;
  });
}

export function getMemoryAttendanceSnapshot(): any[] {
  return [...memoryAttendance];
}

export async function replaceMemoryAttendanceSnapshot(next: any[]): Promise<void> {
  memoryAttendance = Array.isArray(next) ? [...next] : [];
  await persistCollectionAsync('attendance', memoryAttendance);
}

