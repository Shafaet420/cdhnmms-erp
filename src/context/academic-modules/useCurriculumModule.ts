import { useState, useEffect, useCallback, useRef } from 'react';
import {
  AcademicDepartment,
  AcademicClass,
  AcademicSubject,
  AcademicRoutine,
  Teacher,
} from '../../types';
import {
  safeStorage,
  fetchSettingsBundle,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../utils/safeStorage';
import {
  initialInstitutions,
  initialDepartments,
  initialClasses,
  initialSubjects,
  initialRoutines,
} from '../../mock/initialData';
import { isMadrasaCategory } from '../../utils/institutionCategory';
import { isDemoSeedEnabled } from '../../utils/seedPolicy';
import { normalizeSubjectNameKey } from '../../utils/examGradingEngine';

const CLASS_INST_MAP = new Map<string, string>(
  initialClasses.map((c) => [c.id, c.institution_id || 'inst-001'])
);

function buildScopedInitialDepartments(): AcademicDepartment[] {
  if (!isDemoSeedEnabled()) return [];
  const instIds = Array.from(
    new Set(['inst-001', ...initialInstitutions.map((i) => i.id)])
  );
  const result: AcademicDepartment[] = [];
  for (const instId of instIds) {
    for (const d of initialDepartments) {
      if (!d.institution_id || d.institution_id === 'all' || d.institution_id === instId) {
        result.push({ ...d, institution_id: instId });
      }
    }
  }
  return result;
}

function buildScopedInitialClasses(): AcademicClass[] {
  if (!isDemoSeedEnabled()) return [];
  return initialClasses.map((c) => ({
    ...c,
    institution_id: c.institution_id || 'inst-001',
  }));
}

function buildScopedInitialSubjects(): AcademicSubject[] {
  if (!isDemoSeedEnabled()) return [];
  return initialSubjects.map((s) => ({
    ...s,
    institution_id: s.institution_id || CLASS_INST_MAP.get(s.class_id) || 'inst-001',
  }));
}

function buildScopedInitialRoutines(): AcademicRoutine[] {
  if (!isDemoSeedEnabled()) return [];
  return initialRoutines.map((r) => ({
    ...r,
    institution_id: r.institution_id || CLASS_INST_MAP.get(r.class_id) || 'inst-001',
  }));
}

interface UseCurriculumParams {
  currentInstId: string;
  institutionCategory?: string;
  teachers: Teacher[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
}

export function useCurriculumModule({
  currentInstId,
  institutionCategory,
  teachers,
  checkTenantAccess,
  showToast,
  addAuditLog,
}: UseCurriculumParams) {
  const [departments, setDepartments] = useState<AcademicDepartment[]>(() => {
    const saved = safeStorage.getItem('cdhnms_departments');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const instIds = isDemoSeedEnabled()
            ? Array.from(new Set(['inst-001', ...initialInstitutions.map((i) => i.id)]))
            : [currentInstId || 'inst-001'];
          const normalized: AcademicDepartment[] = [];
          for (const d of parsed) {
            if (!d || typeof d !== 'object') continue;
            if (!d.institution_id || d.institution_id === 'all') {
              for (const instId of instIds) {
                normalized.push({ ...d, institution_id: instId });
              }
            } else {
              normalized.push(d);
            }
          }
          const seen = new Set<string>();
          return normalized.filter((d) => {
            const key = `${d.institution_id}::${d.id}`;
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
          });
        }
      } catch (e) {
        console.error('Failed to parse cdhnms_departments:', e);
      }
    }
    return buildScopedInitialDepartments();
  });

  const [classes, setClasses] = useState<AcademicClass[]>(() => {
    const saved = safeStorage.getItem('cdhnms_classes');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((c: AcademicClass) => ({
            ...c,
            institution_id: c.institution_id || 'inst-001',
          }));
        }
      } catch (e) {
        console.error('Failed to parse cdhnms_classes:', e);
      }
    }
    return buildScopedInitialClasses();
  });

  const [subjects, setSubjects] = useState<AcademicSubject[]>(() => {
    const saved = safeStorage.getItem('cdhnms_subjects');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((s: AcademicSubject) => ({
            ...s,
            institution_id: s.institution_id || CLASS_INST_MAP.get(s.class_id) || 'inst-001',
          }));
        }
      } catch (e) {
        console.error('Failed to parse cdhnms_subjects:', e);
      }
    }
    return buildScopedInitialSubjects();
  });

  const [routines, setRoutines] = useState<AcademicRoutine[]>(() => {
    const saved = safeStorage.getItem('cdhnms_routines');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map((r: AcademicRoutine) => ({
            ...r,
            institution_id: r.institution_id || CLASS_INST_MAP.get(r.class_id) || 'inst-001',
          }));
        }
      } catch (e) {
        console.error('Failed to parse cdhnms_routines:', e);
      }
    }
    return buildScopedInitialRoutines();
  });

  const departmentsRef = useRef(departments);
  departmentsRef.current = departments;
  const classesRef = useRef(classes);
  classesRef.current = classes;
  const subjectsRef = useRef(subjects);
  subjectsRef.current = subjects;
  const routinesRef = useRef(routines);
  routinesRef.current = routines;

  useEffect(() => {
    safeStorage.setItem('cdhnms_departments', JSON.stringify(departments));
  }, [departments]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_classes', JSON.stringify(classes));
  }, [classes]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_subjects', JSON.stringify(subjects));
  }, [subjects]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_routines', JSON.stringify(routines));
  }, [routines]);

  const syncTenantCurriculumToServer = useCallback(
    (
      payload: {
        departments?: AcademicDepartment[];
        classes?: AcademicClass[];
        subjects?: AcademicSubject[];
        routines?: AcademicRoutine[];
      },
      explicitInstId?: string,
      options?: {
        onSuccess?: () => void;
        rollback?: () => void;
      }
    ) => {
      const targetInstId = explicitInstId || currentInstId || 'inst-001';
      const matchTenant = (instId?: string) =>
        (!instId && targetInstId === 'inst-001') || instId === targetInstId;

      const bodyPayload: Record<string, any> = {};
      if (payload.departments) {
        bodyPayload.departments = payload.departments
          .filter((d) => matchTenant(d.institution_id))
          .map((d) => ({ ...d, institution_id: targetInstId }));
      }
      if (payload.classes) {
        bodyPayload.classes = payload.classes
          .filter((c) => matchTenant(c.institution_id))
          .map((c) => ({ ...c, institution_id: targetInstId }));
      }
      if (payload.subjects) {
        bodyPayload.subjects = payload.subjects
          .filter((s) => matchTenant(s.institution_id))
          .map((s) => ({ ...s, institution_id: targetInstId }));
      }
      if (payload.routines) {
        bodyPayload.routines = payload.routines
          .filter((r) => matchTenant(r.institution_id))
          .map((r) => ({ ...r, institution_id: targetInstId }));
      }

      const pendingKey = `cdhnms_curriculum_pending_${targetInstId}`;
      const pendingEnvelope = { ...bodyPayload, updated_at: new Date().toISOString() };
      safeStorage.setItem(pendingKey, JSON.stringify(pendingEnvelope));

      fetchWithAuthRetry(
        '/api/settings/curriculum',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        },
        targetInstId
      )
        .then(async (res) => {
          if (res.ok) {
            safeStorage.removeItem(pendingKey);
            invalidateSettingsBundleCache(targetInstId);
            options?.onSuccess?.();
            return;
          }
          const errJson = await res.json().catch(() => null);
          if (res.status >= 400 && res.status < 500) {
            safeStorage.removeItem(pendingKey);
            options?.rollback?.();
            showToast(
              errJson?.error || 'সার্ভারে পাঠ্যক্রম ও রুটিন সংরক্ষণ অনুমোদিত হয়নি। পূর্বের তথ্য পুনরুদ্ধার করা হয়েছে।',
              'error'
            );
            return;
          }
          console.warn('Curriculum server sync deferred (HTTP error):', res.status);
          showToast(
            errJson?.error || 'সার্ভারে সংরক্ষণ সাময়িকভাবে ব্যর্থ হয়েছে; পরিবর্তনটি লোকাল স্টোরেজে রাখা হয়েছে।',
            'warning'
          );
        })
        .catch((err) => {
          console.warn('Curriculum server sync deferred (kept in local pending queue):', err);
          showToast(
            'সার্ভারের সাথে সংযোগ পাওয়া যায়নি; পরিবর্তনটি সাময়িকভাবে লোকাল স্টোরেজে রাখা হয়েছে।',
            'warning'
          );
        });
    },
    [currentInstId, showToast]
  );

  // Hydrate curriculum from server settings bundle on mount / tenant switch (Server Single Source of Truth)
  useEffect(() => {
    const targetInstId = currentInstId || 'inst-001';
    const pendingKey = `cdhnms_curriculum_pending_${targetInstId}`;
    let isMounted = true;

    fetchSettingsBundle(targetInstId)
      .then(async (json) => {
        if (!isMounted) return;
        const bundle = json?.data;
        const hasServerCurriculum =
          bundle &&
          (Array.isArray(bundle.departments) ||
            Array.isArray(bundle.classes) ||
            Array.isArray(bundle.subjects) ||
            Array.isArray(bundle.routines));

        const pendingRaw = safeStorage.getItem(pendingKey);
        if (pendingRaw) {
          try {
            const pendingParsed = JSON.parse(pendingRaw);
            const pendingTs = pendingParsed?.updated_at ? Date.parse(pendingParsed.updated_at) : Date.now();
            const serverTs = bundle?.updated_at ? Date.parse(bundle.updated_at) : 0;
            if (!hasServerCurriculum || !serverTs || pendingTs > serverTs) {
              const res = await fetchWithAuthRetry(
                '/api/settings/curriculum',
                {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: pendingRaw,
                },
                targetInstId
              );
              if (res.ok || (res.status >= 400 && res.status < 500 && res.status !== 401)) {
                safeStorage.removeItem(pendingKey);
              }
              if (res.ok) {
                return;
              }
            }
            safeStorage.removeItem(pendingKey);
          } catch {
            safeStorage.removeItem(pendingKey);
          }
        }

        if (!hasServerCurriculum) {
          return;
        }

        if (Array.isArray(bundle.departments)) {
          const scopedDepts = bundle.departments.map((d: AcademicDepartment) => ({
            ...d,
            institution_id: targetInstId,
          }));
          setDepartments((prev) => {
            const others = prev.filter(
              (d) => d.institution_id && d.institution_id !== 'all' && d.institution_id !== targetInstId
            );
            return [...scopedDepts, ...others];
          });
        }

        if (Array.isArray(bundle.classes)) {
          const scopedClasses = bundle.classes.map((c: AcademicClass) => ({
            ...c,
            institution_id: targetInstId,
          }));
          setClasses((prev) => {
            const others = prev.filter(
              (c) => (c.institution_id || 'inst-001') !== targetInstId
            );
            return [...scopedClasses, ...others];
          });
        }

        if (Array.isArray(bundle.subjects)) {
          const scopedSubjects = bundle.subjects.map((s: AcademicSubject) => ({
            ...s,
            institution_id: targetInstId,
          }));
          setSubjects((prev) => {
            const others = prev.filter(
              (s) => (s.institution_id || CLASS_INST_MAP.get(s.class_id) || 'inst-001') !== targetInstId
            );
            return [...scopedSubjects, ...others];
          });
        }

        if (Array.isArray(bundle.routines)) {
          const scopedRoutines = bundle.routines.map((r: AcademicRoutine) => ({
            ...r,
            institution_id: targetInstId,
          }));
          setRoutines((prev) => {
            const others = prev.filter(
              (r) => (r.institution_id || CLASS_INST_MAP.get(r.class_id) || 'inst-001') !== targetInstId
            );
            return [...scopedRoutines, ...others];
          });
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [currentInstId]);

  useEffect(() => {
    const handleDatabaseRestored = (e: any) => {
      const payload = e.detail;
      if (!payload) return;
      const restoredInst = payload.institution?.id || currentInstId || 'inst-001';
      const mergeTenantList = <T extends { id?: string; institution_id?: string }>(
        prev: T[],
        incoming: T[]
      ): T[] => {
        const scopedIncoming = incoming.map((item) => ({
          ...item,
          institution_id: restoredInst,
        }));
        const others = prev.filter(
          (item) =>
            item.institution_id &&
            item.institution_id !== 'all' &&
            item.institution_id !== restoredInst
        );
        return [...others, ...scopedIncoming];
      };
      if (Array.isArray(payload.classes)) {
        setClasses((prev) => mergeTenantList(prev, payload.classes));
      }
      if (Array.isArray(payload.departments)) {
        setDepartments((prev) => mergeTenantList(prev, payload.departments));
      }
      if (Array.isArray(payload.subjects)) {
        setSubjects((prev) => mergeTenantList(prev, payload.subjects));
      }
      if (Array.isArray(payload.routines)) {
        setRoutines((prev) => mergeTenantList(prev, payload.routines));
      }
    };
    window.addEventListener('cdhnms_database_restored', handleDatabaseRestored);
    return () => window.removeEventListener('cdhnms_database_restored', handleDatabaseRestored);
  }, [currentInstId]);

  const isTargetTenantItem = (itemInstId?: string, targetInst: string = currentInstId || 'inst-001') =>
    (!itemInstId && targetInst === 'inst-001') || itemInstId === 'all' || itemInstId === targetInst;

  const addDepartment = (data: Omit<AcademicDepartment, 'id'>): AcademicDepartment => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const prevDepts = departmentsRef.current;
    const newDept: AcademicDepartment = {
      ...data,
      id: `dept-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      institution_id: targetInst,
    };
    const nextDepts = [...prevDepts, newDept];
    departmentsRef.current = nextDepts;
    setDepartments(nextDepts);
    safeStorage.setItem('cdhnms_departments', JSON.stringify(nextDepts));
    syncTenantCurriculumToServer({ departments: nextDepts }, targetInst, {
      onSuccess: () => {
        addAuditLog(
          'CREATE',
          'ACADEMIC_SETTINGS',
          newDept.id,
          `নতুন বিভাগ ${newDept.name_bn} যুক্ত করা হয়েছে।`
        );
        showToast('নতুন বিভাগ যুক্ত হয়েছে।', 'success');
      },
      rollback: () => {
        departmentsRef.current = prevDepts;
        setDepartments(prevDepts);
        safeStorage.setItem('cdhnms_departments', JSON.stringify(prevDepts));
      },
    });
    return newDept;
  };

  const updateDepartment = (id: string, updated: Partial<AcademicDepartment>) => {
    const targetInst = currentInstId || 'inst-001';
    const prevDepts = departmentsRef.current;
    const target =
      prevDepts.find((d) => d.id === id && isTargetTenantItem(d.institution_id, targetInst)) ||
      prevDepts.find((d) => d.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return;
    const nextDepts = prevDepts.map((d) =>
      d.id === id && isTargetTenantItem(d.institution_id, targetInst)
        ? { ...d, ...updated, institution_id: targetInst }
        : d
    );
    departmentsRef.current = nextDepts;
    setDepartments(nextDepts);
    safeStorage.setItem('cdhnms_departments', JSON.stringify(nextDepts));
    syncTenantCurriculumToServer({ departments: nextDepts }, targetInst, {
      onSuccess: () => {
        addAuditLog('UPDATE', 'ACADEMIC_SETTINGS', id, `বিভাগ আপডেট করা হয়েছে।`);
        showToast('বিভাগ আপডেট হয়েছে।', 'success');
      },
      rollback: () => {
        departmentsRef.current = prevDepts;
        setDepartments(prevDepts);
        safeStorage.setItem('cdhnms_departments', JSON.stringify(prevDepts));
      },
    });
  };

  const deleteDepartment = (id: string) => {
    const targetInst = currentInstId || 'inst-001';
    const prevDepts = departmentsRef.current;
    const prevClasses = classesRef.current;
    const target =
      prevDepts.find((d) => d.id === id && isTargetTenantItem(d.institution_id, targetInst)) ||
      prevDepts.find((d) => d.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return;

    const nextDepts = prevDepts.filter(
      (d) => !(d.id === id && isTargetTenantItem(d.institution_id, targetInst))
    );
    const nextClasses = prevClasses.map((c) =>
      c.department === id && isTargetTenantItem(c.institution_id, targetInst)
        ? { ...c, department: undefined }
        : c
    );
    departmentsRef.current = nextDepts;
    classesRef.current = nextClasses;
    setDepartments(nextDepts);
    setClasses(nextClasses);
    safeStorage.setItem('cdhnms_departments', JSON.stringify(nextDepts));
    safeStorage.setItem('cdhnms_classes', JSON.stringify(nextClasses));
    syncTenantCurriculumToServer({ departments: nextDepts, classes: nextClasses }, targetInst, {
      onSuccess: () => {
        addAuditLog('DELETE', 'ACADEMIC_SETTINGS', id, `বিভাগ (${target.name_bn}) মুছে ফেলা হয়েছে।`);
        showToast('বিভাগ মুছে ফেলা হয়েছে।', 'info');
      },
      rollback: () => {
        departmentsRef.current = prevDepts;
        classesRef.current = prevClasses;
        setDepartments(prevDepts);
        setClasses(prevClasses);
        safeStorage.setItem('cdhnms_departments', JSON.stringify(prevDepts));
        safeStorage.setItem('cdhnms_classes', JSON.stringify(prevClasses));
      },
    });
  };

  const addClass = (data: Omit<AcademicClass, 'id'>): AcademicClass => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const prevClasses = classesRef.current;
    const newClass: AcademicClass = {
      ...data,
      name: data.name_bn,
      id: `cls-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      institution_id: targetInst,
    };
    const nextClasses = [...prevClasses, newClass];
    classesRef.current = nextClasses;
    setClasses(nextClasses);
    safeStorage.setItem('cdhnms_classes', JSON.stringify(nextClasses));
    syncTenantCurriculumToServer({ classes: nextClasses }, targetInst, {
      onSuccess: () => {
        addAuditLog(
          'CREATE',
          'ACADEMIC_SETTINGS',
          newClass.id,
          `নতুন শ্রেণি ${newClass.name_bn} যুক্ত করা হয়েছে।`
        );
        showToast('নতুন শ্রেণি যুক্ত হয়েছে।', 'success');
      },
      rollback: () => {
        classesRef.current = prevClasses;
        setClasses(prevClasses);
        safeStorage.setItem('cdhnms_classes', JSON.stringify(prevClasses));
      },
    });
    return newClass;
  };

  const updateClass = (id: string, updated: Partial<AcademicClass>) => {
    const targetInst = currentInstId || 'inst-001';
    const prevClasses = classesRef.current;
    const target =
      prevClasses.find((c) => c.id === id && isTargetTenantItem(c.institution_id, targetInst)) ||
      prevClasses.find((c) => c.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return;
    const nextClasses = prevClasses.map((c) =>
      c.id === id && isTargetTenantItem(c.institution_id, targetInst)
        ? {
            ...c,
            ...updated,
            ...(updated.name_bn ? { name: updated.name_bn } : {}),
            institution_id: targetInst,
          }
        : c
    );
    classesRef.current = nextClasses;
    setClasses(nextClasses);
    safeStorage.setItem('cdhnms_classes', JSON.stringify(nextClasses));
    syncTenantCurriculumToServer({ classes: nextClasses }, targetInst, {
      onSuccess: () => {
        addAuditLog('UPDATE', 'ACADEMIC_SETTINGS', id, `শ্রেণি আপডেট করা হয়েছে।`);
        showToast('শ্রেণি আপডেট হয়েছে।', 'success');
      },
      rollback: () => {
        classesRef.current = prevClasses;
        setClasses(prevClasses);
        safeStorage.setItem('cdhnms_classes', JSON.stringify(prevClasses));
      },
    });
  };

  const deleteClass = (id: string) => {
    const targetInst = currentInstId || 'inst-001';
    const prevClasses = classesRef.current;
    const prevSubjects = subjectsRef.current;
    const prevRoutines = routinesRef.current;
    const target =
      prevClasses.find((c) => c.id === id && isTargetTenantItem(c.institution_id, targetInst)) ||
      prevClasses.find((c) => c.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return;

    const nextClasses = prevClasses.filter(
      (c) => !(c.id === id && isTargetTenantItem(c.institution_id, targetInst))
    );
    const nextSubjects = prevSubjects.filter(
      (s) => !(s.class_id === id && isTargetTenantItem(s.institution_id, targetInst))
    );
    const nextRoutines = prevRoutines.filter(
      (r) => !(r.class_id === id && isTargetTenantItem(r.institution_id, targetInst))
    );
    classesRef.current = nextClasses;
    subjectsRef.current = nextSubjects;
    routinesRef.current = nextRoutines;
    setClasses(nextClasses);
    setSubjects(nextSubjects);
    setRoutines(nextRoutines);
    safeStorage.setItem('cdhnms_classes', JSON.stringify(nextClasses));
    safeStorage.setItem('cdhnms_subjects', JSON.stringify(nextSubjects));
    safeStorage.setItem('cdhnms_routines', JSON.stringify(nextRoutines));
    syncTenantCurriculumToServer(
      { classes: nextClasses, subjects: nextSubjects, routines: nextRoutines },
      targetInst,
      {
        onSuccess: () => {
          addAuditLog('DELETE', 'ACADEMIC_SETTINGS', id, `শ্রেণি (${target.name_bn}) মুছে ফেলা হয়েছে।`);
          showToast('শ্রেণি মুছে ফেলা হয়েছে।', 'info');
        },
        rollback: () => {
          classesRef.current = prevClasses;
          subjectsRef.current = prevSubjects;
          routinesRef.current = prevRoutines;
          setClasses(prevClasses);
          setSubjects(prevSubjects);
          setRoutines(prevRoutines);
          safeStorage.setItem('cdhnms_classes', JSON.stringify(prevClasses));
          safeStorage.setItem('cdhnms_subjects', JSON.stringify(prevSubjects));
          safeStorage.setItem('cdhnms_routines', JSON.stringify(prevRoutines));
        },
      }
    );
  };

  const addSubject = (data: Omit<AcademicSubject, 'id'>): AcademicSubject => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const prevSubjects = subjectsRef.current;
    const incomingClassId = String(data.class_id || 'all').trim();
    const incomingBn = normalizeSubjectNameKey(data.name_bn);
    const incomingEn = normalizeSubjectNameKey(data.name_en);
    const existingDuplicate = prevSubjects.find((s) => {
      if (!isTargetTenantItem(s.institution_id, targetInst)) return false;
      if (String(s.class_id || 'all').trim() !== incomingClassId) return false;
      const sBn = normalizeSubjectNameKey(s.name_bn);
      const sEn = normalizeSubjectNameKey(s.name_en);
      return Boolean(
        (incomingBn && sBn && incomingBn === sBn) ||
          (!incomingBn && incomingEn && sEn && incomingEn === sEn)
      );
    });
    if (existingDuplicate) {
      showToast(
        `এই শ্রেণিতে "${data.name_bn || data.name_en}" বিষয়টি ইতিমধ্যে যুক্ত আছে।`,
        'warning'
      );
      return existingDuplicate;
    }
    const newSubject: AcademicSubject = {
      ...data,
      id: `sub-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      institution_id: targetInst,
    };
    const nextSubjects = [newSubject, ...prevSubjects];
    subjectsRef.current = nextSubjects;
    setSubjects(nextSubjects);
    safeStorage.setItem('cdhnms_subjects', JSON.stringify(nextSubjects));
    syncTenantCurriculumToServer({ subjects: nextSubjects }, targetInst, {
      onSuccess: () => {
        addAuditLog(
          'CREATE',
          'ACADEMIC_SETTINGS',
          newSubject.code,
          `নতুন সাবজেক্ট ${newSubject.name_bn} যুক্ত করা হয়েছে।`
        );
        showToast('নতুন সাবজেক্ট যুক্ত হয়েছে।', 'success');
      },
      rollback: () => {
        subjectsRef.current = prevSubjects;
        setSubjects(prevSubjects);
        safeStorage.setItem('cdhnms_subjects', JSON.stringify(prevSubjects));
      },
    });
    return newSubject;
  };

  const updateSubject = (id: string, updated: Partial<AcademicSubject>) => {
    const targetInst = currentInstId || 'inst-001';
    const prevSubjects = subjectsRef.current;
    const target =
      prevSubjects.find((s) => s.id === id && isTargetTenantItem(s.institution_id, targetInst)) ||
      prevSubjects.find((s) => s.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return;
    const nextSubjects = prevSubjects.map((sub) =>
      sub.id === id && isTargetTenantItem(sub.institution_id, targetInst)
        ? { ...sub, ...updated, institution_id: targetInst }
        : sub
    );
    subjectsRef.current = nextSubjects;
    setSubjects(nextSubjects);
    safeStorage.setItem('cdhnms_subjects', JSON.stringify(nextSubjects));
    syncTenantCurriculumToServer({ subjects: nextSubjects }, targetInst, {
      onSuccess: () => {
        addAuditLog(
          'UPDATE',
          'ACADEMIC_SETTINGS',
          target.code,
          `সাবজেক্ট ${target.name_bn} আপডেট করা হয়েছে।`
        );
        showToast('সাবজেক্ট আপডেট হয়েছে।', 'success');
      },
      rollback: () => {
        subjectsRef.current = prevSubjects;
        setSubjects(prevSubjects);
        safeStorage.setItem('cdhnms_subjects', JSON.stringify(prevSubjects));
      },
    });
  };

  const deleteSubject = (id: string) => {
    const targetInst = currentInstId || 'inst-001';
    const prevSubjects = subjectsRef.current;
    const target =
      prevSubjects.find((s) => s.id === id && isTargetTenantItem(s.institution_id, targetInst)) ||
      prevSubjects.find((s) => s.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return;
    const nextSubjects = prevSubjects.filter(
      (sub) => !(sub.id === id && isTargetTenantItem(sub.institution_id, targetInst))
    );
    subjectsRef.current = nextSubjects;
    setSubjects(nextSubjects);
    safeStorage.setItem('cdhnms_subjects', JSON.stringify(nextSubjects));
    syncTenantCurriculumToServer({ subjects: nextSubjects }, targetInst, {
      onSuccess: () => {
        addAuditLog('DELETE', 'ACADEMIC_SETTINGS', id, `সাবজেক্ট (${target.name_bn}) মুছে ফেলা হয়েছে।`);
        showToast('সাবজেক্ট মুছে ফেলা হয়েছে।', 'info');
      },
      rollback: () => {
        subjectsRef.current = prevSubjects;
        setSubjects(prevSubjects);
        safeStorage.setItem('cdhnms_subjects', JSON.stringify(prevSubjects));
      },
    });
  };

  const addRoutine = (data: Omit<AcademicRoutine, 'id'>): AcademicRoutine => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    const prevRoutines = routinesRef.current;
    const newRoutine: AcademicRoutine = {
      ...data,
      id: `rtn-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      institution_id: targetInst,
    };
    const nextRoutines = [...prevRoutines, newRoutine];
    routinesRef.current = nextRoutines;
    setRoutines(nextRoutines);
    safeStorage.setItem('cdhnms_routines', JSON.stringify(nextRoutines));
    syncTenantCurriculumToServer({ routines: nextRoutines }, targetInst, {
      onSuccess: () => {
        addAuditLog(
          'CREATE',
          'ACADEMIC_SETTINGS',
          newRoutine.id,
          `নতুন রুটিন স্লট যুক্ত করা হয়েছে।`
        );
        showToast('নতুন রুটিন স্লট যুক্ত হয়েছে।', 'success');
      },
      rollback: () => {
        routinesRef.current = prevRoutines;
        setRoutines(prevRoutines);
        safeStorage.setItem('cdhnms_routines', JSON.stringify(prevRoutines));
      },
    });
    return newRoutine;
  };

  const updateRoutine = (id: string, updated: Partial<AcademicRoutine>) => {
    const targetInst = currentInstId || 'inst-001';
    const prevRoutines = routinesRef.current;
    const target =
      prevRoutines.find((r) => r.id === id && isTargetTenantItem(r.institution_id, targetInst)) ||
      prevRoutines.find((r) => r.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return;
    const nextRoutines = prevRoutines.map((rtn) =>
      rtn.id === id && isTargetTenantItem(rtn.institution_id, targetInst)
        ? { ...rtn, ...updated, institution_id: targetInst }
        : rtn
    );
    routinesRef.current = nextRoutines;
    setRoutines(nextRoutines);
    safeStorage.setItem('cdhnms_routines', JSON.stringify(nextRoutines));
    syncTenantCurriculumToServer({ routines: nextRoutines }, targetInst, {
      onSuccess: () => {
        addAuditLog('UPDATE', 'ACADEMIC_SETTINGS', id, `রুটিন স্লট আপডেট করা হয়েছে।`);
        showToast('রুটিন স্লট আপডেট হয়েছে।', 'success');
      },
      rollback: () => {
        routinesRef.current = prevRoutines;
        setRoutines(prevRoutines);
        safeStorage.setItem('cdhnms_routines', JSON.stringify(prevRoutines));
      },
    });
  };

  const deleteRoutine = (id: string) => {
    const targetInst = currentInstId || 'inst-001';
    const prevRoutines = routinesRef.current;
    const target =
      prevRoutines.find((r) => r.id === id && isTargetTenantItem(r.institution_id, targetInst)) ||
      prevRoutines.find((r) => r.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return;
    const nextRoutines = prevRoutines.filter(
      (rtn) => !(rtn.id === id && isTargetTenantItem(rtn.institution_id, targetInst))
    );
    routinesRef.current = nextRoutines;
    setRoutines(nextRoutines);
    safeStorage.setItem('cdhnms_routines', JSON.stringify(nextRoutines));
    syncTenantCurriculumToServer({ routines: nextRoutines }, targetInst, {
      onSuccess: () => {
        addAuditLog('DELETE', 'ACADEMIC_SETTINGS', id, `রুটিন স্লট মুছে ফেলা হয়েছে।`);
        showToast('রুটিন স্লট মুছে ফেলা হয়েছে।', 'info');
      },
      rollback: () => {
        routinesRef.current = prevRoutines;
        setRoutines(prevRoutines);
        safeStorage.setItem('cdhnms_routines', JSON.stringify(prevRoutines));
      },
    });
  };

  const copyDayRoutine = (classId: string, fromDay: string, toDays: string[]) => {
    if (!toDays || toDays.length === 0) return;
    const targetInst = currentInstId || 'inst-001';
    const isTargetTenant = (instId?: string) => (instId || 'inst-001') === targetInst;
    const prevRoutines = routinesRef.current;
    const sourceSlots = prevRoutines.filter(
      (r) => isTargetTenant(r.institution_id) && r.class_id === classId && r.day_of_week === fromDay
    );
    if (sourceSlots.length === 0) {
      showToast(`${fromDay}-এ কোনো রুটিন পাওয়া যায়নি কপি করার জন্য।`, 'error');
      return;
    }
    const remaining = prevRoutines.filter(
      (r) => !(isTargetTenant(r.institution_id) && r.class_id === classId && toDays.includes(r.day_of_week))
    );
    const newCopies: AcademicRoutine[] = [];
    toDays.forEach((targetDay) => {
      sourceSlots.forEach((slot) => {
        newCopies.push({
          ...slot,
          id: `rtn-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
          day_of_week: targetDay,
          institution_id: targetInst,
        });
      });
    });
    const nextRoutines = [...remaining, ...newCopies];
    routinesRef.current = nextRoutines;
    setRoutines(nextRoutines);
    safeStorage.setItem('cdhnms_routines', JSON.stringify(nextRoutines));
    syncTenantCurriculumToServer({ routines: nextRoutines }, targetInst, {
      onSuccess: () => {
        addAuditLog(
          'UPDATE',
          'ACADEMIC_SETTINGS',
          classId,
          `${fromDay}-এর রুটিন ${toDays.join(', ')} বারে কপি করা হয়েছে।`
        );
        showToast(`রুটিন সফলভাবে ${toDays.join(', ')} বারে কপি করা হয়েছে!`, 'success');
      },
      rollback: () => {
        routinesRef.current = prevRoutines;
        setRoutines(prevRoutines);
        safeStorage.setItem('cdhnms_routines', JSON.stringify(prevRoutines));
      },
    });
  };

  const clearClassRoutine = (classId: string, day?: string) => {
    const targetInst = currentInstId || 'inst-001';
    const prevRoutines = routinesRef.current;
    const remaining = prevRoutines.filter((r) => {
      if ((r.institution_id || 'inst-001') !== targetInst) return true;
      if (r.class_id !== classId) return true;
      if (day && r.day_of_week !== day) return true;
      return false;
    });
    routinesRef.current = remaining;
    setRoutines(remaining);
    safeStorage.setItem('cdhnms_routines', JSON.stringify(remaining));
    const scopeMsg = day
      ? `${day}-এর রুটিন মুছে ফেলা হয়েছে।`
      : `সম্পূর্ণ শ্রেণির রুটিন মুছে ফেলা হয়েছে।`;
    syncTenantCurriculumToServer({ routines: remaining }, targetInst, {
      onSuccess: () => {
        addAuditLog('DELETE', 'ACADEMIC_SETTINGS', classId, scopeMsg);
        showToast(scopeMsg, 'info');
      },
      rollback: () => {
        routinesRef.current = prevRoutines;
        setRoutines(prevRoutines);
        safeStorage.setItem('cdhnms_routines', JSON.stringify(prevRoutines));
      },
    });
  };

  const generateDefaultRoutineForClass = (classId: string) => {
    const targetInst = currentInstId || 'inst-001';
    const classObj = classes.find((c) => c.id === classId && (c.institution_id || 'inst-001') === targetInst) || classes.find((c) => c.id === classId);
    const className = classObj?.name_bn || 'শ্রেণি';
    const classSubjects = subjects.filter(
      (s) =>
        (s.institution_id || 'inst-001') === targetInst &&
        (s.class_id === classId || s.class_id === 'all')
    );

    const isNonMadrasa = !isMadrasaCategory(institutionCategory);

    const defaultSubjectPool =
      classSubjects.length >= 3
        ? classSubjects.map((s) => s.name_bn)
        : isNonMadrasa
        ? [
            'বাংলা সাহিত্য ও ব্যাকরণ',
            'ইংরেজি ভাষা ও গ্রামার',
            'সাধারণ গণিত',
            'সাধারণ বিজ্ঞান ও আইসিটি',
            'বাংলাদেশ ও বিশ্বপরিচয়',
          ]
        : [
            'সহীহ কুরআন ও তাজবীদ',
            'বাংলা সাহিত্য ও হাতের লেখা',
            'ইংরেজি ভাষা ও গ্রামার',
            'প্রাথমিক গণিত',
            'দ্বীনিয়াত ও মাসনূন দুয়া',
          ];

    const tenantTeachers = teachers.filter(
      (t) => (t.institution_id || 'inst-001') === targetInst && (t.status === 'active' || !t.status)
    );
    const teacherNames =
      tenantTeachers.length > 0
        ? tenantTeachers.map((t) => t.name_bn)
        : isNonMadrasa
        ? [
            'জনাব মোঃ রফিকুল ইসলাম',
            'জনাবা নুসরাত জাহান',
            'জনাব তানভীর আহমেদ',
            'জনাব কামরুল হাসান',
          ]
        : [
            'মাওলানা মোঃ সাইফুল ইসলাম',
            'মাওলানা জহিরুল ইসলাম',
            'মাওলানা মাহমুদ হাসান',
            'মাওলানা ক্বারী আব্দুল কাইয়ূম',
          ];

    const days = ['শনিবার', 'রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার'];
    const periodTimings = [
      { period: 1, start: '০৮:০০ AM', end: '০৮:৪৫ AM' },
      { period: 2, start: '০৮:৪৫ AM', end: '০৯:৩০ AM' },
      { period: 3, start: '০৯:৪৫ AM', end: '১০:৩০ AM' },
      { period: 4, start: '১০:৩০ AM', end: '১১:১৫ AM' },
      { period: 5, start: '১১:৩০ AM', end: '১২:১৫ PM' },
    ];

    const roomNo = `১০${(classObj?.numeric_code ?? 1) + 1}`;
    const generated: AcademicRoutine[] = [];

    days.forEach((day, dayIdx) => {
      periodTimings.forEach((pt, pIdx) => {
        const subIndex = (dayIdx * 2 + pIdx) % defaultSubjectPool.length;
        const tchIndex = (dayIdx + pIdx) % teacherNames.length;

        generated.push({
          id: `rtn-${Date.now()}-${dayIdx}-${pIdx}-${Math.random().toString(36).substring(2, 6)}`,
          institution_id: targetInst,
          class_id: classId,
          day_of_week: day,
          period_no: pt.period,
          start_time: pt.start,
          end_time: pt.end,
          subject_name: defaultSubjectPool[subIndex],
          teacher_name: teacherNames[tchIndex],
          room_no: roomNo,
        });
      });
    });

    const prevRoutines = routinesRef.current;
    const remaining = prevRoutines.filter(
      (r) => !((r.institution_id || 'inst-001') === targetInst && r.class_id === classId)
    );
    const updatedRoutines = [...remaining, ...generated];
    routinesRef.current = updatedRoutines;
    setRoutines(updatedRoutines);
    safeStorage.setItem('cdhnms_routines', JSON.stringify(updatedRoutines));
    syncTenantCurriculumToServer({ routines: updatedRoutines }, targetInst, {
      onSuccess: () => {
        addAuditLog(
          'CREATE',
          'ACADEMIC_SETTINGS',
          classId,
          `${className}-এর জন্য স্বয়ংক্রিয় পূর্ণাঙ্গ সাপ্তাহিক রুটিন তৈরি করা হয়েছে।`
        );
        showToast(`${className}-এর জন্য পূর্ণাঙ্গ সাপ্তাহিক রুটিন তৈরি হয়েছে!`, 'success');
      },
      rollback: () => {
        routinesRef.current = prevRoutines;
        setRoutines(prevRoutines);
        safeStorage.setItem('cdhnms_routines', JSON.stringify(prevRoutines));
      },
    });
  };

  return {
    departments,
    setDepartments,
    classes,
    setClasses,
    subjects,
    setSubjects,
    routines,
    setRoutines,
    addDepartment,
    updateDepartment,
    deleteDepartment,
    addClass,
    updateClass,
    deleteClass,
    addSubject,
    updateSubject,
    deleteSubject,
    addRoutine,
    updateRoutine,
    deleteRoutine,
    copyDayRoutine,
    clearClassRoutine,
    generateDefaultRoutineForClass,
  };
}
