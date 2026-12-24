import fs from 'fs';
import path from 'path';
import { and, eq } from 'drizzle-orm';
import { db, isSqlConfigured, isSqlAvailable, withDbRetry, withSqlWrite } from './index.ts';
import {
  students,
  teachers,
  staff,
  feeInvoices,
  accountingTransactions,
  examMarks,
  attendanceRecords,
  admissions,
  parentTeacherMessages,
} from './schema.ts';
import { resolveInstitutionStringId } from './tenant.ts';
import { withKeyLock } from '../server/concurrencyLock.ts';
import { getMemoryStudentsSnapshot, replaceMemoryStudentsSnapshot } from './students.ts';
import {
  getMemoryTeachersSnapshot,
  replaceMemoryTeachersSnapshot,
  getMemoryStaffSnapshot,
  replaceMemoryStaffSnapshot,
} from './teachers.ts';
import { financeInvoicesMemory, persistInvoicesMemoryAsync } from './finance/financeInvoicesReadCreate.ts';
import { getMemoryTransactionsSnapshot, replaceMemoryTransactionsSnapshot } from './finance/financeTransactions.ts';
import { getMemoryMarksSnapshot, replaceMemoryMarksSnapshot } from './exams.ts';
import { getMemoryAttendanceSnapshot, replaceMemoryAttendanceSnapshot } from './attendance.ts';
import { getMemoryAdmissionsSnapshot, replaceMemoryAdmissionsSnapshot } from './admissions.ts';
import { getMemoryMessagesSnapshot, replaceMemoryMessagesSnapshot } from './messages.ts';
import {
  generateDynamicStudentId,
  generateDynamicTeacherId,
  generateDynamicStaffId,
  isCanonicalStudentIdForInstitution,
  isCanonicalTeacherIdForInstitution,
  isCanonicalStaffIdForInstitution,
  normalizeStudentIdYear,
} from '../utils/studentIdGenerator.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');

let diskMigrationDone = false;
let sqlMigrationDone = false;

type EntityKind = 'student' | 'teacher' | 'staff';

interface MigrationSummary {
  migratedStudents: number;
  migratedTeachers: number;
  migratedStaff: number;
  updatedReferences: number;
}

interface EntityUpdate {
  row: any;
  oldId: string;
  newId: string;
  legacyId: string;
  nextQr: string;
}

function getRowCode(row: any, kind: EntityKind): string {
  const meta = row?.metaPayload && typeof row.metaPayload === 'object' ? row.metaPayload : {};
  if (kind === 'student') return String(row?.studentId || row?.student_id || meta.student_id || '').trim();
  if (kind === 'teacher') return String(row?.teacherId || row?.teacher_id || meta.teacher_id || '').trim();
  return String(row?.staffId || row?.employee_id || row?.staff_id || meta.employee_id || meta.staff_id || '').trim();
}

function getExistingLegacyCode(row: any, kind: EntityKind): string {
  const meta = row?.metaPayload && typeof row.metaPayload === 'object' ? row.metaPayload : {};
  if (kind === 'student') return String(meta.legacy_student_id || row?.legacy_student_id || '').trim();
  if (kind === 'teacher') return String(meta.legacy_teacher_id || row?.legacy_teacher_id || '').trim();
  return String(meta.legacy_employee_id || row?.legacy_employee_id || '').trim();
}

function isCanonicalForKind(code: string, kind: EntityKind, tenantId: string, numericInstId?: number | null): boolean {
  if (kind === 'student') return isCanonicalStudentIdForInstitution(code, tenantId, numericInstId);
  if (kind === 'teacher') return isCanonicalTeacherIdForInstitution(code, tenantId, numericInstId);
  return isCanonicalStaffIdForInstitution(code, tenantId, numericInstId);
}

function generateForKind(
  kind: EntityKind,
  workingExisting: any[],
  tenantId: string,
  numericInstId: number | null | undefined,
  year: string
): string {
  if (kind === 'student') {
    return generateDynamicStudentId({ existingStudents: workingExisting, tenantId, numericInstId, sessionOrYear: year });
  }
  if (kind === 'teacher') {
    return generateDynamicTeacherId({ existingTeachers: workingExisting, tenantId, numericInstId, sessionOrYear: year });
  }
  return generateDynamicStaffId({ existingStaff: workingExisting, tenantId, numericInstId, sessionOrYear: year });
}

