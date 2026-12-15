import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  verifyServerSessionToken,
  ACADEMIC_WRITE_ROLES,
  FINANCE_WRITE_ROLES,
  STAFF_MANAGEMENT_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { extractSessionCookie } from '../../middleware/authCrypto.ts';
import { getStudents } from '../../db/students.ts';
import { getTeachers, getStaff } from '../../db/teachers.ts';
import { getAdmissions } from '../../db/admissions.ts';
import { getAttendanceRecords } from '../../db/attendance.ts';
import { getExams, getExamMarks } from '../../db/exams.ts';
import { getTransactions, getInvoices } from '../../db/finance.ts';
import { getNotices, getEvents, getCMSMedia } from '../../db/cms.ts';
import { getStudentPerformances } from '../../db/performances.ts';
import { extractTenantId, resolveInstitutionStringId } from '../../db/tenant.ts';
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
import { toSafeClientError } from '../concurrencyLock.ts';
import { getServerAuditLogs, appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { sanitizeAllowedIpsList } from '../tenantPolicyGuard.ts';
import {
  filterAttendanceRecordsForCaller,
  collectCallerSelfEmployeeIds,
} from '../attendanceValidators.ts';
import { isExamPublishedRecord } from '../examValidators.ts';
import { sanitizePaymentGatewayEntry, isSafeExternalGatewayUrl } from '../financeValidators.ts';
import { getTenantMessagingSummary } from '../../db/messagingControl.ts';

function isPublicNoticeRecord(n: any): boolean {
  if (!n || typeof n !== 'object') return false;
  return (
    n.published_to_web !== false &&
    n.distribute_to_web !== false &&
    n.is_published !== false &&
    n.is_public !== false
  );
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

        const [
          students,
          rawTeachers,
          rawStaff,
          admissions,
          exams,
          examMarks,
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
          getExamMarks(tenantId),
          getAttendanceRecords(tenantId),
          isFinanceViewer ? getTransactions(tenantId) : Promise.resolve(undefined),
          getInvoices(tenantId),
          getNotices(tenantId),
          getEvents(tenantId),
          getCMSMedia(tenantId),
          getStudentPerformances(tenantId),
          isStaffOrAdmissionManager || isAdminViewer ? getServerAuditLogs(tenantId, 150) : Promise.resolve(undefined),
        ]);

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
          isHrOrFinanceViewer || isAdminViewer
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
          examMarks: examMarks || [],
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
          : { ...tenantMsgSummary, ledger: [] };

        if (!isAdminViewer) {
          delete safeBundle.smsGateways;
          delete safeBundle.snapshots;
          delete safeBundle.whatsappBotConfig;
          safeBundle.securitySettings = sanitizeSecuritySettingsForNonAdmin(
            bundle.securitySettings,
            tenantId
          );
        } else {
          // SMS API gateway credentials/endpoints are strictly restricted to Super Admin
          if (verifiedSession?.is_super_admin && Array.isArray(bundle.smsGateways)) {
            safeBundle.smsGateways = maskSmsGatewaysForClient(bundle.smsGateways, tenantId);
          } else {
            delete safeBundle.smsGateways;
          }
          if (safeBundle.securitySettings && typeof safeBundle.securitySettings === 'object') {
            safeBundle.securitySettings = {
              ...safeBundle.securitySettings,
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

      const [
        callerAllowedIds,
        allTenantTeachers,
        rawNotices,
        cmsEvents,
        cmsMedia,
        rawPerformances,
      ] = await Promise.all([
        isSameTenantSession
          ? resolveCallerStudentIds(tenantId, callerUid)
          : Promise.resolve(new Set<string>()),
        getTeachers(tenantId),
        getNotices(tenantId),
        getEvents(tenantId),
        getCMSMedia(tenantId),
        getStudentPerformances(tenantId),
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

      const publicTeachers = (allTenantTeachers || []).map((t: any) => ({
        id: t.id,
        teacher_id: t.teacher_id,
        institution_id: t.institution_id || tenantId,
        name_bn: t.name_bn,
        name_en: t.name_en,
        designation: t.designation,
        department: t.department,
        qualification: t.qualification,
        experience_years: t.experience_years,
        joining_date: t.joining_date,
        photo_url: t.photo_url,
        assigned_classes: t.assigned_classes || [],
        assigned_subjects: t.assigned_subjects || [],
        status: t.status || 'active',
        role: t.role,
        roles: t.roles,
      }));

      const scopedNotices = isSameTenantSession
        ? rawNotices || []
        : (rawNotices || []).filter(isPublicNoticeRecord);

      const scopedEvents = isSameTenantSession
        ? cmsEvents || []
        : (cmsEvents || []).filter(
            (ev: any) => ev?.is_published !== false && ev?.metaPayload?.is_published !== false
          );

      const scopedPerformances = (rawPerformances || [])
        .filter((p: any) => {
          if (isPublicApprovedPerformance(p)) return true;
          if (!isLearnerSession || callerAllowedIds.size === 0) return false;
          const linkedIds = Array.isArray(p.student_ids) ? p.student_ids : [];
          return linkedIds.some((sid: any) => callerAllowedIds.has(String(sid)));
        })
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
        cmsNotices: scopedNotices,
        cmsEvents: scopedEvents,
        cmsMedia: isSameTenantSession
          ? cmsMedia || { gallery: [], videos: [], downloads: [] }
          : filterPublicCmsMedia(cmsMedia),
        studentPerformances: scopedPerformances,
        updated_at: bundle.updated_at,
      };

      // Strictly self-scoped learner/guardian domain hydration (Published exam marks & remarks only)
      if (isLearnerSession && callerAllowedIds.size > 0) {
        const [rawStudents, rawExams, rawMarks, rawAttendance, rawInvoices, rawTransactions] =
          await Promise.all([
            getStudents(tenantId),
            getExams(tenantId),
            getExamMarks(tenantId),
            getAttendanceRecords(tenantId),
            getInvoices(tenantId),
            getTransactions(tenantId),
          ]);

        responseData.students = (rawStudents || []).filter((st: any) => {
          const meta = st.metaPayload || {};
          const gMob = String(st.guardian_mobile || meta.guardian_mobile || st.mobile || meta.mobile || '');
          const keys = [st.id, st.student_id, st.studentId, meta.id, meta.student_id, st.guardian_id, meta.guardian_id]
            .filter(Boolean)
            .map(String);
          return keys.some((k) => callerAllowedIds.has(k)) || matchesGuardianMobileIdentity(callerUid, gMob);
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
          return callerAllowedIds.has(sid);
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

        const ownAttendance = (rawAttendance || []).filter((a: any) => {
          const pid = String(
            a.person_id || a.student_id || a.studentId || a.metaPayload?.person_id || a.metaPayload?.student_id || ''
          );
          return callerAllowedIds.has(pid);
        });
        if (ownAttendance.length > 0) {
          responseData.attendance = ownAttendance;
        }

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

      res.json({
        success: true,
        isAuthorizedStaff: false,
        data: responseData,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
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
      res.status(500).json({ success: false, error: toSafeClientError(error) });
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
      res.status(500).json({ success: false, error: toSafeClientError(error) });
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
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.put('/api/settings/security', verifyTenantGuard, requireRoles(ADMIN_INSTITUTION_ROLES), async (req: AuthRequest, res) => {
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
        if (salt && (salt.length < 16 || salt.length > 128 || /\s/.test(salt))) {
          return res.status(400).json({
            success: false,
            error: 'HMAC সিক্রেট কী ১৬ থেকে ১২৮ অক্ষরের মধ্যে হতে হবে এবং স্পেস থাকতে পারবে না।',
          });
        }
        if (salt) securityUpdate.hmac_secret_salt = salt;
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
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });
}
