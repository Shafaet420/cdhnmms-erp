import {
  db,
  isSqlAvailable,
  isSqlConfigured,
  withDbRetry,
  withSqlWrite,
  withSequenceHeal,
  handleSqlWriteError,
  handleSqlWriteErrorWithRollback,
  ensureDecimalFinanceColumns,
} from './index.ts';
import { exams, examMarks } from './schema.ts';
import { initialExams, initialMarks } from '../mock/initialData.ts';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';

let memoryExams: any[] = loadCollectionSync('exams', initialExams);
let memoryMarks: any[] = loadCollectionSync('exam_marks', initialMarks);

async function createExamInternal(data: any, instNumericId: number, instStringId: string) {
  const examId = data.id || data.examId || `exam-${Date.now()}`;
  const { metaPayload: _incomingMeta, ...cleanData } = data || {};
  const newExam = {
    ...cleanData,
    id: examId,
    examId,
    institution_id: instStringId,
    institutionId: instNumericId,
    title: cleanData.title || cleanData.title_bn || 'সাময়িক পরীক্ষা',
    term: cleanData.term || cleanData.exam_type || '1st',
    metaPayload: {
      ...cleanData,
      id: examId,
      examId,
      institution_id: instStringId,
      institutionId: instNumericId,
    },
  };
  const prevExams = [...memoryExams];
  const existingIdx = memoryExams.findIndex(
    (e) =>
      (e.id === newExam.id || e.examId === newExam.examId || String(e.id) === String(newExam.id)) &&
      ((e.institution_id || 'inst-001') === instStringId || e.institutionId === instNumericId)
  );
  if (existingIdx >= 0) {
    memoryExams[existingIdx] = { ...memoryExams[existingIdx], ...newExam };
  } else {
    memoryExams.unshift(newExam);
  }
  await persistCollectionAsync('exams', memoryExams);

  if (!isSqlConfigured || !db) {
    return newExam;
  }
  try {
    const result = await withSqlWrite(() =>
      withSequenceHeal('exams', async () => {
        const existing = await db
          .select()
          .from(exams)
          .where(
            and(
              eq(exams.institutionId, instNumericId),
              or(
                eq(exams.examId, String(newExam.examId)),
                sql`${exams.metaPayload}->>'id' = ${String(newExam.id)}`
              )
            )
          );
        if (existing.length > 0) {
          return await db
            .update(exams)
            .set({
              title: newExam.title,
              term: newExam.term,
              status: newExam.status || 'Upcoming',
              metaPayload: newExam.metaPayload,
            })
            .where(eq(exams.id, existing[0].id))
            .returning();
        }
        return await db
          .insert(exams)
          .values({
            institutionId: instNumericId,
            examId: newExam.examId,
            title: newExam.title,
            term: newExam.term,
            status: newExam.status || 'Upcoming',
            metaPayload: newExam.metaPayload,
          })
          .returning();
      })
    );
    return result[0] || newExam;
  } catch (err) {
    await handleSqlWriteErrorWithRollback('exams.create', err, async () => {
      memoryExams = prevExams;
      await persistCollectionAsync('exams', memoryExams);
    });
    return newExam;
  }
}

export async function createExam(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);
  return withKeyLock(`exams:${instStringId}`, () => createExamInternal(data, instNumericId, instStringId));
}