function extractYearFromRecord(row: any, oldId: string): string {
  const meta = row?.metaPayload && typeof row.metaPayload === 'object' ? row.metaPayload : {};
  const candidates = [
    meta.session_id,
    row?.session_id,
    meta.academic_year,
    row?.academic_year,
    meta.admission_date,
    row?.admission_date,
    meta.joining_date,
    row?.joining_date,
    oldId,
    meta.created_at,
    row?.created_at,
    row?.createdAt instanceof Date ? row.createdAt.toISOString() : row?.createdAt,
  ];
  for (const c of candidates) {
    const m = String(c ?? '').trim().match(/\b(20\d{2}|19\d{2})\b/);
    if (m) return m[1];
  }
  return normalizeStudentIdYear(undefined);
}

function nextQrToken(existingToken: unknown, oldId: string, newId: string): string {
  const token = String(existingToken || '').trim();
  if (!token) return `QR-VERIFY-${newId}`;
  if (oldId && token.includes(oldId)) return token.split(oldId).join(newId);
  return token;
}

function buildEntityIdMigrations(
  rows: any[],
  kind: EntityKind,
  tenantId: string,
  numericInstId?: number | null
): { idMap: Map<string, string>; updates: EntityUpdate[] } {
  const idMap = new Map<string, string>();
  const updates: EntityUpdate[] = [];
  const canonicalRows: any[] = [];
  const legacyRows: any[] = [];

  for (const r of rows) {
    const curId = getRowCode(r, kind);
    if (isCanonicalForKind(curId, kind, tenantId, numericInstId)) {
      canonicalRows.push(r);
    } else {
      legacyRows.push(r);
    }
  }

  if (legacyRows.length === 0) return { idMap, updates };

  legacyRows.sort((a, b) => {
    const aTime = Date.parse(String(a?.createdAt || a?.created_at || a?.metaPayload?.created_at || '')) || 0;
    const bTime = Date.parse(String(b?.createdAt || b?.created_at || b?.metaPayload?.created_at || '')) || 0;
    if (aTime !== bTime) return aTime - bTime;
    return String(a?.id ?? '').localeCompare(String(b?.id ?? ''));
  });

  const workingExisting: any[] = [...canonicalRows];

  for (const row of legacyRows) {
    const meta = row?.metaPayload && typeof row.metaPayload === 'object' ? row.metaPayload : {};
    const oldId = getRowCode(row, kind);
    const year = extractYearFromRecord(row, oldId);
    const newId = generateForKind(kind, workingExisting, tenantId, numericInstId, year);
    const legacyId = getExistingLegacyCode(row, kind) || oldId;
    const nextQr = nextQrToken(meta.qr_token || row?.qr_token, oldId, newId);

    if (oldId && oldId !== newId) idMap.set(oldId, newId);
    updates.push({ row, oldId, newId, legacyId, nextQr });

    if (kind === 'student') workingExisting.push({ student_id: newId, studentId: newId });
    else if (kind === 'teacher') workingExisting.push({ teacher_id: newId, teacherId: newId });
    else workingExisting.push({ employee_id: newId, staff_id: newId, staffId: newId });
  }

  return { idMap, updates };
}

function remapObjectFields(
  obj: any,
  idMap: Map<string, string>,
  fields: string[]
): { changed: boolean; next: any } {
  if (!obj || typeof obj !== 'object') return { changed: false, next: obj };
  let changed = false;
  const copy = { ...obj };
  for (const key of fields) {
    const val = copy[key];
    if (typeof val === 'string' && idMap.has(val)) {
      copy[key] = idMap.get(val);
      changed = true;
    }
  }
  if (copy.metaPayload && typeof copy.metaPayload === 'object') {
    const inner = remapObjectFields(copy.metaPayload, idMap, fields);
    if (inner.changed) {
      copy.metaPayload = inner.next;
      changed = true;
    }
  }
  return { changed, next: copy };
}

