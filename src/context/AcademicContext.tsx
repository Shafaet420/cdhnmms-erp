import React, { createContext, useContext, useEffect, useMemo } from 'react';
import { useERP } from './ERPContext';
import { useFinance } from './FinanceContext';
import {
  safeStorage,
  getApiHeaders,
  fetchSettingsBundle,
  isValidSessionMarker,
  getInstitutionMutationEpoch,
  hasInFlightMutation,
} from '../utils/safeStorage';
import { ExamMarkItem } from '../types';
import {
  AcademicContextType,
  AcademicPeopleModuleType,
  AcademicCurriculumModuleType,
  AcademicOperationsModuleType,
  AcademicExamPromotionModuleType,
} from './academic-modules/types';
import {
  normalizeStudent,
  normalizeTeacher,
  normalizeStaff,
  normalizeAdmission,
} from './academic-modules/normalizers';
import { usePeopleAcademicModule } from './academic-modules/usePeopleAcademicModule';
import { useCurriculumModule } from './academic-modules/useCurriculumModule';
import { useAdmissionAttendanceDiaryModule } from './academic-modules/useAdmissionAttendanceDiaryModule';
import { useExamPromotionModule } from './academic-modules/useExamPromotionModule';
import { calculateCanonicalSubjectGrade, resolveFullMarks } from '../utils/examGradingEngine';
import { isMadrasaCategory } from '../utils/institutionCategory';

export { normalizeStudent, normalizeTeacher, normalizeStaff, normalizeAdmission };
export type {
  AcademicContextType,
  AcademicPeopleModuleType,
  AcademicCurriculumModuleType,
  AcademicOperationsModuleType,
  AcademicExamPromotionModuleType,
};

// Granular Sub-Contexts for targeted subscriptions
const AcademicPeopleContext = createContext<AcademicPeopleModuleType | undefined>(undefined);
const AcademicCurriculumContext = createContext<AcademicCurriculumModuleType | undefined>(undefined);
const AcademicOperationsContext = createContext<AcademicOperationsModuleType | undefined>(undefined);
const AcademicExamPromotionContext = createContext<AcademicExamPromotionModuleType | undefined>(
  undefined
);

// Unified Backward-Compatible Facade Context
const AcademicContext = createContext<AcademicContextType | undefined>(undefined);

