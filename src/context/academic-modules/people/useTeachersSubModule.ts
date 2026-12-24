import { useState, useEffect } from 'react';
import { Teacher, Institution } from '../../../types';
import { safeStorage, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { initialTeachers } from '../../../mock/initialData';
import { resolveInstCode } from '../normalizers';
import { generateDynamicTeacherId } from '../../../utils/studentIdGenerator';
import { isDemoSeedEnabled } from '../../../utils/seedPolicy';
import {
  demotePrincipalRole,
  findExistingPrincipalInTenant,
  findLinkedPrincipalTeacher,
  hasExplicitPrincipalRole,
  isHeadTeacherDesignation,
} from '../../../utils/principalSyncHelpers';
import { canDeleteTarget } from '../../../utils/deletePermissions';
import { generateRandom6DigitPin } from '../../../utils/securityCrypto';
import {
  DELETED_TEACHER_IDS_KEY,
  UsePeopleAcademicParams,
  readDeletedSet,
  markDeletedIds,
} from './peopleStorageHelpers';

export function useTeachersSubModule({
  currentInstId,
  institution,
  updateInstitutionConfig,
  isTenantHydrated = false,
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
  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    const allowSeed = isDemoSeedEnabled();
    const saved = safeStorage.getItem('cdhnms_teachers');
    let parsed: any[] = [];
    try {
      parsed = saved ? JSON.parse(saved) : allowSeed ? initialTeachers : [];
    } catch {
      parsed = allowSeed ? initialTeachers : [];
    }
    const unique: Teacher[] = [];
    const seen = new Set<string>();

    for (const item of parsed) {
      const initMatch = initialTeachers.find(
        (it) =>
          it.id === item.id ||
          it.teacher_id === item.teacher_id ||
          (it.legacy_teacher_id && it.legacy_teacher_id === item.teacher_id)
      );
      const shouldUpgradeSeedId = Boolean(
        initMatch?.legacy_teacher_id && item.teacher_id === initMatch.legacy_teacher_id
      );
      const resolvedInstId = resolveInstCode(
        item.institution_id || item.institutionId || initMatch?.institution_id || 'inst-001'
      );
      const isNonMadrasa = ['inst-003', 'inst-004', 'inst-005'].includes(resolvedInstId);
      const sanitized: Teacher = {
        ...(initMatch || {}),
        ...item,
        ...(shouldUpgradeSeedId && initMatch
          ? {
              teacher_id: initMatch.teacher_id,
              legacy_teacher_id: initMatch.legacy_teacher_id,
              qr_token: initMatch.qr_token,
            }
          : {}),
        name_bn:
          item.name_bn || item.name || item.fullNameBn || initMatch?.name_bn || 'সম্মানিত শিক্ষক',
        name_en: item.name_en || item.fullNameEn || initMatch?.name_en || 'Faculty Member',
        designation:
          item.designation ||
          item.designation_bn ||
          initMatch?.designation ||
          (isNonMadrasa ? 'সহকারী শিক্ষক' : 'সহকারী শিক্ষক / উস্তাদ'),
        qualification:
          item.qualification ||
          item.educational_qualification ||
          initMatch?.qualification ||
          (isNonMadrasa ? 'এম.এ / এম.এসসি (স্নাতকোত্তর)' : 'দাওরায়ে হাদিস / কামিল (মাস্টার্স সমমান)'),
        department:
          item.department ||
          initMatch?.department ||
          (isNonMadrasa ? 'সাধারণ শিক্ষা বিভাগ' : 'নূরানী ও ইসলামিক স্টাডিজ'),
        institution_id: resolvedInstId,
        gender: String(item.gender ?? initMatch?.gender ?? 'Male').toLowerCase() === 'female' ? 'Female' : 'Male',
        photo_url: typeof item.photo_url === 'string' ? item.photo_url : (initMatch?.photo_url ?? ''),
        status: (['active', 'inactive', 'leave', 'resigned'].includes(String(item.status || '').toLowerCase())
          ? String(item.status).toLowerCase()
          : 'active') as Teacher['status'],
      };
      if (!seen.has(sanitized.id)) {
        seen.add(sanitized.id);
        unique.push(sanitized);
      }
    }

    const deletedTeacherIds = readDeletedSet(DELETED_TEACHER_IDS_KEY);
    const savedTeacherInsts = new Set(unique.map((t) => t.institution_id || 'inst-001'));
    if (allowSeed && Array.isArray(initialTeachers)) {
      for (const initT of initialTeachers) {
        const initInst = resolveInstCode(initT.institution_id || 'inst-001');
        if (
          !savedTeacherInsts.has(initInst) &&
          !deletedTeacherIds.has(initT.id) &&
          !deletedTeacherIds.has(initT.teacher_id)
        ) {
          unique.push({
            ...initT,
            institution_id: initInst,
          });
        }
      }
    }

    return unique;
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_teachers', JSON.stringify(teachers));
  }, [teachers]);

  // Keep the linked head teacher aligned with institution settings (Settings-First)
  useEffect(() => {
    if (!isTenantHydrated) return;
    const targetInstId = institution?.id || currentInstId || 'inst-001';
    const principalName = institution?.principal_name?.trim();
    if (!principalName) return;

    const effectiveRoles = [
      ...(Array.isArray(currentUserRoles) ? currentUserRoles : []),
      ...(currentUserRole ? [currentUserRole] : []),
    ];
    const canPersistPrincipalSync = effectiveRoles.some((r) =>
      ['super_admin', 'institution_admin', 'principal'].includes(String(r))
    );

    setTeachers((prev) => {
      const matched =
        findLinkedPrincipalTeacher(prev, institution, targetInstId) ||
        findExistingPrincipalInTenant(prev, targetInstId);
      if (!matched) return prev;

      const updatedTeachersToSync: Teacher[] = [];
      let changed = false;
      const nextDesignation = institution?.principal_designation?.trim() || matched.designation;
      const nextPhoto = institution?.principal_photo?.trim() || matched.photo_url;
      const existingRoles = Array.isArray(matched.roles) ? matched.roles : [];
      const nextRoles = existingRoles.includes('principal')
        ? existingRoles
        : ['principal', ...existingRoles.filter((r) => r !== 'principal')];

      const next = prev.map((t) => {
        const tInst = t.institution_id || 'inst-001';
        if (tInst !== targetInstId) return t;

        if (t.id === matched.id) {
          const needsUpdate =
            t.name_bn !== principalName ||
            (nextDesignation && t.designation !== nextDesignation) ||
            (nextPhoto && t.photo_url !== nextPhoto) ||
            t.role !== 'principal' ||
            !existingRoles.includes('principal');
          if (needsUpdate) {
            changed = true;
            const syncedTeacher: Teacher = {
              ...t,
              name_bn: principalName,
              designation: nextDesignation,
              photo_url: nextPhoto,
              role: 'principal',
              roles: nextRoles as any,
            };
            updatedTeachersToSync.push(syncedTeacher);
            return syncedTeacher;
          }
          return t;
        }

        if (hasExplicitPrincipalRole(t) || isHeadTeacherDesignation(t.designation)) {
          changed = true;
          const demoted = demotePrincipalRole(t);
          updatedTeachersToSync.push(demoted);
          return demoted;
        }
        return t;
      });

      if (changed) {
        if (canPersistPrincipalSync && updatedTeachersToSync.length > 0) {
          updatedTeachersToSync.forEach((synced) => {
            fetchWithAuthRetry(
              `/api/teachers/${encodeURIComponent(synced.id || synced.teacher_id)}`,
              {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(synced),
              },
              targetInstId
            ).catch(() => {});
          });
        }
        return next;
      }
      return prev;
    });
  }, [
    isTenantHydrated,
    institution?.id,
    institution?.principal_teacher_id,
    institution?.principal_name,
    institution?.principal_designation,
    institution?.principal_photo,
    currentInstId,
    currentUserRole,
    currentUserRoles,
  ]);

  const addTeacher = async (data: Omit<Teacher, 'id' | 'teacher_id' | 'qr_token'> | any): Promise<Teacher | null> => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const tenantTeachers = teachers.filter((t) => (t.institution_id || 'inst-001') === targetInst);
    const hasExplicitTeacherId = Boolean(String(data.teacher_id || '').trim());
    const teacher_id =
      String(data.teacher_id || '').trim() ||
      generateDynamicTeacherId({
        existingTeachers: tenantTeachers,
        tenantId: targetInst,
        sessionOrYear: data.session_id || institution?.current_session,
      });
    const qr_token = data.qr_token || `QR-VERIFY-${teacher_id}`;
    const shouldBePrincipal =
      hasExplicitPrincipalRole(data) ||
      (isHeadTeacherDesignation(data.designation) && !institution?.principal_teacher_id);
    const rawRoles = Array.isArray(data.roles) ? [...data.roles] : [data.role || 'teacher'];
    if (shouldBePrincipal && !rawRoles.includes('principal')) {
      rawRoles.unshift('principal');
    }
    const { _skip_sms: skipSms, ...cleanInputData } = data || {};
    const newTeacher: Teacher = {
      ...cleanInputData,
      id: cleanInputData.id || `tch-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      institution_id: targetInst,
      teacher_id,
      qr_token,
      role: shouldBePrincipal ? 'principal' : cleanInputData.role || 'teacher',
      roles: rawRoles,
    };

    const demotedPrincipals: Teacher[] = [];
    const previousTeachersSnapshot = teachers;
    setTeachers((prev) => {
      const adjustedPrev = shouldBePrincipal
        ? prev.map((t) => {
            if (
              (t.institution_id || 'inst-001') === targetInst &&
              (hasExplicitPrincipalRole(t) || isHeadTeacherDesignation(t.designation))
            ) {
              const demoted = demotePrincipalRole(t);
              demotedPrincipals.push(demoted);
              return demoted;
            }
            return t;
          })
        : prev;
      const next = [newTeacher, ...adjustedPrev];
      safeStorage.setItem('cdhnms_teachers', JSON.stringify(next));
      return next;
    });

    const teacherPayload: Record<string, any> = {
      ...newTeacher,
      name_en: newTeacher.name_en,
      mobile: newTeacher.mobile,
      email: newTeacher.email,
      session_id: cleanInputData.session_id || institution?.current_session,
    };
    if (!hasExplicitTeacherId) {
      delete teacherPayload.teacher_id;
      delete teacherPayload.qr_token;
    }

    const queueCreate = () => {
      if (!setOfflineSyncQueue) return;
      setOfflineSyncQueue((prev) => [
        {
          id: `q-tch-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          entity_type: 'teacher' as any,
          action: 'CREATE',
          summary_bn: `নতুন শিক্ষক: ${newTeacher.name_bn} (${teacher_id})`,
          payload: teacherPayload,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    };

    let finalTeacher: Teacher = newTeacher;
    const onlineTch = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (onlineTch) {
      try {
        const res = await fetchWithAuthRetry(
          '/api/teachers',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(teacherPayload),
          },
          newTeacher.institution_id || currentInstId
        );
        if (!res.ok) {
          if (res.status >= 400 && res.status < 500) {
            setTeachers(previousTeachersSnapshot);
            safeStorage.setItem('cdhnms_teachers', JSON.stringify(previousTeachersSnapshot));
            const errJson = await res.json().catch(() => null);
            showToast(errJson?.error || 'শিক্ষক সংরক্ষণ অনুমোদিত হয়নি।', 'error');
            return null;
          }
          queueCreate();
        } else {
          const savedJson = await res.json().catch(() => null);
          const savedData = savedJson?.data;
          const serverTeacherId = String(
            savedData?.teacher_id || savedData?.teacherId || savedData?.metaPayload?.teacher_id || ''
          ).trim();
          const serverQr = String(
            savedData?.qr_token ||
              savedData?.metaPayload?.qr_token ||
              (serverTeacherId ? `QR-VERIFY-${serverTeacherId}` : '')
          ).trim();
          if (serverTeacherId && serverTeacherId !== finalTeacher.teacher_id) {
            finalTeacher = {
              ...finalTeacher,
              teacher_id: serverTeacherId,
              qr_token: serverQr || `QR-VERIFY-${serverTeacherId}`,
            };
            setTeachers((prev) => {
              const synced = prev.map((t) => (t.id === finalTeacher.id ? finalTeacher : t));
              safeStorage.setItem('cdhnms_teachers', JSON.stringify(synced));
              return synced;
            });
          }
        }
      } catch {
        queueCreate();
      }
    } else {
      queueCreate();
    }

    const finalTeacherId = finalTeacher.teacher_id;

    if (shouldBePrincipal && demotedPrincipals.length > 0) {
      demotedPrincipals.forEach((demoted) => {
        fetchWithAuthRetry(
          `/api/teachers/${encodeURIComponent(demoted.id || demoted.teacher_id)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              role: demoted.role,
              roles: demoted.roles,
              designation: demoted.designation,
            }),
          },
          targetInst
        ).catch(() => {});
      });
    }

    if (shouldBePrincipal && updateInstitutionConfig && targetInst === (institution?.id || currentInstId)) {
      const nextInstPatch: Partial<Institution> = {
        principal_teacher_id: finalTeacher.id,
        principal_name: finalTeacher.name_bn,
        principal_designation: finalTeacher.designation || institution?.principal_designation,
        ...(finalTeacher.photo_url ? { principal_photo: finalTeacher.photo_url } : {}),
      };
      void updateInstitutionConfig(nextInstPatch);
    }

    addAuditLog(
      'CREATE',
      'TEACHER_MANAGEMENT',
      finalTeacherId,
      `নতুন শিক্ষক ${finalTeacher.name_bn} (${finalTeacher.designation}) যুক্ত হয়েছেন। অটো ইউজার: ${finalTeacherId}`
    );

    const defaultPassword = (data.password || generateRandom6DigitPin()).trim();
    void resetUserPassword(finalTeacher.id, defaultPassword, {
      silent: true,
      institutionId: targetInst,
      displayId: finalTeacherId,
      email: finalTeacher.email,
    });

    if (!skipSms && finalTeacher.mobile) {
      sendSMSNotification(
        finalTeacher.mobile,
        finalTeacher.name_bn,
        'Credentials',
        `মুহতারাম ${finalTeacher.name_bn}, ${institution?.name_bn || institution?.name_en || 'আমাদের শিক্ষাপ্রতিষ্ঠান'}-এ আপনাকে শিক্ষক হিসেবে যুক্ত করা হয়েছে। লগইন ইউজার আইডি: ${finalTeacherId} অথবা আপনার মোবাইল নম্বর। অফিস থেকে প্রাপ্ত ৬-অঙ্কের গোপন পিন দিয়ে লগইন করুন।`,
        { institution_id: targetInst }
      );
    }

    addPortalNotification({
      target_portal: 'admin',
      title: 'শিক্ষক অটো ইউজার সক্রিয় ও কনফার্মেশন প্রেরণ',
      message: `শিক্ষক ${finalTeacher.name_bn} (আইডি: ${finalTeacherId})-এর অটো ইউজার ৬-অঙ্কের র‍্যান্ডম পিনসহ সক্রিয় হয়েছে।`,
      type: 'system',
    });

    showToast(
      `শিক্ষক ${finalTeacher.name_bn} সফলভাবে যুক্ত হয়েছেন। আইডি: ${finalTeacherId} • ৬-অঙ্কের পিন: ${defaultPassword}`,
      'success'
    );
    return finalTeacher;
  };

  const updateTeacher = async (id: string, updated: Partial<Teacher>): Promise<boolean> => {
    const target = teachers.find((t) => t.id === id || t.teacher_id === id || t.legacy_teacher_id === id);
    if (!target) {
      showToast('হালনাগাদ করার জন্য সংশ্লিষ্ট শিক্ষক খুঁজে পাওয়া যায়নি।', 'error');
      return false;
    }
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const targetInst = target.institution_id || currentInstId || 'inst-001';
    const isLinkedPrincipal = Boolean(
      institution?.principal_teacher_id &&
        (institution.principal_teacher_id === target.id || institution.principal_teacher_id === target.teacher_id)
    );
    const mergedDraft: Teacher = { ...target, ...updated };
    const promotedToPrincipal =
      hasExplicitPrincipalRole(mergedDraft) ||
      (!isLinkedPrincipal && Boolean(updated.designation && isHeadTeacherDesignation(updated.designation)));

    const nextRoles = Array.isArray(mergedDraft.roles) ? [...mergedDraft.roles] : [mergedDraft.role || 'teacher'];
    if (promotedToPrincipal && !nextRoles.includes('principal')) {
      nextRoles.unshift('principal');
    }
    const nextTeacher: Teacher = {
      ...mergedDraft,
      role: promotedToPrincipal ? 'principal' : mergedDraft.role,
      roles: nextRoles as any,
    };

    const previousTeachersSnapshot = teachers;
    const demotedPrincipals: Teacher[] = [];
    setTeachers((prev) =>
      prev.map((t) => {
        if (t.id === target.id || t.id === id || t.teacher_id === id || t.legacy_teacher_id === id) return nextTeacher;
        if (
          promotedToPrincipal &&
          (t.institution_id || 'inst-001') === targetInst &&
          (hasExplicitPrincipalRole(t) || isHeadTeacherDesignation(t.designation))
        ) {
          const demoted = demotePrincipalRole(t);
          demotedPrincipals.push(demoted);
          return demoted;
        }
        return t;
      })
    );

    const updatedKeys = Object.keys(updated || {});
    const photoExplicitlyUpdated = Object.prototype.hasOwnProperty.call(updated, 'photo_url');
    const isPhotoOnlyUpdate = updatedKeys.length > 0 && updatedKeys.every((k) => k === 'photo_url');

    // Send only changed/explicitly provided fields so unchanged role/status/HR fields never trigger 403/400
    const requestPayload: Record<string, any> = isPhotoOnlyUpdate
      ? { photo_url: nextTeacher.photo_url ?? '' }
      : { ...updated };
    if (!isPhotoOnlyUpdate && promotedToPrincipal && !hasExplicitPrincipalRole(target)) {
      requestPayload.role = nextTeacher.role;
      requestPayload.roles = nextTeacher.roles;
    }

    const queueTeacherUpdate = () => {
      if (!setOfflineSyncQueue) return;
      setOfflineSyncQueue((prev) => [
        {
          id: `q-tch-upd-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          entity_type: 'teacher' as any,
          action: 'UPDATE',
          summary_bn: `শিক্ষক আপডেট: ${nextTeacher.name_bn} (${nextTeacher.teacher_id})`,
          payload: nextTeacher,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    };

    const canonicalTargetId = target.id || target.teacher_id || id;
    const onlineTch = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    let savedRemotely = false;
    if (onlineTch) {
      try {
        const res = await fetchWithAuthRetry(
          `/api/teachers/${encodeURIComponent(canonicalTargetId)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestPayload),
          },
          nextTeacher.institution_id || currentInstId
        );
        if (res.ok) {
          savedRemotely = true;
        } else if (res.status >= 400 && res.status < 500) {
          setTeachers(previousTeachersSnapshot);
          safeStorage.setItem('cdhnms_teachers', JSON.stringify(previousTeachersSnapshot));
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'শিক্ষকের তথ্য আপডেট অনুমোদিত হয়নি।', 'error');
          return false;
        } else {
          queueTeacherUpdate();
          showToast('অফলাইন কিউতে যুক্ত হয়েছে। অনলাইনে সিঙ্ক হবে।', 'info');
        }
      } catch {
        queueTeacherUpdate();
        showToast('অফলাইন কিউতে যুক্ত হয়েছে। অনলাইনে সিঙ্ক হবে।', 'info');
      }
    } else {
      queueTeacherUpdate();
      showToast('অফলাইন মোডে সংরক্ষিত হয়েছে। অনলাইনে সিঙ্ক হবে।', 'info');
    }

    if (demotedPrincipals.length > 0) {
      demotedPrincipals.forEach((demoted) => {
        fetchWithAuthRetry(
          `/api/teachers/${encodeURIComponent(demoted.id || demoted.teacher_id)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              role: demoted.role,
              roles: demoted.roles,
              designation: demoted.designation,
            }),
          },
          targetInst
        ).catch(() => {});
      });
    }

    if (
      (isLinkedPrincipal || promotedToPrincipal) &&
      updateInstitutionConfig &&
      targetInst === (institution?.id || currentInstId)
    ) {
      const nextPrincipalPhoto = photoExplicitlyUpdated
        ? (nextTeacher.photo_url || '')
        : (nextTeacher.photo_url || institution?.principal_photo || '');
      const needsInstSync =
        institution?.principal_teacher_id !== nextTeacher.id ||
        institution?.principal_name !== nextTeacher.name_bn ||
        (nextTeacher.designation && institution?.principal_designation !== nextTeacher.designation) ||
        (photoExplicitlyUpdated
          ? (institution?.principal_photo || '') !== nextPrincipalPhoto
          : Boolean(nextPrincipalPhoto) && institution?.principal_photo !== nextPrincipalPhoto);
      if (needsInstSync) {
        void updateInstitutionConfig({
          principal_teacher_id: nextTeacher.id,
          principal_name: nextTeacher.name_bn,
          principal_designation: nextTeacher.designation || institution?.principal_designation,
          ...(photoExplicitlyUpdated
            ? { principal_photo: nextPrincipalPhoto }
            : nextPrincipalPhoto
            ? { principal_photo: nextPrincipalPhoto }
            : {}),
        });
      }
    }

    addAuditLog(
      'UPDATE',
      'TEACHER_MANAGEMENT',
      target.teacher_id,
      photoExplicitlyUpdated && updatedKeys.length === 1
        ? `শিক্ষক ${nextTeacher.name_bn} এর প্রোফাইল ছবি আপডেট করা হয়েছে।`
        : `শিক্ষক ${nextTeacher.name_bn} (${nextTeacher.designation}) এর প্রোফাইল ও দায়িত্ব আপডেট করা হয়েছে।`
    );

    if (savedRemotely) {
      showToast(
        isPhotoOnlyUpdate
          ? 'প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে।'
          : 'শিক্ষকের প্রোফাইল সফলভাবে আপডেট হয়েছে।',
        'success'
      );
    }
    return true;
  };

  const deleteTeacher = async (id: string, reason?: string): Promise<boolean> => {
    const target = teachers.find((t) => t.id === id || t.teacher_id === id || t.legacy_teacher_id === id);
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
        teacher_id: target.teacher_id,
        email: target.email,
        role: target.role || 'teacher',
        roles: target.roles,
        institution_id: target.institution_id || currentInstId,
        type: 'teacher',
      }
    );
    if (!permission.allowed) {
      showToast(permission.reason || 'শিক্ষক প্রোফাইল মুছে ফেলার অনুমতি আপনার নেই।', 'error');
      return false;
    }
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return false;

    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          `/api/teachers/${encodeURIComponent(target.id || target.teacher_id)}`,
          { method: 'DELETE' },
          target.institution_id || currentInstId
        );
        if (!res.ok && res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'শিক্ষক প্রোফাইল মুছে ফেলার অনুমতি নেই।', 'error');
          return false;
        }
      } catch (err) {
        console.warn('API sync fallback on deleteTeacher:', err);
      }
    }

    markDeletedIds(DELETED_TEACHER_IDS_KEY, [target.id, target.teacher_id, target.legacy_teacher_id]);
    const remainingTenantTeachers = teachers.filter(
      (t) =>
        (t.institution_id || 'inst-001') === (target.institution_id || currentInstId) &&
        t.id !== target.id &&
        t.teacher_id !== target.teacher_id
    );
    setTeachers((prev) => {
      const next = prev.filter((t) => t.id !== target.id && t.teacher_id !== target.teacher_id);
      safeStorage.setItem('cdhnms_teachers', JSON.stringify(next));
      return next;
    });
    if (
      updateInstitutionConfig &&
      institution?.principal_teacher_id &&
      (institution.principal_teacher_id === target.id || institution.principal_teacher_id === target.teacher_id)
    ) {
      const nextPrincipal = remainingTenantTeachers.find(
        (t) => (t.status === 'active' || !t.status) && hasExplicitPrincipalRole(t)
      );
      if (nextPrincipal) {
        void updateInstitutionConfig({
          principal_teacher_id: nextPrincipal.id,
          principal_name: nextPrincipal.name_bn,
          principal_designation: nextPrincipal.designation || institution?.principal_designation,
          principal_photo: nextPrincipal.photo_url || '',
        });
      } else {
        void updateInstitutionConfig({
          principal_teacher_id: '',
          principal_name: '',
          principal_photo: '',
        });
      }
    }
    moveToRecycleBin({
      item_type: 'teacher',
      item_id: target.id || target.teacher_id,
      item_name: target.name_bn,
      item_subtext: `${target.designation || 'শিক্ষক'} | বিভাগ: ${target.department || ''}`,
      item_data: target,
      institution_id: target.institution_id,
      reason: reason?.trim() || 'শিক্ষক তালিকা থেকে মোছা হয়েছে',
    });
    return true;
  };

  return {
    teachers,
    setTeachers,
    addTeacher,
    updateTeacher,
    deleteTeacher,
  };
}
