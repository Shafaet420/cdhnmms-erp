import { db, isSqlAvailable, withDbRetry, handleSqlWriteErrorWithRollback } from './index.ts';
import { exams, examMarks } from './schema.ts';
import { initialExams, initialMarks } from '../mock/initialData.ts';
import { and, eq, or, sql } from 'drizzle-orm';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';

let memoryExams: any[] = loadCollectionSync('exams', initialExams);
let memoryMarks: any[] = loadCollectionSync('exam_marks', initialMarks);

export async function createExam(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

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
    e =>
      (e.id === newExam.id || e.examId === newExam.examId || String(e.id) === String(newExam.id)) &&
      ((e.institution_id || 'inst-001') === instStringId || e.institutionId === instNumericId)
  );
  if (existingIdx >= 0) {
    memoryExams[existingIdx] = { ...memoryExams[existingIdx], ...newExam };
  } else {
    memoryExams.unshift(newExam);
  }
  await persistCollectionAsync('exams', memoryExams);

  if (!isSqlAvailable()) {
    return newExam;
  }
  try {
    const result = await withDbRetry(async () => {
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
      return await db.insert(exams)
        .values({
          institutionId: instNumericId,
          examId: newExam.examId,
          title: newExam.title,
          term: newExam.term,
          status: newExam.status || 'Upcoming',
          metaPayload: newExam.metaPayload,
        })
        .returning();
    });
    return result[0];
  } catch (err) {
    await handleSqlWriteErrorWithRollback('exams.create', err, async () => {
      memoryExams = prevExams;
      await persistCollectionAsync('exams', memoryExams);
    });
    return newExam;
  }
}

export async function updateExamDb(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  const prevExams = [...memoryExams];
  let foundInMemory = false;
  let updatedRecord: any = null;
  memoryExams = memoryExams.map(e => {
    const isMatch = e.id === id || e.examId === id || String(e.id) === String(id);
    const isSameTenant = !targetStringId || (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId;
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
  } else if (data?._upsertOnRestore) {
    const cleanData = { ...data };
    delete cleanData._upsertOnRestore;
    return await createExam({
      ...cleanData,
      id: cleanData.id || id,
      institution_id: targetStringId || cleanData.institution_id || 'inst-001',
    });
  }

  if (!isSqlAvailable()) {
    return foundInMemory ? updatedRecord : null;
  }
  try {
    const sqlUpdated = await withDbRetry(async () => {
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
      return rows[0] || { ...baseRow, ...updatePayload };
    });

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
    });
    return foundInMemory ? updatedRecord : null;
  }
}

export async function deleteExamDb(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  const prevExams = [...memoryExams];
  const prevMarks = [...memoryMarks];
  memoryExams = memoryExams.filter(e => {
    const isMatch = e.id === id || e.examId === id || String(e.id) === String(id);
    if (!isMatch) return true;
    if (targetStringId && (e.institution_id || 'inst-001') !== targetStringId && e.institutionId !== targetNumId) {
      return true;
    }
    return false;
  });

  memoryMarks = memoryMarks.filter(m => {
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

  if (!isSqlAvailable()) return { success: true };
  try {
    await withDbRetry(async () => {
      const numId = Number(id);
      const idMatch = or(eq(exams.examId, id), sql`${exams.metaPayload}->>'id' = ${String(id)}`);
      if (!isNaN(numId)) {
        const cond = targetNumId !== null ? and(eq(exams.id, numId), eq(exams.institutionId, targetNumId)) : eq(exams.id, numId);
        await db.delete(exams).where(cond);
      } else {
        const cond = targetNumId !== null ? and(idMatch, eq(exams.institutionId, targetNumId)) : idMatch;
        await db.delete(exams).where(cond);
      }
      const markCond = targetNumId !== null ? and(eq(examMarks.examId, id), eq(examMarks.institutionId, targetNumId)) : eq(examMarks.examId, id);
      await db.delete(examMarks).where(markCond);
    });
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
      return memoryExams.filter(e => (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId);
    }
    return memoryExams;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      let query = db.select().from(exams);
      if (targetNumId !== null) {
        return await query.where(eq(exams.institutionId, targetNumId));
      }
      return await query;
    });

    return res;
  } catch {
    if (targetStringId) {
      return memoryExams.filter(e => (e.institution_id || 'inst-001') === targetStringId || e.institutionId === targetNumId);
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
      return memoryMarks.filter(m => (m.institution_id || 'inst-001') === targetStringId || m.institutionId === targetNumId);
    }
    return memoryMarks;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      let query = db.select().from(examMarks);
      if (targetNumId !== null) {
        return await query.where(eq(examMarks.institutionId, targetNumId));
      }
      return await query;
    });

    return res;
  } catch {
    if (targetStringId) {
      return memoryMarks.filter(m => (m.institution_id || 'inst-001') === targetStringId || m.institutionId === targetNumId);
    }
    return memoryMarks;
  }
}

