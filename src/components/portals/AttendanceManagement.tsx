import React, { useState } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { fetchWithAuthRetry, safeStorage } from '../../utils/safeStorage';
import {
  hasStudentAttendanceAuthority,
  hasStaffAttendanceAuthority,
  hasStaffAttendanceViewAuthority,
  hasAttendanceBackdateOverrideAuthority,
} from '../../utils/deletePermissions';
import { AttendanceStatus, Teacher, Staff, Student } from '../../types';
import {
  Bell,
  Briefcase,
  Calendar,
  CalendarCheck2,
  CheckCircle2,
  Fingerprint,
  GraduationCap,
  Save,
  Send,
  Users,
} from 'lucide-react';
import {
  ATTENDANCE_BACKDATE_LOCK_DAYS,
  BiometricDevice,
  buildInitialAttendanceMap,
  buildMonthlyReportData,
  DEFAULT_BIOMETRIC_DEVICES,
  diffCalendarDaysClient,
  getTodayBangladeshISOClient,
  LivePunchFeedback,
} from './attendance-management/attendanceHelpers';
import { AttendanceBiometricTab } from './attendance-management/AttendanceBiometricTab';
import { AttendanceMonthlyReportTab } from './attendance-management/AttendanceMonthlyReportTab';
import { AttendanceDailyMarkingTab } from './attendance-management/AttendanceDailyMarkingTab';

