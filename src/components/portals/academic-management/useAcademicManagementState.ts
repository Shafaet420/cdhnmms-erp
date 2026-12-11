import React, { useState, useRef, useEffect } from 'react';
import { useAcademic } from '../../../context/AcademicContext';
import { useERP } from '../../../context/ERPContext';
import { printElement } from '../../../utils/printUtils';
import {
  safeStorage,
  fetchSettingsBundle,
  fetchWithAuthRetry,
  invalidateSettingsBundleCache,
} from '../../../utils/safeStorage';
import { AcademicRoutine } from '../../../types';
import {
  buildDefaultSyllabusForTenant,
  STANDARD_PERIOD_PRESETS,
  SyllabusItem,
} from './academicManagementHelpers';

export type AcademicManagementTab =
  | 'routine'
  | 'departments'
  | 'classes'
  | 'subjects'
  | 'syllabus'
  | 'diary';

export const useAcademicManagementState = () => {
  const { institution, showToast } = useERP();
  const academic = useAcademic();
  const {
    classes = [],
    subjects = [],
    routines = [],
    departments = [],
    teachers = [],
    dailyDiaries = [],
    addRoutine,
    updateRoutine,
    deleteRoutine,
    copyDayRoutine,
    clearClassRoutine,
    generateDefaultRoutineForClass,
  } = academic || {};

  const [activeTab, setActiveTab] = useState<AcademicManagementTab>('routine');

  const isMadrasa =
    !institution?.category ||
    [
      'Qaumi_Madrasa',
      'Alia_Madrasa',
      'Noorani_Hafizia',
      'madrasa_nurani',
      'madrasa_qawmi',
      'madrasa_hifz',
      'islamic_academy',
    ].includes(institution.category);
  const sessionLabel = institution.current_session || new Date().getFullYear().toString();
  const currentInstId = institution.id || 'inst-001';

  const [syllabusList, setSyllabusList] = useState<SyllabusItem[]>(() => {
    const saved = safeStorage.getJSON<SyllabusItem[]>(`cdhnms_syllabus_${currentInstId}`, []);
    return saved && saved.length > 0
      ? saved
      : buildDefaultSyllabusForTenant(
          currentInstId,
          sessionLabel,
          classes,
          subjects,
          teachers,
          institution.principal_name
        );
  });

  const [loadedSyllabusInstId, setLoadedSyllabusInstId] = useState<string>(currentInstId);
  const syllabusServerSyncReadyRef = useRef<boolean>(false);
  const confirmAutoGenTimerRef = useRef<number>(0);
  const confirmResetTimerRef = useRef<number>(0);

  const persistSyllabusToServer = (items: SyllabusItem[], instId: string) => {
    safeStorage.setItem(`cdhnms_syllabus_${instId}`, JSON.stringify(items));
    fetchWithAuthRetry(
      '/api/settings/collections',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ syllabusItems: items }),
      },
      instId
    )
      .then((res) => {
        if (res.ok) {
          invalidateSettingsBundleCache(instId);
        }
      })
      .catch(() => {});
  };

  const setSyllabusListSynced: React.Dispatch<React.SetStateAction<SyllabusItem[]>> = (updater) => {
    setSyllabusList((prev) => {
      const next = typeof updater === 'function' ? (updater as (p: SyllabusItem[]) => SyllabusItem[])(prev) : updater;
      if (syllabusServerSyncReadyRef.current) {
        persistSyllabusToServer(next, currentInstId);
      } else {
        safeStorage.setItem(`cdhnms_syllabus_${currentInstId}`, JSON.stringify(next));
      }
      return next;
    });
  };

  useEffect(() => {
    let isMounted = true;
    syllabusServerSyncReadyRef.current = false;
    const saved = safeStorage.getJSON<SyllabusItem[]>(`cdhnms_syllabus_${currentInstId}`, []);
    if (saved && saved.length > 0) {
      setSyllabusList(saved);
    } else {
      setSyllabusList(
        buildDefaultSyllabusForTenant(
          currentInstId,
          sessionLabel,
          classes,
          subjects,
          teachers,
          institution.principal_name
        )
      );
    }
    setLoadedSyllabusInstId(currentInstId);

    fetchSettingsBundle(currentInstId)
      .then((json) => {
        if (!isMounted) return;
        const remoteItems = json?.data?.syllabusItems;
        if (Array.isArray(remoteItems) && remoteItems.length > 0) {
          setSyllabusList(remoteItems);
          safeStorage.setItem(`cdhnms_syllabus_${currentInstId}`, JSON.stringify(remoteItems));
        }
        syllabusServerSyncReadyRef.current = true;
      })
      .catch(() => {
        if (isMounted) syllabusServerSyncReadyRef.current = true;
      });

    return () => {
      isMounted = false;
    };
  }, [currentInstId, classes[0]?.id, subjects[0]?.id, teachers[0]?.name_bn]);

  useEffect(() => {
    if (loadedSyllabusInstId !== currentInstId) return;
    safeStorage.setItem(`cdhnms_syllabus_${currentInstId}`, JSON.stringify(syllabusList));
  }, [syllabusList, currentInstId, loadedSyllabusInstId]);

  const [newSyllabusChapter, setNewSyllabusChapter] = useState('');
  const [newSyllabusTopics, setNewSyllabusTopics] = useState('');
  const [newSyllabusTargetDate, setNewSyllabusTargetDate] = useState('');
  const [newSyllabusSubjectId, setNewSyllabusSubjectId] = useState(subjects[0]?.id || 'sub-01');
  const [newSyllabusTeacherName, setNewSyllabusTeacherName] = useState(teachers[0]?.name_bn || '');
  const [showAddSyllabusModal, setShowAddSyllabusModal] = useState(false);

  const [selectedDeptId, setSelectedDeptId] = useState<string>('all');
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || '');
  const [selectedDay, setSelectedDay] = useState<string>('শনিবার');
  const [routineViewMode, setRoutineViewMode] = useState<'matrix' | 'daily'>('matrix');

  useEffect(() => {
    if (classes.length === 0) return;
    if (activeTab === 'syllabus' && selectedClassId === 'all') return;
    if (!classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId, activeTab]);

  const [showAddEditModal, setShowAddEditModal] = useState<boolean>(false);
  const [editingSlot, setEditingSlot] = useState<AcademicRoutine | null>(null);
  const [formClassId, setFormClassId] = useState<string>(selectedClassId);
  const [formDay, setFormDay] = useState<string>('শনিবার');
  const [formPeriod, setFormPeriod] = useState<number>(1);
  const [formStartTime, setFormStartTime] = useState<string>('০৮:০০ AM');
  const [formEndTime, setFormEndTime] = useState<string>('০৮:৪৫ AM');
  const [formSubject, setFormSubject] = useState<string>('');
  const [formTeacher, setFormTeacher] = useState<string>('');
  const [formRoom, setFormRoom] = useState<string>('১০১');

  const [showCopyModal, setShowCopyModal] = useState<boolean>(false);
  const [copySourceDay, setCopySourceDay] = useState<string>('শনিবার');
  const [copyTargetDays, setCopyTargetDays] = useState<string[]>([
    'রবিবার',
    'সোমবার',
    'মঙ্গলবার',
    'বুধবার',
    'বৃহস্পতিবার',
  ]);

  const routinePrintRef = useRef<HTMLDivElement>(null);

  const filteredClasses =
    selectedDeptId === 'all' ? classes : classes.filter((c) => c.department === selectedDeptId);
  const classRoutines = routines.filter((r) => r.class_id === selectedClassId);
  const dailyRoutines = classRoutines
    .filter((r) => r.day_of_week === selectedDay)
    .sort((a, b) => a.period_no - b.period_no);

  const activeTeachers = teachers.filter(
    (t) => t.status !== 'inactive' && t.status !== 'resigned'
  );
  const selectedClassObj = classes.find((c) => c.id === selectedClassId);
  const selectedDeptObj = departments.find((d) => d.id === selectedClassObj?.department);
  const activeSubjectClassId = showAddEditModal ? formClassId : selectedClassId;
  const classSubjects = subjects.filter(
    (s) => s.class_id === activeSubjectClassId || s.class_id === 'all'
  );

  const teacherConflict =
    teachers.length > 0 &&
    formTeacher &&
    formTeacher.trim() !== '' &&
    formTeacher !== 'নির্ধারিত নয়'
      ? routines.find(
          (r) =>
            r.id !== editingSlot?.id &&
            r.day_of_week === formDay &&
            (r.period_no === formPeriod || r.start_time === formStartTime) &&
            r.teacher_name === formTeacher &&
            r.class_id !== formClassId
        )
      : null;

  const roomConflict =
    formRoom && formRoom.trim() !== '' && formRoom.trim() !== '-'
      ? routines.find(
          (r) =>
            r.id !== editingSlot?.id &&
            r.day_of_week === formDay &&
            (r.period_no === formPeriod || r.start_time === formStartTime) &&
            r.room_no === formRoom &&
            r.class_id !== formClassId
        )
      : null;

  const handleOpenAddModal = (presetDay?: string, presetPeriod?: number) => {
    setEditingSlot(null);
    setFormClassId(selectedClassId);
    setFormDay(presetDay || selectedDay);

    const pNo =
      presetPeriod ||
      (dailyRoutines.length > 0 ? dailyRoutines[dailyRoutines.length - 1].period_no + 1 : 1);
    setFormPeriod(pNo);

    const timing = STANDARD_PERIOD_PRESETS.find((p) => p.period === pNo);
    if (timing) {
      setFormStartTime(timing.start);
      setFormEndTime(timing.end);
    } else {
      setFormStartTime('০৮:০০ AM');
      setFormEndTime('০৮:৪৫ AM');
    }

    const initialClassSubjects = subjects.filter(
      (s) => s.class_id === selectedClassId || s.class_id === 'all'
    );
    setFormSubject(initialClassSubjects[0]?.name_bn || '');
    setFormTeacher(activeTeachers[0]?.name_bn || institution.principal_name || 'নির্ধারিত শিক্ষক');
    setFormRoom(`১০${(selectedClassObj?.numeric_code ?? 1) + 1}`);
    setShowAddEditModal(true);
  };

  const handleOpenEditModal = (slot: AcademicRoutine) => {
    setEditingSlot(slot);
    setFormClassId(slot.class_id);
    setFormDay(slot.day_of_week);
    setFormPeriod(slot.period_no);
    setFormStartTime(slot.start_time);
    setFormEndTime(slot.end_time);
    setFormSubject(slot.subject_name);
    setFormTeacher(slot.teacher_name);
    setFormRoom(slot.room_no);
    setShowAddEditModal(true);
  };

  const handleSaveRoutineSlot = () => {
    if (!formClassId) {
      showToast('অনুগ্রহ করে শ্রেণি নির্বাচন করুন।', 'error');
      return;
    }
    if (!formSubject.trim()) {
      showToast('অনুগ্রহ করে বিষয়ের নাম প্রদান করুন।', 'error');
      return;
    }

    const duplicateSlot = routines.find(
      (r) =>
        r.id !== editingSlot?.id &&
        r.class_id === formClassId &&
        r.day_of_week === formDay &&
        r.period_no === formPeriod
    );
    if (duplicateSlot) {
      showToast(
        `${formDay}-এর ${formPeriod}ম পিরিয়ডে ইতিমধ্যে '${duplicateSlot.subject_name}' নির্ধারিত রয়েছে। অনুগ্রহ করে সেটি সম্পাদনা করুন বা অন্য পিরিয়ড বেছে নিন।`,
        'warning'
      );
      return;
    }

    if (editingSlot) {
      updateRoutine(editingSlot.id, {
        class_id: formClassId,
        day_of_week: formDay,
        period_no: formPeriod,
        start_time: formStartTime.trim() || '০৮:০০ AM',
        end_time: formEndTime.trim() || '০৮:৪৫ AM',
        subject_name: formSubject.trim(),
        teacher_name: formTeacher.trim() || 'নির্ধারিত নয়',
        room_no: formRoom.trim() || '-',
      });
    } else {
      addRoutine({
        class_id: formClassId,
        day_of_week: formDay,
        period_no: formPeriod,
        start_time: formStartTime.trim() || '০৮:০০ AM',
        end_time: formEndTime.trim() || '০৮:৪৫ AM',
        subject_name: formSubject.trim(),
        teacher_name: formTeacher.trim() || 'নির্ধারিত নয়',
        room_no: formRoom.trim() || '-',
      });
    }
    setShowAddEditModal(false);
  };

  const handleDeleteSlot = (id: string, _name: string) => {
    deleteRoutine(id);
  };

  const handleResetClassRoutine = (day?: string) => {
    const targetCount = day
      ? classRoutines.filter((r) => r.day_of_week === day).length
      : classRoutines.length;
    if (targetCount === 0) {
      showToast('রিসেট করার মতো কোনো রুটিন স্লট নেই।', 'info');
      return;
    }
    const now = Date.now();
    if (now - confirmResetTimerRef.current > 6000) {
      confirmResetTimerRef.current = now;
      showToast(
        day
          ? `${day}-এর ${targetCount}টি পিরিয়ড মুছে ফেলতে ৬ সেকেন্ডের মধ্যে পুনরায় ক্লিক করুন।`
          : `এই শ্রেণির সকল ${targetCount}টি পিরিয়ড মুছে ফেলতে ৬ সেকেন্ডের মধ্যে পুনরায় ক্লিক করুন।`,
        'warning'
      );
      return;
    }
    confirmResetTimerRef.current = 0;
    clearClassRoutine(selectedClassId, day);
  };

  const handlePrintRoutine = () => {
    if (routinePrintRef.current) {
      const clsName = selectedClassObj?.name_bn || 'Class';
      printElement(routinePrintRef.current, `${clsName}_Class_Routine`);
    }
  };

  const handleExecuteCopy = () => {
    const validTargets = copyTargetDays.filter((d) => d !== copySourceDay);
    if (validTargets.length === 0) {
      showToast('অন্তত একটি লক্ষ্য দিন নির্বাচন করুন।', 'error');
      return;
    }
    copyDayRoutine(selectedClassId, copySourceDay, validTargets);
    setShowCopyModal(false);
  };

  const handleAutoGenerateRoutine = () => {
    if (!selectedClassId) {
      showToast('প্রথমে একটি শ্রেণি নির্বাচন করুন।', 'warning');
      return;
    }
    if (classRoutines.length > 0) {
      const now = Date.now();
      if (now - confirmAutoGenTimerRef.current > 6000) {
        confirmAutoGenTimerRef.current = now;
        showToast(
          `এই শ্রেণিতে ইতিমধ্যে ${classRoutines.length}টি রুটিন পিরিয়ড রয়েছে। ডিফল্ট রুটিন দিয়ে প্রতিস্থাপন করতে ৬ সেকেন্ডের মধ্যে পুনরায় ক্লিক করুন।`,
          'warning'
        );
        return;
      }
    }
    confirmAutoGenTimerRef.current = 0;
    generateDefaultRoutineForClass(selectedClassId);
  };

  return {
    institution,
    showToast,
    classes,
    subjects,
    routines,
    departments,
    teachers: activeTeachers,
    dailyDiaries,
    clearClassRoutine,
    handleResetClassRoutine,
    activeTab,
    setActiveTab,
    isMadrasa,
    sessionLabel,
    currentInstId,
    syllabusList,
    setSyllabusListSynced,
    newSyllabusChapter,
    setNewSyllabusChapter,
    newSyllabusTopics,
    setNewSyllabusTopics,
    newSyllabusTargetDate,
    setNewSyllabusTargetDate,
    newSyllabusSubjectId,
    setNewSyllabusSubjectId,
    newSyllabusTeacherName,
    setNewSyllabusTeacherName,
    showAddSyllabusModal,
    setShowAddSyllabusModal,
    selectedDeptId,
    setSelectedDeptId,
    selectedClassId,
    setSelectedClassId,
    selectedDay,
    setSelectedDay,
    routineViewMode,
    setRoutineViewMode,
    showAddEditModal,
    setShowAddEditModal,
    editingSlot,
    formClassId,
    setFormClassId,
    formDay,
    setFormDay,
    formPeriod,
    setFormPeriod,
    formStartTime,
    setFormStartTime,
    formEndTime,
    setFormEndTime,
    formSubject,
    setFormSubject,
    formTeacher,
    setFormTeacher,
    formRoom,
    setFormRoom,
    showCopyModal,
    setShowCopyModal,
    copySourceDay,
    setCopySourceDay,
    copyTargetDays,
    setCopyTargetDays,
    routinePrintRef,
    filteredClasses,
    classRoutines,
    dailyRoutines,
    selectedClassObj,
    selectedDeptObj,
    classSubjects,
    teacherConflict,
    roomConflict,
    handleOpenAddModal,
    handleOpenEditModal,
    handleSaveRoutineSlot,
    handleDeleteSlot,
    handlePrintRoutine,
    handleExecuteCopy,
    handleAutoGenerateRoutine,
  };
};
