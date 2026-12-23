import { and, eq, or, sql } from 'drizzle-orm';
import { db, isSqlConfigured, isSqlAvailable, withDbRetry, withSqlWrite, withSequenceHeal, handleSqlWriteError, handleSqlWriteErrorWithRollback } from './index.ts';
import { admissions } from './schema.ts';
import { initialAdmissions } from '../mock/initialData.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';

let memoryAdmissions: any[] = loadCollectionSync('admissions', initialAdmissions);

export async function createAdmission(data: any, options?: { allowOverwrite?: boolean }) {
  const instNumericId = await resolveInstitutionNumericId(data.institution_id || data.institutionId);
  const instStringId = resolveInstitutionStringId(instNumericId);
  const allowOverwrite = Boolean(options?.allowOverwrite);

  return withKeyLock(`admissions:${instStringId}`, async () => {
    const defaultClassForTenant =
      instStringId === 'inst-002'
        ? 'cls-qwm-01'
        : instStringId === 'inst-003'
        ? 'cls-cdt-01'
        : instStringId === 'inst-004'
        ? 'cls-kg-01'
        : instStringId === 'inst-005'
        ? 'cls-tec-01'
        : 'cls-nurani-1';

    const rawId = data.id || `adm-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    let applicationNo = String(data.application_no || data.applicationNo || `ADM-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`).trim();
    const applicantNameBn = data.applicant_name_bn || data.applicantNameBn || '';
    const applicantNameEn = data.applicant_name_en || data.applicantNameEn || applicantNameBn || 'Applicant';
    const guardianName = data.father_name || data.father_name_bn || data.father_name_en || data.guardianName || 'অভিভাবক';
    const guardianMobile = data.guardian_mobile || data.mobile || data.guardianMobile || '';
    const classApplied = data.class_id || data.classApplied || data.applied_class_id || defaultClassForTenant;
    const status = data.workflow_status || data.status || 'Submitted';

    const existingSameIdIdx = memoryAdmissions.findIndex(
      a => a.id === rawId && (a.institution_id || 'inst-001') === instStringId
    );

    if (existingSameIdIdx >= 0 && !allowOverwrite) {
      const conflictErr: any = new Error('এই আইডি দিয়ে ইতোমধ্যেই একটি ভর্তি আবেদন সংরক্ষিত রয়েছে।');
      conflictErr.code = 'DUPLICATE_ADMISSION_ID';
      conflictErr.statusCode = 409;
      throw conflictErr;
    }

    if (existingSameIdIdx < 0) {
      const usedAppNos = new Set(
        memoryAdmissions
          .filter(a => (a.institution_id || 'inst-001') === instStringId && a.id !== rawId)
          .map(a => String(a.application_no || a.applicationNo || '').trim())
          .filter(Boolean)
      );
      if (usedAppNos.has(applicationNo)) {
        const match = applicationNo.match(/^(.*?)(\d+)$/);
        const base = match ? match[1] : `${applicationNo}-`;
        let seq = match ? parseInt(match[2], 10) : 101;
        while (usedAppNos.has(`${base}${seq}`)) {
          seq += 1;
        }
        applicationNo = `${base}${seq}`;
      }
    }

    const newAdm = {
      ...data,
      id: rawId,
      institution_id: instStringId,
      institutionId: instNumericId,
      application_no: applicationNo,
      applicant_name_bn: applicantNameBn,
      applicant_name_en: applicantNameEn,
      guardian_mobile: guardianMobile,
      workflow_status: status,
      status,
      metaPayload: {
        ...data,
        id: rawId,
        institution_id: instStringId,
        application_no: applicationNo,
        applicant_name_bn: applicantNameBn,
        applicant_name_en: applicantNameEn,
        guardian_mobile: guardianMobile,
        workflow_status: status,
        status,
      }
    };

    if (!isSqlConfigured || !db) {
      if (existingSameIdIdx >= 0) {
        memoryAdmissions[existingSameIdIdx] = { ...memoryAdmissions[existingSameIdIdx], ...newAdm };
      } else {
        memoryAdmissions.unshift(newAdm);
      }
      await persistCollectionAsync('admissions', memoryAdmissions);
      return newAdm;
    }

    try {
      const result = await withSqlWrite(async () => {
        const existingSql = await db
          .select({ id: admissions.id })
          .from(admissions)
          .where(
            and(
              eq(admissions.institutionId, instNumericId),
              sql`${admissions.metaPayload}->>'id' = ${String(newAdm.id)}`
            )
          );

        if (existingSql.length > 0) {
          if (!allowOverwrite) {
            const conflictErr: any = new Error('এই আইডি দিয়ে ইতোমধ্যেই একটি ভর্তি আবেদন সংরক্ষিত রয়েছে।');
            conflictErr.code = 'DUPLICATE_ADMISSION_ID';
            conflictErr.statusCode = 409;
            throw conflictErr;
          }
          return await db
            .update(admissions)
            .set({
              applicantNameBn,
              applicantNameEn,
              guardianName,
              guardianMobile,
              classApplied,
              metaPayload: newAdm.metaPayload,
              status,
            })
            .where(eq(admissions.id, existingSql[0].id))
            .returning();
        }

        const sqlTenantRows = await db
          .select({ applicationNo: admissions.applicationNo })
          .from(admissions)
          .where(eq(admissions.institutionId, instNumericId));
        const sqlUsedNos = new Set(sqlTenantRows.map(r => String(r.applicationNo || '').trim()));
        if (sqlUsedNos.has(applicationNo)) {
          const match = applicationNo.match(/^(.*?)(\d+)$/);
          const base = match ? match[1] : `${applicationNo}-`;
          let seq = match ? parseInt(match[2], 10) : 101;
          while (sqlUsedNos.has(`${base}${seq}`)) {
            seq += 1;
          }
          applicationNo = `${base}${seq}`;
          newAdm.application_no = applicationNo;
          newAdm.metaPayload.application_no = applicationNo;
        }

        return await withSequenceHeal('admissions', () =>
          db.insert(admissions)
            .values({
              institutionId: instNumericId,
              applicationNo,
              applicantNameBn,
              applicantNameEn,
              guardianName,
              guardianMobile,
              classApplied,
              metaPayload: newAdm.metaPayload,
              status,
            })
            .returning()
        );
      });
      if (existingSameIdIdx >= 0) {
        memoryAdmissions[existingSameIdIdx] = { ...memoryAdmissions[existingSameIdIdx], ...newAdm };
      } else {
        memoryAdmissions.unshift(newAdm);
      }
      await persistCollectionAsync('admissions', memoryAdmissions);
      return { ...newAdm, db_id: result[0]?.id };
    } catch (err: any) {
      if (err?.code === 'DUPLICATE_ADMISSION_ID') {
        throw err;
      }
      handleSqlWriteError('admissions.create', err);
      if (existingSameIdIdx >= 0) {
        memoryAdmissions[existingSameIdIdx] = { ...memoryAdmissions[existingSameIdIdx], ...newAdm };
      } else {
        memoryAdmissions.unshift(newAdm);
      }
      await persistCollectionAsync('admissions', memoryAdmissions);
      return newAdm;
    }
  });
}

export async function getAdmissions(tenantId?: string | number) {
  let targetNumId: number | null = null;
  let targetStringId: string | null = null;

  if (tenantId) {
    targetNumId = await resolveInstitutionNumericId(tenantId);
    targetStringId = resolveInstitutionStringId(targetNumId);
  }

  if (!isSqlAvailable()) {
    if (targetStringId) {
      return memoryAdmissions.filter(a => (a.institution_id || 'inst-001') === targetStringId || a.institutionId === targetNumId);
    }
    return memoryAdmissions;
  }

  try {
    const res: any[] = await withDbRetry(async () => {
      const query = db.select().from(admissions);
      if (targetNumId !== null) {
        return await query.where(eq(admissions.institutionId, targetNumId));
      }
      return await query;
    });
    return res;
  } catch {
    if (targetStringId) {
      return memoryAdmissions.filter(a => (a.institution_id || 'inst-001') === targetStringId || a.institutionId === targetNumId);
    }
    return memoryAdmissions;
  }
}

export async function getAdmissionById(id: string, tenantId: string | number) {
  const list = await getAdmissions(tenantId);
  return (
    (list || []).find((a: any) => {
      const meta = a.metaPayload || {};
      return (
        String(a.id) === String(id) ||
        String(meta.id || '') === String(id) ||
        String(a.application_no || a.applicationNo || meta.application_no || '') === String(id)
      );
    }) || null
  );
}

export async function updateAdmission(id: string, data: any, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : await resolveInstitutionNumericId(data?.institution_id || data?.institutionId);
  const targetStringId = resolveInstitutionStringId(targetNumId);

  return withKeyLock(`admissions:${targetStringId}`, async () => {
    const safePatch: Record<string, any> = { ...(data || {}) };
    delete safePatch.institution_id;
    delete safePatch.institutionId;
    delete safePatch.id;
    delete safePatch.db_id;
    delete safePatch.application_no;
    delete safePatch.applicationNo;
    safePatch.updated_at = new Date().toISOString();

    const prevAdmissions = [...memoryAdmissions];
    let updatedRecord: any = null;
    let foundInMemory = false;
    memoryAdmissions = memoryAdmissions.map(a => {
      const meta = a.metaPayload || {};
      const isMatch =
        String(a.id) === String(id) ||
        String(meta.id || '') === String(id) ||
        String(a.application_no || a.applicationNo || meta.application_no || '') === String(id);
      const isSameTenant = !tenantId || (a.institution_id || 'inst-001') === targetStringId || a.institutionId === targetNumId;
      if (isMatch && isSameTenant) {
        foundInMemory = true;
        const mergedMeta = {
          ...meta,
          ...a,
          ...safePatch,
          id: meta.id || a.id,
          application_no: meta.application_no || a.application_no || a.applicationNo,
          institution_id: targetStringId,
        };
        delete mergedMeta.metaPayload;
        updatedRecord = {
          ...a,
          ...safePatch,
          institution_id: targetStringId,
          institutionId: targetNumId,
          metaPayload: mergedMeta,
        };
        return updatedRecord;
      }
      return a;
    });
    if (foundInMemory) {
      await persistCollectionAsync('admissions', memoryAdmissions);
    }

    if (!isSqlConfigured || !db) {
      return foundInMemory ? updatedRecord : null;
    }

    try {
      return await withSqlWrite(async () => {
        const numId = Number(id);
        let existingSqlRow: any = null;
        if (!isNaN(numId) && Number.isInteger(numId)) {
          const cond = tenantId ? and(eq(admissions.id, numId), eq(admissions.institutionId, targetNumId)) : eq(admissions.id, numId);
          const rows = await db.select().from(admissions).where(cond);
          existingSqlRow = rows[0] || null;
        }
        if (!existingSqlRow) {
          const idOrAppNo = or(eq(admissions.applicationNo, String(id)), sql`${admissions.metaPayload}->>'id' = ${String(id)}`);
          const cond = tenantId ? and(idOrAppNo, eq(admissions.institutionId, targetNumId)) : idOrAppNo;
          const rows = await db.select().from(admissions).where(cond);
          existingSqlRow = rows[0] || null;
        }

        if (!existingSqlRow) {
          if (foundInMemory && updatedRecord) {
            const metaToSave = updatedRecord.metaPayload || updatedRecord;
            const inserted = await withSequenceHeal('admissions', () =>
              db
                .insert(admissions)
                .values({
                  institutionId: targetNumId,
                  applicationNo: String(updatedRecord.application_no || updatedRecord.applicationNo || id),
                  applicantNameBn: updatedRecord.applicant_name_bn || updatedRecord.applicantNameBn || '',
                  applicantNameEn: updatedRecord.applicant_name_en || updatedRecord.applicantNameEn || updatedRecord.applicant_name_bn || 'Applicant',
                  guardianName: updatedRecord.father_name || updatedRecord.father_name_bn || updatedRecord.guardianName || 'অভিভাবক',
                  guardianMobile: updatedRecord.guardian_mobile || updatedRecord.mobile || '',
                  classApplied: updatedRecord.class_id || updatedRecord.classApplied || 'cls-nurani-1',
                  metaPayload: metaToSave,
                  status: updatedRecord.workflow_status || updatedRecord.status || 'Submitted',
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
          application_no: existingSqlRow.applicationNo || existingMeta.application_no,
          institution_id: targetStringId,
        };
        const updatePayload: any = {
          metaPayload: mergedMeta,
        };
        if (safePatch.workflow_status || safePatch.status) {
          updatePayload.status = safePatch.workflow_status || safePatch.status;
        }
        if (safePatch.guardian_mobile) {
          updatePayload.guardianMobile = safePatch.guardian_mobile;
        }
        if (safePatch.applicant_name_bn || safePatch.applicantNameBn) {
          updatePayload.applicantNameBn = safePatch.applicant_name_bn || safePatch.applicantNameBn;
        }
        if (safePatch.applicant_name_en || safePatch.applicantNameEn) {
          updatePayload.applicantNameEn = safePatch.applicant_name_en || safePatch.applicantNameEn;
        }
        if (safePatch.father_name || safePatch.father_name_bn || safePatch.guardianName) {
          updatePayload.guardianName =
            safePatch.father_name || safePatch.father_name_bn || safePatch.guardianName;
        }
        if (safePatch.class_id || safePatch.classApplied || safePatch.applied_class_id) {
          updatePayload.classApplied =
            safePatch.class_id || safePatch.classApplied || safePatch.applied_class_id;
        }

        const rows = await db
          .update(admissions)
          .set(updatePayload)
          .where(and(eq(admissions.id, existingSqlRow.id), eq(admissions.institutionId, targetNumId)))
          .returning();
        return rows[0] || updatedRecord;
      });
    } catch (err) {
      await handleSqlWriteErrorWithRollback('admissions.update', err, async () => {
        if (foundInMemory) {
          memoryAdmissions = prevAdmissions;
          await persistCollectionAsync('admissions', memoryAdmissions);
        }
      });
      return foundInMemory ? updatedRecord : null;
    }
  });
}

export async function deleteAdmission(id: string, tenantId?: string | number) {
  const targetNumId = tenantId ? await resolveInstitutionNumericId(tenantId) : null;
  const targetStringId = targetNumId ? resolveInstitutionStringId(targetNumId) : null;
  const lockKey = `admissions:${targetStringId || 'global'}`;

  return withKeyLock(lockKey, async () => {
    const prevAdmissions = [...memoryAdmissions];
    memoryAdmissions = memoryAdmissions.filter(a => {
      const meta = a.metaPayload || {};
      const isMatch =
        String(a.id) === String(id) ||
        String(meta.id || '') === String(id) ||
        String(a.application_no || a.applicationNo || meta.application_no || '') === String(id);
      if (!isMatch) return true;
      if (targetStringId && (a.institution_id || 'inst-001') !== targetStringId && a.institutionId !== targetNumId) {
        return true;
      }
      return false;
    });
    await persistCollectionAsync('admissions', memoryAdmissions);

    if (!isSqlConfigured || !db) return { success: true };
    try {
      await withSqlWrite(async () => {
        const numId = Number(id);
        if (!isNaN(numId) && Number.isInteger(numId)) {
          const cond = targetNumId !== null ? and(eq(admissions.id, numId), eq(admissions.institutionId, targetNumId)) : eq(admissions.id, numId);
          await db.delete(admissions).where(cond);
        } else {
          const idOrAppNo = or(eq(admissions.applicationNo, id), sql`${admissions.metaPayload}->>'id' = ${id}`);
          const cond = targetNumId !== null ? and(idOrAppNo, eq(admissions.institutionId, targetNumId)) : idOrAppNo;
          await db.delete(admissions).where(cond);
        }
      });
      return { success: true };
    } catch (err) {
      await handleSqlWriteErrorWithRollback('admissions.delete', err, async () => {
        memoryAdmissions = prevAdmissions;
        await persistCollectionAsync('admissions', memoryAdmissions);
      });
      return { success: true };
    }
  });
}

export function getMemoryAdmissionsSnapshot(): any[] {
  return [...memoryAdmissions];
}

export async function replaceMemoryAdmissionsSnapshot(next: any[]): Promise<void> {
  memoryAdmissions = Array.isArray(next) ? [...next] : [];
  await persistCollectionAsync('admissions', memoryAdmissions);
}



