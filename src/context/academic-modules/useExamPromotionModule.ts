import React, { useState, useEffect, useMemo } from 'react';
import {
  Exam,
  ExamMarkItem,
  StudentResultSummary,
  Student,
  AcademicClass,
  Institution,
} from '../../types';
import {
  safeStorage,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../utils/safeStorage';
import {
  initialExams,
  initialMarks,
  initialResultSummaries,
} from '../../mock/initialData';
import { computeResultSummaries } from './exam-promotion/resultSummaryCalculator';
import { useExamRemarksSubModule } from './exam-promotion/useExamRemarksSubModule';
import { useSeatingPlansSubModule } from './exam-promotion/useSeatingPlansSubModule';
import { useExamMarksSubModule } from './exam-promotion/useExamMarksSubModule';
import { useExamLifecycleSubModule } from './exam-promotion/useExamLifecycleSubModule';
import { usePromotionEngineSubModule } from './exam-promotion/usePromotionEngineSubModule';

interface UseExamPromotionParams {
  currentInstId: string;
  institution: Institution;
  students: Student[];
  tenantStudents: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  classes: AcademicClass[];
  subjects?: any[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
  moveToRecycleBin?: (item: any) => void;
  issueDocument: (doc: any) => void;
}

export function useExamPromotionModule({
  currentInstId,
  institution,
  students,
  tenantStudents,
  setStudents,
  classes,
  subjects,
  checkTenantAccess,
  showToast,
  addAuditLog,
  moveToRecycleBin,
  issueDocument,
}: UseExamPromotionParams) {
  const [exams, setExams] = useState<Exam[]>(() => {
    const saved = safeStorage.getItem('cdhnms_exams');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const savedInsts = new Set(parsed.map((e: Exam) => e.institution_id || 'inst-001'));
          const missing = initialExams.filter(
            (e) => !savedInsts.has(e.institution_id || 'inst-001')
          );
          return missing.length > 0 ? [...parsed, ...missing] : parsed;
        }
      } catch (e) {
        console.error('Failed to parse cdhnms_exams:', e);
      }
    }
    return initialExams;
  });

  const [examMarks, setExamMarks] = useState<ExamMarkItem[]>(() => {
    const saved = safeStorage.getItem('cdhnms_exam_marks');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const withInst = parsed.map((m: ExamMarkItem) => ({
            ...m,
            institution_id: m.institution_id || 'inst-001',
          }));
          const savedInsts = new Set(withInst.map((m: ExamMarkItem) => m.institution_id || 'inst-001'));
          const missing = initialMarks.filter(
            (m) => !savedInsts.has(m.institution_id || 'inst-001')
          );
          return [...withInst, ...missing];
        }
      } catch (e) {
        console.error('Failed to parse cdhnms_exam_marks', e);
      }
    }
    return initialMarks;
  });

  const [manualResultSummaries, setResultSummaries] =
    useState<StudentResultSummary[]>(initialResultSummaries);

  const resultSummaries = useMemo<StudentResultSummary[]>(
    () => computeResultSummaries(examMarks, students, manualResultSummaries, subjects),
    [examMarks, students, manualResultSummaries, subjects]
  );

  const remarksMod = useExamRemarksSubModule({
    currentInstId,
    exams,
    checkTenantAccess,
    showToast,
  });

  const seatingMod = useSeatingPlansSubModule({
    currentInstId,
    institution,
    exams,
    tenantStudents,
    classes,
    checkTenantAccess,
    showToast,
    addAuditLog,
  });

  const marksMod = useExamMarksSubModule({
    currentInstId,
    exams,
    examMarks,
    setExamMarks,
    checkTenantAccess,
    showToast,
    addAuditLog,
  });

  const lifecycleMod = useExamLifecycleSubModule({
    currentInstId,
    institution,
    exams,
    setExams,
    examMarks,
    setExamMarks,
    seatingPlans: seatingMod.seatingPlans,
    setSeatingPlans: seatingMod.setSeatingPlans,
    checkTenantAccess,
    showToast,
    addAuditLog,
    moveToRecycleBin,
  });

  const promotionMod = usePromotionEngineSubModule({
    currentInstId,
    students,
    setStudents,
    classes,
    checkTenantAccess,
    issueDocument,
    addAuditLog,
    showToast,
  });

  const { setSeatingPlans } = seatingMod;

  useEffect(() => {
    safeStorage.setItem('cdhnms_exams', JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    const handleRestore = async (e: any) => {
      const item = e.detail;
      if (!item) return;
      const targetInstId =
        item.institution_id || item.item_data?.institution_id || currentInstId || 'inst-001';
      if (item.item_type === 'exam' && item.item_data) {
        const { _deleted_marks, _deleted_seating_plans, ...examData } = item.item_data;
        setExams((prev) => {
          if (prev.some((ex) => ex.id === examData.id)) return prev;
          return [examData, ...prev];
        });
        if (Array.isArray(_deleted_marks) && _deleted_marks.length > 0) {
          setExamMarks((prev) => {
            const next = [..._deleted_marks, ...prev];
            safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(next));
            return next;
          });
        }
        if (Array.isArray(_deleted_seating_plans) && _deleted_seating_plans.length > 0) {
          setSeatingPlans((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const uniquePlans = _deleted_seating_plans.filter((p: any) => !existingIds.has(p.id));
            const next = [...uniquePlans, ...prev];
            safeStorage.setItem('cdhnms_seating_plans', JSON.stringify(next));
            const tenantPlans = next.filter((p) => (p.institution_id || 'inst-001') === targetInstId);
            fetchWithAuthRetry(
              '/api/settings/collections',
              {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ seatingPlans: tenantPlans }),
              },
              targetInstId
            )
              .then(() => invalidateSettingsBundleCache(targetInstId))
              .catch((err) => console.warn('Seating plans restore sync fallback:', err));
            return next;
          });
        }
        try {
          await fetchWithAuthRetry(
            '/api/exams',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...examData, institution_id: targetInstId }),
            },
            targetInstId
          );
          if (Array.isArray(_deleted_marks) && _deleted_marks.length > 0) {
            await fetchWithAuthRetry(
              '/api/exams/marks/bulk',
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(_deleted_marks),
              },
              targetInstId
            );
          }
          invalidateSettingsBundleCache(targetInstId);
        } catch (err) {
          console.warn('Exam restore API sync fallback:', err);
        }
      }
    };

    const handleDatabaseRestored = (e: any) => {
      const payload = e.detail;
      if (!payload) return;
      const restoredInst = payload.institution?.id || currentInstId || 'inst-001';
      const mergeTenantList = <T extends { id?: string; institution_id?: string }>(
        prev: T[],
        incoming: T[]
      ): T[] => {
        const incomingIds = new Set(incoming.map((item) => item?.id));
        const others = prev.filter(
          (item) =>
            (item.institution_id || 'inst-001') !== restoredInst && !incomingIds.has(item.id)
        );
        return [...others, ...incoming];
      };
      if (Array.isArray(payload.exams)) setExams((prev) => mergeTenantList(prev, payload.exams));
      if (Array.isArray(payload.examMarks))
        setExamMarks((prev) => mergeTenantList(prev, payload.examMarks));
      if (Array.isArray(payload.seatingPlans))
        setSeatingPlans((prev) => mergeTenantList(prev, payload.seatingPlans));
    };

    window.addEventListener('cdhnms_recycle_bin_restore', handleRestore);
    window.addEventListener('cdhnms_database_restored', handleDatabaseRestored);
    return () => {
      window.removeEventListener('cdhnms_recycle_bin_restore', handleRestore);
      window.removeEventListener('cdhnms_database_restored', handleDatabaseRestored);
    };
  }, [currentInstId, setSeatingPlans]);

  return {
    exams,
    setExams,
    examMarks,
    setExamMarks,
    resultSummaries,
    setResultSummaries,
    ...seatingMod,
    ...remarksMod,
    ...marksMod,
    ...lifecycleMod,
    ...promotionMod,
  };
}
