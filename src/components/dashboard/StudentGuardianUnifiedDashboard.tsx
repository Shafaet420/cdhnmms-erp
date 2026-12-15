import React, { useState, useMemo, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic, normalizeStudent } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { GraduationCap } from 'lucide-react';
import {
  BANGLA_DAYS,
  WORKING_DAYS,
  computeStudentExamStats,
  getDiarySignatureForStudent,
  isDiaryCompletedForStudent,
} from './student-guardian-unified/unifiedDashboardHelpers';
import { PerspectiveSwitcherAndHero } from './student-guardian-unified/PerspectiveSwitcherAndHero';
import { UnifiedKpiAndLauncher } from './student-guardian-unified/UnifiedKpiAndLauncher';
import { UnifiedDiaryAndRoutineColumn } from './student-guardian-unified/UnifiedDiaryAndRoutineColumn';
import { UnifiedFinanceResultsNoticesColumn } from './student-guardian-unified/UnifiedFinanceResultsNoticesColumn';
import { UnifiedDashboardModals } from './student-guardian-unified/UnifiedDashboardModals';
import { doesMarkMatchStudent } from '../../utils/examGradingEngine';
import {
  getInvoiceDueAmount,
  isInvoiceCancelledOrRefunded,
  isInvoicePendingVerification,
} from '../portals/fee-finance/feeFinanceHelpers';

