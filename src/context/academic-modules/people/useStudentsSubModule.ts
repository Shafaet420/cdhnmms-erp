import { useState, useEffect } from 'react';
import { Student, Guardian } from '../../../types';
import { safeStorage, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { initialStudents, initialGuardians } from '../../../mock/initialData';
import { normalizeStudent } from '../normalizers';
import { canDeleteTarget } from '../../../utils/deletePermissions';
import { generateRandom6DigitPin } from '../../../utils/securityCrypto';
import { generateDynamicStudentId } from '../../../utils/studentIdGenerator';
import { isDemoSeedEnabled } from '../../../utils/seedPolicy';
import {
  DELETED_STUDENT_IDS_KEY,
  UsePeopleAcademicParams,
  readDeletedSet,
  markDeletedIds,
  sanitizeStudentsForStorage,
} from './peopleStorageHelpers';

export function useStudentsSubModule({
  currentInstId,
  institution,
  isOnline,
  currentUserDetails,
  currentUserRole,
  currentUserRoles,
  checkTenantAccess,
  showToast,
  addAuditLog,
  sendSMSNotification,
  addPortalNotification,
  resetUserPassword,
  moveToRecycleBin,
  setOfflineSyncQueue,
}: UsePeopleAcademicParams) {
  const [students, setStudents] = useState<Student[]>(() => {
    const allowSeed = isDemoSeedEnabled();
    const deletedStudentIds = readDeletedSet(DELETED_STUDENT_IDS_KEY);
    const saved = safeStorage.getItem('cdhnms_students');
    let parsed: any[] = [];
    if (saved) {
      try {
        parsed = JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse cdhnms_students:', e);
      }
    }
    if (!saved || !Array.isArray(parsed)) {
      parsed = allowSeed
        ? initialStudents.filter(
            (s) => !deletedStudentIds.has(s.id) && !deletedStudentIds.has(s.student_id)
          )
        : [];
    }
    const seedById = new Map<string, Student>(
      allowSeed ? initialStudents.map((s) => [s.id, s]) : []
    );
    const unique: Student[] = [];
    const seen = new Set<string>();
    for (const item of parsed) {
      let normalized = normalizeStudent(item);
      const canonicalSeed = seedById.get(normalized.id);
      if (
        canonicalSeed &&
        canonicalSeed.legacy_student_id &&
        normalized.student_id === canonicalSeed.legacy_student_id
      ) {
        normalized = {
          ...normalized,
          student_id: canonicalSeed.student_id,
          legacy_student_id: canonicalSeed.legacy_student_id,
          qr_token: canonicalSeed.qr_token,
        };
      }
      if (!seen.has(normalized.id)) {
        seen.add(normalized.id);
        unique.push(normalized);
      } else {
        unique.push({
          ...normalized,
          id: normalized.id + '-' + Math.random().toString(36).substring(2, 9),
        });
      }
    }
    const savedInsts = new Set(unique.map((s) => s.institution_id || 'inst-001'));
    if (allowSeed && Array.isArray(initialStudents)) {
      for (const initStd of initialStudents) {
        const normalizedInit = normalizeStudent(initStd);
        if (
          !savedInsts.has(normalizedInit.institution_id || 'inst-001') &&
          !deletedStudentIds.has(normalizedInit.id) &&
          !deletedStudentIds.has(normalizedInit.student_id)
        ) {
          seen.add(normalizedInit.id);
          unique.push(normalizedInit);
        }
      }
    }
    return unique;
  });

  const [guardians, setGuardians] = useState<Guardian[]>(() => {
    const allowSeed = isDemoSeedEnabled();
    const parsed: Guardian[] = safeStorage.getJSON(
      'cdhnms_guardians',
      allowSeed ? initialGuardians : []
    );
    if (!allowSeed) {
      return Array.isArray(parsed) ? parsed : [];
    }
    const map = new Map<string, Guardian>();
    for (const g of initialGuardians) {
      map.set(g.id, g);
    }
    for (const g of parsed || []) {
      if (map.has(g.id)) {
        map.set(g.id, { ...map.get(g.id)!, ...g });
      } else {
        map.set(g.id, g);
      }
    }
    return Array.from(map.values());
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_students', JSON.stringify(sanitizeStudentsForStorage(students)));
  }, [students]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_guardians', JSON.stringify(guardians));
  }, [guardians]);

  const addStudent = async (
    data: Omit<Student, 'id' | 'student_id' | 'qr_token' | 'created_at' | 'updated_at'> | any
  ): Promise<any> => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const tenantStudents = students.filter((s) => (s.institution_id || 'inst-001') === targetInst);
    const hasExplicitStudentId = Boolean(String(data.student_id || '').trim());
    const student_id = hasExplicitStudentId
      ? String(data.student_id).trim()
      : generateDynamicStudentId({
          existingStudents: tenantStudents,
          tenantId: targetInst,
          sessionOrYear: data.session_id || institution?.current_session,
        });
    const qr_token =
      data.qr_token ||
      `QR-VERIFY-${student_id}-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

    const cleanGuardianMobile = String(data.guardian_mobile || data.mobile || '').trim();
    const matchedGuardian = cleanGuardianMobile
      ? guardians.find(
          (g) =>
            (g.institution_id || 'inst-001') === targetInst &&
            String(g.mobile || '').trim() === cleanGuardianMobile
        )
      : undefined;

    let resolvedGuardianId = data.guardian_id || matchedGuardian?.id;
    let newlyCreatedGuardian: Guardian | null = null;
    if (!resolvedGuardianId) {
      resolvedGuardianId = `grd-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      newlyCreatedGuardian = {
        id: resolvedGuardianId,
        institution_id: targetInst,
        father_name_bn: data.father_name || 'অভিভাবক',
        father_name_en: data.father_name || 'Guardian',
        mother_name_bn: data.mother_name || '',
        mother_name_en: data.mother_name || '',
        occupation: 'অভিভাবক',
        annual_income: '',
        mobile: cleanGuardianMobile,
        nid: '',
        relationship: 'Father',
        address: data.present_address || '',
        emergency_contact: cleanGuardianMobile,
      };
    }

    const { _auto_roll, _skip_sms: skipSms, ...cleanStudentData } = data;
    const rawCreatePhoto = String(cleanStudentData.photo_url || '').trim();
    const safeCreatePhoto = rawCreatePhoto.toLowerCase().startsWith('data:image/svg')
      ? ''
      : cleanStudentData.photo_url;
    const newStudent: Student = {
      ...cleanStudentData,
      photo_url: safeCreatePhoto,
      id: cleanStudentData.id || `std-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      institution_id: targetInst,
      student_id,
      guardian_id: resolvedGuardianId,
      qr_token,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    let finalStudent: Student = newStudent;
    let syncedToServer = false;

    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          '/api/students',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...newStudent,
              student_id: hasExplicitStudentId ? newStudent.student_id : undefined,
              name_bn: newStudent.name_bn,
              name_en: newStudent.name_en,
              mobile: newStudent.mobile,
              email: newStudent.email,
              _auto_roll: Boolean(_auto_roll),
            }),
          },
          newStudent.institution_id
        );
        if (res.ok) {
          const json = await res.json();
          if (json?.data) {
            const srv = json.data;
            finalStudent = {
              ...newStudent,
              student_id: srv.student_id || srv.studentId || newStudent.student_id,
              roll_no: srv.roll_no || srv.metaPayload?.roll_no || newStudent.roll_no,
              qr_token: srv.qr_token || srv.metaPayload?.qr_token || newStudent.qr_token,
            };
          }
          syncedToServer = true;
        } else if (res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'শিক্ষার্থী সংরক্ষণ অনুমোদিত হয়নি।', 'error');
          return null;
        }
      } catch (err) {
        console.warn('Server student creation failed, queueing offline fallback:', err);
      }
    }

    if (!syncedToServer && setOfflineSyncQueue) {
      setOfflineSyncQueue((prev) => [
        {
          id: `q-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
          entity_type: 'student',
          action: 'CREATE',
          summary_bn: `নতুন শিক্ষার্থী: ${finalStudent.name_bn} (${finalStudent.student_id})`,
          payload: { ...finalStudent, _auto_roll: Boolean(_auto_roll) },
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    }

    if (newlyCreatedGuardian) {
      setGuardians((prev) => [newlyCreatedGuardian!, ...prev]);
    }

    setStudents((prev) => {
      const next = [finalStudent, ...prev];
      safeStorage.setItem('cdhnms_students', JSON.stringify(sanitizeStudentsForStorage(next)));
      return next;
    });

    addAuditLog(
      'CREATE',
      'STUDENT_MANAGEMENT',
      finalStudent.student_id,
      `নতুন শিক্ষার্থী ${finalStudent.name_bn} সফলভাবে নিবন্ধিত হয়েছে। আইডি: ${finalStudent.student_id}, রোল: ${finalStudent.roll_no} (পাসওয়ার্ড নিরাপদে হ্যাশকৃত)`
    );

    const defaultPassword = (data.password || generateRandom6DigitPin()).trim();
    void resetUserPassword(finalStudent.id, defaultPassword, {
      silent: true,
      institutionId: finalStudent.institution_id || currentInstId,
      displayId: finalStudent.student_id,
      email: finalStudent.email,
    });

    const targetMobile = finalStudent.guardian_mobile || finalStudent.mobile;
    const targetInstForSms = finalStudent.institution_id || currentInstId;
    const instShort = String(institution?.name_bn || institution?.name_en || 'আমাদের শিক্ষাপ্রতিষ্ঠান')
      .trim()
      .slice(0, 36);
    const stdShort = String(finalStudent.name_bn || 'শিক্ষার্থী').trim().slice(0, 28);

    let smsStatusNote = skipSms
      ? 'ব্যবহারকারীর অনুরোধে কনফার্মেশন SMS বন্ধ রাখা হয়েছে।'
      : 'অফলাইন মোডে থাকায় SMS পাঠানো হয়নি।';
    if (!skipSms && online && targetMobile) {
      const smsOutcome = await Promise.resolve(
        sendSMSNotification(
          targetMobile,
          finalStudent.name_bn,
          'Admission',
          `${instShort}: অভিনন্দন! ${stdShort} ভর্তি সম্পন্ন। রোল: ${finalStudent.roll_no}, আইডি: ${finalStudent.student_id}। পিন অফিস থেকে নিন।`,
          { institution_id: targetInstForSms, silent: true }
        )
      ).catch(() => null);
      if (smsOutcome && smsOutcome.success) {
        smsStatusNote =
          smsOutcome.mode === 'central_sandbox'
            ? 'অভিভাবকের নম্বরে ভর্তি SMS প্রেরিত (স্যান্ডবক্স মোড)।'
            : 'অভিভাবকের নম্বরে ভর্তি কনফার্মেশন SMS সফলভাবে পাঠানো হয়েছে।';
      } else {
        smsStatusNote = 'SMS সার্ভিস বন্ধ বা ব্যালেন্স শূন্য থাকায় কনফার্মেশন SMS পাঠানো যায়নি।';
      }
    } else if (!skipSms && !targetMobile) {
      smsStatusNote = 'মোবাইল নম্বর না থাকায় SMS পাঠানো হয়নি।';
    }

    addPortalNotification({
      target_portal: 'admin',
      title: 'শিক্ষার্থী অটো ইউজার সক্রিয়',
      message: `নতুন শিক্ষার্থী ${finalStudent.name_bn} (আইডি: ${finalStudent.student_id}, রোল: ${finalStudent.roll_no})-এর অ্যাকাউন্ট সক্রিয় হয়েছে। ${smsStatusNote}`,
      type: 'system',
    });

    showToast(
      syncedToServer
        ? `শিক্ষার্থী ${finalStudent.name_bn} যুক্ত হয়েছে। আইডি: ${finalStudent.student_id} • ৬-অঙ্কের পিন: ${defaultPassword}`
        : `অফলাইন মোডে শিক্ষার্থী ${finalStudent.name_bn} ডিভাইসে সংরক্ষিত হয়েছে (পিন: ${defaultPassword})।`,
      syncedToServer ? 'success' : 'info'
    );
    return finalStudent;
  };

  const updateStudent = async (id: string, updated: Partial<Student>): Promise<boolean> => {
    const target = students.find((s) => s.id === id);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const updatedStd = { ...target, ...updated, updated_at: new Date().toISOString() };
    const apiPayload: Record<string, any> = {
      ...updated,
      institution_id: updatedStd.institution_id || currentInstId,
    };
    if (
      apiPayload.photo_url !== undefined &&
      (apiPayload.photo_url === target.photo_url ||
        String(apiPayload.photo_url).trim().toLowerCase().startsWith('data:image/svg'))
    ) {
      delete apiPayload.photo_url;
    }
    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);

    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          `/api/students/${encodeURIComponent(id)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(apiPayload),
          },
          updatedStd.institution_id || currentInstId
        );
        if (!res.ok && res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'শিক্ষার্থীর তথ্য আপডেট অনুমোদিত হয়নি।', 'error');
          return false;
        }
      } catch (err) {
        console.warn('API sync fallback on updateStudent:', err);
        if (setOfflineSyncQueue) {
          setOfflineSyncQueue((prev) => [
            {
              id: `q-std-upd-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
              entity_type: 'student',
              action: 'UPDATE',
              summary_bn: `শিক্ষার্থী আপডেট: ${updatedStd.name_bn} (${updatedStd.student_id})`,
              payload: updatedStd,
              created_at: new Date().toISOString(),
              synced: false,
              retry_count: 0,
            },
            ...prev,
          ]);
        }
      }
    } else if (setOfflineSyncQueue) {
      setOfflineSyncQueue((prev) => [
        {
          id: `q-std-upd-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          entity_type: 'student',
          action: 'UPDATE',
          summary_bn: `শিক্ষার্থী আপডেট: ${updatedStd.name_bn} (${updatedStd.student_id})`,
          payload: updatedStd,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    }

    setStudents((prev) =>
      prev.map((std) => (std.id === id ? { ...std, ...updated, updated_at: updatedStd.updated_at } : std))
    );
    addAuditLog(
      'UPDATE',
      'STUDENT_MANAGEMENT',
      target.student_id,
      `শিক্ষার্থী ${target.name_bn} এর তথ্য আপডেট করা হয়েছে।`
    );
    showToast('শিক্ষার্থীর তথ্য আপডেট হয়েছে।', 'success');
    return true;
  };

  const issueStudentTC = async (
    id: string,
    payload: { reason: string; unpaidDueAmount: number; acknowledgedDues: boolean }
  ): Promise<boolean> => {
    const target = students.find((s) => s.id === id || s.student_id === id);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'ছাড়পত্র (TC) ইস্যু')) return false;

    const cleanReason = (payload.reason || '').trim() || 'অভিভাবকের আবেদনক্রমে';
    const unpaidAmount = Math.max(0, Number(payload.unpaidDueAmount) || 0);
    if (unpaidAmount > 0 && !payload.acknowledgedDues) {
      showToast('বকেয়া ফি থাকা অবস্থায় ছাড়পত্র ইস্যু করতে বকেয়া নিশ্চিতকরণ চেকবক্সে টিক দিন।', 'warning');
      return false;
    }

    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          `/api/students/${encodeURIComponent(target.id)}/issue-tc`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tc_reason: cleanReason,
              unpaid_dues: unpaidAmount,
              acknowledge_unpaid_dues: payload.acknowledgedDues,
            }),
          },
          target.institution_id || currentInstId
        );
        if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'ছাড়পত্র (TC) ইস্যু সম্পন্ন করা যায়নি।', 'error');
          return false;
        }
      } catch (err) {
        console.warn('Server TC endpoint unreachable, falling back to local state update:', err);
      }
    }

    const nowIso = new Date().toISOString();
    setStudents((prev) =>
      prev.map((std) =>
        std.id === target.id
          ? {
              ...std,
              status: 'transferred',
              updated_at: nowIso,
            }
          : std
      )
    );

    const duesNote =
      unpaidAmount > 0
        ? `বকেয়া ৳${unpaidAmount.toLocaleString('bn-BD')} (বকেয়া উল্লেখসহ অনুমোদিত)`
        : 'কোনো বকেয়া নেই';

    addAuditLog(
      'TC_ISSUED',
      'STUDENT_MANAGEMENT',
      target.student_id,
      `ছাড়পত্র (TC) ইস্যু: ${target.name_bn} (${target.student_id}) · কারণ: ${cleanReason} · ${duesNote}`
    );
    return true;
  };

  const deleteStudent = async (id: string, reason?: string): Promise<boolean> => {
    const target = students.find((s) => s.id === id || s.student_id === id);
    if (!target) return false;

    const permission = canDeleteTarget(
      {
        currentUserDetails,
        currentUserRole,
        currentUserRoles,
        activeInstitutionId: currentInstId,
      },
      {
        id: target.id,
        student_id: target.student_id,
        email: target.email,
        role: 'student',
        institution_id: target.institution_id || currentInstId,
        type: 'student',
      }
    );
    if (!permission.allowed) {
      showToast(permission.reason || 'শিক্ষার্থী মুছে ফেলার অনুমতি আপনার নেই।', 'error');
      return false;
    }
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return false;
    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);

    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          `/api/students/${encodeURIComponent(target.id)}`,
          { method: 'DELETE' },
          target.institution_id || currentInstId
        );
        if (!res.ok && res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'শিক্ষার্থী মুছে ফেলার অনুমতি নেই।', 'error');
          return false;
        }
      } catch (err) {
        console.warn('API sync fallback on deleteStudent:', err);
      }
    }

    markDeletedIds(DELETED_STUDENT_IDS_KEY, [target.id, target.student_id]);
    setStudents((prev) => {
      const next = prev.filter((std) => std.id !== target.id && std.student_id !== target.student_id);
      safeStorage.setItem('cdhnms_students', JSON.stringify(sanitizeStudentsForStorage(next)));
      return next;
    });
    moveToRecycleBin({
      item_type: 'student',
      item_id: target.id,
      item_name: target.name_bn || 'শিক্ষার্থী',
      item_subtext: `${target.class_id || ''} | রোল: ${target.roll_no || ''} | আইডি: ${target.student_id}`,
      item_data: target,
      institution_id: target.institution_id,
      reason: reason?.trim() || 'শিক্ষার্থী তালিকা থেকে মোছা হয়েছে',
    });
    return true;
  };

  return {
    students,
    setStudents,
    guardians,
    setGuardians,
    addStudent,
    updateStudent,
    issueStudentTC,
    deleteStudent,
  };
}
