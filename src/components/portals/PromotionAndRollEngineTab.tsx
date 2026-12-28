import React, { useState, useMemo, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import {
  EvaluatedPromotionStudent,
  ExecutionSummary,
  findDefaultTargetClass,
  evaluatePromotionStudents,
  calculatePromotionMetrics,
  exportPromotionCSV,
  exportPromotionPDF,
} from './promotion-roll-engine/promotionEngineHelpers';
import { PromotionHeaderAndControls } from './promotion-roll-engine/PromotionHeaderAndControls';
import { PromotionMatrixTable } from './promotion-roll-engine/PromotionMatrixTable';
import { PromotionActionModals } from './promotion-roll-engine/PromotionActionModals';
import { PromotionCertificateModal } from './promotion-roll-engine/PromotionCertificateModal';
import { getExamPermissions } from '../../utils/examRoleGuards';
import { isMadrasaCategory } from '../../utils/institutionCategory';
import { AlertTriangle } from 'lucide-react';

const normalizeRollForCollision = (val: string) => {
  const ascii = String(val || '')
    .trim()
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .toLowerCase();
  if (/^\d+$/.test(ascii)) return String(parseInt(ascii, 10));
  return ascii;
};

export const PromotionAndRollEngineTab: React.FC = () => {
  const { institution, showToast, setCurrentView, currentUserRole, currentUserRoles } = useERP();
  const { students, classes, subjects, exams, examMarks, departments, promoteStudentsBatch } = useAcademic();
  const { canPublishUnlockDeletePromote } = getExamPermissions(currentUserRole, currentUserRoles);

  const isMadrasa = isMadrasaCategory(institution?.category);

  // Mode and Academic year state
  const currentMode = institution.semester_mode || '2-semester';
  const currentSession = institution.current_session || String(new Date().getFullYear());
  const computeNextSession = (sess: string) => {
    const ascii = String(sess || '').replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
    const parsed = parseInt(ascii, 10);
    return String((Number.isFinite(parsed) && parsed > 1900 ? parsed : new Date().getFullYear()) + 1);
  };
  const [targetSession, setTargetSession] = useState(() => computeNextSession(currentSession));

  useEffect(() => {
    setTargetSession(computeNextSession(currentSession));
  }, [institution.id, currentSession]);

  // Source Class
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '');

  useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  // Thresholds & Filters
  const [minGpaPass, setMinGpaPass] = useState<number>(1.0);
  const [searchQuery, setSearchQuery] = useState('');

  // Modal states
  const [selectedCertStudent, setSelectedCertStudent] = useState<EvaluatedPromotionStudent | null>(null);
  const [showCertModal, setShowCertModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [executionSummary, setExecutionSummary] = useState<ExecutionSummary | null>(null);

  const sourceClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) || classes[0],
    [classes, selectedClassId]
  );

  const defaultTargetClass = useMemo(
    () => findDefaultTargetClass(classes, sourceClass),
    [classes, sourceClass]
  );

  // Overrides per student
  const [selectedTargetClassId, setSelectedTargetClassId] = useState<string>('');
  const [targetClassOverrides, setTargetClassOverrides] = useState<Record<string, string>>({});
  const [statusOverrides, setStatusOverrides] = useState<Record<string, 'promoted' | 'retained' | 'conditional'>>({});
  const [rollOverrides, setRollOverrides] = useState<Record<string, string>>({});

  const activeDefaultTargetClass = useMemo(() => {
    return classes.find((c) => c.id === selectedTargetClassId) || defaultTargetClass;
  }, [classes, selectedTargetClassId, defaultTargetClass]);

  const classStudents = useMemo(() => {
    return students.filter(
      (s) =>
        s.status !== 'transferred' &&
        (s.class_id === selectedClassId || (!s.class_id && selectedClassId === classes[0]?.id))
    );
  }, [students, selectedClassId, classes]);

  const evaluatedStudents = useMemo(
    () =>
      evaluatePromotionStudents({
        classStudents,
        currentMode,
        currentSession,
        exams,
        examMarks,
        subjects,
        minGpaPass,
        statusOverrides,
        targetClassOverrides,
        rollOverrides,
        activeDefaultTargetClass,
        sourceClass,
        isMadrasa,
      }),
    [
      classStudents,
      currentMode,
      currentSession,
      exams,
      examMarks,
      subjects,
      minGpaPass,
      statusOverrides,
      targetClassOverrides,
      rollOverrides,
      activeDefaultTargetClass,
      sourceClass,
      isMadrasa,
    ]
  );

  const filteredList = useMemo(() => {
    if (!searchQuery.trim()) return evaluatedStudents;
    const q = searchQuery.toLowerCase();
    return evaluatedStudents.filter(
      (item) =>
        item.student.name_bn?.toLowerCase().includes(q) ||
        item.student.name_en?.toLowerCase().includes(q) ||
        item.student.student_id?.toLowerCase().includes(q) ||
        item.student.roll_no?.includes(q)
    );
  }, [evaluatedStudents, searchQuery]);

  const metrics = useMemo(() => calculatePromotionMetrics(evaluatedStudents), [evaluatedStudents]);

  const { duplicateRollStudentIds, duplicateRollSummary } = useMemo(() => {
    const groups = new Map<string, EvaluatedPromotionStudent[]>();
    evaluatedStudents.forEach((item) => {
      const effectiveClass = item.status === 'retained' ? sourceClass?.id || '' : item.targetClassId;
      const rollKey = normalizeRollForCollision(item.proposedRoll);
      if (!rollKey) return;
      const composite = `${effectiveClass}::${rollKey}`;
      const bucket = groups.get(composite) || [];
      bucket.push(item);
      groups.set(composite, bucket);
    });
    const dupIds = new Set<string>();
    const dupNotes: string[] = [];
    groups.forEach((list) => {
      if (list.length > 1) {
        list.forEach((item) => dupIds.add(item.student.id));
        dupNotes.push(`রোল ${list[0].proposedRoll} (${list.map((i) => i.student.name_bn).join(', ')})`);
      }
    });
    return { duplicateRollStudentIds: dupIds, duplicateRollSummary: dupNotes };
  }, [evaluatedStudents, sourceClass]);

  const unpublishedExamTitles = useMemo(() => {
    return (exams || [])
      .filter((e: any) => e?.status !== 'Published' && !e?.approved_by_principal)
      .map((e: any) => e?.title_bn || e?.title || e?.id);
  }, [exams]);

  const handleStatusChange = (studentId: string, status: 'promoted' | 'retained' | 'conditional') => {
    setStatusOverrides((prev) => ({ ...prev, [studentId]: status }));
    if (status === 'retained') {
      setTargetClassOverrides((prev) => ({ ...prev, [studentId]: sourceClass?.id || '' }));
    } else {
      setTargetClassOverrides((prev) => ({
        ...prev,
        [studentId]: activeDefaultTargetClass?.id || defaultTargetClass?.id || '',
      }));
    }
  };

  const handleRollChange = (studentId: string, val: string) => {
    setRollOverrides((prev) => ({ ...prev, [studentId]: val }));
  };

  const handleTargetClassChange = (studentId: string, classId: string) => {
    setTargetClassOverrides((prev) => ({ ...prev, [studentId]: classId }));
  };

  const handleOpenCertificate = (item: EvaluatedPromotionStudent) => {
    setSelectedCertStudent(item);
    setShowCertModal(true);
  };

  const handleRequestOpenConfirm = () => {
    if (!canPublishUnlockDeletePromote) {
      showToast('চূড়ান্ত প্রমোশন অনুমোদনের অনুমতি কেবল অধ্যক্ষ বা প্রতিষ্ঠান অ্যাডমিনের রয়েছে।', 'warning');
      return;
    }
    if (duplicateRollStudentIds.size > 0) {
      showToast(
        `ডুপ্লিকেট রোল নম্বর সংশোধন করুন: ${duplicateRollSummary[0] || 'একাধিক শিক্ষার্থীর একই রোল রয়েছে'}।`,
        'error'
      );
      return;
    }
    const emptyRoll = evaluatedStudents.find((item) => !String(item.proposedRoll || '').trim());
    if (emptyRoll) {
      showToast(`${emptyRoll.student.name_bn}-এর নতুন রোল নম্বর খালি রাখা যাবে না।`, 'warning');
      return;
    }
    setShowConfirmModal(true);
  };

  const handleExecutePromotion = async () => {
    if (!canPublishUnlockDeletePromote) {
      showToast('চূড়ান্ত প্রমোশন অনুমোদনের অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (duplicateRollStudentIds.size > 0) {
      showToast('ডুপ্লিকেট রোল নম্বর থাকায় প্রমোশন কার্যকর করা যাবে না।', 'error');
      return;
    }
    if (evaluatedStudents.length === 0) {
      showToast('প্রমোশন কার্যকর করার জন্য কোনো শিক্ষার্থী পাওয়া যায়নি।', 'warning');
      return;
    }
    setIsProcessing(true);
    try {
      const basis = currentMode === '4-semester' ? '4-semester-cumulative' : 'final-exam-only';
      const payload = evaluatedStudents.map((item) => ({
        student_id: item.student.id,
        target_class_id: item.targetClassId,
        new_roll_no: item.proposedRoll,
        target_session: targetSession,
        status: item.status,
        merit_position: item.meritPosition,
        total_marks: item.evaluatedTotal,
        gpa: item.evaluatedGpa,
        basis: basis as any,
      }));

      const ok = await promoteStudentsBatch(payload);
      if (ok === false) {
        setShowConfirmModal(false);
        return;
      }

      setExecutionSummary({
        total: payload.length,
        promoted: payload.filter((p) => p.status === 'promoted' || p.status === 'conditional').length,
        retained: payload.filter((p) => p.status === 'retained').length,
        sourceClassTitle: sourceClass?.name_bn || sourceClass?.name,
        targetClassTitle: activeDefaultTargetClass?.name_bn || activeDefaultTargetClass?.name,
        targetSession,
        mode: currentMode,
      });

      setStatusOverrides({});
      setRollOverrides({});
      setTargetClassOverrides({});
      setShowConfirmModal(false);
      setShowSuccessModal(true);
    } catch (e) {
      console.error(e);
      showToast('প্রমোশন কার্যকর করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div id="promotion-register-print-area" className="space-y-6 animate-in fade-in duration-300">
      <PromotionHeaderAndControls
        institutionNameBn={institution.name_bn}
        currentMode={currentMode}
        currentSession={currentSession}
        targetSession={targetSession}
        setTargetSession={setTargetSession}
        classes={classes}
        departments={departments}
        selectedClassId={selectedClassId}
        onSelectSourceClass={(classId) => {
          setSelectedClassId(classId);
          setSelectedTargetClassId('');
          setStatusOverrides({});
          setRollOverrides({});
          setTargetClassOverrides({});
        }}
        selectedTargetClassId={selectedTargetClassId}
        defaultTargetClassId={defaultTargetClass?.id}
        onSelectDefaultTargetClass={(targetId) => {
          setSelectedTargetClassId(targetId);
          setTargetClassOverrides((prev) => {
            const updated: Record<string, string> = { ...prev };
            evaluatedStudents.forEach((st) => {
              if (st.status !== 'retained') {
                updated[st.student.id] = targetId;
              }
            });
            return updated;
          });
        }}
        minGpaPass={minGpaPass}
        setMinGpaPass={setMinGpaPass}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        metrics={metrics}
        hasEvaluatedStudents={evaluatedStudents.length > 0}
        canExecutePromotion={canPublishUnlockDeletePromote}
        hasDuplicateRolls={duplicateRollStudentIds.size > 0}
        onOpenSettings={() => setCurrentView('settings')}
        onOpenConfirmModal={handleRequestOpenConfirm}
        onExportCSV={() =>
          exportPromotionCSV({
            evaluatedStudents,
            classes,
            currentMode,
            selectedClassId,
            targetSession,
            showToast,
          })
        }
        onExportPDF={() =>
          exportPromotionPDF({
            evaluatedStudents,
            sourceClass,
            currentMode,
            currentSession,
            selectedClassId,
            targetSession,
            showToast,
          })
        }
      />

      {duplicateRollStudentIds.size > 0 && (
        <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">ডুপ্লিকেট রোল নম্বর শনাক্ত হয়েছে — প্রমোশন অনুমোদনের আগে সংশোধন করুন:</p>
            <p className="text-[11px] mt-0.5">{duplicateRollSummary.join(' • ')}</p>
          </div>
        </div>
      )}

      {unpublishedExamTitles.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">অপ্রকাশিত পরীক্ষার সতর্কতা ({unpublishedExamTitles.length}টি পরীক্ষা এখনো Published নয়):</p>
            <p className="text-[11px] mt-0.5">
              {unpublishedExamTitles.slice(0, 4).join(', ')}। প্রমোশন কার্যকর করার আগে সংশ্লিষ্ট পরীক্ষাগুলোর ফলাফল প্রকাশ (Publish) করে নেওয়া সবচেয়ে নিরাপদ।
            </p>
          </div>
        </div>
      )}

      <PromotionMatrixTable
        sourceClass={sourceClass}
        defaultTargetClass={activeDefaultTargetClass}
        currentMode={currentMode}
        classes={classes}
        filteredList={filteredList}
        hasEvaluatedStudents={evaluatedStudents.length > 0}
        canExecutePromotion={canPublishUnlockDeletePromote}
        duplicateRollStudentIds={duplicateRollStudentIds}
        onStatusChange={handleStatusChange}
        onTargetClassChange={handleTargetClassChange}
        onRollChange={handleRollChange}
        onOpenCertificate={handleOpenCertificate}
        onOpenConfirmModal={handleRequestOpenConfirm}
      />

      <PromotionActionModals
        institutionNameBn={institution.name_bn}
        isMadrasa={isMadrasa}
        currentMode={currentMode}
        sourceClassNameBn={sourceClass?.name_bn}
        defaultTargetClassNameBn={activeDefaultTargetClass?.name_bn}
        targetSession={targetSession}
        metrics={metrics}
        unpublishedExamTitles={unpublishedExamTitles}
        showConfirmModal={showConfirmModal}
        setShowConfirmModal={setShowConfirmModal}
        isProcessing={isProcessing}
        onExecutePromotion={handleExecutePromotion}
        showSuccessModal={showSuccessModal}
        setShowSuccessModal={setShowSuccessModal}
        executionSummary={executionSummary}
      />

      <PromotionCertificateModal
        isOpen={showCertModal}
        selectedCertStudent={selectedCertStudent}
        sourceClass={sourceClass}
        defaultTargetClass={activeDefaultTargetClass}
        classes={classes}
        targetSession={targetSession}
        currentMode={currentMode}
        onClose={() => setShowCertModal(false)}
      />
    </div>
  );
};