async function backupDiskFileOnce(fileName: string): Promise<void> {
  try {
    const srcPath = path.resolve(DATA_DIR, fileName);
    const bakName = fileName.replace(/\.json$/i, '.pre_id_migration.bak.json');
    const bakPath = path.resolve(DATA_DIR, bakName);
    if (
      srcPath.startsWith(DATA_DIR + path.sep) &&
      bakPath.startsWith(DATA_DIR + path.sep) &&
      fs.existsSync(srcPath) &&
      !fs.existsSync(bakPath)
    ) {
      await fs.promises.copyFile(srcPath, bakPath);
    }
  } catch (err) {
    console.warn(`[EntityIdMigration] Backup notice (${fileName}):`, err);
  }
}

function mergePerInstMap(target: Map<string, Map<string, string>>, instStr: string, src: Map<string, string>) {
  if (src.size === 0) return;
  const dest = target.get(instStr) || new Map<string, string>();
  for (const [k, v] of src.entries()) dest.set(k, v);
  target.set(instStr, dest);
}

function planDiskEntity(rows: any[], kind: EntityKind) {
  const byInst = new Map<string, any[]>();
  for (const r of rows) {
    const instStr = resolveInstitutionStringId(r?.institution_id || r?.metaPayload?.institution_id || r?.institutionId || 'inst-001');
    const bucket = byInst.get(instStr) || [];
    bucket.push(r);
    byInst.set(instStr, bucket);
  }

  const perInstMaps = new Map<string, Map<string, string>>();
  const patchByRef = new Map<any, { newId: string; legacyId: string; nextQr: string }>();
  let count = 0;

  for (const [instStr, instRows] of byInst.entries()) {
    const { idMap, updates } = buildEntityIdMigrations(instRows, kind, instStr, null);
    if (updates.length === 0) continue;
    perInstMaps.set(instStr, idMap);
    count += updates.length;
    for (const u of updates) {
      patchByRef.set(u.row, { newId: u.newId, legacyId: u.legacyId, nextQr: u.nextQr });
    }
  }
  return { perInstMaps, patchByRef, count };
}

