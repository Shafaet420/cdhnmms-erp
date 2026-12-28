import React from 'react';
import { Exam, ExamMarkItem, OfflineSyncQueueItem } from '../../../types';
import {
  safeStorage,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../../utils/safeStorage';

interface UseExamMarksSubModuleParams {
  currentInstId: string;
  isOnline?: boolean;
  exams: Exam[];
  examMarks: ExamMarkItem[];
  setExamMarks: React.Dispatch<React.SetStateAction<ExamMarkItem[]>>;
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
  setOfflineSyncQueue?: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function useExamMarksSubModule({
  currentInstId,
  isOnline,
  exams,
  examMarks,
  setExamMarks,
  checkTenantAccess,
  showToast,
  addAuditLog,
  setOfflineSyncQueue,
}: UseExamMarksSubModuleParams) {
  const isDeviceOnline = () =>
    isOnline !== false && (typeof navigator === 'undefined' || navigator.onLine);

  const enqueueMarksOffline = (items: ExamMarkItem[], targetInstId: string, summaryBn: string) => {
    if (!setOfflineSyncQueue) return;
    setOfflineSyncQueue((prev) => [
      ...prev,
      {
        id: `q-mrk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        entity_type: 'mark',
        action: 'CREATE',
        endpoint: '/api/exams/marks/bulk',
        method: 'POST',
        institution_id: targetInstId,
        summary_bn: summaryBn,
        payload: items,
        created_at: new Date().toISOString(),
        synced: false,
        retry_count: 0,
      },
    ]);
  };

  const marksRef = React.useRef<ExamMarkItem[]>(examMarks);
  marksRef.current = examMarks;

  const getMarkCandidateIds = (m: any): string[] =>
    [m?.student_id, m?.student_record_id, m?.alt_student_id]
      .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
      .map((v) => String(v).trim());

  const doesMarkRowMatchTarget = (m: any, target: any, fallbackInst: string): boolean => {
    if ((m?.institution_id || 'inst-001') !== (target?.institution_id || fallbackInst)) return false;
    if (String(m?.exam_id || '') !== String(target?.exam_id || '')) return false;
    if (String(m?.subject_id || '') !== String(target?.subject_id || '')) return false;
    const targetIds = new Set(getMarkCandidateIds(target));
    const mIds = getMarkCandidateIds(m);
    if (mIds.some((mid) => targetIds.has(mid))) return true;
    return Boolean(
      targetIds.size === 0 &&
        target?.class_id &&
        m?.class_id === target.class_id &&
        m?.roll_no === target.roll_no
    );
  };

  const saveMarks = async (
    newMarksList: Omit<ExamMarkItem, 'id'>[],
    options?: { silentToast?: boolean }
  ): Promise<{ success: boolean; synced: boolean; count: number; error?: string }> => {
    if (!Array.isArray(newMarksList) || newMarksList.length === 0) {
      return { success: false, synced: false, count: 0, error: 'সংরক্ষণের জন্য কোনো পরিবর্তিত নম্বর পাওয়া যায়নি।' };
    }
    const targetInstId = newMarksList[0]?.institution_id || currentInstId || 'inst-001';
    for (const item of newMarksList) {
      const itemInstId = item?.institution_id || targetInstId;
      if (!checkTenantAccess(itemInstId, 'নম্বর সংরক্ষণ')) {
        return { success: false, synced: false, count: 0, error: 'অনুমতি নেই।' };
      }
      const itemExam = exams.find(
        (e) => e.id === item?.exam_id && (e.institution_id || 'inst-001') === itemInstId
      );
      if (itemExam?.status === 'Marks Locked' || itemExam?.status === 'Published') {
        if (!options?.silentToast) {
          showToast('এই পরীক্ষার ফলাফল লকড বা প্রকাশিত আছে। নম্বর পরিবর্তনের আগে আনলক করুন।', 'warning');
        }
        return { success: false, synced: false, count: 0, error: 'পরীক্ষাটি লকড বা প্রকাশিত আছে।' };
      }
    }

    const processed = newMarksList.map((item) => ({
      ...item,
      id: (item as any).id || `mrk-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      institution_id: item.institution_id || currentInstId || 'inst-001',
      is_locked: false,
    }));

    // Capture only pre-existing rows touched by THIS batch so rollback never clobbers concurrent saves of other subjects
    const touchedPreviousRows = (marksRef.current || []).filter((existing) =>
      processed.some((item) => doesMarkRowMatchTarget(existing, item, targetInstId))
    );

    const rollbackTouchedRows = () => {
      setExamMarks((prev) => {
        const untouched = prev.filter(
          (m) => !processed.some((item) => doesMarkRowMatchTarget(m, item, targetInstId))
        );
        const restored = [...untouched, ...touchedPreviousRows];
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(restored));
        return restored;
      });
    };

    setExamMarks((prev) => {
      const updated = [...prev];
      processed.forEach((item: any) => {
        const matchIndices: number[] = [];
        updated.forEach((m: any, idx) => {
          if (doesMarkRowMatchTarget(m, item, targetInstId)) {
            matchIndices.push(idx);
          }
        });

        if (matchIndices.length > 0) {
          const primaryIdx = matchIndices[0];
          updated[primaryIdx] = { ...updated[primaryIdx], ...item, is_locked: false };
          for (let i = matchIndices.length - 1; i >= 1; i--) {
            updated.splice(matchIndices[i], 1);
          }
        } else {
          updated.push(item as ExamMarkItem);
        }
      });
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
      return updated;
    });

    const queueBulkMarks = () => {
      enqueueMarksOffline(
        processed as ExamMarkItem[],
        targetInstId,
        `পরীক্ষার নম্বর (${processed.length} জন)`
      );
      if (!options?.silentToast) {
        showToast(
          `অফলাইন মোডে ${processed.length} জন শিক্ষার্থীর নম্বর ডিভাইসে সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।`,
          'info'
        );
      }
      return { success: true, synced: false, count: processed.length };
    };

    if (!isDeviceOnline()) {
      return queueBulkMarks();
    }

    try {
      const res = await fetchWithAuthRetry(
        '/api/exams/marks/bulk',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(processed),
        },
        targetInstId
      );

      if (!res.ok) {
        if (res.status >= 500) {
          return queueBulkMarks();
        }
        const errJson = await res.json().catch(() => null);
        const errMsg =
          errJson?.error ||
          (res.status === 401 || res.status === 403
            ? 'নম্বর সংরক্ষণের অনুমতি নেই বা সেশন মেয়াদোত্তীর্ণ হয়েছে।'
            : 'সার্ভারে নম্বর সংরক্ষণ ব্যর্থ হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');

        rollbackTouchedRows();

        if (!options?.silentToast) {
          showToast(errMsg, 'error');
        }
        return { success: false, synced: false, count: 0, error: errMsg };
      }

      const okJson = await res.json().catch(() => null);
      if (Array.isArray(okJson?.data) && okJson.data.length > 0) {
        const serverRecalc = okJson.data;
        const sentExamIds = new Set(processed.map((p) => String(p.exam_id || '')).filter(Boolean));
        setExamMarks((prev) => {
          const updated = [...prev];
          serverRecalc.forEach((srv: any) => {
            const normalizedSrv = {
              ...srv,
              institution_id: srv.institution_id || targetInstId,
              is_locked: Boolean(srv.is_locked ?? false),
            };
            const matchIndices: number[] = [];
            updated.forEach((m: any, idx) => {
              const sameExact = doesMarkRowMatchTarget(m, normalizedSrv, targetInstId);
              const sameViaSentExam =
                !sameExact &&
                sentExamIds.has(String(m?.exam_id || '')) &&
                doesMarkRowMatchTarget(
                  m,
                  { ...normalizedSrv, exam_id: String(m?.exam_id || '') },
                  targetInstId
                );
              if (sameExact || sameViaSentExam) {
                matchIndices.push(idx);
              }
            });
            if (matchIndices.length > 0) {
              const primaryIdx = matchIndices[0];
              updated[primaryIdx] = { ...updated[primaryIdx], ...normalizedSrv };
              for (let i = matchIndices.length - 1; i >= 1; i--) {
                updated.splice(matchIndices[i], 1);
              }
            } else {
              updated.push(normalizedSrv as ExamMarkItem);
            }
          });
          safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
          return updated;
        });
      }

      invalidateSettingsBundleCache(targetInstId);
      addAuditLog(
        'CREATE',
        'EXAM_MARKS',
        'BULK_MARKS',
        `পরীক্ষার ${processed.length}টি নম্বর সফলভাবে সংরক্ষণ করা হয়েছে।`
      );
      if (!options?.silentToast) {
        showToast(`${processed.length} জন শিক্ষার্থীর নম্বর সফলভাবে ডাটাবেজে সংরক্ষিত হয়েছে।`, 'success');
      }
      return { success: true, synced: true, count: processed.length };
    } catch (err: any) {
      console.warn('Exam marks API sync queued offline:', err);
      return queueBulkMarks();
    }
  };

  const updateMarksheetRecord = async (record: Partial<ExamMarkItem> & { id?: string }): Promise<boolean> => {
    if (!record.id) return false;
    const target = (marksRef.current || []).find((m) => m.id === record.id);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const targetInst = target.institution_id || record.institution_id || currentInstId || 'inst-001';
    const parentExam = exams.find(
      (e) => e.id === target.exam_id && (e.institution_id || 'inst-001') === targetInst
    );
    const isParentExamLocked =
      parentExam?.status === 'Marks Locked' || parentExam?.status === 'Published';
    if (isParentExamLocked || (!parentExam && target.is_locked)) {
      showToast('এই পরীক্ষার ফলাফল লকড বা প্রকাশিত আছে। নম্বর সম্পাদনা করতে আগে আনলক করুন।', 'warning');
      return false;
    }
    const mergedItem: ExamMarkItem = {
      ...target,
      ...record,
      institution_id: targetInst,
      is_locked: false,
    };
    const rollbackSingle = () => {
      setExamMarks((prev) => {
        const restored = prev.map((m) => (m.id === record.id ? target : m));
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(restored));
        return restored;
      });
    };
    setExamMarks((prev) => {
      const updated = prev.map((m) => (m.id === record.id ? mergedItem : m));
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
      return updated;
    });
    const queueSingleMark = () => {
      enqueueMarksOffline([mergedItem], targetInst, `নম্বরপত্র আপডেট (${mergedItem.student_id || record.id})`);
      showToast('অফলাইন মোডে নম্বরপত্র ডিভাইসে সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      return true;
    };

    if (!isDeviceOnline()) {
      return queueSingleMark();
    }

    try {
      const res = await fetchWithAuthRetry(
        '/api/exams/marks/bulk',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify([mergedItem]),
        },
        targetInst
      );
      if (!res.ok) {
        if (res.status >= 500) {
          return queueSingleMark();
        }
        const errJson = await res.json().catch(() => null);
        rollbackSingle();
        showToast(errJson?.error || 'নম্বরপত্র হালনাগাদ করা যায়নি।', 'error');
        return false;
      }
      const okJson = await res.json().catch(() => null);
      if (Array.isArray(okJson?.data) && okJson.data.length > 0) {
        const srv = okJson.data[0];
        setExamMarks((prev) => {
          const updated = prev.map((m) => (m.id === record.id ? { ...m, ...srv, is_locked: false } : m));
          safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
          return updated;
        });
      }
      invalidateSettingsBundleCache(targetInst);
      showToast('নম্বরপত্র সফলভাবে হালনাগাদ করা হয়েছে।', 'success');
      return true;
    } catch (err) {
      console.warn('Marksheet update queued offline:', err);
      return queueSingleMark();
    }
  };

  const deleteMarks = async (
    targets: Array<{
      institution_id?: string;
      exam_id: string;
      subject_id: string;
      student_id: string;
      student_record_id?: string;
      class_id?: string;
      subject_name?: string;
    }>,
    options?: { silentToast?: boolean }
  ): Promise<{ success: boolean; synced: boolean; count: number; error?: string }> => {
    if (!Array.isArray(targets) || targets.length === 0) {
      return { success: false, synced: false, count: 0, error: 'মুছে ফেলার জন্য কোনো নম্বর নেই।' };
    }
    const targetInstId = targets[0]?.institution_id || currentInstId || 'inst-001';
    for (const item of targets) {
      const itemInstId = item?.institution_id || targetInstId;
      if (!checkTenantAccess(itemInstId, 'নম্বর মুছে ফেলা')) {
        return { success: false, synced: false, count: 0, error: 'অনুমতি নেই।' };
      }
      const itemExam = exams.find(
        (e) => e.id === item?.exam_id && (e.institution_id || 'inst-001') === itemInstId
      );
      if (itemExam?.status === 'Marks Locked' || itemExam?.status === 'Published') {
        if (!options?.silentToast) {
          showToast('এই পরীক্ষার ফলাফল লকড বা প্রকাশিত আছে। নম্বর মোছার আগে আনলক করুন।', 'warning');
        }
        return { success: false, synced: false, count: 0, error: 'পরীক্ষাটি লকড বা প্রকাশিত আছে।' };
      }
    }

    const normalizedTargets = targets.map((t) => ({
      ...t,
      institution_id: t.institution_id || targetInstId,
    }));

    const examAliasMap = new Map<string, Set<string>>();
    exams.forEach((ex: any) => {
      if ((ex?.institution_id || 'inst-001') !== targetInstId) return;
      const keys = [ex?.id, ex?.examId, ex?.metaPayload?.id]
        .filter((v) => v !== undefined && v !== null && String(v).trim() !== '')
        .map((v) => String(v).trim());
      const aliasSet = new Set(keys);
      keys.forEach((k) => examAliasMap.set(k, aliasSet));
    });

    const matchesDeleteTarget = (m: any, t: (typeof normalizedTargets)[number]): boolean => {
      if (doesMarkRowMatchTarget(m, t, targetInstId)) return true;
      const aliases = examAliasMap.get(String(t.exam_id || '').trim());
      if (!aliases || aliases.size <= 1) return false;
      const mExamId = String(m?.exam_id || '').trim();
      if (!aliases.has(mExamId)) return false;
      return doesMarkRowMatchTarget(m, { ...t, exam_id: mExamId }, targetInstId);
    };

    const removedRows = (marksRef.current || []).filter((existing) =>
      normalizedTargets.some((t) => matchesDeleteTarget(existing, t))
    );

    const rollbackRemovedRows = () => {
      if (removedRows.length === 0) return;
      setExamMarks((prev) => {
        const restored = [...prev];
        removedRows.forEach((row) => {
          if (!restored.some((m) => m.id === row.id)) {
            restored.push(row);
          }
        });
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(restored));
        return restored;
      });
    };

    setExamMarks((prev) => {
      const remaining = prev.filter(
        (m) => !normalizedTargets.some((t) => matchesDeleteTarget(m, t))
      );
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(remaining));
      return remaining;
    });

    const queueDeleteMarksOffline = () => {
      if (setOfflineSyncQueue) {
        setOfflineSyncQueue((prev) => [
          ...prev,
          {
            id: `q-mrk-del-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            entity_type: 'mark',
            action: 'DELETE',
            endpoint: '/api/exams/marks/delete',
            method: 'POST',
            institution_id: targetInstId,
            summary_bn: `পরীক্ষার নম্বর মোছা (${normalizedTargets.length} জন)`,
            payload: normalizedTargets,
            created_at: new Date().toISOString(),
            synced: false,
            retry_count: 0,
          },
        ]);
      }
      if (!options?.silentToast) {
        showToast(
          `অফলাইন মোডে ${normalizedTargets.length} জন শিক্ষার্থীর নম্বর মুছে ফেলা হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।`,
          'info'
        );
      }
      return { success: true, synced: false, count: normalizedTargets.length };
    };

    if (!isDeviceOnline()) {
      return queueDeleteMarksOffline();
    }

    try {
      const res = await fetchWithAuthRetry(
        '/api/exams/marks/delete',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(normalizedTargets),
        },
        targetInstId
      );

      if (!res.ok) {
        if (res.status >= 500) {
          return queueDeleteMarksOffline();
        }
        const errJson = await res.json().catch(() => null);
        const errMsg =
          errJson?.error ||
          (res.status === 401 || res.status === 403
            ? 'নম্বর মুছে ফেলার অনুমতি নেই বা সেশন মেয়াদোত্তীর্ণ হয়েছে।'
            : 'সার্ভার থেকে নম্বর মুছে ফেলা যায়নি।');
        rollbackRemovedRows();
        if (!options?.silentToast) {
          showToast(errMsg, 'error');
        }
        return { success: false, synced: false, count: 0, error: errMsg };
      }

      invalidateSettingsBundleCache(targetInstId);
      addAuditLog(
        'DELETE',
        'EXAM_MARKS',
        'BULK_MARKS_DELETE',
        `পরীক্ষার ${normalizedTargets.length}টি সংরক্ষিত নম্বর খালি করে মুছে ফেলা হয়েছে।`
      );
      if (!options?.silentToast) {
        showToast(`${normalizedTargets.length} জন শিক্ষার্থীর সংরক্ষিত নম্বর মুছে ফেলা হয়েছে।`, 'info');
      }
      return { success: true, synced: true, count: normalizedTargets.length };
    } catch (err) {
      console.warn('Exam marks delete API sync queued offline:', err);
      return queueDeleteMarksOffline();
    }
  };

  return {
    saveMarks,
    deleteMarks,
    updateMarksheetRecord,
  };
}
