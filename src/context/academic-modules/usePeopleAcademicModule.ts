import { useEffect } from 'react';
import { fetchWithAuthRetry } from '../../utils/safeStorage';
import {
  DELETED_STUDENT_IDS_KEY,
  DELETED_TEACHER_IDS_KEY,
  DELETED_STAFF_IDS_KEY,
  UsePeopleAcademicParams,
  unmarkDeletedIds,
} from './people/peopleStorageHelpers';
import { useStudentsSubModule } from './people/useStudentsSubModule';
import { useTeachersSubModule } from './people/useTeachersSubModule';
import { useStaffSubModule } from './people/useStaffSubModule';

export function usePeopleAcademicModule(params: UsePeopleAcademicParams) {
  const { currentInstId } = params;

  const studentMod = useStudentsSubModule(params);
  const teacherMod = useTeachersSubModule(params);
  const staffMod = useStaffSubModule(params);

  // Listen to Recycle Bin Restore and Database Restore Events (with Server Re-Sync)
  useEffect(() => {
    const handleRestore = (e: any) => {
      const item = e.detail;
      if (!item) return;
      const targetInstId =
        item.institution_id || item.item_data?.institution_id || currentInstId || 'inst-001';

      const syncServerRestoreLogin = (payload: {
        userId?: string;
        username?: string;
        email?: string;
        mobile?: string;
      }) => {
        if (!payload.userId && !payload.username) return;
        fetchWithAuthRetry(
          '/api/auth/password-sync',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: payload.userId || payload.username,
              username: payload.username,
              email: payload.email,
              mobile: payload.mobile,
              action: 'restore_login',
            }),
          },
          targetInstId
        ).catch(() => {});
      };

      if (item.item_type === 'student' && item.item_data) {
        unmarkDeletedIds(DELETED_STUDENT_IDS_KEY, [
          item.item_data.id,
          item.item_data.student_id,
          item.item_data.legacy_student_id,
        ]);
        studentMod.setStudents((prev) => {
          if (prev.some((s) => s.id === item.item_data.id)) return prev;
          return [item.item_data, ...prev];
        });
        const restoredStudentPayload = {
          ...item.item_data,
          ...(typeof item.item_data.photo_url === 'string' &&
          item.item_data.photo_url.trim().toLowerCase().startsWith('data:image/svg')
            ? { photo_url: '' }
            : {}),
          institution_id: targetInstId,
          _preserve_student_id: true,
        };
        fetchWithAuthRetry(
          '/api/students',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(restoredStudentPayload),
          },
          targetInstId
        ).catch((err) => console.warn('API sync fallback:', err));
        syncServerRestoreLogin({
          userId: item.item_data.id,
          username: item.item_data.student_id,
          email: item.item_data.email,
          mobile: item.item_data.mobile,
        });
      } else if (item.item_type === 'teacher' && item.item_data) {
        unmarkDeletedIds(DELETED_TEACHER_IDS_KEY, [
          item.item_data.id,
          item.item_data.teacher_id,
          item.item_data.legacy_teacher_id,
        ]);
        teacherMod.setTeachers((prev) => {
          if (prev.some((t) => t.id === item.item_data.id)) return prev;
          return [item.item_data, ...prev];
        });
        fetchWithAuthRetry(
          '/api/teachers',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...item.item_data,
              institution_id: targetInstId,
              _preserve_teacher_id: true,
            }),
          },
          targetInstId
        ).catch((err) => console.warn('API sync fallback:', err));
        syncServerRestoreLogin({
          userId: item.item_data.id,
          username: item.item_data.teacher_id,
          email: item.item_data.email,
          mobile: item.item_data.mobile,
        });
      } else if (item.item_type === 'staff' && item.item_data) {
        unmarkDeletedIds(DELETED_STAFF_IDS_KEY, [
          item.item_data.id,
          item.item_data.employee_id,
          item.item_data.legacy_employee_id,
        ]);
        staffMod.setStaffList((prev: any[]) => {
          if (prev.some((s: any) => s.id === item.item_data.id)) return prev;
          return [item.item_data, ...prev];
        });
        fetchWithAuthRetry(
          '/api/staff',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...item.item_data,
              institution_id: targetInstId,
              _preserve_staff_id: true,
            }),
          },
          targetInstId
        ).catch((err) => console.warn('API sync fallback:', err));
        syncServerRestoreLogin({
          userId: item.item_data.id,
          username: item.item_data.employee_id,
          email: item.item_data.email,
          mobile: item.item_data.mobile,
        });
      } else if (item.item_type === 'user_access' && item.item_data) {
        const { entityType, id, displayId, email, mobile } = item.item_data;
        syncServerRestoreLogin({
          userId: displayId || id,
          username: id,
          email,
          mobile,
        });
        if (entityType === 'student') {
          studentMod.setStudents((prev) =>
            prev.map((s) => {
              if (s.id === id || s.student_id === displayId) {
                const updated = { ...s, login_disabled: false };
                const syncBody: Record<string, any> = { ...updated };
                if (
                  typeof syncBody.photo_url === 'string' &&
                  syncBody.photo_url.trim().toLowerCase().startsWith('data:image/svg')
                ) {
                  delete syncBody.photo_url;
                }
                fetchWithAuthRetry(
                  `/api/students/${encodeURIComponent(s.id)}`,
                  {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(syncBody),
                  },
                  targetInstId
                ).catch(() => {});
                return updated;
              }
              return s;
            })
          );
        } else if (entityType === 'teacher') {
          teacherMod.setTeachers((prev) =>
            prev.map((t) => {
              if (t.id === id || t.teacher_id === displayId) {
                const updated = { ...t, login_disabled: false };
                fetchWithAuthRetry(
                  `/api/teachers/${encodeURIComponent(t.id)}`,
                  {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updated),
                  },
                  targetInstId
                ).catch(() => {});
                return updated;
              }
              return t;
            })
          );
        } else if (entityType === 'staff') {
          staffMod.setStaffList((prev) =>
            prev.map((st) => {
              if (st.id === id || st.employee_id === displayId) {
                const updated = { ...st, login_disabled: false };
                fetchWithAuthRetry(
                  `/api/staff/${encodeURIComponent(st.id)}`,
                  {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updated),
                  },
                  targetInstId
                ).catch(() => {});
                return updated;
              }
              return st;
            })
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
      if (Array.isArray(payload.students))
        studentMod.setStudents((prev) => mergeTenantList(prev, payload.students));
      if (Array.isArray(payload.teachers))
        teacherMod.setTeachers((prev) => mergeTenantList(prev, payload.teachers));
      if (Array.isArray(payload.staff))
        staffMod.setStaffList((prev) => mergeTenantList(prev, payload.staff));
      if (Array.isArray(payload.guardians))
        studentMod.setGuardians((prev) => mergeTenantList(prev, payload.guardians));
    };

    window.addEventListener('cdhnms_recycle_bin_restore', handleRestore);
    window.addEventListener('cdhnms_database_restored', handleDatabaseRestored);
    return () => {
      window.removeEventListener('cdhnms_recycle_bin_restore', handleRestore);
      window.removeEventListener('cdhnms_database_restored', handleDatabaseRestored);
    };
  }, [currentInstId]);

  return {
    ...studentMod,
    ...teacherMod,
    ...staffMod,
  };
}