async function migrateDiskAndMemoryStore(): Promise<MigrationSummary> {
  if (diskMigrationDone) {
    return { migratedStudents: 0, migratedTeachers: 0, migratedStaff: 0, updatedReferences: 0 };
  }

  const currentStudents = getMemoryStudentsSnapshot();
  const currentTeachers = getMemoryTeachersSnapshot();
  const currentStaff = getMemoryStaffSnapshot();

  const studentPlan = planDiskEntity(currentStudents, 'student');
  const teacherPlan = planDiskEntity(currentTeachers, 'teacher');
  const staffPlan = planDiskEntity(currentStaff, 'staff');

  if (studentPlan.count === 0 && teacherPlan.count === 0 && staffPlan.count === 0) {
    diskMigrationDone = true;
    return { migratedStudents: 0, migratedTeachers: 0, migratedStaff: 0, updatedReferences: 0 };
  }

  // Update primary entity snapshots + create one-time safety backups
  if (studentPlan.count > 0) {
    await backupDiskFileOnce('db_students.json');
    const nextStudents = currentStudents.map((s) => {
      const patch = studentPlan.patchByRef.get(s);
      if (!patch) return s;
      const meta = s?.metaPayload && typeof s.metaPayload === 'object' ? s.metaPayload : {};
      return {
        ...s,
        student_id: patch.newId,
        ...(s.studentId !== undefined ? { studentId: patch.newId } : {}),
        legacy_student_id: patch.legacyId,
        qr_token: patch.nextQr,
        metaPayload: { ...meta, student_id: patch.newId, legacy_student_id: patch.legacyId, qr_token: patch.nextQr },
      };
    });
    await replaceMemoryStudentsSnapshot(nextStudents);
  }

  if (teacherPlan.count > 0) {
    await backupDiskFileOnce('db_teachers.json');
    const nextTeachers = currentTeachers.map((t) => {
      const patch = teacherPlan.patchByRef.get(t);
      if (!patch) return t;
      const meta = t?.metaPayload && typeof t.metaPayload === 'object' ? t.metaPayload : {};
      return {
        ...t,
        teacher_id: patch.newId,
        ...(t.teacherId !== undefined ? { teacherId: patch.newId } : {}),
        legacy_teacher_id: patch.legacyId,
        qr_token: patch.nextQr,
        metaPayload: { ...meta, teacher_id: patch.newId, legacy_teacher_id: patch.legacyId, qr_token: patch.nextQr },
      };
    });
    await replaceMemoryTeachersSnapshot(nextTeachers);
  }

  if (staffPlan.count > 0) {
    await backupDiskFileOnce('db_staff.json');
    const nextStaff = currentStaff.map((s) => {
      const patch = staffPlan.patchByRef.get(s);
      if (!patch) return s;
      const meta = s?.metaPayload && typeof s.metaPayload === 'object' ? s.metaPayload : {};
      return {
        ...s,
        employee_id: patch.newId,
        staff_id: patch.newId,
        ...(s.staffId !== undefined ? { staffId: patch.newId } : {}),
        legacy_employee_id: patch.legacyId,
        qr_token: patch.nextQr,
        metaPayload: {
          ...meta,
          employee_id: patch.newId,
          staff_id: patch.newId,
          legacy_employee_id: patch.legacyId,
          qr_token: patch.nextQr,
        },
      };
    });
    await replaceMemoryStaffSnapshot(nextStaff);
  }

  // Merge per-institution ID maps for cascading across linked memory + disk collections
  const combinedMaps = new Map<string, Map<string, string>>();
  for (const m of [studentPlan.perInstMaps, teacherPlan.perInstMaps, staffPlan.perInstMaps]) {
    for (const [instStr, idMap] of m.entries()) mergePerInstMap(combinedMaps, instStr, idMap);
  }

  let updatedReferences = 0;

  const cascadeMemoryCollection = async (
    items: any[],
    maps: Map<string, Map<string, string>>,
    fields: string[],
    save: (next: any[]) => Promise<void>
  ) => {
    if (maps.size === 0 || !Array.isArray(items) || items.length === 0) return;
    let colChanged = false;
    const nextItems = items.map((item) => {
      const instStr = resolveInstitutionStringId(
        item?.institution_id || item?.metaPayload?.institution_id || item?.institutionId || 'inst-001'
      );
      const idMap = maps.get(instStr);
      if (!idMap || idMap.size === 0) return item;
      const { changed, next } = remapObjectFields(item, idMap, fields);
      if (changed) {
        colChanged = true;
        updatedReferences += 1;
      }
      return next;
    });
    if (colChanged) await save(nextItems);
  };

  await cascadeMemoryCollection(
    financeInvoicesMemory.items,
    studentPlan.perInstMaps,
    ['student_id', 'studentId'],
    async (next) => {
      financeInvoicesMemory.items = next;
      await persistInvoicesMemoryAsync();
    }
  );
  await cascadeMemoryCollection(
    getMemoryTransactionsSnapshot(),
    combinedMaps,
    ['student_id', 'studentId', 'person_id', 'teacher_id', 'employee_id', 'staff_id'],
    replaceMemoryTransactionsSnapshot
  );
  await cascadeMemoryCollection(
    getMemoryMarksSnapshot(),
    studentPlan.perInstMaps,
    ['student_id', 'studentId'],
    replaceMemoryMarksSnapshot
  );
  await cascadeMemoryCollection(
    getMemoryAttendanceSnapshot(),
    combinedMaps,
    ['student_id', 'studentId', 'person_id', 'teacher_id', 'employee_id', 'staff_id'],
    replaceMemoryAttendanceSnapshot
  );
  await cascadeMemoryCollection(
    getMemoryAdmissionsSnapshot(),
    studentPlan.perInstMaps,
    ['admitted_student_id', 'student_id'],
    replaceMemoryAdmissionsSnapshot
  );
  await cascadeMemoryCollection(
    getMemoryMessagesSnapshot(),
    combinedMaps,
    ['student_id', 'studentId', 'sender_id', 'receiver_id', 'senderId', 'receiverId'],
    replaceMemoryMessagesSnapshot
  );

  diskMigrationDone = true;
  return {
    migratedStudents: studentPlan.count,
    migratedTeachers: teacherPlan.count,
    migratedStaff: staffPlan.count,
    updatedReferences,
  };
}

