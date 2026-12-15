import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { getStudents, updateStudent } from '../../db/students.ts';
import { getTeachers } from '../../db/teachers.ts';
import { getExams, getExamMarks } from '../../db/exams.ts';
import {
  getTenantSettingsBundle,
  mutateTenantSettingsAtomic,
} from '../../db/settings.ts';
import { resolveAuthorizedTenantId } from '../serverHelpers.ts';
import { toSafeClientError, withKeyLock } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import {
  EXAM_FINAL_AUTHORITY_ROLES,
  EXAM_MARKS_WRITE_ROLES,
  isExamLockedOrPublishedRecord,
  isClassAllowedForTeacher,
  resolveTeacherAssignmentScope,
  sanitizeCustomQuestionItem,
  sanitizeSavedQuestionPaper,
} from '../examValidators.ts';
import { doesMarkMatchStudent, resolveFullMarks, resolveObtainedMarks } from '../../utils/examGradingEngine.ts';

function normalizeRollKey(raw: unknown): string {
  const ascii = String(raw || '')
    .trim()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .toLowerCase();
  if (/^\d+$/.test(ascii)) {
    return String(parseInt(ascii, 10));
  }
  return ascii;
}

export function registerExamAdvancedRoutes(app: Express) {
  // -------------------------------------------------------------
  // 1. Atomic Batch Student Promotion & Roll Generation
  // -------------------------------------------------------------
  app.post(
    '/api/exams/promotions/execute',
    verifyTenantGuard,
    requireRoles(EXAM_FINAL_AUTHORITY_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const rawPromotions = Array.isArray(req.body?.promotions) ? req.body.promotions : null;

        if (!rawPromotions || rawPromotions.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'প্রমোশনের জন্য অন্তত একজন শিক্ষার্থীর তথ্য প্রদান করুন।',
          });
        }
        if (rawPromotions.length > 500) {
          return res.status(400).json({
            success: false,
            error: 'একবারে সর্বোচ্চ ৫০০ জন শিক্ষার্থীর প্রমোশন কার্যকর করা যাবে।',
          });
        }

        const outcome = await withKeyLock(`promotion:${tenantId}`, async () => {
          const [tenantStudents, tenantBundle, tenantMarks] = await Promise.all([
            getStudents(tenantId),
            getTenantSettingsBundle(tenantId),
            getExamMarks(tenantId),
          ]);

          const studentByKey = new Map<string, any>();
          (tenantStudents || []).forEach((st: any) => {
            const meta = st?.metaPayload || {};
            const keys = [st.id, meta.id, st.student_id, st.studentId, meta.student_id]
              .filter(Boolean)
              .map(String);
            keys.forEach((k) => studentByKey.set(k, st));
          });

          const tenantClasses = Array.isArray(tenantBundle?.classes) ? tenantBundle.classes : [];
          const validClassIds = new Set(
            tenantClasses.map((c: any) => String(c?.id || '')).filter(Boolean)
          );

          const allowedStatuses = new Set(['promoted', 'retained', 'conditional']);
          const seenStudentCanonicalIds = new Set<string>();
          const batchRollKeys = new Map<string, string>();

          const resolvedPlan: Array<{
            studentRecord: any;
            canonicalId: string;
            studentIdCode: string;
            effectiveClassId: string;
            newRollNo: string;
            targetSession: string;
            status: 'promoted' | 'retained' | 'conditional';
            meritPosition?: number;
            totalMarks?: number;
            gpa?: number;
            basis: string;
          }> = [];

          for (let i = 0; i < rawPromotions.length; i++) {
            const item = rawPromotions[i];
            if (!item || typeof item !== 'object') {
              return { ok: false as const, status: 400, error: `সারি #${i + 1}: অবৈধ প্রমোশন ডাটা।` };
            }

            const rawSid = String(item.student_id || '').trim();
            const std = studentByKey.get(rawSid);
            if (!std) {
              return {
                ok: false as const,
                status: 400,
                error: `শিক্ষার্থী পাওয়া যায়নি (${rawSid || `#${i + 1}`})।`,
              };
            }

            const meta = std.metaPayload || {};
            const canonicalId = String(meta.id || std.id);
            const studentIdCode = String(std.student_id || std.studentId || meta.student_id || canonicalId);
            if (seenStudentCanonicalIds.has(canonicalId)) {
              return {
                ok: false as const,
                status: 400,
                error: `একই শিক্ষার্থী ব্যাচে একাধিকবার রয়েছে (${meta.name_bn || std.name_bn || studentIdCode})।`,
              };
            }
            seenStudentCanonicalIds.add(canonicalId);

            const status = String(item.status || 'promoted') as 'promoted' | 'retained' | 'conditional';
            if (!allowedStatuses.has(status)) {
              return {
                ok: false as const,
                status: 400,
                error: `অবৈধ প্রমোশন স্ট্যাটাস: ${status}`,
              };
            }

            const currentClassId = String(std.class_id || meta.class_id || '');
            const requestedTargetClassId = String(item.target_class_id || '').trim();
            const effectiveClassId =
              status === 'retained' ? currentClassId : requestedTargetClassId || currentClassId;

            if (!effectiveClassId) {
              return {
                ok: false as const,
                status: 400,
                error: `টার্গেট শ্রেণি নির্ধারিত নয় (${meta.name_bn || std.name_bn || studentIdCode})।`,
              };
            }
            if (validClassIds.size > 0 && !validClassIds.has(effectiveClassId)) {
              return {
                ok: false as const,
                status: 400,
                error: `টার্গেট শ্রেণি প্রতিষ্ঠানে বিদ্যমান নয় (${effectiveClassId})।`,
              };
            }

            const newRollNo = String(item.new_roll_no || '').trim();
            if (!newRollNo || newRollNo.length > 20) {
              return {
                ok: false as const,
                status: 400,
                error: `সঠিক নতুন রোল নম্বর প্রদান করুন (${meta.name_bn || std.name_bn || studentIdCode})।`,
              };
            }

            const targetSession = String(item.target_session || '').trim();
            if (!targetSession || targetSession.length > 30) {
              return {
                ok: false as const,
                status: 400,
                error: 'সঠিক টার্গেট শিক্ষাবর্ষ প্রদান করুন।',
              };
            }

            const rollCompositeKey = `${effectiveClassId}::${targetSession}::${normalizeRollKey(newRollNo)}`;
            if (batchRollKeys.has(rollCompositeKey)) {
              return {
                ok: false as const,
                status: 400,
                error: `একই শ্রেণি ও শিক্ষাবর্ষে ডুপ্লিকেট রোল নম্বর পাওয়া গেছে (রোল: ${newRollNo})।`,
              };
            }
            batchRollKeys.set(rollCompositeKey, canonicalId);

            // Server-side sanity verification against stored student marks
            const rawGpa = Number(item.gpa);
            const rawTotal = Number(item.total_marks);
            const rawMerit = Number(item.merit_position);
            if (item.gpa !== undefined && (!Number.isFinite(rawGpa) || rawGpa < 0 || rawGpa > 5)) {
              return {
                ok: false as const,
                status: 400,
                error: `অবৈধ জিপিএ মান (০.০০–৫.০০ এর মধ্যে হতে হবে): ${meta.name_bn || std.name_bn || studentIdCode}`,
              };
            }
            if (item.total_marks !== undefined && (!Number.isFinite(rawTotal) || rawTotal < 0)) {
              return {
                ok: false as const,
                status: 400,
                error: `অবৈধ মোট নম্বর: ${meta.name_bn || std.name_bn || studentIdCode}`,
              };
            }
            const stdObj = { id: canonicalId, student_id: studentIdCode };
            const studentStoredMarks = (tenantMarks || []).filter((m: any) => doesMarkMatchStudent(m, stdObj));
            let safeTotalMarks = Number.isFinite(rawTotal) ? Math.round(rawTotal * 100) / 100 : undefined;
            if (safeTotalMarks !== undefined && studentStoredMarks.length > 0) {
              const maxPossibleSum = studentStoredMarks.reduce(
                (acc: number, m: any) => acc + resolveFullMarks(undefined, m?.metaPayload || m, 100),
                0
              );
              const actualSum = studentStoredMarks.reduce(
                (acc: number, m: any) => acc + resolveObtainedMarks(m?.metaPayload || m),
                0
              );
              if (maxPossibleSum > 0 && safeTotalMarks > maxPossibleSum) {
                safeTotalMarks = Math.round(actualSum * 100) / 100;
              }
            }

            resolvedPlan.push({
              studentRecord: std,
              canonicalId,
              studentIdCode,
              effectiveClassId,
              newRollNo,
              targetSession,
              status,
              meritPosition:
                Number.isFinite(rawMerit) && rawMerit >= 0 ? Math.floor(rawMerit) : undefined,
              totalMarks: safeTotalMarks,
              gpa: Number.isFinite(rawGpa) ? Math.round(rawGpa * 100) / 100 : undefined,
              basis:
                item.basis === '4-semester-cumulative'
                  ? '4-semester-cumulative'
                  : 'final-exam-only',
            });
          }

          // Check collision against existing non-batch active students in the same (class, session, roll)
          for (const st of tenantStudents || []) {
            const meta = st?.metaPayload || {};
            const stCanonicalId = String(meta.id || st.id);
            if (seenStudentCanonicalIds.has(stCanonicalId)) continue;
            const stStatus = String(st.status || meta.status || 'active').toLowerCase();
            if (stStatus === 'transferred' || stStatus === 'inactive') continue;
            const stClass = String(st.class_id || meta.class_id || '');
            const stSession = String(st.session_id || meta.session_id || '');
            const stRoll = String(st.roll_no || meta.roll_no || '');
            if (!stClass || !stSession || !stRoll) continue;
            const existingKey = `${stClass}::${stSession}::${normalizeRollKey(stRoll)}`;
            if (batchRollKeys.has(existingKey)) {
              return {
                ok: false as const,
                status: 409,
                error: `টার্গেট শ্রেণি ও শিক্ষাবর্ষে (${stSession}) রোল নম্বর ${stRoll} ইতিমধ্যে অন্য শিক্ষার্থীর (${meta.name_bn || st.name_bn || stCanonicalId}) নামে বরাদ্দ আছে।`,
              };
            }
          }

          // Execute updates with snapshot rollback on partial failure
          const nowIso = new Date().toISOString();
          const appliedSnapshots: Array<{ id: string; restorePatch: Record<string, any> }> = [];
          const updatedStudents: any[] = [];

          try {
            for (const entry of resolvedPlan) {
              const std = entry.studentRecord;
              const prevMeta = (std.metaPayload && typeof std.metaPayload === 'object' ? std.metaPayload : {}) as Record<string, any>;
              const oldClassId = String(std.class_id || prevMeta.class_id || '');
              const oldRollNo = String(std.roll_no || prevMeta.roll_no || '');
              const oldSession = String(std.session_id || prevMeta.session_id || '');

              const patch = {
                class_id: entry.effectiveClassId,
                roll_no: entry.newRollNo,
                session_id: entry.targetSession,
                previous_class_id: oldClassId,
                previous_roll_no: oldRollNo,
                promotion_date: nowIso,
                promotion_session: entry.targetSession,
                promotion_status: entry.status,
                merit_position: entry.meritPosition,
                promotion_gpa: entry.gpa,
                promotion_total_marks: entry.totalMarks,
                promotion_basis: entry.basis,
                meta_payload: {
                  ...((std.meta_payload || prevMeta.meta_payload || {}) as Record<string, any>),
                  previous_class_id: oldClassId,
                  previous_roll_no: oldRollNo,
                  promotion_date: nowIso,
                  promotion_session: entry.targetSession,
                  promotion_status: entry.status,
                  merit_position: entry.meritPosition,
                  promotion_gpa: entry.gpa,
                  promotion_total_marks: entry.totalMarks,
                  promotion_basis: entry.basis,
                },
              };

              const updated = await updateStudent(entry.canonicalId, patch, tenantId);
              if (!updated) {
                throw new Error(`Failed to update student ${entry.canonicalId}`);
              }

              appliedSnapshots.push({
                id: entry.canonicalId,
                restorePatch: {
                  class_id: oldClassId,
                  roll_no: oldRollNo,
                  session_id: oldSession,
                  previous_class_id: std.previous_class_id ?? prevMeta.previous_class_id ?? null,
                  previous_roll_no: std.previous_roll_no ?? prevMeta.previous_roll_no ?? null,
                  promotion_date: std.promotion_date ?? prevMeta.promotion_date ?? null,
                  promotion_session: std.promotion_session ?? prevMeta.promotion_session ?? null,
                  promotion_status: std.promotion_status ?? prevMeta.promotion_status ?? null,
                  merit_position: std.merit_position ?? prevMeta.merit_position ?? null,
                  promotion_gpa: std.promotion_gpa ?? prevMeta.promotion_gpa ?? null,
                  promotion_total_marks: std.promotion_total_marks ?? prevMeta.promotion_total_marks ?? null,
                  promotion_basis: std.promotion_basis ?? prevMeta.promotion_basis ?? null,
                  meta_payload: std.meta_payload || prevMeta.meta_payload || {},
                },
              });
              updatedStudents.push(updated);
            }
          } catch (batchErr) {
            // Rollback previously updated students in reverse order
            for (let r = appliedSnapshots.length - 1; r >= 0; r--) {
              const snap = appliedSnapshots[r];
              await updateStudent(snap.id, snap.restorePatch, tenantId).catch(() => {});
            }
            console.error('Atomic promotion batch failed and rolled back:', batchErr);
            return {
              ok: false as const,
              status: 500,
              error: 'প্রমোশন ব্যাচ সংরক্ষণে ত্রুটি হওয়ায় সব শিক্ষার্থীর পূর্ববর্তী তথ্য অক্ষুণ্ণ রাখা হয়েছে।',
            };
          }

          return {
            ok: true as const,
            updatedStudents,
            count: updatedStudents.length,
            promotedCount: resolvedPlan.filter((p) => p.status !== 'retained').length,
            retainedCount: resolvedPlan.filter((p) => p.status === 'retained').length,
            targetSession: resolvedPlan[0]?.targetSession || '',
            targetClassId: resolvedPlan[0]?.effectiveClassId || '',
            basis: resolvedPlan[0]?.basis || 'final-exam-only',
          };
        });

        if (outcome.ok === false) {
          return res.status(outcome.status).json({ success: false, error: outcome.error });
        }

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'APPROVE',
          module: 'PromotionEngine',
          target_id: outcome.targetClassId || 'PROMOTION_BATCH',
          details: `অ্যাটমিক প্রমোশন কার্যকর: মোট ${outcome.count} জন (উত্তীর্ণ: ${outcome.promotedCount}, বহাল: ${outcome.retainedCount}), সেশন: ${outcome.targetSession}, সূত্র: ${outcome.basis}।`,
          severity: 'high',
          compliance_tag: 'PROMOTION_EXECUTED',
        });

        return res.json({
          success: true,
          data: {
            count: outcome.count,
            promotedCount: outcome.promotedCount,
            retainedCount: outcome.retainedCount,
            updatedStudents: outcome.updatedStudents,
          },
        });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'প্রমোশন কার্যকর করতে সার্ভারে সমস্যা হয়েছে।'),
        });
      }
    }
  );

  // -------------------------------------------------------------
  // 2. Atomic Exam Remarks Save (Lock-Checked + Race-Safe)
  // -------------------------------------------------------------
  app.post(
    '/api/exams/:id/remarks',
    verifyTenantGuard,
    requireRoles(EXAM_MARKS_WRITE_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const examId = String(req.params.id || '').trim();
        const rawEntries = Array.isArray(req.body?.entries) ? req.body.entries : null;

        if (!examId || !rawEntries || rawEntries.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'মন্তব্য সংরক্ষণের জন্য সঠিক পরীক্ষা আইডি ও শিক্ষার্থীর মন্তব্য প্রদান করুন।',
          });
        }
        if (rawEntries.length > 500) {
          return res.status(400).json({
            success: false,
            error: 'একবারে সর্বোচ্চ ৫০০টি মন্তব্য সংরক্ষণ করা যাবে।',
          });
        }

        const outcome = await withKeyLock(`exam-remarks:${tenantId}:${examId}`, async () => {
          const [tenantExams, tenantStudents, tenantTeachers, tenantBundle] = await Promise.all([
            getExams(tenantId),
            getStudents(tenantId),
            getTeachers(tenantId),
            getTenantSettingsBundle(tenantId),
          ]);
          const exam = (tenantExams || []).find((e: any) => {
            const ids = [e?.id, e?.examId, e?.metaPayload?.id].filter(Boolean).map(String);
            return ids.includes(examId);
          });
          if (!exam) {
            return { ok: false as const, status: 404, error: 'নির্বাচিত পরীক্ষাটি পাওয়া যায়নি।' };
          }
          if (isExamLockedOrPublishedRecord(exam)) {
            return {
              ok: false as const,
              status: 409,
              error: 'এই পরীক্ষার ফলাফল লক বা প্রকাশিত অবস্থায় রয়েছে; মন্তব্য পরিবর্তন করা যাবে না।',
            };
          }

          const tenantClasses = Array.isArray(tenantBundle?.classes) ? tenantBundle.classes : [];
          const teacherScope = resolveTeacherAssignmentScope({
            user: req.user,
            tenantTeachers: tenantTeachers || [],
            tenantClasses,
            tenantSubjects: Array.isArray(tenantBundle?.subjects) ? tenantBundle.subjects : [],
          });

          const validStudentKeys = new Set<string>();
          const studentByAnyKey = new Map<string, any>();
          (tenantStudents || []).forEach((st: any) => {
            const meta = st?.metaPayload || {};
            [st?.id, meta.id, st?.student_id, st?.studentId, meta.student_id]
              .filter(Boolean)
              .map(String)
              .forEach((k) => {
                validStudentKeys.add(k);
                studentByAnyKey.set(k, st);
              });
          });

          const updates: Record<string, string> = {};
          const deletes: string[] = [];

          for (const entry of rawEntries) {
            const sid = String(entry?.studentId || entry?.student_id || '').trim();
            const altSid = String(entry?.altStudentId || '').trim();
            if (!sid) continue;
            if (validStudentKeys.size > 0 && !validStudentKeys.has(sid) && !(altSid && validStudentKeys.has(altSid))) {
              return {
                ok: false as const,
                status: 400,
                error: `শিক্ষার্থী (${sid}) এই প্রতিষ্ঠানের তালিকাভুক্ত নয়।`,
              };
            }
            if (teacherScope.enforced && teacherScope.assignedClassTokens.size > 0) {
              const matchedSt = studentByAnyKey.get(sid) || (altSid ? studentByAnyKey.get(altSid) : null);
              const stClassId = String(matchedSt?.class_id || matchedSt?.metaPayload?.class_id || '').trim();
              const classObj = tenantClasses.find((c: any) => String(c?.id) === stClassId);
              if (stClassId && !isClassAllowedForTeacher(teacherScope, stClassId, classObj)) {
                return {
                  ok: false as const,
                  status: 403,
                  error: 'আপনি কেবল আপনার অ্যাসাইন্ড শ্রেণির শিক্ষার্থীদের মন্তব্য সংরক্ষণ করতে পারবেন।',
                };
              }
            }
            const cleaned = String(entry?.remark || '').trim().slice(0, 600);
            const keys = [`${examId}::${sid}`];
            if (altSid && altSid !== sid && (validStudentKeys.size === 0 || validStudentKeys.has(altSid))) {
              keys.push(`${examId}::${altSid}`);
            }
            keys.forEach((k) => {
              if (cleaned) updates[k] = cleaned;
              else deletes.push(k);
            });
          }

          const { updated } = await mutateTenantSettingsAtomic(tenantId, (bundle) => {
            const merged = { ...(bundle.examRemarks || {}) };
            deletes.forEach((k) => delete merged[k]);
            Object.entries(updates).forEach(([k, v]) => {
              merged[k] = v;
            });
            return { next: { examRemarks: merged } };
          });

          return {
            ok: true as const,
            examRemarks: updated.examRemarks || {},
            savedCount: rawEntries.length,
          };
        });

        if (outcome.ok === false) {
          return res.status(outcome.status).json({ success: false, error: outcome.error });
        }

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'ExamRemarks',
          target_id: examId,
          details: `পরীক্ষার (${examId}) জন্য ${outcome.savedCount}টি শিক্ষকের মন্তব্য সংরক্ষিত হয়েছে।`,
          severity: 'info',
          compliance_tag: 'EXAM_REMARKS_SAVED',
        });

        return res.json({
          success: true,
          data: { examRemarks: outcome.examRemarks },
        });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'মন্তব্য সংরক্ষণ করতে সমস্যা হয়েছে।'),
        });
      }
    }
  );

  // -------------------------------------------------------------
  // 3. Server-Synced Tenant Question Bank & Saved Papers
  // -------------------------------------------------------------
  app.get(
    '/api/exams/question-bank',
    verifyTenantGuard,
    requireRoles(EXAM_MARKS_WRITE_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const bundle = await getTenantSettingsBundle(tenantId);
        return res.json({
          success: true,
          data: {
            customQuestionBank: Array.isArray((bundle as any).customQuestionBank)
              ? (bundle as any).customQuestionBank
              : [],
            savedQuestionPapers: Array.isArray((bundle as any).savedQuestionPapers)
              ? (bundle as any).savedQuestionPapers
              : [],
            updated_at: bundle.updated_at,
          },
        });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'প্রশ্নব্যাংক লোড করা যায়নি।'),
        });
      }
    }
  );

  app.put(
    '/api/exams/question-bank',
    verifyTenantGuard,
    requireRoles(EXAM_MARKS_WRITE_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const body = req.body && typeof req.body === 'object' ? req.body : {};

        let sanitizedBank: Record<string, any>[] | undefined;
        if (body.customQuestionBank !== undefined) {
          if (!Array.isArray(body.customQuestionBank) || body.customQuestionBank.length > 2000) {
            return res.status(400).json({
              success: false,
              error: 'অবৈধ প্রশ্নব্যাংক ডাটা (সর্বোচ্চ ২০০০টি প্রশ্ন)।',
            });
          }
          sanitizedBank = body.customQuestionBank
            .map((q: any) => sanitizeCustomQuestionItem(q, tenantId))
            .filter((q: any): q is Record<string, any> => q !== null);
        }

        let sanitizedPapers: Record<string, any>[] | undefined;
        if (body.savedQuestionPapers !== undefined) {
          if (!Array.isArray(body.savedQuestionPapers) || body.savedQuestionPapers.length > 300) {
            return res.status(400).json({
              success: false,
              error: 'অবৈধ সংরক্ষিত প্রশ্নপত্র তালিকা (সর্বোচ্চ ৩০০টি প্রশ্নপত্র)।',
            });
          }
          sanitizedPapers = body.savedQuestionPapers
            .map((p: any) => sanitizeSavedQuestionPaper(p, tenantId))
            .filter((p: any): p is Record<string, any> => p !== null);
        }

        const updated = await withKeyLock(`qbank:${tenantId}`, async () => {
          const { updated: nextBundle } = await mutateTenantSettingsAtomic(tenantId, () => ({
            next: {
              ...(sanitizedBank !== undefined ? { customQuestionBank: sanitizedBank } : {}),
              ...(sanitizedPapers !== undefined ? { savedQuestionPapers: sanitizedPapers } : {}),
            } as any,
          }));
          return nextBundle;
        });

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'QuestionBank',
          target_id: tenantId,
          details: `প্রশ্নব্যাংক/প্রশ্নপত্র হালনাগাদ করা হয়েছে (কাস্টম প্রশ্ন: ${Array.isArray((updated as any).customQuestionBank) ? (updated as any).customQuestionBank.length : 0}, সংরক্ষিত প্রশ্নপত্র: ${Array.isArray((updated as any).savedQuestionPapers) ? (updated as any).savedQuestionPapers.length : 0})।`,
          severity: 'info',
          compliance_tag: body.savedQuestionPapers !== undefined ? 'QUESTION_PAPER_SAVED' : 'QUESTION_BANK_UPDATED',
        });

        return res.json({
          success: true,
          data: {
            customQuestionBank: (updated as any).customQuestionBank || [],
            savedQuestionPapers: (updated as any).savedQuestionPapers || [],
            updated_at: updated.updated_at,
          },
        });
      } catch (error: any) {
        return res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'প্রশ্নব্যাংক সংরক্ষণ করা যায়নি।'),
        });
      }
    }
  );
}
