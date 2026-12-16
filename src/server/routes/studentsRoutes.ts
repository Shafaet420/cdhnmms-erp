import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  STAFF_MANAGEMENT_ROLES,
  FINANCE_WRITE_ROLES,
  DELETE_AUTHORITY_ROLES,
  blockAccountLoginIdentifiers,
  sanitizeRestrictedProfileUpdateBody,
  type AuthRequest,
} from '../../middleware/auth.ts';
import {
  createStudent,
  getStudents,
  getStudentById,
  deleteStudent,
  updateStudent,
} from '../../db/students.ts';
import { getInvoices } from '../../db/finance.ts';
import { resolveInstitutionStringId } from '../../db/tenant.ts';
import {
  resolveAuthorizedTenantId,
  resolveCallerStudentIds,
  resolveEffectiveLearnerRole,
  matchesGuardianMobileIdentity,
} from '../serverHelpers.ts';
import { withKeyLock, toSafeClientError } from '../concurrencyLock.ts';
import {
  validateAndNormalizeStudentInput,
  parseRollNumeric,
  normalizeSectionKey,
} from '../studentAdmissionValidators.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { normalizeDigitsOnly } from '../../utils/numberValidation.ts';

function formatStudentRow(s: any, tenantId: string) {
  const meta = s.metaPayload || {};
  const fullNameBn = s.fullNameBn || meta.name_bn || s.name_bn || '';
  const fullNameEn = s.fullNameEn || meta.name_en || s.name_en || fullNameBn || '';
  const studentId = s.studentId || meta.student_id || s.student_id || `STD-${s.id}`;
  const defaultFemaleAvatar =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' rx='60' fill='%23ecfdf5'/%3E%3Ccircle cx='60' cy='46' r='20' fill='%23059669'/%3E%3Cpath d='M28 104c4-20 18-30 32-30s28 10 32 30' fill='%23059669'/%3E%3C/svg%3E";
  const defaultMaleAvatar =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' rx='60' fill='%23eff6ff'/%3E%3Ccircle cx='60' cy='46' r='20' fill='%230284c7'/%3E%3Cpath d='M28 104c4-20 18-30 32-30s28 10 32 30' fill='%230284c7'/%3E%3C/svg%3E";
  const photoUrl =
    meta.photo_url ||
    s.photoUrl ||
    (meta.gender === 'Female' ? defaultFemaleAvatar : defaultMaleAvatar);
  const resolvedInstId =
    meta.institution_id ||
    (s.institutionId ? resolveInstitutionStringId(s.institutionId) : tenantId);
  const defaultClassForInst =
    resolvedInstId === 'inst-002'
      ? 'cls-qwm-01'
      : resolvedInstId === 'inst-003'
      ? 'cls-cdt-01'
      : resolvedInstId === 'inst-004'
      ? 'cls-kg-01'
      : resolvedInstId === 'inst-005'
      ? 'cls-tec-01'
      : 'cls-nurani-1';

  return {
    ...meta,
    db_id: s.id,
    id: meta.id || (s.id ? s.id.toString() : `std-${Date.now()}`),
    institution_id: resolvedInstId,
    student_id: studentId,
    name_bn: fullNameBn,
    name_en: fullNameEn,
    mobile: s.mobile || meta.mobile || meta.guardian_mobile || '',
    email: s.email || meta.email || '',
    photo_url: photoUrl,
    roll_no: meta.roll_no || s.roll_no || '01',
    class_id: meta.class_id || s.class_id || defaultClassForInst,
    section_id: meta.section_id || s.section_id || 'ক',
    shift: meta.shift || s.shift || 'Morning',
    gender: meta.gender || s.gender || 'Male',
    dob: meta.dob || s.dob || '2020-01-01',
    blood_group: meta.blood_group || s.blood_group || 'A+',
    religion: meta.religion || s.religion || 'Islam',
    nationality: meta.nationality || s.nationality || 'Bangladeshi',
    present_address: meta.present_address || s.present_address || '',
    permanent_address: meta.permanent_address || s.permanent_address || '',
    admission_no:
      meta.admission_no || s.admission_no || `ADM-${String(new Date().getFullYear()).slice(-2)}-${s.id}`,
    admission_date: meta.admission_date || s.admission_date || `${new Date().getFullYear()}-01-01`,
    father_name: meta.father_name || s.father_name || '',
    mother_name: meta.mother_name || s.mother_name || '',
    guardian_mobile: meta.guardian_mobile || s.guardian_mobile || s.mobile || '',
    guardian_id: meta.guardian_id || s.guardian_id || `grd-${resolvedInstId}-${s.id || '01'}`,
    qr_token: meta.qr_token || s.qr_token || `QR-VERIFY-${studentId}`,
    status:
      s.status?.toLowerCase() === 'active' || meta.status === 'active'
        ? 'active'
        : meta.status || s.status || 'active',
    session_id: meta.session_id || s.session_id || String(new Date().getFullYear()),
    created_at: s.createdAt || meta.created_at || new Date().toISOString(),
    updated_at: s.updatedAt || meta.updated_at || new Date().toISOString(),
  };
}

