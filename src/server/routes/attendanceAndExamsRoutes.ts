import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  DELETE_AUTHORITY_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import {
  getAttendanceRecords,
  createBulkAttendanceRecords,
  deleteAttendanceRecord,
} from '../../db/attendance.ts';
import { getStudents } from '../../db/students.ts';
import { getTeachers, getStaff } from '../../db/teachers.ts';
import { getExams, createExam, updateExamDb, deleteExamDb, getExamMarks, createExamMarks } from '../../db/exams.ts';
import { getInstitutionRawById } from '../../db/institutions.ts';
import { resolveTenantRecord } from '../../db/settings/settingsStore.ts';
import {
  resolveAuthorizedTenantId,
  resolveCallerStudentIds,
} from '../serverHelpers.ts';
import { toSafeClientError, withKeyLock } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import {
  EXAM_MARKS_WRITE_ROLES,
  EXAM_CONTROLLER_ROLES,
  EXAM_FINAL_AUTHORITY_ROLES,
  isMadrasaCategory,
  isExamPublishedRecord,
  normalizeExamRecord,
  validateExamCreatePayload,
  validateExamUpdateTransition,
  validateAndRecalculateMarksBatch,
} from '../examValidators.ts';
import { registerExamAdvancedRoutes } from './examAdvancedRoutes.ts';
import {
  STUDENT_ATTENDANCE_WRITE_ROLES,
  STAFF_ATTENDANCE_WRITE_ROLES,
  STAFF_ATTENDANCE_VIEW_ROLES,
  ATTENDANCE_BACKDATE_OVERRIDE_ROLES,
  BACKDATE_LOCK_DAYS,
  getTodayBangladeshISO,
  hasRoleMatch,
  validateAndNormalizeAttendanceBatch,
  filterAttendanceRecordsForCaller,
  collectCallerSelfEmployeeIds,
  verifyAttendanceMembersExist,
} from '../attendanceValidators.ts';

