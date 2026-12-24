import { useState, useEffect, useMemo, useRef } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';
import { computeTabulationData, ExamResultTab, MarkEntryRowState } from './examResultHelpers';
import { parseNumericInput, sanitizeDecimalTextInput, toBengaliDigits } from '../../../utils/numberValidation';
import {
  buildAutoFillMarksState,
  buildClearedMarksState,
  buildMarksHydrationMap,
  buildMarksSavePayload,
} from './examMarksEntryHandlers';
import { getExamPermissions } from '../../../utils/examRoleGuards';
import { isMadrasaCategory } from '../../../utils/institutionCategory';
import { doesMarkMatchStudent } from '../../../utils/examGradingEngine';
import { sortStudentsList, StudentSortMode } from '../../../utils/studentSort';

const normalizeScopeTok = (v: unknown): string => String(v || '').trim().toLowerCase();

export const useExamResultState = () => {
  const { institution, activeInstitutionId, setCurrentView, showToast, currentUserRole, currentUserRoles, currentUserDetails } = useERP();
  const permissions = useMemo(
    () => getExamPermissions(currentUserRole, currentUserRoles),
    [currentUserRole, currentUserRoles]
  );
  const {
    exams,
    classes,
    subjects,
    students,
    teachers,
    departments,
    examMarks,
    resultSummaries,
    getExamRemark,
    saveExamRemark,
    saveExamRemarksBatch,
    saveMarks,
    addExam,
    updateExam,
    deleteExam,
    lockExamResults,
    unlockExamResults,
    approveAndPublishResults,
  } = useAcademic();

  const isMadrasa = isMadrasaCategory(institution?.category);

  const [activeTab, setActiveTab] = useState<ExamResultTab>('marks_entry');
  const [selectedExamId, setSelectedExamId] = useState(exams[0]?.id || '');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id || '');
  const [marksPage, setMarksPage] = useState(1);
  const [marksPageSize, setMarksPageSize] = useState<25 | 50 | 100>(25);
  const [studentSortBy, setStudentSortBy] = useState<StudentSortMode>('roll');
  const [showMarksheetModal, setShowMarksheetModal] = useState(false);
  const [selectedStudentForMarksheet, setSelectedStudentForMarksheet] = useState<any>(null);
  const [draftRemarks, setDraftRemarks] = useState<Record<string, string>>({});

  const [showAddExamModal, setShowAddExamModal] = useState(false);
  const [showEditExamModal, setShowEditExamModal] = useState(false);
  const [editingExam, setEditingExam] = useState<any>(null);
  const [unlockModalExamId, setUnlockModalExamId] = useState<string | null>(null);
  const [isUnlockingExam, setIsUnlockingExam] = useState(false);
  const [showAutoFillConfirmModal, setShowAutoFillConfirmModal] = useState(false);

  const requestUnlockExam = (examId: string) => {
    if (!permissions.canPublishUnlockDeletePromote) {
      showToast('শুধুমাত্র অধ্যক্ষ বা প্রতিষ্ঠান অ্যাডমিন ফলাফল আনলক করতে পারবেন।', 'error');
      return;
    }
    setUnlockModalExamId(examId);
  };

  const confirmUnlockExam = async (reason: string) => {
    if (!unlockModalExamId) return;
    setIsUnlockingExam(true);
    try {
      const ok = await unlockExamResults(unlockModalExamId, reason);
      if (ok !== false) {
        setUnlockModalExamId(null);
      }
    } finally {
      setIsUnlockingExam(false);
    }
  };

  const getActiveRemarkValue = (studentId: string, altStudentId?: string) => {
    const draftKey = `${selectedExamId}::${studentId}`;
    if (draftRemarks[draftKey] !== undefined) return draftRemarks[draftKey];
    return getExamRemark(selectedExamId, studentId, altStudentId);
  };

  useEffect(() => {
    if (exams.length > 0 && !exams.some((e) => e.id === selectedExamId)) {
      setSelectedExamId(exams[0].id);
    }
  }, [exams, selectedExamId]);

  useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  useEffect(() => {
    const classSubs = subjects.filter((s) => !s.class_id || s.class_id === 'all' || s.class_id === selectedClassId);
    const validSubs = classSubs.length > 0 ? classSubs : subjects;
    if (validSubs.length > 0 && !validSubs.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(validSubs[0].id);
    }
  }, [subjects, selectedClassId, selectedSubjectId]);

  const classStudents = useMemo(
    () =>
      sortStudentsList(
        students.filter((s) => {
          const matchesClass = s.class_id === selectedClassId || (!s.class_id && selectedClassId === classes[0]?.id);
          if (!matchesClass) return false;
          if (s.status !== 'transferred') return true;
          return examMarks.some(
            (m) => m.exam_id === selectedExamId && doesMarkMatchStudent(m, s)
          );
        }),
        studentSortBy
      ),
    [students, selectedClassId, classes, examMarks, selectedExamId, studentSortBy]
  );

  const classSubjects = useMemo(() => {
    const specific = subjects.filter(
      (s) => !s.class_id || s.class_id === 'all' || s.class_id === selectedClassId
    );
    return specific.length > 0 ? specific : subjects;
  }, [subjects, selectedClassId]);

  const currentExam = useMemo(() => exams.find((e) => e.id === selectedExamId), [exams, selectedExamId]);
  const isExamLocked = currentExam?.status === 'Marks Locked' || currentExam?.status === 'Published';

  const activeSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) || classSubjects[0] || subjects[0],
    [subjects, selectedSubjectId, classSubjects]
  );
  const activeSubjFull = useMemo(() => Number(activeSubject?.full_marks || 100) || 100, [activeSubject]);
  const activeSubjPass = useMemo(() => {
    const raw = Number(activeSubject?.pass_marks);
    return Number.isFinite(raw) && raw > 0 ? Math.min(activeSubjFull, raw) : undefined;
  }, [activeSubject, activeSubjFull]);

  // Teacher assignment scope check (mirrors server-side resolveTeacherAssignmentScope)
  const teacherScope = useMemo(() => {
    if (!permissions.canEnterMarks || permissions.canManageExamsAndLock) {
      return { classAllowed: true, subjectAllowed: true, warning: null as string | null };
    }
    const uidCandidates = new Set(
      [
        currentUserDetails?.id,
        (currentUserDetails as any)?.uid,
        (currentUserDetails as any)?.email,
        (currentUserDetails as any)?.username,
        (currentUserDetails as any)?.teacher_id,
      ]
        .filter(Boolean)
        .map(normalizeScopeTok)
    );
    if (uidCandidates.size === 0) {
      return { classAllowed: true, subjectAllowed: true, warning: null as string | null };
    }
    const matchedTeacher = (teachers || []).find((t: any) => {
      const keys = [t?.id, t?.teacher_id, t?.email, t?.mobile].filter(Boolean).map(normalizeScopeTok);
      return keys.some((k) => uidCandidates.has(k));
    });
    if (!matchedTeacher) {
      return { classAllowed: true, subjectAllowed: true, warning: null as string | null };
    }
    const assignedClasses: string[] = Array.isArray((matchedTeacher as any).assigned_classes)
      ? (matchedTeacher as any).assigned_classes
      : [];
    const assignedSubjects: string[] = Array.isArray((matchedTeacher as any).assigned_subjects)
      ? (matchedTeacher as any).assigned_subjects
      : [];

    const classTokens = new Set<string>();
    assignedClasses.map(normalizeScopeTok).filter(Boolean).forEach((tok) => {
      classTokens.add(tok);
      classes.forEach((cls: any) => {
        const cts = [cls?.id, cls?.name, cls?.name_bn, cls?.name_en].map(normalizeScopeTok).filter(Boolean);
        if (cts.includes(tok)) cts.forEach((c) => classTokens.add(c));
      });
    });

    const subjectTokens = new Set<string>();
    assignedSubjects.map(normalizeScopeTok).filter(Boolean).forEach((tok) => {
      subjectTokens.add(tok);
      subjects.forEach((sub: any) => {
        const sts = [sub?.id, sub?.code, sub?.name_bn, sub?.name_en].map(normalizeScopeTok).filter(Boolean);
        if (sts.includes(tok)) sts.forEach((s) => subjectTokens.add(s));
      });
    });

    const selectedClassObj = classes.find((c: any) => c.id === selectedClassId);
    const curClassTokens = [selectedClassId, selectedClassObj?.name, selectedClassObj?.name_bn, selectedClassObj?.name_en]
      .map(normalizeScopeTok)
      .filter(Boolean);
    const classAllowed = classTokens.size === 0 || curClassTokens.some((t) => classTokens.has(t));

    const curSubTokens = [selectedSubjectId, activeSubject?.code, activeSubject?.name_bn, activeSubject?.name_en]
      .map(normalizeScopeTok)
      .filter(Boolean);
    const subjectAllowed = subjectTokens.size === 0 || curSubTokens.some((t) => subjectTokens.has(t));

    let warning: string | null = null;
    if (!classAllowed) {
      warning = 'এই শ্রেণিতে নম্বর এন্ট্রি করার জন্য আপনি অ্যাসাইন্ড নন। কেবল নির্ধারিত শ্রেণিতে নম্বর এন্ট্রি করা যাবে।';
    } else if (!subjectAllowed) {
      warning = 'এই বিষয়ে নম্বর এন্ট্রি করার জন্য আপনি অ্যাসাইন্ড নন। কেবল নির্ধারিত বিষয়ে নম্বর এন্ট্রি করা যাবে।';
    }
    return { classAllowed, subjectAllowed, warning };
  }, [permissions, currentUserDetails, teachers, classes, subjects, selectedClassId, selectedSubjectId, activeSubject]);

  const teacherScopeWarning = teacherScope.warning;
  const canEnterRemarksForCurrentClass = permissions.canEnterMarks && teacherScope.classAllowed;

  const [marksState, setMarksState] = useState<Record<string, MarkEntryRowState>>({});
  const [dirtyMarksMap, setDirtyMarksMap] = useState<Record<string, boolean>>({});
  const [isSavingMarks, setIsSavingMarks] = useState(false);
  const [pendingSwitchAction, setPendingSwitchAction] = useState<{
    type: 'exam' | 'class' | 'subject' | 'tab';
    value: string;
  } | null>(null);

  const dirtyMarksRef = useRef<Record<string, boolean>>({});
  dirtyMarksRef.current = dirtyMarksMap;
  const marksStateRef = useRef<Record<string, MarkEntryRowState>>({});
  marksStateRef.current = marksState;
  const lastScopeKeyRef = useRef<string>('');

  const dirtyCount = useMemo(() => Object.values(dirtyMarksMap).filter(Boolean).length, [dirtyMarksMap]);

  useEffect(() => {
    if (dirtyCount <= 0 || isExamLocked) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [dirtyCount, isExamLocked]);

  useEffect(() => {
    const scopeKey = `${selectedExamId}::${selectedClassId}::${selectedSubjectId}`;
    const isScopeChanged = lastScopeKeyRef.current !== scopeKey;
    lastScopeKeyRef.current = scopeKey;

    setMarksState((prev) =>
      buildMarksHydrationMap({
        classStudents,
        examMarks,
        selectedExamId,
        selectedSubjectId,
        isScopeChanged,
        dirtyMarks: dirtyMarksRef.current,
        prevMarks: prev,
      })
    );

    if (isScopeChanged) {
      setDirtyMarksMap({});
    }
  }, [selectedExamId, selectedClassId, selectedSubjectId, classStudents, examMarks]);

  const applyScopeChange = (type: 'exam' | 'class' | 'subject' | 'tab', value: string) => {
    setDirtyMarksMap({});
    if (type === 'tab') {
      setActiveTab(value as ExamResultTab);
    } else if (type === 'exam') {
      setSelectedExamId(value);
      setMarksPage(1);
    } else if (type === 'class') {
      setSelectedClassId(value);
      setMarksPage(1);
    } else {
      setSelectedSubjectId(value);
    }
  };

  const requestScopeChange = (type: 'exam' | 'class' | 'subject' | 'tab', value: string) => {
    if (
      (type === 'tab' && value === activeTab) ||
      (type === 'exam' && value === selectedExamId) ||
      (type === 'class' && value === selectedClassId) ||
      (type === 'subject' && value === selectedSubjectId)
    ) {
      return;
    }
    if (dirtyCount > 0 && !isExamLocked) {
      setPendingSwitchAction({ type, value });
      return;
    }
    applyScopeChange(type, value);
  };

  const handleScoreChange = (studentId: string, field: 'written' | 'mcq' | 'viva', rawInput: string) => {
    if (!permissions.canEnterMarks || isExamLocked || teacherScopeWarning) return;
    const cleaned = sanitizeDecimalTextInput(rawInput);
    const currentRow: MarkEntryRowState = marksState[studentId] || {
      written: 0,
      mcq: 0,
      viva: 0,
      writtenText: '',
      mcqText: '',
      vivaText: '',
      is_absent: false,
      hasSavedRecord: false,
    };

    if (cleaned === '') {
      const nextWrittenText = field === 'written' ? '' : (currentRow.writtenText ?? '');
      const nextMcqText = field === 'mcq' ? '' : (currentRow.mcqText ?? '');
      const nextVivaText = field === 'viva' ? '' : (currentRow.vivaText ?? '');
      const isNowCompletelyEmptyUnsaved =
        !currentRow.hasSavedRecord &&
        nextWrittenText === '' &&
        nextMcqText === '' &&
        nextVivaText === '';

      setDirtyMarksMap((prev) => {
        if (isNowCompletelyEmptyUnsaved) {
          const nextDirty = { ...prev };
          delete nextDirty[studentId];
          return nextDirty;
        }
        return { ...prev, [studentId]: true };
      });
      setMarksState((prev) => ({
        ...prev,
        [studentId]: {
          ...currentRow,
          written: field === 'written' ? 0 : Number(currentRow.written) || 0,
          mcq: field === 'mcq' ? 0 : Number(currentRow.mcq) || 0,
          viva: field === 'viva' ? 0 : Number(currentRow.viva) || 0,
          writtenText: nextWrittenText,
          mcqText: nextMcqText,
          vivaText: nextVivaText,
          is_absent: false,
        },
      }));
      return;
    }

    const parsedVal = Math.max(0, Math.round(parseNumericInput(cleaned, 0) * 100) / 100);
    const curW = Number(currentRow.written) || 0;
    const curM = Number(currentRow.mcq) || 0;
    const curV = Number(currentRow.viva) || 0;
    const otherVal =
      field === 'written'
        ? Math.round((curM + curV) * 100) / 100
        : field === 'mcq'
        ? Math.round((curW + curV) * 100) / 100
        : Math.round((curW + curM) * 100) / 100;
    const maxForThisField = Math.max(0, Math.round((activeSubjFull - otherVal) * 100) / 100);

    let finalNum = parsedVal;
    let finalText = cleaned;
    if (Math.round((parsedVal + otherVal) * 100) / 100 > activeSubjFull) {
      finalNum = maxForThisField;
      finalText = String(maxForThisField);
      showToast(
        `লিখিত, MCQ ও মৌখিক নম্বরের যোগফল বিষয়ের পূর্ণমান (${toBengaliDigits(activeSubjFull)}) অতিক্রম করতে পারবে না।`,
        'warning'
      );
    }

    setDirtyMarksMap((prev) => ({ ...prev, [studentId]: true }));
    setMarksState((prev) => ({
      ...prev,
      [studentId]: {
        ...currentRow,
        written: field === 'written' ? finalNum : curW,
        mcq: field === 'mcq' ? finalNum : curM,
        viva: field === 'viva' ? finalNum : curV,
        writtenText: field === 'written' ? finalText : (currentRow.writtenText ?? ''),
        mcqText: field === 'mcq' ? finalText : (currentRow.mcqText ?? ''),
        vivaText: field === 'viva' ? finalText : (currentRow.vivaText ?? ''),
        is_absent: false,
      },
    }));
  };

  const handleToggleAbsent = (studentId: string, isAbsent: boolean) => {
    if (!permissions.canEnterMarks || isExamLocked || teacherScopeWarning) return;
    setDirtyMarksMap((prev) => ({ ...prev, [studentId]: true }));
    setMarksState((prev) => {
      const currentRow: MarkEntryRowState = prev[studentId] || {
        written: 0,
        mcq: 0,
        viva: 0,
        writtenText: '',
        mcqText: '',
        vivaText: '',
        is_absent: false,
        hasSavedRecord: false,
      };
      return {
        ...prev,
        [studentId]: {
          ...currentRow,
          written: isAbsent ? 0 : currentRow.written,
          mcq: isAbsent ? 0 : currentRow.mcq,
          viva: isAbsent ? 0 : currentRow.viva,
          writtenText: isAbsent ? '' : (currentRow.writtenText ?? ''),
          mcqText: isAbsent ? '' : (currentRow.mcqText ?? ''),
          vivaText: isAbsent ? '' : (currentRow.vivaText ?? ''),
          is_absent: isAbsent,
        },
      };
    });
  };

  const handleAutoFillSampleMarks = () => {
    if (!permissions.canPublishUnlockDeletePromote || isExamLocked) return;
    setShowAutoFillConfirmModal(true);
  };

  const confirmAutoFillSampleMarks = () => {
    if (!permissions.canPublishUnlockDeletePromote || isExamLocked) return;
    const { next, nextDirty } = buildAutoFillMarksState(classStudents, activeSubjFull, marksState);
    setMarksState(next);
    setDirtyMarksMap(nextDirty);
    setShowAutoFillConfirmModal(false);
    showToast(
      `সকল শিক্ষার্থীর জন্য পূর্ণমান ${toBengaliDigits(activeSubjFull)} অনুযায়ী নমুনা নম্বর লোড করা হয়েছে।`,
      'info'
    );
  };

  const handleClearMarks = () => {
    if (!permissions.canEnterMarks || isExamLocked || teacherScopeWarning) return;
    const { next, nextDirty } = buildClearedMarksState({
      classStudents,
      examMarks,
      selectedExamId,
      selectedSubjectId,
    });
    setMarksState(next);
    setDirtyMarksMap(nextDirty);
    showToast('অসংরক্ষিত পরিবর্তনসমূহ বাতিল করে পূর্বের সংরক্ষিত নম্বর ফিরিয়ে আনা হয়েছে।', 'info');
  };

  const handleSaveMarks = async (): Promise<boolean> => {
    if (isSavingMarks) return false;
    if (!permissions.canEnterMarks) {
      showToast('নম্বর এন্ট্রি বা সংরক্ষণের অনুমতি আপনার নেই।', 'error');
      return false;
    }
    if (teacherScopeWarning) {
      showToast(teacherScopeWarning, 'error');
      return false;
    }
    if (isExamLocked) {
      showToast('পরীক্ষাটি লক করা রয়েছে। নম্বর সংরক্ষণ করতে প্রথমে পরীক্ষাটি আনলক করুন।', 'error');
      return false;
    }

    const studentsToSave = classStudents.filter((s) => {
      if (!dirtyMarksMap[s.id]) return false;
      const st = marksState[s.id];
      if (!st) return false;
      const hasTyped =
        (st.writtenText ?? '') !== '' ||
        (st.mcqText ?? '') !== '' ||
        (st.vivaText ?? '') !== '';
      return Boolean(st.is_absent || hasTyped || st.hasSavedRecord);
    });

    if (studentsToSave.length === 0) {
      setDirtyMarksMap({});
      showToast('সংরক্ষণের জন্য কোনো নতুন বা পরিবর্তিত নম্বর নেই।', 'info');
      return false;
    }

    const built = buildMarksSavePayload({
      studentsToSave,
      marksState,
      curSubj: activeSubject,
      curSubjFullMarks: activeSubjFull,
      activeSubjPass,
      institutionId: activeInstitutionId || institution?.id || 'inst-001',
      selectedExamId,
      selectedClassId,
      selectedSubjectId,
      isMadrasa,
    });

    if (built.ok === false) {
      showToast(built.error, 'error');
      return false;
    }

    const savedSnapshotByStudentId = new Map<string, string>();
    studentsToSave.forEach((s) => {
      const st = marksState[s.id];
      savedSnapshotByStudentId.set(
        s.id,
        JSON.stringify([st?.written ?? 0, st?.mcq ?? 0, st?.viva ?? 0, Boolean(st?.is_absent)])
      );
    });

    setIsSavingMarks(true);
    try {
      const result = await saveMarks(built.items);
      if (result?.success) {
        setDirtyMarksMap((prev) => {
          const next = { ...prev };
          studentsToSave.forEach((s) => {
            const latest = marksStateRef.current[s.id];
            const latestSig = JSON.stringify([
              latest?.written ?? 0,
              latest?.mcq ?? 0,
              latest?.viva ?? 0,
              Boolean(latest?.is_absent),
            ]);
            if (latestSig === savedSnapshotByStudentId.get(s.id)) {
              delete next[s.id];
            }
          });
          return next;
        });
        setMarksState((prev) => {
          const updated = { ...prev };
          studentsToSave.forEach((s) => {
            if (updated[s.id]) {
              updated[s.id] = { ...updated[s.id], hasSavedRecord: true };
            }
          });
          return updated;
        });
        return true;
      }
      return false;
    } finally {
      setIsSavingMarks(false);
    }
  };

  const handleOpenMarksheet = (student: any) => {
    setSelectedStudentForMarksheet(student);
    setShowMarksheetModal(true);
  };

  const handleOpenEditExam = (ex: any) => {
    if (!permissions.canManageExamsAndLock) {
      showToast('পরীক্ষার সময়সূচি সম্পাদনার অনুমতি কেবল পরীক্ষা নিয়ন্ত্রক বা অ্যাডমিনের রয়েছে।', 'warning');
      return;
    }
    setEditingExam(ex);
    setShowEditExamModal(true);
  };

  const tabulationData = useMemo(
    () =>
      computeTabulationData({
        classStudents,
        examMarks,
        selectedExamId,
        classSubjects,
        marksState,
        dirtyMarksMap,
        selectedSubjectId,
        isMadrasa,
      }),
    [classStudents, examMarks, selectedExamId, classSubjects, marksState, dirtyMarksMap, selectedSubjectId, isMadrasa]
  );

  return {
    institution,
    setCurrentView,
    showToast,
    exams,
    classes,
    subjects,
    departments,
    examMarks,
    resultSummaries,
    saveExamRemark,
    saveExamRemarksBatch,
    addExam,
    updateExam,
    deleteExam,
    lockExamResults,
    unlockExamResults,
    approveAndPublishResults,
    isMadrasa,
    activeTab,
    setActiveTab,
    selectedExamId,
    setSelectedExamId,
    selectedClassId,
    setSelectedClassId,
    selectedSubjectId,
    marksPage,
    setMarksPage,
    marksPageSize,
    setMarksPageSize,
    studentSortBy,
    setStudentSortBy,
    showMarksheetModal,
    setShowMarksheetModal,
    selectedStudentForMarksheet,
    setDraftRemarks,
    showAddExamModal,
    setShowAddExamModal,
    showEditExamModal,
    setShowEditExamModal,
    editingExam,
    setEditingExam,
    getActiveRemarkValue,
    classStudents,
    classSubjects,
    isExamLocked,
    activeSubjFull,
    activeSubjPass,
    marksState,
    dirtyMarksMap,
    dirtyCount,
    isSavingMarks,
    pendingSwitchAction,
    setPendingSwitchAction,
    applyScopeChange,
    requestScopeChange,
    handleScoreChange,
    handleToggleAbsent,
    permissions,
    activeSubject,
    unlockModalExamId,
    setUnlockModalExamId,
    isUnlockingExam,
    requestUnlockExam,
    confirmUnlockExam,
    showAutoFillConfirmModal,
    setShowAutoFillConfirmModal,
    confirmAutoFillSampleMarks,
    handleAutoFillSampleMarks,
    handleClearMarks,
    handleSaveMarks,
    handleOpenMarksheet,
    handleOpenEditExam,
    tabulationData,
    teacherScopeWarning,
    canEnterRemarksForCurrentClass,
  };
};
