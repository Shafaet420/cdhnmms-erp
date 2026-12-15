import React from 'react';
import { Exam, ExamMarkItem } from '../../../types';
import {
  safeStorage,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../../utils/safeStorage';

interface UseExamMarksSubModuleParams {
  currentInstId: string;
  exams: Exam[];
  examMarks: ExamMarkItem[];
  setExamMarks: React.Dispatch<React.SetStateAction<ExamMarkItem[]>>;
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
}

export function useExamMarksSubModule({
  currentInstId,
  exams,
  examMarks,
  setExamMarks,
  checkTenantAccess,
  showToast,
  addAuditLog,
}: UseExamMarksSubModuleParams) {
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
      id: (item as any).id || `mrk-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      institution_id: item.institution_id || currentInstId || 'inst-001',
    }));

    // Keep previous snapshot in case server rejects validation (4xx)
    let previousSnapshot: ExamMarkItem[] | null = null;

    setExamMarks((prev) => {
      previousSnapshot = prev;
      const updated = [...prev];
      processed.forEach((item: any) => {
        const itemInst = item.institution_id || currentInstId || 'inst-001';
        const candidateIds = new Set(
          [item.student_id, item.student_record_id, item.alt_student_id].filter(Boolean).map(String)
        );
        const matchIndices: number[] = [];
        updated.forEach((m: any, idx) => {
          if ((m.institution_id || 'inst-001') !== itemInst) return;
          if (m.exam_id !== item.exam_id || m.subject_id !== item.subject_id) return;
          const mIds = [m.student_id, m.student_record_id, m.alt_student_id].filter(Boolean).map(String);
          const idMatched = mIds.some((mid) => candidateIds.has(mid));
          const rollMatched = Boolean(
            !idMatched &&
            candidateIds.size === 0 &&
            item.class_id &&
            m.class_id === item.class_id &&
            m.roll_no === item.roll_no
          );
          if (idMatched || rollMatched) {
            matchIndices.push(idx);
          }
        });

        if (matchIndices.length > 0) {
          const primaryIdx = matchIndices[0];
          if (updated[primaryIdx].is_locked) return;
          updated[primaryIdx] = { ...updated[primaryIdx], ...item };
          // Remove any legacy duplicate entries for the same student+exam+subject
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
        const errJson = await res.json().catch(() => null);
        const errMsg =
          errJson?.error ||
          (res.status === 401 || res.status === 403
            ? 'নম্বর সংরক্ষণের অনুমতি নেই বা সেশন মেয়াদোত্তীর্ণ হয়েছে।'
            : 'সার্ভারে নম্বর সংরক্ষণ ব্যর্থ হয়েছে। অনুগ্রহ করে পুনরায় চেষ্টা করুন।');

        // Rollback optimistic local state on any server error (4xx or 5xx)
        if (previousSnapshot) {
          const rollback = previousSnapshot;
          setExamMarks(rollback);
          safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(rollback));
        }

        if (!options?.silentToast) {
          showToast(errMsg, 'error');
        }
        return { success: false, synced: false, count: 0, error: errMsg };
      }

      const okJson = await res.json().catch(() => null);
      if (Array.isArray(okJson?.data) && okJson.data.length > 0) {
        const serverRecalc = okJson.data;
        setExamMarks((prev) => {
          const updated = [...prev];
          serverRecalc.forEach((srv: any) => {
            const idx = updated.findIndex(
              (m: any) =>
                (m.institution_id || 'inst-001') === (srv.institution_id || targetInstId) &&
                m.exam_id === srv.exam_id &&
                m.subject_id === srv.subject_id &&
                (m.student_id === srv.student_id ||
                  (srv.student_record_id && (m as any).student_record_id === srv.student_record_id))
            );
            if (idx >= 0) {
              updated[idx] = { ...updated[idx], ...srv };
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
      console.warn('Exam marks API sync failed:', err);
      if (previousSnapshot) {
        const rollback = previousSnapshot;
        setExamMarks(rollback);
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(rollback));
      }
      const errMsg = 'সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় নম্বর সংরক্ষিত হয়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।';
      if (!options?.silentToast) {
        showToast(errMsg, 'error');
      }
      return { success: false, synced: false, count: 0, error: errMsg };
    }
  };

  const updateMarksheetRecord = async (record: Partial<ExamMarkItem> & { id?: string }): Promise<boolean> => {
    if (!record.id) return false;
    const target = examMarks.find((m) => m.id === record.id);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const targetInst = target.institution_id || record.institution_id || currentInstId || 'inst-001';
    const parentExam = exams.find(
      (e) => e.id === target.exam_id && (e.institution_id || 'inst-001') === targetInst
    );
    if (target.is_locked || parentExam?.status === 'Marks Locked' || parentExam?.status === 'Published') {
      showToast('এই পরীক্ষার ফলাফল লকড বা প্রকাশিত আছে। নম্বর সম্পাদনা করতে আগে আনলক করুন।', 'warning');
      return false;
    }
    const mergedItem: ExamMarkItem = {
      ...target,
      ...record,
      institution_id: targetInst,
    };
    const prevSnapshot = examMarks;
    setExamMarks((prev) => {
      const updated = prev.map((m) => (m.id === record.id ? mergedItem : m));
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
      return updated;
    });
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
        const errJson = await res.json().catch(() => null);
        setExamMarks(prevSnapshot);
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevSnapshot));
        showToast(errJson?.error || 'নম্বরপত্র হালনাগাদ করা যায়নি।', 'error');
        return false;
      }
      const okJson = await res.json().catch(() => null);
      if (Array.isArray(okJson?.data) && okJson.data.length > 0) {
        const srv = okJson.data[0];
        setExamMarks((prev) => {
          const updated = prev.map((m) => (m.id === record.id ? { ...m, ...srv } : m));
          safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
          return updated;
        });
      }
      invalidateSettingsBundleCache(targetInst);
      showToast('নম্বরপত্র সফলভাবে হালনাগাদ করা হয়েছে।', 'success');
      return true;
    } catch (err) {
      console.warn('Marksheet update sync failed:', err);
      setExamMarks(prevSnapshot);
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevSnapshot));
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় পরিবর্তন রোলব্যাক করা হয়েছে।', 'error');
      return false;
    }
  };

  return {
    saveMarks,
    updateMarksheetRecord,
  };
}