export const StudentGuardianUnifiedDashboard: React.FC = () => {
  const {
    institution,
    currentUserRole,
    currentUserDetails,
    selectedStudentId,
    setSelectedStudentId,
    navigateToStudentTab,
    showToast,
    notices = [],
    portalNotifications = [],
  } = useERP();

  const {
    students = [],
    guardians = [],
    classes = [],
    subjects = [],
    routines = [],
    dailyDiaries = [],
    attendanceRecords = [],
    studentPerformances = [],
    examMarks = [],
    resultSummaries = [],
    exams = [],
    toggleDiaryHomeworkStatus,
    signDiaryAsGuardian,
    likeStudentPerformance,
  } = useAcademic();

  const { invoices = [], payStudentInvoiceOnline } = useFinance();

  const [perspectiveMode, setPerspectiveMode] = useState<'guardian' | 'student'>(
    currentUserRole === 'guardian' ? 'guardian' : 'student'
  );

  useEffect(() => {
    setPerspectiveMode(currentUserRole === 'guardian' ? 'guardian' : 'student');
  }, [currentUserRole]);

  const [showAllSiblingsDemo, setShowAllSiblingsDemo] = useState(false);
  const [activeWorkspaceFilter, setActiveWorkspaceFilter] = useState<
    'all' | 'academic' | 'finance' | 'results' | 'notices'
  >('all');

  const todayBanglaDay = BANGLA_DAYS[new Date().getDay()];
  const defaultRoutineDay = WORKING_DAYS.includes(todayBanglaDay) ? todayBanglaDay : 'শনিবার';
  const [selectedRoutineDay, setSelectedRoutineDay] = useState<string>(defaultRoutineDay);

  const [isIdQrModalOpen, setIsIdQrModalOpen] = useState(false);
  const [gatewayModalInvoice, setGatewayModalInvoice] = useState<any>(null);
  const [selectedGatewayProvider, setSelectedGatewayProvider] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');
  const [gatewayMobile, setGatewayMobile] = useState('');
  const [gatewayPin, setGatewayPin] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [signingDiaryId, setSigningDiaryId] = useState<string | null>(null);
  const [guardianNoteInput, setGuardianNoteInput] = useState('');
  const [selectedNoticeModal, setSelectedNoticeModal] = useState<any>(null);

  const isGuardianMode = perspectiveMode === 'guardian';
  const activeInstId = institution.id || 'inst-001';

  const tenantStudents = useMemo(() => {
    const filtered = students.filter((s) => (s.institution_id || 'inst-001') === activeInstId);
    return filtered.length > 0 ? filtered : students;
  }, [students, activeInstId]);

  const resolvedBaseStudent = useMemo(() => {
    if (selectedStudentId) {
      const found =
        tenantStudents.find((s) => s.id === selectedStudentId || s.student_id === selectedStudentId) ||
        students.find((s) => s.id === selectedStudentId || s.student_id === selectedStudentId);
      if (found) return normalizeStudent(found);
    }
    if (currentUserDetails) {
      const u = currentUserDetails as any;
      const matchFn = (s: any) =>
        s.student_id === u.id ||
        s.id === u.id ||
        s.student_id === u.student_id ||
        s.id === u.student_id ||
        s.student_id === u.username ||
        s.id === u.username ||
        (u.guardian_id && s.guardian_id === u.guardian_id) ||
        (u.mobile && (s.guardian_mobile === u.mobile || s.mobile === u.mobile));

      const byDirectMatch = tenantStudents.find(matchFn) || students.find(matchFn);
      if (byDirectMatch) return normalizeStudent(byDirectMatch);
    }
    return tenantStudents[0] ? normalizeStudent(tenantStudents[0]) : null;
  }, [selectedStudentId, currentUserDetails, tenantStudents, students]);

  const siblingChildren = useMemo(() => {
    if (!resolvedBaseStudent) return [];
    const u = currentUserDetails as any;
    const baseInstId = resolvedBaseStudent.institution_id || activeInstId;
    const baseGuardianId = resolvedBaseStudent.guardian_id;
    const baseMobile = (resolvedBaseStudent.guardian_mobile || resolvedBaseStudent.mobile || u?.mobile || '').trim();

    const matched = students.filter((raw) => {
      const s = normalizeStudent(raw);
      if ((s.institution_id || 'inst-001') !== baseInstId) return false;
      if (s.id === resolvedBaseStudent.id) return true;
      if (baseGuardianId && s.guardian_id === baseGuardianId) return true;
      if (baseMobile && baseMobile !== '--' && (s.guardian_mobile === baseMobile || s.mobile === baseMobile)) {
        return true;
      }
      if (Array.isArray(u?.student_ids) && (u.student_ids.includes(s.id) || u.student_ids.includes(s.student_id))) {
        return true;
      }
      return false;
    });

    if (showAllSiblingsDemo && matched.length < 2) {
      return tenantStudents.slice(0, 3).map((s) => normalizeStudent(s));
    }
    return matched.map((s) => normalizeStudent(s));
  }, [resolvedBaseStudent, currentUserDetails, students, tenantStudents, activeInstId, showAllSiblingsDemo]);

  const activeStudent = resolvedBaseStudent;
  const guardianObj = useMemo(
    () => (guardians || []).find((g) => g.id === activeStudent?.guardian_id) || null,
    [guardians, activeStudent]
  );
  const classObj = useMemo(
    () => classes.find((c) => c.id === activeStudent?.class_id) || null,
    [classes, activeStudent]
  );

  const className = classObj?.name_bn || classObj?.name || 'প্রযোজ্য শ্রেণি';
  const fatherName =
    activeStudent?.father_name ||
    guardianObj?.father_name_bn ||
    guardianObj?.father_name_en ||
    'তথ্য প্রদান করা হয়নি';
  const guardianMobile =
    activeStudent?.guardian_mobile || activeStudent?.mobile || guardianObj?.mobile || '--';

  const todayStr = new Date().toISOString().split('T')[0];

  const studentAttendance = useMemo(() => {
    if (!activeStudent) return [];
    return attendanceRecords.filter(
      (a) => a.person_id === activeStudent.id || a.person_id === activeStudent.student_id
    );
  }, [attendanceRecords, activeStudent]);

  const todayAttRecord = useMemo(
    () => studentAttendance.find((a) => a.date === todayStr) || null,
    [studentAttendance, todayStr]
  );
  const totalAttDays = studentAttendance.length;
  const presentAttDays = studentAttendance.filter(
    (a) => (a.status || '').toLowerCase() === 'present' || (a.status || '').toLowerCase() === 'late'
  ).length;
  const attendancePercent = totalAttDays > 0 ? Math.round((presentAttDays / totalAttDays) * 100) : 0;
  const isPresentToday = Boolean(
    todayAttRecord &&
      ((todayAttRecord.status || '').toLowerCase() === 'present' ||
        (todayAttRecord.status || '').toLowerCase() === 'late')
  );

  const studentInvoices = useMemo(() => {
    if (!activeStudent) return [];
    return invoices.filter(
      (i) => i.student_id === activeStudent.id || i.student_id === activeStudent.student_id
    );
  }, [invoices, activeStudent]);

  const unpaidInvoices = useMemo(
    () =>
      studentInvoices.filter(
        (i) => !isInvoiceCancelledOrRefunded(i) && i.status !== 'Paid' && getInvoiceDueAmount(i) > 0
      ),
    [studentInvoices]
  );
  const paidInvoices = useMemo(
    () => studentInvoices.filter((i) => !isInvoiceCancelledOrRefunded(i) && i.status === 'Paid'),
    [studentInvoices]
  );
  const totalDueAmount = useMemo(
    () => unpaidInvoices.reduce((sum, inv) => sum + getInvoiceDueAmount(inv), 0),
    [unpaidInvoices]
  );

  const publishedExams = useMemo(
    () => exams.filter((e: any) => e?.status === 'Published' || Boolean(e?.approved_by_principal)),
    [exams]
  );

  const publishedExamIds = useMemo(
    () => new Set(publishedExams.map((e: any) => String(e.id || '')).filter(Boolean)),
    [publishedExams]
  );

  const studentMarks = useMemo(() => {
    if (!activeStudent) return [];
    return examMarks.filter(
      (m: any) =>
        publishedExamIds.has(String(m.exam_id || '')) &&
        doesMarkMatchStudent(m, activeStudent)
    );
  }, [examMarks, activeStudent, publishedExamIds]);

  const matchedResultSummary = useMemo(() => {
    if (!activeStudent) return null;
    return (
      resultSummaries.find(
        (r: any) =>
          publishedExamIds.has(String(r.exam_id || '')) &&
          (r.student_id === activeStudent.id || r.student_id === activeStudent.student_id)
      ) || null
    );
  }, [resultSummaries, activeStudent, publishedExamIds]);

  const examStats = useMemo(
    () => computeStudentExamStats(studentMarks, matchedResultSummary, subjects),
    [studentMarks, matchedResultSummary, subjects]
  );

  const classRoutines = useMemo(() => {
    if (!activeStudent) return [];
    return routines.filter((r) => r.class_id === activeStudent.class_id);
  }, [routines, activeStudent]);

  const dayRoutines = useMemo(
    () => classRoutines.filter((r) => !r.day_of_week || r.day_of_week === selectedRoutineDay),
    [classRoutines, selectedRoutineDay]
  );

  const studentDiaries = useMemo(() => {
    if (!activeStudent) return [];
    return dailyDiaries.filter((d) => d.class_id === activeStudent.class_id).slice(0, 4);
  }, [dailyDiaries, activeStudent]);

  const activeStudentKey = activeStudent?.student_id || activeStudent?.id;

  const completedDiaryCount = studentDiaries.filter((d) =>
    isDiaryCompletedForStudent(d, activeStudentKey, activeStudent?.id)
  ).length;
  const signedDiaryCount = studentDiaries.filter(
    (d) => getDiarySignatureForStudent(d, activeStudentKey, activeStudent?.id).guardian_signed
  ).length;

  const relevantNotices = useMemo(
    () => notices.filter((n) => n.distribute_to_student_portal !== false).slice(0, 4),
    [notices]
  );

  const studentAchievements = useMemo(() => {
    if (!activeStudent) return [];
    return studentPerformances
      .filter(
        (p) =>
          (p.student_ids || []).includes(activeStudent.id) ||
          (p.student_ids || []).includes(activeStudent.student_id)
      )
      .slice(0, 3);
  }, [studentPerformances, activeStudent]);

  const latestNotification = useMemo(
    () =>
      portalNotifications.find(
        (n) =>
          n.target_portal === 'student_guardian' &&
          (!n.recipient_id ||
            n.recipient_id === activeStudent?.id ||
            n.recipient_id === activeStudent?.student_id)
      ) || null,
    [portalNotifications, activeStudent]
  );

  const handleSelectChild = (childId: string, childName: string) => {
    setSelectedStudentId(childId);
    showToast(`${childName}-এর ড্যাশবোর্ড তথ্য লোড করা হয়েছে`, 'info');
  };

  const handleOpenGatewayModal = (invoice: any) => {
    if (!invoice || isInvoiceCancelledOrRefunded(invoice)) return;
    if (isInvoicePendingVerification(invoice)) {
      showToast('এই রশিদের অনলাইন পেমেন্ট ইতিমধ্যে হিসাব বিভাগে যাচাইাধীন রয়েছে।', 'info');
      return;
    }
    if (getInvoiceDueAmount(invoice) <= 0) {
      showToast('এই রশিদে কোনো বকেয়া অবশিষ্ট নেই।', 'info');
      return;
    }
    setGatewayModalInvoice(invoice);
    setGatewayMobile(guardianMobile !== '--' ? guardianMobile : '');
    setGatewayPin('');
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gatewayModalInvoice || isProcessingPayment) return;
    const cleanMobile = gatewayMobile.trim();
    const cleanTrx = gatewayPin.trim();
    if (!cleanMobile || cleanMobile.replace(/\D/g, '').length < 10) {
      showToast('অনুগ্রহ করে সঠিক পেমেন্ট একাউন্ট মোবাইল নম্বর দিন।', 'warning');
      return;
    }
    if (cleanTrx.length < 4 || !/^[A-Za-z0-9_-]{4,40}$/.test(cleanTrx)) {
      showToast('অনুগ্রহ করে সঠিক ট্রানজেকশন আইডি (TrxID — কমপক্ষে ৪ অক্ষর) দিন।', 'warning');
      return;
    }
    const inv = gatewayModalInvoice;
    setIsProcessingPayment(true);
    try {
      const result = await payStudentInvoiceOnline({
        invoiceId: inv.id,
        paymentMethod: selectedGatewayProvider,
        payerMobile: cleanMobile,
        referenceCode: cleanTrx,
      });
      if (result?.success) {
        setGatewayModalInvoice(null);
        setGatewayPin('');
      }
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const handleGuardianSignSubmit = (diaryId: string) => {
    const note = guardianNoteInput.trim() || 'অভিভাবক কর্তৃক হোমওয়ার্ক যাচাইকৃত ও স্বাক্ষরিত।';
    signDiaryAsGuardian(diaryId, note, activeStudentKey);
    setSigningDiaryId(null);
    setGuardianNoteInput('');
    showToast('ডায়েরিতে অভিভাবকের ডিজিটাল স্বাক্ষর সংরক্ষিত হয়েছে', 'success');
  };

  if (!activeStudent) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
        <GraduationCap className="w-10 h-10 text-emerald-600 mx-auto" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          সিস্টেমে শিক্ষার্থী যুক্ত করার পর এখানে স্বয়ংক্রিয়ভাবে ড্যাশবোর্ড প্রদর্শিত হবে।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      <PerspectiveSwitcherAndHero
        institution={institution}
        isGuardianMode={isGuardianMode}
        setPerspectiveMode={setPerspectiveMode}
        showAllSiblingsDemo={showAllSiblingsDemo}
        setShowAllSiblingsDemo={setShowAllSiblingsDemo}
        siblingChildren={siblingChildren}
        studentsCount={students.length}
        activeStudent={activeStudent}
        classes={classes}
        invoices={invoices}
        fatherName={fatherName}
        guardianMobile={guardianMobile}
        className={className}
        isPresentToday={isPresentToday}
        todayAttRecord={todayAttRecord}
        latestNotification={latestNotification}
        onSelectChild={handleSelectChild}
        onOpenIdQrModal={() => setIsIdQrModalOpen(true)}
        navigateToStudentTab={navigateToStudentTab}
      />

      <UnifiedKpiAndLauncher
        attendancePercent={attendancePercent}
        presentAttDays={presentAttDays}
        totalAttDays={totalAttDays}
        totalDueAmount={totalDueAmount}
        paidInvoicesCount={paidInvoices.length}
        unpaidInvoices={unpaidInvoices}
        examStats={examStats}
        completedDiaryCount={completedDiaryCount}
        signedDiaryCount={signedDiaryCount}
        totalDiaryCount={studentDiaries.length}
        activeWorkspaceFilter={activeWorkspaceFilter}
        setActiveWorkspaceFilter={setActiveWorkspaceFilter}
        onOpenGatewayModal={handleOpenGatewayModal}
        navigateToStudentTab={navigateToStudentTab}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <UnifiedDiaryAndRoutineColumn
          visible={activeWorkspaceFilter === 'all' || activeWorkspaceFilter === 'academic'}
          isGuardianMode={isGuardianMode}
          studentDiaries={studentDiaries}
          activeStudentKey={activeStudentKey}
          activeStudentId={activeStudent.id}
          signingDiaryId={signingDiaryId}
          setSigningDiaryId={setSigningDiaryId}
          guardianNoteInput={guardianNoteInput}
          setGuardianNoteInput={setGuardianNoteInput}
          onToggleHomework={(diaryId, isCompleted) =>
            toggleDiaryHomeworkStatus(diaryId, isCompleted, activeStudentKey)
          }
          onGuardianSignSubmit={handleGuardianSignSubmit}
          className={className}
          selectedRoutineDay={selectedRoutineDay}
          setSelectedRoutineDay={setSelectedRoutineDay}
          dayRoutines={dayRoutines}
          navigateToStudentTab={navigateToStudentTab}
        />

        <UnifiedFinanceResultsNoticesColumn
          activeWorkspaceFilter={activeWorkspaceFilter}
          studentInvoices={studentInvoices}
          exams={publishedExams}
          examStats={examStats}
          studentMarks={studentMarks}
          studentAchievements={studentAchievements}
          relevantNotices={relevantNotices}
          onOpenGatewayModal={handleOpenGatewayModal}
          onLikePerformance={likeStudentPerformance}
          onSelectNotice={(nt) => setSelectedNoticeModal(nt)}
          navigateToStudentTab={navigateToStudentTab}
        />
      </div>

      <UnifiedDashboardModals
        activeStudent={activeStudent}
        className={className}
        institution={institution}
        isIdQrModalOpen={isIdQrModalOpen}
        onCloseIdQrModal={() => setIsIdQrModalOpen(false)}
        gatewayModalInvoice={gatewayModalInvoice}
        onCloseGatewayModal={() => setGatewayModalInvoice(null)}
        selectedGatewayProvider={selectedGatewayProvider}
        setSelectedGatewayProvider={setSelectedGatewayProvider}
        gatewayMobile={gatewayMobile}
        setGatewayMobile={setGatewayMobile}
        gatewayPin={gatewayPin}
        setGatewayPin={setGatewayPin}
        isProcessingPayment={isProcessingPayment}
        onConfirmPayment={handleConfirmPayment}
        selectedNoticeModal={selectedNoticeModal}
        onCloseNoticeModal={() => setSelectedNoticeModal(null)}
        navigateToStudentTab={navigateToStudentTab}
      />
    </div>
  );
};

export default StudentGuardianUnifiedDashboard;
