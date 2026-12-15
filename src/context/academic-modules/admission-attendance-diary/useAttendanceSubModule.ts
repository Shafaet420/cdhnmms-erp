import React, { useState, useEffect, useCallback } from 'react';
import {
  AttendanceRecord,
  Student,
  Teacher,
  AcademicClass,
  Institution,
  OfflineSyncQueueItem,
} from '../../../types';
import { safeStorage, fetchWithAuthRetry } from '../../../utils/safeStorage';

export interface AttendanceSaveOptions {
  backdate_override?: boolean;
  override_reason?: string;
}

export interface AttendanceSaveResult {
  ok: boolean;
  offline?: boolean;
  savedCount?: number;
  requiresOverride?: boolean;
  error?: string;
}

interface UseAttendanceSubModuleParams {
  currentInstId: string;
  institution: Institution;
  isMadrasa: boolean;
  students: Student[];
  tenantStudents: Student[];
  teachers: Teacher[];
  classes: AcademicClass[];
  checkTenantAccess: (targetInstId?: string, actionName?: string) => boolean;
  showToast: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
  sendSMSNotification: (mobile: string, recipientName: string, category: any, msg: string) => void;
  addPortalNotification: (notif: any) => void;
  setOfflineSyncQueue: React.Dispatch<React.SetStateAction<OfflineSyncQueueItem[]>>;
}

const MAX_LOCAL_ATTENDANCE_CACHE = 4000;

function normalizeServerAttendanceRow(raw: any, fallbackInst: string): AttendanceRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const meta = raw.metaPayload && typeof raw.metaPayload === 'object' ? raw.metaPayload : {};
  const merged = { ...meta, ...raw };
  const personId = String(
    merged.person_id || merged.student_id || merged.studentId || merged.teacher_id || merged.staff_id || ''
  ).trim();
  const dateStr = String(merged.date || '').trim().slice(0, 10);
  if (!personId || !dateStr) return null;

  return {
    id: String(merged.id || merged.recordId || `att-${dateStr}-${personId}`),
    institution_id: String(merged.institution_id || fallbackInst),
    date: dateStr,
    person_id: personId,
    person_type:
      merged.person_type === 'teacher' || merged.person_type === 'staff' ? merged.person_type : 'student',
    status: (['present', 'absent', 'late', 'leave'].includes(String(merged.status || '').toLowerCase())
      ? String(merged.status).toLowerCase()
      : 'present') as AttendanceRecord['status'],
    class_id: merged.class_id,
    section: merged.section,
    in_time: merged.in_time,
    out_time: merged.out_time,
    remarks: merged.remarks || '',
    sms_sent: Boolean(merged.sms_sent),
    offline_logged: Boolean(merged.offline_logged),
    synced_at: merged.synced_at || merged.updated_at,
  };
}

