import React, { useEffect } from 'react';
import {
  Student,
  Guardian,
  Teacher,
  AcademicClass,
  Institution,
  OfflineSyncQueueItem,
} from '../../types';
import { fetchWithAuthRetry } from '../../utils/safeStorage';
import { useAdmissionsSubModule } from './admission-attendance-diary/useAdmissionsSubModule';
import { useAttendanceSubModule } from './admission-attendance-diary/useAttendanceSubModule';
import { useDailyDiarySubModule } from './admission-attendance-diary/useDailyDiarySubModule';
import { usePerformancesSubModule } from './admission-attendance-diary/usePerformancesSubModule';

interface UseAdmissionAttendanceDiaryParams {
  currentInstId: string;
  institution: Institution;
  isOnline?: boolean;
  students: Student[];
  tenantStudents: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  guardians: Guardian[];
  setGuardians: React.Dispatch<React.SetStateAction<Guardian[]>>;
  selectedStudentId?: string;
  currentUserDetails?: any;
  teachers: Teacher[];
  classes: AcademicClass[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
  sendSMSNotification: (mobile: string, recipientName: string, category: any, msg: string) => void;
  addPortalNotification: (notif: any) => void;
  resetUserPassword: (userId: string, newPass: string) => void;
  issueDocument: (doc: any) => void;
  collectFeePayment: (invoice: any) => any;
  setOfflineSyncQueue: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

export function useAdmissionAttendanceDiaryModule({
  currentInstId,
  institution,
  isOnline,
  students,
  tenantStudents,
  setStudents,
  guardians,
  setGuardians,
  selectedStudentId,
  currentUserDetails,
  teachers,
  classes,
  checkTenantAccess,
  showToast,
  addAuditLog,
  sendSMSNotification,
  addPortalNotification,
  resetUserPassword,
  issueDocument,
  collectFeePayment,
  setOfflineSyncQueue,
}: UseAdmissionAttendanceDiaryParams) {
  const isMadrasa = !institution?.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);

  const admissionsMod = useAdmissionsSubModule({
    currentInstId,
    institution,
    isMadrasa,
    isOnline,
    students,
    setStudents,
    guardians,
    setGuardians,
    classes,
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

  const attendanceMod = useAttendanceSubModule({
    currentInstId,
    institution,
    isMadrasa,
    isOnline,
    students,
    tenantStudents,
    teachers,
    classes,
    checkTenantAccess,
    showToast,
    sendSMSNotification,
    addPortalNotification,
    setOfflineSyncQueue,
  });

  const diaryMod = useDailyDiarySubModule({
    currentInstId,
    isOnline,
    students,
    tenantStudents,
    selectedStudentId,
    currentUserDetails,
    checkTenantAccess,
    showToast,
    addAuditLog,
    setOfflineSyncQueue,
  });

  const performancesMod = usePerformancesSubModule({
    currentInstId,
    isOnline,
    currentUserDetails,
    checkTenantAccess,
    showToast,
    addAuditLog,
    setOfflineSyncQueue,
  });

  const { setAdmissions } = admissionsMod;
  const { setAttendanceRecords } = attendanceMod;
  const { setDailyDiaries } = diaryMod;
  const { setStudentPerformances } = performancesMod;

  useEffect(() => {
    const handleRestore = (e: any) => {
      const item = e.detail;
      if (!item) return;
      const targetInstId =
        item.institution_id || item.item_data?.institution_id || currentInstId || 'inst-001';
      if (item.item_type === 'admission' && item.item_data) {
        setAdmissions((prev) => {
          if (prev.some((a) => a.id === item.item_data.id)) return prev;
          return [item.item_data, ...prev];
        });
        fetchWithAuthRetry(
          '/api/admissions',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...item.item_data, institution_id: targetInstId }),
          },
          targetInstId
        ).catch((err) => console.warn('API sync fallback:', err));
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
      if (Array.isArray(payload.admissions))
        setAdmissions((prev) => mergeTenantList(prev, payload.admissions));
      if (Array.isArray(payload.attendanceRecords))
        setAttendanceRecords((prev) => mergeTenantList(prev, payload.attendanceRecords));
      if (Array.isArray(payload.dailyDiaries))
        setDailyDiaries((prev) => mergeTenantList(prev, payload.dailyDiaries));
      if (Array.isArray(payload.studentPerformances))
        setStudentPerformances((prev) => mergeTenantList(prev, payload.studentPerformances));
    };

    window.addEventListener('cdhnms_recycle_bin_restore', handleRestore);
    window.addEventListener('cdhnms_database_restored', handleDatabaseRestored);
    return () => {
      window.removeEventListener('cdhnms_recycle_bin_restore', handleRestore);
      window.removeEventListener('cdhnms_database_restored', handleDatabaseRestored);
    };
  }, [currentInstId, setAdmissions, setAttendanceRecords, setDailyDiaries, setStudentPerformances]);

  return {
    ...admissionsMod,
    ...attendanceMod,
    ...diaryMod,
    ...performancesMod,
  };
}