export const AcademicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    showToast,
    addAuditLog,
    sendSMSNotification,
    institution,
    updateInstitutionConfig,
    activeInstitutionId,
    isTenantHydrated,
    isOnline,
    issueDocument,
    issueDocumentsBatch,
    setOfflineSyncQueue,
    addPortalNotification,
    resetUserPassword,
    currentUserRole,
    currentUserRoles,
    currentUserDetails,
    selectedStudentId,
    currentSessionId,
    moveToRecycleBin,
  } = useERP();
  const { collectFeePayment } = useFinance();

  const isSuperAdmin =
    currentUserRole === 'super_admin' ||
    (Array.isArray(currentUserRoles) && currentUserRoles.includes('super_admin'));
  const currentInstId = activeInstitutionId || institution.id || 'inst-001';

  const checkTenantAccess = (
    targetInstId?: string,
    actionName: string = 'পরিবর্তন'
  ): boolean => {
    if (isSuperAdmin) return true;
    const resolvedTarget =
      !targetInstId || targetInstId === 'all' ? currentInstId : targetInstId;
    if (resolvedTarget !== currentInstId) {
      showToast(
        `নিরাপত্তা সতর্কতা: অন্য প্রতিষ্ঠানের তথ্য ${actionName} করার অনুমতি আপনার নেই।`,
        'error'
      );
      return false;
    }
    return true;
  };

  // 1. People Academic Module (Students, Guardians, Teachers, Staff)
  const peopleMod = usePeopleAcademicModule({
    currentInstId,
    institution,
    updateInstitutionConfig,
    isTenantHydrated,
    isOnline,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    checkTenantAccess,
    showToast,
    addAuditLog,
    sendSMSNotification,
    addPortalNotification,
    resetUserPassword,
    moveToRecycleBin,
    setOfflineSyncQueue,
  });

  const matchTenant = (itemInstId?: string) =>
    (!itemInstId && currentInstId === 'inst-001') || itemInstId === currentInstId;

  const tenantStudents = useMemo(
    () => peopleMod.students.filter((s) => matchTenant(s.institution_id)),
    [peopleMod.students, currentInstId]
  );
  const tenantTeachers = useMemo(
    () => peopleMod.teachers.filter((t) => matchTenant(t.institution_id)),
    [peopleMod.teachers, currentInstId]
  );
  const tenantStaff = useMemo(
    () => peopleMod.staffList.filter((s) => matchTenant(s.institution_id)),
    [peopleMod.staffList, currentInstId]
  );
  const tenantGuardians = useMemo(
    () => peopleMod.guardians.filter((g) => matchTenant(g.institution_id)),
    [peopleMod.guardians, currentInstId]
  );

  // 2. Curriculum Module (Departments, Classes, Subjects, Routines)
  const curriculumMod = useCurriculumModule({
    currentInstId,
    institutionCategory: institution?.category,
    teachers: tenantTeachers,
    checkTenantAccess,
    showToast,
    addAuditLog,
  });

  const tenantClasses = useMemo(
    () => curriculumMod.classes.filter((c) => matchTenant(c.institution_id)),
    [curriculumMod.classes, currentInstId]
  );
  const tenantDepartments = useMemo(
    () =>
      curriculumMod.departments.filter((d) =>
        d.institution_id && d.institution_id !== 'all'
          ? d.institution_id === currentInstId
          : currentInstId === 'inst-001'
      ),
    [curriculumMod.departments, currentInstId]
  );
  const tenantSubjects = useMemo(
    () =>
      curriculumMod.subjects.filter((s) => {
        if (s.institution_id) return s.institution_id === currentInstId;
        return tenantClasses.some((c) => c.id === s.class_id);
      }),
    [curriculumMod.subjects, tenantClasses, currentInstId]
  );
  const tenantRoutines = useMemo(
    () =>
      curriculumMod.routines.filter((r) => {
        if (r.institution_id) return r.institution_id === currentInstId;
        return tenantClasses.some((c) => c.id === r.class_id);
      }),
    [curriculumMod.routines, tenantClasses, currentInstId]
  );

  // 3. Operations Module (Admissions, Attendance, Daily Diaries, Student Performances)
  const operationsMod = useAdmissionAttendanceDiaryModule({
    currentInstId,
    institution,
    isOnline,
    students: peopleMod.students,
    tenantStudents,
    setStudents: peopleMod.setStudents,
    guardians: peopleMod.guardians,
    setGuardians: peopleMod.setGuardians,
    selectedStudentId,
    currentUserDetails,
    teachers: peopleMod.teachers,
    classes: curriculumMod.classes,
    checkTenantAccess,
    showToast,
    addAuditLog,
    sendSMSNotification,
    addPortalNotification,
    resetUserPassword,
    issueDocument,
    collectFeePayment,
    setOfflineSyncQueue,
  });

  const tenantAdmissions = useMemo(
    () => operationsMod.admissions.filter((a) => matchTenant(a.institution_id)),
    [operationsMod.admissions, currentInstId]
  );
  const tenantAttendance = useMemo(
    () => operationsMod.attendanceRecords.filter((r) => matchTenant(r.institution_id)),
    [operationsMod.attendanceRecords, currentInstId]
  );
  const tenantDailyDiaries = useMemo(
    () => operationsMod.dailyDiaries.filter((d) => matchTenant(d.institution_id)),
    [operationsMod.dailyDiaries, currentInstId]
  );
  const tenantStudentPerformances = useMemo(
    () => operationsMod.studentPerformances.filter((p) => matchTenant(p.institution_id)),
    [operationsMod.studentPerformances, currentInstId]
  );

  // 4. Exam & Promotion Module (Exams, Marks, Seating Plans, Promotions)
  const examMod = useExamPromotionModule({
    currentInstId,
    institution,
    isOnline,
    students: peopleMod.students,
    tenantStudents,
    setStudents: peopleMod.setStudents,
    classes: curriculumMod.classes,
    subjects: tenantSubjects,
    checkTenantAccess,
    showToast,
    addAuditLog,
    moveToRecycleBin,
    issueDocument,
    issueDocumentsBatch,
    setOfflineSyncQueue,
  });

  const tenantExams = useMemo(
    () => examMod.exams.filter((e) => matchTenant(e.institution_id)),
    [examMod.exams, currentInstId]
  );
  const tenantExamMarks = useMemo(
    () => examMod.examMarks.filter((m) => matchTenant(m.institution_id)),
    [examMod.examMarks, currentInstId]
  );
  const tenantSeatingPlans = useMemo(
    () => examMod.seatingPlans.filter((p) => matchTenant(p.institution_id)),
    [examMod.seatingPlans, currentInstId]
  );
  const tenantResultSummaries = useMemo(
    () =>
      examMod.resultSummaries.filter((r) =>
        (r as any).institution_id
          ? matchTenant((r as any).institution_id)
          : tenantStudents.some(
              (s) => s.id === r.student_id || s.student_id === r.student_id
            )
      ),
    [examMod.resultSummaries, tenantStudents, currentInstId]
  );

  // Server Hydration across all Academic Domains via consolidated settings bundle
  useEffect(() => {
    let isMounted = true;
    const fetchAcademicData = async () => {
      const isSelfScopedLearner =
        currentUserRole === 'student' || currentUserRole === 'guardian';

      try {
        const mutationEpochBeforeFetch = getInstitutionMutationEpoch(currentInstId);
        const bundleJson = await fetchSettingsBundle(currentInstId);
        if (!isMounted || !bundleJson?.success || !bundleJson?.data) return;
        const isStaleBundleAfterMutation =
          hasInFlightMutation(currentInstId) ||
          getInstitutionMutationEpoch(currentInstId) > mutationEpochBeforeFetch;
        const bundle = bundleJson.data;

        if (Array.isArray(bundle.dailyDiaries)) {
          operationsMod.setDailyDiaries((prev) => {
            if (isSelfScopedLearner) return bundle.dailyDiaries;
            const others = prev.filter(
              (d) => (d.institution_id || 'inst-001') !== currentInstId
            );
            return [...bundle.dailyDiaries, ...others];
          });
        }

        if (Array.isArray(bundle.seatingPlans)) {
          examMod.setSeatingPlans((prev) => {
            if (isSelfScopedLearner) return bundle.seatingPlans;
            const others = prev.filter(
              (p) => (p.institution_id || 'inst-001') !== currentInstId
            );
            return [...bundle.seatingPlans, ...others];
          });
        }

        if (bundle.examRemarks && typeof bundle.examRemarks === 'object') {
          examMod.hydrateExamRemarks(currentInstId, bundle.examRemarks, isSelfScopedLearner);
        }

        if (Array.isArray(bundle.studentPerformances)) {
          operationsMod.setStudentPerformances((prev) => {
            if (isSelfScopedLearner) return bundle.studentPerformances;
            const others = prev.filter(
              (p) => (p.institution_id || 'inst-001') !== currentInstId
            );
            return [...bundle.studentPerformances, ...others];
          });
        }

        if (Array.isArray(bundle.teachers)) {
          const mappedTeachers = bundle.teachers.map(normalizeTeacher);
          peopleMod.setTeachers((prev) => {
            const others = prev.filter(
              (t) => (t.institution_id || 'inst-001') !== currentInstId
            );
            return [...mappedTeachers, ...others];
          });
        }

        if (!currentUserDetails?.id || !isValidSessionMarker(currentSessionId)) {
          return;
        }

        if (Array.isArray(bundle.students)) {
          const mapped = bundle.students.map(normalizeStudent);
          peopleMod.setStudents((prev) => {
            if (isSelfScopedLearner) return mapped;
            const others = prev.filter(
              (s) => (s.institution_id || 'inst-001') !== currentInstId
            );
            return [...mapped, ...others];
          });
        }

        if (Array.isArray(bundle.staff)) {
          const mapped = bundle.staff.map(normalizeStaff);
          peopleMod.setStaffList((prev) => {
            const others = prev.filter(
              (s) => (s.institution_id || 'inst-001') !== currentInstId
            );
            return [...mapped, ...others];
          });
        }

        if (Array.isArray(bundle.admissions)) {
          const mapped = bundle.admissions.map(normalizeAdmission);
          operationsMod.setAdmissions((prev) => {
            const others = prev.filter(
              (a) => (a.institution_id || 'inst-001') !== currentInstId
            );
            return [...mapped, ...others];
          });
        }

        if (Array.isArray(bundle.exams) && !isStaleBundleAfterMutation) {
          const mapped = bundle.exams.map((e: any) => {
            const meta = e?.metaPayload && typeof e.metaPayload === 'object' ? e.metaPayload : {};
            const { metaPayload: _omitMeta, ...flatExam } = e || {};
            const src = { ...flatExam, ...meta };
            const resolvedStatus = src.status || 'Upcoming';
            return {
              ...src,
              id: String(e?.examId || meta?.id || e?.id || ''),
              institution_id: currentInstId,
              title: src.title || src.title_bn || 'পরীক্ষা',
              title_bn: src.title_bn || src.title || 'পরীক্ষা',
              term: src.term || src.exam_type || '1st',
              exam_type: src.exam_type || src.term,
              start_date: src.start_date || '',
              end_date: src.end_date || '',
              status: resolvedStatus,
              academic_session:
                src.academic_session ||
                institution?.current_session ||
                String(new Date().getFullYear()),
              approved_by_principal: Boolean(
                src.approved_by_principal ?? resolvedStatus === 'Published'
              ),
            };
          });
          examMod.setExams((prev) => {
            if (isSelfScopedLearner) return mapped;
            const others = prev.filter(
              (e) => (e.institution_id || 'inst-001') !== currentInstId
            );
            const merged = [...mapped, ...others];
            safeStorage.setItem('cdhnms_exams', JSON.stringify(merged));
            return merged;
          });
        }

        if (Array.isArray(bundle.examMarks) && !isStaleBundleAfterMutation) {
          const isMadrasaInst = isMadrasaCategory(institution?.category);
          const subjectMapForHydration = new Map<string, any>();
          const hydrationSubjects = Array.isArray(bundle.subjects)
            ? bundle.subjects
            : curriculumMod.subjects || [];
          hydrationSubjects.forEach((s: any) => {
            if (s?.id && (!s.institution_id || s.institution_id === currentInstId)) {
              subjectMapForHydration.set(String(s.id), s);
            }
          });
          const studentClassMapForHydration = new Map<string, string>();
          const hydrationStudents = Array.isArray(bundle.students)
            ? bundle.students.map(normalizeStudent)
            : peopleMod.students.filter((s) => (s.institution_id || 'inst-001') === currentInstId);
          hydrationStudents.forEach((s: any) => {
            const cid = String(s?.class_id || '').trim();
            if (!cid) return;
            if (s?.id) studentClassMapForHydration.set(String(s.id), cid);
            if (s?.student_id) studentClassMapForHydration.set(String(s.student_id), cid);
          });

          const normMarks: ExamMarkItem[] = bundle.examMarks.map((m: any) => {
            const meta = m?.metaPayload && typeof m.metaPayload === 'object' ? m.metaPayload : {};
            const { metaPayload: _omitMeta, ...flatMark } = m || {};
            const src = { ...flatMark, ...meta };
            const resolvedExamId = String(m?.examId || src.exam_id || '').trim();
            const resolvedStudentId = String(m?.studentId || src.student_id || '').trim();
            const resolvedSubjectId = String(m?.subjectId || src.subject_id || '').trim();
            const matchedSubject = subjectMapForHydration.get(resolvedSubjectId);
            const matchedStudentClassId =
              (src.student_record_id && studentClassMapForHydration.get(String(src.student_record_id))) ||
              studentClassMapForHydration.get(resolvedStudentId) ||
              '';
            const exactMarks =
              Number(src.obtained_marks ?? src.total_marks ?? src.marks ?? m?.marks) || 0;
            const fullMarks = resolveFullMarks(matchedSubject, src, 100);
            const passMarks =
              src.pass_marks !== undefined && src.pass_marks !== null
                ? Number(src.pass_marks)
                : matchedSubject?.pass_marks !== undefined && matchedSubject?.pass_marks !== null
                ? Number(matchedSubject.pass_marks)
                : undefined;
            const isAbsent = Boolean(src.is_absent);
            const canonicalGrade = calculateCanonicalSubjectGrade({
              obtained: exactMarks,
              fullMarks,
              passMarks,
              isAbsent,
              isMadrasa: isMadrasaInst,
            });
            const hasWritten = src.written_marks !== undefined && src.written_marks !== null;
            const hasMcq = src.mcq_marks !== undefined && src.mcq_marks !== null;
            const hasViva =
              (src.viva_or_practical !== undefined && src.viva_or_practical !== null) ||
              (src.practical_marks !== undefined && src.practical_marks !== null);
            const fallbackWritten = isAbsent
              ? 0
              : Math.round((exactMarks / 2) * 100) / 100;
            const fallbackViva = isAbsent
              ? 0
              : Math.round((exactMarks - fallbackWritten) * 100) / 100;
            return {
              ...src,
              id: String(meta?.id || m?.id || `mrk-${resolvedExamId}-${resolvedStudentId}-${resolvedSubjectId}`),
              institution_id: currentInstId,
              exam_id: resolvedExamId,
              student_id: resolvedStudentId,
              ...(src.student_record_id ? { student_record_id: String(src.student_record_id) } : {}),
              subject_id: resolvedSubjectId,
              marks: exactMarks,
              total_marks: exactMarks,
              obtained_marks: exactMarks,
              full_marks: fullMarks,
              max_marks: fullMarks,
              ...(passMarks !== undefined ? { pass_marks: passMarks } : {}),
              written_marks: hasWritten
                ? Number(src.written_marks) || 0
                : fallbackWritten,
              mcq_marks: hasMcq ? Number(src.mcq_marks) || 0 : 0,
              viva_or_practical: hasViva
                ? Number(src.viva_or_practical ?? src.practical_marks) || 0
                : fallbackViva,
              is_absent: isAbsent,
              grade: src.grade || canonicalGrade.grade,
              gpa:
                src.gpa !== undefined && src.gpa !== null
                  ? Number(src.gpa)
                  : canonicalGrade.gpa,
              subject_name: src.subject_name || matchedSubject?.name_bn || 'বিষয়',
              student_name: src.student_name || 'শিক্ষার্থী',
              roll_no: src.roll_no || '',
              class_id: String(src.class_id || matchedStudentClassId || ''),
              is_locked: Boolean(src.is_locked ?? false),
            };
          }).filter((m: any) => Boolean(m.exam_id && m.student_id && m.subject_id));
          examMod.setExamMarks((prev) => {
            if (isSelfScopedLearner) return normMarks;
            const others = prev.filter(
              (m) => (m.institution_id || 'inst-001') !== currentInstId
            );
            const merged = [...normMarks, ...others];
            safeStorage.setItem('cdhnms_exam_marks', JSON.stringify(merged));
            return merged;
          });
        }

        if (Array.isArray(bundle.attendance)) {
          const mapped = bundle.attendance
            .map((r: any) => ({
              ...r.metaPayload,
              id: String(r.metaPayload?.id || r.recordId || r.id),
              institution_id: currentInstId,
              date: r.date || r.metaPayload?.date,
              person_id: String(
                r.metaPayload?.person_id ||
                  r.personId ||
                  r.person_id ||
                  r.studentId ||
                  r.student_id ||
                  r.teacher_id ||
                  r.employee_id ||
                  ''
              ),
              person_type: (r.metaPayload?.person_type || r.personType || 'student') as any,
              status: (r.metaPayload?.status || r.status || 'present').toLowerCase(),
              in_time: r.metaPayload?.in_time || r.inTime,
              remarks: r.remarks ?? r.metaPayload?.remarks,
              sms_sent: r.metaPayload?.sms_sent ?? r.smsSent ?? false,
            }))
            .filter((r: any) => r.person_id && r.person_id !== 'unknown');
          operationsMod.setAttendanceRecords((prev) => {
            if (isSelfScopedLearner) return mapped;
            const others = prev.filter(
              (r) => (r.institution_id || 'inst-001') !== currentInstId
            );
            const serverKeys = new Set(
              mapped.map((r: any) => `${r.date}::${r.person_type || 'student'}::${r.person_id}`)
            );
            const pendingOffline = prev.filter(
              (r) =>
                (r.institution_id || 'inst-001') === currentInstId &&
                r.offline_logged &&
                !serverKeys.has(`${r.date}::${r.person_type || 'student'}::${r.person_id}`)
            );
            return [...pendingOffline, ...mapped, ...others];
          });
        }
      } catch (e) {
        console.warn('Academic bundle fetch fallback used:', e);
      }
    };
    fetchAcademicData();
    const handleOfflineSynced = () => {
      if (isMounted) void fetchAcademicData();
    };
    window.addEventListener('cdhnms_offline_synced', handleOfflineSynced);
    return () => {
      isMounted = false;
      window.removeEventListener('cdhnms_offline_synced', handleOfflineSynced);
    };
  }, [activeInstitutionId, institution.id, currentUserDetails?.id, currentSessionId, currentUserRole]);

  const peopleContextValue = useMemo<AcademicPeopleModuleType>(
    () => ({
      students: tenantStudents,
      allStudents: peopleMod.students,
      guardians: tenantGuardians,
      teachers: tenantTeachers,
      allTeachers: peopleMod.teachers,
      staffList: tenantStaff,
      allStaff: peopleMod.staffList,
      addStudent: peopleMod.addStudent,
      updateStudent: peopleMod.updateStudent,
      issueStudentTC: peopleMod.issueStudentTC,
      deleteStudent: peopleMod.deleteStudent,
      addTeacher: peopleMod.addTeacher,
      updateTeacher: peopleMod.updateTeacher,
      deleteTeacher: peopleMod.deleteTeacher,
      addStaff: peopleMod.addStaff,
      updateStaff: peopleMod.updateStaff,
      deleteStaff: peopleMod.deleteStaff,
    }),
    [
      tenantStudents,
      peopleMod.students,
      tenantGuardians,
      tenantTeachers,
      peopleMod.teachers,
      tenantStaff,
      peopleMod.staffList,
      peopleMod.addStudent,
      peopleMod.updateStudent,
      peopleMod.issueStudentTC,
      peopleMod.deleteStudent,
      peopleMod.addTeacher,
      peopleMod.updateTeacher,
      peopleMod.deleteTeacher,
      peopleMod.addStaff,
      peopleMod.updateStaff,
      peopleMod.deleteStaff,
    ]
  );

  const curriculumContextValue = useMemo<AcademicCurriculumModuleType>(
    () => ({
      departments: tenantDepartments,
      classes: tenantClasses,
      subjects: tenantSubjects,
      routines: tenantRoutines,
      addDepartment: curriculumMod.addDepartment,
      updateDepartment: curriculumMod.updateDepartment,
      deleteDepartment: curriculumMod.deleteDepartment,
      addClass: curriculumMod.addClass,
      updateClass: curriculumMod.updateClass,
      deleteClass: curriculumMod.deleteClass,
      addSubject: curriculumMod.addSubject,
      updateSubject: curriculumMod.updateSubject,
      deleteSubject: curriculumMod.deleteSubject,
      addRoutine: curriculumMod.addRoutine,
      updateRoutine: curriculumMod.updateRoutine,
      deleteRoutine: curriculumMod.deleteRoutine,
      copyDayRoutine: curriculumMod.copyDayRoutine,
      clearClassRoutine: curriculumMod.clearClassRoutine,
      generateDefaultRoutineForClass: curriculumMod.generateDefaultRoutineForClass,
    }),
    [
      tenantDepartments,
      tenantClasses,
      tenantSubjects,
      tenantRoutines,
      curriculumMod.addDepartment,
      curriculumMod.updateDepartment,
      curriculumMod.deleteDepartment,
      curriculumMod.addClass,
      curriculumMod.updateClass,
      curriculumMod.deleteClass,
      curriculumMod.addSubject,
      curriculumMod.updateSubject,
      curriculumMod.deleteSubject,
      curriculumMod.addRoutine,
      curriculumMod.updateRoutine,
      curriculumMod.deleteRoutine,
      curriculumMod.copyDayRoutine,
      curriculumMod.clearClassRoutine,
      curriculumMod.generateDefaultRoutineForClass,
    ]
  );

  const operationsContextValue = useMemo<AcademicOperationsModuleType>(
    () => ({
      admissions: tenantAdmissions,
      attendanceRecords: tenantAttendance,
      dailyDiaries: tenantDailyDiaries,
      studentPerformances: tenantStudentPerformances,
      submitAdmission: operationsMod.submitAdmission,
      updateAdmissionWorkflow: operationsMod.updateAdmissionWorkflow,
      deleteAdmission: operationsMod.deleteAdmission,
      markAttendance: operationsMod.markAttendance,
      recordAttendance: operationsMod.recordAttendance,
      recordAttendanceBatch: operationsMod.recordAttendanceBatch,
      bulkMarkAttendance: operationsMod.bulkMarkAttendance,
      fetchMonthlyAttendance: operationsMod.fetchMonthlyAttendance,
      addDailyDiary: operationsMod.addDailyDiary,
      updateDailyDiary: operationsMod.updateDailyDiary,
      deleteDailyDiary: operationsMod.deleteDailyDiary,
      toggleDiaryHomeworkStatus: operationsMod.toggleDiaryHomeworkStatus,
      signDiaryAsGuardian: operationsMod.signDiaryAsGuardian,
      batchSignDiary: operationsMod.batchSignDiary,
      addStudentPerformance: operationsMod.addStudentPerformance,
      updateStudentPerformance: operationsMod.updateStudentPerformance,
      deleteStudentPerformance: operationsMod.deleteStudentPerformance,
      likeStudentPerformance: operationsMod.likeStudentPerformance,
    }),
    [
      tenantAdmissions,
      tenantAttendance,
      tenantDailyDiaries,
      tenantStudentPerformances,
      operationsMod.submitAdmission,
      operationsMod.updateAdmissionWorkflow,
      operationsMod.deleteAdmission,
      operationsMod.markAttendance,
      operationsMod.recordAttendance,
      operationsMod.recordAttendanceBatch,
      operationsMod.bulkMarkAttendance,
      operationsMod.fetchMonthlyAttendance,
      operationsMod.addDailyDiary,
      operationsMod.updateDailyDiary,
      operationsMod.deleteDailyDiary,
      operationsMod.toggleDiaryHomeworkStatus,
      operationsMod.signDiaryAsGuardian,
      operationsMod.batchSignDiary,
      operationsMod.addStudentPerformance,
      operationsMod.updateStudentPerformance,
      operationsMod.deleteStudentPerformance,
      operationsMod.likeStudentPerformance,
    ]
  );

  const examContextValue = useMemo<AcademicExamPromotionModuleType>(
    () => ({
      exams: tenantExams,
      examMarks: tenantExamMarks,
      marksheets: tenantExamMarks,
      resultSummaries: tenantResultSummaries,
      seatingPlans: tenantSeatingPlans,
      examRemarks: examMod.examRemarks,
      getExamRemark: examMod.getExamRemark,
      saveExamRemark: examMod.saveExamRemark,
      saveExamRemarksBatch: examMod.saveExamRemarksBatch,
      saveMarks: examMod.saveMarks,
      deleteMarks: examMod.deleteMarks,
      addExam: examMod.addExam,
      updateExam: examMod.updateExam,
      deleteExam: examMod.deleteExam,
      syncExamsForSemesterMode: examMod.syncExamsForSemesterMode,
      lockExamResults: examMod.lockExamResults,
      unlockExamResults: examMod.unlockExamResults,
      approveAndPublishResults: examMod.approveAndPublishResults,
      updateMarksheetRecord: examMod.updateMarksheetRecord,
      generateSeatingPlan: examMod.generateSeatingPlan,
      deleteSeatingPlan: examMod.deleteSeatingPlan,
      addSeatingPlan: examMod.addSeatingPlan,
      promoteStudentsBatch: examMod.promoteStudentsBatch,
    }),
    [
      tenantExams,
      tenantExamMarks,
      tenantResultSummaries,
      tenantSeatingPlans,
      examMod.examRemarks,
      examMod.getExamRemark,
      examMod.saveExamRemark,
      examMod.saveExamRemarksBatch,
      examMod.saveMarks,
      examMod.deleteMarks,
      examMod.addExam,
      examMod.updateExam,
      examMod.deleteExam,
      examMod.syncExamsForSemesterMode,
      examMod.lockExamResults,
      examMod.unlockExamResults,
      examMod.approveAndPublishResults,
      examMod.updateMarksheetRecord,
      examMod.generateSeatingPlan,
      examMod.deleteSeatingPlan,
      examMod.addSeatingPlan,
      examMod.promoteStudentsBatch,
    ]
  );

  const unifiedFacadeValue = useMemo<AcademicContextType>(
    () => ({
      ...peopleContextValue,
      ...curriculumContextValue,
      ...operationsContextValue,
      ...examContextValue,
    }),
    [peopleContextValue, curriculumContextValue, operationsContextValue, examContextValue]
  );

  return (
    <AcademicPeopleContext.Provider value={peopleContextValue}>
      <AcademicCurriculumContext.Provider value={curriculumContextValue}>
        <AcademicOperationsContext.Provider value={operationsContextValue}>
          <AcademicExamPromotionContext.Provider value={examContextValue}>
            <AcademicContext.Provider value={unifiedFacadeValue}>
              {children}
            </AcademicContext.Provider>
          </AcademicExamPromotionContext.Provider>
        </AcademicOperationsContext.Provider>
      </AcademicCurriculumContext.Provider>
    </AcademicPeopleContext.Provider>
  );
};

export const useAcademic = () => {
  const context = useContext(AcademicContext);
  if (context === undefined) {
    throw new Error('useAcademic must be used within an AcademicProvider');
  }
  return context;
};

export const useAcademicPeople = () => {
  const context = useContext(AcademicPeopleContext);
  if (context === undefined) {
    throw new Error('useAcademicPeople must be used within an AcademicProvider');
  }
  return context;
};

export const useAcademicCurriculum = () => {
  const context = useContext(AcademicCurriculumContext);
  if (context === undefined) {
    throw new Error('useAcademicCurriculum must be used within an AcademicProvider');
  }
  return context;
};

export const useAcademicOperations = () => {
  const context = useContext(AcademicOperationsContext);
  if (context === undefined) {
    throw new Error('useAcademicOperations must be used within an AcademicProvider');
  }
  return context;
};

export const useAcademicExams = () => {
  const context = useContext(AcademicExamPromotionContext);
  if (context === undefined) {
    throw new Error('useAcademicExams must be used within an AcademicProvider');
  }
  return context;
};
