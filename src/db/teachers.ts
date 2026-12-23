import { and, eq, or, sql } from 'drizzle-orm';
import { db, isSqlConfigured, isSqlAvailable, withDbRetry, withSqlWrite, withSequenceHeal, handleSqlWriteErrorWithRollback } from './index.ts';
import { teachers, staff } from './schema.ts';
import { initialTeachers, initialStaff } from '../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';
import { generateDynamicTeacherId, generateDynamicStaffId } from '../utils/studentIdGenerator.ts';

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
    const canonicalId = data.id || `tch-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const explicitTeacherId = String(data.teacher_id || data.teacherId || '').trim();
    const sameInstMemory = memoryTeachers.filter(
      (t) => (t.institution_id || 'inst-001') === instStringId || t.institutionId === instNumericId
    );
    const existingSameIdIdx = memoryTeachers.findIndex(
      (t) =>
        t.id === canonicalId &&
        ((t.institution_id || 'inst-001') === instStringId || t.institutionId === instNumericId)
    );

    let teacherId =
      explicitTeacherId ||
      generateDynamicTeacherId({
        existingTeachers: sameInstMemory,
        tenantId: instStringId,
        numericInstId: instNumericId,
        sessionOrYear: data.session_id || data.academic_year,
      });

    // Never overwrite a DIFFERENT teacher on ID collision; auto-increment safely instead
    if (existingSameIdIdx < 0 && !data._preserve_teacher_id) {
      const usedIds = new Set(
        sameInstMemory
          .filter((t) => t.id !== canonicalId)
          .map((t) => String(t.teacher_id || t.teacherId || t.metaPayload?.teacher_id || '').trim())
          .filter(Boolean)
      );
      if (usedIds.has(teacherId)) {
        teacherId = generateDynamicTeacherId({
          existingTeachers: sameInstMemory,
          tenantId: instStringId,
          numericInstId: instNumericId,
          sessionOrYear: data.session_id || data.academic_year,
        });
      }
    }

    const { metaPayload: _incomingTeacherMeta, ...cleanData } = data || {};
    const qrToken = cleanData.qr_token && !explicitTeacherId
      ? `QR-VERIFY-${teacherId}`
      : cleanData.qr_token || `QR-VERIFY-${teacherId}`;
    const newT: any = {
      ...cleanData,
      id: canonicalId,
      teacher_id: teacherId,
      qr_token: qrToken,
      institution_id: instStringId,
      institutionId: instNumericId,
      metaPayload: {
        ...cleanData,
        id: canonicalId,
        institution_id: instStringId,
        teacher_id: teacherId,
        qr_token: qrToken,
      },
    };
    delete newT._preserve_teacher_id;
    delete newT.metaPayload._preserve_teacher_id;

    const prevTeachers = [...memoryTeachers];
    if (existingSameIdIdx >= 0) {
      memoryTeachers[existingSameIdIdx] = { ...memoryTeachers[existingSameIdIdx], ...newT };
    } else {
      memoryTeachers.unshift(newT);
    }
    await persistCollectionAsync('teachers', memoryTeachers);

    if (!isSqlConfigured || !db) {
      return newT;
    }
    try {
      const result = await withSqlWrite(async () => {
        // Match upsert strictly by primary record ID — never overwrite a different teacher by code collision
        const existingById = await db
          .select()
          .from(teachers)
          .where(
            and(
              eq(teachers.institutionId, instNumericId),
              sql`${teachers.metaPayload}->>'id' = ${String(newT.id)}`
            )
          );
        if (existingById.length > 0) {
          return await db
            .update(teachers)
            .set({
              fullNameEn: data.name_en || data.name_bn || 'Teacher',
              mobile: data.mobile,
              email: data.email,
              metaPayload: newT.metaPayload,
            })
            .where(eq(teachers.id, existingById[0].id))
            .returning();
        }

        // Authoritative SQL sequence & collision check under per-tenant lock
        if (!data._preserve_teacher_id) {
          const sqlTenantRows = await db
            .select({ teacherId: teachers.teacherId })
            .from(teachers)
            .where(eq(teachers.institutionId, instNumericId));
          const sqlUsed = new Set(sqlTenantRows.map((r) => String(r.teacherId || '').trim()));
          if (!explicitTeacherId || sqlUsed.has(teacherId)) {
            teacherId = generateDynamicTeacherId({
              existingTeachers: [...sameInstMemory, ...sqlTenantRows],
              tenantId: instStringId,
              numericInstId: instNumericId,
              sessionOrYear: data.session_id || data.academic_year,
            });
            newT.teacher_id = teacherId;
            newT.metaPayload.teacher_id = teacherId;
            newT.qr_token = `QR-VERIFY-${teacherId}`;
            newT.metaPayload.qr_token = newT.qr_token;
            const memIdx = memoryTeachers.findIndex((t) => t.id === canonicalId);
            if (memIdx >= 0) {
              memoryTeachers[memIdx] = { ...memoryTeachers[memIdx], ...newT };
              await persistCollectionAsync('teachers', memoryTeachers);
            }
          }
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
    const canonicalId = data.id || `stf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const explicitStaffId = String(data.employee_id || data.staff_id || data.staffId || '').trim();
    const sameInstMemory = memoryStaff.filter(
      (s) => (s.institution_id || 'inst-001') === instStringId || s.institutionId === instNumericId
    );
    const existingSameIdIdx = memoryStaff.findIndex(
      (s) =>
        s.id === canonicalId &&
        ((s.institution_id || 'inst-001') === instStringId || s.institutionId === instNumericId)
    );

    let staffId =
      explicitStaffId ||
      generateDynamicStaffId({
        existingStaff: sameInstMemory,
        tenantId: instStringId,
        numericInstId: instNumericId,
        sessionOrYear: data.session_id || data.academic_year,
      });

    // Never overwrite a DIFFERENT staff member on ID collision; auto-increment safely instead
    if (existingSameIdIdx < 0 && !data._preserve_staff_id) {
      const usedIds = new Set(
        sameInstMemory
          .filter((s) => s.id !== canonicalId)
          .map((s) => String(s.employee_id || s.staff_id || s.staffId || s.metaPayload?.employee_id || '').trim())
          .filter(Boolean)
      );
      if (usedIds.has(staffId)) {
        staffId = generateDynamicStaffId({
          existingStaff: sameInstMemory,
          tenantId: instStringId,
          numericInstId: instNumericId,
          sessionOrYear: data.session_id || data.academic_year,
        });
      }
    }

    const { metaPayload: _incomingStaffMeta, ...cleanData } = data || {};
    const qrToken = cleanData.qr_token && !explicitStaffId
      ? `QR-VERIFY-${staffId}`
      : cleanData.qr_token || `QR-VERIFY-${staffId}`;
    const newS: any = {
      ...cleanData,
      id: canonicalId,
      employee_id: staffId,
      staff_id: staffId,
      qr_token: qrToken,
      institution_id: instStringId,
      institutionId: instNumericId,
      metaPayload: {
        ...cleanData,
        id: canonicalId,
        institution_id: instStringId,
        employee_id: staffId,
        staff_id: staffId,
        qr_token: qrToken,
      },
    };
    delete newS._preserve_staff_id;
    delete newS.metaPayload._preserve_staff_id;

    const prevStaff = [...memoryStaff];
    if (existingSameIdIdx >= 0) {
      memoryStaff[existingSameIdIdx] = { ...memoryStaff[existingSameIdIdx], ...newS };
    } else {
      memoryStaff.unshift(newS);
    }
    await persistCollectionAsync('staff', memoryStaff);

    if (!isSqlConfigured || !db) {
      return newS;
    }
    try {
      const result = await withSqlWrite(async () => {
        // Match upsert strictly by primary record ID — never overwrite a different staff member
        const existingById = await db
          .select()
          .from(staff)
          .where(
            and(
              eq(staff.institutionId, instNumericId),
              sql`${staff.metaPayload}->>'id' = ${String(newS.id)}`
            )
          );
        if (existingById.length > 0) {
          return await db
            .update(staff)
            .set({
              fullNameEn: data.name_en || data.name_bn || 'Staff',
              mobile: data.mobile,
              email: data.email,
              metaPayload: newS.metaPayload,
            })
            .where(eq(staff.id, existingById[0].id))
            .returning();
        }

        // Authoritative SQL sequence & collision check under per-tenant lock
        if (!data._preserve_staff_id) {
          const sqlTenantRows = await db
            .select({ staffId: staff.staffId })
            .from(staff)
            .where(eq(staff.institutionId, instNumericId));
          const sqlUsed = new Set(sqlTenantRows.map((r) => String(r.staffId || '').trim()));
          if (!explicitStaffId || sqlUsed.has(staffId)) {
            staffId = generateDynamicStaffId({
              existingStaff: [...sameInstMemory, ...sqlTenantRows],
              tenantId: instStringId,
              numericInstId: instNumericId,
              sessionOrYear: data.session_id || data.academic_year,
            });
            newS.employee_id = staffId;
            newS.staff_id = staffId;
            newS.metaPayload.employee_id = staffId;
            newS.metaPayload.staff_id = staffId;
            newS.qr_token = `QR-VERIFY-${staffId}`;
            newS.metaPayload.qr_token = newS.qr_token;
            const memIdx = memoryStaff.findIndex((s) => s.id === canonicalId);
            if (memIdx >= 0) {
              memoryStaff[memIdx] = { ...memoryStaff[memIdx], ...newS };
              await persistCollectionAsync('staff', memoryStaff);
            }
          }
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
      const isMatch =
        t.id === id ||
        t.teacher_id === id ||
        t.legacy_teacher_id === id ||
        t.metaPayload?.legacy_teacher_id === id;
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
        const strMatch = or(
          eq(teachers.teacherId, id),
          sql`${teachers.metaPayload}->>'id' = ${String(id)}`,
          sql`${teachers.metaPayload}->>'legacy_teacher_id' = ${String(id)}`
        );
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
    delete safePatch.legacy_teacher_id;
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
        String(t.teacher_id || (t as any).teacherId || meta.teacher_id || '') === String(id) ||
        String(t.legacy_teacher_id || meta.legacy_teacher_id || '') === String(id);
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
            sql`${teachers.metaPayload}->>'id' = ${String(id)}`,
            sql`${teachers.metaPayload}->>'legacy_teacher_id' = ${String(id)}`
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
    delete safePatch.legacy_employee_id;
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
        String(s.staff_id || (s as any).staffId || s.employee_id || meta.staff_id || meta.employee_id || '') === String(id) ||
        String(s.legacy_employee_id || meta.legacy_employee_id || '') === String(id);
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
            sql`${staff.metaPayload}->>'id' = ${String(id)}`,
            sql`${staff.metaPayload}->>'legacy_employee_id' = ${String(id)}`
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
      const isMatch =
        s.id === id ||
        s.staff_id === id ||
        s.employee_id === id ||
        s.legacy_employee_id === id ||
        s.metaPayload?.legacy_employee_id === id ||
        String(s.id) === id;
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
        const strMatch = or(
          eq(staff.staffId, id),
          sql`${staff.metaPayload}->>'id' = ${String(id)}`,
          sql`${staff.metaPayload}->>'legacy_employee_id' = ${String(id)}`
        );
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

export function getMemoryTeachersSnapshot(): any[] {
  return [...memoryTeachers];
}

export async function replaceMemoryTeachersSnapshot(nextTeachers: any[]): Promise<void> {
  memoryTeachers = Array.isArray(nextTeachers) ? nextTeachers : memoryTeachers;
  await persistCollectionAsync('teachers', memoryTeachers);
}

export function getMemoryStaffSnapshot(): any[] {
  return [...memoryStaff];
}

export async function replaceMemoryStaffSnapshot(nextStaff: any[]): Promise<void> {
  memoryStaff = Array.isArray(nextStaff) ? nextStaff : memoryStaff;
  await persistCollectionAsync('staff', memoryStaff);
}


