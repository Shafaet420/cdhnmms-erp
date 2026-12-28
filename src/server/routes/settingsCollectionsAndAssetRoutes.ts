import type { Express } from 'express';
import fs from 'fs';
import path from 'path';
import {
  verifyTenantGuard,
  requireRoles,
  ACADEMIC_WRITE_ROLES,
  FINANCE_WRITE_ROLES,
  STAFF_MANAGEMENT_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { rateLimiter } from '../../middleware/security.ts';
import { updateInstitutionDb } from '../../db/institutions.ts';
import { getExams } from '../../db/exams.ts';
import { getStudents } from '../../db/students.ts';
import { getTeachers, getStaff } from '../../db/teachers.ts';
import {
  getTenantSettingsBundle,
  mutateTenantSettingsAtomic,
  updateTenantExtendedCollectionsDb,
} from '../../db/settings.ts';
import {
  ADMIN_INSTITUTION_ROLES,
  resolveAuthorizedTenantId,
  resolveCallerStudentIds,
  resolveEffectiveLearnerRole,
  isSafeMediaUrl,
} from '../serverHelpers.ts';
import { sendSafeErrorResponse } from '../concurrencyLock.ts';
import {
  EXAM_CONTROLLER_ROLES,
  EXAM_MARKS_WRITE_ROLES,
  isExamLockedOrPublishedRecord,
  sanitizeSeatingPlanEntry,
} from '../examValidators.ts';
import { collectCallerSelfEmployeeIds } from '../attendanceValidators.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { ALLOWED_DOCUMENT_TYPES, buildServerSignedDocumentQr } from './documentEngineRoutes.ts';
import { resolveServerTenantHmacSalt } from '../secretCipher.ts';

function getDhakaLocalIsoDate(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().split('T')[0];
  }
}

const DANGEROUS_PROP_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const COLLECTION_MEDIA_KEY_RE = /(url|photo|avatar|logo|seal|signature|image|file|attachment|thumbnail|video|link)$/i;

function sanitizePayloadValue<T>(val: T, depth = 0): T {
  if (depth > 8 || val === null || val === undefined || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    return val.map((item) => sanitizePayloadValue(item, depth + 1)) as unknown as T;
  }
  const clean: Record<string, any> = {};
  for (const key of Object.keys(val as Record<string, any>)) {
    if (DANGEROUS_PROP_KEYS.has(key)) continue;
    const rawChild = (val as Record<string, any>)[key];
    if (typeof rawChild === 'string' && COLLECTION_MEDIA_KEY_RE.test(key)) {
      if (rawChild !== '' && !isSafeMediaUrl(rawChild, true)) {
        clean[key] = '';
        continue;
      }
    }
    clean[key] = sanitizePayloadValue(rawChild, depth + 1);
  }
  return clean as T;
}

function pinTenantCollectionArray(items: any[], tenantId: string, maxLen: number): any[] {
  return items
    .filter((it) => it && typeof it === 'object' && !Array.isArray(it))
    .slice(0, maxLen)
    .map((it) => ({
      ...sanitizePayloadValue(it),
      institution_id: tenantId,
    }));
}

function getCallerRoles(user: AuthRequest['user']): string[] {
  if (!user) return [];
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    return user.roles.map(String);
  }
  return user.role ? [String(user.role)] : [];
}

function hasAnyCallerRole(user: AuthRequest['user'], allowed: readonly string[]): boolean {
  if (!user) return false;
  if (user.is_super_admin) return true;
  const roles = getCallerRoles(user);
  return roles.some((r) => allowed.includes(r));
}