export const AttendanceManagement: React.FC = () => {
  const {
    dispatchServerSMSBatch,
    showToast,
    playBiometricBeep,
    portalNotifications,
    institution,
    activeInstitutionId,
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
  } = useERP();
  const {
    students,
    teachers,
    staffList,
    classes,
    attendanceRecords,
    recordAttendanceBatch,
    markAttendance,
    fetchMonthlyAttendance,
  } = useAcademic();

  const actorCtx = React.useMemo(
    () => ({
      currentUserDetails,
      currentUserRole,
      currentUserRoles,
      activeInstitutionId,
    }),
    [currentUserDetails, currentUserRole, currentUserRoles, activeInstitutionId]
  );

  const canMarkStudentAttendance = React.useMemo(() => hasStudentAttendanceAuthority(actorCtx), [actorCtx]);
  const canManageStaffAttendance = React.useMemo(() => hasStaffAttendanceAuthority(actorCtx), [actorCtx]);
  const canViewStaffAttendance = React.useMemo(() => hasStaffAttendanceViewAuthority(actorCtx), [actorCtx]);
  const canOverrideBackdate = React.useMemo(() => hasAttendanceBackdateOverrideAuthority(actorCtx), [actorCtx]);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingMonth, setIsLoadingMonth] = useState(false);
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState(true);
  const [lastSyncTime, setLastSyncTime] = useState('Just now');

  const [selectedPunchType, setSelectedPunchType] = useState<'student' | 'teacher'>('student');
  const [selectedPersonForPunch, setSelectedPersonForPunch] = useState<string>('');
  const [punchSearchTerm, setPunchSearchTerm] = useState('');
  const [isPunchingAnimation, setIsPunchingAnimation] = useState(false);
  const [livePunchFeedback, setLivePunchFeedback] = useState<LivePunchFeedback | null>(null);

  const currentInstId = activeInstitutionId || institution.id || 'inst-001';
  const deviceStorageKey = `cdhnms_biometric_devices_${currentInstId}`;

  const [activeTab, setActiveTab] = useState<'students' | 'teachers' | 'staff' | 'reports' | 'biometric'>('students');
  const [devices, setDevices] = useState<BiometricDevice[]>(() => {
    try {
      const saved = safeStorage.getItem(deviceStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return DEFAULT_BIOMETRIC_DEVICES;
  });
  const [loadedDeviceKey, setLoadedDeviceKey] = useState<string>(deviceStorageKey);

  // Enforce tab access if user role does not allow teacher/staff/biometric management
  React.useEffect(() => {
    if (!canManageStaffAttendance && (activeTab === 'teachers' || activeTab === 'staff' || activeTab === 'biometric')) {
      setActiveTab('students');
    }
  }, [canManageStaffAttendance, activeTab]);

  const bioHydratedRef = React.useRef(false);

  React.useEffect(() => {
    bioHydratedRef.current = false;
    let initialLocal: BiometricDevice[] = [];
    try {
      const saved = safeStorage.getItem(deviceStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) initialLocal = parsed;
      }
    } catch {}
    setDevices(initialLocal);
    setLoadedDeviceKey(deviceStorageKey);

    let cancelled = false;
    fetchWithAuthRetry('/api/settings/modules-ops', { method: 'GET' }, currentInstId)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.success) return;
        const remoteDevices = json?.data?.futureModulesOps?.biometricDevices;
        if (Array.isArray(remoteDevices)) {
          setDevices(remoteDevices);
          try {
            safeStorage.setItem(deviceStorageKey, JSON.stringify(remoteDevices));
          } catch {}
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [deviceStorageKey, currentInstId]);

  React.useEffect(() => {
    if (loadedDeviceKey !== deviceStorageKey) return;
    try {
      safeStorage.setItem(deviceStorageKey, JSON.stringify(devices));
    } catch {}
    if (!bioHydratedRef.current) {
      bioHydratedRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchWithAuthRetry(
        '/api/settings/modules-ops',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ futureModulesOps: { biometricDevices: devices } }),
        },
        currentInstId
      ).catch(() => {});
    }, 500);
    return () => clearTimeout(timer);
  }, [devices, deviceStorageKey, loadedDeviceKey, currentInstId]);

  const todayBD = getTodayBangladeshISOClient();
  const maxMonthBD = todayBD.slice(0, 7);

  const [showAddDevice, setShowAddDevice] = useState(false);
  const [newDeviceName, setNewDeviceName] = useState('');
  const [newDeviceIp, setNewDeviceIp] = useState('');
  const [newDevicePort, setNewDevicePort] = useState('4370');
  const [selectedClassId, setSelectedClassId] = useState(classes[0]?.id || '');
  const [selectedDate, setSelectedDate] = useState(todayBD);
  const [overrideUnlocked, setOverrideUnlocked] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [attendanceSearchQuery, setAttendanceSearchQuery] = useState('');
  const [attPage, setAttPage] = useState(1);
  const [attPageSize, setAttPageSize] = useState<25 | 50 | 100>(25);

  const daysOld = diffCalendarDaysClient(selectedDate, todayBD);
  const isDateLocked = daysOld > ATTENDANCE_BACKDATE_LOCK_DAYS;
  const canWriteCurrentTab = activeTab === 'students' ? canMarkStudentAttendance : canManageStaffAttendance;
  const isReadOnlyMarking = !canWriteCurrentTab || (isDateLocked && !(canOverrideBackdate && overrideUnlocked));

  React.useEffect(() => {
    setOverrideUnlocked(false);
    setOverrideReason('');
    setAttPage(1);
  }, [selectedDate, activeTab]);

  React.useEffect(() => {
    if (classes.length > 0 && !classes.some((c) => c.id === selectedClassId)) {
      setSelectedClassId(classes[0].id);
    }
  }, [classes, selectedClassId]);

  const activeStudents = React.useMemo(
    () => students.filter((s) => s.status !== 'transferred'),
    [students]
  );
  const activeTeachers = React.useMemo(
    () => teachers.filter((t) => t.status !== 'inactive' && t.status !== 'resigned'),
    [teachers]
  );
  const activeStaff = React.useMemo(
    () => staffList.filter((st) => st.status !== 'inactive' && st.status !== 'resigned'),
    [staffList]
  );

  let peopleList: Array<Student | Teacher | Staff> = [];
  let personType: 'student' | 'teacher' | 'staff' = 'student';

  if (activeTab === 'students') {
    peopleList = activeStudents.filter((s) => s.class_id === selectedClassId);
    personType = 'student';
  } else if (activeTab === 'teachers') {
    peopleList = activeTeachers;
    personType = 'teacher';
  } else if (activeTab === 'staff') {
    peopleList = activeStaff;
    personType = 'staff';
  }

  const [reportMonth, setReportMonth] = useState(maxMonthBD);
  const [reportType, setReportType] = useState<'student' | 'teacher' | 'staff'>('student');

  React.useEffect(() => {
    if (!canViewStaffAttendance && reportType !== 'student') {
      setReportType('student');
    }
  }, [canViewStaffAttendance, reportType]);

  const loadedMonthsRef = React.useRef<Set<string>>(new Set());

  const loadMonthFromServer = React.useCallback(
    async (month: string): Promise<boolean> => {
      if (!fetchMonthlyAttendance || !/^\d{4}-\d{2}$/.test(month)) return false;
      if (typeof window !== 'undefined' && !navigator.onLine) return false;
      setIsLoadingMonth(true);
      try {
        const rows = await fetchMonthlyAttendance(month);
        if (Array.isArray(rows)) {
          loadedMonthsRef.current.add(`${currentInstId}:${month}`);
          return true;
        }
        return false;
      } finally {
        setIsLoadingMonth(false);
      }
    },
    [fetchMonthlyAttendance, currentInstId]
  );

  React.useEffect(() => {
    if (activeTab === 'reports') {
      void loadMonthFromServer(reportMonth);
    }
  }, [activeTab, reportMonth, loadMonthFromServer]);

  React.useEffect(() => {
    if (activeTab === 'students' || activeTab === 'teachers' || activeTab === 'staff') {
      const targetMonth = String(selectedDate || '').slice(0, 7);
      const cacheKey = `${currentInstId}:${targetMonth}`;
      if (/^\d{4}-\d{2}$/.test(targetMonth) && !loadedMonthsRef.current.has(cacheKey)) {
        void loadMonthFromServer(targetMonth);
      }
    }
  }, [activeTab, selectedDate, currentInstId, loadMonthFromServer]);

  const effectiveReportType = canViewStaffAttendance ? reportType : 'student';
  const reportData =
    activeTab === 'reports'
      ? buildMonthlyReportData(
          effectiveReportType,
          selectedClassId,
          reportMonth,
          students,
          teachers,
          staffList,
          attendanceRecords
        )
      : [];

  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceStatus>>(() =>
    buildInitialAttendanceMap(peopleList, personType, attendanceRecords, selectedDate)
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const hasUnsavedChangesRef = React.useRef(false);
  const viewKey = `${currentInstId}|${activeTab}|${selectedClassId}|${selectedDate}|${activeStudents.length}|${activeTeachers.length}|${activeStaff.length}`;
  const lastViewKeyRef = React.useRef<string>(viewKey);
  const punchTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    return () => {
      if (punchTimerRef.current) clearTimeout(punchTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    const viewChanged = lastViewKeyRef.current !== viewKey;
    if (viewChanged) {
      lastViewKeyRef.current = viewKey;
      hasUnsavedChangesRef.current = false;
      setHasUnsavedChanges(false);
      setAttendanceMap(buildInitialAttendanceMap(peopleList, personType, attendanceRecords, selectedDate));
      return;
    }
    if (!hasUnsavedChangesRef.current) {
      setAttendanceMap(buildInitialAttendanceMap(peopleList, personType, attendanceRecords, selectedDate));
    }
  }, [viewKey, attendanceRecords]);

  const handleDevicePunch = async (
    person: any,
    type: 'student' | 'teacher' | 'staff',
    method: 'Card' | 'Fingerprint'
  ) => {
    if (!canManageStaffAttendance) {
      showToast('বায়োমেট্রিক ডিভাইস পাঞ্চ কেবল অ্যাডমিন, অধ্যক্ষ ও অফিস স্টাফের জন্য অনুমোদিত।', 'error');
      return;
    }
    setIsPunchingAnimation(true);

    const currentTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    const today = getTodayBangladeshISOClient();
    const methodName = method === 'Card' ? 'Card Punch' : 'Fingerprint';
    const methodNameBn = method === 'Card' ? 'স্মার্ট RFID কার্ড পাঞ্চ' : 'বায়োমেট্রিক ফিঙ্গারপ্রিন্ট';
    const targetPortalName = type === 'student' ? 'শিক্ষার্থী ও অভিভাবক পোর্টাল' : 'শিক্ষক পোর্টাল';
    const targetPersonId =
      type === 'student' ? person.student_id || person.id : person.teacher_id || person.staff_id || person.id;

    const result = await markAttendance({
      institution_id: activeInstitutionId || institution.id || 'inst-001',
      date: today,
      person_id: targetPersonId,
      person_type: type,
      status: 'present',
      class_id: type === 'student' ? person.class_id : undefined,
      section: type === 'student' ? person.section_id : undefined,
      in_time: currentTime,
      remarks: `${methodName} (মেইন গেট ZKTeco ডিভাইস)`,
    });

    if (result && result.ok === false) {
      setIsPunchingAnimation(false);
      return;
    }

    playBiometricBeep('success');
    const studentClass =
      type === 'student'
        ? classes.find((c) => c.id === person.class_id)?.name_bn || classes[0]?.name_bn || 'প্রযোজ্য শ্রেণি'
        : person.designation || 'শিক্ষক';

    setLivePunchFeedback({
      personName: person.name_bn,
      roleOrRoll: type === 'student' ? `রোল: ${person.roll_no} (${studentClass})` : studentClass,
      time: currentTime,
      method: methodNameBn,
      targetPortal: targetPortalName,
      avatar: person.photo_url,
    });

    showToast(
      `🔔 [হাজিরা নিশ্চিত] ${person.name_bn} এর ${methodNameBn} সফলভাবে সংরক্ষিত হয়েছে ও ${targetPortalName}-এ নোটিফিকেশন পাঠানো হয়েছে।`,
      'success'
    );

    if (isAutoSyncEnabled) {
      const syncStamp = new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
      setLastSyncTime(syncStamp);
      setDevices((prev) => prev.map((d) => ({ ...d, lastSync: syncStamp })));
    }

    if (punchTimerRef.current) clearTimeout(punchTimerRef.current);
    punchTimerRef.current = setTimeout(() => {
      setIsPunchingAnimation(false);
    }, 1200);
  };

  const handleStatusChange = (id: string, status: AttendanceStatus) => {
    if (isReadOnlyMarking) return;
    setAttendanceMap((prev) => ({ ...prev, [id]: status }));
    hasUnsavedChangesRef.current = true;
    setHasUnsavedChanges(true);
  };

  const handleMarkAll = (status: AttendanceStatus) => {
    if (peopleList.length === 0 || isReadOnlyMarking) return;
    const updated: Record<string, AttendanceStatus> = {};
    peopleList.forEach((p) => {
      updated[p.id] = status;
    });
    setAttendanceMap(updated);
    hasUnsavedChangesRef.current = true;
    setHasUnsavedChanges(true);
  };

  const handleSaveAttendance = async () => {
    if (isSaving || isLoadingMonth) return;
    if (!canWriteCurrentTab) {
      showToast('এই শ্রেণির বা বিভাগের হাজিরা সংরক্ষণের অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (selectedDate > todayBD) {
      showToast(`ভবিষ্যৎ তারিখে (${selectedDate}) হাজিরা সংরক্ষণ করা যাবে না।`, 'error');
      return;
    }
    if (isDateLocked) {
      if (!canOverrideBackdate) {
        showToast('৭ দিনের বেশি পুরোনো তারিখের হাজিরা লক করা আছে। কেবল অ্যাডমিন বা অধ্যক্ষ সংশোধন করতে পারবেন।', 'error');
        return;
      }
      if (!overrideUnlocked || overrideReason.trim().length < 5) {
        showToast('৭ দিনের বেশি পুরোনো তারিখ সংশোধনের জন্য অ্যাডমিন ওভাররাইড আনলক করে কমপক্ষে ৫ অক্ষরের কারণ লিখুন।', 'warning');
        return;
      }
    }
    if (peopleList.length === 0) {
      showToast('হাজিরা সংরক্ষণের জন্য এই তালিকায় কোনো সদস্য পাওয়া যায়নি।', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const items = peopleList.map((p: any) => {
        const pId =
          personType === 'student'
            ? p.student_id || p.id
            : personType === 'teacher'
            ? p.teacher_id || p.id
            : p.employee_id || p.staff_id || p.id;
        return {
          person_id: pId,
          person_type: personType,
          class_id: personType === 'student' ? p.class_id : undefined,
          section: personType === 'student' ? p.section_id : undefined,
          status: attendanceMap[p.id] || 'present',
          remarks: isDateLocked
            ? `অ্যাডমিন ওভাররাইড: ${overrideReason.trim()}`
            : 'হাজিরা সাবমিট (ম্যানুয়াল সাবমিশন)',
        };
      });

      const res = await recordAttendanceBatch(selectedDate, items, {
        backdate_override: isDateLocked && overrideUnlocked,
        override_reason: isDateLocked ? overrideReason.trim() : undefined,
      });

      if (!res || res.ok !== false) {
        hasUnsavedChangesRef.current = false;
        setHasUnsavedChanges(false);
        playBiometricBeep('success');
        if (isDateLocked) {
          setOverrideUnlocked(false);
          setOverrideReason('');
        }
      }
    } finally {
      setIsSaving(false);
    }
  };

  const total = peopleList.length;
  const presentCount = peopleList.filter((p) => (attendanceMap[p.id] || 'present') === 'present').length;
  const absentCount = peopleList.filter((p) => attendanceMap[p.id] === 'absent').length;
  const lateCount = peopleList.filter((p) => attendanceMap[p.id] === 'late').length;
  const leaveCount = peopleList.filter((p) => attendanceMap[p.id] === 'leave').length;
  const percentage = total > 0 ? Math.round((presentCount / total) * 100) : 0;

  const isMadrasa =
    !institution.category ||
    [
      'Qaumi_Madrasa',
      'Alia_Madrasa',
      'Noorani_Hafizia',
      'madrasa_nurani',
      'madrasa_qawmi',
      'madrasa_hifz',
      'islamic_academy',
    ].includes(institution.category);

  const handleSendAbsentSMS = async () => {
    if (!canWriteCurrentTab) {
      showToast('অনুপস্থিতি SMS পাঠানোর অনুমতি আপনার নেই।', 'error');
      return;
    }
    const absentPeople = peopleList.filter((p) => attendanceMap[p.id] === 'absent');
    if (absentPeople.length === 0) {
      showToast('নির্বাচিত তারিখে কোনো অনুপস্থিত ব্যক্তি নেই।', 'info');
      return;
    }

    const hasUnsavedAbsent =
      hasUnsavedChanges ||
      absentPeople.some((p: any) => {
        const candidateIds =
          personType === 'student'
            ? [p.student_id, p.id].filter(Boolean)
            : personType === 'teacher'
            ? [p.teacher_id, p.id].filter(Boolean)
            : [p.employee_id, p.staff_id, p.id].filter(Boolean);
        return !attendanceRecords.some(
          (r) =>
            r.date === selectedDate &&
            (!r.person_type || r.person_type === personType) &&
            candidateIds.includes(r.person_id) &&
            r.status === 'absent'
        );
      });
    if (hasUnsavedAbsent) {
      showToast('অনুপস্থিতি SMS পাঠানোর আগে অনুগ্রহ করে "হাজিরা সংরক্ষণ করুন" বাটনে ক্লিক করে হাজিরা সেভ করুন।', 'warning');
      return;
    }

    const datePhrase = selectedDate === todayBD ? 'আজ' : `${selectedDate} তারিখে`;
    const greeting = isMadrasa ? 'আসসালামু আলাইকুম' : 'শুভেচ্ছা জানবেন';
    let skippedCount = 0;
    const batchItems: Array<{ to: string; recipient_name: string; template_type: string; message: string }> = [];

    absentPeople.forEach((p: any) => {
      const phone = (personType === 'student' ? p.guardian_mobile || p.mobile : p.mobile || '').trim();
      if (!phone) {
        skippedCount++;
        return;
      }
      const message =
        personType === 'student'
          ? `${greeting}, আপনার সন্তান ${p.name_bn} (রোল: ${p.roll_no}) ${datePhrase} প্রতিষ্ঠানে অনুপস্থিত রয়েছে। - ${institution.name_bn}`
          : `${greeting}, ${p.name_bn}, আপনি ${datePhrase} প্রতিষ্ঠানে অনুপস্থিত হিসেবে চিহ্নিত হয়েছেন। - ${institution.name_bn} কর্তৃপক্ষ`;
      batchItems.push({
        to: phone,
        recipient_name: p.name_bn,
        template_type: 'Attendance',
        message,
      });
    });

    if (batchItems.length === 0) {
      showToast('অনুপস্থিত সদস্যদের কোনো বৈধ মোবাইল নম্বর পাওয়া যায়নি।', 'warning');
      return;
    }

    const res = await dispatchServerSMSBatch({ items: batchItems });
    if (res.success) {
      const skipSuffix = skippedCount > 0 ? ` (${skippedCount} জনের নম্বর না থাকায় বাদ পড়েছে)` : '';
      showToast(
        `${res.sent_count} জনকে সফলভাবে SMS পাঠানো হয়েছে${res.failed_count > 0 ? ` (${res.failed_count} টি ব্যর্থ)` : ''}${skipSuffix}।`,
        res.failed_count > 0 ? 'warning' : 'success'
      );
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-800 to-emerald-900 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row justify-between items-start md:items-center gap-4 print:hidden">
        <div className="flex items-center gap-4">
          <div className="p-3 bg-white/10 rounded-xl">
            <CalendarCheck2 className="w-8 h-8 text-emerald-200" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">দৈনিক উপস্থিতি (Attendance)</h1>
            <p className="text-emerald-200 text-sm mt-1">
              শিক্ষার্থী, শিক্ষক ও স্টাফদের সুরক্ষিত ডিজিটাল হাজিরা, তারিখ লক ও মাসিক রিপোর্ট পরিচালনা করুন
            </p>
          </div>
        </div>
        {activeTab !== 'reports' && activeTab !== 'biometric' && (
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!canWriteCurrentTab}
              onClick={handleSendAbsentSMS}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              <span>SMS পাঠান</span>
            </button>
            <button
              type="button"
              disabled={isSaving || isLoadingMonth || isReadOnlyMarking}
              onClick={handleSaveAttendance}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 border border-emerald-500 text-white flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'সংরক্ষণ হচ্ছে...'
                  : isLoadingMonth
                  ? 'ডাটা লোড হচ্ছে...'
                  : isDateLocked && canOverrideBackdate && overrideUnlocked
                  ? 'ওভাররাইড সংরক্ষণ করুন'
                  : 'হাজিরা সংরক্ষণ করুন'}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Live Punch Alert Banner */}
      {livePunchFeedback && (
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white p-4 rounded-2xl shadow-xl border border-emerald-400 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in slide-in-from-top duration-300 print:hidden">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 shadow-inner">
              <Bell className="w-6 h-6 text-white animate-bounce" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-white/25 text-xs font-black font-mono tracking-wider">
                  {livePunchFeedback.method}
                </span>
                <span className="text-emerald-100 text-xs font-semibold">সময়: {livePunchFeedback.time}</span>
              </div>
              <h4 className="text-base font-extrabold mt-0.5">
                {livePunchFeedback.personName} ({livePunchFeedback.roleOrRoll})
              </h4>
              <p className="text-xs text-emerald-100 mt-0.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 bg-emerald-950/40 px-2 py-0.5 rounded-full text-emerald-200 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                  {livePunchFeedback.targetPortal}-এ তাৎক্ষণিক পোর্টাল ও ডিভাইস নোটিফিকেশন প্রেরিত
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLivePunchFeedback(null)}
            className="px-3.5 py-1.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold shrink-0 transition-colors self-end sm:self-center cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      )}

      {/* Role-Scoped Tabs */}
      <div className="flex items-center p-1 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 w-full sm:w-fit max-w-full overflow-x-auto no-scrollbar shadow-sm gap-1 print:hidden">
        <button
          type="button"
          onClick={() => setActiveTab('students')}
          className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            activeTab === 'students'
              ? 'bg-emerald-700 text-white shadow-md'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <GraduationCap size={16} className="shrink-0" /> শিক্ষার্থী হাজিরা
        </button>
        {canManageStaffAttendance && (
          <button
            type="button"
            onClick={() => setActiveTab('teachers')}
            className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'teachers'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Users size={16} className="shrink-0" /> শিক্ষক হাজিরা
          </button>
        )}
        {canManageStaffAttendance && (
          <button
            type="button"
            onClick={() => setActiveTab('staff')}
            className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'staff'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Briefcase size={16} className="shrink-0" /> স্টাফ হাজিরা
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
            activeTab === 'reports'
              ? 'bg-emerald-700 text-white shadow-md'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
          }`}
        >
          <Calendar size={16} className="shrink-0" /> মাসিক রিপোর্ট
        </button>
        {canManageStaffAttendance && (
          <button
            type="button"
            onClick={() => setActiveTab('biometric')}
            className={`px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              activeTab === 'biometric'
                ? 'bg-emerald-700 text-white shadow-md'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
            }`}
          >
            <Fingerprint size={16} className="shrink-0" /> বায়োমেট্রিক ও কার্ড পাঞ্চ
          </button>
        )}
      </div>

      {activeTab === 'biometric' && canManageStaffAttendance ? (
        <AttendanceBiometricTab
          institution={institution}
          students={activeStudents}
          teachers={activeTeachers}
          classes={classes}
          portalNotifications={portalNotifications}
          devices={devices}
          setDevices={setDevices}
          isSyncing={isSyncing}
          setIsSyncing={setIsSyncing}
          isAutoSyncEnabled={isAutoSyncEnabled}
          setIsAutoSyncEnabled={setIsAutoSyncEnabled}
          lastSyncTime={lastSyncTime}
          showAddDevice={showAddDevice}
          setShowAddDevice={setShowAddDevice}
          newDeviceName={newDeviceName}
          setNewDeviceName={setNewDeviceName}
          newDeviceIp={newDeviceIp}
          setNewDeviceIp={setNewDeviceIp}
          newDevicePort={newDevicePort}
          setNewDevicePort={setNewDevicePort}
          selectedPunchType={selectedPunchType}
          setSelectedPunchType={setSelectedPunchType}
          selectedPersonForPunch={selectedPersonForPunch}
          setSelectedPersonForPunch={setSelectedPersonForPunch}
          punchSearchTerm={punchSearchTerm}
          setPunchSearchTerm={setPunchSearchTerm}
          isPunchingAnimation={isPunchingAnimation}
          onDevicePunch={handleDevicePunch}
          onServerSync={() => loadMonthFromServer(maxMonthBD)}
          playBiometricBeep={playBiometricBeep}
          showToast={showToast}
        />
      ) : activeTab === 'reports' ? (
        <AttendanceMonthlyReportTab
          institution={institution}
          classes={classes}
          reportType={effectiveReportType}
          setReportType={setReportType}
          canViewStaffAttendance={canViewStaffAttendance}
          selectedClassId={selectedClassId}
          setSelectedClassId={setSelectedClassId}
          reportMonth={reportMonth}
          setReportMonth={setReportMonth}
          maxMonth={maxMonthBD}
          isLoadingMonth={isLoadingMonth}
          onRefreshMonth={() => void loadMonthFromServer(reportMonth)}
          reportData={reportData}
          showToast={showToast}
        />
      ) : (
        <AttendanceDailyMarkingTab
          activeTab={activeTab === 'biometric' ? 'students' : activeTab}
          personType={personType}
          classes={classes}
          selectedClassId={selectedClassId}
          setSelectedClassId={setSelectedClassId}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          maxDate={todayBD}
          daysOld={daysOld}
          isDateLocked={isDateLocked}
          isReadOnly={isReadOnlyMarking}
          canOverrideBackdate={canOverrideBackdate}
          overrideUnlocked={overrideUnlocked}
          setOverrideUnlocked={setOverrideUnlocked}
          overrideReason={overrideReason}
          setOverrideReason={setOverrideReason}
          attendanceSearchQuery={attendanceSearchQuery}
          setAttendanceSearchQuery={setAttendanceSearchQuery}
          attPage={attPage}
          setAttPage={setAttPage}
          attPageSize={attPageSize}
          setAttPageSize={setAttPageSize}
          peopleList={peopleList}
          attendanceMap={attendanceMap}
          presentCount={presentCount}
          absentCount={absentCount}
          lateCount={lateCount}
          leaveCount={leaveCount}
          percentage={percentage}
          onMarkAll={handleMarkAll}
          onStatusChange={handleStatusChange}
        />
      )}
    </div>
  );
};
