import { useState, useEffect } from 'react';
import { DailyDiaryItem, Student } from '../../../types';
import {
  safeStorage,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../../utils/safeStorage';
import { initialDailyDiaries } from '../../../mock/initialData';

interface UseDailyDiarySubModuleParams {
  currentInstId: string;
  students: Student[];
  tenantStudents: Student[];
  selectedStudentId?: string;
  currentUserDetails?: any;
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
}

export function useDailyDiarySubModule({
  currentInstId,
  students,
  tenantStudents,
  selectedStudentId,
  currentUserDetails,
  checkTenantAccess,
  showToast,
  addAuditLog,
}: UseDailyDiarySubModuleParams) {
  const [dailyDiaries, setDailyDiaries] = useState<DailyDiaryItem[]>(() => {
    const saved = safeStorage.getItem('cdhnms_daily_diaries');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const savedInsts = new Set(
            parsed.map((d: DailyDiaryItem) => d.institution_id || 'inst-001')
          );
          const missing = initialDailyDiaries.filter(
            (d) => !savedInsts.has(d.institution_id || 'inst-001')
          );
          return missing.length > 0 ? [...parsed, ...missing] : parsed;
        }
      } catch (e) {
        console.error('Failed to parse cdhnms_daily_diaries', e);
      }
    }
    return initialDailyDiaries;
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_daily_diaries', JSON.stringify(dailyDiaries));
  }, [dailyDiaries]);

  const mergeServerDiaries = (serverTenantDiaries: DailyDiaryItem[], targetInstId: string) => {
    if (!Array.isArray(serverTenantDiaries)) return;
    setDailyDiaries((prev) => {
      const otherTenants = prev.filter((d) => (d.institution_id || 'inst-001') !== targetInstId);
      return [...serverTenantDiaries, ...otherTenants];
    });
  };

  const addDailyDiary = (entry: Omit<DailyDiaryItem, 'id'>) => {
    const targetInst = entry.institution_id || currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInst, 'ডাইরী যুক্ত করা')) return undefined;
    const newEntry: DailyDiaryItem = {
      ...entry,
      id: `dry-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      institution_id: targetInst,
    };
    setDailyDiaries((prev) => [newEntry, ...prev]);
    fetchWithAuthRetry(
      '/api/settings/daily-diaries',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newEntry),
      },
      targetInst
    )
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          setDailyDiaries((prev) => prev.filter((d) => d.id !== newEntry.id));
          showToast(
            json?.error || 'সার্ভারে ডাইরী সংরক্ষণ করা যায়নি। পরিবর্তনটি বাতিল করা হয়েছে।',
            'error'
          );
          return;
        }
        invalidateSettingsBundleCache(targetInst);
        if (json?.success && Array.isArray(json?.data?.dailyDiaries)) {
          mergeServerDiaries(json.data.dailyDiaries, targetInst);
        }
        addAuditLog(
          'CREATE',
          'DAILY_DIARY',
          newEntry.id,
          `${entry.subject_name} এর জন্য দৈনিক পাঠ ও বাড়ির কাজ যুক্ত করা হয়েছে।`
        );
        showToast('দৈনিক পাঠ (ডাইরী) সফলভাবে প্রকাশ করা হয়েছে।', 'success');
      })
      .catch((err) => {
        console.warn('Atomic daily diary create fallback:', err);
        setDailyDiaries((prev) => prev.filter((d) => d.id !== newEntry.id));
        showToast('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন। ডাইরী সংরক্ষণ করা যায়নি।', 'error');
      });
    return newEntry;
  };

  const updateDailyDiary = (id: string, updated: Partial<DailyDiaryItem>) => {
    const target = dailyDiaries.find((d) => d.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return;
    const targetInst = target.institution_id || currentInstId || 'inst-001';
    const previousEntry = { ...target };
    setDailyDiaries((prev) => prev.map((d) => (d.id === id ? { ...d, ...updated } : d)));
    fetchWithAuthRetry(
      `/api/settings/daily-diaries/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      },
      targetInst
    )
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          setDailyDiaries((prev) => prev.map((d) => (d.id === id ? previousEntry : d)));
          showToast(
            json?.error || 'ডাইরী আপডেট অনুমোদিত হয়নি। পূর্বের তথ্য পুনরুদ্ধার করা হয়েছে।',
            'error'
          );
          return;
        }
        invalidateSettingsBundleCache(targetInst);
        if (json?.success && Array.isArray(json?.data?.dailyDiaries)) {
          mergeServerDiaries(json.data.dailyDiaries, targetInst);
        }
        showToast('ডাইরী তথ্য সফলভাবে আপডেট করা হয়েছে।', 'success');
      })
      .catch((err) => {
        console.warn('Atomic daily diary update fallback:', err);
        setDailyDiaries((prev) => prev.map((d) => (d.id === id ? previousEntry : d)));
        showToast('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন। ডাইরী আপডেট বাতিল করা হয়েছে।', 'error');
      });
  };

  const deleteDailyDiary = (id: string) => {
    const target = dailyDiaries.find((d) => d.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return;
    const targetInst = target.institution_id || currentInstId || 'inst-001';
    const previousEntry = { ...target };
    setDailyDiaries((prev) => prev.filter((d) => d.id !== id));
    fetchWithAuthRetry(
      `/api/settings/daily-diaries/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      },
      targetInst
    )
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          setDailyDiaries((prev) =>
            prev.some((d) => d.id === id) ? prev : [previousEntry, ...prev]
          );
          showToast(
            json?.error || 'ডাইরী মুছে ফেলার অনুমতি নেই। পূর্বের এন্ট্রি পুনরুদ্ধার করা হয়েছে।',
            'error'
          );
          return;
        }
        invalidateSettingsBundleCache(targetInst);
        if (json?.success && Array.isArray(json?.data?.dailyDiaries)) {
          mergeServerDiaries(json.data.dailyDiaries, targetInst);
        }
        showToast('ডাইরী এন্ট্রি মুছে ফেলা হয়েছে।', 'info');
      })
      .catch((err) => {
        console.warn('Atomic daily diary delete fallback:', err);
        setDailyDiaries((prev) =>
          prev.some((d) => d.id === id) ? prev : [previousEntry, ...prev]
        );
        showToast('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন। ডাইরী মুছে ফেলা যায়নি।', 'error');
      });
  };

  const resolveActiveStudentKey = (explicitStudentId?: string): string | undefined => {
    const candidate =
      explicitStudentId ||
      selectedStudentId ||
      currentUserDetails?.student_id ||
      (currentUserDetails?.role === 'student' ? currentUserDetails?.id : undefined);
    if (!candidate) return undefined;
    const matched =
      tenantStudents.find((s) => s.id === candidate || s.student_id === candidate) ||
      students.find((s) => s.id === candidate || s.student_id === candidate);
    return matched?.student_id || matched?.id || String(candidate);
  };

  const syncDiaryInteractionToServer = (
    targetInstId: string,
    payload: {
      diaryId?: string;
      classId?: string;
      date?: string;
      studentId?: string;
      action: 'homework' | 'sign' | 'batch_sign';
      is_completed?: boolean;
      remarks?: string;
    },
    rollbackState: () => void,
    onSuccess?: () => void
  ) => {
    fetchWithAuthRetry(
      '/api/settings/diary-interaction',
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      targetInstId
    )
      .then(async (res) => {
        const json = await res.json().catch(() => null);
        if (!res.ok) {
          rollbackState();
          showToast(
            json?.error || 'ডাইরী স্ট্যাটাস সার্ভারে সংরক্ষণ অনুমোদিত হয়নি। পরিবর্তন বাতিল করা হয়েছে।',
            'error'
          );
          return;
        }
        invalidateSettingsBundleCache(targetInstId);
        if (json?.success && Array.isArray(json?.data?.dailyDiaries)) {
          mergeServerDiaries(json.data.dailyDiaries, targetInstId);
        }
        onSuccess?.();
      })
      .catch((err) => {
        console.warn('Diary interaction sync fallback:', err);
        rollbackState();
        showToast('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন। ডাইরী স্ট্যাটাস সংরক্ষণ করা যায়নি।', 'error');
      });
  };

  const toggleDiaryHomeworkStatus = (id: string, is_completed: boolean, studentId?: string) => {
    const targetInst = currentInstId || 'inst-001';
    const studentKey = resolveActiveStudentKey(studentId);
    const nowIso = new Date().toISOString();
    const previousEntry = dailyDiaries.find(
      (d) => d.id === id && (d.institution_id || 'inst-001') === targetInst
    );
    if (!previousEntry) return;
    setDailyDiaries((prev) =>
      prev.map((d) => {
        if (d.id !== id || (d.institution_id || 'inst-001') !== targetInst) return d;
        const nextCompletedBy = studentKey
          ? {
              ...(d.completed_by_students || {}),
              [studentKey]: {
                is_completed,
                completed_at: is_completed ? nowIso : undefined,
              },
            }
          : d.completed_by_students;
        return {
          ...d,
          is_completed,
          completed_at: is_completed ? nowIso : undefined,
          completed_by_students: nextCompletedBy,
        };
      })
    );
    syncDiaryInteractionToServer(
      targetInst,
      {
        diaryId: id,
        studentId: studentKey,
        action: 'homework',
        is_completed,
      },
      () => {
        setDailyDiaries((prev) => prev.map((d) => (d.id === id ? previousEntry : d)));
      },
      () => {
        showToast(
          is_completed
            ? 'হোমওয়ার্ক সম্পন্ন হিসেবে চিহ্নিত করা হয়েছে! মাশাআল্লাহ।'
            : 'হোমওয়ার্ক স্ট্যাটাস পরিবর্তন করা হয়েছে।',
          is_completed ? 'success' : 'info'
        );
      }
    );
  };

  const signDiaryAsGuardian = (id: string, remarks?: string, studentId?: string) => {
    const targetInst = currentInstId || 'inst-001';
    const studentKey = resolveActiveStudentKey(studentId);
    const nowIso = new Date().toISOString();
    const previousEntry = dailyDiaries.find(
      (d) => d.id === id && (d.institution_id || 'inst-001') === targetInst
    );
    if (!previousEntry) return;
    setDailyDiaries((prev) =>
      prev.map((d) => {
        if (d.id !== id || (d.institution_id || 'inst-001') !== targetInst) return d;
        const finalRemarks =
          remarks || d.guardian_remarks || 'অভিভাবক কর্তৃক যাচাইকৃত ও স্বাক্ষরিত।';
        const nextSignedBy = studentKey
          ? {
              ...(d.signed_by_guardians || {}),
              [studentKey]: {
                guardian_signed: true,
                guardian_signed_at: nowIso,
                guardian_remarks: finalRemarks,
              },
            }
          : d.signed_by_guardians;
        return {
          ...d,
          guardian_signed: true,
          guardian_signed_at: nowIso,
          guardian_remarks: finalRemarks,
          signed_by_guardians: nextSignedBy,
        };
      })
    );
    syncDiaryInteractionToServer(
      targetInst,
      {
        diaryId: id,
        studentId: studentKey,
        action: 'sign',
        remarks,
      },
      () => {
        setDailyDiaries((prev) => prev.map((d) => (d.id === id ? previousEntry : d)));
      },
      () => {
        showToast('অভিভাবক হিসেবে ডাইরী স্বাক্ষর ও মন্তব্য সংরক্ষিত হয়েছে।', 'success');
      }
    );
  };

  const batchSignDiary = (classId: string, date: string, remarks?: string, studentId?: string) => {
    const targetInst = currentInstId || 'inst-001';
    const studentKey = resolveActiveStudentKey(studentId);
    const nowIso = new Date().toISOString();
    const affectedSnapshots = new Map<string, DailyDiaryItem>();
    dailyDiaries.forEach((d) => {
      if (
        (d.institution_id || 'inst-001') === targetInst &&
        d.class_id === classId &&
        d.date === date
      ) {
        affectedSnapshots.set(d.id, d);
      }
    });
    if (affectedSnapshots.size === 0) return;
    setDailyDiaries((prev) =>
      prev.map((d) => {
        if (!affectedSnapshots.has(d.id)) {
          return d;
        }
        const finalRemarks =
          remarks ||
          d.guardian_remarks ||
          'অভিভাবক কর্তৃক আজকের সকল পাঠ যাচাইকৃত।';
        const nextSignedBy = studentKey
          ? {
              ...(d.signed_by_guardians || {}),
              [studentKey]: {
                guardian_signed: true,
                guardian_signed_at: nowIso,
                guardian_remarks: finalRemarks,
              },
            }
          : d.signed_by_guardians;
        return {
          ...d,
          guardian_signed: true,
          guardian_signed_at: nowIso,
          guardian_remarks: finalRemarks,
          signed_by_guardians: nextSignedBy,
        };
      })
    );
    syncDiaryInteractionToServer(
      targetInst,
      {
        classId,
        date,
        studentId: studentKey,
        action: 'batch_sign',
        remarks,
      },
      () => {
        setDailyDiaries((prev) =>
          prev.map((d) => affectedSnapshots.get(d.id) ?? d)
        );
      },
      () => {
        showToast('আজকের শ্রেণির সকল বিষয়ের ডাইরী এক ক্লিকে স্বাক্ষর সম্পন্ন হয়েছে!', 'success');
      }
    );
  };

  return {
    dailyDiaries,
    setDailyDiaries,
    addDailyDiary,
    updateDailyDiary,
    deleteDailyDiary,
    toggleDiaryHomeworkStatus,
    signDiaryAsGuardian,
    batchSignDiary,
  };
}