function groupByInstNum(rows: any[]): Map<number, any[]> {
  const byInstNum = new Map<number, any[]>();
  for (const row of rows) {
    const numId = typeof row.institutionId === 'number' && row.institutionId > 0 ? row.institutionId : 1;
    const bucket = byInstNum.get(numId) || [];
    bucket.push(row);
    byInstNum.set(numId, bucket);
  }
  return byInstNum;
}

async function migrateSqlDatabase(): Promise<MigrationSummary> {
  if (sqlMigrationDone || !isSqlConfigured || !db || !isSqlAvailable()) {
    return { migratedStudents: 0, migratedTeachers: 0, migratedStaff: 0, updatedReferences: 0 };
  }

  const [allStudents, allTeachers, allStaff] = await withDbRetry(() =>
    Promise.all([db.select().from(students), db.select().from(teachers), db.select().from(staff)])
  );

  const instNumSet = new Set<number>();
  const studentByInst = groupByInstNum(allStudents || []);
  const teacherByInst = groupByInstNum(allTeachers || []);
  const staffByInst = groupByInstNum(allStaff || []);
  for (const k of [...studentByInst.keys(), ...teacherByInst.keys(), ...staffByInst.keys()]) instNumSet.add(k);

  const tenantPlans: Array<{
    instNumId: number;
    studentUpdates: EntityUpdate[];
    teacherUpdates: EntityUpdate[];
    staffUpdates: EntityUpdate[];
    studentMap: Map<string, string>;
    combinedMap: Map<string, string>;
  }> = [];

  for (const instNumId of instNumSet) {
    const instStrId = resolveInstitutionStringId(instNumId);
    const sPlan = buildEntityIdMigrations(studentByInst.get(instNumId) || [], 'student', instStrId, instNumId);
    const tPlan = buildEntityIdMigrations(teacherByInst.get(instNumId) || [], 'teacher', instStrId, instNumId);
    const stPlan = buildEntityIdMigrations(staffByInst.get(instNumId) || [], 'staff', instStrId, instNumId);

    if (sPlan.updates.length === 0 && tPlan.updates.length === 0 && stPlan.updates.length === 0) continue;

    const combinedMap = new Map<string, string>();
    for (const [k, v] of sPlan.idMap.entries()) combinedMap.set(k, v);
    for (const [k, v] of tPlan.idMap.entries()) combinedMap.set(k, v);
    for (const [k, v] of stPlan.idMap.entries()) combinedMap.set(k, v);

    tenantPlans.push({
      instNumId,
      studentUpdates: sPlan.updates,
      teacherUpdates: tPlan.updates,
      staffUpdates: stPlan.updates,
      studentMap: sPlan.idMap,
      combinedMap,
    });
  }

  if (tenantPlans.length === 0) {
    sqlMigrationDone = true;
    return { migratedStudents: 0, migratedTeachers: 0, migratedStaff: 0, updatedReferences: 0 };
  }

  let migratedStudents = 0;
  let migratedTeachers = 0;
  let migratedStaff = 0;
  let updatedReferences = 0;

  // Wrap all SQL updates in a single atomic transaction inside the write lock so partial failures roll back cleanly
  await withSqlWrite(() =>
    db.transaction(async (tx: any) => {
      for (const plan of tenantPlans) {
        // 1. Primary Students
        for (const u of plan.studentUpdates) {
          const meta = u.row?.metaPayload && typeof u.row.metaPayload === 'object' ? u.row.metaPayload : {};
          await tx
            .update(students)
            .set({
              studentId: u.newId,
              metaPayload: { ...meta, student_id: u.newId, legacy_student_id: u.legacyId, qr_token: u.nextQr },
              updatedAt: new Date(),
            })
            .where(and(eq(students.id, u.row.id), eq(students.institutionId, plan.instNumId)));
          migratedStudents += 1;
        }

        // 2. Primary Teachers
        for (const u of plan.teacherUpdates) {
          const meta = u.row?.metaPayload && typeof u.row.metaPayload === 'object' ? u.row.metaPayload : {};
          await tx
            .update(teachers)
            .set({
              teacherId: u.newId,
              metaPayload: { ...meta, teacher_id: u.newId, legacy_teacher_id: u.legacyId, qr_token: u.nextQr },
              updatedAt: new Date(),
            })
            .where(and(eq(teachers.id, u.row.id), eq(teachers.institutionId, plan.instNumId)));
          migratedTeachers += 1;
        }

        // 3. Primary Staff
        for (const u of plan.staffUpdates) {
          const meta = u.row?.metaPayload && typeof u.row.metaPayload === 'object' ? u.row.metaPayload : {};
          await tx
            .update(staff)
            .set({
              staffId: u.newId,
              metaPayload: {
                ...meta,
                employee_id: u.newId,
                staff_id: u.newId,
                legacy_employee_id: u.legacyId,
                qr_token: u.nextQr,
              },
              updatedAt: new Date(),
            })
            .where(and(eq(staff.id, u.row.id), eq(staff.institutionId, plan.instNumId)));
          migratedStaff += 1;
        }

        if (plan.combinedMap.size === 0) continue;

        // 4. Cascade attendanceRecords (students + teachers + staff via studentId column & metaPayload)
        const attRows = await tx
          .select()
          .from(attendanceRecords)
          .where(eq(attendanceRecords.institutionId, plan.instNumId));
        for (const a of attRows) {
          const mappedCol = plan.combinedMap.get(String(a.studentId || ''));
          const metaRes = remapObjectFields(a.metaPayload, plan.combinedMap, [
            'student_id',
            'studentId',
            'person_id',
            'teacher_id',
            'employee_id',
            'staff_id',
          ]);
          if (mappedCol || metaRes.changed) {
            await tx
              .update(attendanceRecords)
              .set({ studentId: mappedCol || a.studentId, metaPayload: metaRes.next })
              .where(and(eq(attendanceRecords.id, a.id), eq(attendanceRecords.institutionId, plan.instNumId)));
            updatedReferences += 1;
          }
        }

        // 5. Cascade parentTeacherMessages (studentId, senderId, receiverId, metaPayload)
        const msgRows = await tx
          .select()
          .from(parentTeacherMessages)
          .where(eq(parentTeacherMessages.institutionId, plan.instNumId));
        for (const msg of msgRows) {
          const nextStudentId = msg.studentId ? plan.combinedMap.get(msg.studentId) || msg.studentId : msg.studentId;
          const nextSenderId = plan.combinedMap.get(msg.senderId) || msg.senderId;
          const nextReceiverId = plan.combinedMap.get(msg.receiverId) || msg.receiverId;
          const metaRes = remapObjectFields(msg.metaPayload, plan.combinedMap, [
            'student_id',
            'studentId',
            'sender_id',
            'receiver_id',
            'senderId',
            'receiverId',
          ]);
          if (
            nextStudentId !== msg.studentId ||
            nextSenderId !== msg.senderId ||
            nextReceiverId !== msg.receiverId ||
            metaRes.changed
          ) {
            await tx
              .update(parentTeacherMessages)
              .set({
                studentId: nextStudentId,
                senderId: nextSenderId,
                receiverId: nextReceiverId,
                metaPayload: metaRes.next,
              })
              .where(and(eq(parentTeacherMessages.id, msg.id), eq(parentTeacherMessages.institutionId, plan.instNumId)));
            updatedReferences += 1;
          }
        }

        // 6. Cascade accountingTransactions metaPayload (students + teacher/staff payroll refs)
        const txRows = await tx
          .select()
          .from(accountingTransactions)
          .where(eq(accountingTransactions.institutionId, plan.instNumId));
        for (const tRow of txRows) {
          const metaRes = remapObjectFields(tRow.metaPayload, plan.combinedMap, [
            'student_id',
            'studentId',
            'person_id',
            'teacher_id',
            'employee_id',
            'staff_id',
          ]);
          if (metaRes.changed) {
            await tx
              .update(accountingTransactions)
              .set({ metaPayload: metaRes.next })
              .where(and(eq(accountingTransactions.id, tRow.id), eq(accountingTransactions.institutionId, plan.instNumId)));
            updatedReferences += 1;
          }
        }

        if (plan.studentMap.size === 0) continue;

        // 7. Cascade examMarks (student-only)
        const markRows = await tx.select().from(examMarks).where(eq(examMarks.institutionId, plan.instNumId));
        for (const m of markRows) {
          const mappedCol = plan.studentMap.get(String(m.studentId || ''));
          const metaRes = remapObjectFields(m.metaPayload, plan.studentMap, ['student_id', 'studentId', 'student_record_id']);
          if (mappedCol || metaRes.changed) {
            await tx
              .update(examMarks)
              .set({ studentId: mappedCol || m.studentId, metaPayload: metaRes.next })
              .where(and(eq(examMarks.id, m.id), eq(examMarks.institutionId, plan.instNumId)));
            updatedReferences += 1;
          }
        }

        // 8. Cascade feeInvoices metaPayload (integer FK feeInvoices.studentId -> students.id stays intact)
        const invRows = await tx.select().from(feeInvoices).where(eq(feeInvoices.institutionId, plan.instNumId));
        for (const inv of invRows) {
          const metaRes = remapObjectFields(inv.metaPayload, plan.studentMap, ['student_id', 'studentId']);
          if (metaRes.changed) {
            await tx
              .update(feeInvoices)
              .set({ metaPayload: metaRes.next })
              .where(and(eq(feeInvoices.id, inv.id), eq(feeInvoices.institutionId, plan.instNumId)));
            updatedReferences += 1;
          }
        }

        // 9. Cascade admissions metaPayload.admitted_student_id
        const admRows = await tx.select().from(admissions).where(eq(admissions.institutionId, plan.instNumId));
        for (const adm of admRows) {
          const metaRes = remapObjectFields(adm.metaPayload, plan.studentMap, ['admitted_student_id', 'student_id']);
          if (metaRes.changed) {
            await tx
              .update(admissions)
              .set({ metaPayload: metaRes.next, updatedAt: new Date() })
              .where(and(eq(admissions.id, adm.id), eq(admissions.institutionId, plan.instNumId)));
            updatedReferences += 1;
          }
        }
      }
    })
  );

  sqlMigrationDone = true;
  return { migratedStudents, migratedTeachers, migratedStaff, updatedReferences };
}

