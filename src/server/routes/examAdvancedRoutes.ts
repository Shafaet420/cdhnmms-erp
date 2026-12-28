import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { getStudents, updateStudent } from '../../db/students.ts';
import { getTeachers } from '../../db/teachers.ts';
import { getExams, getExamMarks } from '../../db/exams.ts';
import { getInstitutionRawById } from '../../db/institutions.ts';
import {
  getTenantSettingsBundle,
  mutateTenantSettingsAtomic,
} from '../../db/settings.ts';
import { resolveAuthorizedTenantId } from '../serverHelpers.ts';
import { sendSafeErrorResponse, toSafeClientError, withKeyLock } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { rateLimiter } from '../../middleware/security.ts';
import { getServerGeminiClient } from '../geminiClient.ts';
import {
  EXAM_FINAL_AUTHORITY_ROLES,
  EXAM_MARKS_WRITE_ROLES,
  isMadrasaCategory,
  isExamLockedOrPublishedRecord,
  isClassAllowedForTeacher,
  resolveTeacherAssignmentScope,
  sanitizeCustomQuestionItem,
  sanitizeSavedQuestionPaper,
} from '../examValidators.ts';
import {
  doesMarkMatchStudent,
  evaluateStudentMarksAggregate,
  filterMarksToActiveCurriculum,
  findSubjectMetaForMark,
  resolveFullMarks,
  resolveObtainedMarks,
} from '../../utils/examGradingEngine.ts';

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
          const [tenantStudents, tenantBundle, tenantMarks, tenantExams, instRaw] = await Promise.all([
            getStudents(tenantId),
            getTenantSettingsBundle(tenantId),
            getExamMarks(tenantId),
            getExams(tenantId),
            getInstitutionRawById(tenantId).catch(() => null),
          ]);
          const isMadrasa = isMadrasaCategory(instRaw?.category);

          const studentByKey = new Map<string, any>();
          (tenantStudents || []).forEach((st: any) => {
            const meta = st?.metaPayload || {};
            const keys = [st.id, meta.id, st.student_id, st.studentId, meta.student_id]
              .filter(Boolean)
              .map(String);
            keys.forEach((k) => studentByKey.set(k, st));
          });

          const tenantClasses = Array.isArray(tenantBundle?.classes) ? tenantBundle.classes : [];
          const tenantSubjects = Array.isArray(tenantBundle?.subjects) ? tenantBundle.subjects : [];
          const validClassIds = new Set(
            tenantClasses.map((c: any) => String(c?.id || '')).filter(Boolean)
          );
          const examSessionById = new Map<string, string>();
          (tenantExams || []).forEach((ex: any) => {
            const exMeta = ex?.metaPayload || {};
            const exSess = normalizeRollKey(ex?.academic_session || exMeta.academic_session || '');
            [ex?.id, ex?.examId, exMeta.id]
              .filter(Boolean)
              .map(String)
              .forEach((k) => examSessionById.set(k, exSess));
          });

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
            const allStudentMarks = (tenantMarks || [])
              .map((m: any) => ({ ...(m?.metaPayload || {}), ...m }))
              .filter((m: any) => doesMarkMatchStudent(m, stdObj));

            // Scope marks to student's current source session (or non-target session) to avoid multi-year cross-contamination
            const sourceSessionKey = normalizeRollKey(std.session_id || meta.session_id || '');
            const targetSessionKey = normalizeRollKey(targetSession);
            const sessionMatchedMarks = sourceSessionKey
              ? allStudentMarks.filter((m: any) => {
                  const exId = String(m.exam_id || m.examId || '');
                  const exSess = examSessionById.get(exId);
                  return Boolean(exSess && exSess === sourceSessionKey);
                })
              : [];
            const scopedRawMarks =
              sessionMatchedMarks.length > 0
                ? sessionMatchedMarks
                : allStudentMarks.filter((m: any) => {
                    const exId = String(m.exam_id || m.examId || '');
                    const exSess = examSessionById.get(exId);
                    return !exSess || !targetSessionKey || exSess !== targetSessionKey;
                  });

            // Group marks by exam and filter each exam strictly to active curriculum subjects of source class
            const rawMarksByExam = new Map<string, any[]>();
            scopedRawMarks.forEach((m: any) => {
              const exId = String(m.exam_id || m.examId || 'unknown');
              const bucket = rawMarksByExam.get(exId) || [];
              bucket.push(m);
              rawMarksByExam.set(exId, bucket);
            });
            const sourceClassId = currentClassId || undefined;
            const marksByExam = new Map<string, any[]>();
            const studentStoredMarks: any[] = [];
            rawMarksByExam.forEach((examRows, exId) => {
              const activeExamRows = filterMarksToActiveCurriculum(
                examRows,
                tenantSubjects,
                sourceClassId
              );
              if (activeExamRows.length > 0) {
                marksByExam.set(exId, activeExamRows);
                studentStoredMarks.push(...activeExamRows);
              }
            });

            let safeTotalMarks = Number.isFinite(rawTotal) ? Math.round(rawTotal * 100) / 100 : undefined;
            let safeGpa = Number.isFinite(rawGpa) ? Math.round(rawGpa * 100) / 100 : undefined;

            if (studentStoredMarks.length > 0) {
              const maxPossibleSum = studentStoredMarks.reduce((acc: number, m: any) => {
                const subMeta = findSubjectMetaForMark(m, tenantSubjects, sourceClassId);
                return acc + resolveFullMarks(subMeta, m, 100);
              }, 0);
              const actualSum = studentStoredMarks.reduce(
                (acc: number, m: any) => acc + resolveObtainedMarks(m),
                0
              );
              if (safeTotalMarks !== undefined && maxPossibleSum > 0 && safeTotalMarks > maxPossibleSum) {
                safeTotalMarks = Math.round(actualSum * 100) / 100;
              }

              // Compute per-exam canonical GPA to prevent GPA spoofing above earned exam results
              let maxEarnedExamGpa = 0;
              marksByExam.forEach((examRows) => {
                const agg = evaluateStudentMarksAggregate({
                  marks: examRows,
                  subjects: tenantSubjects,
                  classId: sourceClassId,
                  isMadrasa,
                });
                if (agg.gpa > maxEarnedExamGpa) {
                  maxEarnedExamGpa = agg.gpa;
                }
              });
              if (safeGpa !== undefined && safeGpa > maxEarnedExamGpa + 0.01) {
                safeGpa = Math.round(maxEarnedExamGpa * 100) / 100;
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
              gpa: safeGpa,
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
        return sendSafeErrorResponse(res, error, 'প্রমোশন কার্যকর করতে সার্ভারে সমস্যা হয়েছে।');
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
        return sendSafeErrorResponse(res, error, 'মন্তব্য সংরক্ষণ করতে সমস্যা হয়েছে।');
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
        return sendSafeErrorResponse(res, error, 'প্রশ্নব্যাংক লোড করা যায়নি।');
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
        return sendSafeErrorResponse(res, error, 'প্রশ্নব্যাংক সংরক্ষণ করা যায়নি।');
      }
    }
  );

  // -------------------------------------------------------------
  // 4. Real Server-Side Gemini AI Question Paper Generator
  // -------------------------------------------------------------
  app.post(
    '/api/exams/ai-generate-paper',
    rateLimiter(60000, 12, 'ai_question_paper'),
    verifyTenantGuard,
    requireRoles(EXAM_MARKS_WRITE_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const body = req.body && typeof req.body === 'object' ? req.body : {};

        const examName = String(body.examName || '').trim().slice(0, 120);
        const classId = String(body.classId || '').trim().slice(0, 60);
        const subjectId = String(body.subjectId || '').trim().slice(0, 60);
        const className = String(body.className || 'নির্বাচিত শ্রেণি').trim().slice(0, 80);
        const subjectName = String(body.subjectName || 'পাঠ্য বিষয়').trim().slice(0, 100);
        const subjectCode = String(body.subjectCode || '১০১').trim().slice(0, 30);
        const examDuration = String(body.examDuration || '২ ঘণ্টা ৩০ মিনিট').trim().slice(0, 60);
        const syllabusTopic = String(body.syllabusTopic || '').trim().slice(0, 400);
        const isMadrasa = Boolean(body.isMadrasa);
        const paperFormat = (['mixed', 'cq_only', 'mcq_only', 'madrasah_special'].includes(String(body.paperFormat))
          ? String(body.paperFormat)
          : 'mixed') as 'mixed' | 'cq_only' | 'mcq_only' | 'madrasah_special';
        const difficultyRatio = (['standard', 'easy', 'hard'].includes(String(body.difficultyRatio))
          ? String(body.difficultyRatio)
          : 'standard') as 'standard' | 'easy' | 'hard';
        const fullMarks = Math.max(10, Math.min(200, Math.round(Number(body.fullMarks) || 100)));

        if (!examName) {
          return res.status(400).json({
            success: false,
            error: 'অনুগ্রহ করে পরীক্ষার নাম প্রদান করুন।',
          });
        }

        const wantCq = paperFormat !== 'mcq_only';
        const wantMcq = paperFormat !== 'cq_only';
        const wantShort = paperFormat === 'mixed' || paperFormat === 'madrasah_special';

        const cqTarget = wantCq ? Math.max(1, Math.min(8, Math.round(Number(body.cqCount) || 4))) : 0;
        const mcqTarget = wantMcq ? Math.max(1, Math.min(15, Math.round(Number(body.mcqCount) || 8))) : 0;
        const shortTarget = wantShort ? Math.max(1, Math.min(8, Math.round(Number(body.shortCount) || 4))) : 0;

        const sampleRefs = Array.isArray(body.sampleQuestions)
          ? body.sampleQuestions
              .slice(0, 6)
              .map((s: unknown) => String(s || '').trim().slice(0, 180))
              .filter(Boolean)
          : [];

        let ai;
        try {
          ai = getServerGeminiClient();
        } catch {
          return res.status(503).json({
            success: false,
            error: 'সার্ভারে Gemini AI সেবা বর্তমানে কনফিগার করা নেই। প্রতিষ্ঠানের প্রশ্নব্যাংক মোড ব্যবহার করুন অথবা পরে চেষ্টা করুন।',
          });
        }

        const difficultyLabel =
          difficultyRatio === 'easy'
            ? 'সহজ ও মৌলিক ধারণাভিত্তিক'
            : difficultyRatio === 'hard'
            ? 'উচ্চতর দক্ষতা ও মেধাভিত্তিক'
            : 'সুষম (সহজ, মাঝারি ও কঠিন সমন্বিত)';

        const promptLines = [
          `বাংলাদেশের ${isMadrasa ? 'মাদরাসা শিক্ষাবোর্ড / ইসলামিক' : 'জাতীয় শিক্ষাক্রম (NCTB)'} মানদণ্ডে একটি সম্পূর্ণ পরীক্ষার প্রশ্নপত্র তৈরি করো।`,
          `পরীক্ষার নাম: ${examName}`,
          `শ্রেণি: ${className}`,
          `বিষয়: ${subjectName} (কোড: ${subjectCode})`,
          `পূর্ণমান: ${fullMarks}, সময়: ${examDuration}`,
          `কঠিন্যের মাত্রা: ${difficultyLabel}`,
          syllabusTopic ? `নির্দিষ্ট অধ্যায় / সিলেবাস নির্দেশনা: ${syllabusTopic}` : '',
          `প্রয়োজনীয় প্রশ্নসংখ্যা:`,
          `- সৃজনশীল (CQ): ${cqTarget}টি (প্রতিটিতে উদ্দীপক ও ক=১, খ=২, গ=৩, ঘ=৪ নম্বরের ৪টি উপপ্রশ্ন থাকবে)`,
          `- বহুনির্বাচনী (MCQ): ${mcqTarget}টি (প্রতিটিতে ক, খ, গ, ঘ এই ৪টি অপশন ও ঠিক ১টি সঠিক উত্তর থাকবে)`,
          `- সংক্ষিপ্ত / ${isMadrasa ? 'তাহফিজ ও ব্যাখ্যামূলক' : 'ব্যাখ্যামূলক'} প্রশ্ন: ${shortTarget}টি (প্রতিটি ২ বা ৫ নম্বরের)`,
          sampleRefs.length > 0
            ? `প্রতিষ্ঠানের নিজস্ব প্রশ্নব্যাংকের স্টাইল রেফারেন্স (হুবহু কপি না করে মানদণ্ড অনুসরণ করো):\n${sampleRefs.map((q: string, idx: number) => `${idx + 1}. ${q}`).join('\n')}`
            : '',
          'সব টেক্সট শুদ্ধ ও প্রাঞ্জল বাংলায় লেখো (ইংরেজি বা আরবি বিষয় হলে সংশ্লিষ্ট ভাষা যথাযথভাবে ব্যবহার করো)।',
        ].filter(Boolean);

        const responseSchema = {
          type: 'object',
          properties: {
            general_instructions: {
              type: 'array',
              items: { type: 'string' },
            },
            answer_rubric: { type: 'string' },
            cq_questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  chapter: { type: 'string' },
                  difficulty: { type: 'string', enum: ['সহজ', 'মাঝারি', 'কঠিন'] },
                  stimulus: { type: 'string' },
                  question_text: { type: 'string' },
                  marks: { type: 'integer' },
                  model_answer: { type: 'string' },
                  sub_questions: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        label: { type: 'string' },
                        text: { type: 'string' },
                        marks: { type: 'integer' },
                      },
                      required: ['label', 'text', 'marks'],
                    },
                  },
                },
                required: ['chapter', 'difficulty', 'stimulus', 'question_text', 'marks', 'sub_questions'],
              },
            },
            mcq_questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  chapter: { type: 'string' },
                  difficulty: { type: 'string', enum: ['সহজ', 'মাঝারি', 'কঠিন'] },
                  question_text: { type: 'string' },
                  correct_key: { type: 'string', enum: ['ক', 'খ', 'গ', 'ঘ'] },
                  options: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        key: { type: 'string' },
                        text: { type: 'string' },
                      },
                      required: ['key', 'text'],
                    },
                  },
                },
                required: ['chapter', 'difficulty', 'question_text', 'correct_key', 'options'],
              },
            },
            short_questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  chapter: { type: 'string' },
                  difficulty: { type: 'string', enum: ['সহজ', 'মাঝারি', 'কঠিন'] },
                  question_text: { type: 'string' },
                  marks: { type: 'integer' },
                  model_answer: { type: 'string' },
                },
                required: ['chapter', 'difficulty', 'question_text', 'marks'],
              },
            },
          },
          required: ['general_instructions', 'answer_rubric', 'cq_questions', 'mcq_questions', 'short_questions'],
        };

        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            'You are an experienced Bangladeshi school and madrasah curriculum exam paper setter. Output strictly valid JSON matching the requested schema.',
          input: promptLines.join('\n'),
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: responseSchema,
          },
          store: false,
        });

        const rawText = String(interaction.output_text || '').trim();
        if (!rawText) {
          return res.status(502).json({
            success: false,
            error: 'Gemini AI থেকে কোনো প্রশ্নপত্র পাওয়া যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
          });
        }

        let parsed: any;
        try {
          parsed = JSON.parse(rawText);
        } catch {
          return res.status(502).json({
            success: false,
            error: 'Gemini AI থেকে প্রাপ্ত প্রশ্নপত্রের ফরম্যাট যাচাই করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
          });
        }

        const nowTs = Date.now();
        const normalizeDiff = (v: unknown): 'সহজ' | 'মাঝারি' | 'কঠিন' =>
          v === 'সহজ' || v === 'কঠিন' ? v : 'মাঝারি';

        const cqQuestions = (Array.isArray(parsed.cq_questions) ? parsed.cq_questions : [])
          .slice(0, cqTarget)
          .map((q: any, idx: number) => ({
            id: `qb-ai-cq-${nowTs}-${idx}`,
            institution_id: tenantId,
            class_id: classId,
            subject_id: subjectId,
            chapter: String(q?.chapter || syllabusTopic || 'পাঠ্যবই').trim().slice(0, 120),
            type: 'CQ' as const,
            difficulty: normalizeDiff(q?.difficulty),
            bloom: 'প্রয়োগমূলক' as const,
            marks: Math.max(1, Math.min(20, Number(q?.marks) || 10)),
            stimulus: String(q?.stimulus || '').trim().slice(0, 1500),
            question_text: String(q?.question_text || 'উদ্দীপকটি পড়ে নিচের প্রশ্নগুলোর উত্তর দাও:').trim().slice(0, 500),
            model_answer: String(q?.model_answer || '').trim().slice(0, 1500) || undefined,
            sub_questions: Array.isArray(q?.sub_questions) && q.sub_questions.length > 0
              ? q.sub_questions.slice(0, 4).map((sq: any, sIdx: number) => ({
                  label: String(sq?.label || ['ক', 'খ', 'গ', 'ঘ'][sIdx] || 'ক').slice(0, 6),
                  text: String(sq?.text || '').trim().slice(0, 400),
                  marks: Math.max(1, Math.min(10, Number(sq?.marks) || sIdx + 1)),
                }))
              : undefined,
          }))
          .filter((q: any) => Boolean(q.question_text));

        const mcqQuestions = (Array.isArray(parsed.mcq_questions) ? parsed.mcq_questions : [])
          .slice(0, mcqTarget)
          .map((q: any, idx: number) => {
            const correctKey = ['ক', 'খ', 'গ', 'ঘ'].includes(String(q?.correct_key)) ? String(q.correct_key) : 'ক';
            const keys = ['ক', 'খ', 'গ', 'ঘ'];
            const rawOpts = Array.isArray(q?.options) ? q.options.slice(0, 4) : [];
            const options = keys.map((k, oIdx) => {
              const found = rawOpts.find((o: any) => String(o?.key || '').trim() === k) || rawOpts[oIdx];
              return {
                key: k,
                text: String(found?.text || `অপশন ${k}`).trim().slice(0, 200),
                isCorrect: k === correctKey,
              };
            });
            return {
              id: `qb-ai-mcq-${nowTs}-${idx}`,
              institution_id: tenantId,
              class_id: classId,
              subject_id: subjectId,
              chapter: String(q?.chapter || syllabusTopic || 'পাঠ্যবই').trim().slice(0, 120),
              type: 'MCQ' as const,
              difficulty: normalizeDiff(q?.difficulty),
              bloom: 'জ্ঞানমূলক' as const,
              marks: 1,
              question_text: String(q?.question_text || '').trim().slice(0, 500),
              options,
            };
          })
          .filter((q: any) => Boolean(q.question_text));

        const shortQuestions = (Array.isArray(parsed.short_questions) ? parsed.short_questions : [])
          .slice(0, shortTarget)
          .map((q: any, idx: number) => ({
            id: `qb-ai-short-${nowTs}-${idx}`,
            institution_id: tenantId,
            class_id: classId,
            subject_id: subjectId,
            chapter: String(q?.chapter || syllabusTopic || 'পাঠ্যবই').trim().slice(0, 120),
            type: (isMadrasa && paperFormat === 'madrasah_special' ? 'Tahfiz' : 'Short') as 'Tahfiz' | 'Short',
            difficulty: normalizeDiff(q?.difficulty),
            bloom: 'অনুধাবনমূলক' as const,
            marks: Math.max(1, Math.min(10, Number(q?.marks) || 2)),
            question_text: String(q?.question_text || '').trim().slice(0, 500),
            model_answer: String(q?.model_answer || '').trim().slice(0, 1000) || undefined,
          }))
          .filter((q: any) => Boolean(q.question_text));

        const generalInstructions = Array.isArray(parsed.general_instructions) && parsed.general_instructions.length > 0
          ? parsed.general_instructions
              .slice(0, 6)
              .map((s: unknown) => String(s || '').trim().slice(0, 240))
              .filter(Boolean)
          : ['প্রশ্নপত্রের ডানপাশের সংখ্যা প্রশ্নের পূর্ণমান জ্ঞাপক।', 'সকল প্রশ্নের উত্তর স্পষ্ট ও পরিচ্ছন্ন হস্তাক্ষরে দাও।'];

        const paper = {
          id: `paper-ai-${nowTs}`,
          institution_id: tenantId,
          title: `${examName} - ${subjectName} প্রশ্নপত্র`,
          class_name: className,
          subject_name: subjectName,
          subject_code: subjectCode,
          exam_name: examName,
          duration: examDuration,
          full_marks: fullMarks,
          general_instructions: generalInstructions,
          cq_questions: cqQuestions,
          mcq_questions: mcqQuestions,
          short_questions: shortQuestions,
          answer_rubric:
            String(parsed.answer_rubric || '').trim().slice(0, 1500) ||
            `Gemini AI নির্মিত মূল্যায়ন নির্দেশিকা: ${subjectName} (${examName})`,
          created_at: new Date().toISOString().split('T')[0],
        };

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'CREATE',
          module: 'AIQuestionGenerator',
          target_id: paper.id,
          details: `Gemini AI দিয়ে প্রশ্নপত্র তৈরি: ${subjectName} (${className}) — CQ: ${cqQuestions.length}, MCQ: ${mcqQuestions.length}, সংক্ষিপ্ত: ${shortQuestions.length}`,
          severity: 'info',
          compliance_tag: 'AI_QUESTION_PAPER_GENERATED',
        });

        return res.json({
          success: true,
          data: {
            paper,
            generatedQuestions: [...cqQuestions, ...mcqQuestions, ...shortQuestions],
          },
        });
      } catch (error: any) {
        console.error('Gemini AI question generation error:', error);
        return res.status(502).json({
          success: false,
          error: toSafeClientError(error, 'Gemini AI দিয়ে প্রশ্নপত্র তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।'),
        });
      }
    }
  );
}
