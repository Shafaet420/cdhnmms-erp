import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Exam,
  ExamMarkItem,
  StudentResultSummary,
  Student,
  AcademicClass,
  Institution,
  OfflineSyncQueueItem,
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
import { isMadrasaCategory } from '../../utils/institutionCategory';
import { isDemoSeedEnabled } from '../../utils/seedPolicy';

interface UseExamPromotionParams {
  currentInstId: string;
  institution: Institution;
  isOnline?: boolean;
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
  issueDocumentsBatch?: (docs: any[]) => Promise<{ success: boolean; count: number; error?: string }>;
  setOfflineSyncQueue?: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function useExamPromotionModule({
  currentInstId,
  institution,
  isOnline,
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
  issueDocumentsBatch,
  setOfflineSyncQueue,
}: UseExamPromotionParams) {
  const [exams, setExams] = useState<Exam[]>(() => {
    const allowSeed = isDemoSeedEnabled();
    const saved = safeStorage.getItem('cdhnms_exams');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          if (!allowSeed) return parsed;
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
    return allowSeed ? initialExams : [];
  });

  const [examMarks, setExamMarks] = useState<ExamMarkItem[]>(() => {
    const allowSeed = isDemoSeedEnabled();
    const saved = safeStorage.getItem('cdhnms_exam_marks');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const withInst = parsed.map((m: ExamMarkItem) => ({
            ...m,
            institution_id: m.institution_id || 'inst-001',
          }));
          if (!allowSeed) return withInst;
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
    return allowSeed ? initialMarks : [];
  });

  const [manualResultSummaries, setResultSummaries] =
    useState<StudentResultSummary[]>(() => (isDemoSeedEnabled() ? initialResultSummaries : []));

  const isMadrasa = isMadrasaCategory(institution?.category);
  const resultSummaries = useMemo<StudentResultSummary[]>(() => {
    const scopedMarks = examMarks.filter(
      (m) => (m.institution_id || 'inst-001') === currentInstId
    );
    const scopedManual = manualResultSummaries.filter(
      (r) => !(r as any)?.institution_id || (r as any).institution_id === currentInstId
    );
    const scopedSubjects = (subjects || []).filter(
      (s: any) => !s?.institution_id || s.institution_id === currentInstId
    );
    const scopedExams = exams.filter(
      (e) => (e.institution_id || 'inst-001') === currentInstId
    );
    return computeResultSummaries(
      scopedMarks,
      tenantStudents,
      scopedManual,
      scopedSubjects,
      isMadrasa,
      scopedExams
    );
  }, [examMarks, tenantStudents, manualResultSummaries, subjects, isMadrasa, exams, currentInstId]);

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
    isOnline,
    exams,
    examMarks,
    setExamMarks,
    checkTenantAccess,
    showToast,
    addAuditLog,
    setOfflineSyncQueue,
  });

  const lifecycleMod = useExamLifecycleSubModule({
    currentInstId,
    institution,
    isOnline,
    exams,
    setExams,
    examMarks,
    setExamMarks,
    seatingPlans: seatingMod.seatingPlans,
    setSeatingPlans: seatingMod.setSeatingPlans,
    examRemarks: remarksMod.examRemarks,
    removeExamRemarksLocally: remarksMod.removeExamRemarksLocally,
    checkTenantAccess,
    showToast,
    addAuditLog,
    moveToRecycleBin,
    setOfflineSyncQueue,
  });

  const promotionMod = usePromotionEngineSubModule({
    currentInstId,
    students,
    setStudents,
    classes,
    checkTenantAccess,
    issueDocument,
    issueDocumentsBatch,
    addAuditLog,
    showToast,
  });

  const { setSeatingPlans } = seatingMod;
  const { mergeExamRemarksLocally, removeExamRemarksLocally } = remarksMod;
  const restoreCallbacksRef = useRef({
    mergeExamRemarksLocally,
    removeExamRemarksLocally,
    showToast,
  });
  restoreCallbacksRef.current = {
    mergeExamRemarksLocally,
    removeExamRemarksLocally,
    showToast,
  };

  useEffect(() => {
    safeStorage.setItem('cdhnms_exams', JSON.stringify(exams));
  }, [exams]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(examMarks));
  }, [examMarks]);

  useEffect(() => {
    const handleRestore = async (e: any) => {
      const item = e.detail;
      if (!item) return;
      const targetInstId =
        item.institution_id || item.item_data?.institution_id || currentInstId || 'inst-001';
      if (item.item_type === 'exam' && item.item_data) {
        const { _deleted_marks, _deleted_seating_plans, _deleted_remarks, ...examData } = item.item_data;
        const marksToRestore = Array.isArray(_deleted_marks) ? _deleted_marks : [];
        const plansToRestore = Array.isArray(_deleted_seating_plans) ? _deleted_seating_plans : [];
        const remarksToRestore =
          _deleted_remarks && typeof _deleted_remarks === 'object' && !Array.isArray(_deleted_remarks)
            ? (_deleted_remarks as Record<string, string>)
            : {};

        const restoredMarkIds = new Set(marksToRestore.map((m: any) => m?.id).filter(Boolean));
        const restoredPlanIds = new Set(plansToRestore.map((p: any) => p?.id).filter(Boolean));

        setExams((prev) => {
          if (prev.some((ex) => ex.id === examData.id)) return prev;
          return [examData, ...prev];
        });
        if (marksToRestore.length > 0) {
          setExamMarks((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const uniqueMarks = marksToRestore.filter((m: any) => !existingIds.has(m.id));
            return [...uniqueMarks, ...prev];
          });
        }
        if (plansToRestore.length > 0) {
          setSeatingPlans((prev) => {
            const existingIds = new Set(prev.map((p) => p.id));
            const uniquePlans = plansToRestore.filter((p: any) => !existingIds.has(p.id));
            return [...uniquePlans, ...prev];
          });
        }
        if (Object.keys(remarksToRestore).length > 0) {
          restoreCallbacksRef.current.mergeExamRemarksLocally(remarksToRestore, targetInstId);
        }

        const rollbackLocalRestore = () => {
          setExams((prev) => prev.filter((ex) => ex.id !== examData.id));
          if (restoredMarkIds.size > 0) {
            setExamMarks((prev) => prev.filter((m) => !restoredMarkIds.has(m.id)));
          }
          if (restoredPlanIds.size > 0) {
            setSeatingPlans((prev) => prev.filter((p) => !restoredPlanIds.has(p.id)));
          }
          if (examData.id) {
            restoreCallbacksRef.current.removeExamRemarksLocally(examData.id, targetInstId);
          }
        };

        try {
          const res = await fetchWithAuthRetry(
            '/api/exams/restore',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                exam: { ...examData, institution_id: targetInstId },
                marks: marksToRestore,
                seating_plans: plansToRestore,
                remarks: remarksToRestore,
              }),
            },
            targetInstId
          );
          if (!res.ok) {
            const errJson = await res.json().catch(() => null);
            rollbackLocalRestore();
            restoreCallbacksRef.current.showToast(
              errJson?.error || 'সার্ভারে পরীক্ষা পুনরুদ্ধার করতে সমস্যা হয়েছে।',
              'error'
            );
            return;
          }
          invalidateSettingsBundleCache(targetInstId);
        } catch (err) {
          console.warn('Exam atomic restore sync failed:', err);
          rollbackLocalRestore();
          restoreCallbacksRef.current.showToast(
            'সার্ভারের সাথে সংযোগ ব্যর্থ হওয়ায় পরীক্ষা পুনরুদ্ধার বাতিল করা হয়েছে।',
            'error'
          );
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
