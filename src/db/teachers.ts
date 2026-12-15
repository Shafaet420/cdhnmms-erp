import { and, eq, or, sql } from 'drizzle-orm';
import { db, isSqlAvailable, withDbRetry } from './index.ts';
import { teachers, staff } from './schema.ts';
import { initialTeachers, initialStaff } from '../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';

let memoryTeachers: any[] = loadCollectionSync('teachers', initialTeachers);
let memoryStaff: any[] = loadCollectionSync('staff', initialStaff);

export async function createTeacher(data: any) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);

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

  if (!isSqlAvailable()) {
    return newT;
  }
  try {
    const result = await withDbRetry(async () => {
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
      return await db.insert(teachers)
        .values({
          institutionId: instNumericId,
          teacherId: newT.teacher_id,
          fullNameEn: data.name_en || data.name_bn || 'Teacher',
          mobile: data.mobile,
          email: data.email,
          metaPayload: newT.metaPayload,
        })
        .returning();
    });
    return { ...newT, db_id: result[0]?.id };
  } catch {
    return newT;
  }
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

  if (!isSqlAvailable()) {
    return newS;
  }
  try {
    const result = await withDbRetry(async () => {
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
      return await db.insert(staff)
        .values({
          institutionId: instNumericId,
          staffId: newS.staff_id,
          fullNameEn: data.name_en || data.name_bn || 'Staff',
          mobile: data.mobile,
          email: data.email,
          metaPayload: newS.metaPayload,
        })
        .returning();
    });
    return { ...newS, db_id: result[0]?.id };
  } catch {
    return newS;
  }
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

  memoryTeachers = memoryTeachers.filter(t => {
    const isMatch = t.id === id || t.teacher_id === id;
    if (!isMatch) return true;
    if (targetStringId && (t.institution_id || 'inst-001') !== targetStringId && t.institutionId !== targetNumId) {
      return true;
    }
    return false;
  });
  await persistCollectionAsync('teachers', memoryTeachers);

  if (!isSqlAvailable()) return { success: true };
  try {
    await withDbRetry(async () => {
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
  } catch {
    return { success: true };
  }
}

export async function updateTeacher(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  let foundInMemory = false;
  let updatedRecord: any = data;
  memoryTeachers = memoryTeachers.map(t => {
    const isMatch = t.id === id || t.teacher_id === id;
    const isSameTenant = !targetStringId || (t.institution_id || 'inst-001') === targetStringId || t.institutionId === targetNumId;
    if (isMatch && isSameTenant) {
      foundInMemory = true;
      const { metaPayload: _existingMeta, ...tWithoutMeta } = t || {};
      const { metaPayload: _incomingMeta, ...dataWithoutMeta } = data || {};
      const mergedMeta: any = { ...(t?.metaPayload || {}), ...tWithoutMeta, ...dataWithoutMeta };
      delete mergedMeta.metaPayload;
      updatedRecord = {
        ...tWithoutMeta,
        ...dataWithoutMeta,
        metaPayload: mergedMeta,
      };
      return updatedRecord;
    }
    return t;
  });

  if (!foundInMemory) {
    return await createTeacher({
      ...data,
      id: data.id || id,
      institution_id: targetStringId || data.institution_id || 'inst-001',
    });
  }
  await persistCollectionAsync('teachers', memoryTeachers);

  if (!isSqlAvailable()) return updatedRecord;
  try {
    await withDbRetry(async () => {
      const numId = Number(id);
      const updatePayload: any = {
        metaPayload: updatedRecord.metaPayload || updatedRecord,
      };
      if (data.name_en) updatePayload.fullNameEn = data.name_en;
      if (data.mobile) updatePayload.mobile = data.mobile;
      if (data.email) updatePayload.email = data.email;
      if (data.status) updatePayload.status = data.status;

      const strMatch = or(eq(teachers.teacherId, id), sql`${teachers.metaPayload}->>'id' = ${String(id)}`);
      if (!isNaN(numId)) {
        const cond = targetNumId !== null ? and(eq(teachers.id, numId), eq(teachers.institutionId, targetNumId)) : eq(teachers.id, numId);
        await db.update(teachers).set(updatePayload).where(cond);
      } else {
        const cond = targetNumId !== null ? and(strMatch, eq(teachers.institutionId, targetNumId)) : strMatch;
        await db.update(teachers).set(updatePayload).where(cond);
      }
    });
    return updatedRecord;
  } catch {
    return updatedRecord;
  }
}

export async function updateStaff(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  let foundInMemory = false;
  let updatedRecord: any = data;
  memoryStaff = memoryStaff.map(s => {
    const isMatch = s.id === id || s.staff_id === id || s.employee_id === id;
    const isSameTenant = !targetStringId || (s.institution_id || 'inst-001') === targetStringId || s.institutionId === targetNumId;
    if (isMatch && isSameTenant) {
      foundInMemory = true;
      const { metaPayload: _existingMeta, ...sWithoutMeta } = s || {};
      const { metaPayload: _incomingMeta, ...dataWithoutMeta } = data || {};
      const mergedMeta: any = { ...(s?.metaPayload || {}), ...sWithoutMeta, ...dataWithoutMeta };
      delete mergedMeta.metaPayload;
      updatedRecord = {
        ...sWithoutMeta,
        ...dataWithoutMeta,
        metaPayload: mergedMeta,
      };
      return updatedRecord;
    }
    return s;
  });

  if (!foundInMemory) {
    return await createStaff({
      ...data,
      id: data.id || id,
      institution_id: targetStringId || data.institution_id || 'inst-001',
    });
  }
  await persistCollectionAsync('staff', memoryStaff);

  if (!isSqlAvailable()) return updatedRecord;
  try {
    await withDbRetry(async () => {
      const numId = Number(id);
      const updatePayload: any = {
        metaPayload: updatedRecord.metaPayload || updatedRecord,
      };
      if (data.name_en) updatePayload.fullNameEn = data.name_en;
      if (data.mobile) updatePayload.mobile = data.mobile;
      if (data.email) updatePayload.email = data.email;
      if (data.status) updatePayload.status = data.status;

      const strMatch = or(eq(staff.staffId, id), sql`${staff.metaPayload}->>'id' = ${String(id)}`);
      if (!isNaN(numId)) {
        const cond = targetNumId !== null ? and(eq(staff.id, numId), eq(staff.institutionId, targetNumId)) : eq(staff.id, numId);
        await db.update(staff).set(updatePayload).where(cond);
      } else {
        const cond = targetNumId !== null ? and(strMatch, eq(staff.institutionId, targetNumId)) : strMatch;
        await db.update(staff).set(updatePayload).where(cond);
      }
    });
    return updatedRecord;
  } catch {
    return updatedRecord;
  }
}

export async function deleteStaff(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;

  memoryStaff = memoryStaff.filter(s => {
    const isMatch = s.id === id || s.staff_id === id || s.employee_id === id || String(s.id) === id;
    if (!isMatch) return true;
    if (targetStringId && (s.institution_id || 'inst-001') !== targetStringId && s.institutionId !== targetNumId) {
      return true;
    }
    return false;
  });
  await persistCollectionAsync('staff', memoryStaff);

  if (!isSqlAvailable()) return { success: true };
  try {
    await withDbRetry(async () => {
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
  } catch {
    return { success: true };
  }
}