export function registerAttendanceAndExamsRoutes(app: Express) {
  // Attendance Routes (Protected by verifyTenantGuard, Split RBAC & Intra-Tenant Privacy)
  app.get('/api/attendance', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const rawMonth = typeof req.query.month === 'string' ? req.query.month.trim() : '';
      const rawDate = typeof req.query.date === 'string' ? req.query.date.trim() : '';
      const rawPersonType = typeof req.query.person_type === 'string' ? req.query.person_type.trim().toLowerCase() : '';

      const month = /^\d{4}-\d{2}$/.test(rawMonth) ? rawMonth : undefined;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : undefined;
      const person_type =
        rawPersonType === 'student' || rawPersonType === 'teacher' || rawPersonType === 'staff'
          ? rawPersonType
          : undefined;

      const list = await getAttendanceRecords(tenantId, { month, date, person_type });
      const callerRole = String(req.user?.role || '');
      const callerUid = String(req.user?.uid || '');

      let allowedStudentIds: Set<string> | undefined;
      let allowedSelfEmployeeIds: Set<string> | undefined;

      const isLearnerOnly =
        !req.user?.is_super_admin &&
        !hasRoleMatch(req.user, STUDENT_ATTENDANCE_WRITE_ROLES) &&
        !hasRoleMatch(req.user, STAFF_ATTENDANCE_VIEW_ROLES) &&
        hasRoleMatch(req.user, ['student', 'guardian']);

      if (isLearnerOnly) {
        allowedStudentIds = callerUid ? await resolveCallerStudentIds(tenantId, callerUid) : new Set<string>();
      } else if (!hasRoleMatch(req.user, STAFF_ATTENDANCE_VIEW_ROLES)) {
        const [rawTeachers, rawStaff] = await Promise.all([getTeachers(tenantId), getStaff(tenantId)]);
        allowedSelfEmployeeIds = collectCallerSelfEmployeeIds(callerUid, rawTeachers, rawStaff);
      }

      const scoped = filterAttendanceRecordsForCaller(list, {
        user: req.user,
        allowedStudentIds,
        allowedSelfEmployeeIds,
      });

      res.json({
        success: true,
        data: scoped,
        meta: {
          today_bd: getTodayBangladeshISO(),
          backdate_lock_days: BACKDATE_LOCK_DAYS,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.post(
    '/api/attendance/bulk',
    verifyTenantGuard,
    requireRoles(STUDENT_ATTENDANCE_WRITE_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const canWriteStudent = hasRoleMatch(req.user, STUDENT_ATTENDANCE_WRITE_ROLES);
        const canWriteStaff = hasRoleMatch(req.user, STAFF_ATTENDANCE_WRITE_ROLES);
        const canOverrideBackdate = hasRoleMatch(req.user, ATTENDANCE_BACKDATE_OVERRIDE_ROLES);

        const validation = validateAndNormalizeAttendanceBatch(req.body, {
          tenantId,
          canWriteStudent,
          canWriteStaff,
          canOverrideBackdate,
          actorUid: String(req.user?.uid || 'unknown'),
          actorName: String(req.user?.name || req.user?.uid || 'Staff'),
          actorRole: String(req.user?.role || 'staff'),
        });

        if (!('records' in validation)) {
          return res.status(validation.status).json({
            success: false,
            error: validation.error,
            ...(validation.requires_backdate_override
              ? { requires_backdate_override: true, days_old: validation.days_old }
              : {}),
          });
        }

        const [tenantStudents, tenantTeachers, tenantStaff] = await Promise.all([
          validation.personTypes.has('student') ? getStudents(tenantId) : Promise.resolve([]),
          validation.personTypes.has('teacher') ? getTeachers(tenantId) : Promise.resolve([]),
          validation.personTypes.has('staff') ? getStaff(tenantId) : Promise.resolve([]),
        ]);

        const membershipError = verifyAttendanceMembersExist(
          validation.records,
          tenantStudents,
          tenantTeachers,
          tenantStaff
        );
        if (membershipError) {
          return res.status(400).json({ success: false, error: membershipError });
        }

        const recs = await createBulkAttendanceRecords(validation.records, tenantId);

        const presentCount = validation.records.filter((r) => r.status === 'present').length;
        const absentCount = validation.records.filter((r) => r.status === 'absent').length;
        const lateCount = validation.records.filter((r) => r.status === 'late').length;
        const leaveCount = validation.records.filter((r) => r.status === 'leave').length;
        const typeLabel = Array.from(validation.personTypes).join(', ');
        const dateLabel = validation.distinctDates.join(', ');

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: validation.isBackdateOverride ? 'OVERRIDE' : 'CREATE',
          module: 'AttendanceManagement',
          target_id: `${dateLabel}:${typeLabel}`,
          details: validation.isBackdateOverride
            ? `পুরোনো তারিখের হাজিরা অ্যাডমিন ওভাররাইড (${dateLabel}, ধরন: ${typeLabel}, মোট: ${validation.records.length} জন — উপস্থিত: ${presentCount}, অনুপস্থিত: ${absentCount}, বিলম্ব: ${lateCount}, ছুটি: ${leaveCount})। কারণ: ${validation.overrideReason}`
            : `হাজিরা সংরক্ষণ (${dateLabel}, ধরন: ${typeLabel}, মোট: ${validation.records.length} জন — উপস্থিত: ${presentCount}, অনুপস্থিত: ${absentCount}, বিলম্ব: ${lateCount}, ছুটি: ${leaveCount})।`,
          severity: validation.isBackdateOverride ? 'high' : 'info',
          compliance_tag: validation.isBackdateOverride
            ? 'ATTENDANCE_BACKDATE_OVERRIDE'
            : 'ATTENDANCE_SAVED',
        });

        res.json({
          success: true,
          data: recs,
          meta: {
            saved_count: validation.records.length,
            backdate_override: validation.isBackdateOverride,
            today_bd: getTodayBangladeshISO(),
          },
        });
      } catch (error: any) {
        res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  app.delete(
    '/api/attendance/:id',
    verifyTenantGuard,
    requireRoles(DELETE_AUTHORITY_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const deleted = await deleteAttendanceRecord(req.params.id, tenantId);
        if (!deleted) {
          return res.status(404).json({
            success: false,
            error: 'সংশ্লিষ্ট হাজিরা রেকর্ড পাওয়া যায়নি।',
          });
        }
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'DELETE',
          module: 'AttendanceManagement',
          target_id: String(req.params.id),
          details: `হাজিরা রেকর্ড অপসারণ করা হয়েছে (ID: ${req.params.id})।`,
          severity: 'high',
          compliance_tag: 'ATTENDANCE_DELETED',
        });
        res.json({ success: true });
      } catch (error: any) {
        res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  // Exams Routes (Protected by verifyTenantGuard, Strict Tiered RBAC, Concurrency Locks & Audit Trail)
  app.get('/api/exams', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const list = await getExams(tenantId);
      res.json({ success: true, data: list });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.post('/api/exams', verifyTenantGuard, requireRoles(EXAM_CONTROLLER_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const validation = validateExamCreatePayload(req.body, req.user, tenantId);
      if (validation.ok === false) {
        return res.status(validation.status).json({ success: false, error: validation.error });
      }
      const created = await withKeyLock(`exam-tenant:${tenantId}`, async () => {
        return await createExam(validation.payload);
      });
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'ExamResultManagement',
        target_id: String(created?.examId || created?.id || validation.payload.title_bn),
        details: `নতুন পরীক্ষা তৈরি করা হয়েছে: ${validation.payload.title_bn} (সেশন: ${validation.payload.academic_session || '-'}, স্ট্যাটাস: ${validation.payload.status})।`,
        severity: 'info',
        compliance_tag: 'EXAM_CREATED',
      });
      res.json({ success: true, data: created });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.put('/api/exams/:id', verifyTenantGuard, requireRoles(EXAM_CONTROLLER_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const examId = String(req.params.id || '').trim();
      if (!examId) {
        return res.status(400).json({ success: false, error: 'বৈধ পরীক্ষার আইডি প্রদান করুন।' });
      }

      const result = await withKeyLock(`exam:${tenantId}:${examId}`, async () => {
        const tenantExams = await getExams(tenantId);
        const existingRaw = (tenantExams || []).find((ex: any) => {
          const eid = String(ex?.examId || ex?.metaPayload?.id || ex?.id || '');
          return eid === examId || String(ex?.id || '') === examId;
        });
        if (!existingRaw) {
          return { ok: false as const, status: 404, error: 'সংশ্লিষ্ট পরীক্ষাটি এই প্রতিষ্ঠানে পাওয়া যায়নি।' };
        }

        const existing = normalizeExamRecord(existingRaw, tenantId);
        const transition = validateExamUpdateTransition({
          existing,
          body: req.body,
          user: req.user,
        });
        if (transition.ok === false) {
          return transition;
        }

        const updated = await updateExamDb(examId, transition.patch, tenantId);
        if (!updated) {
          return { ok: false as const, status: 404, error: 'পরীক্ষাটি হালনাগাদ করা যায়নি।' };
        }
        return { ok: true as const, updated, transition };
      });

      if (result.ok === false) {
        return res.status(result.status).json({ success: false, error: result.error });
      }

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: result.transition.auditAction,
        module: 'ExamResultManagement',
        target_id: examId,
        details: result.transition.auditDetails,
        severity: result.transition.auditSeverity,
        compliance_tag: result.transition.actionTag,
      });

      res.json({ success: true, data: result.updated });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.delete('/api/exams/:id', verifyTenantGuard, requireRoles(EXAM_FINAL_AUTHORITY_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const examId = String(req.params.id || '').trim();
      const deletedExamTitle = await withKeyLock(`exam:${tenantId}:${examId}`, async () => {
        const tenantExams = await getExams(tenantId);
        const target = (tenantExams || []).find((ex: any) => {
          const eid = String(ex?.examId || ex?.metaPayload?.id || ex?.id || '');
          return eid === examId || String(ex?.id || '') === examId;
        });
        if (!target) return null;
        await deleteExamDb(examId, tenantId);
        return String(target.metaPayload?.title_bn || target.title_bn || target.title || examId);
      });

      if (!deletedExamTitle) {
        return res.status(404).json({
          success: false,
          error: 'মুছে ফেলার জন্য সংশ্লিষ্ট পরীক্ষাটি পাওয়া যায়নি।',
        });
      }

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'DELETE',
        module: 'ExamResultManagement',
        target_id: examId,
        details: `পরীক্ষা ও সংশ্লিষ্ট নম্বরপত্র মুছে ফেলা হয়েছে: ${deletedExamTitle} (ID: ${examId})।`,
        severity: 'high',
        compliance_tag: 'EXAM_DELETED',
      });

      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.get('/api/exams/marks', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const [list, tenantExams] = await Promise.all([getExamMarks(tenantId), getExams(tenantId)]);
      const callerUid = String(req.user?.uid || '');

      const canViewUnpublishedMarks = Boolean(
        req.user?.is_super_admin ||
          hasRoleMatch(req.user, EXAM_MARKS_WRITE_ROLES) ||
          hasRoleMatch(req.user, EXAM_CONTROLLER_ROLES)
      );

      if (!canViewUnpublishedMarks) {
        const publishedExamIds = new Set<string>();
        for (const ex of tenantExams || []) {
          if (!isExamPublishedRecord(ex)) continue;
          [ex?.id, ex?.examId, ex?.metaPayload?.id]
            .filter(Boolean)
            .map(String)
            .forEach((k) => publishedExamIds.add(k));
        }

        const isLearnerMarksCaller = hasRoleMatch(req.user, ['student', 'guardian']);
        if (isLearnerMarksCaller) {
          if (!callerUid) return res.json({ success: true, data: [] });
          const allowedIds = await resolveCallerStudentIds(tenantId, callerUid);
          const ownPublishedMarks = (list || []).filter((m: any) => {
            const exId = String(m.exam_id || m.examId || m.metaPayload?.exam_id || '');
            if (!exId || !publishedExamIds.has(exId)) return false;
            const sid = String(
              m.student_id ||
                m.studentId ||
                m.metaPayload?.student_id ||
                m.metaPayload?.studentId ||
                ''
            );
            const recId = String(
              m.student_record_id || m.metaPayload?.student_record_id || ''
            );
            return (sid && allowedIds.has(sid)) || (recId && allowedIds.has(recId));
          });
          return res.json({ success: true, data: ownPublishedMarks });
        }

        // Non-academic staff (accountant, librarian, hostel_super, admission_officer, etc.) only see published exam marks
        const publishedOnlyMarks = (list || []).filter((m: any) => {
          const exId = String(m.exam_id || m.examId || m.metaPayload?.exam_id || '');
          return Boolean(exId && publishedExamIds.has(exId));
        });
        return res.json({ success: true, data: publishedOnlyMarks });
      }

      res.json({ success: true, data: list });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.post(
    '/api/exams/marks/bulk',
    verifyTenantGuard,
    requireRoles(EXAM_MARKS_WRITE_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const rawItems = req.body;
        if (!Array.isArray(rawItems) || rawItems.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'সংরক্ষণের জন্য অন্তত একটি শিক্ষার্থীর নম্বর প্রদান করুন।',
          });
        }

        const uniqueExamIds = Array.from(
          new Set(
            rawItems
              .map((it: any) => String(it?.exam_id || it?.examId || '').trim())
              .filter(Boolean)
          )
        ).sort();
        const lockKeys =
          uniqueExamIds.length > 0
            ? uniqueExamIds.map((eid) => `exam:${tenantId}:${eid}`)
            : [`exam:${tenantId}:batch`];

        const runWithExamLocks = async <T>(keys: string[], fn: () => Promise<T>): Promise<T> => {
          if (keys.length === 0) return fn();
          const [head, ...rest] = keys;
          return withKeyLock(head, () => runWithExamLocks(rest, fn));
        };

        const outcome = await runWithExamLocks(lockKeys, async () => {
          const [tenantExams, tenantStudents, tenantSettings, instRaw] = await Promise.all([
            getExams(tenantId),
            getStudents(tenantId),
            resolveTenantRecord(tenantId),
            getInstitutionRawById(tenantId).catch(() => null),
          ]);

          const validated = validateAndRecalculateMarksBatch({
            items: rawItems,
            tenantId,
            tenantExams,
            tenantStudents,
            tenantSubjects: tenantSettings?.subjects || [],
            isMadrasa: isMadrasaCategory(instRaw?.category),
            actorUid: String(req.user?.uid || 'unknown'),
            actorRole: String(req.user?.role || 'teacher'),
          });

          if (validated.ok === false) {
            return validated;
          }

          const saved = await createExamMarks(validated.items, tenantId);
          return {
            ok: true as const,
            saved,
            recalculated: validated.items,
            examIds: validated.examIds,
          };
        });

        if (outcome.ok === false) {
          return res.status(outcome.status).json({ success: false, error: outcome.error });
        }

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'CREATE',
          module: 'ExamResultManagement',
          target_id: outcome.examIds.join(','),
          details: `পরীক্ষার ${outcome.recalculated.length}টি নম্বর সার্ভার-ভ্যালিডেশন ও পুনঃগণনাসহ সংরক্ষণ করা হয়েছে (পরীক্ষা: ${outcome.examIds.join(', ')})।`,
          severity: 'info',
          compliance_tag: 'EXAM_MARKS_SAVED',
        });

        res.json({ success: true, data: outcome.recalculated });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'সার্ভারে নম্বর সংরক্ষণ করতে সমস্যা হয়েছে।'),
        });
      }
    }
  );

  registerExamAdvancedRoutes(app);
}
