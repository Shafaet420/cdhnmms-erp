import React, { useState, useMemo, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { Student, AcademicClass, DailyDiaryItem } from '../../types';
import { printElement } from '../../utils/printUtils';
import {
  getBengaliWeekday,
  getNextDateIso,
  checkDiaryCompletedForStudent,
  resolveDiarySignatureForStudent,
} from './daily-diary/dailyDiaryHelpers';
import { isMadrasaCategory } from '../../utils/institutionCategory';
import { getLocalIsoDate } from '../../utils/deletePermissions';
import { DiaryHeaderAndProgress } from './daily-diary/DiaryHeaderAndProgress';
import { DiaryLessonCardsAndFeedback } from './daily-diary/DiaryLessonCardsAndFeedback';
import { AddDiaryEntryModal } from './daily-diary/AddDiaryEntryModal';
import { DiaryPrintSheetModal } from './daily-diary/DiaryPrintSheetModal';

interface DailyDiaryTabProps {
  student?: Student;
  classes: AcademicClass[];
  mode?: 'student' | 'teacher' | 'admin';
  teacher?: {
    id: string;
    name_bn: string;
    name_en?: string;
  };
}

export const DailyDiaryTab: React.FC<DailyDiaryTabProps> = ({
  student,
  classes,
  mode,
  teacher,
}) => {
  const { institution, showToast, currentUserDetails, currentUserRole, currentUserRoles = [] } = useERP();
  const {
    dailyDiaries,
    toggleDiaryHomeworkStatus,
    signDiaryAsGuardian,
    batchSignDiary,
    addDailyDiary,
    deleteDailyDiary,
    teachers,
    students = [],
  } = useAcademic();

  const effectiveDiaryRoles = [
    currentUserRole,
    ...(Array.isArray(currentUserRoles) ? currentUserRoles : []),
    ...(Array.isArray(currentUserDetails?.roles) ? currentUserDetails.roles : []),
  ]
    .filter(Boolean)
    .map((r) => String(r));
  const DIARY_WRITE_ROLES = [
    'super_admin',
    'institution_admin',
    'principal',
    'vice_principal',
    'madrasa_admin',
    'nurani_admin',
    'hifz_admin',
    'school_admin',
    'cadet_admin',
    'coaching_admin',
    'branch_admin',
    'academic_incharge',
    'teacher',
  ];
  const hasDiaryWriteRole = effectiveDiaryRoles.some((r) => DIARY_WRITE_ROLES.includes(r));
  const isStudentMode =
    mode === 'student' ||
    (!mode &&
      !hasDiaryWriteRole &&
      (effectiveDiaryRoles.includes('student') || effectiveDiaryRoles.includes('guardian')));
  const canAddOrEditDiary =
    mode === 'teacher' ||
    mode === 'admin' ||
    (!isStudentMode && hasDiaryWriteRole);

  const isMadrasa = isMadrasaCategory(institution?.category);

  const [selectedClassId, setSelectedClassId] = useState<string>(
    student?.class_id || classes[0]?.id || 'cls-01'
  );

  const realTodayIso = useMemo(() => getLocalIsoDate(), []);
  const realYesterdayIso = useMemo(
    () => getLocalIsoDate(new Date(Date.now() - 86400000)),
    []
  );

  const activeInstitutionId = student?.institution_id || institution?.id || 'inst-001';

  const classDiaries = useMemo(() => {
    return dailyDiaries.filter(
      (d) =>
        d.class_id === selectedClassId &&
        (!d.institution_id || d.institution_id === activeInstitutionId)
    );
  }, [dailyDiaries, selectedClassId, activeInstitutionId]);

  const availableDates = useMemo(() => {
    const dates = Array.from(new Set(classDiaries.map((d) => d.date)));
    if (dates.length === 0) {
      dates.push(realTodayIso, realYesterdayIso);
    }
    return dates.sort().reverse();
  }, [classDiaries, realTodayIso, realYesterdayIso]);

  const primaryDate = availableDates[0] || realTodayIso;
  const secondaryDate = availableDates[1] || realYesterdayIso;

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const initialClassId = student?.class_id || classes[0]?.id || 'cls-01';
    const initialDates = Array.from(
      new Set(
        dailyDiaries
          .filter(
            (d) =>
              d.class_id === initialClassId &&
              (!d.institution_id || d.institution_id === activeInstitutionId)
          )
          .map((d) => d.date)
      )
    )
      .sort()
      .reverse();
    return initialDates[0] || getLocalIsoDate();
  });

  useEffect(() => {
    const lockToStudentClass = isStudentMode && Boolean(student?.class_id) && !canAddOrEditDiary;
    const validClassId = lockToStudentClass
      ? student?.class_id || classes[0]?.id || 'cls-01'
      : student?.class_id && classes.some((c) => c.id === student.class_id)
      ? student.class_id
      : classes.some((c) => c.id === selectedClassId)
      ? selectedClassId
      : classes[0]?.id || 'cls-01';
    if (validClassId !== selectedClassId) {
      setSelectedClassId(validClassId);
    }
  }, [activeInstitutionId, student?.class_id, classes, selectedClassId, isStudentMode, canAddOrEditDiary]);

  const prevClassKeyRef = React.useRef<string>(`${activeInstitutionId}::${selectedClassId}`);

  useEffect(() => {
    const nextKey = `${activeInstitutionId}::${selectedClassId}`;
    if (prevClassKeyRef.current === nextKey) return;
    prevClassKeyRef.current = nextKey;

    const datesForClass = Array.from(
      new Set(
        dailyDiaries
          .filter(
            (d) =>
              d.class_id === selectedClassId &&
              (!d.institution_id || d.institution_id === activeInstitutionId)
          )
          .map((d) => d.date)
      )
    )
      .sort()
      .reverse();
    if (datesForClass.length > 0 && !datesForClass.includes(selectedDate)) {
      setSelectedDate(datesForClass[0]);
    }
  }, [activeInstitutionId, selectedClassId, dailyDiaries, selectedDate]);

  const [guardianNoteInput, setGuardianNoteInput] = useState<string>('');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newSubjectName, setNewSubjectName] = useState('');
  const [newTeacherName, setNewTeacherName] = useState(
    teacher?.name_bn || teachers[0]?.name_bn || currentUserDetails?.name || institution.principal_name || 'নির্ধারিত শিক্ষক'
  );

  useEffect(() => {
    setNewTeacherName(
      teacher?.name_bn || teachers[0]?.name_bn || currentUserDetails?.name || institution.principal_name || 'নির্ধারিত শিক্ষক'
    );
  }, [institution.id, teacher?.name_bn, teachers, currentUserDetails?.name, institution.principal_name]);

  const PERIOD_TIME_MAP: Record<number, string> = {
    1: '০৮:০০ AM - ০৮:৪৫ AM',
    2: '০৮:৪৫ AM - ০৯:৩০ AM',
    3: '০৯:৪৫ AM - ১০:৩০ AM',
    4: '১০:৩০ AM - ১১:১৫ AM',
    5: '১১:৩০ AM - ১২:১৫ PM',
    6: '১২:১৫ PM - ০১:০০ PM',
    7: '০১:০০ PM - ০১:৪৫ PM',
  };

  const [newPeriodNo, setNewPeriodNo] = useState<number>(1);
  const newTimeRange = PERIOD_TIME_MAP[newPeriodNo] || '০৮:০০ AM - ০৮:৪৫ AM';
  const [newClasswork, setNewClasswork] = useState('');
  const [newHomework, setNewHomework] = useState('');
  const [newReferencePage, setNewReferencePage] = useState('');
  const [newTeacherNote, setNewTeacherNote] = useState('');
  const [newUrgency, setNewUrgency] = useState<'normal' | 'important' | 'exam_prep'>('normal');

  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const currentClass =
    classes.find((c) => c.id === selectedClassId) ||
    (student ? classes.find((c) => c.id === student.class_id) : undefined) ||
    classes[0];
  const isStudentEnrolledClass = student ? selectedClassId === student.class_id : false;
  const canStudentOrGuardianInteract = !student || isStudentEnrolledClass;
  const isGuardianActor = effectiveDiaryRoles.includes('guardian');
  const canSignAsGuardian = canStudentOrGuardianInteract && (isGuardianActor || hasDiaryWriteRole);

  const dateDiaries = useMemo(() => {
    return classDiaries.filter((d) => d.date === selectedDate);
  }, [classDiaries, selectedDate]);

  const activeStudentKey = student?.student_id || student?.id;

  const isDiaryCompletedForStudent = (d: DailyDiaryItem): boolean =>
    checkDiaryCompletedForStudent(d, activeStudentKey, student);

  const getDiarySignatureForStudent = (d: DailyDiaryItem) =>
    resolveDiarySignatureForStudent(d, activeStudentKey, student);

  const totalTasks = dateDiaries.length;
  const completedTasks = dateDiaries.filter((d) => isDiaryCompletedForStudent(d)).length;
  const completionPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const allGuardianSigned = totalTasks > 0 && dateDiaries.every((d) => getDiarySignatureForStudent(d).guardian_signed);

  const classStudents = useMemo(
    () =>
      students.filter(
        (s) =>
          s.class_id === selectedClassId &&
          s.status !== 'transferred' &&
          (!s.institution_id || s.institution_id === activeInstitutionId)
      ),
    [students, selectedClassId, activeInstitutionId]
  );

  const handleSetToday = () => setSelectedDate(primaryDate);
  const handleSetYesterday = () => setSelectedDate(secondaryDate);

  const handleBatchSign = () => {
    if (!canSignAsGuardian) {
      showToast('অভিভাবক অ্যাকাউন্ট দিয়ে লগইন করেই ডাইরীতে স্বাক্ষর করা যাবে।', 'warning');
      return;
    }
    if (dateDiaries.length === 0) {
      showToast('এই তারিখে স্বাক্ষর করার মতো কোনো পাঠ এন্ট্রি নেই।', 'warning');
      return;
    }
    const note = guardianNoteInput.trim() || 'অভিভাবক কর্তৃক আজকের সকল শ্রেণির পাঠ ও বাড়ির কাজ যাচাইপূর্বক সত্যায়িত।';
    batchSignDiary(selectedClassId, selectedDate, note, activeStudentKey);
    setGuardianNoteInput('');
  };

  const handleCreateDiary = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSubjectName.trim() || !newClasswork.trim() || !newHomework.trim()) {
      showToast('বিষয়, শ্রেণি পাঠ এবং বাড়ির কাজের বিবরণ দিন।', 'warning');
      return;
    }

    addDailyDiary({
      institution_id: student?.institution_id || institution.id || 'inst-001',
      class_id: selectedClassId,
      section: student?.section_id || 'ক',
      date: selectedDate,
      day_of_week: getBengaliWeekday(selectedDate),
      period_no: Number(newPeriodNo),
      time_range: newTimeRange,
      subject_name: newSubjectName,
      teacher_name: newTeacherName,
      classwork: newClasswork,
      homework: newHomework,
      reference_page: newReferencePage,
      submission_date: getNextDateIso(selectedDate, realTodayIso),
      teacher_note: newTeacherNote,
      urgency: newUrgency,
      is_completed: false,
      guardian_signed: false,
    });

    setIsAddModalOpen(false);
    setNewSubjectName('');
    setNewClasswork('');
    setNewHomework('');
    setNewReferencePage('');
    setNewTeacherNote('');
  };

  const handlePrint = () => {
    printElement(
      document.getElementById('daily-diary-print-sheet'),
      `দৈনিক ডাইরী - ${selectedDate} - ${institution.name_bn}`
    );
  };

  const isHifzClass = selectedClassId === 'cls-hifz' || Boolean(currentClass?.name_bn?.includes('হিফজ'));

  return (
    <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
      <DiaryHeaderAndProgress
        student={student}
        classes={classes}
        currentClass={currentClass}
        isStudentMode={isStudentMode}
        canAddOrEditDiary={canAddOrEditDiary}
        isStudentEnrolledClass={isStudentEnrolledClass}
        isHifzClass={isHifzClass}
        selectedClassId={selectedClassId}
        setSelectedClassId={setSelectedClassId}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        primaryDate={primaryDate}
        secondaryDate={secondaryDate}
        handleSetToday={handleSetToday}
        handleSetYesterday={handleSetYesterday}
        onOpenPrintModal={() => setIsPrintModalOpen(true)}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        totalTasks={totalTasks}
        completedTasks={completedTasks}
        completionPercentage={completionPercentage}
        allGuardianSigned={allGuardianSigned}
      />

      <DiaryLessonCardsAndFeedback
        dateDiaries={dateDiaries}
        classStudents={classStudents}
        primaryDate={primaryDate}
        secondaryDate={secondaryDate}
        allGuardianSigned={allGuardianSigned}
        canStudentOrGuardianInteract={canStudentOrGuardianInteract}
        canSignAsGuardian={canSignAsGuardian}
        canAddOrEditDiary={canAddOrEditDiary}
        isStudentMode={isStudentMode}
        activeStudentKey={activeStudentKey}
        isDiaryCompletedForStudent={isDiaryCompletedForStudent}
        getDiarySignatureForStudent={getDiarySignatureForStudent}
        handleSetToday={handleSetToday}
        handleBatchSign={handleBatchSign}
        toggleDiaryHomeworkStatus={toggleDiaryHomeworkStatus}
        signDiaryAsGuardian={signDiaryAsGuardian}
        deleteDailyDiary={deleteDailyDiary}
        guardianNoteInput={guardianNoteInput}
        setGuardianNoteInput={setGuardianNoteInput}
      />

      <AddDiaryEntryModal
        isOpen={isAddModalOpen}
        canAddOrEditDiary={canAddOrEditDiary}
        isMadrasa={isMadrasa}
        currentClass={currentClass}
        classes={classes}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        newSubjectName={newSubjectName}
        setNewSubjectName={setNewSubjectName}
        newTeacherName={newTeacherName}
        setNewTeacherName={setNewTeacherName}
        newPeriodNo={newPeriodNo}
        setNewPeriodNo={setNewPeriodNo}
        newUrgency={newUrgency}
        setNewUrgency={setNewUrgency}
        newClasswork={newClasswork}
        setNewClasswork={setNewClasswork}
        newHomework={newHomework}
        setNewHomework={setNewHomework}
        newReferencePage={newReferencePage}
        setNewReferencePage={setNewReferencePage}
        newTeacherNote={newTeacherNote}
        setNewTeacherNote={setNewTeacherNote}
        onClose={() => setIsAddModalOpen(false)}
        onSubmit={handleCreateDiary}
      />

      <DiaryPrintSheetModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        onPrint={handlePrint}
        institution={institution}
        isMadrasa={isMadrasa}
        student={student}
        activeStudentKey={activeStudentKey}
        currentClass={currentClass}
        classes={classes}
        selectedDate={selectedDate}
        dateDiaries={dateDiaries}
      />
    </div>
  );
};
