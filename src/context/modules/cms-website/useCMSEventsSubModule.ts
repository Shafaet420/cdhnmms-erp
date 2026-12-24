import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { safeStorage, getApiHeaders, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { Institution, UserRole, CMSNewsEvent, OfflineSyncQueueItem } from '../../../types';
import { initialNewsEvents } from '../../../mock/initialData';
import { AddAuditLogFn } from '../types';
import { loadMultiTenantCmsList } from './cmsWebsiteHelpers';

interface UseCMSEventsSubModuleParams {
  activeInstitutionId: string;
  institution: Institution;
  isOnline?: boolean;
  currentUserRole: UserRole;
  currentUserRoles: UserRole[];
  addAuditLog: AddAuditLogFn;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  setOfflineSyncQueue?: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function useCMSEventsSubModule({
  activeInstitutionId,
  institution,
  isOnline,
  currentUserRole,
  currentUserRoles,
  addAuditLog,
  showToast,
  setOfflineSyncQueue,
}: UseCMSEventsSubModuleParams) {
  const isDeviceOnline = useCallback(
    () => isOnline !== false && (typeof navigator === 'undefined' || navigator.onLine),
    [isOnline]
  );

  const enqueueEventOffline = useCallback(
    (item: Omit<OfflineSyncQueueItem, 'id' | 'created_at' | 'synced' | 'retry_count'>) => {
      if (!setOfflineSyncQueue) return;
      setOfflineSyncQueue((prev) => [
        ...prev,
        {
          ...item,
          id: `q-ev-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          created_at: new Date().toISOString(),
          synced: false,
          retry_count: 0,
        },
      ]);
    },
    [setOfflineSyncQueue]
  );

  const [allNewsEvents, setAllNewsEvents] = useState<CMSNewsEvent[]>(() =>
    loadMultiTenantCmsList('cdhnms_all_news_events', 'cdhnms_news_events', initialNewsEvents)
  );

  const newsEvents: CMSNewsEvent[] = useMemo(() => {
    const currentId = activeInstitutionId || institution.id || 'inst-001';
    return allNewsEvents.filter((e) => (e.institution_id || 'inst-001') === currentId);
  }, [allNewsEvents, activeInstitutionId, institution.id]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_all_news_events', JSON.stringify(allNewsEvents));
  }, [allNewsEvents]);

  const addNewsEvent = useCallback(
    async (data: Omit<CMSNewsEvent, 'id'>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = isSuper
        ? data.institution_id || activeInstitutionId || institution.id || 'inst-001'
        : institution.id || 'inst-001';
      let eventId = `ev-${Date.now()}`;
      const eventDateStr = data.date || new Date().toISOString().split('T')[0];
      const draftEvent = {
        ...data,
        id: eventId,
        title: data.title,
        description: data.content || data.summary || '',
        content: data.content || data.summary || '',
        summary: data.summary || data.content || '',
        date: eventDateStr,
        eventDate: eventDateStr,
        event_date: eventDateStr,
        location: data.location || '',
        image_url: data.image_url,
        type: data.type || 'news',
        is_published: (data as any).is_published !== false,
        institution_id: currentInstId,
      };
      let syncedToServer = false;
      if (isDeviceOnline()) {
        try {
          const res = await fetchWithAuthRetry(
            '/api/cms/events',
            {
              method: 'POST',
              headers: getApiHeaders(currentInstId, { 'Content-Type': 'application/json' }),
              body: JSON.stringify(draftEvent),
            },
            currentInstId
          );
          const resData = await res.json().catch(() => ({}));
          if (res.ok) {
            syncedToServer = true;
            if (resData?.success && resData.data?.id) {
              eventId = resData.data.id.toString();
            }
          } else if (res.status >= 400 && res.status < 500) {
            showToast(resData?.error || resData?.message || 'ইভেন্ট সংরক্ষণে সার্ভার অনুমোদন পাওয়া যায়নি।', 'error');
            return;
          }
        } catch (e) {
          console.warn('Backend event sync queued offline:', e);
        }
      }

      const newItem: CMSNewsEvent = {
        ...data,
        id: eventId,
        institution_id: currentInstId,
        is_published: (data as any).is_published !== false,
      } as CMSNewsEvent;
      if (!syncedToServer) {
        enqueueEventOffline({
          entity_type: 'cms_event',
          action: 'CREATE',
          endpoint: '/api/cms/events',
          method: 'POST',
          institution_id: currentInstId,
          summary_bn: `নতুন ইভেন্ট: ${newItem.title}`,
          payload: { ...draftEvent, id: eventId },
        });
      }
      setAllNewsEvents((prev) => [newItem, ...prev]);
      addAuditLog('CREATE', 'CMS_NEWS', newItem.id, `নতুন সংবাদ/ইভেন্ট প্রকাশিত: ${newItem.title}`);
      if (syncedToServer) {
        showToast('ইভেন্ট সফলভাবে সার্ভারে প্রকাশিত হয়েছে।', 'success');
      } else {
        showToast('অফলাইন মোডে ইভেন্ট সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      }
    },
    [
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
      institution.id,
      addAuditLog,
      showToast,
      isDeviceOnline,
      enqueueEventOffline,
    ]
  );

  const updateNewsEvent = useCallback(
    (id: string, updated: Partial<CMSNewsEvent>) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const target = allNewsEvents.find((item) => item.id === id);
      if (!target) return;
      if (!isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের ইভেন্ট পরিবর্তন করার অনুমতি নেই।', 'error');
        return;
      }
      const targetInst = isSuper
        ? updated.institution_id || target.institution_id || currentInstId
        : target.institution_id || currentInstId;
      const prevSnapshot = allNewsEvents;
      const nextEvent = { ...target, ...updated, institution_id: targetInst };
      setAllNewsEvents((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...updated, institution_id: targetInst } : item))
      );

      const queueUpdate = () => {
        enqueueEventOffline({
          entity_type: 'cms_event',
          action: 'UPDATE',
          endpoint: `/api/cms/events/${encodeURIComponent(id)}`,
          method: 'PUT',
          institution_id: targetInst,
          summary_bn: `ইভেন্ট আপডেট: ${nextEvent.title || id}`,
          payload: nextEvent,
        });
        showToast('অফলাইন মোডে ইভেন্ট আপডেট সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      };

      if (!isDeviceOnline()) {
        queueUpdate();
        return;
      }

      fetchWithAuthRetry(
        `/api/cms/events/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          headers: getApiHeaders(targetInst, { 'Content-Type': 'application/json' }),
          body: JSON.stringify(nextEvent),
        },
        targetInst
      )
        .then(async (res) => {
          if (res.ok) {
            addAuditLog('UPDATE', 'CMS_NEWS', id, `ইভেন্ট/সংবাদ আপডেট করা হয়েছে`);
            showToast('ইভেন্ট/সংবাদ সফলভাবে আপডেট হয়েছে।', 'success');
          } else {
            const errJson = await res.json().catch(() => ({}));
            if (res.status >= 400 && res.status < 500) {
              setAllNewsEvents(prevSnapshot);
              showToast(errJson?.error || errJson?.message || 'ইভেন্ট আপডেট অনুমোদিত হয়নি।', 'error');
            } else {
              queueUpdate();
            }
          }
        })
        .catch((err) => {
          console.warn('CMS event update queued offline:', err);
          queueUpdate();
        });
    },
    [
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
      institution.id,
      allNewsEvents,
      addAuditLog,
      showToast,
      isDeviceOnline,
      enqueueEventOffline,
    ]
  );

  const deleteNewsEvent = useCallback(
    (id: string) => {
      const isSuper = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
      const currentInstId = activeInstitutionId || institution.id || 'inst-001';
      const target = allNewsEvents.find((item) => item.id === id);
      if (target && !isSuper && target.institution_id && target.institution_id !== currentInstId) {
        showToast('অন্য প্রতিষ্ঠানের ইভেন্ট মুছে ফেলার অনুমতি নেই।', 'error');
        return;
      }
      const prevSnapshot = allNewsEvents;
      setAllNewsEvents((prev) => prev.filter((item) => item.id !== id));
      const delInstId = target?.institution_id || currentInstId;

      const queueDelete = () => {
        enqueueEventOffline({
          entity_type: 'cms_event',
          action: 'DELETE',
          endpoint: `/api/cms/events/${encodeURIComponent(id)}`,
          method: 'DELETE',
          institution_id: delInstId,
          summary_bn: `ইভেন্ট মুছে ফেলা: ${target?.title || id}`,
          payload: { id, institution_id: delInstId },
        });
        showToast('অফলাইন মোডে ইভেন্ট মুছে ফেলা হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      };

      if (!isDeviceOnline()) {
        queueDelete();
        return;
      }

      fetchWithAuthRetry(
        `/api/cms/events/${encodeURIComponent(id)}`,
        {
          method: 'DELETE',
          headers: getApiHeaders(delInstId),
        },
        delInstId
      )
        .then(async (res) => {
          if (res.ok) {
            if (target) {
              addAuditLog('DELETE', 'CMS_NEWS', id, `ইভেন্ট/সংবাদ মুছে ফেলা হয়েছে: ${target.title}`);
            }
            showToast('ইভেন্ট/সংবাদ মুছে ফেলা হয়েছে।', 'warning');
          } else {
            const errJson = await res.json().catch(() => ({}));
            if (res.status >= 400 && res.status < 500) {
              setAllNewsEvents(prevSnapshot);
              showToast(errJson?.error || errJson?.message || 'ইভেন্ট মুছে ফেলার অনুমতি পাওয়া যায়নি।', 'error');
            } else {
              queueDelete();
            }
          }
        })
        .catch((err) => {
          console.warn('CMS event delete queued offline:', err);
          queueDelete();
        });
    },
    [
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
      institution.id,
      allNewsEvents,
      addAuditLog,
      showToast,
      isDeviceOnline,
      enqueueEventOffline,
    ]
  );

  return {
    allNewsEvents,
    setAllNewsEvents,
    newsEvents,
    addNewsEvent,
    updateNewsEvent,
    deleteNewsEvent,
  };
}