/**
 * Idempotent, atomic, zero-data-loss unified migration that converts any pre-existing legacy
 * student/teacher/staff IDs into canonical `<PREFIX>-<3-digit institute>-<4-digit year>-<3-digit seq>`
 * format while preserving `legacy_student_id` / `legacy_teacher_id` / `legacy_employee_id` and
 * cascading linked references within the same institution.
 */
export async function migrateLegacyStudentIdsIfNeeded(): Promise<MigrationSummary> {
  return withKeyLock('entity_id_migration_v2', async () => {
    const empty: MigrationSummary = { migratedStudents: 0, migratedTeachers: 0, migratedStaff: 0, updatedReferences: 0 };

    const diskRes = await migrateDiskAndMemoryStore().catch((err) => {
      console.warn('[EntityIdMigration] Disk/memory migration skipped:', err?.message || err);
      return empty;
    });

    const sqlRes = await migrateSqlDatabase().catch((err) => {
      console.warn('[EntityIdMigration] SQL migration skipped:', err?.message || err);
      return empty;
    });

    const summary: MigrationSummary = {
      migratedStudents: diskRes.migratedStudents + sqlRes.migratedStudents,
      migratedTeachers: diskRes.migratedTeachers + sqlRes.migratedTeachers,
      migratedStaff: diskRes.migratedStaff + sqlRes.migratedStaff,
      updatedReferences: diskRes.updatedReferences + sqlRes.updatedReferences,
    };

    if (
      summary.migratedStudents > 0 ||
      summary.migratedTeachers > 0 ||
      summary.migratedStaff > 0 ||
      summary.updatedReferences > 0
    ) {
      console.log(
        `[EntityIdMigration] Unified ${summary.migratedStudents} student, ${summary.migratedTeachers} teacher, ` +
          `${summary.migratedStaff} staff ID(s) and cascaded ${summary.updatedReferences} linked record(s).`
      );
    }
    return summary;
  });
}
