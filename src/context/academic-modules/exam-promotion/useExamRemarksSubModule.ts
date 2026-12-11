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

  const syncExamRemarksAtomicToServer = (
    examId: string,
    entries: Array<{ studentId: string; altStudentId?: string; remark: string }>,
    prevMap: Record<string, string>,
    targetInstId: string
  ) => {
    if (!examId) return;
    fetchWithAuthRetry(
      `/api/exams/${encodeURIComponent(examId)}/remarks`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entries }),
      },
      targetInstId
    )
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || body?.success === false) {
          setExamRemarksByTenant((prev) => ({ ...prev, [targetInstId]: prevMap }));
          safeStorage.setItem(`cdhnms_ai_remarks_${targetInstId}`, JSON.stringify(prevMap));
          showToast(
            body?.error || 'মন্তব্য সংরক্ষণ করা যায়নি (পরীক্ষা লকড বা অনুমতি সীমাবদ্ধ)।',
            'error'
          );
          return;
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
      })
      .catch((err) => console.warn('Exam remarks atomic sync fallback:', err));
  };

  const getExamRemark = (examId: string, studentId: string, altStudentId?: string): string => {
    const map = examRemarksByTenant[currentInstId] || {};
    if (examId && studentId && map[`${examId}::${studentId}`] !== undefined) {
      return map[`${examId}::${studentId}`];
    }
    if (examId && altStudentId && map[`${examId}::${altStudentId}`] !== undefined) {
      return map[`${examId}::${altStudentId}`];
    }
    // Backward-compatible fallback for older remarks saved before examId scoping
    if (studentId && map[studentId] !== undefined) return map[studentId];
    if (altStudentId && map[altStudentId] !== undefined) return map[altStudentId];
    return '';
  };

  const saveExamRemark = (
    examId: string,
    studentId: string,
    remark: string,
    altStudentId?: string
  ) => {
    const targetInstId = currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInstId, 'মন্তব্য সংরক্ষণ')) return;
    if (isExamLockedLocally(examId)) {
      showToast('এই পরীক্ষার ফলাফল লক বা প্রকাশিত রয়েছে; মন্তব্য পরিবর্তন করা যাবে না।', 'warning');
      return;
    }
    const trimmed = String(remark || '').trim();
    const key = examId ? `${examId}::${studentId}` : studentId;
    setExamRemarksByTenant((prev) => {
      const currentMap = prev[targetInstId] || {};
      const nextMap: Record<string, string> = {
        ...currentMap,
        [key]: trimmed,
      };
      if (examId && altStudentId && altStudentId !== studentId) {
        nextMap[`${examId}::${altStudentId}`] = trimmed;
      }
      safeStorage.setItem(`cdhnms_ai_remarks_${targetInstId}`, JSON.stringify(nextMap));
      syncExamRemarksAtomicToServer(
        examId,
        [{ studentId, altStudentId, remark: trimmed }],
        currentMap,
        targetInstId
      );
      return { ...prev, [targetInstId]: nextMap };
    });
  };

  const saveExamRemarksBatch = (
    examId: string,
    entries: Array<{ studentId: string; altStudentId?: string; remark: string }>
  ) => {
    const targetInstId = currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInstId, 'মন্তব্য সংরক্ষণ')) return;
    if (isExamLockedLocally(examId)) {
      showToast('এই পরীক্ষার ফলাফল লক বা প্রকাশিত রয়েছে; মন্তব্য পরিবর্তন করা যাবে না।', 'warning');
      return;
    }
    setExamRemarksByTenant((prev) => {
      const currentMap = prev[targetInstId] || {};
      const nextMap: Record<string, string> = { ...currentMap };
      const cleanedEntries: Array<{ studentId: string; altStudentId?: string; remark: string }> = [];
      entries.forEach(({ studentId, altStudentId, remark }) => {
        const trimmed = String(remark || '').trim();
        if (!studentId) return;
        const key = examId ? `${examId}::${studentId}` : studentId;
        nextMap[key] = trimmed;
        if (examId && altStudentId && altStudentId !== studentId) {
          nextMap[`${examId}::${altStudentId}`] = trimmed;
        }
        cleanedEntries.push({ studentId, altStudentId, remark: trimmed });
      });
      safeStorage.setItem(`cdhnms_ai_remarks_${targetInstId}`, JSON.stringify(nextMap));
      if (cleanedEntries.length > 0) {
        syncExamRemarksAtomicToServer(examId, cleanedEntries, currentMap, targetInstId);
      }
      return { ...prev, [targetInstId]: nextMap };
    });
  };

  return {
    examRemarks,
    hydrateExamRemarks,
    getExamRemark,
    saveExamRemark,
    saveExamRemarksBatch,
  };
}
