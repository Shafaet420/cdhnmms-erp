import { eq, and, or, sql } from 'drizzle-orm';
import { db, isSqlConfigured, isSqlAvailable, withDbRetry, withSqlWrite, withSequenceHeal, handleSqlWriteErrorWithRollback } from './index.ts';
import { students } from './schema.ts';
import { initialStudents } from '../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';
import { generateDynamicStudentId } from '../utils/studentIdGenerator.ts';

let memoryStudents: any[] = loadCollectionSync('students', initialStudents);

async function createStudentUnlocked(data: any, instNumericId: number, instStringId: string) {

  const rawId = data.id || `std-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const explicitStudentId = String(data.student_id || data.studentId || '').trim();
  const fullNameBn = data.name_bn || data.fullNameBn || '';
  const fullNameEn = data.name_en || data.name_En || data.fullNameEn || fullNameBn || 'Student';

  const sameInstMemory = memoryStudents.filter(
    s => (s.institution_id || 'inst-001') === instStringId || s.institutionId === instNumericId
  );

  let studentId =
    explicitStudentId ||
    generateDynamicStudentId({
      existingStudents: sameInstMemory,
      tenantId: instStringId,
      numericInstId: instNumericId,
      sessionOrYear: data.session_id || data.academic_year,
    });

  // Only treat as idempotent upsert if primary ID matches
  const existingSameIdIdx = memoryStudents.findIndex(
    s =>
      s.id === rawId &&
      ((s.institution_id || 'inst-001') === instStringId || s.institutionId === instNumericId)
  );

  // Prevent student_id collision with a DIFFERENT student
  if (existingSameIdIdx < 0 && !data._preserve_student_id) {
    const usedIds = new Set(
      sameInstMemory
        .filter(s => s.id !== rawId)
        .map(s => String(s.student_id || s.studentId || '').trim())
        .filter(Boolean)
    );
    if (usedIds.has(studentId)) {
      const match = studentId.match(/^(.*?)(\d+)$/);
      const base = match ? match[1] : `${studentId}-`;
      let seq = match ? parseInt(match[2], 10) : 1;
      const padLen = match ? match[2].length : 3;
      while (usedIds.has(`${base}${String(seq).padStart(padLen, '0')}`)) {
        seq += 1;
      }
      studentId = `${base}${String(seq).padStart(padLen, '0')}`;
    }
  }

  // Prevent roll_no collision within the same (class_id, section_id) when auto-generated
  let finalRollNo = data.roll_no ? String(data.roll_no).trim() : '';
  const targetSectionKey = String(data.section_id || 'ক').trim().toLowerCase() || 'ক';
  if (data.class_id && (data._auto_roll || !finalRollNo)) {
    const classPeers = sameInstMemory.filter((s) => {
      const sClass = s.class_id || s.metaPayload?.class_id;
      const sSec = String(s.section_id || s.metaPayload?.section_id || 'ক').trim().toLowerCase() || 'ক';
      const sStatus = String(s.status || s.metaPayload?.status || 'active').toLowerCase();
      return s.id !== rawId && sClass === data.class_id && sSec === targetSectionKey && sStatus !== 'transferred';
    });
    const parseRoll = (r?: string) => {
      if (!r) return 0;
      const ascii = String(r).replace(/[০-৯]/g, d => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
      return parseInt(ascii.replace(/\D/g, ''), 10) || 0;
    };
    const usedRolls = new Set(classPeers.map(s => parseRoll(s.roll_no || s.metaPayload?.roll_no)).filter(n => n > 0));
    const maxRoll = classPeers.reduce((m, s) => Math.max(m, parseRoll(s.roll_no || s.metaPayload?.roll_no)), 0);
    const requestedNum = parseRoll(finalRollNo);
    if (!requestedNum || usedRolls.has(requestedNum)) {
      finalRollNo = String(maxRoll + 1).padStart(2, '0');
    }
  }

  const { metaPayload: _incomingMeta, ...cleanData } = data || {};
  const newStudent = {
    ...cleanData,
    id: rawId,
    student_id: studentId,
    roll_no: finalRollNo || cleanData.roll_no || '01',
    institution_id: instStringId,
    institutionId: instNumericId,
    name_bn: fullNameBn,
    name_en: fullNameEn,
    metaPayload: {
      ...cleanData,
      id: rawId,
      student_id: studentId,
      roll_no: finalRollNo || cleanData.roll_no || '01',
      institution_id: instStringId,
      name_bn: fullNameBn,
      name_en: fullNameEn,
    }
  };
  delete (newStudent as any)._auto_roll;
  delete (newStudent as any)._preserve_student_id;
  delete (newStudent.metaPayload as any)._auto_roll;
  delete (newStudent.metaPayload as any)._preserve_student_id;
  delete (newStudent.metaPayload as any).metaPayload;

  const prevStudents = [...memoryStudents];
  if (existingSameIdIdx >= 0) {
    memoryStudents[existingSameIdIdx] = { ...memoryStudents[existingSameIdIdx], ...newStudent };
  } else {
    memoryStudents.unshift(newStudent);
  }
  await persistCollectionAsync('students', memoryStudents);

  if (!isSqlConfigured || !db) {
    return newStudent;
  }

  try {
    const result = await withSqlWrite(async () => {
      const existingById = await db
        .select()
        .from(students)
        .where(
          and(
            eq(students.institutionId, instNumericId),
            sql`${students.metaPayload}->>'id' = ${String(newStudent.id)}`
          )
        );
      if (existingById.length > 0) {
        return await db
          .update(students)
          .set({
            fullNameBn,
            fullNameEn,
            mobile: data.mobile || data.guardian_mobile || '',
            email: data.email || '',
            metaPayload: newStudent.metaPayload,
          })
          .where(eq(students.id, existingById[0].id))
          .returning();
      }

      // Check SQL studentId uniqueness & ensure authoritative dynamic sequence against live SQL rows
      if (!data._preserve_student_id) {
        const sqlTenantRows = await db
          .select({ studentId: students.studentId })
          .from(students)
          .where(eq(students.institutionId, instNumericId));
        const sqlUsed = new Set(sqlTenantRows.map(r => String(r.studentId || '').trim()));
        if (!explicitStudentId) {
          studentId = generateDynamicStudentId({
            existingStudents: [...sameInstMemory, ...sqlTenantRows],
            tenantId: instStringId,
            numericInstId: instNumericId,
            sessionOrYear: data.session_id || data.academic_year,
          });
          newStudent.student_id = studentId;
          newStudent.metaPayload.student_id = studentId;
          newStudent.qr_token = `QR-VERIFY-${studentId}`;
          newStudent.metaPayload.qr_token = newStudent.qr_token;
        } else if (sqlUsed.has(studentId)) {
          const match = studentId.match(/^(.*?)(\d+)$/);
          const base = match ? match[1] : `${studentId}-`;
          let seq = match ? parseInt(match[2], 10) : 1;
          const padLen = match ? match[2].length : 3;
          while (sqlUsed.has(`${base}${String(seq).padStart(padLen, '0')}`)) {
            seq += 1;
          }
          studentId = `${base}${String(seq).padStart(padLen, '0')}`;
          newStudent.student_id = studentId;
          newStudent.metaPayload.student_id = studentId;
          newStudent.qr_token = `QR-VERIFY-${studentId}`;
          newStudent.metaPayload.qr_token = newStudent.qr_token;
        }
      }

      return await withSequenceHeal('students', () =>
        db.insert(students)
          .values({
            institutionId: instNumericId,
            studentId,
            fullNameBn,
            fullNameEn,
            mobile: data.mobile || data.guardian_mobile || '',
            email: data.email || '',
            metaPayload: newStudent.metaPayload,
          })
          .returning()
      );
    });
    return {
      ...newStudent,
      db_id: result[0]?.id,
    };
  } catch (err) {
    await handleSqlWriteErrorWithRollback('students.create', err, async () => {
      memoryStudents = prevStudents;
      await persistCollectionAsync('students', memoryStudents);
    });
    return newStudent;
  }
}

export async function createStudent(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);
  return withKeyLock(`students:${instStringId}`, () => createStudentUnlocked(data, instNumericId, instStringId));
}

export async function getStudents(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return memoryStudents.filter(s => (s.institution_id || 'inst-001') === targetStringId || s.institutionId === targetNumId);
    }
    return memoryStudents;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      const query = db.select().from(students);
      if (targetNumId !== null) {
        return await query.where(eq(students.institutionId, targetNumId));
      }
      return await query;
    });

    return res;
  } catch {
    if (targetStringId) {
      return memoryStudents.filter(s => (s.institution_id || 'inst-001') === targetStringId || s.institutionId === targetNumId);
    }
    return memoryStudents;
  }
}

export async function getStudentById(id: string, tenantId: string | number) {
  const list = await getStudents(tenantId);
  return (
    (list || []).find((s: any) => {
      const meta = s.metaPayload || {};
      return (
        String(s.id) === String(id) ||
        String(meta.id || '') === String(id) ||
        String(s.studentId || s.student_id || meta.student_id || '') === String(id) ||
        String(s.legacy_student_id || meta.legacy_student_id || '') === String(id)
      );
    }) || null
  );
}

export async function deleteStudent(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;
  const lockKey = `students:${targetStringId || 'global'}`;

  return withKeyLock(lockKey, async () => {
    const prevStudents = [...memoryStudents];
    memoryStudents = memoryStudents.filter(s => {
      const isMatch = s.id === id || s.student_id === id || (s as any).studentId === id;
      if (!isMatch) return true;
      if (targetStringId && (s.institution_id || 'inst-001') !== targetStringId && s.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await persistCollectionAsync('students', memoryStudents);

    if (!isSqlConfigured || !db) {
      return { success: true };
    }
    try {
      return await withSqlWrite(async () => {
        const numId = Number(id);
        if (!isNaN(numId)) {
          const cond = targetNumId !== null ? and(eq(students.id, numId), eq(students.institutionId, targetNumId)) : eq(students.id, numId);
          const result = await db.delete(students).where(cond).returning();
          if (result.length > 0) return result[0];
        }
        const strMatch = or(eq(students.studentId, id), sql`${students.metaPayload}->>'id' = ${String(id)}`);
        const cond = targetNumId !== null ? and(strMatch, eq(students.institutionId, targetNumId)) : strMatch;
        const result = await db.delete(students).where(cond).returning();
        return result[0];
      });
    } catch (err) {
      await handleSqlWriteErrorWithRollback('students.delete', err, async () => {
        memoryStudents = prevStudents;
        await persistCollectionAsync('students', memoryStudents);
      });
      return { success: true };
    }
  });
}

export async function updateStudent(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : await resolveInstitutionNumericId(data?.institution_id || data?.institutionId);
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return withKeyLock(`students:${targetStringId}`, async () => {
    const safePatch: Record<string, any> = { ...(data || {}) };
    // Never allow mutating immutable identity or cross-tenant ownership
    delete safePatch.institution_id;
    delete safePatch.institutionId;
    delete safePatch.id;
    delete safePatch.db_id;
    delete safePatch.student_id;
    delete safePatch.studentId;
    safePatch.updated_at = new Date().toISOString();

    const prevStudents = [...memoryStudents];
    let foundInMemory = false;
    let updatedRecord: any = null;
    memoryStudents = memoryStudents.map(s => {
      const meta = (s as any).metaPayload || {};
      const isMatch =
        String(s.id) === String(id) ||
        String(meta.id || '') === String(id) ||
        String(s.student_id || (s as any).studentId || meta.student_id || '') === String(id);
      const isSameTenant = !tenantId || (s.institution_id || 'inst-001') === targetStringId || s.institutionId === targetNumId;
      if (isMatch && isSameTenant) {
        foundInMemory = true;
        const mergedMeta = {
          ...meta,
          ...s,
          ...safePatch,
          id: meta.id || s.id,
          student_id: meta.student_id || s.student_id || (s as any).studentId,
          institution_id: targetStringId,
        };
        delete mergedMeta.metaPayload;
        updatedRecord = {
          ...s,
          ...safePatch,
          institution_id: targetStringId,
          institutionId: targetNumId,
          metaPayload: mergedMeta,
        };
        return updatedRecord;
      }
      return s;
    });
    if (foundInMemory) {
      await persistCollectionAsync('students', memoryStudents);
    } else if ((data as any)?._upsertOnRestore) {
      const cleanCreate = { ...data, id: data?.id || id, institution_id: targetStringId };
      delete (cleanCreate as any)._upsertOnRestore;
      return await createStudentUnlocked(cleanCreate, targetNumId, targetStringId);
    }

    if (!isSqlConfigured || !db) {
      return foundInMemory ? updatedRecord : null;
    }

    try {
      return await withSqlWrite(async () => {
        const numId = Number(id);
        let existingSqlRow: any = null;
        if (!isNaN(numId) && Number.isInteger(numId)) {
          const cond = tenantId ? and(eq(students.id, numId), eq(students.institutionId, targetNumId)) : eq(students.id, numId);
          const rows = await db.select().from(students).where(cond);
          existingSqlRow = rows[0] || null;
        }
        if (!existingSqlRow) {
          const strMatch = or(
            eq(students.studentId, String(id)),
            sql`${students.metaPayload}->>'id' = ${String(id)}`
          );
          const cond = tenantId ? and(strMatch, eq(students.institutionId, targetNumId)) : strMatch;
          const rows = await db.select().from(students).where(cond);
          existingSqlRow = rows[0] || null;
        }

        if (!existingSqlRow) {
          if (foundInMemory && updatedRecord) {
            const metaToSave = updatedRecord.metaPayload || updatedRecord;
            const inserted = await withSequenceHeal('students', () =>
              db
                .insert(students)
                .values({
                  institutionId: targetNumId,
                  studentId: String(updatedRecord.student_id || updatedRecord.studentId || id),
                  fullNameBn: updatedRecord.name_bn || updatedRecord.fullNameBn || '',
                  fullNameEn: updatedRecord.name_en || updatedRecord.fullNameEn || updatedRecord.name_bn || 'Student',
                  mobile: updatedRecord.mobile || updatedRecord.guardian_mobile || '',
                  email: updatedRecord.email || '',
                  metaPayload: metaToSave,
                  status: updatedRecord.status || 'Active',
                })
                .returning()
            );
            return inserted[0] || updatedRecord;
          }
          return null;
        }

        const existingMeta = (existingSqlRow.metaPayload && typeof existingSqlRow.metaPayload === 'object')
          ? existingSqlRow.metaPayload
          : {};
        const mergedMeta = {
          ...existingMeta,
          ...safePatch,
          id: existingMeta.id || String(existingSqlRow.id),
          student_id: existingSqlRow.studentId || existingMeta.student_id,
          institution_id: targetStringId,
        };
        const updatePayload: any = {
          metaPayload: mergedMeta,
          updatedAt: new Date(),
        };
        if (safePatch.name_bn) updatePayload.fullNameBn = safePatch.name_bn;
        if (safePatch.name_en) updatePayload.fullNameEn = safePatch.name_en;
        if (safePatch.mobile || safePatch.guardian_mobile) {
          updatePayload.mobile = safePatch.mobile || safePatch.guardian_mobile;
        }
        if (safePatch.email !== undefined) updatePayload.email = safePatch.email;
        if (safePatch.status) updatePayload.status = safePatch.status;

        const result = await db
          .update(students)
          .set(updatePayload)
          .where(and(eq(students.id, existingSqlRow.id), eq(students.institutionId, targetNumId)))
          .returning();
        return result[0] || updatedRecord;
      });
    } catch (err) {
      await handleSqlWriteErrorWithRollback('students.update', err, async () => {
        if (foundInMemory) {
          memoryStudents = prevStudents;
          await persistCollectionAsync('students', memoryStudents);
        }
      });
      return foundInMemory ? updatedRecord : null;
    }
  });
}

export function getMemoryStudentsSnapshot(): any[] {
  return [...memoryStudents];
}

export async function replaceMemoryStudentsSnapshot(nextStudents: any[]): Promise<void> {
  memoryStudents = Array.isArray(nextStudents) ? nextStudents : memoryStudents;
  await persistCollectionAsync('students', memoryStudents);
}



