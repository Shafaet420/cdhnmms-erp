import React from 'react';
import { Student, Institution, OfflineSyncQueueItem } from '../../../types';
import { safeStorage } from '../../../utils/safeStorage';

export const DELETED_STUDENT_IDS_KEY = 'cdhnms_deleted_student_ids';
export const DELETED_TEACHER_IDS_KEY = 'cdhnms_deleted_teacher_ids';
export const DELETED_STAFF_IDS_KEY = 'cdhnms_deleted_staff_ids';

export const readDeletedSet = (key: string): Set<string> => {
  const arr = safeStorage.getJSON<string[]>(key, []);
  return new Set(Array.isArray(arr) ? arr.filter(Boolean) : []);
};

export const markDeletedIds = (key: string, ids: Array<string | undefined | null>) => {
  const set = readDeletedSet(key);
  let changed = false;
  for (const id of ids) {
    const clean = String(id || '').trim();
    if (clean && !set.has(clean)) {
      set.add(clean);
      changed = true;
    }
  }
  if (changed) safeStorage.setJSON(key, Array.from(set));
};

export const unmarkDeletedIds = (key: string, ids: Array<string | undefined | null>) => {
  const set = readDeletedSet(key);
  let changed = false;
  for (const id of ids) {
    const clean = String(id || '').trim();
    if (clean && set.delete(clean)) {
      changed = true;
    }
  }
  if (changed) safeStorage.setJSON(key, Array.from(set));
};

export const sanitizeStudentsForStorage = (list: Student[]): Student[] =>
  list.map((s) =>
    s.photo_url && s.photo_url.startsWith('data:') && s.photo_url.length > 200000
      ? { ...s, photo_url: '' }
      : s
  );

export interface UsePeopleAcademicParams {
  currentInstId: string;
  institution: Institution;
  updateInstitutionConfig?: (updated: Partial<Institution>) => Promise<boolean> | void;
  isTenantHydrated?: boolean;
  isOnline?: boolean;
  currentUserDetails?: any;
  currentUserRole?: string;
  currentUserRoles?: string[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  addAuditLog: (action: any, moduleName: string, targetId: string, details: string) => void;
  sendSMSNotification: (
    mobile: string,
    recipientName: string,
    category: any,
    msg: string,
    options?: { institution_id?: string; silent?: boolean }
  ) => Promise<{ success: boolean; mode?: 'live_master_api' | 'central_sandbox'; error?: string }> | void;
  addPortalNotification: (notif: any) => void;
  resetUserPassword: (
    userId: string,
    newPass: string,
    opts?: { silent?: boolean; institutionId?: string; displayId?: string; email?: string }
  ) => Promise<boolean> | void;
  moveToRecycleBin: (item: any) => void;
  setOfflineSyncQueue?: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}
