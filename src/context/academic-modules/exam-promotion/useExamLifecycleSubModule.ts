import React from 'react';
import {
  Exam,
  ExamMarkItem,
  ExamSeatingPlan,
  Institution,
  OfflineSyncQueueItem,
} from '../../../types';
import {
  safeStorage,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../../utils/safeStorage';
import { buildSemesterModeExams } from './semesterExamTemplates';
import { isMadrasaCategory } from '../../../utils/institutionCategory';

interface UseExamLifecycleSubModuleParams {
  currentInstId: string;
  institution: Institution;
  isOnline?: boolean;
  exams: Exam[];
  setExams: React.Dispatch<React.SetStateAction<Exam[]>>;
  examMarks: ExamMarkItem[];
  setExamMarks: React.Dispatch<React.SetStateAction<ExamMarkItem[]>>;
  seatingPlans: ExamSeatingPlan[];
  setSeatingPlans: React.Dispatch<React.SetStateAction<ExamSeatingPlan[]>>;
  examRemarks?: Record<string, string>;
  removeExamRemarksLocally?: (examId: string, targetInstId?: string) => void;
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
  moveToRecycleBin?: (item: any) => void;
  setOfflineSyncQueue?: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function useExamLifecycleSubModule({
  currentInstId,
  institution,
  isOnline,
  exams,
  setExams,
  examMarks,
  setExamMarks,
  seatingPlans,
  setSeatingPlans,
  examRemarks,
  removeExamRemarksLocally,
  checkTenantAccess,
  showToast,
  addAuditLog,
  moveToRecycleBin,
  setOfflineSyncQueue,
}: UseExamLifecycleSubModuleParams) {
  const isDeviceOnline = () =>
    isOnline !== false && (typeof navigator === 'undefined' || navigator.onLine);

  const enqueueExamOffline = (
    item: Omit<OfflineSyncQueueItem, 'id' | 'created_at' | 'synced' | 'retry_count'>
  ) => {
    if (!setOfflineSyncQueue) return;
    setOfflineSyncQueue((prev) => [
      ...prev,
      {
        ...item,
        id: `q-exm-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        created_at: new Date().toISOString(),
        synced: false,
        retry_count: 0,
      },
    ]);
  };

  const addExam = async (data: Omit<Exam, 'id'>): Promise<Exam | null> => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInst, 'তৈরি')) {
      return null;
    }
    const newExam: Exam = {
      ...data,
      id: `ex-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      institution_id: targetInst,
      title_bn: data.title_bn || data.title,
    };
    const removeOptimisticExam = () => {
      setExams((prev) => {
        const next = prev.filter((e) => e.id !== newExam.id);
        safeStorage.setItem('cdhnms_exams', JSON.stringify(next));
        return next;
      });
    };
    setExams((prev) => {
      const next = [...prev, newExam];
      safeStorage.setItem('cdhnms_exams', JSON.stringify(next));
      return next;
    });

    const queueCreate = () => {
      enqueueExamOffline({
        entity_type: 'exam',
        action: 'CREATE',
        endpoint: '/api/exams',
        method: 'POST',
        institution_id: targetInst,
        summary_bn: `নতুন পরীক্ষা: ${newExam.title_bn || newExam.title}`,
        payload: newExam,
      });
      showToast('অফলাইন মোডে পরীক্ষা ডিভাইসে সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      return newExam;
    };

    if (!isDeviceOnline()) {
      return queueCreate();
    }

    try {
      const res = await fetchWithAuthRetry(
        '/api/exams',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newExam),
        },
        newExam.institution_id
      );
      if (!res.ok) {
        if (res.status >= 500) {
          return queueCreate();
        }
        const errJson = await res.json().catch(() => null);
        removeOptimisticExam();
        showToast(errJson?.error || 'নতুন পরীক্ষা তৈরি করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।', 'error');
        return null;
      }
      invalidateSettingsBundleCache(newExam.institution_id);
      addAuditLog(
        'CREATE',
        'EXAM_MANAGEMENT',
        newExam.id,
        `নতুন পরীক্ষা ${newExam.title_bn || newExam.title} যোগ করা হয়েছে।`
      );
      showToast('নতুন পরীক্ষা সফলভাবে তৈরি হয়েছে।', 'success');
      return newExam;
    } catch (err) {
      console.warn('Exam create queued offline:', err);
      return queueCreate();
    }
  };

  const updateExam = async (id: string, updated: Partial<Exam>): Promise<boolean> => {
    const target = exams.find((e) => e.id === id);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const targetInstId = target.institution_id || currentInstId;
    const patchPayload: Partial<Exam> = {
      ...updated,
      ...(updated.title_bn !== undefined || updated.title !== undefined
        ? { title_bn: updated.title_bn || updated.title || target.title_bn }
        : {}),
    };
    const mergedExam = {
      ...target,
      ...patchPayload,
    };
    const prevSnapshot = exams;
    setExams((prev) => {
      const next = prev.map((e) => (e.id === id ? mergedExam : e));
      safeStorage.setItem('cdhnms_exams', JSON.stringify(next));
      return next;
    });

    const queueUpdate = () => {
      enqueueExamOffline({
        entity_type: 'exam',
        action: 'UPDATE',
        endpoint: `/api/exams/${encodeURIComponent(id)}`,
        method: 'PUT',
        institution_id: targetInstId,
        summary_bn: `পরীক্ষা আপডেট: ${mergedExam.title_bn || mergedExam.title || id}`,
        payload: patchPayload,
      });
      showToast('অফলাইন মোডে পরীক্ষার তথ্য সংরক্ষিত হয়েছে। অনলাইনে এলে অটো সিঙ্ক হবে।', 'info');
      return true;
    };

    if (!isDeviceOnline()) {
      return queueUpdate();
    }

    try {
      const res = await fetchWithAuthRetry(
        `/api/exams/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patchPayload),
        },
        targetInstId
      );
      if (!res.ok) {
        if (res.status >= 500) {
          return queueUpdate();
        }
        const errJson = await res.json().catch(() => null);
        setExams(prevSnapshot);
        safeStorage.setItem('cdhnms_exams', JSON.stringify(prevSnapshot));
        showToast(errJson?.error || 'পরীক্ষার তথ্য হালনাগাদ করা যায়নি।', 'error');
        return false;
      }
      invalidateSettingsBundleCache(targetInstId);
      addAuditLog('UPDATE', 'EXAM_MANAGEMENT', id, 'পরীক্ষার তথ্য হালনাগাদ করা হয়েছে।');
      showToast('পরীক্ষার তথ্য সফলভাবে সংরক্ষিত হয়েছে।', 'success');
      return true;
    } catch (err) {
      console.warn('Exam update queued offline:', err);
      return queueUpdate();
    }
  };

  const deleteExam = async (id: string): Promise<boolean> => {
    const target = exams.find((e) => e.id === id);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return false;
    const targetInst = target.institution_id || currentInstId || 'inst-001';
    const relatedMarks = examMarks.filter(
      (m) => m.exam_id === id && (m.institution_id || 'inst-001') === targetInst
    );
    const relatedPlans = seatingPlans.filter(
      (p) => p.exam_id === id && (p.institution_id || 'inst-001') === targetInst
    );

    const prevExams = exams;
    const prevMarks = examMarks;
    const prevPlans = seatingPlans;

    setExams((prev) => {
      const next = prev.filter((e) => !(e.id === id && (e.institution_id || 'inst-001') === targetInst));
      safeStorage.setItem('cdhnms_exams', JSON.stringify(next));
      return next;
    });
    setExamMarks((prev) => {
      const next = prev.filter((m) => !(m.exam_id === id && (m.institution_id || 'inst-001') === targetInst));
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(next));
      return next;
    });

    try {
      const delTargetInst = target.institution_id || currentInstId;
      const res = await fetchWithAuthRetry(
        `/api/exams/${encodeURIComponent(id)}`,
        { method: 'DELETE' },
        delTargetInst
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        setExams(prevExams);
        setExamMarks(prevMarks);
        setSeatingPlans(prevPlans);
        safeStorage.setItem('cdhnms_exams', JSON.stringify(prevExams));
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevMarks));
        safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(prevPlans));
        showToast(errJson?.error || 'পরীক্ষা মুছে ফেলা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।', 'error');
        return false;
      }

      const relatedRemarks: Record<string, string> = {};
      if (examRemarks && typeof examRemarks === 'object') {
        const prefix = `${id}::`;
        for (const [k, v] of Object.entries(examRemarks)) {
          if (k.startsWith(prefix) && typeof v === 'string' && v.trim()) {
            relatedRemarks[k] = v;
          }
        }
      }

      if (moveToRecycleBin) {
        moveToRecycleBin({
          item_type: 'exam',
          item_id: target.id,
          item_name: target.title_bn || target.title,
          item_subtext: `${target.academic_session || (target as any).academic_year || ''} • ${target.exam_type || ''}`,
          item_data: {
            ...target,
            _deleted_marks: relatedMarks,
            _deleted_seating_plans: relatedPlans,
            _deleted_remarks: relatedRemarks,
          },
          institution_id: targetInst,
        });
      }

      const nextSeatingPlans = prevPlans.filter(
        (p) => !(p.exam_id === id && (p.institution_id || 'inst-001') === targetInst)
      );
      setSeatingPlans(nextSeatingPlans);
      safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(nextSeatingPlans));
      removeExamRemarksLocally?.(id, targetInst);

      invalidateSettingsBundleCache(delTargetInst);
      addAuditLog(
        'DELETE',
        'EXAM_MANAGEMENT',
        id,
        'পরীক্ষা ও সংশ্লিষ্ট নম্বরপত্র মুছে ফেলা হয়েছে।'
      );
      showToast('পরীক্ষা সফলভাবে মুছে ফেলা হয়েছে।', 'info');
      return true;
    } catch (err) {
      console.warn('API sync failed:', err);
      setExams(prevExams);
      setExamMarks(prevMarks);
      setSeatingPlans(prevPlans);
      safeStorage.setItem('cdhnms_exams', JSON.stringify(prevExams));
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevMarks));
      safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(prevPlans));
      showToast('সার্ভারে সংযোগ ব্যর্থ হওয়ায় পরীক্ষা মোছা বাতিল করা হয়েছে।', 'error');
      return false;
    }
  };

  const syncExamsForSemesterMode = (
    mode: '2-semester' | '3-semester' | '4-semester',
    sessionYear?: string
  ): Exam[] => {
    if (!checkTenantAccess(currentInstId, 'সম্পাদনা')) return [];
    const yr = sessionYear || institution?.current_session || '2026';
    const newExams = buildSemesterModeExams(mode, yr, currentInstId);

    const existingTenantExams = exams.filter(
      (e) => (e.institution_id || 'inst-001') === currentInstId
    );
    const existingIds = new Set(existingTenantExams.map((e) => e.id));
    const existingSessionTypes = new Set(
      existingTenantExams
        .filter((e) => String(e.academic_session || '').trim() === String(yr).trim())
        .map((e) => String(e.exam_type || '').toLowerCase())
    );

    const missingExamsToAdd = newExams.filter(
      (slot) =>
        !existingIds.has(slot.id) &&
        !existingSessionTypes.has(String(slot.exam_type || '').toLowerCase())
    );

    if (missingExamsToAdd.length > 0) {
      setExams((prev) => {
        const prevIds = new Set(prev.map((e) => e.id));
        const uniqueToAdd = missingExamsToAdd.filter((slot) => !prevIds.has(slot.id));
        if (uniqueToAdd.length === 0) return prev;
        const nextExams = [...prev, ...uniqueToAdd];
        safeStorage.setItem('cdhnms_exams', JSON.stringify(nextExams));
        return nextExams;
      });

      missingExamsToAdd.forEach((examItem) => {
        fetchWithAuthRetry(
          '/api/exams',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...examItem, institution_id: currentInstId }),
          },
          currentInstId
        )
          .then(async (res) => {
            if (!res.ok) {
              const errJson = await res.json().catch(() => null);
              setExams((prev) => {
                const rolled = prev.filter((e) => e.id !== examItem.id);
                safeStorage.setItem('cdhnms_exams', JSON.stringify(rolled));
                return rolled;
              });
              showToast(errJson?.error || 'পরীক্ষার স্লট তৈরি করা যায়নি।', 'error');
              return;
            }
            invalidateSettingsBundleCache(currentInstId);
          })
          .catch((err) => {
            console.warn('Semester exam server sync failed:', err);
            setExams((prev) => {
              const rolled = prev.filter((e) => e.id !== examItem.id);
              safeStorage.setItem('cdhnms_exams', JSON.stringify(rolled));
              return rolled;
            });
          });
      });
    }

    addAuditLog(
      'UPDATE',
      'ACADEMIC_SETTINGS',
      'EXAM_MODE',
      missingExamsToAdd.length > 0
        ? `পরীক্ষা মোড সিঙ্ক সম্পন্ন (${mode}): বিদ্যমান কাস্টম পরীক্ষা অক্ষত রেখে ${missingExamsToAdd.length}টি মিসিং পরীক্ষা যোগ করা হয়েছে`
        : `পরীক্ষা মোড সিঙ্ক সম্পন্ন (${mode}): বিদ্যমান সকল কাস্টম পরীক্ষা অক্ষত রাখা হয়েছে`
    );
    return [...existingTenantExams, ...missingExamsToAdd];
  };

  const lockExamResults = async (examId: string): Promise<boolean> => {
    const target = exams.find((e) => e.id === examId);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const targetInst = target.institution_id || currentInstId || 'inst-001';

    const prevExams = exams;
    const prevMarks = examMarks;

    setExams((prev) => {
      const next = prev.map((e) =>
        e.id === examId && (e.institution_id || 'inst-001') === targetInst
          ? { ...e, status: 'Marks Locked' as const }
          : e
      );
      safeStorage.setItem('cdhnms_exams', JSON.stringify(next));
      return next;
    });
    setExamMarks((prev) => {
      const updated = prev.map((m) =>
        m.exam_id === examId && (m.institution_id || 'inst-001') === targetInst
          ? { ...m, is_locked: true }
          : m
      );
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
      return updated;
    });

    try {
      const res = await fetchWithAuthRetry(
        `/api/exams/${encodeURIComponent(examId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'Marks Locked' }),
        },
        targetInst
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        setExams(prevExams);
        setExamMarks(prevMarks);
        safeStorage.setItem('cdhnms_exams', JSON.stringify(prevExams));
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevMarks));
        showToast(errJson?.error || 'ফলাফল লক করা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।', 'error');
        return false;
      }
      invalidateSettingsBundleCache(targetInst);
      addAuditLog(
        'UPDATE',
        'EXAM_MANAGEMENT',
        examId,
        'পরীক্ষার ফলাফল লক করা হয়েছে (পরীক্ষা নিয়ন্ত্রক অনুমোদনের জন্য প্রস্তুত)।'
      );
      showToast('ফলাফল লক করা হয়েছে। প্রিন্সিপাল অনুমোদনের জন্য অপেক্ষমান।', 'warning');
      return true;
    } catch (err) {
      console.warn('API sync failed:', err);
      setExams(prevExams);
      setExamMarks(prevMarks);
      safeStorage.setItem('cdhnms_exams', JSON.stringify(prevExams));
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevMarks));
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় লক স্ট্যাটাস রোলব্যাক করা হয়েছে।', 'error');
      return false;
    }
  };

  const approveAndPublishResults = async (examId: string): Promise<boolean> => {
    const target = exams.find((e) => e.id === examId);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'অনুমোদন')) return false;
    const targetInst = target.institution_id || currentInstId || 'inst-001';

    const prevExams = exams;
    const prevMarks = examMarks;
    setExams((prev) => {
      const next = prev.map((e) =>
        e.id === examId && (e.institution_id || 'inst-001') === targetInst
          ? { ...e, status: 'Published' as const, approved_by_principal: true }
          : e
      );
      safeStorage.setItem('cdhnms_exams', JSON.stringify(next));
      return next;
    });
    setExamMarks((prev) => {
      const updated = prev.map((m) =>
        m.exam_id === examId && (m.institution_id || 'inst-001') === targetInst
          ? { ...m, is_locked: true }
          : m
      );
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
      return updated;
    });

    try {
      const res = await fetchWithAuthRetry(
        `/api/exams/${encodeURIComponent(examId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'Published', approved_by_principal: true }),
        },
        targetInst
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        setExams(prevExams);
        setExamMarks(prevMarks);
        safeStorage.setItem('cdhnms_exams', JSON.stringify(prevExams));
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevMarks));
        showToast(errJson?.error || 'ফলাফল প্রকাশ করা যায়নি। অনুগ্রহ করে পুনরায় চেষ্টা করুন।', 'error');
        return false;
      }
      invalidateSettingsBundleCache(targetInst);
      const isMadrasa = isMadrasaCategory(institution?.category);
      addAuditLog(
        'APPROVE',
        'RESULT_MANAGEMENT',
        examId,
        `${isMadrasa ? 'মুহতামিম/অধ্যক্ষ' : 'অধ্যক্ষ/প্রধান শিক্ষক'} কর্তৃক ফলাফল চূড়ান্ত অনুমোদন ও প্রকাশ করা হয়েছে।`
      );
      showToast(
        'ফলাফল সফলভাবে প্রকাশিত হয়েছে! শিক্ষার্থী ও অভিভাবকরা এখন মার্কশিট দেখতে পারবেন।',
        'success'
      );
      return true;
    } catch (err) {
      console.warn('API sync failed:', err);
      setExams(prevExams);
      setExamMarks(prevMarks);
      safeStorage.setItem('cdhnms_exams', JSON.stringify(prevExams));
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevMarks));
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় ফলাফল প্রকাশ রোলব্যাক করা হয়েছে।', 'error');
      return false;
    }
  };

  const unlockExamResults = async (examId: string, unlockReason?: string): Promise<boolean> => {
    const target = exams.find((e) => e.id === examId);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return false;
    const cleanReason = String(unlockReason || '').trim();
    if (cleanReason.length < 8) {
      showToast('ফলাফল আনলক করতে ন্যূনতম ৮ অক্ষরের সুনির্দিষ্ট কারণ উল্লেখ করুন।', 'warning');
      return false;
    }
    const targetInst = target.institution_id || currentInstId || 'inst-001';

    const prevExams = exams;
    const prevMarks = examMarks;

    setExams((prev) => {
      const next = prev.map((e) =>
        e.id === examId && (e.institution_id || 'inst-001') === targetInst
          ? {
              ...e,
              status: 'Ongoing' as const,
              approved_by_principal: false,
              last_unlock_reason: cleanReason,
            }
          : e
      );
      safeStorage.setItem('cdhnms_exams', JSON.stringify(next));
      return next;
    });
    setExamMarks((prev) => {
      const updated = prev.map((m) =>
        m.exam_id === examId && (m.institution_id || 'inst-001') === targetInst
          ? { ...m, is_locked: false }
          : m
      );
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(updated));
      return updated;
    });

    try {
      const res = await fetchWithAuthRetry(
        `/api/exams/${encodeURIComponent(examId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            status: 'Ongoing',
            approved_by_principal: false,
            unlock_reason: cleanReason,
          }),
        },
        targetInst
      );
      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        setExams(prevExams);
        setExamMarks(prevMarks);
        safeStorage.setItem('cdhnms_exams', JSON.stringify(prevExams));
        safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevMarks));
        showToast(errJson?.error || 'ফলাফল আনলক করা সম্ভব হয়নি।', 'error');
        return false;
      }
      invalidateSettingsBundleCache(targetInst);
      addAuditLog(
        'OVERRIDE',
        'EXAM_MANAGEMENT',
        examId,
        `পরীক্ষার নম্বর এন্ট্রি পুনরায় আনলক করা হয়েছে। কারণ: ${cleanReason}`
      );
      showToast('পরীক্ষার ফলাফল আনলক করা হয়েছে। এখন নম্বর সম্পাদনা করা যাবে।', 'info');
      return true;
    } catch (err) {
      console.warn('API sync failed:', err);
      setExams(prevExams);
      setExamMarks(prevMarks);
      safeStorage.setItem('cdhnms_exams', JSON.stringify(prevExams));
      safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(prevMarks));
      showToast('সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় আনলক রোলব্যাক করা হয়েছে।', 'error');
      return false;
    }
  };

  return {
    addExam,
    updateExam,
    deleteExam,
    syncExamsForSemesterMode,
    lockExamResults,
    unlockExamResults,
    approveAndPublishResults,
  };
}