export function registerSettingsCollectionsAndAssetRoutes(app: Express) {
  app.put('/api/settings/collections', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const callerRoles = getCallerRoles(req.user);
      const canWriteAcademic = hasAnyCallerRole(req.user, ACADEMIC_WRITE_ROLES);
      const canWriteFinance = hasAnyCallerRole(req.user, FINANCE_WRITE_ROLES);
      const canWriteAdmin = hasAnyCallerRole(req.user, ADMIN_INSTITUTION_ROLES);
      const canManageSeatingPlans = hasAnyCallerRole(req.user, EXAM_CONTROLLER_ROLES);
      const canWriteExamRemarks = hasAnyCallerRole(req.user, EXAM_MARKS_WRITE_ROLES);

      if (!canWriteAcademic && !canWriteFinance && !canWriteAdmin) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Only authorized academic, finance, or admin staff can replace institutional collections',
        });
      }

      let sanitizedSeatingPlans: Record<string, any>[] | undefined;
      if (req.body?.seatingPlans !== undefined) {
        if (!canManageSeatingPlans) {
          return res.status(403).json({
            success: false,
            error: 'অননুমোদিত: শুধুমাত্র পরীক্ষা নিয়ন্ত্রক বা প্রশাসনিক কর্তৃপক্ষ সিটিং প্ল্যান তৈরি বা পরিবর্তন করতে পারবেন।',
          });
        }
        if (
          !Array.isArray(req.body.seatingPlans) ||
          req.body.seatingPlans.length > 300 ||
          !req.body.seatingPlans.every((p: any) => p && typeof p === 'object' && !Array.isArray(p))
        ) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ সিটিং প্ল্যান ডাটা ফরম্যাট।',
          });
        }
        sanitizedSeatingPlans = req.body.seatingPlans
          .map((p: any) => sanitizeSeatingPlanEntry(p, tenantId))
          .filter((p: any): p is Record<string, any> => p !== null);
      }

      let sanitizedExamRemarks: Record<string, string> | undefined;
      if (req.body?.examRemarks !== undefined) {
        if (!canWriteExamRemarks) {
          return res.status(403).json({
            success: false,
            error: 'অননুমোদিত: পরীক্ষার মন্তব্য সংরক্ষণের অনুমতি আপনার নেই।',
          });
        }
        if (!req.body.examRemarks || typeof req.body.examRemarks !== 'object' || Array.isArray(req.body.examRemarks)) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ মন্তব্য ডাটা ফরম্যাট।',
          });
        }

        const [existingBundle, tenantExams] = await Promise.all([
          getTenantSettingsBundle(tenantId),
          getExams(tenantId),
        ]);
        const lockedExamIds = new Set<string>();
        (tenantExams || [])
          .filter((e: any) => isExamLockedOrPublishedRecord(e))
          .forEach((e: any) => {
            [e?.id, e?.examId, e?.metaPayload?.id]
              .filter(Boolean)
              .map(String)
              .forEach((k) => lockedExamIds.add(k));
          });
        const prevRemarks: Record<string, any> =
          existingBundle?.examRemarks && typeof existingBundle.examRemarks === 'object'
            ? existingBundle.examRemarks
            : {};
        const incomingRemarks: Record<string, any> = req.body.examRemarks;
        const incomingEntries = Object.entries(incomingRemarks);
        if (incomingEntries.length > 5000) {
          return res.status(400).json({
            success: false,
            error: 'মন্তব্য তালিকা সর্বোচ্চ ৫০০০টি এন্ট্রিতে সীমাবদ্ধ।',
          });
        }
        sanitizedExamRemarks = { ...prevRemarks };
        for (const [rawKey, rawVal] of incomingEntries) {
          if (rawKey === '__proto__' || rawKey === 'constructor' || rawKey === 'prototype') continue;
          const cleanKey = String(rawKey).trim().slice(0, 160);
          if (!cleanKey || typeof rawVal !== 'string') continue;
          const cleanVal = rawVal.trim().slice(0, 600);
          const parts = cleanKey.split('::');
          const examId = parts.length > 1 ? parts[0] : '';
          const prevVal = typeof prevRemarks[cleanKey] === 'string' ? prevRemarks[cleanKey].trim() : undefined;
          if (examId && lockedExamIds.has(examId)) {
            if (prevVal !== cleanVal) {
              return res.status(409).json({
                success: false,
                error: 'লক বা প্রকাশিত পরীক্ষার মন্তব্য পরিবর্তন করা যাবে না।',
              });
            }
            continue;
          }
          if (cleanVal) {
            sanitizedExamRemarks[cleanKey] = cleanVal;
          } else {
            delete sanitizedExamRemarks[cleanKey];
          }
        }
        if (Object.keys(sanitizedExamRemarks).length > 5000) {
          return res.status(400).json({
            success: false,
            error: 'মন্তব্য তালিকা সর্বোচ্চ ৫০০০টি এন্ট্রিতে সীমাবদ্ধ।',
          });
        }
      }

      const canWritePayroll = Boolean(
        req.user?.is_super_admin ||
          hasAnyCallerRole(req.user, ADMIN_INSTITUTION_ROLES) ||
          callerRoles.includes('accountant')
      );
      const canManageDocuments = Boolean(
        req.user?.is_super_admin ||
          hasAnyCallerRole(req.user, ADMIN_INSTITUTION_ROLES) ||
          hasAnyCallerRole(req.user, STAFF_MANAGEMENT_ROLES) ||
          hasAnyCallerRole(req.user, FINANCE_WRITE_ROLES) ||
          hasAnyCallerRole(req.user, EXAM_CONTROLLER_ROLES)
      );

      if (req.body?.feeStructures !== undefined) {
        if (!canWriteFinance) {
          return res.status(403).json({
            success: false,
            error: 'অননুমোদিত: ফি স্ট্রাকচার পরিবর্তনের অনুমতি আপনার নেই।',
          });
        }
        if (
          !Array.isArray(req.body.feeStructures) ||
          req.body.feeStructures.length > 300 ||
          !req.body.feeStructures.every(
            (f: any) =>
              Boolean(f) &&
              typeof f === 'object' &&
              !Array.isArray(f) &&
              Number.isFinite(Number(f.amount)) &&
              Number(f.amount) >= 0
          )
        ) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ ফি স্ট্রাকচার ডাটা।',
          });
        }
      }

      let sanitizedPayrollRecords: any[] | undefined;
      if (req.body?.payrollRecords !== undefined) {
        if (!canWritePayroll) {
          return res.status(403).json({
            success: false,
            error: 'অননুমোদিত: শুধুমাত্র হিসাবরক্ষক বা প্রতিষ্ঠান প্রশাসক পেরোল তৈরি ও বিতরণ করতে পারবেন।',
          });
        }
        if (
          !Array.isArray(req.body.payrollRecords) ||
          req.body.payrollRecords.length > 500 ||
          !req.body.payrollRecords.every((p: any) => Boolean(p) && typeof p === 'object' && !Array.isArray(p))
        ) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ পেরোল ডাটা ফরম্যাট।',
          });
        }

        const isValidNonNegMoney = (v: unknown) => {
          const n = Number(v ?? 0);
          return Number.isFinite(n) && n >= 0 && n <= 50_000_000;
        };

        const existingBundleForPayroll = await getTenantSettingsBundle(tenantId);
        const prevPayrollList = Array.isArray(existingBundleForPayroll?.payrollRecords)
          ? existingBundleForPayroll.payrollRecords
          : [];
        const prevPayrollById = new Map<string, any>();
        for (const prevRec of prevPayrollList) {
          if (prevRec && typeof prevRec === 'object' && prevRec.id) {
            prevPayrollById.set(String(prevRec.id), prevRec);
          }
        }

        const incomingIds = new Set<string>();
        const validatedPayroll: any[] = [];
        for (const rawRec of req.body.payrollRecords) {
          const recId = String(rawRec.id || '').trim();
          if (recId) incomingIds.add(recId);
          if (
            !isValidNonNegMoney(rawRec.basic_salary) ||
            !isValidNonNegMoney(rawRec.housing_allowance) ||
            !isValidNonNegMoney(rawRec.medical_allowance) ||
            !isValidNonNegMoney(rawRec.special_bonus) ||
            !isValidNonNegMoney(rawRec.provident_fund) ||
            !isValidNonNegMoney(rawRec.attendance_deduction) ||
            !isValidNonNegMoney(rawRec.advance_deduction) ||
            !isValidNonNegMoney(rawRec.net_salary)
          ) {
            return res.status(400).json({
              success: false,
              error: 'অবৈধ পেরোল অঙ্ক: মূল বেতন, ভাতা, বোনাস ও কর্তন অ-ঋণাত্মক বৈধ সংখ্যা হতে হবে।',
            });
          }

          const basic = Math.round(Number(rawRec.basic_salary ?? 0));
          const housing = Math.round(Number(rawRec.housing_allowance ?? 0));
          const medical = Math.round(Number(rawRec.medical_allowance ?? 0));
          const bonus = Math.round(Number(rawRec.special_bonus ?? 0));
          const pf = Math.round(Number(rawRec.provident_fund ?? 0));
          const attDed = Math.round(Number(rawRec.attendance_deduction ?? 0));
          const advDed = Math.round(Number(rawRec.advance_deduction ?? 0));
          const computedNet = Math.max(0, basic + housing + medical + bonus - pf - attDed - advDed);
          const nextStatus = String(rawRec.status || '').trim() === 'Paid' ? 'Paid' : 'Pending';

          const prevRec = recId ? prevPayrollById.get(recId) : undefined;
          if (prevRec && String(prevRec.status || '').trim() === 'Paid') {
            const prevNet = Math.round(Number(prevRec.net_salary ?? 0));
            const prevBasic = Math.round(Number(prevRec.basic_salary ?? 0));
            const prevPerson = String(prevRec.person_id || prevRec.teacher_id || '').trim();
            const nextPerson = String(rawRec.person_id || rawRec.teacher_id || '').trim();
            const prevMonth = String(prevRec.month || '').trim();
            const nextMonth = String(rawRec.month || '').trim();
            const incomingNet = Math.round(Number(rawRec.net_salary ?? computedNet));
            if (
              nextStatus !== 'Paid' ||
              incomingNet !== prevNet ||
              basic !== prevBasic ||
              (prevPerson && nextPerson && prevPerson !== nextPerson) ||
              (prevMonth && nextMonth && prevMonth !== nextMonth)
            ) {
              return res.status(409).json({
                success: false,
                error: 'পরিশোধিত (Paid) পেরোল রেকর্ড পরিবর্তন বা পেন্ডিং অবস্থায় ফেরত নেওয়া যাবে না।',
              });
            }
            validatedPayroll.push({
              ...prevRec,
              institution_id: tenantId,
            });
            continue;
          }

          validatedPayroll.push({
            ...rawRec,
            basic_salary: basic,
            housing_allowance: housing,
            medical_allowance: medical,
            special_bonus: bonus,
            provident_fund: pf,
            attendance_deduction: attDed,
            advance_deduction: advDed,
            net_salary: computedNet,
            status: nextStatus,
            institution_id: tenantId,
          });
        }

        // Prevent deletion of previously Paid payroll records
        for (const prevRec of prevPayrollList) {
          if (
            prevRec &&
            String(prevRec.status || '').trim() === 'Paid' &&
            prevRec.id &&
            !incomingIds.has(String(prevRec.id))
          ) {
            return res.status(409).json({
              success: false,
              error: 'পরিশোধিত (Paid) পেরোল রেকর্ড তালিকা থেকে মুছে ফেলা যাবে না।',
            });
          }
        }

        sanitizedPayrollRecords = pinTenantCollectionArray(validatedPayroll, tenantId, 500);
      }

      if (req.body?.issuedDocuments !== undefined) {
        return res.status(400).json({
          success: false,
          error: 'ইস্যুকৃত ডকুমেন্ট সরাসরি /api/settings/collections দিয়ে পরিবর্তন করা যাবে না। অনুগ্রহ করে /api/documents/issue বা /api/documents/:id/revoke ব্যবহার করুন।',
        });
      }

      const updated = await updateTenantExtendedCollectionsDb(tenantId, {
        dailyDiaries:
          canWriteAcademic && Array.isArray(req.body?.dailyDiaries)
            ? pinTenantCollectionArray(req.body.dailyDiaries, tenantId, 1000)
            : undefined,
        seatingPlans: canManageSeatingPlans ? sanitizedSeatingPlans : undefined,
        examRemarks: canWriteExamRemarks ? sanitizedExamRemarks : undefined,
        syllabusItems:
          canWriteAcademic && Array.isArray(req.body?.syllabusItems)
            ? pinTenantCollectionArray(req.body.syllabusItems, tenantId, 1000)
            : undefined,
        whatsappBotConfig:
          canWriteAdmin &&
          req.body?.whatsappBotConfig &&
          typeof req.body.whatsappBotConfig === 'object' &&
          !Array.isArray(req.body.whatsappBotConfig)
            ? sanitizePayloadValue(req.body.whatsappBotConfig)
            : undefined,
        feeStructures:
          canWriteFinance && Array.isArray(req.body?.feeStructures)
            ? pinTenantCollectionArray(req.body.feeStructures, tenantId, 300)
            : undefined,
        payrollRecords:
          canWritePayroll && Array.isArray(sanitizedPayrollRecords)
            ? sanitizedPayrollRecords
            : undefined,
      });

      if (req.body?.seatingPlans !== undefined) {
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'ExamSeatingPlan',
          target_id: tenantId,
          details: `পরীক্ষার সিটিং প্ল্যান আপডেট করা হয়েছে (মোট রুম: ${Array.isArray(updated.seatingPlans) ? updated.seatingPlans.length : 0})`,
          severity: 'medium',
          compliance_tag: 'SEATING_PLAN_UPDATED',
        });
      }

      if (req.body?.payrollRecords !== undefined) {
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'PayrollEngine',
          target_id: tenantId,
          details: `পেরোল শিট আপডেট/সংরক্ষণ করা হয়েছে (মোট রেকর্ড: ${Array.isArray(updated.payrollRecords) ? updated.payrollRecords.length : 0})`,
          severity: 'medium',
          compliance_tag: 'PAYROLL_UPDATED',
        });
      }

      if (req.body?.feeStructures !== undefined) {
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'FeeStructure',
          target_id: tenantId,
          details: `ফি চার্ট ও স্কেল আপডেট করা হয়েছে (মোট খাত: ${Array.isArray(updated.feeStructures) ? updated.feeStructures.length : 0})`,
          severity: 'low',
          compliance_tag: 'FEE_STRUCTURES_UPDATED',
        });
      }

      res.json({
        success: true,
        data: {
          dailyDiaries: updated.dailyDiaries,
          seatingPlans: updated.seatingPlans,
          examRemarks: updated.examRemarks || {},
          syllabusItems: updated.syllabusItems || [],
          whatsappBotConfig: canWriteAdmin ? updated.whatsappBotConfig : undefined,
          feeStructures: updated.feeStructures,
          payrollRecords: canWritePayroll ? updated.payrollRecords : undefined,
          issuedDocuments: canManageDocuments ? updated.issuedDocuments : undefined,
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'প্রাতিষ্ঠানিক কালেকশন সংরক্ষণ করা যায়নি।');
    }
  });

  app.post('/api/settings/document-request', rateLimiter(60000, 30, 'doc_request'), verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const callerRole = String(req.user?.role || '');
      const callerRoles = getCallerRoles(req.user);
      const callerUid = String(req.user?.uid || '');
      const isDocumentIssuer = Boolean(
        req.user?.is_super_admin ||
          hasAnyCallerRole(req.user, ADMIN_INSTITUTION_ROLES) ||
          hasAnyCallerRole(req.user, STAFF_MANAGEMENT_ROLES) ||
          hasAnyCallerRole(req.user, FINANCE_WRITE_ROLES) ||
          hasAnyCallerRole(req.user, EXAM_CONTROLLER_ROLES)
      );
      const isTeacherSelfRequester = !isDocumentIssuer && callerRoles.includes('teacher');

      const docBody = req.body || {};
      const recipientId = String(docBody.recipient_id || '').trim();
      let recipientName = String(docBody.recipient_name || '').trim().slice(0, 140);
      const documentType = String(docBody.document_type || '').trim();

      if (!recipientId || !recipientName || !documentType) {
        return res.status(400).json({
          success: false,
          error: 'Missing required document request fields (recipient_id, recipient_name, document_type)',
        });
      }
      if (isDocumentIssuer && !ALLOWED_DOCUMENT_TYPES.has(documentType)) {
        return res.status(400).json({
          success: false,
          error: 'অননুমোদিত বা অবৈধ ডকুমেন্টের ধরন।',
        });
      }

      const allowedLearnerDocTypes = new Set([
        'Testimonial',
        'Transfer Certificate',
        'Character Certificate',
        'Marksheet',
      ]);
      const allowedTeacherDocTypes = new Set([
        'Experience Certificate',
        'Salary Certificate',
        'Character Certificate',
        'Teacher ID Card',
      ]);

      let callerAllowedIds = new Set<string>();
      let authoritativeClassOrDesignation = String(docBody.class_or_designation || '').trim().slice(0, 120);
      const rawMeta = typeof docBody.meta_payload === 'object' && docBody.meta_payload ? docBody.meta_payload : {};
      let safeMetaPayload: Record<string, any> = rawMeta;

      if (isTeacherSelfRequester) {
        if (!allowedTeacherDocTypes.has(documentType)) {
          return res.status(400).json({
            success: false,
            error: 'অননুমোদিত সনদের ধরন। কেবল অভিজ্ঞতা, বেতন, চারিত্রিক সনদ বা আইডি কার্ড রি-ইস্যুর আবেদন করা যাবে।',
          });
        }
        const [tenantTeachers, tenantStaff] = await Promise.all([
          getTeachers(tenantId),
          getStaff(tenantId),
        ]);
        callerAllowedIds = collectCallerSelfEmployeeIds(callerUid, tenantTeachers, tenantStaff);
        if (!callerAllowedIds.has(recipientId)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: আপনি কেবল নিজের শিক্ষক প্রোফাইলের জন্য সনদ আবেদন করতে পারবেন।',
          });
        }
        const matchedTeacher = (tenantTeachers || []).find((t: any) => {
          const meta = t?.metaPayload || {};
          return [t.id, t.teacher_id, t.teacherId, meta.id, meta.teacher_id]
            .filter(Boolean)
            .map(String)
            .some((idVal) => callerAllowedIds.has(idVal));
        });
        const tMeta = matchedTeacher?.metaPayload || {};
        const resolvedNameBn = String(matchedTeacher?.name_bn || matchedTeacher?.nameBn || tMeta.name_bn || recipientName).trim().slice(0, 140);
        const resolvedNameEn = String(matchedTeacher?.name_en || matchedTeacher?.nameEn || tMeta.name_en || '').trim().slice(0, 140);
        const resolvedTeacherCode = String(matchedTeacher?.teacher_id || matchedTeacher?.teacherId || tMeta.teacher_id || recipientId).trim().slice(0, 64);
        const resolvedDesignation = String(matchedTeacher?.designation || tMeta.designation || authoritativeClassOrDesignation).trim().slice(0, 120);
        const resolvedDepartment = String(matchedTeacher?.department || tMeta.department || '').trim().slice(0, 120);
        const resolvedJoiningDate = String(matchedTeacher?.joining_date || tMeta.joining_date || '').trim().slice(0, 40);
        const rawExpYears = matchedTeacher?.experience_years ?? tMeta.experience_years;
        const computedExpYears =
          Number.isFinite(Number(rawExpYears)) && Number(rawExpYears) > 0
            ? Math.round(Number(rawExpYears))
            : resolvedJoiningDate && !Number.isNaN(new Date(resolvedJoiningDate).getTime())
            ? Math.max(1, new Date().getFullYear() - new Date(resolvedJoiningDate).getFullYear())
            : 1;
        const rawSalary = Number(matchedTeacher?.salary_amount ?? tMeta.salary_amount ?? matchedTeacher?.salary ?? 0);
        const cleanSalary = Number.isFinite(rawSalary) && rawSalary > 0 ? Math.round(rawSalary) : 0;

        recipientName = resolvedNameBn;
        authoritativeClassOrDesignation = resolvedDesignation;
        safeMetaPayload = {
          name_bn: resolvedNameBn,
          name_en: resolvedNameEn,
          teacher_id: resolvedTeacherCode,
          designation: resolvedDesignation,
          department: resolvedDepartment,
          joining_date: resolvedJoiningDate,
          experience_years: `${computedExpYears} বছর`,
          salary_amount: cleanSalary > 0 ? `${cleanSalary}/-` : 'নির্ধারিত নয়',
          mobile: String(matchedTeacher?.mobile || tMeta.mobile || '').trim().slice(0, 30),
          blood_group: String(matchedTeacher?.blood_group || tMeta.blood_group || '').trim().slice(0, 16),
          photo_url: (() => {
            const rawPhoto = String(matchedTeacher?.photo_url || tMeta.photo_url || '').trim();
            if (/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(rawPhoto)) {
              return rawPhoto.length <= 200_000 ? rawPhoto : '';
            }
            return rawPhoto.slice(0, 500);
          })(),
          request_reason: String(rawMeta.request_reason || rawMeta.reason || 'দাপ্তরিক প্রয়োজন').trim().slice(0, 500),
          requested_by: 'teacher',
        };
      } else if (!isDocumentIssuer) {
        if (!callerRoles.includes('student') && !callerRoles.includes('guardian')) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: Only students, guardians, teachers, or authorized staff can submit document requests',
          });
        }
        if (!allowedLearnerDocTypes.has(documentType)) {
          return res.status(400).json({
            success: false,
            error: 'অননুমোদিত সনদের ধরন। কেবল প্রশংসাপত্র, টিসি, চারিত্রিক সনদ বা মার্কশিটের আবেদন করা যাবে।',
          });
        }
        callerAllowedIds = await resolveCallerStudentIds(
          tenantId,
          callerUid,
          resolveEffectiveLearnerRole(req.user)
        );
        if (!callerAllowedIds.has(recipientId)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: You can only request certificates for your own student profile',
          });
        }
        const [tenantStudents, tenantBundle] = await Promise.all([
          getStudents(tenantId),
          getTenantSettingsBundle(tenantId),
        ]);
        const matchedStudent = (tenantStudents || []).find((s: any) => {
          const meta = s?.metaPayload || {};
          return [s.id, s.student_id, s.studentId, meta.id, meta.student_id]
            .filter(Boolean)
            .map(String)
            .some((idVal) => idVal === recipientId && callerAllowedIds.has(idVal));
        });
        const sMeta = matchedStudent?.metaPayload || {};
        const resolvedStudentName = String(
          matchedStudent?.name_bn || matchedStudent?.nameBn || sMeta.name_bn || recipientName
        )
          .trim()
          .slice(0, 140);
        const studentClassId = String(matchedStudent?.class_id || matchedStudent?.classId || sMeta.class_id || '');
        const matchedClass = (tenantBundle?.classes || []).find((c: any) => String(c?.id || '') === studentClassId);
        const resolvedClassName = String(
          matchedClass?.name_bn || matchedClass?.name || authoritativeClassOrDesignation || 'প্রযোজ্য শ্রেণি'
        )
          .trim()
          .slice(0, 120);

        recipientName = resolvedStudentName;
        authoritativeClassOrDesignation = resolvedClassName;
        safeMetaPayload = {
          student_name: resolvedStudentName,
          student_id: String(matchedStudent?.student_id || matchedStudent?.studentId || recipientId).slice(0, 64),
          roll_no: String(matchedStudent?.roll_no || matchedStudent?.rollNo || sMeta.roll_no || '').slice(0, 24),
          class_name: resolvedClassName,
          reason: String(rawMeta.reason || '').trim().slice(0, 500),
          requested_by: callerRole,
        };
      }

      const sanitizedMeta = sanitizePayloadValue(safeMetaPayload);
      if (Buffer.byteLength(JSON.stringify(sanitizedMeta || {}), 'utf8') > 32 * 1024) {
        return res.status(400).json({
          success: false,
          error: 'ডকুমেন্ট আবেদনের মেটাডেটা নির্ধারিত সাইজ সীমা (32KB) অতিক্রম করেছে।',
        });
      }

      const requestedIssuerStatus = String(docBody.status || 'Valid').trim();
      const finalIssuerStatus = requestedIssuerStatus === 'Pending' ? 'Pending' : 'Valid';

      const proposedId = typeof docBody.id === 'string' ? docBody.id.trim().slice(0, 80) : '';
      let finalDoc: any = null;
      let duplicatePending = false;
      const { updated } = await mutateTenantSettingsAtomic(tenantId, (bundle) => {
        const existingDocs = Array.isArray(bundle.issuedDocuments) ? bundle.issuedDocuments : [];
        if (!isDocumentIssuer) {
          const alreadyPending = existingDocs.some(
            (d: any) =>
              String(d?.recipient_id || '').trim() === recipientId &&
              String(d?.document_type || '').trim() === documentType &&
              String(d?.status || '') === 'Pending'
          );
          if (alreadyPending) {
            duplicatePending = true;
            return { next: {} };
          }
        }
        const existingById = proposedId ? existingDocs.find((d: any) => String(d?.id || '') === proposedId) : null;
        const safeId =
          proposedId && (!existingById || (isDocumentIssuer && String(existingById.status || '') === 'Pending'))
            ? proposedId
            : `doc-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

        const resolvedIssueDate = String(docBody.issue_date || getDhakaLocalIsoDate()).slice(0, 32);
        const resolvedSerialNo = String(docBody.serial_no || `REQ${Date.now().toString().substring(5)}`).slice(0, 64);
        const resolvedStatus = isDocumentIssuer ? finalIssuerStatus : 'Pending';
        const hmacSalt = resolveServerTenantHmacSalt(tenantId, bundle.securitySettings?.hmac_secret_salt);
        const resolvedQrToken =
          isDocumentIssuer && resolvedStatus === 'Valid'
            ? buildServerSignedDocumentQr(
                {
                  document_type: documentType,
                  recipient_id: recipientId,
                  recipient_name: recipientName,
                  class_or_designation: authoritativeClassOrDesignation,
                  serial_no: resolvedSerialNo,
                  issue_date: resolvedIssueDate,
                  meta_payload: sanitizedMeta,
                },
                tenantId,
                hmacSalt
              )
            : String(docBody.qr_token || `VERIFY-${recipientId}-${Date.now().toString(36).toUpperCase()}`).slice(0, 256);

        finalDoc = {
          id: safeId,
          institution_id: tenantId,
          document_type: documentType,
          recipient_id: recipientId,
          recipient_name: recipientName,
          class_or_designation: authoritativeClassOrDesignation,
          issue_date: resolvedIssueDate,
          serial_no: resolvedSerialNo,
          qr_token: resolvedQrToken,
          status: resolvedStatus,
          digital_signature_present: isDocumentIssuer ? Boolean(docBody.digital_signature_present ?? true) : false,
          meta_payload: {
            ...(sanitizedMeta || {}),
            ...(resolvedStatus === 'Valid' && resolvedQrToken.startsWith('CDH-SIG:v1:')
              ? { signed_token: resolvedQrToken }
              : {}),
          },
        };

        return {
          next: {
            issuedDocuments: [finalDoc, ...existingDocs.filter((d: any) => String(d?.id || '') !== safeId)].slice(0, 2000),
          },
        };
      });

      if (duplicatePending) {
        return res.status(409).json({
          success: false,
          error: 'এই সনদের জন্য আপনার একটি আবেদন ইতিমধ্যেই প্রক্রিয়াধীন (Pending) রয়েছে।',
        });
      }

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'DocumentRequest',
        target_id: String(finalDoc?.serial_no || recipientId),
        details: `ডকুমেন্ট আবেদন জমা: ${documentType} — ${recipientName} (${finalDoc?.status || 'Pending'})`,
        severity: 'low',
        compliance_tag: 'DOCUMENT_REQUEST_CREATED',
      });

      const responseDocuments = isDocumentIssuer
        ? updated.issuedDocuments
        : (updated.issuedDocuments || []).filter((d: any) =>
            callerAllowedIds.has(String(d?.recipient_id || '').trim())
          );

      res.json({
        success: true,
        data: {
          document: finalDoc,
          issuedDocuments: responseDocuments,
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'ডকুমেন্ট আবেদন সংরক্ষণ করা যায়নি।');
    }
  });

  app.post('/api/settings/upload-asset', rateLimiter(60000, 20, 'upload_asset'), verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const assetType = String(req.body?.assetType || '').trim();
      const dataUrl = String(req.body?.dataUrl || '').trim();

      const fieldMap: Record<string, string> = {
        logo: 'logo_url',
        photo: 'principal_photo',
        seal: 'seal_url',
        sig: 'signature_url',
        controller_sig: 'controller_signature_url',
      };

      const targetField = fieldMap[assetType];
      if (!targetField) {
        return res.status(400).json({
          success: false,
          error: 'Invalid assetType. Expected one of: logo, photo, seal, sig, controller_sig',
        });
      }

      if (!dataUrl || !dataUrl.startsWith('data:image/')) {
        return res.status(400).json({
          success: false,
          error: 'Valid data:image/* payload is required',
        });
      }

      const mimeMatch = dataUrl.match(/^data:image\/(png|webp|jpeg|jpg);base64,/i);
      if (!mimeMatch) {
        return res.status(400).json({
          success: false,
          error: 'Only PNG, WebP, or JPEG image formats are supported.',
        });
      }

      const commaIdx = dataUrl.indexOf(',');
      const base64Body = commaIdx !== -1 ? dataUrl.slice(commaIdx + 1) : '';
      const estimatedBytes = Math.floor((base64Body.length * 3) / 4);

      if (estimatedBytes > 150 * 1024) {
        return res.status(400).json({
          success: false,
          error: 'ইমেজ ফাইলটি ১৫০ KB-এর নিচে হতে হবে (অটো-রিসাইজ সীমা ৩০-৮০ KB)।',
        });
      }

      let serverFilePath = '';
      try {
        const extRaw = mimeMatch[1].toLowerCase();
        const ext = extRaw === 'jpeg' ? 'jpg' : extRaw;
        const safeTenantDir = tenantId.replace(/[^a-zA-Z0-9_-]/g, '') || 'inst-001';
        const baseUploadsDir = path.resolve(process.cwd(), 'data', 'uploads');
        const uploadDir = path.resolve(baseUploadsDir, safeTenantDir);
        if (uploadDir.startsWith(baseUploadsDir + path.sep)) {
          await fs.promises.mkdir(uploadDir, { recursive: true });
          const fileName = `${assetType}_${Date.now()}.${ext}`;
          const fullFilePath = path.resolve(uploadDir, fileName);
          if (fullFilePath.startsWith(uploadDir + path.sep)) {
            await fs.promises.writeFile(fullFilePath, Buffer.from(base64Body, 'base64'));
            serverFilePath = `data/uploads/${safeTenantDir}/${fileName}`;
          }
        }
      } catch {
        // Non-fatal if container filesystem is read-only; dataUrl is still persisted in DB
      }

      const updatedInst = await updateInstitutionDb(tenantId, {
        [targetField]: dataUrl,
      });

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'DocumentBranding',
        target_id: `${tenantId}:${targetField}`,
        details: `অফিশিয়াল ডকুমেন্ট অ্যাসেট (${assetType}) হালনাগাদ করা হয়েছে (${Math.round(estimatedBytes / 1024)} KB)`,
        severity: 'medium',
        compliance_tag: 'BRANDING_ASSET_UPDATED',
      });

      res.json({
        success: true,
        data: {
          field: targetField,
          assetType,
          dataUrl,
          bytes: estimatedBytes,
          serverFilePath,
          updated_at: updatedInst?.updated_at || new Date().toISOString(),
          institution: updatedInst,
        },
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'প্রতিষ্ঠানের ছবি বা স্বাক্ষর আপলোড করা যায়নি।');
    }
  });

  app.get('/api/settings/modules-ops', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const canAccessOps = Boolean(
        req.user?.is_super_admin ||
          hasAnyCallerRole(req.user, ADMIN_INSTITUTION_ROLES) ||
          hasAnyCallerRole(req.user, ACADEMIC_WRITE_ROLES) ||
          hasAnyCallerRole(req.user, FINANCE_WRITE_ROLES) ||
          hasAnyCallerRole(req.user, STAFF_MANAGEMENT_ROLES)
      );
      if (!canAccessOps) {
        return res.status(403).json({ success: false, error: 'Forbidden: Staff role required' });
      }
      const bundle = await getTenantSettingsBundle(tenantId);
      res.json({
        success: true,
        data: {
          futureModulesOps: bundle.futureModulesOps || null,
          proxyEngineData: bundle.proxyEngineData || null,
          updated_at: bundle.updated_at,
        },
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'অপারেশনাল মডিউল ডাটা লোড করা যায়নি।');
    }
  });

  app.put('/api/settings/modules-ops', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const canWriteOps = Boolean(
        req.user?.is_super_admin ||
          hasAnyCallerRole(req.user, ADMIN_INSTITUTION_ROLES) ||
          hasAnyCallerRole(req.user, ACADEMIC_WRITE_ROLES) ||
          hasAnyCallerRole(req.user, STAFF_MANAGEMENT_ROLES) ||
          hasAnyCallerRole(req.user, FINANCE_WRITE_ROLES)
      );
      if (!canWriteOps) {
        return res.status(403).json({
          success: false,
          error: 'অননুমোদিত: অপারেশনাল মডিউল ডাটা সংরক্ষণের অনুমতি আপনার নেই।',
        });
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const incomingFutureOps = body.futureModulesOps;
      const incomingProxyData = body.proxyEngineData;

      if (incomingFutureOps !== undefined && (typeof incomingFutureOps !== 'object' || Array.isArray(incomingFutureOps))) {
        return res.status(400).json({ success: false, error: 'অবৈধ অপারেশনাল মডিউল ফরম্যাট।' });
      }
      if (incomingProxyData !== undefined && (typeof incomingProxyData !== 'object' || Array.isArray(incomingProxyData))) {
        return res.status(400).json({ success: false, error: 'অবৈধ প্রক্সি ডাটা ফরম্যাট।' });
      }

      const cleanFutureOps = incomingFutureOps ? sanitizePayloadValue(incomingFutureOps) : undefined;
      const cleanProxyData = incomingProxyData ? sanitizePayloadValue(incomingProxyData) : undefined;

      const { updated } = await mutateTenantSettingsAtomic(tenantId, (current) => ({
        next: {
          futureModulesOps: cleanFutureOps
            ? {
                ...(current.futureModulesOps || {}),
                ...(Array.isArray(cleanFutureOps.books) ? { books: cleanFutureOps.books.slice(0, 1000) } : {}),
                ...(Array.isArray(cleanFutureOps.issuedBooks) ? { issuedBooks: cleanFutureOps.issuedBooks.slice(0, 2000) } : {}),
                ...(Array.isArray(cleanFutureOps.requisitions) ? { requisitions: cleanFutureOps.requisitions.slice(0, 1000) } : {}),
                ...(Array.isArray(cleanFutureOps.inventory) ? { inventory: cleanFutureOps.inventory.slice(0, 1000) } : {}),
                ...(Array.isArray(cleanFutureOps.routes) ? { routes: cleanFutureOps.routes.slice(0, 200) } : {}),
                ...(Array.isArray(cleanFutureOps.rooms) ? { rooms: cleanFutureOps.rooms.slice(0, 300) } : {}),
                ...(Array.isArray(cleanFutureOps.biometricDevices)
                  ? { biometricDevices: cleanFutureOps.biometricDevices.slice(0, 50) }
                  : {}),
                ...(cleanFutureOps.biometricConfig &&
                typeof cleanFutureOps.biometricConfig === 'object' &&
                !Array.isArray(cleanFutureOps.biometricConfig)
                  ? { biometricConfig: cleanFutureOps.biometricConfig }
                  : {}),
              }
            : current.futureModulesOps,
          proxyEngineData: cleanProxyData
            ? {
                ...(current.proxyEngineData || {}),
                ...(Array.isArray(cleanProxyData.assignments)
                  ? { assignments: cleanProxyData.assignments.slice(0, 2000) }
                  : {}),
                ...(cleanProxyData.workload && typeof cleanProxyData.workload === 'object' && !Array.isArray(cleanProxyData.workload)
                  ? { workload: cleanProxyData.workload }
                  : {}),
              }
            : current.proxyEngineData,
        },
      }));

      res.json({
        success: true,
        data: {
          futureModulesOps: updated.futureModulesOps || null,
          proxyEngineData: updated.proxyEngineData || null,
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'অপারেশনাল মডিউল ডাটা সংরক্ষণ করা যায়নি।');
    }
  });
}
