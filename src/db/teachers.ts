import { and, eq, or, sql } from 'drizzle-orm';
import { db, isSqlConfigured, isSqlAvailable, withDbRetry, withSqlWrite, withSequenceHeal, handleSqlWriteErrorWithRollback } from './index.ts';
import { teachers, staff } from './schema.ts';
import { initialTeachers, initialStaff } from '../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';

function dedupeByCode(items: any[], codeField: 'teacher_id' | 'staff_id'): any[] {
  const seen = new Set<string>();
  const out: any[] = [];
  for (const item of items || []) {
    if (!item || typeof item !== 'object') continue;
    const inst = resolveInstitutionStringId(item.institution_id || item.institutionId || 'inst-001');
    const code = String(
      item[codeField] ||
        item.teacherId ||
        item.staffId ||
        item.employee_id ||
        item.metaPayload?.[codeField] ||
        item.id ||
        ''
    )
      .trim()
      .toLowerCase();
    const key = code ? `${inst}::${code}` : '';
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    out.push(item);
  }
  return out;
}

let memoryTeachers: any[] = dedupeByCode(loadCollectionSync('teachers', initialTeachers), 'teacher_id');
let memoryStaff: any[] = dedupeByCode(loadCollectionSync('staff', initialStaff), 'staff_id');

export async function createTeacher(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  return withKeyLock(`teachers:${instStringId}`, async () => {
    const teacherId = data.teacher_id || data.teacherId || `TCH-${Date.now().toString().slice(-4)}`;
    const canonicalId = data.id || `tch-${Date.now()}`;
    const { metaPayload: _incomingTeacherMeta, ...cleanData } = data || {};
    const newT = {
      ...cleanData,
      id: canonicalId,
      teacher_id: teacherId,
      institution_id: instStringId,
      institutionId: instNumericId,
      metaPayload: {
        ...cleanData,
        id: canonicalId,
        institution_id: instStringId,
        teacher_id: teacherId,
      },
    };

    const prevTeachers = [...memoryTeachers];
    const existingIdx = memoryTeachers.findIndex(
      t =>
        (t.id === newT.id || t.teacher_id === newT.teacher_id) &&
        ((t.institution_id || 'inst-001') === instStringId || t.institutionId === instNumericId)
    );
    if (existingIdx >= 0) {
      memoryTeachers[existingIdx] = { ...memoryTeachers[existingIdx], ...newT };
    } else {
      memoryTeachers.unshift(newT);
    }
    await persistCollectionAsync('teachers', memoryTeachers);

    if (!isSqlConfigured || !db) {
      return newT;
    }
    try {
      const result = await withSqlWrite(async () => {
        const existing = await db
          .select()
          .from(teachers)
          .where(
            and(
              eq(teachers.institutionId, instNumericId),
              or(
                eq(teachers.teacherId, String(newT.teacher_id)),
                sql`${teachers.metaPayload}->>'id' = ${String(newT.id)}`
              )
            )
          );
        if (existing.length > 0) {
          return await db
            .update(teachers)
            .set({
              fullNameEn: data.name_en || data.name_bn || 'Teacher',
              mobile: data.mobile,
              email: data.email,
              metaPayload: newT.metaPayload,
            })
            .where(eq(teachers.id, existing[0].id))
            .returning();
        }
        return await withSequenceHeal('teachers', () =>
          db.insert(teachers)
            .values({
              institutionId: instNumericId,
              teacherId: newT.teacher_id,
              fullNameEn: data.name_en || data.name_bn || 'Teacher',
              mobile: data.mobile,
              email: data.email,
              metaPayload: newT.metaPayload,
            })
            .returning()
        );
      });
      return { ...newT, db_id: result[0]?.id };
    } catch (err) {
      await handleSqlWriteErrorWithRollback('teachers.create', err, async () => {
        memoryTeachers = prevTeachers;
        await persistCollectionAsync('teachers', memoryTeachers);
      });
      return newT;
    }
  });
}

export async function getTeachers(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return memoryTeachers.filter(t => (t.institution_id || 'inst-001') === targetStringId || t.institutionId === targetNumId);
    }
    return memoryTeachers;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      let query = db.select().from(teachers);
      if (targetNumId !== null) {
        return await query.where(eq(teachers.institutionId, targetNumId));
      }
      return await query;
    });
    return res;
  } catch {
    if (targetStringId) {
      return memoryTeachers.filter(t => (t.institution_id || 'inst-001') === targetStringId || t.institutionId === targetNumId);
    }
    return memoryTeachers;
  }
}

