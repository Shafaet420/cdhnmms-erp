import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  INSTITUTION_ADMIN_ROLES,
  DELETE_AUTHORITY_ROLES,
  STAFF_MANAGEMENT_ROLES,
  blockAccountLoginIdentifiers,
  sanitizeRestrictedProfileUpdateBody,
  hasDeleteAuthoritySession,
  type AuthRequest,
} from '../../middleware/auth.ts';
import {
  getTeachers,
  createTeacher,
  deleteTeacher,
  updateTeacher,
  getStaff,
  createStaff,
  updateStaff,
  deleteStaff,
} from '../../db/teachers.ts';
import {
  resolveAuthorizedTenantId,
  sanitizeEmployeePayrollFields,
  sanitizeEmployeeForLearnerView,
  isSafeMediaUrl,
} from '../serverHelpers.ts';
import { sendSafeErrorResponse } from '../concurrencyLock.ts';
import { validateAndNormalizeEmployeeInput } from '../studentAdmissionValidators.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import {
  syncPrincipalAfterTeacherMutation,
  syncPrincipalAfterTeacherDeletion,
} from '../principalSyncServer.ts';

const HR_SENSITIVE_ROLES = new Set<string>([...INSTITUTION_ADMIN_ROLES, 'accountant']);

function canViewOrEditSensitiveHr(req: AuthRequest): boolean {
  if (req.user?.is_super_admin) return true;
  const roles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
    ? (req.user as any).roles
    : req.user?.role
    ? [req.user.role]
    : [];
  return roles.some((r) => HR_SENSITIVE_ROLES.has(String(r)));
}

function canEditEmployeeRoles(req: AuthRequest): boolean {
  if (req.user?.is_super_admin) return true;
  const roles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
    ? (req.user as any).roles
    : req.user?.role
    ? [req.user.role]
    : [];
  return roles.some((r) => INSTITUTION_ADMIN_ROLES.includes(String(r)));
}

function hasStaffManagementRole(req: AuthRequest): boolean {
  if (req.user?.is_super_admin) return true;
  const roles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
    ? (req.user as any).roles
    : req.user?.role
    ? [req.user.role]
    : [];
  return roles.some((r) => STAFF_MANAGEMENT_ROLES.includes(String(r)));
}

function isCallerSelfEmployeeRecord(req: AuthRequest, record: any): boolean {
  const callerEmail = req.user && 'email' in req.user ? req.user.email : undefined;
  const callerIds = new Set(
    [req.user?.uid, callerEmail]
      .filter(Boolean)
      .map((v) => String(v).trim().toLowerCase())
  );
  if (callerIds.size === 0 || !record) return false;
  const meta = record.metaPayload || {};
  const recordIds = [
    record.id,
    record.teacher_id,
    record.teacherId,
    record.legacy_teacher_id,
    record.employee_id,
    record.staff_id,
    record.staffId,
    record.legacy_employee_id,
    record.mobile,
    record.email,
    meta.id,
    meta.teacher_id,
    meta.legacy_teacher_id,
    meta.employee_id,
    meta.staff_id,
    meta.legacy_employee_id,
    meta.mobile,
    meta.email,
  ]
    .filter(Boolean)
    .map((v) => String(v).trim().toLowerCase());
  return recordIds.some((id) => callerIds.has(id));
}

