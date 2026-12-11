import React from 'react';
import { useERP } from '../../context/ERPContext';
import { AccessDeniedShield } from '../common/AccessDeniedShield';
import { isUserAuthorizedForView } from '../../utils/examRoleGuards';
import { DailyDiaryTab } from './DailyDiaryTab';
import { AcademicRoutineControlsAndMatrix } from './academic-management/AcademicRoutineControlsAndMatrix';
import { AcademicRoutinePrintSheet } from './academic-management/AcademicRoutinePrintSheet';
import {
  AcademicClassesTab,
  AcademicDepartmentsTab,
  AcademicSubjectsTab,
} from './academic-management/AcademicSetupTabs';
import { AcademicSyllabusTab } from './academic-management/AcademicSyllabusTab';
import { AcademicRoutineModals } from './academic-management/AcademicRoutineModals';
import { useAcademicManagementState } from './academic-management/useAcademicManagementState';
import { AcademicManagementHeaderAndTabs } from './academic-management/AcademicManagementHeaderAndTabs';

export const AcademicManagement: React.FC = () => {
  const { currentUserRole, currentUserRoles = [], currentUserDetails } = useERP();
  const state = useAcademicManagementState();

  if (
    !isUserAuthorizedForView(
      'academics',
      currentUserRole,
      currentUserRoles,
      currentUserDetails
    )
  ) {
    return (
      <AccessDeniedShield
        attemptedView="academics"
        userRole={currentUserRole}
        userRoles={currentUserRoles}
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <AcademicManagementHeaderAndTabs
        institution={state.institution}
        activeTab={state.activeTab}
        setActiveTab={state.setActiveTab}
        routinesCount={state.routines.length}
        departmentsCount={state.departments.length}
        classesCount={state.classes.length}
        subjectsCount={state.subjects.length}
        syllabusCount={state.syllabusList.length}
        dailyDiariesCount={state.dailyDiaries.length}
      />

      {state.activeTab === 'routine' && (
        <div className="space-y-4">
          <AcademicRoutineControlsAndMatrix
            institution={state.institution}
            departments={state.departments}
            classes={state.classes}
            filteredClasses={state.filteredClasses}
            selectedDeptId={state.selectedDeptId}
            setSelectedDeptId={state.setSelectedDeptId}
            selectedClassId={state.selectedClassId}
            setSelectedClassId={state.setSelectedClassId}
            selectedDay={state.selectedDay}
            setSelectedDay={state.setSelectedDay}
            routineViewMode={state.routineViewMode}
            setRoutineViewMode={state.setRoutineViewMode}
            selectedClassObj={state.selectedClassObj}
            selectedDeptObj={state.selectedDeptObj}
            classRoutines={state.classRoutines}
            dailyRoutines={state.dailyRoutines}
            onPrintRoutine={state.handlePrintRoutine}
            onOpenCopyModal={() => state.setShowCopyModal(true)}
            onAutoGenerate={state.handleAutoGenerateRoutine}
            onResetClassRoutine={(day) => state.handleResetClassRoutine(day)}
            onOpenAddModal={state.handleOpenAddModal}
            onOpenEditModal={state.handleOpenEditModal}
            onDeleteSlot={state.handleDeleteSlot}
          />

          <AcademicRoutinePrintSheet
            routinePrintRef={state.routinePrintRef}
            institution={state.institution}
            sessionLabel={state.sessionLabel}
            isMadrasa={state.isMadrasa}
            selectedClassObj={state.selectedClassObj}
            selectedDeptObj={state.selectedDeptObj}
            classRoutines={state.classRoutines}
          />
        </div>
      )}

      {state.activeTab === 'departments' && (
        <AcademicDepartmentsTab
          departments={state.departments}
          classes={state.classes}
          institution={state.institution}
        />
      )}

      {state.activeTab === 'classes' && (
        <AcademicClassesTab
          classes={state.classes}
          departments={state.departments}
          institution={state.institution}
        />
      )}

      {state.activeTab === 'subjects' && (
        <AcademicSubjectsTab subjects={state.subjects} classes={state.classes} />
      )}

      {state.activeTab === 'syllabus' && (
        <AcademicSyllabusTab
          currentInstId={state.currentInstId}
          sessionLabel={state.sessionLabel}
          classes={state.classes}
          subjects={state.subjects}
          teachers={state.teachers}
          selectedClassId={state.selectedClassId}
          setSelectedClassId={state.setSelectedClassId}
          syllabusList={state.syllabusList}
          setSyllabusList={state.setSyllabusListSynced}
          showAddSyllabusModal={state.showAddSyllabusModal}
          setShowAddSyllabusModal={state.setShowAddSyllabusModal}
          newSyllabusChapter={state.newSyllabusChapter}
          setNewSyllabusChapter={state.setNewSyllabusChapter}
          newSyllabusTopics={state.newSyllabusTopics}
          setNewSyllabusTopics={state.setNewSyllabusTopics}
          newSyllabusTargetDate={state.newSyllabusTargetDate}
          setNewSyllabusTargetDate={state.setNewSyllabusTargetDate}
          newSyllabusSubjectId={state.newSyllabusSubjectId}
          setNewSyllabusSubjectId={state.setNewSyllabusSubjectId}
          newSyllabusTeacherName={state.newSyllabusTeacherName}
          setNewSyllabusTeacherName={state.setNewSyllabusTeacherName}
          showToast={state.showToast}
        />
      )}

      {state.activeTab === 'diary' && <DailyDiaryTab classes={state.classes} mode="admin" />}

      <AcademicRoutineModals
        isMadrasa={state.isMadrasa}
        classes={state.classes}
        classSubjects={state.classSubjects}
        teachers={state.teachers}
        showAddEditModal={state.showAddEditModal}
        setShowAddEditModal={state.setShowAddEditModal}
        editingSlot={state.editingSlot}
        teacherConflict={state.teacherConflict}
        roomConflict={state.roomConflict}
        formClassId={state.formClassId}
        setFormClassId={state.setFormClassId}
        formDay={state.formDay}
        setFormDay={state.setFormDay}
        formPeriod={state.formPeriod}
        setFormPeriod={state.setFormPeriod}
        formStartTime={state.formStartTime}
        setFormStartTime={state.setFormStartTime}
        formEndTime={state.formEndTime}
        setFormEndTime={state.setFormEndTime}
        formSubject={state.formSubject}
        setFormSubject={state.setFormSubject}
        formTeacher={state.formTeacher}
        setFormTeacher={state.setFormTeacher}
        formRoom={state.formRoom}
        setFormRoom={state.setFormRoom}
        onSaveRoutineSlot={state.handleSaveRoutineSlot}
        showCopyModal={state.showCopyModal}
        setShowCopyModal={state.setShowCopyModal}
        copySourceDay={state.copySourceDay}
        setCopySourceDay={state.setCopySourceDay}
        copyTargetDays={state.copyTargetDays}
        setCopyTargetDays={state.setCopyTargetDays}
        onExecuteCopy={state.handleExecuteCopy}
      />
    </div>
  );
};

export default AcademicManagement;