export async function updateExamDb(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;
  const lockKey = `exams:${targetStringId || 'global'}`;

  return withKeyLock(lockKey, async () => {
    const prevExams = [...memoryExams];
    const prevMarks = [...memoryMarks];
    const nextMarkLock: boolean | null =
      typeof data?.status === 'string'
        ? data.status === 'Marks Locked' || data.status === 'Published'
        : null;
    let foundInMemory = false;
    let updatedRecord: any = null;
    let marksUpdatedInMemory = false;
    memoryExams = memoryExams.map((e) => {
      const isMatch = e.id === id || e.examId === id || String(e.id) === String(id);
      const isSameTenant =
        !targetStringId || (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId;
      if (isMatch && isSameTenant) {
        foundInMemory = true;
        const { metaPayload: _existingMeta, ...eWithoutMeta } = e || {};
        const { metaPayload: _incomingMeta, ...dataWithoutMeta } = data || {};
        const mergedMeta: any = { ...(e?.metaPayload || {}), ...eWithoutMeta, ...dataWithoutMeta };
        delete mergedMeta.metaPayload;
        updatedRecord = {
          ...eWithoutMeta,
          ...dataWithoutMeta,
          metaPayload: mergedMeta,
        };
        return updatedRecord;
      }
      return e;
    });
    if (foundInMemory) {
      await persistCollectionAsync('exams', memoryExams);
    }
    if (nextMarkLock !== null) {
      const targetExamKeys = new Set(
        [id, updatedRecord?.examId, updatedRecord?.id, updatedRecord?.metaPayload?.id]
          .filter(Boolean)
          .map(String)
      );
      memoryMarks = memoryMarks.map((m) => {
        const mExam = String(m?.exam_id || m?.examId || m?.metaPayload?.exam_id || '');
        const isSameTenant =
          !targetStringId || (m?.institution_id || 'inst-001') === targetStringId || m?.institutionId === targetNumId;
        if (isSameTenant && targetExamKeys.has(mExam)) {
          marksUpdatedInMemory = true;
          return {
            ...m,
            is_locked: nextMarkLock,
            ...(m?.metaPayload && typeof m.metaPayload === 'object'
              ? { metaPayload: { ...m.metaPayload, is_locked: nextMarkLock } }
              : {}),
          };
        }
        return m;
      });
      if (marksUpdatedInMemory) {
        await persistCollectionAsync('exam_marks', memoryMarks);
      }
    }
    if (!foundInMemory && data?._upsertOnRestore) {
      const cleanData = { ...data };
      delete cleanData._upsertOnRestore;
      const instNum = targetNumId ?? (await resolveInstitutionNumericId(cleanData.institution_id || 'inst-001'));
      const instStr = resolveInstitutionStringId(instNum);
      return await createExamInternal(
        {
          ...cleanData,
          id: cleanData.id || id,
          institution_id: instStr,
        },
        instNum,
        instStr
      );
    }

    if (!isSqlConfigured || !db) {
      return foundInMemory ? updatedRecord : null;
    }
    try {
      const sqlUpdated = await withSqlWrite(() =>
        withSequenceHeal('exams', async () => {
          const numId = Number(id);
          const idMatch = or(eq(exams.examId, id), sql`${exams.metaPayload}->>'id' = ${String(id)}`);
          const cond = !isNaN(numId)
            ? targetNumId !== null
              ? and(eq(exams.id, numId), eq(exams.institutionId, targetNumId))
              : eq(exams.id, numId)
            : targetNumId !== null
            ? and(idMatch, eq(exams.institutionId, targetNumId))
            : idMatch;

          const existingRows = await db.select().from(exams).where(cond);
          if (existingRows.length === 0) {
            // Upsert missing SQL row when present in memory so updates are never memory-only
            if (foundInMemory && updatedRecord) {
              const fallbackInstNum =
                targetNumId ??
                (await resolveInstitutionNumericId(
                  updatedRecord.institution_id || updatedRecord.institutionId || 'inst-001'
                ));
              const fallbackExamId = String(updatedRecord.examId || updatedRecord.id || id);
              const inserted = await db
                .insert(exams)
                .values({
                  institutionId: fallbackInstNum,
                  examId: fallbackExamId,
                  title: updatedRecord.title || updatedRecord.title_bn || 'সাময়িক পরীক্ষা',
                  term: updatedRecord.term || updatedRecord.exam_type || '1st',
                  status: updatedRecord.status || 'Upcoming',
                  metaPayload: updatedRecord.metaPayload || updatedRecord,
                })
                .returning();
              return inserted[0] || updatedRecord;
            }
            return null;
          }

          const baseRow: any = existingRows[0];
          const { metaPayload: _incomingSqlMeta, ...cleanSqlData } = data || {};
          const mergedMeta: any = {
            ...(baseRow.metaPayload || {}),
            ...(updatedRecord?.metaPayload || {}),
            ...cleanSqlData,
            id: baseRow.examId || baseRow.metaPayload?.id || String(baseRow.id),
          };
          delete mergedMeta.metaPayload;
          const updatePayload: any = {
            metaPayload: mergedMeta,
          };
          if (data.title || data.title_bn) updatePayload.title = data.title || data.title_bn;
          if (data.term || data.exam_type) updatePayload.term = data.term || data.exam_type;
          if (data.status) updatePayload.status = data.status;

          const rows = await db.update(exams).set(updatePayload).where(eq(exams.id, baseRow.id)).returning();
          if (nextMarkLock !== null) {
            const sqlExamKeys = Array.from(
              new Set(
                [baseRow.examId, baseRow.metaPayload?.id, String(baseRow.id), id]
                  .filter(Boolean)
                  .map(String)
              )
            );
            if (sqlExamKeys.length > 0) {
              await db
                .update(examMarks)
                .set({
                  metaPayload: sql`jsonb_set(COALESCE(${examMarks.metaPayload}, '{}'::jsonb), '{is_locked}', to_jsonb(${nextMarkLock}::boolean), true)`,
                })
                .where(
                  and(
                    eq(examMarks.institutionId, baseRow.institutionId),
                    inArray(examMarks.examId, sqlExamKeys)
                  )
                );
            }
          }
          return rows[0] || { ...baseRow, ...updatePayload };
        })
      );

      if (!sqlUpdated && !foundInMemory) {
        return null;
      }
      return updatedRecord || sqlUpdated;
    } catch (err) {
      await handleSqlWriteErrorWithRollback('exams.update', err, async () => {
        if (foundInMemory) {
          memoryExams = prevExams;
          await persistCollectionAsync('exams', memoryExams);
        }
        if (marksUpdatedInMemory) {
          memoryMarks = prevMarks;
          await persistCollectionAsync('exam_marks', memoryMarks);
        }
      });
      return foundInMemory ? updatedRecord : null;
    }
  });
}

export async function deleteExamDb(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;
  const lockKey = `exams:${targetStringId || 'global'}`;

  return withKeyLock(lockKey, async () => {
    const prevExams = [...memoryExams];
    const prevMarks = [...memoryMarks];
    memoryExams = memoryExams.filter((e) => {
      const isMatch = e.id === id || e.examId === id || String(e.id) === String(id);
      if (!isMatch) return true;
      if (targetStringId && (e.institution_id || 'inst-001') !== targetStringId && e.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });

    memoryMarks = memoryMarks.filter((m) => {
      const isMatch = m.exam_id === id || m.examId === id;
      if (!isMatch) return true;
      if (targetStringId && (m.institution_id || 'inst-001') !== targetStringId && m.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await Promise.all([
      persistCollectionAsync('exams', memoryExams),
      persistCollectionAsync('exam_marks', memoryMarks),
    ]);

    if (!isSqlConfigured || !db) return { success: true };
    try {
      await withSqlWrite(() =>
        db.transaction(async (tx: any) => {
          const numId = Number(id);
          const idMatch = or(eq(exams.examId, id), sql`${exams.metaPayload}->>'id' = ${String(id)}`);
          if (!isNaN(numId)) {
            const cond =
              targetNumId !== null ? and(eq(exams.id, numId), eq(exams.institutionId, targetNumId)) : eq(exams.id, numId);
            await tx.delete(exams).where(cond);
          } else {
            const cond = targetNumId !== null ? and(idMatch, eq(exams.institutionId, targetNumId)) : idMatch;
            await tx.delete(exams).where(cond);
          }
          const markCond =
            targetNumId !== null
              ? and(eq(examMarks.examId, id), eq(examMarks.institutionId, targetNumId))
              : eq(examMarks.examId, id);
          await tx.delete(examMarks).where(markCond);
        })
      );
      return { success: true };
    } catch (err) {
      await handleSqlWriteErrorWithRollback('exams.delete', err, async () => {
        memoryExams = prevExams;
        memoryMarks = prevMarks;
        await Promise.all([
          persistCollectionAsync('exams', memoryExams),
          persistCollectionAsync('exam_marks', memoryMarks),
        ]);
      });
      return { success: true };
    }
  });
}

export async function getExams(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return memoryExams.filter((e) => (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId);
    }
    return memoryExams;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      const query = db.select().from(exams);
      if (targetNumId !== null) {
        return await query.where(eq(exams.institutionId, targetNumId));
      }
      return await query;
    });

    return res;
  } catch {
    if (targetStringId) {
      return memoryExams.filter((e) => (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId);
    }
    return memoryExams;
  }
}

export async function getExamMarks(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return memoryMarks.filter((m) => (m.institution_id || 'inst-001') === targetStringId || m.institutionId === targetNumId);
    }
    return memoryMarks;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      const query = db.select().from(examMarks);
      if (targetNumId !== null) {
        return await query.where(eq(examMarks.institutionId, targetNumId));
      }
      return await query;
    });

    return res;
  } catch {
    if (targetStringId) {
      return memoryMarks.filter((m) => (m.institution_id || 'inst-001') === targetStringId || m.institutionId === targetNumId);
    }
    return memoryMarks;
  }
}