function stripUnchangedRoleAndStatusFields(existing: any, body: any) {
  const sanitized: Record<string, any> =
    body && typeof body === 'object' && !Array.isArray(body) ? { ...body } : {};
  const existingRole = String(existing?.role || existing?.metaPayload?.role || '').trim();
  const rawExistingRoles = [
    ...(Array.isArray(existing?.roles) ? existing.roles : []),
    ...(Array.isArray(existing?.metaPayload?.roles) ? existing.metaPayload.roles : []),
  ]
    .filter(Boolean)
    .map((r) => String(r).trim());
  const existingRolesSorted = Array.from(
    new Set(rawExistingRoles.length > 0 ? rawExistingRoles : existingRole ? [existingRole] : [])
  ).sort();
  const existingStatus = String(existing?.status || existing?.metaPayload?.status || 'active')
    .trim()
    .toLowerCase();

  let roleChanged = false;
  let statusChanged = false;

  if (sanitized.role !== undefined) {
    if (String(sanitized.role || '').trim() === existingRole) {
      delete sanitized.role;
    } else {
      roleChanged = true;
    }
  }
  if (sanitized.roles !== undefined) {
    if (Array.isArray(sanitized.roles)) {
      const incomingSorted = Array.from(
        new Set(sanitized.roles.filter(Boolean).map((r: any) => String(r).trim()))
      ).sort();
      const sameLength = incomingSorted.length === existingRolesSorted.length;
      const sameItems = sameLength && incomingSorted.every((r, idx) => r === existingRolesSorted[idx]);
      if (sameItems) {
        delete sanitized.roles;
      } else {
        roleChanged = true;
      }
    } else {
      roleChanged = true;
    }
  }
  if (sanitized.status !== undefined) {
    if (String(sanitized.status || '').trim().toLowerCase() === existingStatus) {
      delete sanitized.status;
    } else {
      statusChanged = true;
    }
  }

  return { sanitized, roleChanged, statusChanged };
}