export async function createExamMarks(dataArray: any[], tenantId?: string | number) {
  if (!Array.isArray(dataArray) || dataArray.length === 0) return [];
  const defaultNumId = await resolveInstitutionNumericId(tenantId || dataArray[0]?.institution_id || dataArray[0]?.institutionId);
  const defaultStringId = resolveInstitutionStringId(defaultNumId);

  const enrichedData = dataArray.map(item => ({
    ...item,
    institution_id: tenantId ? defaultStringId : (item.institution_id || defaultStringId),
    institutionId: tenantId ? defaultNumId : (item.institutionId || defaultNumId),
  }));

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
  const filteredExisting = memoryMarks.filter(m => {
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

  if (!isSqlAvailable()) {
    return enrichedData;
  }

  const results: any[] = [];
  let failedCount = 0;
  let lastErrorMessage = '';
  const tenantCache = new Map<string, number>([[defaultStringId, defaultNumId]]);
  const BATCH_SIZE = 20;

  for (let i = 0; i < enrichedData.length; i += BATCH_SIZE) {
    if (!isSqlAvailable()) break;
    const chunk = enrichedData.slice(i, i + BATCH_SIZE);
    const chunkResults = await Promise.all(
      chunk.map(async (data) => {
        if (!isSqlAvailable()) return null;
        try {
          const examId = String(data.exam_id || data.examId || 'exam-01');
          const studentId = String(data.student_id || data.studentId || 'unknown');
          const altStudentId = data.student_record_id || data.alt_student_id ? String(data.student_record_id || data.alt_student_id) : '';
          const subjectId = String(data.subject_id || data.subjectId || 'unknown');
          const rawMarks = Number(data.obtained_marks ?? data.total_marks ?? data.marks) || 0;
          const marks = Math.round(rawMarks * 100) / 100;
          const tenantKey = String(data.institution_id || data.institutionId || defaultStringId);
          let instNumId = tenantCache.get(tenantKey);
          if (instNumId === undefined) {
            instNumId = await resolveInstitutionNumericId(tenantKey);
            tenantCache.set(tenantKey, instNumId);
          }

          const res = await withDbRetry(async () => {
            const studentMatchCond = altStudentId && altStudentId !== studentId
              ? or(eq(examMarks.studentId, studentId), eq(examMarks.studentId, altStudentId))
              : eq(examMarks.studentId, studentId);

            const existing = await db
              .select()
              .from(examMarks)
              .where(
                and(
                  eq(examMarks.institutionId, instNumId!),
                  eq(examMarks.examId, examId),
                  studentMatchCond,
                  eq(examMarks.subjectId, subjectId)
                )
              );
            if (existing.length > 0) {
              // Update primary matched row and canonicalize studentId
              const updated = await db
                .update(examMarks)
                .set({
                  studentId,
                  marks,
                  metaPayload: data,
                })
                .where(eq(examMarks.id, existing[0].id))
                .returning();
              // Clean up any legacy duplicate rows for the same student+subject+exam
              if (existing.length > 1) {
                for (let dupIdx = 1; dupIdx < existing.length; dupIdx++) {
                  await db.delete(examMarks).where(eq(examMarks.id, existing[dupIdx].id));
                }
              }
              return updated;
            }
            return await db.insert(examMarks).values({
              institutionId: instNumId!,
              examId,
              studentId,
              subjectId,
              marks,
              metaPayload: data,
            }).returning();
          });
          return res.length > 0 ? res[0] : null;
        } catch (err: any) {
          failedCount += 1;
          lastErrorMessage = err?.message || 'Database write error';
          console.error('[ExamMarks] DB upsert failed:', lastErrorMessage);
          return null;
        }
      })
    );
    for (const item of chunkResults) {
      if (item) results.push(item);
    }
  }

  if (isSqlAvailable() && failedCount > 0) {
    throw new Error(`ডাটাবেজে ${failedCount}টি নম্বর সংরক্ষণ করা যায়নি। (${lastErrorMessage})`);
  }

  return results.length > 0 ? results : enrichedData;
}