export function redactSensitiveStudentPii(student: any) {
  if (!student || typeof student !== 'object') return student;
  const copy: any = { ...student };
  delete copy.birth_reg_no;
  delete copy.birth_registration_number;
  delete copy.father_nid;
  delete copy.mother_nid;
  delete copy.nid;
  if (copy.metaPayload && typeof copy.metaPayload === 'object') {
    const metaCopy: any = { ...copy.metaPayload };
    delete metaCopy.birth_reg_no;
    delete metaCopy.birth_registration_number;
    delete metaCopy.father_nid;
    delete metaCopy.mother_nid;
    delete metaCopy.nid;
    copy.metaPayload = metaCopy;
  }
  return copy;
}

function checkStudentConflicts(
  existingList: any[],
  candidate: Record<string, any>,
  excludeIds: Set<string>
): string | null {
  const targetClass = String(candidate.class_id || '').trim();
  const targetSection = normalizeSectionKey(candidate.section_id);
  const targetRollNum = parseRollNumeric(candidate.roll_no);
  const targetBrn =
    candidate.birth_reg_no || candidate.birth_registration_number
      ? normalizeDigitsOnly(String(candidate.birth_reg_no || candidate.birth_registration_number))
      : '';

  for (const raw of existingList || []) {
    const meta = raw.metaPayload || {};
    const ids = [raw.id, meta.id, raw.studentId, raw.student_id, meta.student_id]
      .filter(Boolean)
      .map(String);
    if (ids.some((i) => excludeIds.has(i))) continue;

    const status = String(raw.status || meta.status || 'active').toLowerCase();
    if (status === 'transferred' || status === 'archived') continue;

    if (targetBrn) {
      const existingBrn = normalizeDigitsOnly(
        String(
          meta.birth_reg_no ||
            meta.birth_registration_number ||
            raw.birth_reg_no ||
            raw.birth_registration_number ||
            ''
        )
      );
      if (existingBrn && existingBrn === targetBrn) {
        return `এই জন্ম নিবন্ধন নম্বর (${targetBrn}) দিয়ে ইতোমধ্যে আরেকজন শিক্ষার্থী (${raw.fullNameBn || meta.name_bn || meta.student_id}) নিবন্ধিত আছে।`;
      }
    }

    if (targetClass && targetRollNum > 0 && !candidate._auto_roll) {
      const existingClass = String(meta.class_id || raw.class_id || '').trim();
      const existingSection = normalizeSectionKey(meta.section_id || raw.section_id);
      const existingRollNum = parseRollNumeric(meta.roll_no || raw.roll_no);
      if (existingClass === targetClass && existingSection === targetSection && existingRollNum === targetRollNum) {
        return `এই শ্রেণি ও শাখায় (${candidate.section_id || 'ক'}) রোল নম্বর ${candidate.roll_no} ইতোমধ্যে ব্যবহৃত হয়েছে।`;
      }
    }
  }
  return null;
}