export async function createStaff(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  return withKeyLock(`staff:${instStringId}`, async () => {
    const staffId = data.employee_id || data.staff_id || data.staffId || `STF-${Date.now().toString().slice(-4)}`;
    const canonicalId = data.id || `stf-${Date.now()}`;
    const { metaPayload: _incomingStaffMeta, ...cleanData } = data || {};
    const newS = {
      ...cleanData,
      id: canonicalId,
      employee_id: staffId,
      staff_id: staffId,
      institution_id: instStringId,
      institutionId: instNumericId,
      metaPayload: {
        ...cleanData,
        id: canonicalId,
        institution_id: instStringId,
        employee_id: staffId,
        staff_id: staffId,
      },
    };

    const prevStaff = [...memoryStaff];
    const existingIdx = memoryStaff.findIndex(
      s =>
        (s.id === newS.id || s.staff_id === newS.staff_id || s.employee_id === newS.staff_id) &&
        ((s.institution_id || 'inst-001') === instStringId || s.institutionId === instNumericId)
    );
    if (existingIdx >= 0) {
      memoryStaff[existingIdx] = { ...memoryStaff[existingIdx], ...newS };
    } else {
      memoryStaff.unshift(newS);
    }
    await persistCollectionAsync('staff', memoryStaff);

    if (!isSqlConfigured || !db) {
      return newS;
    }
    try {
      const result = await withSqlWrite(async () => {
        const existing = await db
          .select()
          .from(staff)
          .where(
            and(
              eq(staff.institutionId, instNumericId),
              or(
                eq(staff.staffId, String(newS.staff_id)),
                sql`${staff.metaPayload}->>'id' = ${String(newS.id)}`
              )
            )
          );
        if (existing.length > 0) {
          return await db
            .update(staff)
            .set({
              fullNameEn: data.name_en || data.name_bn || 'Staff',
              mobile: data.mobile,
              email: data.email,
              metaPayload: newS.metaPayload,
            })
            .where(eq(staff.id, existing[0].id))
            .returning();
        }
        return await withSequenceHeal('staff', () =>
          db.insert(staff)
            .values({
              institutionId: instNumericId,
              staffId: newS.staff_id,
              fullNameEn: data.name_en || data.name_bn || 'Staff',
              mobile: data.mobile,
              email: data.email,
              metaPayload: newS.metaPayload,
            })
            .returning()
        );
      });
      return { ...newS, db_id: result[0]?.id };
    } catch (err) {
      await handleSqlWriteErrorWithRollback('staff.create', err, async () => {
        memoryStaff = prevStaff;
        await persistCollectionAsync('staff', memoryStaff);
      });
      return newS;
    }
  });
}

export async function getStaff(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return memoryStaff.filter(s => (s.institution_id || 'inst-001') === targetStringId || s.institutionId === targetNumId);
    }
    return memoryStaff;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      let query = db.select().from(staff);
      if (targetNumId !== null) {
        return await query.where(eq(staff.institutionId, targetNumId));
      }
      return await query;
    });
    return res;
  } catch {
    if (targetStringId) {
      return memoryStaff.filter(s => (s.institution_id || 'inst-001') === targetStringId || s.institutionId === targetNumId);
    }
    return memoryStaff;
  }
}

