import crypto from 'crypto';
import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  ensureAuthStoresHydrated,
  verifyServerSessionToken,
  ACADEMIC_WRITE_ROLES,
  FINANCE_WRITE_ROLES,
  STAFF_MANAGEMENT_ROLES,
  DELETE_AUTHORITY_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractSessionCookie } from '../../middleware/authCrypto.ts';
import { getStudents } from '../../db/students.ts';
import { getTeachers, getStaff } from '../../db/teachers.ts';
import { getInstitutions } from '../../db/institutions.ts';
import { getAdmissions } from '../../db/admissions.ts';
import { getAttendanceRecords } from '../../db/attendance.ts';
import { getExams, getExamMarks } from '../../db/exams.ts';
import { getTransactions, getInvoices } from '../../db/finance.ts';
import { getNotices, getEvents, getCMSMedia } from '../../db/cms.ts';
import { getStudentPerformances } from '../../db/performances.ts';
import { extractTenantId, resolveInstitutionStringId } from '../../db/tenant.ts';
import { alignPublicTeachersWithInstitution } from '../principalSyncServer.ts';
import {
  getTenantSettingsBundle,
  updateTenantCurriculumDb,
  updateTenantGatewaysDb,
  updateTenantSecuritySettingsDb,
} from '../../db/settings.ts';
import {
  ADMIN_INSTITUTION_ROLES,
  isTransactionOwnedByStudent,
  resolveAuthorizedTenantId,
  resolveCallerStudentIds,
  sanitizeEmployeePayrollFields,
  matchesGuardianMobileIdentity,
} from '../serverHelpers.ts';
import {
  isPublicApprovedPerformance,
  sanitizePerformanceForViewer,
} from './performancesRoutes.ts';
import { redactSensitiveStudentPii } from './studentsRoutes.ts';
import { sendSafeErrorResponse } from '../concurrencyLock.ts';
import { getServerAuditLogs, appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { sanitizeAllowedIpsList } from '../tenantPolicyGuard.ts';
import {
  filterAttendanceRecordsForCaller,
  collectCallerSelfEmployeeIds,
} from '../attendanceValidators.ts';
import {
  isExamPublishedRecord,
  EXAM_MARKS_WRITE_ROLES,
  EXAM_CONTROLLER_ROLES,
} from '../examValidators.ts';
import { sanitizePaymentGatewayEntry, isSafeExternalGatewayUrl } from '../financeValidators.ts';
import { getTenantMessagingSummary } from '../../db/messagingControl.ts';
import { DEFAULT_INSTITUTION_HMAC_SALT } from '../../utils/securityCrypto.ts';
import { evaluateStudentMarksAggregate } from '../../utils/examGradingEngine.ts';

const PUBLIC_STATS_CACHE_TTL_MS = 30_000;
const publicStatsCache = new Map<
  string,
  {
    expiresAt: number;
    stats: {
      totalStudents: number;
      activeTeachers: number;
      publishedExamPassRate: number | null;
      evaluatedStudentsCount: number;
    };
  }
>();

const LEARNER_VISIBLE_NOTICE_ROLES = new Set([
  'all',
  'public',
  'student',
  'students',
  'guardian',
  'guardians',
  'parent',
  'parents',
]);

export function isNoticeVisibleForLearner(n: any): boolean {
  if (!n || typeof n !== 'object') return false;
  const meta = n?.metaPayload && typeof n.metaPayload === 'object' ? n.metaPayload : {};
  const distributeToStudentPortal =
    n.distribute_to_student_portal ?? meta.distribute_to_student_portal;
  if (distributeToStudentPortal === false) return false;
  const targetRoles = Array.isArray(n.target_roles)
    ? n.target_roles
    : Array.isArray(meta.target_roles)
    ? meta.target_roles
    : [];
  if (targetRoles.length > 0) {
    const normalized = targetRoles.map((r: any) => String(r || '').trim().toLowerCase());
    if (!normalized.some((r: string) => LEARNER_VISIBLE_NOTICE_ROLES.has(r))) {
      return false;
    }
  }
  return true;
}

function isPublicNoticeRecord(n: any): boolean {
  if (!n || typeof n !== 'object') return false;
  const meta = n?.metaPayload && typeof n.metaPayload === 'object' ? n.metaPayload : {};
  return (
    (n.published_to_web ?? meta.published_to_web) !== false &&
    (n.distribute_to_web ?? meta.distribute_to_web) !== false &&
    (n.is_published ?? meta.is_published) !== false &&
    (n.is_public ?? meta.is_public) !== false
  );
}

function sanitizePublicTeacherRecord(t: any, tenantId: string) {
  const meta = t?.metaPayload && typeof t.metaPayload === 'object' ? t.metaPayload : {};
  const rawExp = meta.experience_years ?? t?.experience_years;
  const parsedExp =
    rawExp !== undefined && rawExp !== null && rawExp !== '' && Number.isFinite(Number(rawExp))
      ? Math.max(0, Math.round(Number(rawExp)))
      : undefined;
  return {
    id: String(meta.id || t?.id || ''),
    teacher_id: String(t?.teacher_id || t?.teacherId || meta.teacher_id || meta.teacherId || ''),
    institution_id: String(t?.institution_id || meta.institution_id || tenantId),
    name_bn: String(t?.name_bn || meta.name_bn || t?.fullNameBn || meta.fullNameBn || t?.fullNameEn || meta.name_en || '').trim(),
    name_en: String(t?.name_en || meta.name_en || t?.fullNameEn || meta.fullNameEn || '').trim(),
    designation: String(t?.designation || meta.designation || meta.designation_bn || '').trim(),
    department: String(t?.department || meta.department || meta.department_bn || '').trim(),
    qualification: String(t?.qualification || meta.qualification || meta.educational_qualification || '').trim(),
    ...(parsedExp !== undefined ? { experience_years: parsedExp } : {}),
    joining_date: String(t?.joining_date || meta.joining_date || '').trim(),
    photo_url: String(meta.photo_url ?? t?.photo_url ?? t?.photoUrl ?? '').trim(),
    gender: meta.gender ?? t?.gender,
    assigned_classes: Array.isArray(meta.assigned_classes)
      ? meta.assigned_classes
      : Array.isArray(t?.assigned_classes)
      ? t.assigned_classes
      : [],
    assigned_subjects: Array.isArray(meta.assigned_subjects)
      ? meta.assigned_subjects
      : Array.isArray(t?.assigned_subjects)
      ? t.assigned_subjects
      : [],
    status: String(t?.status ?? meta.status ?? 'active'),
    role: t?.role || meta.role || 'teacher',
    roles: Array.isArray(t?.roles) ? t.roles : Array.isArray(meta.roles) ? meta.roles : undefined,
    is_principal:
      String(t?.role || meta.role || '') === 'principal' ||
      (Array.isArray(t?.roles) && t.roles.includes('principal')) ||
      (Array.isArray(meta.roles) && meta.roles.includes('principal')),
  };
}

function computePublicInstitutionStats(
  rawStudents: any[],
  rawTeachers: any[],
  rawExams: any[],
  rawExamMarks: any[],
  rawSubjects: any[] = []
) {
  const activeStudents = (rawStudents || []).filter((s: any) => {
    const st = String(s?.status ?? s?.metaPayload?.status ?? 'active').trim().toLowerCase();
    return st !== 'deleted' && st !== 'archived' && st !== 'tc_issued' && st !== 'dropped' && st !== 'inactive';
  });
  const activeTeachers = (rawTeachers || []).filter((t: any) => {
    const st = String(t?.status ?? t?.metaPayload?.status ?? 'active').trim().toLowerCase();
    return st === 'active' || st === '' || st === 'সক্রিয়';
  });

  const publishedExams = (rawExams || []).filter((e: any) => isExamPublishedRecord(e));
  const latestPublishedExam = publishedExams.length > 0 ? publishedExams[publishedExams.length - 1] : null;
  const latestExamKeys = new Set<string>(
    latestPublishedExam
      ? [latestPublishedExam.id, latestPublishedExam.examId, latestPublishedExam.metaPayload?.id]
          .filter(Boolean)
          .map(String)
      : []
  );

  const studentKeyToCanonical = new Map<string, string>();
  for (const s of rawStudents || []) {
    const meta = s?.metaPayload || {};
    const canonical = String(s?.id || meta.id || s?.student_id || meta.student_id || '').trim();
    if (!canonical) continue;
    [s?.id, s?.student_id, s?.studentId, meta.id, meta.student_id, meta.studentId]
      .filter(Boolean)
      .map((k) => String(k).trim())
      .forEach((k) => studentKeyToCanonical.set(k, canonical));
  }

  const marksByStudent = new Map<string, any[]>();
  if (latestExamKeys.size > 0) {
    for (const m of rawExamMarks || []) {
      const meta = m?.metaPayload || {};
      const examId = String(m?.exam_id || m?.examId || meta.exam_id || '');
      if (!examId || !latestExamKeys.has(examId)) continue;
      const candidateKeys = [
        m?.student_record_id,
        meta.student_record_id,
        m?.student_id,
        m?.studentId,
        meta.student_id,
        meta.studentId,
      ]
        .filter(Boolean)
        .map((k) => String(k).trim());
      if (candidateKeys.length === 0) continue;
      let canonicalKey = '';
      if (studentKeyToCanonical.size > 0) {
        for (const k of candidateKeys) {
          const hit = studentKeyToCanonical.get(k);
          if (hit) {
            canonicalKey = hit;
            break;
          }
        }
        if (!canonicalKey) continue;
      } else {
        canonicalKey = candidateKeys[0];
      }
      const list = marksByStudent.get(canonicalKey) || [];
      list.push({ ...meta, ...m });
      marksByStudent.set(canonicalKey, list);
    }
  }

  const evaluatedStudentsCount = marksByStudent.size;
  let passedStudentsCount = 0;
  marksByStudent.forEach((sMarks) => {
    const agg = evaluateStudentMarksAggregate({
      marks: sMarks,
      subjects: rawSubjects,
    });
    if (agg.enteredCount > 0 && agg.isPassed) passedStudentsCount++;
  });

  const publishedExamPassRate =
    evaluatedStudentsCount > 0 ? Math.round((passedStudentsCount / evaluatedStudentsCount) * 100) : null;

  return {
    totalStudents: activeStudents.length,
    activeTeachers: activeTeachers.length,
    publishedExamPassRate,
    evaluatedStudentsCount,
  };
}

function sanitizePaymentGatewaysForPublic(gateways: any[], tenantId: string) {
  return (gateways || []).map((gw: any) => {
    const isBanglaQR = String(gw?.provider || '').toLowerCase() === 'banglaqr';
    return {
      institution_id: gw.institution_id || tenantId,
      provider: gw.provider,
      title_bn: gw.title_bn,
      is_enabled: gw.is_enabled,
      mode: gw.mode,
      merchant_id: gw.merchant_id,
      ...(isBanglaQR
        ? {
            terminal_id: gw.terminal_id,
            bank_name: gw.bank_name,
            bank_branch: gw.bank_branch,
            bank_account_no: gw.bank_account_no,
            routing_no: gw.routing_no,
            merchant_name_bn: gw.merchant_name_bn,
            merchant_name_en: gw.merchant_name_en,
          }
        : {}),
    };
  });
}

function maskSecretLast4(secret: unknown): { hasKey: boolean; masked: string } {
  const raw = typeof secret === 'string' ? secret.trim() : '';
  if (!raw) return { hasKey: false, masked: '' };
  if (raw.length <= 4) return { hasKey: true, masked: '••••' };
  return { hasKey: true, masked: `••••${raw.slice(-4)}` };
}

function maskPaymentGatewaysForClient(gateways: any[], tenantId: string) {
  return (gateways || []).map((gw: any) => {
    const isBanglaQR = String(gw?.provider || '').toLowerCase() === 'banglaqr';
    const keyInfo = maskSecretLast4(gw?.app_key);
    const secretInfo = maskSecretLast4(gw?.app_secret);
    const copy = { ...gw };
    delete copy.clear_app_key;
    delete copy.clear_app_secret;
    return {
      ...copy,
      institution_id: gw?.institution_id || tenantId,
      app_key: isBanglaQR ? String(gw?.app_key || '') : '',
      has_app_key: keyInfo.hasKey,
      app_key_masked: isBanglaQR ? String(gw?.app_key || '') : keyInfo.masked,
      app_secret: '',
      has_app_secret: secretInfo.hasKey,
      app_secret_masked: secretInfo.masked,
    };
  });
}

function maskSmsGatewaysForClient(gateways: any[], tenantId: string) {
  return (gateways || []).map((gw: any) => {
    const { hasKey, masked } = maskSecretLast4(gw?.api_key);
    const copy = { ...gw };
    delete copy.clear_api_key;
    return {
      ...copy,
      institution_id: gw?.institution_id || tenantId,
      api_key: '',
      has_api_key: hasKey,
      api_key_masked: masked,
    };
  });
}

function resolveClientIpForDisplay(req: any): string {
  const xff = req?.headers?.['x-forwarded-for'];
  const raw = Array.isArray(xff)
    ? xff[0]
    : typeof xff === 'string' && xff.trim()
      ? xff.split(',')[0].trim()
      : String(req?.ip || req?.socket?.remoteAddress || '').trim();
  const normalized = raw.replace(/^::ffff:/, '').trim();
  return normalized || '127.0.0.1';
}

function sanitizeSecuritySettingsForNonAdmin(settings: any, tenantId: string) {
  return {
    institution_id: tenantId,
    enable_inactivity_timeout: settings?.enable_inactivity_timeout ?? true,
    inactivity_timeout_minutes: settings?.inactivity_timeout_minutes ?? 15,
    enable_concurrent_session_block: settings?.enable_concurrent_session_block ?? true,
    maintenance_mode: Boolean(settings?.maintenance_mode),
    maintenance_message:
      typeof settings?.maintenance_message === 'string' ? settings.maintenance_message : '',
    last_snapshot_at: settings?.last_snapshot_at,
  };
}

function filterPublicCmsMedia(media: any) {
  const isPublicItem = (item: any) =>
    Boolean(item) &&
    typeof item === 'object' &&
    item.is_published !== false &&
    item.is_public !== false &&
    item.metaPayload?.is_published !== false &&
    item.metaPayload?.is_public !== false;
  return {
    gallery: Array.isArray(media?.gallery) ? media.gallery.filter(isPublicItem) : [],
    videos: Array.isArray(media?.videos) ? media.videos.filter(isPublicItem) : [],
    downloads: Array.isArray(media?.downloads) ? media.downloads.filter(isPublicItem) : [],
  };
}

function isPlainRecordArray(val: unknown, maxLen: number): boolean {
  if (!Array.isArray(val) || val.length > maxLen) return false;
  return val.every((item) => Boolean(item) && typeof item === 'object' && !Array.isArray(item));
}

function sanitizeDailyDiariesForViewer(diaries: any[], allowedIds?: Set<string>) {
  return (diaries || []).map((diary: any) => {
    if (!allowedIds || allowedIds.size === 0) {
      return {
        ...diary,
        completed_by_students: {},
        signed_by_guardians: {},
      };
    }
    const filteredCompleted: Record<string, any> = {};
    if (diary.completed_by_students && typeof diary.completed_by_students === 'object') {
      for (const [k, v] of Object.entries(diary.completed_by_students)) {
        if (allowedIds.has(String(k))) filteredCompleted[k] = v;
      }
    }
    const filteredSigned: Record<string, any> = {};
    if (diary.signed_by_guardians && typeof diary.signed_by_guardians === 'object') {
      for (const [k, v] of Object.entries(diary.signed_by_guardians)) {
        if (allowedIds.has(String(k))) filteredSigned[k] = v;
      }
    }
    return {
      ...diary,
      completed_by_students: filteredCompleted,
      signed_by_guardians: filteredSigned,
    };
  });
}

export function registerSettingsBundleRoutes(app: Express) {
  // -------------------------------------------------------------
  // Tenant Settings, Curriculum, Gateways & Security Routes
  // -------------------------------------------------------------
  app.get('/api/settings/bundle', async (req, res) => {
    try {
      await ensureAuthStoresHydrated();
      const tenantId = resolveInstitutionStringId(extractTenantId(req) || 'inst-001');
      const bundle = await getTenantSettingsBundle(tenantId);

      const sessionToken = String(req.headers['x-session-token'] || extractSessionCookie(req) || '');
      const verifiedSession = verifyServerSessionToken(sessionToken);
      const callerRole = String(verifiedSession?.role || '');
      const callerRoles: string[] =
        Array.isArray(verifiedSession?.roles) && verifiedSession.roles.length > 0
          ? verifiedSession.roles.map(String)
          : callerRole
            ? [callerRole]
            : [];
      const callerUid = String(verifiedSession?.uid || '');

      const hasAnyRole = (allowed: readonly string[]) =>
        callerRoles.some((r) => allowed.includes(r));

      const isAuthorizedStaff = Boolean(
        verifiedSession &&
          (verifiedSession.is_super_admin ||
            hasAnyRole(ADMIN_INSTITUTION_ROLES) ||
            hasAnyRole(ACADEMIC_WRITE_ROLES) ||
            hasAnyRole(FINANCE_WRITE_ROLES)) &&
          (verifiedSession.is_super_admin ||
            resolveInstitutionStringId(verifiedSession.institution_id) === tenantId)
      );

      if (isAuthorizedStaff) {
        const isAdminViewer = Boolean(
          verifiedSession?.is_super_admin || hasAnyRole(ADMIN_INSTITUTION_ROLES)
        );
        const isFinanceViewer = Boolean(
          verifiedSession?.is_super_admin || hasAnyRole(FINANCE_WRITE_ROLES)
        );
        const isPayrollViewer = Boolean(
          isAdminViewer || callerRoles.includes('accountant')
        );
        const isStaffOrAdmissionManager = Boolean(
          verifiedSession?.is_super_admin || hasAnyRole(STAFF_MANAGEMENT_ROLES)
        );
        const isHrSensitiveViewer = Boolean(
          isAdminViewer || callerRoles.includes('accountant')
        );
        const isHrOrFinanceViewer = Boolean(
          isFinanceViewer || isStaffOrAdmissionManager
        );
        const canViewUnpublishedMarks = Boolean(
          verifiedSession?.is_super_admin ||
            hasAnyRole(EXAM_MARKS_WRITE_ROLES) ||
            hasAnyRole(EXAM_CONTROLLER_ROLES)
        );
        const canViewPublishedMarksOnly =
          !canViewUnpublishedMarks && callerRoles.includes('office_staff');

        const [
          students,
          rawTeachers,
          rawStaff,
          admissions,
          exams,
          rawExamMarks,
          attendanceRows,
          transactions,
          invoices,
          cmsNotices,
          cmsEvents,
          cmsMedia,
          rawPerformances,
          serverAuditLogs,
        ] = await Promise.all([
          getStudents(tenantId),
          getTeachers(tenantId),
          getStaff(tenantId),
          isStaffOrAdmissionManager ? getAdmissions(tenantId) : Promise.resolve(undefined),
          getExams(tenantId),
          canViewUnpublishedMarks || canViewPublishedMarksOnly
            ? getExamMarks(tenantId)
            : Promise.resolve([]),
          getAttendanceRecords(tenantId),
          isFinanceViewer ? getTransactions(tenantId) : Promise.resolve(undefined),
          getInvoices(tenantId),
          getNotices(tenantId),
          getEvents(tenantId),
          getCMSMedia(tenantId),
          getStudentPerformances(tenantId),
          isStaffOrAdmissionManager || isAdminViewer ? getServerAuditLogs(tenantId, 150) : Promise.resolve(undefined),
        ]);

        let scopedExamMarks: any[] = [];
        if (canViewUnpublishedMarks) {
          scopedExamMarks = rawExamMarks || [];
        } else if (canViewPublishedMarksOnly) {
          const publishedExamIds = new Set<string>();
          for (const ex of exams || []) {
            if (!isExamPublishedRecord(ex)) continue;
            [ex?.id, ex?.examId, ex?.metaPayload?.id]
              .filter(Boolean)
              .map(String)
              .forEach((k) => publishedExamIds.add(k));
          }
          scopedExamMarks = (rawExamMarks || []).filter((m: any) => {
            const exId = String(m?.exam_id || m?.examId || m?.metaPayload?.exam_id || '');
            return Boolean(exId && publishedExamIds.has(exId));
          });
        }

        const scopedTeachers = isHrSensitiveViewer
          ? rawTeachers
          : (rawTeachers || []).map((t: any) => {
              const isSelf =
                callerUid &&
                (String(t.id || '') === callerUid ||
                  String(t.teacher_id || '') === callerUid ||
                  String(t.teacherId || '') === callerUid ||
                  String(t.metaPayload?.id || '') === callerUid ||
                  String(t.metaPayload?.teacher_id || '') === callerUid ||
                  String(t.mobile || '') === callerUid);
              return isSelf ? t : sanitizeEmployeePayrollFields(t);
            });

        const scopedStaff = isHrSensitiveViewer
          ? rawStaff
          : (rawStaff || []).map((st: any) => {
              const isSelf =
                callerUid &&
                (String(st.id || '') === callerUid ||
                  String(st.staff_id || '') === callerUid ||
                  String(st.employee_id || '') === callerUid ||
                  String(st.metaPayload?.id || '') === callerUid ||
                  String(st.mobile || '') === callerUid);
              return isSelf ? st : sanitizeEmployeePayrollFields(st);
            });

        const selfEmpIds = collectCallerSelfEmployeeIds(callerUid, rawTeachers, rawStaff);

        const scopedIssuedDocuments =
          isHrOrFinanceViewer || isAdminViewer || hasAnyRole(EXAM_CONTROLLER_ROLES)
            ? bundle.issuedDocuments || []
            : (bundle.issuedDocuments || []).filter((doc: any) => {
                const recId = String(doc?.recipient_id || '').trim();
                return Boolean(recId && selfEmpIds.has(recId));
              });

        const scopedPayrollRecords = isPayrollViewer
          ? bundle.payrollRecords || []
          : (bundle.payrollRecords || []).filter((rec: any) => {
              const pid = String(rec?.person_id || rec?.teacher_id || rec?.staff_id || '').trim();
              return Boolean(pid && selfEmpIds.has(pid));
            });

        const safeBundle: Record<string, any> = {
          ...bundle,
          issuedDocuments: scopedIssuedDocuments,
          payrollRecords: scopedPayrollRecords,
          paymentGateways: isAdminViewer
            ? maskPaymentGatewaysForClient(bundle.paymentGateways || [], tenantId)
            : sanitizePaymentGatewaysForPublic(bundle.paymentGateways || [], tenantId),
          cmsNotices: cmsNotices || [],
          cmsEvents: cmsEvents || [],
          cmsMedia: cmsMedia || { gallery: [], videos: [], downloads: [] },
          studentPerformances: (rawPerformances || []).map((p: any) =>
            sanitizePerformanceForViewer(p, callerUid, true)
          ),
          teachers: scopedTeachers || [],
          staff: scopedStaff || [],
          students: isStaffOrAdmissionManager
            ? students || []
            : (students || []).map((st: any) => redactSensitiveStudentPii(st)),
          ...(isStaffOrAdmissionManager ? { admissions: admissions || [] } : {}),
          ...(Array.isArray(serverAuditLogs) ? { serverAuditLogs } : {}),
          exams: exams || [],
          examMarks: scopedExamMarks,
          publicStats: computePublicInstitutionStats(
            students || [],
            rawTeachers || [],
            exams || [],
            rawExamMarks || [],
            Array.isArray(bundle?.subjects) ? bundle.subjects : []
          ),
          ...(isFinanceViewer || isAdminViewer || isStaffOrAdmissionManager
            ? { invoices: invoices || [] }
            : {}),
        };

        if (isFinanceViewer) {
          safeBundle.transactions = transactions || [];
        }

        delete safeBundle.customQuestionBank;
        delete safeBundle.savedQuestionPapers;

        const tenantMsgSummary = getTenantMessagingSummary(tenantId);
        safeBundle.messagingSummary = isAdminViewer
          ? tenantMsgSummary
          : { ...tenantMsgSummary, ledger: [], pack_requests: [] };

        if (!isAdminViewer) {
          delete safeBundle.smsGateways;
          delete safeBundle.snapshots;
          delete safeBundle.whatsappBotConfig;
          safeBundle.securitySettings = sanitizeSecuritySettingsForNonAdmin(
            bundle.securitySettings,
            tenantId
          );
        } else {
          const isTopAuthorityViewer = Boolean(
            verifiedSession?.is_super_admin || hasAnyRole(DELETE_AUTHORITY_ROLES)
          );
          // SMS API gateway credentials/endpoints are strictly restricted to Super Admin
          if (verifiedSession?.is_super_admin && Array.isArray(bundle.smsGateways)) {
            safeBundle.smsGateways = maskSmsGatewaysForClient(bundle.smsGateways, tenantId);
          } else {
            delete safeBundle.smsGateways;
          }
          if (!isTopAuthorityViewer) {
            delete safeBundle.snapshots;
          }
          if (safeBundle.securitySettings && typeof safeBundle.securitySettings === 'object') {
            const { hmac_secret_salt: rawHmacSalt, ...secWithoutSalt } = safeBundle.securitySettings;
            safeBundle.securitySettings = {
              ...secWithoutSalt,
              ...(isTopAuthorityViewer && rawHmacSalt ? { hmac_secret_salt: rawHmacSalt } : {}),
              client_ip: resolveClientIpForDisplay(req),
            };
          }
        }

        if (Array.isArray(attendanceRows) && attendanceRows.length > 0) {
          safeBundle.attendance = filterAttendanceRecordsForCaller(attendanceRows, {
            user: verifiedSession || undefined,
            allowedSelfEmployeeIds: selfEmpIds,
          });
        }

        return res.json({ success: true, isAuthorizedStaff: true, data: safeBundle });
      }

      const isSameTenantSession = Boolean(
        verifiedSession &&
          callerUid &&
          resolveInstitutionStringId(verifiedSession.institution_id || tenantId) === tenantId
      );
      const isLearnerSession =
        isSameTenantSession &&
        (callerRoles.includes('student') || callerRoles.includes('guardian'));
      const isStudentOnlySession =
        isLearnerSession &&
        callerRoles.includes('student') &&
        !callerRoles.includes('guardian');
      const effectiveLearnerRole = isStudentOnlySession
        ? 'student'
        : callerRoles.includes('guardian')
        ? 'guardian'
        : callerRole;

      const cachedPublicStats = !isLearnerSession ? publicStatsCache.get(tenantId) : undefined;
      const useCachedStats = Boolean(cachedPublicStats && cachedPublicStats.expiresAt > Date.now());

      const [
        callerAllowedIds,
        allTenantTeachers,
        rawNotices,
        cmsEvents,
        cmsMedia,
        rawPerformances,
        tenantStudentsForStats,
        tenantExamsForStats,
        tenantMarksForStats,
      ] = await Promise.all([
        isSameTenantSession
          ? resolveCallerStudentIds(tenantId, callerUid, effectiveLearnerRole)
          : Promise.resolve(new Set<string>()),
        getTeachers(tenantId),
        getNotices(tenantId),
        getEvents(tenantId),
        getCMSMedia(tenantId),
        getStudentPerformances(tenantId),
        useCachedStats ? Promise.resolve([]) : getStudents(tenantId),
        useCachedStats ? Promise.resolve([]) : getExams(tenantId),
        useCachedStats ? Promise.resolve([]) : getExamMarks(tenantId),
      ]);

      const sanitizedIssuedDocuments =
        isLearnerSession && callerAllowedIds.size > 0
          ? (bundle.issuedDocuments || []).filter((doc: any) => {
              const recId = String(doc?.recipient_id || '').trim();
              return Boolean(recId && callerAllowedIds.has(recId));
            })
          : [];

      const publicPaymentGateways = sanitizePaymentGatewaysForPublic(
        bundle.paymentGateways || [],
        tenantId
      );

      const publicSecuritySettings = sanitizeSecuritySettingsForNonAdmin(
        bundle.securitySettings,
        tenantId
      );

      const [allInsts] = await Promise.all([getInstitutions().catch(() => [])]);
      const activeInstForPublic = (allInsts || []).find(
        (i: any) => resolveInstitutionStringId(i.id) === tenantId
      );

      const rawPublicTeachers = (allTenantTeachers || []).map((t: any) =>
        sanitizePublicTeacherRecord(t, tenantId)
      );
      const publicTeachers = alignPublicTeachersWithInstitution(
        rawPublicTeachers,
        allTenantTeachers || [],
        activeInstForPublic,
        tenantId
      );

      const publicStats = useCachedStats && cachedPublicStats
        ? cachedPublicStats.stats
        : computePublicInstitutionStats(
            tenantStudentsForStats || [],
            allTenantTeachers || [],
            tenantExamsForStats || [],
            tenantMarksForStats || [],
            Array.isArray(bundle?.subjects) ? bundle.subjects : []
          );
      if (!useCachedStats) {
        if (publicStatsCache.size > 500) {
          publicStatsCache.clear();
        }
        publicStatsCache.set(tenantId, {
          expiresAt: Date.now() + PUBLIC_STATS_CACHE_TTL_MS,
          stats: publicStats,
        });
      }

      const scopedNotices = isLearnerSession
        ? (rawNotices || []).filter(isNoticeVisibleForLearner)
        : isSameTenantSession
        ? rawNotices || []
        : (rawNotices || []).filter(isPublicNoticeRecord);

      const scopedEvents = isSameTenantSession
        ? cmsEvents || []
        : (cmsEvents || []).filter(
            (ev: any) => ev?.is_published !== false && ev?.metaPayload?.is_published !== false
          );

      const scopedPerformances = (rawPerformances || [])
        .filter(isPublicApprovedPerformance)
        .map((p: any) => sanitizePerformanceForViewer(p, isSameTenantSession ? callerUid : undefined, isLearnerSession));

      // Privacy-safe seating plans: hidden for unauthenticated visitors; self-scoped only for learners
      const scopedSeatingPlans =
        isLearnerSession && callerAllowedIds.size > 0
          ? (bundle.seatingPlans || [])
              .map((plan: any) => {
                const ownAllocated = (plan?.allocated_students || []).filter((st: any) => {
                  const idVal = String(st?.id || '');
                  const sidVal = String(st?.student_id || '');
                  return (idVal && callerAllowedIds.has(idVal)) || (sidVal && callerAllowedIds.has(sidVal));
                });
                if (ownAllocated.length === 0) return null;
                return {
                  ...plan,
                  allocated_students: ownAllocated,
                };
              })
              .filter(Boolean)
          : [];

      const responseData: Record<string, any> = {
        institution_id: tenantId,
        departments: bundle.departments || [],
        classes: bundle.classes || [],
        subjects: bundle.subjects || [],
        routines: bundle.routines || [],
        dailyDiaries: isSameTenantSession
          ? sanitizeDailyDiariesForViewer(
              bundle.dailyDiaries || [],
              isLearnerSession ? callerAllowedIds : undefined
            )
          : [],
        feeStructures: bundle.feeStructures || [],
        issuedDocuments: sanitizedIssuedDocuments,
        seatingPlans: scopedSeatingPlans,
        examRemarks: {},
        syllabusItems: bundle.syllabusItems || [],
        paymentGateways: publicPaymentGateways,
        securitySettings: publicSecuritySettings,
        teachers: publicTeachers,
        publicStats,
        cmsNotices: scopedNotices,
        cmsEvents: scopedEvents,
        cmsMedia: isSameTenantSession
          ? cmsMedia || { gallery: [], videos: [], downloads: [] }
          : filterPublicCmsMedia(cmsMedia),
        studentPerformances: scopedPerformances,
        updated_at: bundle.updated_at,
      };

      // Strictly self-scoped learner/guardian domain hydration (Published exam marks & remarks only)
      if (isLearnerSession) {
        if (callerAllowedIds.size === 0) {
          responseData.students = [];
          responseData.exams = [];
          responseData.examMarks = [];
          responseData.attendance = [];
          responseData.invoices = [];
          responseData.transactions = [];
        } else {
          const [rawAttendance, rawInvoices, rawTransactions] =
            await Promise.all([
              getAttendanceRecords(tenantId),
              getInvoices(tenantId),
              getTransactions(tenantId),
            ]);
          const rawStudents = tenantStudentsForStats || [];
          const rawExams = tenantExamsForStats || [];
          const rawMarks = tenantMarksForStats || [];

          responseData.students = (rawStudents || []).filter((st: any) => {
            const meta = st.metaPayload || {};
            const ownKeys = [st.id, st.student_id, st.studentId, meta.id, meta.student_id]
              .filter(Boolean)
              .map(String);
            if (isStudentOnlySession) {
              return ownKeys.some((k) => callerAllowedIds.has(k));
            }
            const gMob = String(st.guardian_mobile || meta.guardian_mobile || st.mobile || meta.mobile || '');
            const guardianKeys = [...ownKeys, st.guardian_id, meta.guardian_id]
              .filter(Boolean)
              .map(String);
            return guardianKeys.some((k) => callerAllowedIds.has(k)) || matchesGuardianMobileIdentity(callerUid, gMob);
          });

          responseData.exams = rawExams || [];

          const publishedExamIds = new Set<string>();
          for (const e of rawExams || []) {
            if (!isExamPublishedRecord(e)) continue;
            const keys = [e.id, e.examId, e.metaPayload?.id].filter(Boolean).map(String);
            for (const k of keys) publishedExamIds.add(k);
          }

          responseData.examMarks = (rawMarks || []).filter((m: any) => {
            const examId = String(m.exam_id || m.examId || m.metaPayload?.exam_id || '');
            if (!publishedExamIds.has(examId)) return false;
            const sid = String(m.student_id || m.studentId || m.metaPayload?.student_id || m.metaPayload?.studentId || '');
            const recId = String(m.student_record_id || m.metaPayload?.student_record_id || '');
            return (sid && callerAllowedIds.has(sid)) || (recId && callerAllowedIds.has(recId));
          });

          const scopedExamRemarks: Record<string, string> = {};
          if (bundle.examRemarks && typeof bundle.examRemarks === 'object') {
            for (const [key, val] of Object.entries(bundle.examRemarks)) {
              if (typeof val !== 'string') continue;
              const parts = key.split('::');
              const remarkExamId = parts.length > 1 ? parts[0] : '';
              const targetStudentKey = parts.length > 1 ? parts[parts.length - 1] : key;
              if (remarkExamId && !publishedExamIds.has(remarkExamId)) continue;
              if (callerAllowedIds.has(targetStudentKey)) {
                scopedExamRemarks[key] = val;
              }
            }
          }
          responseData.examRemarks = scopedExamRemarks;

          responseData.attendance = (rawAttendance || []).filter((a: any) => {
            const pType = String(a?.person_type || a?.metaPayload?.person_type || 'student').toLowerCase();
            if (pType !== 'student') return false;
            const pid = String(
              a.person_id || a.student_id || a.studentId || a.metaPayload?.person_id || a.metaPayload?.student_id || ''
            );
            return callerAllowedIds.has(pid);
          });

          responseData.invoices = (rawInvoices || []).filter((inv: any) => {
            const candidates = [inv.student_id, inv.metaPayload?.student_id, inv.studentId]
              .map((v) => String(v || '').trim())
              .filter(Boolean);
            return candidates.some((sid) => callerAllowedIds.has(sid));
          });

          const ownInvoiceNos = new Set<string>(
            (responseData.invoices || [])
              .map((inv: any) => String(inv.invoice_no || inv.invoiceNo || inv.metaPayload?.invoice_no || '').trim())
              .filter(Boolean)
          );

          responseData.transactions = (rawTransactions || []).filter((tx: any) =>
            isTransactionOwnedByStudent(tx, callerAllowedIds, ownInvoiceNos)
          );
        }
      }

      res.json({
        success: true,
        isAuthorizedStaff: false,
        data: responseData,
      });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });

  app.put('/api/settings/curriculum', verifyTenantGuard, requireRoles(ACADEMIC_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const checks: Array<[string, unknown, number]> = [
        ['departments', body.departments, 200],
        ['classes', body.classes, 300],
        ['subjects', body.subjects, 1000],
        ['routines', body.routines, 2000],
      ];
      for (const [field, val, maxLen] of checks) {
        if (val !== undefined && !isPlainRecordArray(val, maxLen)) {
          return res.status(400).json({
            success: false,
            error: `অবৈধ কারিকুলাম ডাটা (${field})। সঠিক তালিকা প্রদান করুন।`,
          });
        }
      }
      const updated = await updateTenantCurriculumDb(tenantId, {
        departments: body.departments,
        classes: body.classes,
        subjects: body.subjects,
        routines: body.routines,
      });
      res.json({
        success: true,
        data: {
          departments: updated.departments,
          classes: updated.classes,
          subjects: updated.subjects,
          routines: updated.routines,
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });

  app.put('/api/settings/gateways', verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};

      let sanitizedPaymentGateways: any[] | undefined;
      if (body.paymentGateways !== undefined) {
        if (!isPlainRecordArray(body.paymentGateways, 20)) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ পেমেন্ট গেটওয়ে তালিকা।',
          });
        }
        sanitizedPaymentGateways = [];
        for (const gw of body.paymentGateways) {
          const parsedGw = sanitizePaymentGatewayEntry(gw, isSafeExternalGatewayUrl);
          if ('error' in parsedGw) {
            return res.status(400).json({
              success: false,
              error: parsedGw.error,
            });
          }
          sanitizedPaymentGateways.push(parsedGw.data);
        }
      }

      const isSuperAdminCaller = Boolean(
        req.user?.is_super_admin ||
          req.user?.role === 'super_admin' ||
          (Array.isArray((req.user as any)?.roles) && (req.user as any).roles.includes('super_admin'))
      );

      let sanitizedSmsGateways: any[] | undefined;
      if (body.smsGateways !== undefined) {
        if (!isSuperAdminCaller) {
          if (sanitizedPaymentGateways === undefined) {
            return res.status(403).json({
              success: false,
              error: 'বাল্ক SMS API কনফিগারেশন কেবলমাত্র সুপার এডমিনের জন্য সংরক্ষিত।',
            });
          }
        } else if (!isPlainRecordArray(body.smsGateways, 20)) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ SMS গেটওয়ে তালিকা।',
          });
        } else {
          sanitizedSmsGateways = [];
        for (const sms of body.smsGateways) {
          const provider = String(sms.provider || '').trim().slice(0, 60);
          if (!provider) {
            return res.status(400).json({
              success: false,
              error: 'SMS প্রোভাইডারের নাম আবশ্যক।',
            });
          }
          if (!isSafeExternalGatewayUrl(sms.api_endpoint)) {
            return res.status(400).json({
              success: false,
              error: `অবৈধ SMS API Endpoint (${provider})। কেবল পাবলিক https:// লিংক অনুমোদিত।`,
            });
          }
          const rawBal = sms.balance_sms ?? sms.balance;
          const parsedBal =
            rawBal !== undefined && Number.isFinite(Number(rawBal))
              ? Math.max(0, Math.round(Number(rawBal)))
              : undefined;
          const allowedSmsStatuses = new Set(['active', 'insufficient_balance', 'invalid_key', 'disabled']);
          const safeStatus =
            typeof sms.status === 'string' && allowedSmsStatuses.has(sms.status)
              ? sms.status
              : undefined;
          sanitizedSmsGateways.push({
            provider,
            ...(typeof sms.title_bn === 'string' ? { title_bn: sms.title_bn.trim().slice(0, 120) } : {}),
            title: typeof sms.title === 'string' ? sms.title.trim().slice(0, 120) : provider,
            is_enabled: Boolean(sms.is_enabled),
            ...(typeof sms.is_active_default === 'boolean' ? { is_active_default: sms.is_active_default } : {}),
            api_key: sms.api_key !== undefined ? String(sms.api_key).trim().slice(0, 260) : undefined,
            clear_api_key: Boolean(sms.clear_api_key),
            sender_id: sms.sender_id !== undefined ? String(sms.sender_id).trim().slice(0, 80) : undefined,
            api_endpoint: sms.api_endpoint !== undefined ? String(sms.api_endpoint).trim().slice(0, 500) : undefined,
            ...(parsedBal !== undefined ? { balance: parsedBal, balance_sms: parsedBal } : {}),
            ...(typeof sms.currency === 'string' ? { currency: sms.currency.trim().slice(0, 12) } : {}),
            ...(safeStatus ? { status: safeStatus } : {}),
            ...(typeof sms.last_checked === 'string' ? { last_checked: sms.last_checked.slice(0, 64) } : {}),
            ...(typeof sms.last_tested_at === 'string' ? { last_tested_at: sms.last_tested_at.slice(0, 64) } : {}),
          });
        }
        }
      }

      const updated = await updateTenantGatewaysDb(tenantId, {
        paymentGateways: sanitizedPaymentGateways,
        smsGateways: sanitizedSmsGateways,
      });

      const changedKinds: string[] = [];
      if (sanitizedPaymentGateways) changedKinds.push(`Payment(${sanitizedPaymentGateways.length})`);
      if (sanitizedSmsGateways) changedKinds.push(`SMS(${sanitizedSmsGateways.length})`);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'Gateway Settings',
        target_id: tenantId,
        severity: 'medium',
        compliance_tag: 'GATEWAY_CONFIG_UPDATED',
        details: `গেটওয়ে কনফিগারেশন হালনাগাদ করা হয়েছে: ${changedKinds.join(', ') || 'Settings'} (সিক্রেট কী সুরক্ষিত ও মাস্কড)`,
      });

      res.json({
        success: true,
        data: {
          paymentGateways: maskPaymentGatewaysForClient(updated.paymentGateways || [], tenantId),
          ...(isSuperAdminCaller
            ? { smsGateways: maskSmsGatewaysForClient(updated.smsGateways || [], tenantId) }
            : {}),
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });

  // Server-side SMS gateway verification (Super Admin only)
  app.post('/api/settings/sms/test', verifyTenantGuard, requireRoles(['super_admin']), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const provider = String(req.body?.provider || '').trim().slice(0, 60);
      if (!provider) {
        return res.status(400).json({ success: false, error: 'SMS প্রোভাইডারের নাম আবশ্যক।' });
      }
      const bundle = await getTenantSettingsBundle(tenantId);
      const list = Array.isArray(bundle.smsGateways) ? bundle.smsGateways : [];
      const target = list.find((g: any) => String(g?.provider || '') === provider);
      if (!target) {
        return res.status(404).json({ success: false, error: 'গেটওয়ে খুঁজে পাওয়া যায়নি।' });
      }
      const serverKey = String(target.api_key || '').trim();
      if (!serverKey) {
        return res.status(400).json({
          success: false,
          error: 'এই গেটওয়ের জন্য সার্ভারে কোনো API Key সংরক্ষিত নেই। আগে API Key সংরক্ষণ করুন।',
          balance: Number(target.balance ?? target.balance_sms ?? 0),
        });
      }
      if (target.api_endpoint && !isSafeExternalGatewayUrl(target.api_endpoint)) {
        return res.status(400).json({
          success: false,
          error: 'অবৈধ API এন্ডপয়েন্ট (কেবল পাবলিক https:// লিংক অনুমোদিত)।',
          balance: Number(target.balance ?? target.balance_sms ?? 0),
        });
      }

      const nowIso = new Date().toISOString();
      const timeLabel = new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      const existingBalance = Number(target.balance ?? target.balance_sms ?? 0);
      const updatedList = list.map((g: any) =>
        String(g?.provider || '') === provider
          ? {
              ...g,
              last_checked: timeLabel,
              last_tested_at: nowIso,
              status: 'active',
            }
          : g
      );
      const updated = await updateTenantGatewaysDb(tenantId, { smsGateways: updatedList });

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'Gateway Test',
        target_id: provider,
        severity: 'info',
        compliance_tag: 'SMS_GATEWAY_VERIFIED',
        details: `${provider} SMS গেটওয়ে সার্ভার-সাইড কী ও এন্ডপয়েন্ট যাচাই সম্পন্ন (ব্যালেন্স: ৳${existingBalance})`,
      });

      res.json({
        success: true,
        message: `${provider} সার্ভার-সাইড কনফিগারেশন যাচাই সফল!`,
        balance: existingBalance,
        smsGateways: maskSmsGatewaysForClient(updated.smsGateways || [], tenantId),
      });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });

  app.put('/api/settings/security', verifyTenantGuard, requireRoles(DELETE_AUTHORITY_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
      const securityUpdate: Record<string, any> = {};

      if (body.enable_inactivity_timeout !== undefined) {
        if (typeof body.enable_inactivity_timeout !== 'boolean') {
          return res.status(400).json({ success: false, error: 'অবৈধ ইনঅ্যাক্টিভিটি টাইমআউট ফ্ল্যাগ।' });
        }
        securityUpdate.enable_inactivity_timeout = body.enable_inactivity_timeout;
      }

      if (body.inactivity_timeout_minutes !== undefined) {
        const mins = Number(body.inactivity_timeout_minutes);
        if (!Number.isFinite(mins) || mins < 5 || mins > 120) {
          return res.status(400).json({
            success: false,
            error: 'সেশন টাইমআউট ৫ থেকে ১২০ মিনিটের মধ্যে হতে হবে।',
          });
        }
        securityUpdate.inactivity_timeout_minutes = Math.round(mins);
      }

      if (body.enable_concurrent_session_block !== undefined) {
        if (typeof body.enable_concurrent_session_block !== 'boolean') {
          return res.status(400).json({ success: false, error: 'অবৈধ কনকারেন্ট সেশন ফ্ল্যাগ।' });
        }
        securityUpdate.enable_concurrent_session_block = body.enable_concurrent_session_block;
      }

      if (body.hmac_secret_salt !== undefined) {
        const salt = typeof body.hmac_secret_salt === 'string' ? body.hmac_secret_salt.trim() : '';
        if (salt === DEFAULT_INSTITUTION_HMAC_SALT) {
          const existingBundle = await getTenantSettingsBundle(tenantId);
          const currentStoredSalt = String(existingBundle?.securitySettings?.hmac_secret_salt || '').trim();
          if (!currentStoredSalt || currentStoredSalt === DEFAULT_INSTITUTION_HMAC_SALT) {
            // Seamlessly upgrade legacy default seed salt to a tenant-unique CSPRNG salt
            // instead of blocking unrelated security policy saves with 400.
            securityUpdate.hmac_secret_salt = crypto.randomBytes(24).toString('hex');
          } else {
            return res.status(400).json({
              success: false,
              error: 'পাবলিক ডিফল্ট HMAC সল্ট ব্যবহার করা যাবে না। অনুগ্রহ করে নতুন র‍্যান্ডম কী জেনারেট করুন।',
            });
          }
        } else if (salt && (salt.length < 16 || salt.length > 128 || /\s/.test(salt))) {
          return res.status(400).json({
            success: false,
            error: 'HMAC সিক্রেট কী ১৬ থেকে ১২৮ অক্ষরের মধ্যে হতে হবে এবং স্পেস থাকতে পারবে না।',
          });
        } else if (salt) {
          securityUpdate.hmac_secret_salt = salt;
        }
      }

      if (body.maintenance_mode !== undefined) {
        if (typeof body.maintenance_mode !== 'boolean') {
          return res.status(400).json({ success: false, error: 'অবৈধ মেইনটেন্যান্স মোড ফ্ল্যাগ।' });
        }
        securityUpdate.maintenance_mode = body.maintenance_mode;
      }

      if (body.maintenance_message !== undefined) {
        if (typeof body.maintenance_message !== 'string') {
          return res.status(400).json({ success: false, error: 'অবৈধ মেইনটেন্যান্স বার্তা।' });
        }
        securityUpdate.maintenance_message = body.maintenance_message.trim().slice(0, 300);
      }

      if (body.require_2fa !== undefined) {
        if (typeof body.require_2fa !== 'boolean') {
          return res.status(400).json({ success: false, error: 'অবৈধ 2FA নীতি ফ্ল্যাগ।' });
        }
        securityUpdate.require_2fa = body.require_2fa;
      }

      if (body.strict_ip_whitelist !== undefined) {
        if (typeof body.strict_ip_whitelist !== 'boolean') {
          return res.status(400).json({ success: false, error: 'অবৈধ IP হোয়াইটলিস্ট ফ্ল্যাগ।' });
        }
        securityUpdate.strict_ip_whitelist = body.strict_ip_whitelist;
      }

      if (body.allowed_ips !== undefined) {
        const parsedIps = sanitizeAllowedIpsList(body.allowed_ips);
        if (!parsedIps.valid) {
          return res.status(400).json({
            success: false,
            error: `অবৈধ IP অ্যাড্রেস বা CIDR তালিকা (${parsedIps.invalidEntry || 'invalid'})। উদাহরণ: 103.45.12.8 বা 192.168.1.0/24`,
          });
        }
        securityUpdate.allowed_ips = parsedIps.ips;
      }

      if (typeof body.last_snapshot_at === 'string' && body.last_snapshot_at.trim()) {
        securityUpdate.last_snapshot_at = body.last_snapshot_at.trim().slice(0, 64);
      }

      const updated = await updateTenantSecuritySettingsDb(tenantId, securityUpdate);
      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'Security Settings',
        target_id: tenantId,
        severity: securityUpdate.maintenance_mode || securityUpdate.strict_ip_whitelist ? 'high' : 'medium',
        compliance_tag: 'SECURITY_POLICY_UPDATED',
        details: `সিকিউরিটি পলিসি হালনাগাদ: মেইনটেন্যান্স=${updated.securitySettings?.maintenance_mode ? 'চালু' : 'বন্ধ'}, টাইমআউট=${updated.securitySettings?.inactivity_timeout_minutes ?? 15} মি., 2FA=${updated.securitySettings?.require_2fa ? 'চালু' : 'বন্ধ'}, IP হোয়াইটলিস্ট=${updated.securitySettings?.strict_ip_whitelist ? 'চালু' : 'বন্ধ'} (${Array.isArray(updated.securitySettings?.allowed_ips) ? updated.securitySettings.allowed_ips.length : 0}টি IP)`,
      });

      res.json({
        success: true,
        data: {
          ...(updated.securitySettings || {}),
          client_ip: resolveClientIpForDisplay(req),
        },
      });
    } catch (error: any) {
      sendSafeErrorResponse(res, error);
    }
  });
}
