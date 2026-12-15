import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { fetchWithAuthRetry, safeStorage } from '../../utils/safeStorage';
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Send,
  Printer,
  RefreshCw,
  UserX,
} from 'lucide-react';
import {
  ProxyAssignment,
  VacantClassItem,
  getRealAbsentTeacherIds,
  computeVacantClasses,
  checkTeacherBusyInPeriod,
  buildAutoAssignPlan,
} from './teacher-proxy/proxyEngineHelpers';
import { ProxyMatrixTab } from './teacher-proxy/ProxyMatrixTab';
import { ProxyAbsentTeachersTab } from './teacher-proxy/ProxyAbsentTeachersTab';
import { ProxyDutySheetTab } from './teacher-proxy/ProxyDutySheetTab';
import { CLIENT_EXAM_CONTROLLER_ROLES, hasAnyRole } from '../../utils/examRoleGuards';

export const TeacherProxyEnginePortal: React.FC = () => {
  const { institution, showToast, dispatchServerSMSBatch, currentUserRole, currentUserRoles } = useERP();
  const { teachers = [], routines = [], classes = [], subjects = [], attendanceRecords = [] } = useAcademic();
  const canManageProxy = useMemo(
    () => hasAnyRole(currentUserRole, currentUserRoles, [...CLIENT_EXAM_CONTROLLER_ROLES, 'academic_coordinator']),
    [currentUserRole, currentUserRoles]
  );
  const isMadrasa =
    !institution.category ||
    ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(
      institution.category
    );

  const printRef = useRef<HTMLDivElement>(null);
  const [selectedDay, setSelectedDay] = useState<string>(() => {
    const enDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const todayEn = enDays[new Date().getDay()];
    return todayEn === 'Friday' ? 'Saturday' : todayEn;
  });
  const [activeTab, setActiveTab] = useState<'proxy_matrix' | 'absent_list' | 'duty_sheet'>('proxy_matrix');

  const todayStr = new Date().toISOString().split('T')[0];

  const activeTeachers = useMemo(
    () => teachers.filter((t) => t.status !== 'inactive' && t.status !== 'resigned'),
    [teachers]
  );

  const [absentTeacherIds, setAbsentTeacherIds] = useState<string[]>(() =>
    getRealAbsentTeacherIds(activeTeachers, attendanceRecords, todayStr)
  );
  const [searchFilter, setSearchFilter] = useState<string>('');
  const [isAutoAssigning, setIsAutoAssigning] = useState<boolean>(false);
  const [isSendingAlerts, setIsSendingAlerts] = useState<boolean>(false);

  const currentInstId = institution.id || 'inst-001';
  const loadedWorkloadInstRef = useRef<string>(currentInstId);
  const autoAssignTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const alertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (autoAssignTimerRef.current) clearTimeout(autoAssignTimerRef.current);
      if (alertTimerRef.current) clearTimeout(alertTimerRef.current);
    };
  }, []);

  const [proxyWorkload, setProxyWorkload] = useState<{ [teacherId: string]: number }>(() =>
    safeStorage.getJSON(`cdhnms_proxy_workload_${currentInstId}`, {})
  );

  useEffect(() => {
    loadedWorkloadInstRef.current = '';
    const savedWorkload = safeStorage.getJSON<{ [teacherId: string]: number }>(
      `cdhnms_proxy_workload_${currentInstId}`,
      {}
    );
    setProxyWorkload(savedWorkload);
    loadedWorkloadInstRef.current = currentInstId;

    const realAbsentIds = getRealAbsentTeacherIds(activeTeachers, attendanceRecords, todayStr);
    setAbsentTeacherIds((prev) => {
      const valid = prev.filter((id) => activeTeachers.some((t) => t.id === id));
      if (valid.length > 0) return valid;
      return realAbsentIds;
    });
  }, [currentInstId, activeTeachers, attendanceRecords, todayStr]);

  const [assignments, setAssignments] = useState<ProxyAssignment[]>(() => {
    return safeStorage.getJSON(`cdhnms_proxy_assignments_${currentInstId}`, []);
  });

  const proxySyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const proxyHydratedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    proxyHydratedRef.current = false;
    setAssignments(safeStorage.getJSON(`cdhnms_proxy_assignments_${currentInstId}`, []));
    fetchWithAuthRetry('/api/settings/modules-ops', { method: 'GET' }, currentInstId)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled || !json?.success) return;
        const pData = json?.data?.proxyEngineData;
        if (!pData || typeof pData !== 'object') return;
        if (Array.isArray(pData.assignments)) setAssignments(pData.assignments);
        if (pData.workload && typeof pData.workload === 'object') setProxyWorkload(pData.workload);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) proxyHydratedRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [currentInstId]);

  useEffect(() => {
    if (loadedWorkloadInstRef.current !== currentInstId) return;
    safeStorage.setJSON(`cdhnms_proxy_workload_${currentInstId}`, proxyWorkload);
    safeStorage.setJSON(`cdhnms_proxy_assignments_${currentInstId}`, assignments);

    if (!proxyHydratedRef.current) return;
    if (proxySyncTimerRef.current) clearTimeout(proxySyncTimerRef.current);
    proxySyncTimerRef.current = setTimeout(() => {
      fetchWithAuthRetry(
        '/api/settings/modules-ops',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            proxyEngineData: {
              assignments: assignments.filter((a) => (a.institution_id || currentInstId) === currentInstId),
              workload: proxyWorkload,
            },
          }),
        },
        currentInstId
      ).catch(() => {});
    }, 600);
    return () => {
      if (proxySyncTimerRef.current) clearTimeout(proxySyncTimerRef.current);
    };
  }, [proxyWorkload, assignments, currentInstId]);

  const isCurrentTenantDayAssignment = (a: ProxyAssignment) => {
    const matchTenant = a.institution_id ? a.institution_id === currentInstId : currentInstId === 'inst-001';
    const matchDay = !a.day_of_week || a.day_of_week === selectedDay;
    return matchTenant && matchDay;
  };

  const tenantAssignments = useMemo(() => {
    return assignments.filter(isCurrentTenantDayAssignment);
  }, [assignments, currentInstId, selectedDay]);

  const activeTenantAbsentTeachers = useMemo(() => {
    return absentTeacherIds.filter((id) => activeTeachers.some((t) => t.id === id));
  }, [absentTeacherIds, activeTeachers]);

  const toggleTeacherAbsence = (teacherId: string) => {
    if (!canManageProxy) {
      showToast('বিকল্প ক্লাস ও উপস্থিতি পরিবর্তনের অনুমতি কেবল অ্যাডমিন বা একাডেমিক কো-অর্ডিনেটরের রয়েছে।', 'warning');
      return;
    }
    if (absentTeacherIds.includes(teacherId)) {
      setAbsentTeacherIds(absentTeacherIds.filter((id) => id !== teacherId));
      setAssignments(
        assignments.filter(
          (a) =>
            !(
              (a.institution_id || 'inst-001') === currentInstId &&
              a.original_teacher_id === teacherId
            )
        )
      );
      showToast('শিক্ষকের উপস্থিতি চিহ্নিত করা হয়েছে', 'info');
    } else {
      setAbsentTeacherIds([...absentTeacherIds, teacherId]);
      showToast('শিক্ষকের অনুপস্থিতি চিহ্নিত হয়েছে। বিকল্প ক্লাস নির্ধারণ করুন।', 'warning');
    }
  };

  const vacantClasses = useMemo(
    () =>
      computeVacantClasses(
        activeTenantAbsentTeachers,
        activeTeachers,
        routines,
        selectedDay,
        classes,
        subjects
      ),
    [activeTenantAbsentTeachers, activeTeachers, routines, selectedDay, classes, subjects]
  );

  const isTeacherBusyInPeriod = (teacherId: string, periodNum: number) =>
    checkTeacherBusyInPeriod(
      teacherId,
      periodNum,
      activeTeachers,
      routines,
      selectedDay,
      tenantAssignments
    );

  const handleAutoAssignAll = () => {
    if (!canManageProxy) {
      showToast('অটো বিকল্প শিক্ষক বণ্টনের অনুমতি আপনার নেই।', 'warning');
      return;
    }
    if (vacantClasses.length === 0) {
      showToast('এই দিনে কোনো শূন্য পিরিয়ড নেই।', 'info');
      return;
    }
    setIsAutoAssigning(true);

    if (autoAssignTimerRef.current) clearTimeout(autoAssignTimerRef.current);
    autoAssignTimerRef.current = setTimeout(() => {
      const checkBusyWithoutCurrentDay = (teacherId: string, periodNum: number) =>
        checkTeacherBusyInPeriod(teacherId, periodNum, activeTeachers, routines, selectedDay, []);

      const { newAssignments, updatedWorkload } = buildAutoAssignPlan(
        vacantClasses,
        activeTeachers,
        activeTenantAbsentTeachers,
        proxyWorkload,
        currentInstId,
        selectedDay,
        checkBusyWithoutCurrentDay
      );

      if (newAssignments.length === 0) {
        setIsAutoAssigning(false);
        showToast('এই সময়ে কোনো ফ্রি বিকল্প শিক্ষক পাওয়া যায়নি।', 'warning');
        return;
      }

      setAssignments((prev) => [
        ...prev.filter((a) => !isCurrentTenantDayAssignment(a)),
        ...newAssignments,
      ]);
      setProxyWorkload(updatedWorkload);
      setIsAutoAssigning(false);
      showToast(
        `স্মার্ট অ্যালগরিদমের মাধ্যমে ${newAssignments.length}টি শূন্য পিরিয়ডে বিকল্প শিক্ষক বণ্টন সম্পন্ন হয়েছে!`,
        'success'
      );
    }, 600);
  };

  const handleManualAssign = (vacantItem: VacantClassItem, substituteId: string) => {
    if (!canManageProxy) {
      showToast('বিকল্প শিক্ষক পরিবর্তনের অনুমতি আপনার নেই।', 'warning');
      return;
    }
    const existingForSlot = assignments.find(
      (a) => isCurrentTenantDayAssignment(a) && a.routine_id === vacantItem.routine_id
    );

    if (!substituteId) {
      if (existingForSlot) {
        setAssignments((prev) => prev.filter((a) => a.id !== existingForSlot.id));
        setProxyWorkload((prev) => ({
          ...prev,
          [existingForSlot.substitute_teacher_id]: Math.max(
            0,
            (prev[existingForSlot.substitute_teacher_id] || 1) - 1
          ),
        }));
        showToast('বিকল্প শিক্ষক বরাদ্দ বাতিল করা হয়েছে।', 'info');
      }
      return;
    }

    const subTeacher = activeTeachers.find((t) => t.id === substituteId);
    if (!subTeacher) return;

    const filtered = assignments.filter(
      (a) => !(isCurrentTenantDayAssignment(a) && a.routine_id === vacantItem.routine_id)
    );
    const newEntry: ProxyAssignment = {
      id: `prx-${Date.now()}-${vacantItem.routine_id}`,
      institution_id: currentInstId,
      day_of_week: selectedDay,
      routine_id: vacantItem.routine_id,
      period_number: vacantItem.period_number,
      period_time: vacantItem.period_time,
      class_name: vacantItem.class_name,
      subject_name: vacantItem.subject_name,
      room_number: vacantItem.room_number,
      original_teacher_id: vacantItem.original_teacher.id,
      original_teacher_name: vacantItem.original_teacher.name_bn,
      substitute_teacher_id: subTeacher.id,
      substitute_teacher_name: subTeacher.name_bn,
      status: 'Assigned',
      notified_via: 'SMS',
    };

    setAssignments([...filtered, newEntry]);
    setProxyWorkload((prev) => {
      const next = { ...prev };
      if (existingForSlot && existingForSlot.substitute_teacher_id !== substituteId) {
        next[existingForSlot.substitute_teacher_id] = Math.max(
          0,
          (next[existingForSlot.substitute_teacher_id] || 1) - 1
        );
      }
      if (!existingForSlot || existingForSlot.substitute_teacher_id !== substituteId) {
        next[substituteId] = (next[substituteId] || 0) + 1;
      }
      return next;
    });
    showToast(`বিকল্প শিক্ষক হিসেবে ${subTeacher.name_bn} বরাদ্দ করা হয়েছে`, 'success');
  };

  const handleSendAllAlerts = async () => {
    if (!canManageProxy) {
      showToast('বিকল্প শিক্ষকদের SMS পাঠানোর অনুমতি আপনার নেই।', 'warning');
      return;
    }
    if (tenantAssignments.length === 0) {
      showToast('প্রথমে বিকল্প শিক্ষক বণ্টন করুন', 'warning');
      return;
    }
    setIsSendingAlerts(true);
    try {
      const batchItems: Array<{ to: string; recipient_name: string; template_type: string; message: string }> = [];
      tenantAssignments.forEach((assign) => {
        const subTeacher = activeTeachers.find((t) => t.id === assign.substitute_teacher_id);
        const phone = (subTeacher?.mobile || '').trim();
        if (subTeacher && phone) {
          batchItems.push({
            to: phone,
            recipient_name: subTeacher.name_bn,
            template_type: 'Proxy Class Alert',
            message: `আসসালামু আলাইকুম ${subTeacher.name_bn}, আজ ${institution.name_bn}-এ ${assign.period_time} (${assign.class_name})-এ বিকল্প ক্লাস হিসেবে আপনার দায়িত্ব নির্ধারণ করা হয়েছে। বিষয়: ${assign.subject_name}, কক্ষ: ${assign.room_number}।`,
          });
        }
      });

      if (batchItems.length === 0) {
        setAssignments((prev) =>
          prev.map((a) => (isCurrentTenantDayAssignment(a) ? { ...a, status: 'Notified' as const } : a))
        );
        showToast('বিকল্প শিক্ষকদের স্ট্যাটাস অবহিত হিসেবে হালনাগাদ হয়েছে (মোবাইল নম্বর পাওয়া যায়নি)।', 'info');
        return;
      }

      const res = await dispatchServerSMSBatch({ items: batchItems });
      if (res.success) {
        setAssignments((prev) =>
          prev.map((a) => (isCurrentTenantDayAssignment(a) ? { ...a, status: 'Notified' as const } : a))
        );
        showToast(
          `মোট ${res.sent_count} জন বিকল্প শিক্ষকের মোবাইলে নোটিফিকেশন পাঠানো হয়েছে${res.failed_count > 0 ? ` (${res.failed_count} টি ব্যর্থ)` : ''}!`,
          res.failed_count > 0 ? 'warning' : 'success'
        );
      }
    } finally {
      setIsSendingAlerts(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white p-6 rounded-2xl shadow-lg border border-indigo-500/30 relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-300 mb-2">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
              <span>স্মার্ট রুটিন ও ফেয়ার ওয়ার্কলোড ব্যালেন্সিং ইঞ্জিন</span>
              <span aria-hidden="true">·</span>
              <span>দৈনিক প্রক্সি শিডিউলার</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              অনুপস্থিত শিক্ষকের বিকল্প ক্লাস অটো-অ্যাসাইনমেন্ট ইঞ্জিন
            </h1>
            <p className="text-sm text-indigo-200 mt-1 max-w-2xl">
              শিক্ষক অনুপস্থিত থাকলে ক্লাসরুটিন বিশ্লেষণ করে ১-ক্লিকে ফ্রি শিক্ষক খুঁজে স্বয়ংক্রিয়ভাবে বিকল্প ক্লাস বণ্টন ও তাৎক্ষণিক এসএমএস/হোয়াটসঅ্যাপ নোটিফিকেশন প্রেরণ।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setActiveTab('proxy_matrix')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'proxy_matrix'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 border border-indigo-400'
                  : 'bg-white/10 hover:bg-white/20 text-indigo-200 border border-white/10'
              }`}
            >
              <RefreshCw className="w-4 h-4" />
              বিকল্প বণ্টন মেট্রিক্স ({vacantClasses.length})
            </button>
            <button
              onClick={() => setActiveTab('absent_list')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'absent_list'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 border border-indigo-400'
                  : 'bg-white/10 hover:bg-white/20 text-indigo-200 border border-white/10'
              }`}
            >
              <UserX className="w-4 h-4 text-rose-400" />
              {isMadrasa ? 'অনুপস্থিত উস্তাদ ও শিক্ষক' : 'অনুপস্থিত শিক্ষক'} ({activeTenantAbsentTeachers.length})
            </button>
            <button
              onClick={() => setActiveTab('duty_sheet')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
                activeTab === 'duty_sheet'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 border border-indigo-400'
                  : 'bg-white/10 hover:bg-white/20 text-indigo-200 border border-white/10'
              }`}
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট দায়িত্ব তালিকা
            </button>
          </div>
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3">
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950 text-rose-600">
            <UserX className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">অনুপস্থিত শিক্ষক</div>
            <div className="text-lg font-black text-rose-600">{activeTenantAbsentTeachers.length} জন</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-600">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">প্রভাবিত পিরিয়ড সংখ্যা</div>
            <div className="text-lg font-black text-amber-600">{vacantClasses.length} টি ক্লাস</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3">
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">বিকল্প বণ্টন সম্পন্ন</div>
            <div className="text-lg font-black text-emerald-600">{tenantAssignments.length} টি পিরিয়ড</div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm flex items-center gap-3">
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-500">নোটিফিকেশন স্ট্যাটাস</div>
            <div className="text-lg font-black text-indigo-600">
              {tenantAssignments.filter((a) => a.status === 'Notified').length} জন অবহিত
            </div>
          </div>
        </div>
      </div>

      {activeTab === 'proxy_matrix' && (
        <ProxyMatrixTab
          selectedDay={selectedDay}
          setSelectedDay={setSelectedDay}
          vacantClasses={vacantClasses}
          tenantAssignments={tenantAssignments}
          teachers={activeTeachers}
          absentTeacherIds={absentTeacherIds}
          proxyWorkload={proxyWorkload}
          isAutoAssigning={isAutoAssigning}
          isSendingAlerts={isSendingAlerts}
          canManageProxy={canManageProxy}
          isTeacherBusyInPeriod={isTeacherBusyInPeriod}
          onAutoAssignAll={handleAutoAssignAll}
          onSendAllAlerts={handleSendAllAlerts}
          onManualAssign={handleManualAssign}
        />
      )}

      {activeTab === 'absent_list' && (
        <ProxyAbsentTeachersTab
          teachers={activeTeachers}
          absentTeacherIds={absentTeacherIds}
          proxyWorkload={proxyWorkload}
          searchFilter={searchFilter}
          setSearchFilter={setSearchFilter}
          canManageProxy={canManageProxy}
          onToggleAbsence={toggleTeacherAbsence}
        />
      )}

      {activeTab === 'duty_sheet' && (
        <ProxyDutySheetTab
          printRef={printRef}
          institution={institution}
          isMadrasa={isMadrasa}
          selectedDay={selectedDay}
          tenantAssignments={tenantAssignments}
        />
      )}
    </div>
  );
};
