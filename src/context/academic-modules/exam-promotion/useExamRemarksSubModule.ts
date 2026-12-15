import { useState, useEffect, useMemo } from 'react';
import { Exam } from '../../../types';
import {
  safeStorage,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../../utils/safeStorage';

interface UseExamRemarksSubModuleParams {
  currentInstId: string;
  exams: Exam[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useExamRemarksSubModule({
  currentInstId,
  exams,
  checkTenantAccess,
  showToast,
}: UseExamRemarksSubModuleParams) {
  // Exam-scoped teacher remarks per tenant (synced atomically via /api/exams/:id/remarks + localStorage cache)
  const [examRemarksByTenant, setExamRemarksByTenant] = useState<
    Record<string, Record<string, string>>
  >(() => ({
    [currentInstId]: safeStorage.getJSON<Record<string, string>>(
      `cdhnms_ai_remarks_${currentInstId}`,
      {}
    ),
  }));

  useEffect(() => {
    setExamRemarksByTenant((prev) => {
      if (prev[currentInstId]) return prev;
      return {
        ...prev,
        [currentInstId]: safeStorage.getJSON<Record<string, string>>(
          `cdhnms_ai_remarks_${currentInstId}`,
          {}
        ),
      };
    });
  }, [currentInstId]);

  const examRemarks = useMemo<Record<string, string>>(
    () => examRemarksByTenant[currentInstId] || {},
    [examRemarksByTenant, currentInstId]
  );

  const isExamLockedLocally = (examId: string): boolean => {
    if (!examId) return false;
    const ex = (exams || []).find((e) => e.id === examId);
    if (!ex) return false;
    return ex.status === 'Marks Locked' || ex.status === 'Published' || Boolean(ex.approved_by_principal);
  };

  const hydrateExamRemarks = (
    instId: string,
    serverRemarks: Record<string, string>,
    replaceAll = false
  ) => {
    if (!serverRemarks || typeof serverRemarks !== 'object') return;
    setExamRemarksByTenant((prev) => {
      const localMap = replaceAll
        ? {}
        : prev[instId] ||
          safeStorage.getJSON<Record<string, string>>(`cdhnms_ai_remarks_${instId}`, {});
      // Server remarks act as source of truth while keeping any unmigrated legacy local keys for staff
      const merged = replaceAll ? { ...serverRemarks } : { ...localMap, ...serverRemarks };
      safeStorage.setItem(`cdhnms_ai_remarks_${instId}`, JSON.stringify(merged));
      return { ...prev, [instId]: merged };
    });
  };

  const syncExamRemarksAtomicToServer = async (
    examId: string,
    entries: Array<{ studentId: string; altStudentId?: string; remark: string }>,
    prevMap: Record<string, string>,
    targetInstId: string
  ): Promise<boolean> => {
    if (!examId) return false;
    try {
      const res = await fetchWithAuthRetry(
        `/api/exams/${encodeURIComponent(examId)}/remarks`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ entries }),
        },
        targetInstId
      );
      const body = await res.json().catch(() => null);
      if (!res.ok || body?.success === false) {
        setExamRemarksByTenant((prev) => ({ ...prev, [targetInstId]: prevMap }));
        safeStorage.setItem(`cdhnms_ai_remarks_${targetInstId}`, JSON.stringify(prevMap));
        showToast(
          body?.error || 'মন্তব্য সংরক্ষণ করা যায়নি (পরীক্ষা লকড বা অনুমতি সীমাবদ্ধ)।',
          'error'
        );
        return false;
      }
      if (body?.data?.examRemarks && typeof body.data.examRemarks === 'object') {
        setExamRemarksByTenant((prev) => {
          safeStorage.setItem(
            `cdhnms_ai_remarks_${targetInstId}`,
            JSON.stringify(body.data.examRemarks)
          );
          return { ...prev, [targetInstId]: body.data.examRemarks };
        });
      }
      invalidateSettingsBundleCache(targetInstId);
      return true;
    } catch (err) {
      console.warn('Exam remarks atomic sync failed:', err);
      setExamRemarksByTenant((prev) => ({ ...prev, [targetInstId]: prevMap }));
      safeStorage.setItem(`cdhnms_ai_remarks_${targetInstId}`, JSON.stringify(prevMap));
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় মন্তব্য সংরক্ষিত হয়নি।', 'error');
      return false;
    }
  };

  const removeExamRemarksLocally = (examId: string, targetInstId?: string) => {
    const inst = targetInstId || currentInstId || 'inst-001';
    const prefix = `${examId}::`;
    setExamRemarksByTenant((prev) => {
      const cur = prev[inst] || {};
      const next: Record<string, string> = {};
      for (const [k, v] of Object.entries(cur)) {
        if (!k.startsWith(prefix)) next[k] = v;
      }
      safeStorage.setItem(`cdhnms_ai_remarks_${inst}`, JSON.stringify(next));
      return { ...prev, [inst]: next };
    });
  };

  const mergeExamRemarksLocally = (remarksToMerge: Record<string, string>, targetInstId?: string) => {
    if (!remarksToMerge || Object.keys(remarksToMerge).length === 0) return;
    const inst = targetInstId || currentInstId || 'inst-001';
    setExamRemarksByTenant((prev) => {
      const cur = prev[inst] || {};
      const next = { ...cur, ...remarksToMerge };
      safeStorage.setItem(`cdhnms_ai_remarks_${inst}`, JSON.stringify(next));
      return { ...prev, [inst]: next };
    });
  };

  const getExamRemark = (examId: string, studentId: string, altStudentId?: string): string => {
    const map = examRemarksByTenant[currentInstId] || {};
    if (examId) {
      if (studentId && map[`${examId}::${studentId}`] !== undefined) {
        return map[`${examId}::${studentId}`];
      }
      if (altStudentId && map[`${examId}::${altStudentId}`] !== undefined) {
        return map[`${examId}::${altStudentId}`];
      }
      return '';
    }
    if (studentId && map[studentId] !== undefined) return map[studentId];
    if (altStudentId && map[altStudentId] !== undefined) return map[altStudentId];
    return '';
  };

  const saveExamRemark = async (
    examId: string,
    studentId: string,
    remark: string,
    altStudentId?: string
  ): Promise<boolean> => {
    const targetInstId = currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInstId, 'মন্তব্য সংরক্ষণ')) return false;
    if (isExamLockedLocally(examId)) {
      showToast('এই পরীক্ষার ফলাফল লক বা প্রকাশিত রয়েছে; মন্তব্য পরিবর্তন করা যাবে না।', 'warning');
      return false;
    }
    const trimmed = String(remark || '').trim();
    const key = examId ? `${examId}::${studentId}` : studentId;
    const currentMap = examRemarksByTenant[targetInstId] || {};
    const nextMap: Record<string, string> = { ...currentMap };
    if (trimmed) {
      nextMap[key] = trimmed;
      if (examId && altStudentId && altStudentId !== studentId) {
        nextMap[`${examId}::${altStudentId}`] = trimmed;
      }
    } else {
      delete nextMap[key];
      if (examId && altStudentId && altStudentId !== studentId) {
        delete nextMap[`${examId}::${altStudentId}`];
      }
    }
    setExamRemarksByTenant((prev) => ({ ...prev, [targetInstId]: nextMap }));
    safeStorage.setItem(`cdhnms_ai_remarks_${targetInstId}`, JSON.stringify(nextMap));
    return syncExamRemarksAtomicToServer(
      examId,
      [{ studentId, altStudentId, remark: trimmed }],
      currentMap,
      targetInstId
    );
  };

  const saveExamRemarksBatch = async (
    examId: string,
    entries: Array<{ studentId: string; altStudentId?: string; remark: string }>
  ): Promise<boolean> => {
    const targetInstId = currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInstId, 'মন্তব্য সংরক্ষণ')) return false;
    if (isExamLockedLocally(examId)) {
      showToast('এই পরীক্ষার ফলাফল লক বা প্রকাশিত রয়েছে; মন্তব্য পরিবর্তন করা যাবে না।', 'warning');
      return false;
    }
    const currentMap = examRemarksByTenant[targetInstId] || {};
    const nextMap: Record<string, string> = { ...currentMap };
    const cleanedEntries: Array<{ studentId: string; altStudentId?: string; remark: string }> = [];
    entries.forEach(({ studentId, altStudentId, remark }) => {
      const trimmed = String(remark || '').trim();
      if (!studentId) return;
      const key = examId ? `${examId}::${studentId}` : studentId;
      if (trimmed) {
        nextMap[key] = trimmed;
        if (examId && altStudentId && altStudentId !== studentId) {
          nextMap[`${examId}::${altStudentId}`] = trimmed;
        }
      } else {
        delete nextMap[key];
        if (examId && altStudentId && altStudentId !== studentId) {
          delete nextMap[`${examId}::${altStudentId}`];
        }
      }
      cleanedEntries.push({ studentId, altStudentId, remark: trimmed });
    });
    if (cleanedEntries.length === 0) return false;
    setExamRemarksByTenant((prev) => ({ ...prev, [targetInstId]: nextMap }));
    safeStorage.setItem(`cdhnms_ai_remarks_${targetInstId}`, JSON.stringify(nextMap));
    return syncExamRemarksAtomicToServer(examId, cleanedEntries, currentMap, targetInstId);
  };

  return {
    examRemarks,
    hydrateExamRemarks,
    getExamRemark,
    saveExamRemark,
    saveExamRemarksBatch,
    removeExamRemarksLocally,
    mergeExamRemarksLocally,
  };
}