export async function createExamMarks(dataArray: any[], tenantId?: string | number) {
  if (!Array.isArray(dataArray) || dataArray.length === 0) return [];
  const defaultNumId = await resolveInstitutionNumericId(
    tenantId || dataArray[0]?.institution_id || dataArray[0]?.institutionId
  );
  const defaultStringId = resolveInstitutionStringId(defaultNumId);

  return withKeyLock(`exams:${defaultStringId}`, async () => {
    const tenantCache = new Map<string, number>([[defaultStringId, defaultNumId]]);
    const preparedItems: Array<{
      data: any;
      instNumId: number;
      examId: string;
      studentId: string;
      altStudentId: string;
      subjectId: string;
      marks: number;
    }> = [];

    for (const item of dataArray) {
      const instStr = tenantId ? defaultStringId : item.institution_id || defaultStringId;
      let instNumId = tenantId ? defaultNumId : tenantCache.get(String(instStr));
      if (instNumId === undefined) {
        instNumId = await resolveInstitutionNumericId(instStr);
        tenantCache.set(String(instStr), instNumId);
      }
      const examId = String(item.exam_id || item.examId || 'exam-01');
      const studentId = String(item.student_id || item.studentId || 'unknown');
      const altStudentId =
        item.student_record_id || item.alt_student_id ? String(item.student_record_id || item.alt_student_id) : '';
      const subjectId = String(item.subject_id || item.subjectId || 'unknown');
      const rawMarks = Number(item.obtained_marks ?? item.total_marks ?? item.marks) || 0;
      const marks = Math.round(rawMarks * 100) / 100;

      preparedItems.push({
        data: {
          ...item,
          institution_id: instStr,
          institutionId: instNumId,
        },
        instNumId,
        examId,
        studentId,
        altStudentId,
        subjectId,
        marks,
      });
    }

    // Deduplicate incoming marks by (instNumId, examId, studentId, subjectId) keeping last-write-wins
    const dedupedMap = new Map<string, (typeof preparedItems)[number]>();
    for (const p of preparedItems) {
      dedupedMap.set(`${p.instNumId}|${p.examId}|${p.studentId}|${p.subjectId}`, p);
    }
    const dedupedItems = Array.from(dedupedMap.values());
    const enrichedData = dedupedItems.map((p) => p.data);

    let results: any[] = [];
    if (isSqlConfigured && db) {
      try {
        await ensureDecimalFinanceColumns();
        results = await withSqlWrite(() =>
          withSequenceHeal('exam_marks', () =>
            db.transaction(async (tx: any) => {
              // Group by (instNumId, examId) to fetch existing rows in ONE query per exam
              const groups = new Map<string, typeof dedupedItems>();
              for (const item of dedupedItems) {
                const gKey = `${item.instNumId}|${item.examId}`;
                const list = groups.get(gKey) || [];
                list.push(item);
                groups.set(gKey, list);
              }

              const savedRows: any[] = [];
              const toInsert: any[] = [];
              const dupIdsToDelete: number[] = [];

              for (const groupItems of groups.values()) {
                const { instNumId, examId } = groupItems[0];
                const existingRows = await tx
                  .select()
                  .from(examMarks)
                  .where(and(eq(examMarks.institutionId, instNumId), eq(examMarks.examId, examId)));

                const byStudentSubject = new Map<string, any[]>();
                const indexRow = (sidKey: string, row: any) => {
                  if (!sidKey) return;
                  const key = `${sidKey}|${row.subjectId}`;
                  const arr = byStudentSubject.get(key) || [];
                  if (!arr.some((r) => r.id === row.id)) {
                    arr.push(row);
                    byStudentSubject.set(key, arr);
                  }
                };
                for (const row of existingRows) {
                  indexRow(String(row.studentId || ''), row);
                  const metaRecId = String((row.metaPayload as any)?.student_record_id || '').trim();
                  if (metaRecId) indexRow(metaRecId, row);
                  const metaSid = String((row.metaPayload as any)?.student_id || '').trim();
                  if (metaSid) indexRow(metaSid, row);
                }

                const updatedRowIds = new Set<number>();

                for (const item of groupItems) {
                  const matched: any[] = [];
                  const primaryMatches = byStudentSubject.get(`${item.studentId}|${item.subjectId}`) || [];
                  matched.push(...primaryMatches);
                  if (item.altStudentId && item.altStudentId !== item.studentId) {
                    const altMatches = byStudentSubject.get(`${item.altStudentId}|${item.subjectId}`) || [];
                    for (const row of altMatches) {
                      if (!matched.some((m) => m.id === row.id)) matched.push(row);
                    }
                  }

                  const freshMatched = matched.filter((m) => !updatedRowIds.has(m.id));
                  if (freshMatched.length > 0) {
                    const primary = freshMatched[0];
                    updatedRowIds.add(primary.id);
                    const updated = await tx
                      .update(examMarks)
                      .set({
                        studentId: item.studentId,
                        marks: item.marks,
                        metaPayload: item.data,
                      })
                      .where(eq(examMarks.id, primary.id))
                      .returning();
                    if (updated[0]) savedRows.push(updated[0]);
                    for (let dupIdx = 1; dupIdx < freshMatched.length; dupIdx++) {
                      updatedRowIds.add(freshMatched[dupIdx].id);
                      dupIdsToDelete.push(freshMatched[dupIdx].id);
                    }
                  } else {
                    toInsert.push({
                      institutionId: item.instNumId,
                      examId: item.examId,
                      studentId: item.studentId,
                      subjectId: item.subjectId,
                      marks: item.marks,
                      metaPayload: item.data,
                    });
                  }
                }
              }

              if (dupIdsToDelete.length > 0) {
                const DEL_CHUNK = 100;
                for (let i = 0; i < dupIdsToDelete.length; i += DEL_CHUNK) {
                  await tx.delete(examMarks).where(inArray(examMarks.id, dupIdsToDelete.slice(i, i + DEL_CHUNK)));
                }
              }

              const INS_CHUNK = 50;
              for (let i = 0; i < toInsert.length; i += INS_CHUNK) {
                const inserted = await tx.insert(examMarks).values(toInsert.slice(i, i + INS_CHUNK)).returning();
                savedRows.push(...inserted);
              }

              return savedRows;
            })
          )
        );
      } catch (err) {
        handleSqlWriteError('exams.marks.create', err);
      }
    }

    const incomingKeys = new Set<string>();
    for (const m of enrichedData) {
      const inst = m.institution_id || 'inst-001';
      const exId = m.exam_id || m.examId;
      const subId = m.subject_id || m.subjectId;
      const primarySid = m.student_id || m.studentId;
      if (primarySid) incomingKeys.add(`${inst}|${exId}|${primarySid}|${subId}`);
      const altSid = m.student_record_id || m.alt_student_id;
      if (altSid) incomingKeys.add(`${inst}|${exId}|${altSid}|${subId}`);
    }
    const filteredExisting = memoryMarks.filter((m) => {
      const inst = m.institution_id || 'inst-001';
      const exId = m.exam_id || m.examId;
      const subId = m.subject_id || m.subjectId;
      const primarySid = m.student_id || m.studentId;
      const altSid = m.student_record_id || m.alt_student_id;
      if (primarySid && incomingKeys.has(`${inst}|${exId}|${primarySid}|${subId}`)) return false;
      if (altSid && incomingKeys.has(`${inst}|${exId}|${altSid}|${subId}`)) return false;
      return true;
    });
    memoryMarks = [...enrichedData, ...filteredExisting];
    await persistCollectionAsync('exam_marks', memoryMarks);

    return results.length > 0 ? results : enrichedData;
  });
}

export function getMemoryMarksSnapshot(): any[] {
  return [...memoryMarks];
}

export async function replaceMemoryMarksSnapshot(next: any[]): Promise<void> {
  memoryMarks = Array.isArray(next) ? [...next] : [];
  await persistCollectionAsync('exam_marks', memoryMarks);
}

