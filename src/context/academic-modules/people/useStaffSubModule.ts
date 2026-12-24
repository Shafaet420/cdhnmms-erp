import { useState, useEffect } from 'react';
import { Staff } from '../../../types';
import { safeStorage, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { initialStaff } from '../../../mock/initialData';
import { generateDynamicStaffId } from '../../../utils/studentIdGenerator';
import { isDemoSeedEnabled } from '../../../utils/seedPolicy';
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
    const allowSeed = isDemoSeedEnabled();
    const deletedStaffIds = readDeletedSet(DELETED_STAFF_IDS_KEY);
    const rawSaved = safeStorage.getItem('cdhnms_staff');
    const saved = rawSaved ? safeStorage.getJSON<Staff[]>('cdhnms_staff', []) : null;
    if (Array.isArray(saved)) {
      const upgradedSaved = saved.map((s) => {
        const seedMatch = allowSeed
          ? initialStaff.find(
              (initS) =>
                initS.id === s.id ||
                (initS.legacy_employee_id && initS.legacy_employee_id === s.employee_id)
            )
          : undefined;
        if (seedMatch?.legacy_employee_id && s.employee_id === seedMatch.legacy_employee_id) {
          return {
            ...s,
            employee_id: seedMatch.employee_id,
            legacy_employee_id: seedMatch.legacy_employee_id,
            qr_token: seedMatch.qr_token,
          };
        }
        return s;
      });
      if (!allowSeed) return upgradedSaved;
      const savedInsts = new Set(upgradedSaved.map((s) => s.institution_id || 'inst-001'));
      const missing = initialStaff.filter(
        (s) =>
          !savedInsts.has(s.institution_id || 'inst-001') &&
          !deletedStaffIds.has(s.id) &&
          !deletedStaffIds.has(s.employee_id)
      );
      return missing.length > 0 ? [...upgradedSaved, ...missing] : upgradedSaved;
    }
    return allowSeed
      ? initialStaff.filter(
          (s) => !deletedStaffIds.has(s.id) && !deletedStaffIds.has(s.employee_id)
        )
      : [];
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_staff', JSON.stringify(staffList));
  }, [staffList]);

  const addStaff = async (data: Omit<Staff, 'id'> | any): Promise<Staff | null> => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const tenantStaff = staffList.filter((s) => (s.institution_id || 'inst-001') === targetInst);
    const explicitId = String(data.employee_id || (data as any).staff_id || '').trim();
    const employee_id =
      explicitId ||
      generateDynamicStaffId({
        existingStaff: tenantStaff,
        tenantId: targetInst,
        sessionOrYear: data.session_id || institution?.current_session,
      });
    const { _skip_sms: skipSms, ...cleanInputData } = data || {};
    const newStaff: Staff = {
      ...cleanInputData,
      id: cleanInputData.id || `stf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      institution_id: targetInst,
      employee_id,
      gender: cleanInputData.gender === 'Female' ? 'Female' : 'Male',
      photo_url: typeof cleanInputData.photo_url === 'string' ? cleanInputData.photo_url : '',
      qr_token: cleanInputData.qr_token || `QR-VERIFY-${employee_id}`,
      status: cleanInputData.status || 'active',
    };
    const previousStaffSnapshot = staffList;
    setStaffList((prev) => {
      const updated = [...prev, newStaff];
      safeStorage.setItem('cdhnms_staff', JSON.stringify(updated));
      return updated;
    });

    const staffPayload: Record<string, any> = {
      ...newStaff,
      session_id: cleanInputData.session_id || institution?.current_session,
    };
    if (!explicitId) {
      delete staffPayload.employee_id;
      delete staffPayload.staff_id;
      delete staffPayload.qr_token;
    }

    const queueStaffCreate = () => {
      if (!setOfflineSyncQueue) return;
      setOfflineSyncQueue((prev) => [
        {
          id: `q-stf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          entity_type: 'staff' as any,
          action: 'CREATE',
          summary_bn: `নতুন স্টাফ: ${newStaff.name_bn} (${newStaff.employee_id})`,
          payload: staffPayload,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
        ...prev,
      ]);
    };

    let finalStaff: Staff = newStaff;
    const onlineStf = isOnline ?? (typeof navigator !== 'undefined' ? navigator.onLine : true);
    if (onlineStf) {
      try {
        const res = await fetchWithAuthRetry(
          '/api/staff',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(staffPayload),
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
        } else {
          const savedJson = await res.json().catch(() => null);
          const savedData = savedJson?.data;
          const serverEmpId = String(
            savedData?.employee_id ||
              savedData?.staff_id ||
              savedData?.staffId ||
              savedData?.metaPayload?.employee_id ||
              savedData?.metaPayload?.staff_id ||
              ''
          ).trim();
          const serverQr = String(
            savedData?.qr_token ||
              savedData?.metaPayload?.qr_token ||
              (serverEmpId ? `QR-VERIFY-${serverEmpId}` : '')
          ).trim();
          if (serverEmpId && serverEmpId !== finalStaff.employee_id) {
            finalStaff = {
              ...finalStaff,
              employee_id: serverEmpId,
              qr_token: serverQr || `QR-VERIFY-${serverEmpId}`,
            };
            setStaffList((prev) => {
              const synced = prev.map((s) => (s.id === finalStaff.id ? finalStaff : s));
              safeStorage.setItem('cdhnms_staff', JSON.stringify(synced));
              return synced;
            });
          }
        }
      } catch {
        queueStaffCreate();
      }
    } else {
      queueStaffCreate();
    }

    const defaultPassword = (data.password || generateRandom6DigitPin()).trim();
    void resetUserPassword(finalStaff.id, defaultPassword, {
      silent: true,
      institutionId: finalStaff.institution_id,
      displayId: finalStaff.employee_id,
      email: finalStaff.email,
    });

    if (!skipSms && finalStaff.mobile) {
      sendSMSNotification(
        finalStaff.mobile,
        finalStaff.name_bn,
        'Credentials',
        `মুহতারাম ${finalStaff.name_bn}, ${institution?.name_bn || institution?.name_en || 'আমাদের শিক্ষাপ্রতিষ্ঠান'}-এ আপনাকে কর্মকর্তা/কর্মচারী হিসেবে যুক্ত করা হয়েছে। লগইন ইউজার আইডি: ${finalStaff.employee_id} অথবা আপনার মোবাইল নম্বর। অফিস থেকে প্রাপ্ত ৬-অঙ্কের গোপন পিন দিয়ে লগইন করুন।`,
        { institution_id: targetInst }
      );
    }

    addPortalNotification({
      target_portal: 'admin',
      title: 'স্টাফ অটো ইউজার সক্রিয় ও কনফার্মেশন প্রেরণ',
      message: `কর্মকর্তা/স্টাফ ${finalStaff.name_bn} (আইডি: ${finalStaff.employee_id})-এর অটো ইউজার ৬-অঙ্কের র‍্যান্ডম পিনসহ সক্রিয় হয়েছে।`,
      type: 'system',
    });

    addAuditLog(
      'CREATE',
      'STAFF_MANAGEMENT',
      finalStaff.employee_id,
      `নতুন স্টাফ ${finalStaff.name_bn} যুক্ত করা হয়েছে। অটো ইউজার: ${finalStaff.employee_id} (৬-অঙ্কের র‍্যান্ডম পিন নিরাপদে সংরক্ষিত)`
    );
    showToast(
      `স্টাফ ${finalStaff.name_bn} যুক্ত হয়েছেন। আইডি: ${finalStaff.employee_id} • ৬-অঙ্কের পিন: ${defaultPassword}`,
      'success'
    );
    return finalStaff;
  };

  const updateStaff = async (id: string, updated: Partial<Staff>): Promise<boolean> => {
    const target = staffList.find((s) => s.id === id || s.employee_id === id || s.legacy_employee_id === id);
    if (!target) {
      showToast('হালনাগাদ করার জন্য সংশ্লিষ্ট কর্মকর্তা/স্টাফ খুঁজে পাওয়া যায়নি।', 'error');
      return false;
    }
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const nextStaff = { ...target, ...updated };
    const previousStaffSnapshot = staffList;
    setStaffList((prev) =>
      prev.map((s) => (s.id === target.id || s.id === id || s.employee_id === id || s.legacy_employee_id === id ? nextStaff : s))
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
    const target = staffList.find((s) => s.id === id || s.employee_id === id || s.legacy_employee_id === id);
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

    markDeletedIds(DELETED_STAFF_IDS_KEY, [target.id, target.employee_id, target.legacy_employee_id]);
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