export function useAttendanceSubModule({
  currentInstId,
  institution,
  isMadrasa,
  students,
  tenantStudents,
  teachers,
  classes,
  checkTenantAccess,
  showToast,
  sendSMSNotification,
  addPortalNotification,
  setOfflineSyncQueue,
}: UseAttendanceSubModuleParams) {
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>(() => {
    const saved = safeStorage.getItem('cdhnms_attendance');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((r: AttendanceRecord) => r && !String(r.id || '').startsWith('att-seed-'));
        }
      } catch (e) {
        console.error('Failed to parse attendance records:', e);
      }
    }
    return [];
  });

  useEffect(() => {
    const sorted = [...attendanceRecords]
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))
      .slice(0, MAX_LOCAL_ATTENDANCE_CACHE);
    safeStorage.setItem('cdhnms_attendance', JSON.stringify(sorted));
  }, [attendanceRecords]);

  const mergeRecordsIntoState = useCallback(
    (incoming: AttendanceRecord[], targetInst: string) => {
      if (!Array.isArray(incoming) || incoming.length === 0) return;
      setAttendanceRecords((prev) => {
        const updated = [...prev];
        for (const newRec of incoming) {
          const matchedStudent =
            newRec.person_type === 'student'
              ? students.find(
                  (s) =>
                    (s.institution_id || 'inst-001') === targetInst &&
                    (s.id === newRec.person_id || s.student_id === newRec.person_id)
                )
              : undefined;
          const matchedTeacher =
            newRec.person_type === 'teacher'
              ? teachers.find(
                  (t) =>
                    (t.institution_id || 'inst-001') === targetInst &&
                    (t.id === newRec.person_id || t.teacher_id === newRec.person_id)
                )
              : undefined;

          const existingIdx = updated.findIndex((r) => {
            if ((r.institution_id || 'inst-001') !== targetInst) return false;
            if (r.date !== newRec.date) return false;
            if (r.person_id === newRec.person_id) return true;
            if (matchedStudent && (r.person_id === matchedStudent.id || r.person_id === matchedStudent.student_id)) {
              return true;
            }
            if (matchedTeacher && (r.person_id === matchedTeacher.id || r.person_id === matchedTeacher.teacher_id)) {
              return true;
            }
            return false;
          });

          if (existingIdx >= 0) {
            updated[existingIdx] = { ...updated[existingIdx], ...newRec, id: updated[existingIdx].id };
          } else {
            updated.unshift(newRec);
          }
        }
        return updated;
      });
    },
    [students, teachers]
  );

  const fetchMonthlyAttendance = useCallback(
    async (month: string): Promise<AttendanceRecord[]> => {
      if (!/^\d{4}-\d{2}$/.test(String(month || '').trim())) return [];
      const targetInst = currentInstId || 'inst-001';
      if (typeof window !== 'undefined' && !navigator.onLine) return [];
      try {
        const res = await fetchWithAuthRetry(
          `/api/attendance?month=${encodeURIComponent(month)}&institution_id=${encodeURIComponent(targetInst)}`,
          { method: 'GET' },
          targetInst
        );
        if (!res.ok) return [];
        const json = await res.json().catch(() => null);
        const rows = Array.isArray(json?.data) ? json.data : [];
        const normalized = rows
          .map((r: any) => normalizeServerAttendanceRow(r, targetInst))
          .filter(Boolean) as AttendanceRecord[];
        if (normalized.length > 0) {
          mergeRecordsIntoState(normalized, targetInst);
        }
        return normalized;
      } catch {
        return [];
      }
    },
    [currentInstId, mergeRecordsIntoState]
  );

  const markAttendance = async (
    data: Omit<AttendanceRecord, 'id' | 'sms_sent'>,
    options?: AttendanceSaveOptions
  ): Promise<AttendanceSaveResult> => {
    const targetInst = data.institution_id || currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInst, 'হাজিরা সংরক্ষণ')) {
      return { ok: false, error: 'প্রতিষ্ঠান অ্যাক্সেস অনুমোদিত নয়।' };
    }
    const matchedStudent =
      data.person_type === 'student'
        ? students.find(
            (s) =>
              (s.institution_id || 'inst-001') === targetInst &&
              (s.id === data.person_id || s.student_id === data.person_id)
          )
        : undefined;
    const matchedTeacher =
      data.person_type === 'teacher'
        ? teachers.find(
            (t) =>
              (t.institution_id || 'inst-001') === targetInst &&
              (t.id === data.person_id || t.teacher_id === data.person_id)
          )
        : undefined;
    const isOffline = typeof window !== 'undefined' ? !navigator.onLine : false;
    const remarksLower = (data.remarks || '').toLowerCase();
    const isPunchPre =
      remarksLower.includes('card') ||
      remarksLower.includes('finger') ||
      remarksLower.includes('biometric') ||
      (data.remarks || '').includes('পাঞ্চ') ||
      (data.remarks || '').includes('ফিঙ্গার');
    const studentPhonePre = matchedStudent
      ? (matchedStudent.guardian_mobile || matchedStudent.mobile || '').trim()
      : '';
    const willDispatchSms =
      !isOffline &&
      data.person_type === 'student' &&
      Boolean(studentPhonePre) &&
      (data.status === 'absent' || isPunchPre);

    const newRecord: AttendanceRecord = {
      ...data,
      id: `att-${Date.now()}-${Math.random().toString(36).substring(2, 9)}-${data.person_id}`,
      institution_id: targetInst,
      sms_sent: willDispatchSms,
      offline_logged: isOffline,
      synced_at: isOffline ? undefined : new Date().toISOString(),
    };

    if (isOffline) {
      mergeRecordsIntoState([newRecord], targetInst);
      const queueItem: OfflineSyncQueueItem = {
        id: `q-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        entity_type: 'attendance',
        action: 'CREATE',
        summary_bn: `একক হাজিরা: ${data.person_id} (${data.status}) - ${data.date}`,
        payload: options?.backdate_override
          ? {
              records: [newRecord],
              backdate_override: true,
              override_reason: options.override_reason,
            }
          : [newRecord],
        created_at: new Date().toISOString(),
        synced: false,
        retry_count: 0,
      };
      setOfflineSyncQueue((prev) => [queueItem, ...prev]);
      showToast('অফলাইন মোডে হাজিরা ডিভাইসে সেভ করা হয়েছে। ইন্টারনেট পেলে সিঙ্ক হবে।', 'info');
      return { ok: true, offline: true, savedCount: 1 };
    }

    try {
      const payload = options?.backdate_override
        ? {
            records: [newRecord],
            backdate_override: true,
            override_reason: options.override_reason || '',
          }
        : { records: [newRecord] };

      const res = await fetchWithAuthRetry(
        '/api/attendance/bulk',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        targetInst
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const errMsg = json?.error || 'সার্ভারে হাজিরা সংরক্ষণ অনুমোদিত হয়নি।';
        showToast(errMsg, 'error');
        return {
          ok: false,
          error: errMsg,
          requiresOverride: Boolean(json?.requires_backdate_override),
        };
      }
      mergeRecordsIntoState([newRecord], targetInst);
    } catch {
      const errMsg = 'নেটওয়ার্ক ত্রুটির কারণে হাজিরা সংরক্ষণ ব্যর্থ হয়েছে।';
      showToast(errMsg, 'error');
      return { ok: false, error: errMsg };
    }

    const isPunch =
      (data.remarks || '').toLowerCase().includes('card') ||
      (data.remarks || '').toLowerCase().includes('finger') ||
      (data.remarks || '').toLowerCase().includes('biometric') ||
      (data.remarks || '').includes('পাঞ্চ') ||
      (data.remarks || '').includes('ফিঙ্গার');
    const punchMethod =
      (data.remarks || '').toLowerCase().includes('finger') ||
      (data.remarks || '').includes('ফিঙ্গার')
        ? 'Fingerprint'
        : (data.remarks || '').toLowerCase().includes('card') ||
          (data.remarks || '').includes('কার্ড')
        ? 'Card Punch'
        : 'Manual Submission';
    const methodBn =
      punchMethod === 'Card Punch'
        ? 'কার্ড পাঞ্চ'
        : punchMethod === 'Fingerprint'
        ? 'ফিঙ্গারপ্রিন্ট'
        : 'হাজিরা সাবমিট';
    const statusBn =
      data.status === 'present'
        ? 'উপস্থিত'
        : data.status === 'late'
        ? 'বিলম্বে উপস্থিত'
        : data.status === 'leave'
        ? 'ছুটি'
        : 'অনুপস্থিত';

    if (data.person_type === 'student' && matchedStudent) {
      const student = matchedStudent;
      const studentClass =
        classes.find((c) => c.id === student.class_id)?.name_bn || classes[0]?.name_bn || '১ম শ্রেণি';
      const inTimeDisplay =
        data.in_time ||
        new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      const instTypeWord = isMadrasa ? 'মাদ্রাসায়' : 'প্রতিষ্ঠানে';
      const instPossessiveWord = isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের';

      addPortalNotification({
        target_portal: 'student_guardian',
        recipient_id: student.student_id,
        recipient_name: student.name_bn,
        recipient_mobile: student.guardian_mobile || student.mobile,
        title:
          data.status === 'present'
            ? `হাজিরা নিশ্চিত: ${methodBn} সফল`
            : data.status === 'late'
            ? `বিলম্বিত হাজিরা: ${methodBn}`
            : data.status === 'leave'
            ? `ছুটির আবেদন গৃহীত`
            : `অনুপস্থিতি সতর্কতা`,
        message:
          data.status === 'present' || data.status === 'late'
            ? `মুহতারাম অভিভাবক, আপনার সন্তান ${student.name_bn} (রোল: ${student.roll_no}, শ্রেণি: ${studentClass}) আজ ${data.date} তারিখে সকাল ${inTimeDisplay}-এ ${instTypeWord} উপস্থিত হয়েছে (${methodBn})।`
            : `মুহতারাম অভিভাবক, আপনার সন্তান ${student.name_bn} (রোল: ${student.roll_no}, শ্রেণি: ${studentClass}) আজ ${data.date} তারিখে ${instPossessiveWord} ক্লাসে অনুপস্থিত হিসেবে চিহ্নিত হয়েছে।`,
        type: data.status === 'absent' ? 'attendance_absent' : 'attendance_punch',
        meta: {
          person_type: 'student',
          status: data.status,
          method: punchMethod as any,
          in_time: inTimeDisplay,
          date: data.date,
          roll_no: student.roll_no,
          class_name: studentClass,
          device_name: data.remarks || 'মেইন গেট ZKTeco বায়োমেট্রিক টার্মিনাল',
        },
      });

      addPortalNotification({
        target_portal: 'admin',
        recipient_id: student.student_id,
        recipient_name: student.name_bn,
        title: `শিক্ষার্থী হাজিরা: ${student.name_bn} (${statusBn})`,
        message: `${student.name_bn} (রোল: ${student.roll_no}, ${studentClass}) - ${statusBn} (${methodBn}, সময়: ${inTimeDisplay})`,
        type: 'attendance_punch',
        meta: {
          person_type: 'student',
          status: data.status,
          in_time: inTimeDisplay,
          date: data.date,
          roll_no: student.roll_no,
          class_name: studentClass,
        },
      });

      const studentPhone = (student.guardian_mobile || student.mobile || '').trim();
      if (data.status === 'absent' && studentPhone) {
        sendSMSNotification(
          studentPhone,
          student.name_bn,
          'Attendance',
          `আসসালামু আলাইকুম, আপনার সন্তান ${student.name_bn} (রোল: ${student.roll_no}) আজ ${instTypeWord} অনুপস্থিত। জরুরি প্রয়োজনে যোগাযোগ করুন: ${institution.phone || ''}।`
        );
      } else if (isPunch && studentPhone) {
        sendSMSNotification(
          studentPhone,
          student.name_bn,
          'Attendance',
          `আসসালামু আলাইকুম, আপনার সন্তান ${student.name_bn} আজ সকাল ${inTimeDisplay}-এ ${instTypeWord} উপস্থিত হয়েছে ও ডিজিটাল হাজিরা গৃহীত হয়েছে।`
        );
      }
    } else if (data.person_type === 'teacher' && matchedTeacher) {
      const teacher = matchedTeacher;
      const inTimeDisplay =
        data.in_time ||
        new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      addPortalNotification({
        target_portal: 'teacher',
        recipient_id: teacher.teacher_id,
        recipient_name: teacher.name_bn,
        recipient_mobile: teacher.mobile,
        title: `শিক্ষক ডিজিটাল হাজিরা (${statusBn})`,
        message: `${isMadrasa ? 'মুহতারাম উস্তাদ' : 'সম্মানিত শিক্ষক'} ${teacher.name_bn}, আপনার ডিজিটাল হাজিরা (${methodBn}) সফলভাবে রেকর্ড হয়েছে। সময়: ${inTimeDisplay}।`,
        type: 'attendance_punch',
        meta: {
          person_type: 'teacher',
          status: data.status,
          method: punchMethod as any,
          in_time: inTimeDisplay,
          date: data.date,
          device_name: data.remarks || 'শিক্ষক মিলনায়তন বায়োমেট্রিক রিডার',
        },
      });
    }

    return { ok: true, savedCount: 1 };
  };

  const recordAttendance = (
    record: Omit<AttendanceRecord, 'id' | 'sms_sent'>,
    options?: AttendanceSaveOptions
  ) => {
    return markAttendance(record, options);
  };

  const recordAttendanceBatch = async (
    date: string,
    records: {
      person_id: string;
      person_type: 'student' | 'teacher' | 'staff';
      status: AttendanceRecord['status'];
      class_id?: string;
      section?: string;
      in_time?: string;
      remarks?: string;
    }[],
    options?: AttendanceSaveOptions
  ): Promise<AttendanceSaveResult> => {
    const isOffline = typeof window !== 'undefined' ? !navigator.onLine : false;
    const targetInst = currentInstId || 'inst-001';
    if (!checkTenantAccess(targetInst, 'হাজিরা সংরক্ষণ')) {
      return { ok: false, error: 'প্রতিষ্ঠান অ্যাক্সেস অনুমোদিত নয়।' };
    }
    if (!Array.isArray(records) || records.length === 0) {
      showToast('হাজিরা সংরক্ষণের জন্য কোনো সদস্য পাওয়া যায়নি।', 'warning');
      return { ok: false, error: 'কোনো সদস্য পাওয়া যায়নি।' };
    }

    const batchRecords: AttendanceRecord[] = records.map((record, idx) => ({
      id: `att-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 7)}-${record.person_id}`,
      institution_id: targetInst,
      date,
      person_id: record.person_id,
      person_type: record.person_type,
      status: record.status,
      class_id: record.class_id,
      section: record.section,
      in_time: record.in_time,
      remarks: record.remarks,
      sms_sent: false,
      offline_logged: isOffline,
      synced_at: isOffline ? undefined : new Date().toISOString(),
    }));

    if (isOffline) {
      mergeRecordsIntoState(batchRecords, targetInst);
      const queueItem: OfflineSyncQueueItem = {
        id: `q-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        entity_type: 'attendance',
        action: 'CREATE',
        summary_bn: `ব্যাচ হাজিরা (${batchRecords.length} জন) - ${date}`,
        payload: options?.backdate_override
          ? {
              records: batchRecords,
              backdate_override: true,
              override_reason: options.override_reason || '',
            }
          : batchRecords,
        created_at: new Date().toISOString(),
        synced: false,
        retry_count: 0,
      };
      setOfflineSyncQueue((prev) => [queueItem, ...prev]);
      showToast(`অফলাইন মোডে ${records.length} জনের হাজিরা ডিভাইসে সেভ করা হয়েছে। ইন্টারনেট পেলে সিঙ্ক হবে।`, 'info');
      return { ok: true, offline: true, savedCount: batchRecords.length };
    }

    try {
      const res = await fetchWithAuthRetry(
        '/api/attendance/bulk',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            records: batchRecords,
            backdate_override: Boolean(options?.backdate_override),
            override_reason: options?.override_reason || '',
          }),
        },
        targetInst
      );
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        const errMsg = json?.error || 'সার্ভারে হাজিরা সংরক্ষণ করা যায়নি।';
        showToast(errMsg, 'error');
        return {
          ok: false,
          error: errMsg,
          requiresOverride: Boolean(json?.requires_backdate_override),
        };
      }

      mergeRecordsIntoState(batchRecords, targetInst);

      // Emit real-time portal notifications for absent students and admin submission summary
      const absentStudentRecs = batchRecords.filter(
        (r) => r.person_type === 'student' && r.status === 'absent'
      );
      const instPossessiveWord = isMadrasa ? 'মাদ্রাসার' : 'প্রতিষ্ঠানের';
      absentStudentRecs.slice(0, 50).forEach((rec) => {
        const std = students.find(
          (s) =>
            (s.institution_id || 'inst-001') === targetInst &&
            (s.id === rec.person_id || s.student_id === rec.person_id)
        );
        if (!std) return;
        const stdClass = classes.find((c) => c.id === (rec.class_id || std.class_id))?.name_bn || 'নির্ধারিত শ্রেণি';
        addPortalNotification({
          target_portal: 'student_guardian',
          recipient_id: std.student_id,
          recipient_name: std.name_bn,
          recipient_mobile: std.guardian_mobile || std.mobile,
          title: 'অনুপস্থিতি সতর্কতা',
          message: `মুহতারাম অভিভাবক, আপনার সন্তান ${std.name_bn} (রোল: ${std.roll_no}, শ্রেণি: ${stdClass}) ${date} তারিখে ${instPossessiveWord} ক্লাসে অনুপস্থিত হিসেবে চিহ্নিত হয়েছে।`,
          type: 'attendance_absent',
          meta: {
            person_type: 'student',
            status: 'absent',
            method: 'Manual Submission',
            date,
            roll_no: std.roll_no,
            class_name: stdClass,
          },
        });
      });

      const presentTotal = batchRecords.filter((r) => r.status === 'present' || r.status === 'late').length;
      const absentTotal = batchRecords.filter((r) => r.status === 'absent').length;
      addPortalNotification({
        target_portal: 'admin',
        title: `হাজিরা সাবমিট সম্পন্ন (${date})`,
        message: `মোট ${batchRecords.length} জনের হাজিরা সংরক্ষিত হয়েছে — উপস্থিত: ${presentTotal}, অনুপস্থিত: ${absentTotal}।`,
        type: 'attendance_submission',
        meta: {
          method: 'Manual Submission',
          date,
        },
      });

      showToast(
        options?.backdate_override
          ? `${records.length} জনের পুরোনো তারিখের হাজিরা অ্যাডমিন ওভাররাইডসহ সফলভাবে সংরক্ষিত হয়েছে।`
          : `${records.length} জনের হাজিরা সফলভাবে সার্ভারে সংরক্ষিত হয়েছে।`,
        'success'
      );
      return { ok: true, savedCount: batchRecords.length };
    } catch {
      const errMsg = 'সার্ভারের সাথে সংযোগ বিচ্ছিন্ন থাকায় হাজিরা সংরক্ষণ হয়নি।';
      showToast(errMsg, 'error');
      return { ok: false, error: errMsg };
    }
  };

  const bulkMarkAttendance = async (
    classId: string,
    date: string,
    status: 'present' | 'absent',
    options?: AttendanceSaveOptions
  ) => {
    const classStudents = tenantStudents.filter(
      (s) => s.class_id === classId && s.status !== 'transferred'
    );
    if (classStudents.length === 0) {
      showToast('এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।', 'warning');
      return { ok: false, error: 'এই শ্রেণিতে কোনো সক্রিয় শিক্ষার্থী নেই।' };
    }
    return recordAttendanceBatch(
      date,
      classStudents.map((std) => ({
        person_id: std.student_id || std.id,
        person_type: 'student',
        class_id: classId,
        section: std.section_id,
        status,
        in_time: status === 'present' ? '08:00 AM' : undefined,
      })),
      options
    );
  };

  return {
    attendanceRecords,
    setAttendanceRecords,
    markAttendance,
    recordAttendance,
    recordAttendanceBatch,
    bulkMarkAttendance,
    fetchMonthlyAttendance,
  };
}
