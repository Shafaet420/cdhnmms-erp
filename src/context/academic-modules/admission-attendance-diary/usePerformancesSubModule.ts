import React, { useState, useEffect } from 'react';
import { OfflineSyncQueueItem, StudentPerformance } from '../../../types';
import { safeStorage, getApiHeaders, fetchWithAuthRetry } from '../../../utils/safeStorage';
import { initialStudentPerformances } from '../../../mock/initialData';
import { isDemoSeedEnabled } from '../../../utils/seedPolicy';

interface UsePerformancesSubModuleParams {
  currentInstId: string;
  isOnline?: boolean;
  currentUserDetails?: any;
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
  setOfflineSyncQueue?: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function usePerformancesSubModule({
  currentInstId,
  isOnline,
  currentUserDetails,
  checkTenantAccess,
  showToast,
  addAuditLog,
  setOfflineSyncQueue,
}: UsePerformancesSubModuleParams) {
  const isDeviceOnline = () =>
    isOnline !== false && (typeof navigator === 'undefined' || navigator.onLine);

  const enqueuePerformanceOffline = (
    item: Omit<OfflineSyncQueueItem, 'id' | 'created_at' | 'synced' | 'retry_count'>
  ) => {
    if (!setOfflineSyncQueue) return;
    setOfflineSyncQueue((prev) => [
      ...prev,
      {
        ...item,
        id: `q-perf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        created_at: new Date().toISOString(),
        synced: false,
        retry_count: 0,
      },
    ]);
  };

  const [studentPerformances, setStudentPerformances] = useState<StudentPerformance[]>(() => {
    const allowSeed = isDemoSeedEnabled();
    const saved = safeStorage.getItem('cdhnms_student_performances');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sanitized = parsed.map((p: StudentPerformance) => ({
            ...p,
            institution_id: p.institution_id || 'inst-001',
            media_url:
              p.media_url && p.media_url.includes('dQw4w9WgXcQ')
                ? 'https://www.youtube.com/watch?v=ScMzIvxBSi4'
                : p.media_url,
          }));
          if (!allowSeed) return sanitized;
          const savedInsts = new Set(
            sanitized.map((p: StudentPerformance) => p.institution_id || 'inst-001')
          );
          const missing = initialStudentPerformances.filter(
            (p) => !savedInsts.has(p.institution_id || 'inst-001')
          );
          return [...sanitized, ...missing];
        }
      } catch (e) {}
    }
    return allowSeed ? initialStudentPerformances : [];
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_student_performances', JSON.stringify(studentPerformances));
  }, [studentPerformances]);

  const addStudentPerformance = (
    data: Omit<StudentPerformance, 'id' | 'created_at'>
  ): StudentPerformance => {
    const targetInstId = data.institution_id || currentInstId;
    if (!checkTenantAccess(targetInstId, 'আপলোড')) {
      return null as any;
    }
    const isExplicitPublic = (data as any).is_public === true;
    const newPerf: StudentPerformance = {
      ...data,
      id: `perf-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      institution_id: targetInstId,
      created_at: new Date().toISOString(),
      likes_count: data.likes_count || 0,
      is_public: isExplicitPublic,
      approval_status: (data as any).approval_status || (isExplicitPublic ? 'Approved' : 'Pending'),
    } as StudentPerformance;
    setStudentPerformances((prev) => [newPerf, ...prev]);

    const queueCreate = () => {
      enqueuePerformanceOffline({
        entity_type: 'performance',
        action: 'CREATE',
        endpoint: '/api/student-performances',
        method: 'POST',
        institution_id: newPerf.institution_id,
        summary_bn: `পারফরম্যান্স আপলোড: ${newPerf.title}`,
        payload: newPerf,
      });
      showToast('অফলাইন মোডে পারফরম্যান্স সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
    };

    if (!isDeviceOnline()) {
      queueCreate();
      return newPerf;
    }

    fetchWithAuthRetry(
      '/api/student-performances',
      {
        method: 'POST',
        headers: getApiHeaders(newPerf.institution_id, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(newPerf),
      },
      newPerf.institution_id
    )
      .then(async (res) => {
        if (res.ok) {
          try {
            const resJson = await res.json();
            const srv = resJson?.data;
            if (srv && typeof srv === 'object') {
              setStudentPerformances((prev) =>
                prev.map((item) =>
                  item.id === newPerf.id
                    ? {
                        ...item,
                        is_public: srv.is_public ?? item.is_public,
                        approval_status: srv.approval_status ?? item.approval_status,
                      }
                    : item
                )
              );
            }
          } catch {}
          addAuditLog(
            'CREATE',
            'STUDENT_PERFORMANCE',
            newPerf.id,
            `শিক্ষার্থীর পারফরম্যান্স আপলোড: ${newPerf.title}`
          );
          showToast('শিক্ষার্থীর পারফরম্যান্স সফলভাবে আপলোড ও সার্ভারে সংরক্ষিত হয়েছে।', 'success');
          return;
        }
        if (res.status >= 400 && res.status < 500) {
          let errMsg = 'সার্ভার পারফরম্যান্স সংরক্ষণ অনুমোদন করেনি।';
          try {
            const errJson = await res.json();
            if (errJson?.error) errMsg = String(errJson.error);
          } catch {}
          setStudentPerformances((prev) => {
            const rolledBack = prev.filter((item) => item.id !== newPerf.id);
            safeStorage.setItem('cdhnms_student_performances', JSON.stringify(rolledBack));
            return rolledBack;
          });
          showToast(errMsg, 'error');
          return;
        }
        queueCreate();
      })
      .catch((err) => {
        console.warn('Server error on addStudentPerformance, queued offline:', err);
        queueCreate();
      });

    return newPerf;
  };

  const updateStudentPerformance = (id: string, updated: Partial<StudentPerformance>) => {
    const target = studentPerformances.find((p) => p.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return;
    const previousTarget = { ...target };
    const mergedItem: StudentPerformance = { ...target, ...updated };
    const instId = mergedItem.institution_id || currentInstId;

    setStudentPerformances((prev) =>
      prev.map((item) => (item.id === id ? mergedItem : item))
    );

    const queueUpdate = () => {
      enqueuePerformanceOffline({
        entity_type: 'performance',
        action: 'UPDATE',
        endpoint: `/api/student-performances/${encodeURIComponent(id)}`,
        method: 'PUT',
        institution_id: instId,
        summary_bn: `পারফরম্যান্স আপডেট: ${mergedItem.title || id}`,
        payload: mergedItem,
      });
      showToast('অফলাইন মোডে পারফরম্যান্স আপডেট সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
    };

    if (!isDeviceOnline()) {
      queueUpdate();
      return;
    }

    fetchWithAuthRetry(
      `/api/student-performances/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        headers: getApiHeaders(instId, {
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify(mergedItem),
      },
      instId
    )
      .then(async (res) => {
        if (res.ok) {
          try {
            const resJson = await res.json();
            const srv = resJson?.data;
            if (srv && typeof srv === 'object') {
              setStudentPerformances((prev) =>
                prev.map((item) =>
                  item.id === id
                    ? {
                        ...item,
                        is_public: srv.is_public ?? item.is_public,
                        approval_status: srv.approval_status ?? item.approval_status,
                      }
                    : item
                )
              );
            }
          } catch {}
          addAuditLog(
            'UPDATE',
            'STUDENT_PERFORMANCE',
            id,
            `শিক্ষার্থীর পারফরম্যান্স তথ্য হালনাগাদ করা হয়েছে`
          );
          showToast('পারফরম্যান্স তথ্য সফলভাবে সার্ভারে আপডেট হয়েছে।', 'success');
          return;
        }
        if (res.status >= 400 && res.status < 500) {
          let errMsg = 'সার্ভার পারফরম্যান্স আপডেট অনুমোদন করেনি।';
          try {
            const errJson = await res.json();
            if (errJson?.error) errMsg = String(errJson.error);
          } catch {}
          setStudentPerformances((prev) => {
            const rolledBack = prev.map((item) => (item.id === id ? previousTarget : item));
            safeStorage.setItem('cdhnms_student_performances', JSON.stringify(rolledBack));
            return rolledBack;
          });
          showToast(errMsg, 'error');
          return;
        }
        queueUpdate();
      })
      .catch((err) => {
        console.warn('Server error on updateStudentPerformance, queued offline:', err);
        queueUpdate();
      });
  };

  const deleteStudentPerformance = (id: string) => {
    const target = studentPerformances.find((p) => p.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return;
    const instId = target.institution_id || currentInstId;
    const previousSnapshot = [...studentPerformances];
    setStudentPerformances((prev) => prev.filter((item) => item.id !== id));

    const queueDelete = () => {
      enqueuePerformanceOffline({
        entity_type: 'performance',
        action: 'DELETE',
        endpoint: `/api/student-performances/${encodeURIComponent(id)}`,
        method: 'DELETE',
        institution_id: instId,
        summary_bn: `পারফরম্যান্স মুছে ফেলা: ${target.title || id}`,
        payload: { id, institution_id: instId },
      });
      showToast('অফলাইন মোডে পারফরম্যান্স মুছে ফেলা হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
    };

    if (!isDeviceOnline()) {
      queueDelete();
      return;
    }

    fetchWithAuthRetry(
      `/api/student-performances/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: getApiHeaders(instId),
      },
      instId
    )
      .then(async (res) => {
        if (res.ok) {
          addAuditLog(
            'DELETE',
            'STUDENT_PERFORMANCE',
            id,
            `শিক্ষার্থীর পারফরম্যান্স মুছে ফেলা হয়েছে: ${target.title}`
          );
          showToast('পারফরম্যান্স রেকর্ডটি মুছে ফেলা হয়েছে।', 'warning');
          return;
        }
        if (res.status >= 400 && res.status < 500) {
          let errMsg = 'পারফরম্যান্স মুছে ফেলার অনুমতি নেই।';
          try {
            const errJson = await res.json();
            if (errJson?.error) errMsg = String(errJson.error);
          } catch {}
          setStudentPerformances(previousSnapshot);
          safeStorage.setItem('cdhnms_student_performances', JSON.stringify(previousSnapshot));
          showToast(errMsg, 'error');
          return;
        }
        queueDelete();
      })
      .catch((err) => {
        console.warn('Server error on deleteStudentPerformance, queued offline:', err);
        queueDelete();
      });
  };

  const likeStudentPerformance = (id: string) => {
    const target = studentPerformances.find((p) => p.id === id);
    if (!target) return;
    const actorKey = String(
      currentUserDetails?.id || currentUserDetails?.student_id || 'guest-device'
    );
    const existingActors: string[] = Array.isArray((target as any).liked_actors)
      ? (target as any).liked_actors
      : [];
    if (existingActors.includes(actorKey)) {
      showToast('আপনি ইতিমধ্যে এই পারফরম্যান্সে লাইক দিয়েছেন।', 'info');
      return;
    }

    const previousTarget = { ...target };
    setStudentPerformances((prev) =>
      prev.map((item) =>
        item.id === id
          ? ({
              ...item,
              likes_count: (item.likes_count || 0) + 1,
              liked_actors: [...existingActors, actorKey],
            } as StudentPerformance)
          : item
      )
    );

    fetch(`/api/student-performances/${encodeURIComponent(id)}/like`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: getApiHeaders(target.institution_id || currentInstId),
    })
      .then(async (res) => {
        if (res.status >= 400 && res.status < 500) {
          setStudentPerformances((prev) => {
            const rolledBack = prev.map((item) => (item.id === id ? previousTarget : item));
            safeStorage.setItem('cdhnms_student_performances', JSON.stringify(rolledBack));
            return rolledBack;
          });
          showToast('লাইক যুক্ত করা যায়নি। অনুগ্রহ করে পরে চেষ্টা করুন।', 'warning');
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((resData) => {
        if (resData?.success && resData.data) {
          setStudentPerformances((prev) =>
            prev.map((item) =>
              item.id === id
                ? ({
                    ...item,
                    likes_count: Number(resData.data.likes_count ?? item.likes_count),
                    liked_actors:
                      resData.data.liked_actors ||
                      resData.data.metaPayload?.liked_actors ||
                      (item as any).liked_actors,
                  } as StudentPerformance)
                : item
            )
          );
          showToast('মাশাআল্লাহ! প্রশংসা ও লাইক যুক্ত হয়েছে।', 'success');
        }
      })
      .catch((err) => console.warn('Server error on likeStudentPerformance:', err));
  };

  return {
    studentPerformances,
    setStudentPerformances,
    addStudentPerformance,
    updateStudentPerformance,
    deleteStudentPerformance,
    likeStudentPerformance,
  };
}
