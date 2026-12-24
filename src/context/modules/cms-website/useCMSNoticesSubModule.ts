import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { safeStorage, getApiHeaders, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { Institution, UserRole, CMSNotice, PortalNotification, OfflineSyncQueueItem } from '../../../types';
import { initialNotices } from '../../../mock/initialData';
import { AddAuditLogFn } from '../types';
import { loadMultiTenantCmsList } from './cmsWebsiteHelpers';

interface UseCMSNoticesSubModuleParams {
  activeInstitutionId: string;
  institution: Institution;
  isOnline?: boolean;
  currentUserRole: UserRole;
  currentUserRoles: UserRole[];
  addAuditLog: AddAuditLogFn;
  moveToRecycleBin?: (item: any) => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addPortalNotification: (notif: Omit<PortalNotification, 'id' | 'timestamp' | 'is_read'>) => PortalNotification;
  sendSMSNotification: (recipientMobile: string, nameOrMessage: string, templateType?: any, message?: string) => void;
  setOfflineSyncQueue?: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function useCMSNoticesSubModule({
  activeInstitutionId,
  institution,
  isOnline,
  currentUserRole,
  currentUserRoles,
  addAuditLog,
  moveToRecycleBin,
  showToast,
  addPortalNotification,
  sendSMSNotification,
  setOfflineSyncQueue,
}: UseCMSNoticesSubModuleParams) {
  const isDeviceOnline = useCallback(
    () => isOnline !== false && (typeof navigator === 'undefined' || navigator.onLine),
    [isOnline]
  );

  const enqueueNoticeOffline = useCallback(
    (item: Omit<OfflineSyncQueueItem, 'id' | 'created_at' | 'synced' | 'retry_count'>) => {
      if (!setOfflineSyncQueue) return;
      setOfflineSyncQueue((prev) => [
        ...prev,
        {
          ...item,
          id: `q-ntc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
      ]);
    },
    [setOfflineSyncQueue]
  );

  const [allNotices, setAllNotices] = useState<CMSNotice[]>(() =>
    loadMultiTenantCmsList('cdhnms_all_notices', 'cdhnms_notices', initialNotices)
  );

  const notices: CMSNotice[] = useMemo(() => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    const isMadrasaInst =
      !institution.category ||
      [
        'Qaumi_Madrasa',
        'Alia_Madrasa',
        'Noorani_Hafizia',
        'madrasa_nurani',
        'madrasa_qawmi',
        'madrasa_hifz',
        'islamic_academy',
      ].includes(institution.category);
    const headTitle = institution.principal_designation || (isMadrasaInst ? 'মুহতামিম' : 'অধ্যক্ষ');
    const canonicalSignedBy = institution.principal_name
      ? `${institution.principal_name} (${headTitle})`
      : undefined;
    const defaultPrincipalNames = [
      'মাওলানা মোঃ আব্দুর রহমান কাসেমী',
      'মাওলানা মুফতি মাহফুজুর রহমান কাসেমী',
      'অধ্যাপক মোঃ জহিরুল ইসলাম',
      'মোসাঃ নাসরিন আক্তার',
      'প্রকৌশলী এনামুল কবির',
    ];

    return allNotices
      .filter((n) => (n.institution_id || 'inst-001') === currentId)
      .map((n) => {
        if (
          canonicalSignedBy &&
          (!n.signed_by || defaultPrincipalNames.some((dp) => n.signed_by?.includes(dp)))
        ) {
          return { ...n, signed_by: canonicalSignedBy };
        }
        return n;
      });
  }, [
    allNotices,
    activeInstitutionId,
    institution.id,
    institution.principal_name,
    institution.principal_designation,
    institution.category,
  ]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_notices', JSON.stringify(notices));
  }, [notices]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_all_notices', JSON.stringify(allNotices));
  }, [allNotices]);

  const addNotice = useCallback(
    async (data: Omit<CMSNotice, 'id'>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = isSuper
        ? data.institution_id || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || 'inst-001';
      const generatedId = `ntc-${Date.now()}`;
      const defaultNoticeNo =
        data.notice_no ||
        `${institution.code || 'INST'}/বিজ্ঞপ্তি/${institution.current_session || new Date().getFullYear()}/${(notices.length + 1).toString().padStart(3, '0')}`;

      const titleBn = data.title_bn || data.title || 'নতুন সাধারণ নোটিশ';
      const contentBn = data.content_bn || data.content || '';
      const publishDate = data.publish_date || new Date().toISOString().split('T')[0];

      const draftNotice: CMSNotice = {
        ...data,
        id: generatedId,
        institution_id: currentInstId,
        notice_no: defaultNoticeNo,
        title_bn: titleBn,
        title: titleBn,
        content_bn: contentBn,
        content: contentBn,
        publish_date: publishDate,
        date: data.date || publishDate,
        is_published: data.is_published !== false,
        published_to_web: data.distribute_to_web !== false,
        distribute_to_web: data.distribute_to_web !== false,
        distribute_to_student_portal: data.distribute_to_student_portal !== false,
        distribute_to_teacher_portal: data.distribute_to_teacher_portal !== false,
        distribute_to_admin_portal: data.distribute_to_admin_portal !== false,
        send_in_app_notification: data.send_in_app_notification !== false,
        created_at: new Date().toISOString(),
      };

      let noticeId = generatedId;
      let syncedToServer = false;
      if (isDeviceOnline()) {
        try {
          const res = await fetchWithAuthRetry(
            '/api/cms/notices',
            {
              method: 'POST',
              headers: getApiHeaders(currentInstId, { 'Content-Type': 'application/json' }),
              body: JSON.stringify(draftNotice),
            },
            currentInstId
          );
          const resData = await res.json().catch(() => ({}));
          if (res.ok) {
            syncedToServer = true;
            if (resData?.success && resData.data?.id) {
              noticeId = resData.data.id.toString();
            }
          } else if (res.status >= 400 && res.status < 500) {
            showToast(resData?.error || resData?.message || 'নোটিশ সংরক্ষণে সার্ভার অনুমোদন পাওয়া যায়নি।', 'error');
            return draftNotice;
          }
        } catch (e) {
          console.warn('Backend notice sync skipped/offline, queueing auto-sync:', e);
        }
      }

      const newNotice: CMSNotice = {
        ...draftNotice,
        id: noticeId,
      };

      if (!syncedToServer) {
        enqueueNoticeOffline({
          entity_type: 'notice',
          action: 'CREATE',
          endpoint: '/api/cms/notices',
          method: 'POST',
          institution_id: currentInstId,
          summary_bn: `নতুন নোটিশ: ${newNotice.title_bn}`,
          payload: newNotice,
        });
      }

      setAllNotices((prev) => [newNotice, ...prev]);

      if (newNotice.send_in_app_notification !== false) {
        if (newNotice.distribute_to_student_portal) {
          addPortalNotification({
            target_portal: 'student_guardian',
            title: `জরুরি নোটিশ: ${newNotice.title_bn}`,
            message: `${newNotice.title_bn} - ${newNotice.content_bn.slice(0, 80)}...`,
            type: 'notice',
            meta: {
              date: newNotice.publish_date,
              method: 'Universal Notice Board',
            },
          });
        }

        if (newNotice.distribute_to_teacher_portal) {
          addPortalNotification({
            target_portal: 'teacher',
            title: `অফিসিয়াল বিজ্ঞপ্তি: ${newNotice.title_bn}`,
            message: `${newNotice.title_bn} (স্মারক: ${newNotice.notice_no})`,
            type: 'notice',
            meta: {
              date: newNotice.publish_date,
              method: 'Universal Notice Board',
            },
          });
        }

        if (newNotice.distribute_to_admin_portal) {
          addPortalNotification({
            target_portal: 'admin',
            title: `নতুন নোটিশ সর্বজনীন প্রকাশিত: ${newNotice.title_bn}`,
            message: `স্মারক: ${newNotice.notice_no} • চ্যানেল: ${[
              newNotice.distribute_to_web ? 'ওয়েবসাইট' : null,
              newNotice.distribute_to_student_portal ? 'শিক্ষার্থী/অভিভাবক' : null,
              newNotice.distribute_to_teacher_portal ? 'শিক্ষক' : null,
            ]
              .filter(Boolean)
              .join(', ')}`,
            type: 'notice',
            meta: {
              date: newNotice.publish_date,
            },
          });
        }
      }

      const instPhone = (institution.phone || '').trim();
      if (newNotice.send_sms_alert && instPhone && !(data.sms_sent_count && data.sms_sent_count > 0)) {
        sendSMSNotification(
          instPhone,
          newNotice.title_bn,
          'Notice',
          `আসসালামু আলাইকুম, ${institution.name_bn}-এর জরুরি নোটিশ: ${newNotice.title_bn}। বিস্তারিত দেখুন নোটিশ বোর্ডে।`
        );
      }

      addAuditLog(
        'CREATE',
        'UNIVERSAL_NOTICES',
        newNotice.id,
        `সর্বজনীন নোটিশ প্রকাশিত (${newNotice.notice_no}): ${newNotice.title_bn}`
      );
      if (syncedToServer) {
        showToast('সর্বজনীন নোটিশ সফলভাবে সকল প্রয়োজনীয় চ্যানেলে প্রকাশিত হয়েছে!', 'success');
      } else {
        showToast('অফলাইন মোডে নোটিশ সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      }
      return newNotice;
    },
    [
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
      institution.id,
      institution.phone,
      institution.name_bn,
      notices.length,
      addPortalNotification,
      sendSMSNotification,
      addAuditLog,
      showToast,
      isDeviceOnline,
      enqueueNoticeOffline,
    ]
  );

  const updateNotice = useCallback(
    (id: string, updated: Partial<CMSNotice>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const target = allNotices.find((n) => n.id === id);
      if (!target) return;
      if (!isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের নোটিশ পরিবর্তন করার অনুমতি নেই।', 'error');
        return;
      }
      const targetInst = isSuper
        ? updated.institution_id || target.institution_id || currentInstId
        : target.institution_id || currentInstId;
      const normalizedPatch: Partial<CMSNotice> = { ...updated };
      if (updated.distribute_to_web !== undefined) {
        normalizedPatch.published_to_web = updated.distribute_to_web;
      }
      if (updated.title_bn && !updated.title) normalizedPatch.title = updated.title_bn;
      if (updated.content_bn && !updated.content) normalizedPatch.content = updated.content_bn;

      const prevSnapshot = allNotices;
      const nextNotice = { ...target, ...normalizedPatch, institution_id: targetInst };
      setAllNotices((prev) =>
        prev.map((n) => (n.id === id ? nextNotice : n))
      );
      const queueUpdate = () => {
        enqueueNoticeOffline({
          entity_type: 'notice',
          action: 'UPDATE',
          endpoint: `/api/cms/notices/${encodeURIComponent(id)}`,
          method: 'PUT',
          institution_id: targetInst,
          summary_bn: `নোটিশ আপডেট: ${nextNotice.title_bn || nextNotice.title || id}`,
          payload: nextNotice,
        });
        showToast('অফলাইন মোডে নোটিশ আপডেট সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      };

      if (!isDeviceOnline()) {
        queueUpdate();
        return;
      }

      fetchWithAuthRetry(
        `/api/cms/notices/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          headers: getApiHeaders(targetInst, { 'Content-Type': 'application/json' }),
          body: JSON.stringify(nextNotice),
        },
        targetInst
      )
        .then(async (res) => {
          if (res.ok) {
            addAuditLog('UPDATE', 'CMS_NOTICES', target.id, `ওয়েবসাইট নোটিশ আপডেট করা হয়েছে: ${target.title}`);
            showToast('নোটিশ আপডেট করা হয়েছে।', 'success');
          } else {
            const errJson = await res.json().catch(() => ({}));
            if (res.status >= 400 && res.status < 500) {
              setAllNotices(prevSnapshot);
              showToast(errJson?.error || errJson?.message || 'নোটিশ আপডেট অনুমোদিত হয়নি।', 'error');
            } else {
              queueUpdate();
            }
          }
        })
        .catch((err) => {
          console.warn('CMS notice update queued offline:', err);
          queueUpdate();
        });
    },
    [
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
      institution.id,
      allNotices,
      addAuditLog,
      showToast,
      isDeviceOnline,
      enqueueNoticeOffline,
    ]
  );

  const deleteNotice = useCallback(
    (id: string) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const target = allNotices.find((n) => n.id === id);
      if (target && !isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের নোটিশ মুছে ফেলার অনুমতি নেই।', 'error');
        return;
      }
      if (target && moveToRecycleBin) {
        moveToRecycleBin({
          item_type: 'notice',
          item_id: target.id,
          item_name: target.title,
          item_subtext: `${target.category || ''} • ${target.date || ''}`,
          item_data: target,
          institution_id: target.institution_id || currentInstId,
        });
      }
      const prevSnapshot = allNotices;
      setAllNotices((prev) => prev.filter((n) => n.id !== id));
      const delInstId = target?.institution_id || currentInstId;
      const queueDelete = () => {
        enqueueNoticeOffline({
          entity_type: 'notice',
          action: 'DELETE',
          endpoint: `/api/cms/notices/${encodeURIComponent(id)}`,
          method: 'DELETE',
          institution_id: delInstId,
          summary_bn: `নোটিশ মুছে ফেলা: ${target?.title_bn || target?.title || id}`,
          payload: { id, institution_id: delInstId },
        });
        showToast('অফলাইন মোডে নোটিশ মুছে ফেলা হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      };

      if (!isDeviceOnline()) {
        queueDelete();
        return;
      }

      fetchWithAuthRetry(
        `/api/cms/notices/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: getApiHeaders(delInstId),
        },
        delInstId
      )
        .then(async (res) => {
          if (res.ok) {
            if (target) {
              addAuditLog('DELETE', 'CMS_NOTICES', target.id, `ওয়েবসাইট নোটিশ মুছে ফেলা হয়েছে: ${target.title}`);
            }
            showToast('নোটিশ মুছে ফেলা হয়েছে।', 'warning');
          } else {
            const errJson = await res.json().catch(() => ({}));
            if (res.status >= 400 && res.status < 500) {
              setAllNotices(prevSnapshot);
              showToast(errJson?.error || errJson?.message || 'নোটিশ মুছে ফেলার অনুমতি পাওয়া যায়নি।', 'error');
            } else {
              queueDelete();
            }
          }
        })
        .catch((err) => {
          console.warn('CMS notice delete queued offline:', err);
          queueDelete();
        });
    },
    [
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
      institution.id,
      allNotices,
      addAuditLog,
      moveToRecycleBin,
      showToast,
      isDeviceOnline,
      enqueueNoticeOffline,
    ]
  );

  return {
    allNotices,
    setAllNotices,
    notices,
    addNotice,
    updateNotice,
    deleteNotice,
  };
}