export function registerStaffAndTeachersRoutes(app: Express) {
  // Teachers Routes (Protected by verifyTenantGuard)
  app.get('/api/teachers', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const list = await getTeachers(tenantId);
      const callerUid = String(req.user?.uid || '');
      const isSensitiveHrViewer = canViewOrEditSensitiveHr(req);

      if (!isSensitiveHrViewer) {
        const callerRole = String(req.user?.role || '');
        const isLearnerViewer = callerRole === 'student' || callerRole === 'guardian';
        const sanitizedList = (list || []).map((t: any) => {
          if (isLearnerViewer) return sanitizeEmployeeForLearnerView(t);
          const isSelfRecord =
            callerUid &&
            (String(t.id || '') === callerUid ||
              String(t.teacher_id || '') === callerUid ||
              String(t.teacherId || '') === callerUid ||
              String(t.legacy_teacher_id || '') === callerUid ||
              String(t.metaPayload?.id || '') === callerUid ||
              String(t.metaPayload?.teacher_id || '') === callerUid ||
              String(t.metaPayload?.legacy_teacher_id || '') === callerUid ||
              String(t.mobile || '') === callerUid ||
              String(t.metaPayload?.mobile || '') === callerUid);
          return isSelfRecord ? t : sanitizeEmployeePayrollFields(t);
        });
        return res.json({ success: true, data: sanitizedList });
      }
      res.json({ success: true, data: list });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'শিক্ষক তালিকা লোড করা যায়নি।');
    }
  });

  app.post('/api/teachers', verifyTenantGuard, requireRoles(STAFF_MANAGEMENT_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const validation = validateAndNormalizeEmployeeInput(req.body, 'teacher', 'create', {
        allowSensitiveHrFields: canViewOrEditSensitiveHr(req),
        allowRoleChanges: canEditEmployeeRoles(req),
        allowSuperAdminRole: Boolean(req.user?.is_super_admin),
        allowTopAdminRoles: hasDeleteAuthoritySession(req.user),
      });
      if ('error' in validation) {
        return res.status(400).json({ success: false, error: validation.error });
      }

      const t = await createTeacher({
        ...validation.data,
        institution_id: tenantId,
      });

      await syncPrincipalAfterTeacherMutation(tenantId, t, {
        allowRoleSync: canEditEmployeeRoles(req),
      }).catch(() => {});

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'TeacherManagement',
        target_id: String(t.teacher_id || t.id || ''),
        details: `নতুন শিক্ষক যুক্ত করা হয়েছে: ${validation.data.name_bn} (ID: ${t.teacher_id})।`,
        severity: 'info',
        compliance_tag: 'TEACHER_CREATED',
      });

      res.json({ success: true, data: t });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'শিক্ষক সংরক্ষণ করা যায়নি।');
    }
  });

  app.put('/api/teachers/:id', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const targetId = String(req.params.id || '').trim();
      const existingList = await getTeachers(tenantId);
      const existing = (existingList || []).find((t: any) => {
        const meta = t.metaPayload || {};
        return (
          String(t.id || '') === targetId ||
          String(meta.id || '') === targetId ||
          String(t.teacherId || t.teacher_id || meta.teacher_id || '') === targetId ||
          String(t.legacy_teacher_id || meta.legacy_teacher_id || '') === targetId
        );
      });
      if (!existing) {
        return res.status(404).json({
          success: false,
          error: 'সংশ্লিষ্ট শিক্ষক খুঁজে পাওয়া যায়নি।',
        });
      }

      if (!hasStaffManagementRole(req)) {
        if (!isCallerSelfEmployeeRecord(req, existing)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: শিক্ষকের প্রোফাইল পরিবর্তনের অনুমতি আপনার নেই।',
          });
        }
        const rawBody = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
        const bodyKeys = rawBody ? Object.keys(rawBody) : [];
        if (!rawBody || bodyKeys.length === 0 || !bodyKeys.every((k) => k === 'photo_url')) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: শিক্ষক নিজে শুধুমাত্র প্রোফাইল ছবি পরিবর্তন করতে পারবেন।',
          });
        }
        const nextPhotoUrl = typeof rawBody.photo_url === 'string' ? rawBody.photo_url.trim() : '';
        if (typeof rawBody.photo_url !== 'string' || !isSafeMediaUrl(nextPhotoUrl, true)) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ প্রোফাইল ছবির লিংক বা ফরম্যাট প্রদান করা হয়েছে।',
          });
        }
        const t = await updateTeacher(targetId, { photo_url: nextPhotoUrl }, tenantId);
        await syncPrincipalAfterTeacherMutation(tenantId, t, {
          photoExplicitlyUpdated: true,
          allowRoleSync: false,
        }).catch(() => {});
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'TeacherManagement',
          target_id: String(existing.teacherId || existing.metaPayload?.teacher_id || targetId),
          details: `শিক্ষক নিজে প্রোফাইল ছবি হালনাগাদ করেছেন: ${existing.metaPayload?.name_bn || targetId}।`,
          severity: 'info',
          compliance_tag: 'TEACHER_PHOTO_UPDATED',
        });
        return res.json({ success: true, data: t });
      }

      const existingTeacherRoles = [
        existing.role,
        existing.metaPayload?.role,
        ...(Array.isArray(existing.roles) ? existing.roles : []),
        ...(Array.isArray(existing.metaPayload?.roles) ? existing.metaPayload.roles : []),
      ].map((r) => String(r || ''));
      const targetIsTopAdmin = existingTeacherRoles.some(
        (r) => r === 'super_admin' || r === 'institution_admin' || r === 'principal'
      );
      const { sanitized: diffedBody, roleChanged, statusChanged } = stripUnchangedRoleAndStatusFields(
        existing,
        req.body
      );
      if (
        targetIsTopAdmin &&
        !hasDeleteAuthoritySession(req.user) &&
        (roleChanged || statusChanged)
      ) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষকের রোল বা স্ট্যাটাস পরিবর্তনের অনুমতি আপনার নেই।',
        });
      }

      const restrictedBody = sanitizeRestrictedProfileUpdateBody(req, diffedBody);
      const validation = validateAndNormalizeEmployeeInput(restrictedBody, 'teacher', 'update', {
        allowSensitiveHrFields: canViewOrEditSensitiveHr(req),
        allowRoleChanges: canEditEmployeeRoles(req),
        allowSuperAdminRole: Boolean(req.user?.is_super_admin),
        allowTopAdminRoles: hasDeleteAuthoritySession(req.user),
      });
      if ('error' in validation) {
        return res.status(400).json({ success: false, error: validation.error });
      }

      const t = await updateTeacher(targetId, validation.data, tenantId);
      if (!t) {
        return res.status(404).json({
          success: false,
          error: 'শিক্ষকের প্রোফাইল ডাটাবেসে হালনাগাদ করা সম্ভব হয়নি।',
        });
      }
      await syncPrincipalAfterTeacherMutation(tenantId, t, {
        photoExplicitlyUpdated: Object.prototype.hasOwnProperty.call(validation.data, 'photo_url'),
        allowRoleSync: canEditEmployeeRoles(req) && hasDeleteAuthoritySession(req.user),
      }).catch(() => {});

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'TeacherManagement',
        target_id: String(existing.teacherId || existing.metaPayload?.teacher_id || targetId),
        details: `শিক্ষকের তথ্য হালনাগাদ করা হয়েছে: ${validation.data.name_bn || existing.metaPayload?.name_bn || targetId}।`,
        severity: 'info',
        compliance_tag: 'TEACHER_UPDATED',
      });

      res.json({ success: true, data: t });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'শিক্ষকের তথ্য হালনাগাদ করা যায়নি।');
    }
  });

  app.delete('/api/teachers/:id', verifyTenantGuard, requireRoles(DELETE_AUTHORITY_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const callerUid = String(req.user?.uid || '').trim().toLowerCase();
      const targetId = String(req.params.id || '').trim();
      const list = await getTeachers(tenantId);
      const matched = (list || []).find((t: any) => {
        const meta = t.metaPayload || {};
        return (
          String(t.id || '') === targetId ||
          String(meta.id || '') === targetId ||
          String(t.teacherId || t.teacher_id || meta.teacher_id || '') === targetId ||
          String(t.legacy_teacher_id || meta.legacy_teacher_id || '') === targetId
        );
      });
      if (!matched) {
        return res.status(404).json({
          success: false,
          error: 'মুছে ফেলার জন্য শিক্ষক খুঁজে পাওয়া যায়নি।',
        });
      }

      const targetIds = [
        targetId,
        matched?.id ? String(matched.id) : undefined,
        matched?.teacherId,
        matched?.teacher_id,
        matched?.legacy_teacher_id,
        matched?.metaPayload?.id,
        matched?.metaPayload?.teacher_id,
        matched?.metaPayload?.legacy_teacher_id,
        matched?.mobile,
        matched?.metaPayload?.mobile,
        matched?.email,
        matched?.metaPayload?.email,
      ].filter(Boolean) as string[];

      if (callerUid && targetIds.some((ident) => ident.toLowerCase() === callerUid)) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: আপনি নিজের প্রোফাইল ডিলিট করতে পারবেন না।',
        });
      }

      await deleteTeacher(targetId, tenantId);
      blockAccountLoginIdentifiers(targetIds, tenantId);
      await syncPrincipalAfterTeacherDeletion(tenantId, targetIds).catch(() => {});

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'DELETE',
        module: 'TeacherManagement',
        target_id: String(matched?.teacherId || matched?.metaPayload?.teacher_id || targetId),
        details: `শিক্ষক প্রোফাইল অপসারণ করা হয়েছে: ${matched?.metaPayload?.name_bn || matched?.fullNameEn || targetId}।`,
        severity: 'high',
        compliance_tag: 'TEACHER_DELETED',
      });

      res.json({ success: true });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'শিক্ষক প্রোফাইল মুছে ফেলা যায়নি।');
    }
  });

  // Staff Routes (Protected by verifyTenantGuard)
  app.get('/api/staff', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const list = await getStaff(tenantId);
      const callerUid = String(req.user?.uid || '');
      const isSensitiveHrViewer = canViewOrEditSensitiveHr(req);

      if (!isSensitiveHrViewer) {
        const callerRole = String(req.user?.role || '');
        const isLearnerViewer = callerRole === 'student' || callerRole === 'guardian';
        const sanitizedList = (list || []).map((st: any) => {
          if (isLearnerViewer) return sanitizeEmployeeForLearnerView(st);
          const isSelfRecord =
            callerUid &&
            (String(st.id || '') === callerUid ||
              String(st.employee_id || '') === callerUid ||
              String(st.staff_id || '') === callerUid ||
              String(st.legacy_employee_id || '') === callerUid ||
              String(st.metaPayload?.id || '') === callerUid ||
              String(st.metaPayload?.employee_id || '') === callerUid ||
              String(st.metaPayload?.staff_id || '') === callerUid ||
              String(st.metaPayload?.legacy_employee_id || '') === callerUid ||
              String(st.mobile || '') === callerUid ||
              String(st.metaPayload?.mobile || '') === callerUid);
          return isSelfRecord ? st : sanitizeEmployeePayrollFields(st);
        });
        return res.json({ success: true, data: sanitizedList });
      }
      res.json({ success: true, data: list });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'স্টাফ তালিকা লোড করা যায়নি।');
    }
  });

  app.post('/api/staff', verifyTenantGuard, requireRoles(STAFF_MANAGEMENT_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const validation = validateAndNormalizeEmployeeInput(req.body, 'staff', 'create', {
        allowSensitiveHrFields: canViewOrEditSensitiveHr(req),
        allowRoleChanges: canEditEmployeeRoles(req),
        allowSuperAdminRole: Boolean(req.user?.is_super_admin),
        allowTopAdminRoles: hasDeleteAuthoritySession(req.user),
      });
      if ('error' in validation) {
        return res.status(400).json({ success: false, error: validation.error });
      }

      const s = await createStaff({
        ...validation.data,
        institution_id: tenantId,
      });

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'StaffManagement',
        target_id: String(s.staff_id || s.employee_id || s.id || ''),
        details: `নতুন কর্মকর্তা/স্টাফ যুক্ত করা হয়েছে: ${validation.data.name_bn}।`,
        severity: 'info',
        compliance_tag: 'STAFF_CREATED',
      });

      res.json({ success: true, data: s });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'কর্মকর্তা/স্টাফ সংরক্ষণ করা যায়নি।');
    }
  });

  app.put('/api/staff/:id', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const targetId = String(req.params.id || '').trim();
      const existingList = await getStaff(tenantId);
      const existing = (existingList || []).find((st: any) => {
        const meta = st.metaPayload || {};
        return (
          String(st.id || '') === targetId ||
          String(meta.id || '') === targetId ||
          String(st.staffId || st.staff_id || st.employee_id || meta.staff_id || meta.employee_id || '') === targetId ||
          String(st.legacy_employee_id || meta.legacy_employee_id || '') === targetId
        );
      });
      if (!existing) {
        return res.status(404).json({
          success: false,
          error: 'সংশ্লিষ্ট কর্মকর্তা বা স্টাফ খুঁজে পাওয়া যায়নি।',
        });
      }

      if (!hasStaffManagementRole(req)) {
        if (!isCallerSelfEmployeeRecord(req, existing)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: স্টাফ প্রোফাইল পরিবর্তনের অনুমতি আপনার নেই।',
          });
        }
        const rawBody = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
        const bodyKeys = rawBody ? Object.keys(rawBody) : [];
        if (!rawBody || bodyKeys.length === 0 || !bodyKeys.every((k) => k === 'photo_url')) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: কর্মকর্তা/স্টাফ নিজে শুধুমাত্র প্রোফাইল ছবি পরিবর্তন করতে পারবেন।',
          });
        }
        const nextPhotoUrl = typeof rawBody.photo_url === 'string' ? rawBody.photo_url.trim() : '';
        if (typeof rawBody.photo_url !== 'string' || !isSafeMediaUrl(nextPhotoUrl, true)) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ প্রোফাইল ছবির লিংক বা ফরম্যাট প্রদান করা হয়েছে।',
          });
        }
        const s = await updateStaff(targetId, { photo_url: nextPhotoUrl }, tenantId);
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'StaffManagement',
          target_id: String(existing.staffId || existing.metaPayload?.employee_id || targetId),
          details: `স্টাফ নিজে প্রোফাইল ছবি হালনাগাদ করেছেন: ${existing.metaPayload?.name_bn || targetId}।`,
          severity: 'info',
          compliance_tag: 'STAFF_PHOTO_UPDATED',
        });
        return res.json({ success: true, data: s });
      }

      const existingStaffRoles = [
        existing.role,
        existing.metaPayload?.role,
        ...(Array.isArray(existing.roles) ? existing.roles : []),
        ...(Array.isArray(existing.metaPayload?.roles) ? existing.metaPayload.roles : []),
      ].map((r) => String(r || ''));
      const targetStaffIsTopAdmin = existingStaffRoles.some(
        (r) => r === 'super_admin' || r === 'institution_admin' || r === 'principal'
      );
      const { sanitized: diffedBody, roleChanged, statusChanged } = stripUnchangedRoleAndStatusFields(
        existing,
        req.body
      );
      if (
        targetStaffIsTopAdmin &&
        !hasDeleteAuthoritySession(req.user) &&
        (roleChanged || statusChanged)
      ) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষকের রোল বা স্ট্যাটাস পরিবর্তনের অনুমতি আপনার নেই।',
        });
      }

      const restrictedBody = sanitizeRestrictedProfileUpdateBody(req, diffedBody);
      const validation = validateAndNormalizeEmployeeInput(restrictedBody, 'staff', 'update', {
        allowSensitiveHrFields: canViewOrEditSensitiveHr(req),
        allowRoleChanges: canEditEmployeeRoles(req),
        allowSuperAdminRole: Boolean(req.user?.is_super_admin),
        allowTopAdminRoles: hasDeleteAuthoritySession(req.user),
      });
      if ('error' in validation) {
        return res.status(400).json({ success: false, error: validation.error });
      }

      const s = await updateStaff(targetId, validation.data, tenantId);
      if (!s) {
        return res.status(404).json({
          success: false,
          error: 'কর্মকর্তা/স্টাফের প্রোফাইল ডাটাবেসে হালনাগাদ করা সম্ভব হয়নি।',
        });
      }

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'UPDATE',
        module: 'StaffManagement',
        target_id: String(existing.staffId || existing.metaPayload?.employee_id || targetId),
        details: `স্টাফ প্রোফাইল হালনাগাদ করা হয়েছে: ${validation.data.name_bn || existing.metaPayload?.name_bn || targetId}।`,
        severity: 'info',
        compliance_tag: 'STAFF_UPDATED',
      });

      res.json({ success: true, data: s });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'স্টাফ প্রোফাইল হালনাগাদ করা যায়নি।');
    }
  });

  app.delete('/api/staff/:id', verifyTenantGuard, requireRoles(DELETE_AUTHORITY_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const callerUid = String(req.user?.uid || '').trim().toLowerCase();
      const targetId = String(req.params.id || '').trim();
      const list = await getStaff(tenantId);
      const matched = (list || []).find((st: any) => {
        const meta = st.metaPayload || {};
        return (
          String(st.id || '') === targetId ||
          String(meta.id || '') === targetId ||
          String(st.staffId || st.staff_id || st.employee_id || meta.staff_id || meta.employee_id || '') === targetId ||
          String(st.legacy_employee_id || meta.legacy_employee_id || '') === targetId
        );
      });
      if (!matched) {
        return res.status(404).json({
          success: false,
          error: 'মুছে ফেলার জন্য কর্মকর্তা বা স্টাফ খুঁজে পাওয়া যায়নি।',
        });
      }

      const targetIds = [
        targetId,
        matched?.id ? String(matched.id) : undefined,
        matched?.staffId,
        matched?.staff_id,
        matched?.employee_id,
        matched?.legacy_employee_id,
        matched?.metaPayload?.id,
        matched?.metaPayload?.staff_id,
        matched?.metaPayload?.employee_id,
        matched?.metaPayload?.legacy_employee_id,
        matched?.mobile,
        matched?.metaPayload?.mobile,
        matched?.email,
        matched?.metaPayload?.email,
      ].filter(Boolean) as string[];

      if (callerUid && targetIds.some((ident) => ident.toLowerCase() === callerUid)) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: আপনি নিজের প্রোফাইল ডিলিট করতে পারবেন না।',
        });
      }

      await deleteStaff(targetId, tenantId);
      blockAccountLoginIdentifiers(targetIds, tenantId);

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'DELETE',
        module: 'StaffManagement',
        target_id: String(matched?.staffId || matched?.metaPayload?.employee_id || targetId),
        details: `স্টাফ প্রোফাইল অপসারণ করা হয়েছে: ${matched?.metaPayload?.name_bn || matched?.fullNameEn || targetId}।`,
        severity: 'high',
        compliance_tag: 'STAFF_DELETED',
      });

      res.json({ success: true });
    } catch (e: any) {
      return sendSafeErrorResponse(res, e, 'স্টাফ প্রোফাইল মুছে ফেলা যায়নি।');
    }
  });
}
