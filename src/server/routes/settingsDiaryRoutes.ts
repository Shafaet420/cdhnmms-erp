import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  ACADEMIC_WRITE_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { getStudents } from '../../db/students.ts';
import { mutateTenantSettingsAtomic } from '../../db/settings.ts';
import {
  getTodayBangladeshIsoDate,
  resolveAuthorizedTenantId,
  resolveCallerStudentIds,
  resolveEffectiveLearnerRole,
} from '../serverHelpers.ts';
import { toSafeClientError } from '../concurrencyLock.ts';
import { createServerPortalNotification } from '../../db/portalNotifications.ts';

function sanitizeDiaryInput(raw: any, tenantId: string, existingId?: string) {
  const cleanStr = (v: unknown, maxLen: number) =>
    typeof v === 'string' ? v.trim().slice(0, maxLen) : '';
  const id = existingId || cleanStr(raw?.id, 128) || `dry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const classworkText = cleanStr(raw?.classwork ?? raw?.class_work, 2000);
  const homeworkText = cleanStr(raw?.homework ?? raw?.home_work, 2000);
  const teacherNoteText = cleanStr(raw?.teacher_note ?? raw?.notes, 1000);
  const urgencyRaw = cleanStr(raw?.urgency, 24);
  const urgency = ['normal', 'important', 'exam_prep'].includes(urgencyRaw) ? urgencyRaw : 'normal';
  const periodNo = Number.isFinite(Number(raw?.period_no)) ? Math.max(1, Math.min(12, Math.floor(Number(raw.period_no)))) : undefined;
  return {
    id,
    institution_id: tenantId,
    date: cleanStr(raw?.date, 32) || getTodayBangladeshIsoDate(),
    day_of_week: cleanStr(raw?.day_of_week, 40) || undefined,
    period_no: periodNo,
    time_range: cleanStr(raw?.time_range, 80) || undefined,
    class_id: cleanStr(raw?.class_id, 80),
    class_name: cleanStr(raw?.class_name, 120),
    section: cleanStr(raw?.section, 40),
    subject_id: cleanStr(raw?.subject_id, 80),
    subject_code: cleanStr(raw?.subject_code, 40) || undefined,
    subject_name: cleanStr(raw?.subject_name, 140),
    teacher_id: cleanStr(raw?.teacher_id, 128),
    teacher_name: cleanStr(raw?.teacher_name, 140),
    classwork: classworkText,
    class_work: classworkText,
    homework: homeworkText,
    home_work: homeworkText,
    reference_page: cleanStr(raw?.reference_page, 160) || undefined,
    submission_date: cleanStr(raw?.submission_date, 32) || undefined,
    teacher_note: teacherNoteText || undefined,
    urgency,
    lesson_topic: cleanStr(raw?.lesson_topic, 500),
    notes: teacherNoteText,
    attachment_url: cleanStr(raw?.attachment_url, 500) || undefined,
    updated_at: new Date().toISOString(),
  };
}

export function registerSettingsDiaryRoutes(app: Express) {
  app.post('/api/settings/daily-diaries', verifyTenantGuard, requireRoles(ACADEMIC_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      if (
        !body.subject_name &&
        !body.classwork &&
        !body.class_work &&
        !body.homework &&
        !body.home_work &&
        !body.lesson_topic
      ) {
        return res.status(400).json({
          success: false,
          error: 'ডাইরীর বিষয় বা পাঠের বিবরণ প্রদান করুন।',
        });
      }
      const cleanEntry = sanitizeDiaryInput(body, tenantId);
      const { updated, result: savedEntry } = await mutateTenantSettingsAtomic<any>(tenantId, (bundle) => {
        const existingDiaries = Array.isArray(bundle.dailyDiaries) ? bundle.dailyDiaries : [];
        const existing = existingDiaries.find((d: any) => d.id === cleanEntry.id);
        const merged = {
          ...(existing || {}),
          ...cleanEntry,
          created_at: existing?.created_at || body.created_at || new Date().toISOString(),
          completed_by_students: existing?.completed_by_students || {},
          signed_by_guardians: existing?.signed_by_guardians || {},
        };
        const nextDiaries = existing
          ? existingDiaries.map((d: any) => (d.id === cleanEntry.id ? merged : d))
          : [merged, ...existingDiaries].slice(0, 1500);
        return {
          next: { dailyDiaries: nextDiaries },
          result: merged,
        };
      });
      const diarySubject = savedEntry?.subject_name || savedEntry?.lesson_topic || 'নতুন পাঠ';
      const diaryClass = savedEntry?.class_name ? ` (${savedEntry.class_name})` : '';
      const diaryPreview = (savedEntry?.home_work || savedEntry?.class_work || savedEntry?.lesson_topic || '').slice(0, 110);
      const diaryTitle = `নতুন দৈনিক ডায়েরি: ${diarySubject}${diaryClass}`;
      const diaryMessage = diaryPreview
        ? `${diaryPreview}${diaryPreview.length >= 110 ? '...' : ''}`
        : `${savedEntry?.teacher_name || 'শিক্ষক'} আজকের ডায়েরি ও বাড়ির কাজ যুক্ত করেছেন।`;
      const diaryMeta = {
        date: savedEntry?.date,
        class_id: savedEntry?.class_id || undefined,
        class_name: savedEntry?.class_name || undefined,
        section: savedEntry?.section || undefined,
        method: 'Daily Diary',
        action_view: 'student_portal',
      };

      const targetClassId = String(savedEntry?.class_id || '').trim().toLowerCase();
      const targetClassName = String(savedEntry?.class_name || '').trim().toLowerCase();
      const targetSection = String(savedEntry?.section || '').trim().toLowerCase();

      if (targetClassId || targetClassName) {
        try {
          const allStudents = await getStudents(tenantId);
          const matchedStudents = (allStudents || []).filter((s: any) => {
            const payload = s?.metaPayload && typeof s.metaPayload === 'object' ? s.metaPayload : {};
            const stStatus = String(s?.status || payload?.status || 'active').toLowerCase();
            if (stStatus === 'inactive' || stStatus === 'left' || stStatus === 'deleted') return false;

            const sClassId = String(s?.class_id || payload?.class_id || '').trim().toLowerCase();
            const sClassName = String(s?.class_name || payload?.class_name || '').trim().toLowerCase();
            const sSection = String(s?.section || payload?.section || '').trim().toLowerCase();

            const classMatches =
              (targetClassId && sClassId && sClassId === targetClassId) ||
              (targetClassName && sClassName && sClassName === targetClassName);
            if (!classMatches) return false;
            if (targetSection && sSection && sSection !== targetSection) return false;
            return true;
          });

          const notifiedIds = new Set<string>();
          matchedStudents.forEach((std: any) => {
            const payload = std?.metaPayload && typeof std.metaPayload === 'object' ? std.metaPayload : {};
            const studentCode = String(std?.student_id || payload?.student_id || '').trim();
            const internalId = String(std?.id || '').trim();
            if (studentCode) notifiedIds.add(studentCode);
            if (internalId) notifiedIds.add(internalId);
          });

          if (notifiedIds.size > 0) {
            createServerPortalNotification(tenantId, {
              institution_id: tenantId,
              target_portal: 'student_guardian',
              recipient_ids: Array.from(notifiedIds).slice(0, 500),
              title: diaryTitle,
              message: diaryMessage,
              category: 'diary',
              type: 'notice',
              meta: diaryMeta,
            });
          }
        } catch {
          // Do not broadcast a class-specific diary to unrelated classes on lookup failure
        }
      } else {
        createServerPortalNotification(tenantId, {
          institution_id: tenantId,
          target_portal: 'student_guardian',
          title: diaryTitle,
          message: diaryMessage,
          category: 'diary',
          type: 'notice',
          meta: diaryMeta,
        });
      }

      res.status(201).json({
        success: true,
        data: {
          entry: savedEntry,
          dailyDiaries: updated.dailyDiaries || [],
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'Failed to create daily diary') });
    }
  });

  app.put('/api/settings/daily-diaries/:id', verifyTenantGuard, requireRoles(ACADEMIC_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const diaryId = String(req.params.id || '').trim();
      if (!diaryId) {
        return res.status(400).json({ success: false, error: 'Diary ID is required' });
      }
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      let found = false;
      const { updated, result: savedEntry } = await mutateTenantSettingsAtomic<any>(tenantId, (bundle) => {
        const existingDiaries = Array.isArray(bundle.dailyDiaries) ? bundle.dailyDiaries : [];
        let updatedItem: any = null;
        const nextDiaries = existingDiaries.map((d: any) => {
          if (d.id !== diaryId) return d;
          found = true;
          const sanitized = sanitizeDiaryInput({ ...d, ...body }, tenantId, diaryId);
          // Strictly preserve concurrent student homework completions & guardian signatures
          updatedItem = {
            ...d,
            ...sanitized,
            completed_by_students: d.completed_by_students || {},
            signed_by_guardians: d.signed_by_guardians || {},
          };
          return updatedItem;
        });
        return {
          next: found ? { dailyDiaries: nextDiaries } : {},
          result: updatedItem,
        };
      });
      if (!found) {
        return res.status(404).json({ success: false, error: 'ডাইরী এন্ট্রি পাওয়া যায়নি।' });
      }
      res.json({
        success: true,
        data: {
          entry: savedEntry,
          dailyDiaries: updated.dailyDiaries || [],
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'Failed to update daily diary') });
    }
  });

  app.delete('/api/settings/daily-diaries/:id', verifyTenantGuard, requireRoles(ACADEMIC_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const diaryId = String(req.params.id || '').trim();
      if (!diaryId) {
        return res.status(400).json({ success: false, error: 'Diary ID is required' });
      }
      const { updated } = await mutateTenantSettingsAtomic(tenantId, (bundle) => {
        const existingDiaries = Array.isArray(bundle.dailyDiaries) ? bundle.dailyDiaries : [];
        return {
          next: {
            dailyDiaries: existingDiaries.filter((d: any) => d.id !== diaryId),
          },
        };
      });
      res.json({
        success: true,
        data: {
          dailyDiaries: updated.dailyDiaries || [],
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'Failed to delete daily diary') });
    }
  });

  app.patch('/api/settings/diary-interaction', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const callerRole = String(req.user?.role || '');
      const callerRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
        ? (req.user as any).roles.map((r: any) => String(r))
        : callerRole
        ? [callerRole]
        : [];
      const callerUid = String(req.user?.uid || '');
      const isStaffCaller = Boolean(
        req.user?.is_super_admin ||
          callerRoles.includes('super_admin') ||
          callerRoles.some((r) => ACADEMIC_WRITE_ROLES.includes(r))
      );
      const { diaryId, classId, date, studentId, action, is_completed, remarks } = req.body || {};
      const studentKey = studentId ? String(studentId).trim() : callerUid.trim();
      const allowedClassIds = new Set<string>();
      let callerAllowedIds = new Set<string>();

      if (!isStaffCaller) {
        const isGuardianCaller = callerRoles.includes('guardian');
        const isStudentCaller = callerRoles.includes('student');
        if (!isStudentCaller && !isGuardianCaller) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: Unauthorized role for diary interaction',
          });
        }
        if (isStudentCaller && !isGuardianCaller && action !== 'homework') {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: Students can only update homework completion status',
          });
        }
        callerAllowedIds = await resolveCallerStudentIds(
          tenantId,
          callerUid,
          resolveEffectiveLearnerRole(req.user)
        );
        if (!studentKey || !callerAllowedIds.has(studentKey)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: You can only update diary entries for your own student profile',
          });
        }
        try {
          const tenantStudents = await getStudents(tenantId);
          // Bind allowedClassIds strictly to the target student matching studentKey (never merge siblings' classes)
          for (const s of tenantStudents || []) {
            const sid = String(s.id || '');
            const metaId = String(s.metaPayload?.id || '');
            const scode = String(s.student_id || s.studentId || s.metaPayload?.student_id || '');
            if (sid === studentKey || (metaId && metaId === studentKey) || scode === studentKey) {
              const cid = String(s.class_id || s.classId || s.metaPayload?.class_id || '');
              if (cid) allowedClassIds.add(cid);
            }
          }
          if (allowedClassIds.size === 0) {
            return res.status(403).json({
              success: false,
              error: 'Forbidden: সংশ্লিষ্ট শিক্ষার্থীর শ্রেণি তথ্য যাচাই করা যায়নি।',
            });
          }
        } catch {
          return res.status(500).json({
            success: false,
            error: 'শিক্ষার্থীর শ্রেণি তথ্য যাচাই করা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।',
          });
        }
      }

      const { updated } = await mutateTenantSettingsAtomic(tenantId, (bundle) => {
        const existingDiaries = Array.isArray(bundle.dailyDiaries) ? bundle.dailyDiaries : [];
        const nowIso = new Date().toISOString();

        const nextDiaries = existingDiaries.map((d: any) => {
          if (!isStaffCaller && allowedClassIds.size > 0 && d.class_id && !allowedClassIds.has(String(d.class_id))) {
            return d;
          }
          if (action === 'homework' && d.id === diaryId) {
            const completedFlag = Boolean(is_completed);
            const nextCompletedBy = studentKey
              ? {
                  ...(d.completed_by_students || {}),
                  [studentKey]: {
                    is_completed: completedFlag,
                    completed_at: completedFlag ? nowIso : undefined,
                  },
                }
              : d.completed_by_students;
            return {
              ...d,
              ...(isStaffCaller && !studentId
                ? {
                    is_completed: completedFlag,
                    completed_at: completedFlag ? nowIso : undefined,
                  }
                : {}),
              completed_by_students: nextCompletedBy,
            };
          }
          if (action === 'sign' && d.id === diaryId) {
            const cleanRemarks =
              (typeof remarks === 'string' && remarks.trim().slice(0, 500)) ||
              d.guardian_remarks ||
              'অভিভাবক কর্তৃক যাচাইকৃত ও স্বাক্ষরিত।';
            const nextSignedBy = studentKey
              ? {
                  ...(d.signed_by_guardians || {}),
                  [studentKey]: {
                    guardian_signed: true,
                    guardian_signed_at: nowIso,
                    guardian_remarks: cleanRemarks,
                  },
                }
              : d.signed_by_guardians;
            return {
              ...d,
              ...(isStaffCaller && !studentId
                ? {
                    guardian_signed: true,
                    guardian_signed_at: nowIso,
                    guardian_remarks: cleanRemarks,
                  }
                : {}),
              signed_by_guardians: nextSignedBy,
            };
          }
          if (action === 'batch_sign' && d.class_id === classId && d.date === date) {
            const cleanRemarks =
              (typeof remarks === 'string' && remarks.trim().slice(0, 500)) ||
              d.guardian_remarks ||
              'অভিভাবক কর্তৃক আজকের সকল পাঠ যাচাইকৃত।';
            const nextSignedBy = studentKey
              ? {
                  ...(d.signed_by_guardians || {}),
                  [studentKey]: {
                    guardian_signed: true,
                    guardian_signed_at: nowIso,
                    guardian_remarks: cleanRemarks,
                  },
                }
              : d.signed_by_guardians;
            return {
              ...d,
              ...(isStaffCaller && !studentId
                ? {
                    guardian_signed: true,
                    guardian_signed_at: nowIso,
                    guardian_remarks: cleanRemarks,
                  }
                : {}),
              signed_by_guardians: nextSignedBy,
            };
          }
          return d;
        });

        return {
          next: {
            dailyDiaries: nextDiaries,
          },
        };
      });

      const responseDiaries = isStaffCaller
        ? updated.dailyDiaries
        : (updated.dailyDiaries || []).map((diary: any) => {
            const filteredCompleted: Record<string, any> = {};
            if (diary.completed_by_students && typeof diary.completed_by_students === 'object') {
              for (const [k, v] of Object.entries(diary.completed_by_students)) {
                if (callerAllowedIds.has(String(k))) filteredCompleted[k] = v;
              }
            }
            const filteredSigned: Record<string, any> = {};
            if (diary.signed_by_guardians && typeof diary.signed_by_guardians === 'object') {
              for (const [k, v] of Object.entries(diary.signed_by_guardians)) {
                if (callerAllowedIds.has(String(k))) filteredSigned[k] = v;
              }
            }
            return {
              ...diary,
              completed_by_students: filteredCompleted,
              signed_by_guardians: filteredSigned,
            };
          });

      if (!isStaffCaller) {
        const allDiaries = updated.dailyDiaries || [];
        const matchedDiaries =
          action === 'batch_sign'
            ? allDiaries.filter(
                (d: any) =>
                  d.class_id === classId &&
                  d.date === date &&
                  (allowedClassIds.size === 0 || !d.class_id || allowedClassIds.has(String(d.class_id)))
              )
            : allDiaries.filter((d: any) => d.id === diaryId);
        const matchedDiary = matchedDiaries[0];
        const teacherIdsTarget = Array.from(
          new Set(
            matchedDiaries
              .map((d: any) => (d?.teacher_id ? String(d.teacher_id).trim() : ''))
              .filter(Boolean)
          )
        );
        const teacherIdTarget = teacherIdsTarget.length === 1 ? teacherIdsTarget[0] : undefined;
        const subjectLabel =
          action === 'batch_sign'
            ? `${matchedDiaries.length || 1}টি পাঠ (${date || ''})`
            : matchedDiary?.subject_name || matchedDiary?.lesson_topic || 'দৈনিক ডায়েরি';
        const actorName = String(req.user?.name || studentKey || 'শিক্ষার্থী');
        if (action === 'homework' && Boolean(is_completed)) {
          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'teacher',
            ...(teacherIdTarget ? { recipient_id: teacherIdTarget } : {}),
            title: `ডায়েরি পড়া সম্পন্ন: ${subjectLabel}`,
            message: `${actorName} (${studentKey}) "${subjectLabel}" বিষয়ের বাড়ির কাজ সম্পন্ন (✓) করেছেন।`,
            category: 'diary',
            type: 'system',
            meta: { method: 'Diary Completion', action_view: 'teacher_portal' },
          });
        } else if (action === 'sign' || action === 'batch_sign') {
          const notifTarget =
            teacherIdsTarget.length > 1
              ? { recipient_ids: teacherIdsTarget }
              : teacherIdTarget
              ? { recipient_id: teacherIdTarget }
              : {};
          createServerPortalNotification(tenantId, {
            institution_id: tenantId,
            target_portal: 'teacher',
            ...notifTarget,
            title: `অভিভাবক ডায়েরি স্বাক্ষর (${subjectLabel})`,
            message: `${actorName}-এর অভিভাবক দৈনিক ডায়েরি যাচাই ও স্বাক্ষর করেছেন।`,
            category: 'diary',
            type: 'system',
            meta: { method: 'Guardian Sign', action_view: 'teacher_portal' },
          });
        }
      }

      res.json({
        success: true,
        data: {
          dailyDiaries: responseDiaries,
          updated_at: updated.updated_at,
        },
      });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'Failed to update diary interaction') });
    }
  });
}