export async function deleteTeacher(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(`teachers:${targetStringId || 'global'}`, async () => {
    const prevTeachers = [...memoryTeachers];
    memoryTeachers = memoryTeachers.filter(t => {
      const isMatch = t.id === id || t.teacher_id === id;
      if (!isMatch) return true;
      if (targetStringId && (t.institution_id || 'inst-001') !== targetStringId && t.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await persistCollectionAsync('teachers', memoryTeachers);

    if (!isSqlConfigured || !db) return { success: true };
    try {
      await withSqlWrite(async () => {
        const numId = Number(id);
        const strMatch = or(eq(teachers.teacherId, id), sql`${teachers.metaPayload}->>'id' = ${String(id)}`);
        if (!isNaN(numId)) {
          const cond = targetNumId !== null ? and(eq(teachers.id, numId), eq(teachers.institutionId, targetNumId)) : eq(teachers.id, numId);
          await db.delete(teachers).where(cond);
        } else {
          const cond = targetNumId !== null ? and(strMatch, eq(teachers.institutionId, targetNumId)) : strMatch;
          await db.delete(teachers).where(cond);
        }
      });
      return { success: true };
    } catch (err) {
      await handleSqlWriteErrorWithRollback('teachers.delete', err, async () => {
        memoryTeachers = prevTeachers;
        await persistCollectionAsync('teachers', memoryTeachers);
      });
      return { success: true };
    }
  });
}

export async function updateTeacher(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId
    ? await resolveInstitutionNumericId(tenantId)
    : await resolveInstitutionNumericId(data?.institution_id || data?.institutionId);
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return withKeyLock(`teachers:${targetStringId}`, async () => {
    const safePatch: Record<string, any> = { ...(data || {}) };
    delete safePatch.institution_id;
    delete safePatch.institutionId;
    delete safePatch.id;
    delete safePatch.db_id;
    delete safePatch.teacher_id;
    delete safePatch.teacherId;
    delete safePatch.metaPayload;
    safePatch.updated_at = new Date().toISOString();

    const prevTeachers = [...memoryTeachers];
    let foundInMemory = false;
    let updatedRecord: any = null;
    memoryTeachers = memoryTeachers.map(t => {
      const meta = (t as any)?.metaPayload || {};
      const isMatch =
        String(t.id) === String(id) ||
        String(meta.id || '') === String(id) ||
        String(t.teacher_id || (t as any).teacherId || meta.teacher_id || '') === String(id);
      const isSameTenant = !tenantId || (t.institution_id || 'inst-001') === targetStringId || t.institutionId === targetNumId;
      if (isMatch && isSameTenant) {
        foundInMemory = true;
        const { metaPayload: _existingMeta, ...tWithoutMeta } = t || {};
        const mergedMeta: any = {
          ...meta,
          ...tWithoutMeta,
          ...safePatch,
          id: meta.id || t.id,
          teacher_id: meta.teacher_id || t.teacher_id || (t as any).teacherId,
          institution_id: targetStringId,
        };
        delete mergedMeta.metaPayload;
        updatedRecord = {
          ...tWithoutMeta,
          ...safePatch,
          institution_id: targetStringId,
          institutionId: targetNumId,
          metaPayload: mergedMeta,
        };
        return updatedRecord;
      }
      return t;
    });

    if (foundInMemory) {
      await persistCollectionAsync('teachers', memoryTeachers);
    }

    if (!isSqlConfigured || !db) {
      return foundInMemory ? updatedRecord : null;
    }

    try {
      return await withSqlWrite(async () => {
        const numId = Number(id);
        let existingSqlRow: any = null;
        if (!isNaN(numId) && Number.isInteger(numId)) {
          const cond = tenantId ? and(eq(teachers.id, numId), eq(teachers.institutionId, targetNumId)) : eq(teachers.id, numId);
          const rows = await db.select().from(teachers).where(cond);
          existingSqlRow = rows[0] || null;
        }
        if (!existingSqlRow) {
          const strMatch = or(
            eq(teachers.teacherId, String(id)),
            sql`${teachers.metaPayload}->>'id' = ${String(id)}`
          );
          const cond = tenantId ? and(strMatch, eq(teachers.institutionId, targetNumId)) : strMatch;
          const rows = await db.select().from(teachers).where(cond);
          existingSqlRow = rows[0] || null;
        }

        if (!existingSqlRow) {
          if (foundInMemory && updatedRecord) {
            const metaToSave = updatedRecord.metaPayload || updatedRecord;
            const inserted = await withSequenceHeal('teachers', () =>
              db
                .insert(teachers)
                .values({
                  institutionId: targetNumId,
                  teacherId: String(updatedRecord.teacher_id || updatedRecord.teacherId || id),
                  fullNameEn: updatedRecord.name_en || updatedRecord.name_bn || 'Teacher',
                  mobile: updatedRecord.mobile || '',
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

        const existingMeta =
          existingSqlRow.metaPayload && typeof existingSqlRow.metaPayload === 'object'
            ? existingSqlRow.metaPayload
            : {};
        const mergedMeta: any = {
          ...existingMeta,
          ...safePatch,
          id: existingMeta.id || String(existingSqlRow.id),
          teacher_id: existingSqlRow.teacherId || existingMeta.teacher_id,
          institution_id: targetStringId,
        };
        delete mergedMeta.metaPayload;

        const updatePayload: any = {
          metaPayload: mergedMeta,
          updatedAt: new Date(),
        };
        if (safePatch.name_en || safePatch.name_bn) {
          updatePayload.fullNameEn = safePatch.name_en || safePatch.name_bn;
        }
        if (safePatch.mobile !== undefined) updatePayload.mobile = safePatch.mobile;
        if (safePatch.email !== undefined) updatePayload.email = safePatch.email;
        if (safePatch.status) updatePayload.status = safePatch.status;

        const result = await db
          .update(teachers)
          .set(updatePayload)
          .where(and(eq(teachers.id, existingSqlRow.id), eq(teachers.institutionId, existingSqlRow.institutionId ?? targetNumId)))
          .returning();

        const savedRow = result[0] || updatedRecord;
        if (!foundInMemory && savedRow) {
          const syncedEntry = {
            ...mergedMeta,
            db_id: existingSqlRow.id,
            institutionId: existingSqlRow.institutionId ?? targetNumId,
            metaPayload: mergedMeta,
          };
          const sameCodeIdx = memoryTeachers.findIndex(
            (t) =>
              ((t.institution_id || 'inst-001') === targetStringId || t.institutionId === targetNumId) &&
              String(t.teacher_id || t.teacherId || t.metaPayload?.teacher_id || '') ===
                String(mergedMeta.teacher_id || '')
          );
          if (sameCodeIdx >= 0) {
            memoryTeachers[sameCodeIdx] = { ...memoryTeachers[sameCodeIdx], ...syncedEntry };
          } else {
            memoryTeachers.unshift(syncedEntry);
          }
          await persistCollectionAsync('teachers', memoryTeachers);
        }
        return savedRow;
      });
    } catch (err) {
      await handleSqlWriteErrorWithRollback('teachers.update', err, async () => {
        if (foundInMemory) {
          memoryTeachers = prevTeachers;
          await persistCollectionAsync('teachers', memoryTeachers);
        }
      });
      return foundInMemory ? updatedRecord : null;
    }
  });
}

export async function updateStaff(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId
    ? await resolveInstitutionNumericId(tenantId)
    : await resolveInstitutionNumericId(data?.institution_id || data?.institutionId);
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return withKeyLock(`staff:${targetStringId}`, async () => {
    const safePatch: Record<string, any> = { ...(data || {}) };
    delete safePatch.institution_id;
    delete safePatch.institutionId;
    delete safePatch.id;
    delete safePatch.db_id;
    delete safePatch.staff_id;
    delete safePatch.staffId;
    delete safePatch.employee_id;
    delete safePatch.metaPayload;
    safePatch.updated_at = new Date().toISOString();

    const prevStaff = [...memoryStaff];
    let foundInMemory = false;
    let updatedRecord: any = null;
    memoryStaff = memoryStaff.map(s => {
      const meta = (s as any)?.metaPayload || {};
      const isMatch =
        String(s.id) === String(id) ||
        String(meta.id || '') === String(id) ||
        String(s.staff_id || (s as any).staffId || s.employee_id || meta.staff_id || meta.employee_id || '') === String(id);
      const isSameTenant = !tenantId || (s.institution_id || 'inst-001') === targetStringId || s.institutionId === targetNumId;
      if (isMatch && isSameTenant) {
        foundInMemory = true;
        const { metaPayload: _existingMeta, ...sWithoutMeta } = s || {};
        const mergedMeta: any = {
          ...meta,
          ...sWithoutMeta,
          ...safePatch,
          id: meta.id || s.id,
          staff_id: meta.staff_id || s.staff_id || (s as any).staffId || s.employee_id,
          employee_id: meta.employee_id || s.employee_id || s.staff_id || (s as any).staffId,
          institution_id: targetStringId,
        };
        delete mergedMeta.metaPayload;
        updatedRecord = {
          ...sWithoutMeta,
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
      await persistCollectionAsync('staff', memoryStaff);
    }

    if (!isSqlConfigured || !db) {
      return foundInMemory ? updatedRecord : null;
    }

    try {
      return await withSqlWrite(async () => {
        const numId = Number(id);
        let existingSqlRow: any = null;
        if (!isNaN(numId) && Number.isInteger(numId)) {
          const cond = tenantId ? and(eq(staff.id, numId), eq(staff.institutionId, targetNumId)) : eq(staff.id, numId);
          const rows = await db.select().from(staff).where(cond);
          existingSqlRow = rows[0] || null;
        }
        if (!existingSqlRow) {
          const strMatch = or(
            eq(staff.staffId, String(id)),
            sql`${staff.metaPayload}->>'id' = ${String(id)}`
          );
          const cond = tenantId ? and(strMatch, eq(staff.institutionId, targetNumId)) : strMatch;
          const rows = await db.select().from(staff).where(cond);
          existingSqlRow = rows[0] || null;
        }

        if (!existingSqlRow) {
          if (foundInMemory && updatedRecord) {
            const metaToSave = updatedRecord.metaPayload || updatedRecord;
            const inserted = await withSequenceHeal('staff', () =>
              db
                .insert(staff)
                .values({
                  institutionId: targetNumId,
                  staffId: String(updatedRecord.staff_id || updatedRecord.employee_id || updatedRecord.staffId || id),
                  fullNameEn: updatedRecord.name_en || updatedRecord.name_bn || 'Staff',
                  mobile: updatedRecord.mobile || '',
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

        const existingMeta =
          existingSqlRow.metaPayload && typeof existingSqlRow.metaPayload === 'object'
            ? existingSqlRow.metaPayload
            : {};
        const mergedMeta: any = {
          ...existingMeta,
          ...safePatch,
          id: existingMeta.id || String(existingSqlRow.id),
          staff_id: existingSqlRow.staffId || existingMeta.staff_id || existingMeta.employee_id,
          employee_id: existingSqlRow.staffId || existingMeta.employee_id || existingMeta.staff_id,
          institution_id: targetStringId,
        };
        delete mergedMeta.metaPayload;

        const updatePayload: any = {
          metaPayload: mergedMeta,
          updatedAt: new Date(),
        };
        if (safePatch.name_en || safePatch.name_bn) {
          updatePayload.fullNameEn = safePatch.name_en || safePatch.name_bn;
        }
        if (safePatch.mobile !== undefined) updatePayload.mobile = safePatch.mobile;
        if (safePatch.email !== undefined) updatePayload.email = safePatch.email;
        if (safePatch.status) updatePayload.status = safePatch.status;

        const result = await db
          .update(staff)
          .set(updatePayload)
          .where(and(eq(staff.id, existingSqlRow.id), eq(staff.institutionId, existingSqlRow.institutionId ?? targetNumId)))
          .returning();

        const savedRow = result[0] || updatedRecord;
        if (!foundInMemory && savedRow) {
          memoryStaff.unshift({
            ...mergedMeta,
            db_id: existingSqlRow.id,
            institutionId: existingSqlRow.institutionId ?? targetNumId,
            metaPayload: mergedMeta,
          });
          await persistCollectionAsync('staff', memoryStaff);
        }
        return savedRow;
      });
    } catch (err) {
      await handleSqlWriteErrorWithRollback('staff.update', err, async () => {
        if (foundInMemory) {
          memoryStaff = prevStaff;
          await persistCollectionAsync('staff', memoryStaff);
        }
      });
      return foundInMemory ? updatedRecord : null;
    }
  });
}

export async function deleteStaff(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  return withKeyLock(`staff:${targetStringId || 'global'}`, async () => {
    const prevStaff = [...memoryStaff];
    memoryStaff = memoryStaff.filter(s => {
      const isMatch = s.id === id || s.staff_id === id || s.employee_id === id || String(s.id) === id;
      if (!isMatch) return true;
      if (targetStringId && (s.institution_id || 'inst-001') !== targetStringId && s.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await persistCollectionAsync('staff', memoryStaff);

    if (!isSqlConfigured || !db) return { success: true };
    try {
      await withSqlWrite(async () => {
        const numId = Number(id);
        const strMatch = or(eq(staff.staffId, id), sql`${staff.metaPayload}->>'id' = ${String(id)}`);
        if (!isNaN(numId)) {
          const cond = targetNumId !== null ? and(eq(staff.id, numId), eq(staff.institutionId, targetNumId)) : eq(staff.id, numId);
          await db.delete(staff).where(cond);
        } else {
          const cond = targetNumId !== null ? and(strMatch, eq(staff.institutionId, targetNumId)) : strMatch;
          await db.delete(staff).where(cond);
        }
      });
      return { success: true };
    } catch (err) {
      await handleSqlWriteErrorWithRollback('staff.delete', err, async () => {
        memoryStaff = prevStaff;
        await persistCollectionAsync('staff', memoryStaff);
      });
      return { success: true };
    }
  });
}