export function registerStudentsRoutes(app: Express) {
  // Students Routes (Protected by verifyTenantGuard)
  app.get('/api/students', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const rawList = await getStudents(tenantId);
      const studentsList = (rawList || []).map((s: any) => formatStudentRow(s, tenantId));

      const callerRole = String(req.user?.role || '');
      const callerRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
        ? (req.user as any).roles.map((r: any) => String(r))
        : callerRole
        ? [callerRole]
        : [];
      const callerUid = String(req.user?.uid || '');
      const isStaffManager = Boolean(
        req.user?.is_super_admin ||
          callerRoles.includes('super_admin') ||
          callerRoles.some((r) => STAFF_MANAGEMENT_ROLES.includes(r))
      );
      const isNonLearnerStaff = Boolean(
        isStaffManager ||
          callerRoles.some((r) => r !== 'student' && r !== 'guardian')
      );
      if (!isNonLearnerStaff && callerRoles.some((r) => r === 'student' || r === 'guardian')) {
        if (!callerUid) {
          return res.json({ success: true, data: [] });
        }
        const effectiveRole = resolveEffectiveLearnerRole(req.user);
        const isStudentOnly = effectiveRole === 'student';
        const callerAllowedIds = await resolveCallerStudentIds(tenantId, callerUid, effectiveRole);
        const ownStudents = studentsList.filter((st: any) => {
          const ownKeys = [st.id, st.student_id].filter(Boolean).map(String);
          if (isStudentOnly) {
            return ownKeys.some((k) => callerAllowedIds.has(k));
          }
          const gMob = String(st.guardian_mobile || st.mobile || '');
          const guardianKeys = [...ownKeys, st.guardian_id].filter(Boolean).map(String);
          return (
            guardianKeys.some((k) => callerAllowedIds.has(k)) ||
            matchesGuardianMobileIdentity(callerUid, gMob)
          );
        });
        return res.json({ success: true, data: ownStudents });
      }

      const responseData = isStaffManager
        ? studentsList
        : studentsList.map(redactSensitiveStudentPii);

      res.json({ success: true, data: responseData });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  app.post(
    '/api/students',
    verifyTenantGuard,
    requireRoles(STAFF_MANAGEMENT_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const validation = validateAndNormalizeStudentInput(req.body, 'create');
        if ('error' in validation) {
          return res.status(400).json({ success: false, error: validation.error });
        }

        const existingList = await getStudents(tenantId);
        const excludeIds = new Set<string>(
          validation.data.id ? [String(validation.data.id)] : []
        );
        const conflict = checkStudentConflicts(existingList, validation.data, excludeIds);
        if (conflict) {
          return res.status(409).json({ success: false, error: conflict });
        }

        const student = await createStudent({
          ...validation.data,
          institution_id: tenantId,
        });

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'CREATE',
          module: 'StudentManagement',
          target_id: String(student.student_id || student.id || ''),
          details: `নতুন শিক্ষার্থী যুক্ত করা হয়েছে: ${student.name_bn || validation.data.name_bn} (ID: ${student.student_id}, রোল: ${student.roll_no})।`,
          severity: 'info',
          compliance_tag: 'STUDENT_CREATED',
        });

        res.json({ success: true, data: student });
      } catch (error: any) {
        res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  app.put(
    '/api/students/:id',
    verifyTenantGuard,
    requireRoles([...new Set([...STAFF_MANAGEMENT_ROLES, ...FINANCE_WRITE_ROLES])]),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const existing = await getStudentById(req.params.id, tenantId);
        if (!existing) {
          return res.status(404).json({
            success: false,
            error: 'সংশ্লিষ্ট শিক্ষার্থী খুঁজে পাওয়া যায়নি।',
          });
        }

        const callerRoles = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
          ? (req.user as any).roles.map((r: any) => String(r))
          : req.user?.role
          ? [String(req.user.role)]
          : [];
        const hasStaffWriteRole =
          Boolean(req.user?.is_super_admin) ||
          callerRoles.some((r: string) => STAFF_MANAGEMENT_ROLES.includes(r));

        if (!hasStaffWriteRole) {
          // Accountants may ONLY update student scholarship / fee waiver fields from the Fee Counter
          const allowedScholarshipKeys = new Set([
            'discount_type',
            'discount_amount',
            'scholarship_percentage',
            'special_waiver_remarks',
            'fee_waiver_percent',
            'fee_waiver_amount',
            'scholarship_type',
            'waiver_reason',
            'scholarship_note',
            'institution_id',
            'id',
          ]);
          const bodyKeys = Object.keys(req.body && typeof req.body === 'object' ? req.body : {});
          const forbiddenKeys = bodyKeys.filter((k) => !allowedScholarshipKeys.has(k));
          if (bodyKeys.length === 0 || forbiddenKeys.length > 0) {
            return res.status(403).json({
              success: false,
              error: 'হিসাবরক্ষক শুধুমাত্র শিক্ষার্থীর স্কলারশিপ ও ফি-ছাড়ের তথ্য হালনাগাদ করতে পারবেন।',
            });
          }
        }

        const safeBody = sanitizeRestrictedProfileUpdateBody(req, req.body);
        const validation = validateAndNormalizeStudentInput(safeBody, 'update');
        if ('error' in validation) {
          return res.status(400).json({ success: false, error: validation.error });
        }

        const existingMeta = existing.metaPayload || {};
        const mergedCandidate = {
          class_id: validation.data.class_id ?? existingMeta.class_id ?? existing.class_id,
          section_id: validation.data.section_id ?? existingMeta.section_id ?? existing.section_id,
          roll_no: validation.data.roll_no ?? existingMeta.roll_no ?? existing.roll_no,
          birth_reg_no: validation.data.birth_reg_no ?? existingMeta.birth_reg_no ?? existing.birth_reg_no,
        };
        const excludeIds = new Set<string>(
          [
            req.params.id,
            existing.id,
            existingMeta.id,
            existing.studentId,
            existing.student_id,
            existingMeta.student_id,
          ]
            .filter(Boolean)
            .map(String)
        );
        const existingList = await getStudents(tenantId);
        const conflict = checkStudentConflicts(existingList, mergedCandidate, excludeIds);
        if (conflict) {
          return res.status(409).json({ success: false, error: conflict });
        }

        const updated = await updateStudent(req.params.id, validation.data, tenantId);
        if (!updated) {
          return res.status(404).json({
            success: false,
            error: 'শিক্ষার্থী আপডেট করা যায়নি (রেকর্ড পাওয়া যায়নি)।',
          });
        }

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'UPDATE',
          module: 'StudentManagement',
          target_id: String(existing.studentId || existingMeta.student_id || req.params.id),
          details: `শিক্ষার্থীর প্রোফাইল আপডেট করা হয়েছে: ${validation.data.name_bn || existing.fullNameBn || existingMeta.name_bn || req.params.id}।`,
          severity: validation.data.status === 'transferred' ? 'medium' : 'info',
          compliance_tag: 'STUDENT_UPDATED',
        });

        res.json({ success: true, data: updated });
      } catch (e: any) {
        res.status(500).json({ success: false, error: toSafeClientError(e) });
      }
    }
  );

  // Audited Transfer Certificate (TC) Issuance Endpoint with Unpaid Dues Check
  app.post(
    '/api/students/:id/issue-tc',
    verifyTenantGuard,
    requireRoles(STAFF_MANAGEMENT_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const result = await withKeyLock(`student_tc:${tenantId}`, async () => {
          const existing = await getStudentById(req.params.id, tenantId);
          if (!existing) {
            return { status: 404, body: { success: false, error: 'সংশ্লিষ্ট শিক্ষার্থী খুঁজে পাওয়া যায়নি।' } };
          }

          const meta = existing.metaPayload || {};
          const studentKeys = new Set(
            [existing.id, meta.id, existing.studentId, existing.student_id, meta.student_id]
              .filter(Boolean)
              .map(String)
          );

          const tenantInvoices = await getInvoices(tenantId);
          const unpaidDues = (tenantInvoices || []).reduce((sum: number, inv: any) => {
            const invMeta = inv.metaPayload || {};
            const invSid = String(inv.student_id || inv.studentId || invMeta.student_id || '');
            const invStatus = String(inv.status || invMeta.status || '').toLowerCase();
            if (!studentKeys.has(invSid) || invStatus === 'cancelled' || invStatus === 'refunded' || invStatus === 'paid') {
              return sum;
            }
            const due = Number(inv.due_amount ?? inv.dueAmount ?? invMeta.due_amount ?? 0);
            return sum + (Number.isFinite(due) && due > 0 ? due : 0);
          }, 0);

          const acknowledgeUnpaid = req.body?.acknowledge_unpaid_dues === true;
          if (unpaidDues > 0 && !acknowledgeUnpaid) {
            return {
              status: 409,
              body: {
                success: false,
                requires_due_acknowledgement: true,
                unpaid_dues: unpaidDues,
                error: `শিক্ষার্থীর নামে ৳${unpaidDues.toLocaleString('en-US')} বকেয়া রয়েছে। বকেয়া উল্লেখসহ টিসি ইস্যু নিশ্চিত করতে হবে।`,
              },
            };
          }

          const tcReason = String(req.body?.tc_reason || 'অভিভাবকের আবেদনের প্রেক্ষিতে').trim().slice(0, 300);
          const tcIssueDate = String(req.body?.tc_issue_date || new Date().toISOString().split('T')[0]).slice(0, 32);
          const tcDocNo = String(
            req.body?.tc_document_no || `TC-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`
          ).slice(0, 64);

          const updated = await updateStudent(
            req.params.id,
            {
              status: 'transferred',
              tc_reason: tcReason,
              tc_issue_date: tcIssueDate,
              tc_document_no: tcDocNo,
              tc_due_acknowledged: unpaidDues > 0 ? true : false,
              tc_unpaid_amount_at_issue: unpaidDues,
            },
            tenantId
          );

          await appendServerAuditLog(req, {
            institution_id: tenantId,
            action_type: 'UPDATE',
            module: 'StudentManagement',
            target_id: String(existing.studentId || meta.student_id || req.params.id),
            details: `ছাড়পত্র (TC: ${tcDocNo}) ইস্যু করা হয়েছে — ${existing.fullNameBn || meta.name_bn || req.params.id}। কারণ: ${tcReason}${unpaidDues > 0 ? ` | সতর্কতা: বকেয়া ৳${unpaidDues} উল্লেখসহ অনুমোদিত` : ' | কোনো বকেয়া নেই'}।`,
            severity: unpaidDues > 0 ? 'high' : 'medium',
            compliance_tag: 'TC_ISSUED',
            previous_state: String(existing.status || meta.status || 'active'),
            new_state: 'transferred',
          });

          return {
            status: 200,
            body: {
              success: true,
              data: {
                student: updated,
                tc_document_no: tcDocNo,
                unpaid_dues: unpaidDues,
              },
            },
          };
        });

        return res.status(result.status).json(result.body);
      } catch (error: any) {
        res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  app.delete(
    '/api/students/:id',
    verifyTenantGuard,
    requireRoles(DELETE_AUTHORITY_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const matched = await getStudentById(req.params.id, tenantId);
        if (!matched) {
          return res.status(404).json({
            success: false,
            error: 'মুছে ফেলার জন্য শিক্ষার্থী খুঁজে পাওয়া যায়নি।',
          });
        }

        await deleteStudent(req.params.id, tenantId);
        blockAccountLoginIdentifiers([
          req.params.id,
          matched?.id ? String(matched.id) : undefined,
          matched?.studentId,
          matched?.student_id,
          matched?.metaPayload?.id,
          matched?.metaPayload?.student_id,
        ], tenantId);

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'DELETE',
          module: 'StudentManagement',
          target_id: String(matched?.studentId || matched?.metaPayload?.student_id || req.params.id),
          details: `শিক্ষার্থী রেকর্ড স্থায়ীভাবে/রিসাইকেল বিনে অপসারণ করা হয়েছে: ${matched?.fullNameBn || matched?.metaPayload?.name_bn || req.params.id}।`,
          severity: 'high',
          compliance_tag: 'STUDENT_DELETED',
        });

        res.json({ success: true });
      } catch (e: any) {
        res.status(500).json({ success: false, error: toSafeClientError(e) });
      }
    }
  );
}
