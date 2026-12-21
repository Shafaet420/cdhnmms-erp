import { useMemo, useState } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic } from '../../../context/AcademicContext';
import { useFinance } from '../../../context/FinanceContext';
import {
  MADRASA_INSTITUTION_CATEGORIES,
  getAuthorizedTeachersForViewer,
  isTeacherPortalAdminViewer,
  resolveActiveTeacher,
} from './teacherPortalHelpers';

export function useTeacherPortalState() {
  const {
    issuedDocuments,
    issueDocument,
    showToast,
    currentUserDetails,
    currentUserRole,
    notices,
    institution,
    teacherPortalTab,
    setTeacherPortalTab,
    setCurrentView,
  } = useERP();
  const { teachers, updateTeacher, attendanceRecords, classes, routines = [] } = useAcademic();
  const { payrollRecords = [] } = useFinance();

  const activeInstId = institution?.id || 'inst-001';
  const isMadrasa =
    !institution?.category || MADRASA_INSTITUTION_CATEGORIES.has(institution.category);

  const activeTab = teacherPortalTab || 'routine';
  const setActiveTab = setTeacherPortalTab;

  const isAdminViewer = useMemo(
    () => isTeacherPortalAdminViewer(currentUserRole, currentUserDetails),
    [currentUserRole, currentUserDetails]
  );

  const authorizedTeachers = useMemo(
    () =>
      getAuthorizedTeachersForViewer(
        teachers || [],
        activeInstId,
        currentUserRole,
        currentUserDetails
      ),
    [teachers, activeInstId, currentUserRole, currentUserDetails]
  );

  const [selectedPreviewTeacherId, setSelectedPreviewTeacherId] = useState<string>('');
  const [selectedDocToView, setSelectedDocToView] = useState<any>(null);

  const teacher = useMemo(
    () => resolveActiveTeacher(authorizedTeachers, selectedPreviewTeacherId, isAdminViewer),
    [authorizedTeachers, selectedPreviewTeacherId, isAdminViewer]
  );

  const tenantClasses = useMemo(
    () => (classes || []).filter((c) => !c.institution_id || c.institution_id === activeInstId),
    [classes, activeInstId]
  );

  const tenantRoutines = useMemo(
    () => (routines || []).filter((r) => !r.institution_id || r.institution_id === activeInstId),
    [routines, activeInstId]
  );

  const tenantNotices = useMemo(
    () => (notices || []).filter((n) => !n.institution_id || n.institution_id === activeInstId),
    [notices, activeInstId]
  );

  const teacherDocuments = useMemo(() => {
    if (!teacher) return [];
    const tIds = new Set([teacher.id, teacher.teacher_id].filter(Boolean).map(String));
    return (issuedDocuments || []).filter(
      (d) =>
        (!d.institution_id || d.institution_id === activeInstId) &&
        tIds.has(String(d.recipient_id || ''))
    );
  }, [issuedDocuments, teacher, activeInstId]);

  const teacherAttendance = useMemo(() => {
    if (!teacher) return [];
    const tIds = new Set([teacher.id, teacher.teacher_id].filter(Boolean).map(String));
    return (attendanceRecords || [])
      .filter(
        (a) =>
          (!a.institution_id || a.institution_id === activeInstId) &&
          a.person_type !== 'student' &&
          tIds.has(String(a.person_id || ''))
      )
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  }, [attendanceRecords, teacher, activeInstId]);

  const teacherPayrolls = useMemo(() => {
    if (!teacher) return [];
    const tIds = new Set([teacher.id, teacher.teacher_id].filter(Boolean).map(String));
    return (payrollRecords || []).filter(
      (p) =>
        (!p.institution_id || p.institution_id === activeInstId) &&
        tIds.has(String(p.person_id || ''))
    );
  }, [payrollRecords, teacher, activeInstId]);

  const presentCount = teacherAttendance.filter(
    (a) => String(a.status || '').toLowerCase() === 'present'
  ).length;
  const absentCount = teacherAttendance.filter(
    (a) => String(a.status || '').toLowerCase() === 'absent'
  ).length;
  const lateCount = teacherAttendance.filter(
    (a) => String(a.status || '').toLowerCase() === 'late'
  ).length;
  const leaveCount = teacherAttendance.filter(
    (a) => String(a.status || '').toLowerCase() === 'leave'
  ).length;

  const handleUpdateTeacherPhoto = async (nextPhotoUrl: string) => {
    if (!teacher) return false;
    return await updateTeacher(teacher.id, { photo_url: nextPhotoUrl.trim() });
  };

  return {
    institution,
    isMadrasa,
    showToast,
    issueDocument,
    setCurrentView,
    currentUserRole,
    isAdminViewer,
    authorizedTeachers,
    teacher,
    selectedPreviewTeacherId,
    setSelectedPreviewTeacherId,
    activeTab,
    setActiveTab,
    selectedDocToView,
    setSelectedDocToView,
    tenantClasses,
    tenantRoutines,
    tenantNotices,
    teacherDocuments,
    teacherAttendance,
    teacherPayrolls,
    presentCount,
    absentCount,
    lateCount,
    leaveCount,
    handleUpdateTeacherPhoto,
  };
}
