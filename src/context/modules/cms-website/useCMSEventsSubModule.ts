import { useState, useEffect, useMemo, useCallback } from 'react';
import { safeStorage, getApiHeaders, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { Institution, UserRole, CMSNewsEvent } from '../../../types';
import { initialNewsEvents } from '../../../mock/initialData';
import { AddAuditLogFn } from '../types';
import { loadMultiTenantCmsList } from './cmsWebsiteHelpers';

interface UseCMSEventsSubModuleParams {
  activeInstitutionId: string;
  institution: Institution;
  currentUserRole: UserRole;
  currentUserRoles: UserRole[];
  addAuditLog: AddAuditLogFn;
  showToast: (message: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useCMSEventsSubModule({
  activeInstitutionId,
  institution,
  currentUserRole,
  currentUserRoles,
  addAuditLog,
  showToast,
}: UseCMSEventsSubModuleParams) {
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
        console.warn('Backend event sync fallback used:', e);
      }

      const newItem: CMSNewsEvent = {
        ...data,
        id: eventId,
        institution_id: currentInstId,
        is_published: (data as any).is_published !== false,
      } as CMSNewsEvent;
      setAllNewsEvents((prev) => [newItem, ...prev]);
      addAuditLog('CREATE', 'CMS_NEWS', newItem.id, `নতুন সংবাদ/ইভেন্ট প্রকাশিত: ${newItem.title}`);
      if (syncedToServer) {
        showToast('ইভেন্ট সফলভাবে সার্ভারে প্রকাশিত হয়েছে।', 'success');
      } else {
        showToast('সার্ভার সংযোগ না থাকায় ইভেন্টটি লোকাল স্টোরেজে সংরক্ষিত হয়েছে।', 'warning');
      }
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, addAuditLog, showToast]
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
              showToast('সার্ভারে সিঙ্ক হয়নি; পরিবর্তনটি লোকালি সংরক্ষিত রয়েছে।', 'warning');
            }
          }
        })
        .catch((err) => {
          console.warn('CMS event update sync fallback:', err);
          showToast('সার্ভার সংযোগ না থাকায় ইভেন্টটি লোকালি আপডেট হয়েছে।', 'warning');
        });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, allNewsEvents, addAuditLog, showToast]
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
              showToast('সার্ভারে সিঙ্ক হয়নি; ইভেন্টটি লোকালি মুছে ফেলা হয়েছে।', 'warning');
            }
          }
        })
        .catch((err) => {
          console.warn('CMS event delete sync fallback:', err);
          showToast('সার্ভার সংযোগ না থাকায় ইভেন্টটি লোকালি মুছে ফেলা হয়েছে।', 'warning');
        });
    },
    [currentUserRole, currentUserRoles, activeInstitutionId, institution.id, allNewsEvents, addAuditLog, showToast]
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
