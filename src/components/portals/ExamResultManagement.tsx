import React from 'react';
import { ExamSeatingPlanTab } from './ExamSeatingPlanTab';
import { PromotionAndRollEngineTab } from './PromotionAndRollEngineTab';
import { AIQuestionGeneratorPortal } from './AIQuestionGeneratorPortal';
import { ExamMarksEntryTab } from './exam-result/ExamMarksEntryTab';
import { ExamTabulationTab } from './exam-result/ExamTabulationTab';
import { ExamScheduleTab } from './exam-result/ExamScheduleTab';
import { ExamAiRemarksTab } from './exam-result/ExamAiRemarksTab';
import { ExamFormModals } from './exam-result/ExamFormModals';
import { ExamMarksheetPreviewModal } from './exam-result/ExamMarksheetPreviewModal';
import { useExamResultState } from './exam-result/useExamResultState';
import {
  AutoFillConfirmModal,
  ExamPortalHeader,
  ExamUnlockReasonModal,
  UnsavedMarksSwitchModal,
} from './exam-result/ExamPortalHeaderAndSwitchModal';

export const ExamResultManagement: React.FC = () => {
  const s = useExamResultState();

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <ExamPortalHeader
        isMadrasa={s.isMadrasa}
        activeTab={s.activeTab}
        setActiveTab={(tab) => s.requestScopeChange('tab', tab)}
        examsCount={s.exams.length}
      />

      {s.activeTab === 'marks_entry' && (
        <ExamMarksEntryTab
          exams={s.exams}
          classes={s.classes}
          departments={s.departments}
          subjects={s.subjects}
          classStudents={s.classStudents}
          classSubjects={s.classSubjects}
          selectedExamId={s.selectedExamId}
          setSelectedExamId={(id) => s.requestScopeChange('exam', id)}
          selectedClassId={s.selectedClassId}
          setSelectedClassId={(id) => s.requestScopeChange('class', id)}
          selectedSubjectId={s.selectedSubjectId}
          setSelectedSubjectId={(id) => s.requestScopeChange('subject', id)}
          isExamLocked={s.isExamLocked}
          isMadrasa={s.isMadrasa}
          marksState={s.marksState}
          dirtyMarksMap={s.dirtyMarksMap}
          dirtyCount={s.dirtyCount}
          isSavingMarks={s.isSavingMarks}
          activeSubjFull={s.activeSubjFull}
          activeSubjPass={s.activeSubjPass}
          marksPage={s.marksPage}
          setMarksPage={s.setMarksPage}
          marksPageSize={s.marksPageSize}
          setMarksPageSize={s.setMarksPageSize}
          studentSortBy={s.studentSortBy}
          setStudentSortBy={(mode) => {
            s.setStudentSortBy(mode);
            s.setMarksPage(1);
          }}
          unlockExamResults={s.requestUnlockExam}
          handleScoreChange={s.handleScoreChange}
          handleToggleAbsent={s.handleToggleAbsent}
          handleAutoFillSampleMarks={s.handleAutoFillSampleMarks}
          handleClearMarks={s.handleClearMarks}
          handleSaveMarks={s.handleSaveMarks}
          handleOpenMarksheet={s.handleOpenMarksheet}
          canEnterMarks={s.permissions.canEnterMarks}
          canPublishUnlockDeletePromote={s.permissions.canPublishUnlockDeletePromote}
          teacherScopeWarning={s.teacherScopeWarning}
        />
      )}

      {s.activeTab === 'tabulation' && (
        <ExamTabulationTab
          institution={s.institution}
          exams={s.exams}
          classes={s.classes}
          classSubjects={s.tabulationSubjects}
          selectedExamId={s.selectedExamId}
          setSelectedExamId={(id) => s.requestScopeChange('exam', id)}
          selectedClassId={s.selectedClassId}
          setSelectedClassId={(id) => s.requestScopeChange('class', id)}
          tabulationData={s.tabulationData}
          handleOpenMarksheet={s.handleOpenMarksheet}
          showToast={s.showToast}
          dirtyCount={s.dirtyCount}
        />
      )}

      {s.activeTab === 'exams' && (
        <ExamScheduleTab
          institution={s.institution}
          exams={s.exams}
          setCurrentView={s.setCurrentView}
          onOpenMarksEntry={(examId) => s.requestScopeChange('exam_marks', examId)}
          onOpenAddExamModal={() => s.setShowAddExamModal(true)}
          onOpenEditExam={s.handleOpenEditExam}
          lockExamResults={s.lockExamResults}
          unlockExamResults={s.requestUnlockExam}
          approveAndPublishResults={s.approveAndPublishResults}
          deleteExam={s.deleteExam}
          canManageExamsAndLock={s.permissions.canManageExamsAndLock}
          canPublishUnlockDeletePromote={s.permissions.canPublishUnlockDeletePromote}
        />
      )}

      {s.activeTab === 'seating_plan' && <ExamSeatingPlanTab />}

      {s.activeTab === 'promotion' && <PromotionAndRollEngineTab />}

      {s.activeTab === 'ai_remarks' && (
        <ExamAiRemarksTab
          exams={s.exams}
          classes={s.classes}
          selectedExamId={s.selectedExamId}
          setSelectedExamId={(id) => s.requestScopeChange('exam', id)}
          selectedClassId={s.selectedClassId}
          setSelectedClassId={(id) => s.requestScopeChange('class', id)}
          isMadrasa={s.isMadrasa}
          isExamLocked={s.isExamLocked}
          canEnterMarks={s.canEnterRemarksForCurrentClass}
          tabulationData={s.tabulationData}
          draftRemarks={s.draftRemarks}
          getActiveRemarkValue={s.getActiveRemarkValue}
          setDraftRemarks={s.setDraftRemarks}
          saveExamRemark={s.saveExamRemark}
          saveExamRemarksBatch={s.saveExamRemarksBatch}
          handleOpenMarksheet={s.handleOpenMarksheet}
          showToast={s.showToast}
        />
      )}

      {s.activeTab === 'question_generator' && <AIQuestionGeneratorPortal />}

      <ExamFormModals
        institution={s.institution}
        showAddExamModal={s.showAddExamModal}
        setShowAddExamModal={s.setShowAddExamModal}
        showEditExamModal={s.showEditExamModal}
        setShowEditExamModal={s.setShowEditExamModal}
        editingExam={s.editingExam}
        setEditingExam={s.setEditingExam}
        addExam={s.addExam}
        updateExam={s.updateExam}
        showToast={s.showToast}
      />

      <ExamMarksheetPreviewModal
        showMarksheetModal={s.showMarksheetModal}
        onClose={() => s.setShowMarksheetModal(false)}
        selectedStudentForMarksheet={s.selectedStudentForMarksheet}
        selectedExamId={s.selectedExamId}
        selectedClassId={s.selectedClassId}
        selectedSubjectId={s.selectedSubjectId}
        exams={s.exams}
        classes={s.classes}
        subjects={s.subjects}
        examMarks={s.examMarks}
        resultSummaries={s.resultSummaries}
        tabulationData={s.tabulationData}
        marksState={s.marksState}
        dirtyMarksMap={s.dirtyMarksMap}
        isMadrasa={s.isMadrasa}
        getActiveRemarkValue={s.getActiveRemarkValue}
      />

      {s.pendingSwitchAction && (
        <UnsavedMarksSwitchModal
          dirtyCount={s.dirtyCount}
          isSavingMarks={s.isSavingMarks}
          onCancel={() => s.setPendingSwitchAction(null)}
          onDiscardAndProceed={() => {
            const action = s.pendingSwitchAction!;
            s.setPendingSwitchAction(null);
            s.applyScopeChange(action.type, action.value);
          }}
          onSaveAndProceed={async () => {
            const action = s.pendingSwitchAction!;
            const saved = await s.handleSaveMarks();
            if (saved) {
              s.setPendingSwitchAction(null);
              s.applyScopeChange(action.type, action.value);
            }
          }}
        />
      )}

      {s.unlockModalExamId && (() => {
        const targetEx = s.exams.find((e) => e.id === s.unlockModalExamId);
        return (
          <ExamUnlockReasonModal
            examTitle={targetEx?.title_bn || targetEx?.title || 'পরীক্ষা'}
            examStatus={targetEx?.status || 'Marks Locked'}
            isSubmitting={s.isUnlockingExam}
            onCancel={() => s.setUnlockModalExamId(null)}
            onConfirm={s.confirmUnlockExam}
          />
        );
      })()}

      {s.showAutoFillConfirmModal && (
        <AutoFillConfirmModal
          studentCount={s.classStudents.length}
          subjectName={s.activeSubject?.name_bn || s.activeSubject?.name_en || 'নির্বাচিত বিষয়'}
          onCancel={() => s.setShowAutoFillConfirmModal(false)}
          onConfirm={s.confirmAutoFillSampleMarks}
        />
      )}
    </div>
  );
};
