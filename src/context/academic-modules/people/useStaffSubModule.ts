import { useState, useEffect } from 'react';
import { Staff } from '../../../types';
import { safeStorage, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { initialStaff } from '../../../mock/initialData';
import { getInstitutionPrefix } from '../normalizers';
import { canDeleteTarget } from '../../../utils/deletePermissions';
import { generateRandom6DigitPin } from '../../../utils/securityCrypto';
import {
  DELETED_STAFF_IDS_KEY,
  UsePeopleAcademicParams,
  readDeletedSet,
  markDeletedIds,
} from './peopleStorageHelpers';

export function useStaffSubModule({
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
  const [staffList, setStaffList] = useState<Staff[]>(() => {
    const deletedStaffIds = readDeletedSet(DELETED_STAFF_IDS_KEY);
    const rawSaved = safeStorage.getItem('cdhnms_staff');
    const saved = rawSaved ? safeStorage.getJSON<Staff[]>('cdhnms_staff', []) : null;
    if (Array.isArray(saved)) {
      const savedInsts = new Set(saved.map((s) => s.institution_id || 'inst-001'));
      const missing = initialStaff.filter(
        (s) =>
          !savedInsts.has(s.institution_id || 'inst-001') &&
          !deletedStaffIds.has(s.id) &&
          !deletedStaffIds.has(s.employee_id)
      );
      return missing.length > 0 ? [...saved, ...missing] : saved;
    }
    return initialStaff.filter(
      (s) => !deletedStaffIds.has(s.id) && !deletedStaffIds.has(s.employee_id)
    );
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_staff', JSON.stringify(staffList));
  }, [staffList]);

  const addStaff = async (data: Omit<Staff, 'id'> | any): Promise<Staff | null> => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const tenantStaff = staffList.filter((s) => (s.institution_id || 'inst-001') === targetInst);
    const instPrefix = institution?.code || getInstitutionPrefix(institution?.name_en || '');
    const maxSeq = tenantStaff.reduce((max, s) => {
      const match = String(s.employee_id || '').match(/(\d+)$/);
      const num = match ? parseInt(match[1], 10) : 0;
      return num > max ? num : max;
    }, tenantStaff.length);
    let nextIndex = maxSeq + 1;
    const explicitId = data.employee_id || (data as any).staff_id;
    let candidateEmpId =
      explicitId || `${instPrefix}-EMP-${String(nextIndex).padStart(3, '0')}`;
    while (!explicitId && staffList.some((s) => s.employee_id === candidateEmpId)) {
      nextIndex += 1;
      candidateEmpId = `${instPrefix}-EMP-${String(nextIndex).padStart(3, '0')}`;
    }
    const employee_id = candidateEmpId;
    const newStaff: Staff = {
      ...data,
      id: data.id || `stf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      institution_id: targetInst,
      employee_id,
      gender: data.gender === 'Female' ? 'Female' : 'Male',
      photo_url: typeof data.photo_url === 'string' ? data.photo_url : '',
      qr_token: data.qr_token || `QR-VERIFY-${employee_id}`,
      status: data.status || 'active',
    };
    const previousStaffSnapshot = staffList;
    setStaffList((prev) => {
      const updated = [...prev, newStaff];
      safeStorage.setItem('cdhnms_staff', JSON.stringify(updated));
      return updated;
    });

    const queueStaffCreate = () => {
      if (!setOfflineSyncQueue) return;
      setOfflineSyncQueue((prev) => [
        {
          id: `q-stf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          entity_type: 'staff' as any,
          action: 'CREATE',
          summary_bn: `নতুন স্টাফ: ${newStaff.name_bn} (${newStaff.employee_id})`,
          payload: newStaff,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    };

    const onlineStf = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (onlineStf) {
      try {
        const res = await fetchWithAuthRetry(
          '/api/staff',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(newStaff),
          },
          newStaff.institution_id
        );
        if (!res.ok) {
          if (res.status >= 400 && res.status < 500) {
            setStaffList(previousStaffSnapshot);
            safeStorage.setItem('cdhnms_staff', JSON.stringify(previousStaffSnapshot));
            const errJson = await res.json().catch(() => null);
            showToast(errJson?.error || 'স্টাফ সংরক্ষণ অনুমোদিত হয়নি।', 'error');
            return null;
          }
          queueStaffCreate();
        }
      } catch {
        queueStaffCreate();
      }
    } else {
      queueStaffCreate();
    }

    const defaultPassword = (data.password || generateRandom6DigitPin()).trim();
    void resetUserPassword(newStaff.id, defaultPassword, {
      silent: true,
      institutionId: newStaff.institution_id,
      displayId: newStaff.employee_id,
      email: newStaff.email,
    });

    if (newStaff.mobile) {
      sendSMSNotification(
        newStaff.mobile,
        newStaff.name_bn,
        'Credentials',
        `মুহতারাম ${newStaff.name_bn}, ${institution?.name_bn || institution?.name_en || 'আমাদের শিক্ষাপ্রতিষ্ঠান'}-এ আপনাকে কর্মকর্তা/কর্মচারী হিসেবে যুক্ত করা হয়েছে। লগইন ইউজার আইডি: ${newStaff.employee_id} অথবা আপনার মোবাইল নম্বর। অফিস থেকে প্রাপ্ত ৬-অঙ্কের গোপন পিন দিয়ে লগইন করুন।`
      );
    }

    addPortalNotification({
      target_portal: 'admin',
      title: 'স্টাফ অটো ইউজার সক্রিয় ও কনফার্মেশন প্রেরণ',
      message: `কর্মকর্তা/স্টাফ ${newStaff.name_bn} (আইডি: ${newStaff.employee_id})-এর অটো ইউজার ৬-অঙ্কের র‍্যান্ডম পিনসহ সক্রিয় হয়েছে।`,
      type: 'system',
    });

    addAuditLog(
      'CREATE',
      'STAFF_MANAGEMENT',
      newStaff.employee_id,
      `নতুন স্টাফ ${newStaff.name_bn} যুক্ত করা হয়েছে। অটো ইউজার: ${newStaff.employee_id} (৬-অঙ্কের র‍্যান্ডম পিন নিরাপদে সংরক্ষিত)`
    );
    showToast(
      `স্টাফ ${newStaff.name_bn} যুক্ত হয়েছেন। আইডি: ${newStaff.employee_id} • ৬-অঙ্কের পিন: ${defaultPassword}`,
      'success'
    );
    return newStaff;
  };

  const updateStaff = async (id: string, updated: Partial<Staff>): Promise<boolean> => {
    const target = staffList.find((s) => s.id === id || s.employee_id === id);
    if (!target) {
      showToast('হালনাগাদ করার জন্য সংশ্লিষ্ট কর্মকর্তা/স্টাফ খুঁজে পাওয়া যায়নি।', 'error');
      return false;
    }
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const nextStaff = { ...target, ...updated };
    const previousStaffSnapshot = staffList;
    setStaffList((prev) =>
      prev.map((s) => (s.id === id || s.employee_id === id ? nextStaff : s))
    );

    const updatedKeys = Object.keys(updated || {});
    const isPhotoOnlyUpdate = updatedKeys.length > 0 && updatedKeys.every((k) => k === 'photo_url');
    const requestPayload = isPhotoOnlyUpdate
      ? { photo_url: nextStaff.photo_url ?? '' }
      : { ...updated };

    const queueStaffUpdate = () => {
      if (!setOfflineSyncQueue) return;
      setOfflineSyncQueue((prev) => [
        {
          id: `q-stf-upd-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          entity_type: 'staff' as any,
          action: 'UPDATE',
          summary_bn: `স্টাফ আপডেট: ${nextStaff.name_bn} (${nextStaff.employee_id})`,
          payload: nextStaff,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    };

    const canonicalTargetId = target.id || target.employee_id || id;
    const onlineStf = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    let savedRemotely = false;
    if (onlineStf) {
      try {
        const res = await fetchWithAuthRetry(
          `/api/staff/${encodeURIComponent(canonicalTargetId)}`,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestPayload),
          },
          nextStaff.institution_id || currentInstId
        );
        if (res.ok) {
          savedRemotely = true;
        } else if (res.status >= 400 && res.status < 500) {
          setStaffList(previousStaffSnapshot);
          safeStorage.setItem('cdhnms_staff', JSON.stringify(previousStaffSnapshot));
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'স্টাফ তথ্য আপডেট অনুমোদিত হয়নি।', 'error');
          return false;
        } else {
          queueStaffUpdate();
          showToast('অফলাইন কিউতে যুক্ত হয়েছে। অনলাইনে সিঙ্ক হবে।', 'info');
        }
      } catch {
        queueStaffUpdate();
        showToast('অফলাইন কিউতে যুক্ত হয়েছে। অনলাইনে সিঙ্ক হবে।', 'info');
      }
    } else {
      queueStaffUpdate();
      showToast('অফলাইন মোডে সংরক্ষিত হয়েছে। অনলাইনে সিঙ্ক হবে।', 'info');
    }

    addAuditLog(
      'UPDATE',
      'STAFF_MANAGEMENT',
      target.employee_id || target.id,
      `কর্মকর্তা/স্টাফ ${nextStaff.name_bn} (${nextStaff.designation}) এর তথ্য আপডেট করা হয়েছে।`
    );

    if (savedRemotely) {
      showToast(
        isPhotoOnlyUpdate
          ? 'প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে।'
          : 'কর্মকর্তা/স্টাফের তথ্য সফলভাবে আপডেট করা হয়েছে।',
        'success'
      );
    }
    return true;
  };

  const deleteStaff = async (id: string, reason?: string): Promise<boolean> => {
    const target = staffList.find((s) => s.id === id || s.employee_id === id);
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
        employee_id: target.employee_id,
        email: target.email,
        role: target.role || 'office_staff',
        roles: target.roles,
        institution_id: target.institution_id || currentInstId,
        type: 'staff',
      }
    );
    if (!permission.allowed) {
      showToast(permission.reason || 'কর্মকর্তা/কর্মচারী মুছে ফেলার অনুমতি আপনার নেই।', 'error');
      return false;
    }
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return false;

    const online = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (online) {
      try {
        const res = await fetchWithAuthRetry(
          `/api/staff/${encodeURIComponent(target.id || target.employee_id)}`,
          { method: 'DELETE' },
          target.institution_id || currentInstId
        );
        if (!res.ok && res.status >= 400 && res.status < 500) {
          const errJson = await res.json().catch(() => null);
          showToast(errJson?.error || 'কর্মকর্তা/কর্মচারী মুছে ফেলার অনুমতি নেই।', 'error');
          return false;
        }
      } catch (err) {
        console.warn('API sync fallback on deleteStaff:', err);
      }
    }

    markDeletedIds(DELETED_STAFF_IDS_KEY, [target.id, target.employee_id]);
    setStaffList((prev) => {
      const updated = prev.filter((s) => s.id !== target.id && s.employee_id !== target.employee_id);
      safeStorage.setItem('cdhnms_staff', JSON.stringify(updated));
      return updated;
    });
    moveToRecycleBin({
      item_type: 'staff',
      item_id: target.id || (target as any).employee_id,
      item_name: target.name_bn,
      item_subtext: `${target.designation || 'কর্মচারী'} | মোবাইল: ${target.mobile || ''}`,
      item_data: target,
      institution_id: target.institution_id,
      reason: reason?.trim() || 'স্টাফ তালিকা থেকে মোছা হয়েছে',
    });
    return true;
  };

  return {
    staffList,
    setStaffList,
    addStaff,
    updateStaff,
    deleteStaff,
  };
}
