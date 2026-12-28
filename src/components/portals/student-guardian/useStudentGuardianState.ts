import { useState, useEffect, useMemo } from 'react';
import { useERP } from '../../../context/ERPContext';
import { useAcademic, normalizeStudent } from '../../../context/AcademicContext';
import { useFinance } from '../../../context/FinanceContext';
import { doesMarkMatchStudent } from '../../../utils/examGradingEngine';
import { isMadrasaCategory } from '../../../utils/institutionCategory';
import {
  getAuthorizedStudentsForViewer,
  isStaffOrAdminViewer,
  normalizeBdMobile10,
  resolveActiveStudent,
} from './studentGuardianHelpers';

const VOIDED_INVOICE_STATUSES = new Set(['Cancelled', 'Refunded', 'Void']);

const computeInvoiceRemainingDue = (inv: any): number => {
  if (!inv) return 0;
  const status = String(inv.status || '');
  if (status === 'Paid' || VOIDED_INVOICE_STATUSES.has(status)) return 0;
  if (inv.due_amount !== undefined && inv.due_amount !== null && !isNaN(Number(inv.due_amount))) {
    return Math.max(0, Number(inv.due_amount));
  }
  const total = Math.max(0, Number(inv.total_amount || 0));
  const waiver = Math.max(0, Number(inv.waiver_discount ?? inv.discount_amount ?? 0));
  const paid = Math.max(0, Number(inv.paid_amount || 0));
  return Math.max(0, total - waiver - paid);
};

export const useStudentGuardianState = () => {
  const {
    institution,
    institutions,
    issuedDocuments,
    showToast,
    currentUserDetails,
    currentUserRole,
    currentUserRoles = [],
    selectedStudentId,
    setSelectedStudentId,
    issueDocument,
    portalNotifications,
    notices,
    getInstitutionPaymentGateways,
    studentPortalTab,
    setStudentPortalTab,
    setCurrentView,
  } = useERP();
  const {
    students,
    attendanceRecords,
    marksheets,
    exams,
    classes,
    subjects = [],
    resultSummaries = [],
    seatingPlans = [],
    getExamRemark,
    guardians,
    routines = [],
    studentPerformances = [],
    likeStudentPerformance,
  } = useAcademic();
  const { invoices, payStudentInvoiceOnline } = useFinance();

  const activeTab = studentPortalTab || 'diary';
  const setActiveTab = setStudentPortalTab;
  const [selectedPerformanceMediaId, setSelectedPerformanceMediaId] = useState<string | null>(null);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [selectedAdmitExamId, setSelectedAdmitExamId] = useState('');
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
  const [gatewayModalInvoice, setGatewayModalInvoice] = useState<any>(null);
  const [selectedGatewayProvider, setSelectedGatewayProvider] = useState<string>('bKash');
  const [gatewayMobile, setGatewayMobile] = useState('');
  const [gatewayPin, setGatewayPin] = useState('');
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);

  const isAdminViewer = useMemo(
    () => isStaffOrAdminViewer(currentUserDetails, currentUserRole, currentUserRoles),
    [currentUserDetails, currentUserRole, currentUserRoles]
  );

  const authorizedStudents = useMemo(
    () =>
      getAuthorizedStudentsForViewer(
        students || [],
        currentUserDetails,
        currentUserRole,
        institution?.id,
        currentUserRoles
      ),
    [students, currentUserDetails, currentUserRole, currentUserRoles, institution?.id]
  );

  const currentRaw = useMemo(
    () =>
      resolveActiveStudent(
        students || [],
        selectedStudentId,
        currentUserDetails,
        currentUserRole,
        institution?.id,
        currentUserRoles
      ),
    [students, selectedStudentId, currentUserDetails, currentUserRole, currentUserRoles, institution?.id]
  );

  const student = useMemo(() => (currentRaw ? normalizeStudent(currentRaw) : null), [currentRaw]);

  const activeInstId = student?.institution_id || institution?.id || 'inst-001';
  const studentInstitution =
    (institutions || []).find((i) => i.id === activeInstId) || institution;

  const isMadrasa = isMadrasaCategory(studentInstitution?.category);

  const tenantExams = useMemo(
    () => (exams || []).filter((e) => !e.institution_id || e.institution_id === activeInstId),
    [exams, activeInstId]
  );
  const tenantClasses = useMemo(
    () => (classes || []).filter((c) => !c.institution_id || c.institution_id === activeInstId),
    [classes, activeInstId]
  );
  const tenantSubjects = useMemo(
    () => (subjects || []).filter((s) => !s.institution_id || s.institution_id === activeInstId),
    [subjects, activeInstId]
  );
  const tenantRoutines = useMemo(
    () => (routines || []).filter((r) => !r.institution_id || r.institution_id === activeInstId),
    [routines, activeInstId]
  );
  const tenantNotices = useMemo(
    () => (notices || []).filter((n) => !n.institution_id || n.institution_id === activeInstId),
    [notices, activeInstId]
  );

  useEffect(() => {
    if (tenantExams.length > 0 && !tenantExams.some((e) => e.id === selectedExamId)) {
      const published = tenantExams.filter(
        (e) => e.status === 'Published' || Boolean(e.approved_by_principal)
      );
      const preferredResultExam =
        published.length > 0 ? published[published.length - 1] : tenantExams[0];
      setSelectedExamId(preferredResultExam.id);
    }
    if (tenantExams.length > 0 && !tenantExams.some((e) => e.id === selectedAdmitExamId)) {
      const activeAdmitExam =
        tenantExams.find((e) => e.status === 'Ongoing' || e.status === 'Upcoming') ||
        tenantExams[0];
      setSelectedAdmitExamId(activeAdmitExam.id);
    }
  }, [tenantExams, selectedExamId, selectedAdmitExamId]);

  const guardian = student
    ? (guardians || []).find(
        (g) => g.id === student.guardian_id && (!g.institution_id || g.institution_id === activeInstId)
      )
    : undefined;
  const classObj = student
    ? tenantClasses.find((c) => c.id === student.class_id)
    : undefined;
  const className = classObj?.name_bn || classObj?.name || 'প্রযোজ্য শ্রেণি';

  const fatherName =
    student?.father_name ||
    guardian?.father_name_bn ||
    guardian?.father_name_en ||
    guardian?.local_guardian_name ||
    'তথ্য প্রদান করা হয়নি';
  const motherName =
    student?.mother_name ||
    guardian?.mother_name_bn ||
    guardian?.mother_name_en ||
    'তথ্য প্রদান করা হয়নি';
  const guardianMobile = student?.guardian_mobile || student?.mobile || guardian?.mobile || '--';
  const presentAddress = student?.present_address || guardian?.address || '--';

  // Strict ID-only document matching within tenant (no name-collision leakage)
  const studentDocuments = useMemo(() => {
    if (!student) return [];
    const sIds = new Set([student.id, student.student_id].filter(Boolean).map(String));
    return (issuedDocuments || []).filter(
      (d) =>
        (d.institution_id || activeInstId) === activeInstId &&
        Boolean(d.recipient_id && sIds.has(String(d.recipient_id)))
    );
  }, [issuedDocuments, student, activeInstId]);

  const studentPaymentGateways = getInstitutionPaymentGateways(activeInstId);
  const enabledGatewayProviders = useMemo(() => {
    const supported = ['BanglaQR', 'bKash', 'Nagad', 'Rocket', 'SSLCommerz'];
    if (!Array.isArray(studentPaymentGateways) || studentPaymentGateways.length === 0) {
      return supported;
    }
    const configByProvider = new Map(
      studentPaymentGateways.map((g) => [String(g.provider || ''), g])
    );
    return supported.filter((providerId) => {
      const cfg = configByProvider.get(providerId);
      if (!cfg) return false;
      return cfg.is_enabled !== false;
    });
  }, [studentPaymentGateways]);
  const studentBanglaQR = studentPaymentGateways.find(
    (g) => g.provider === 'BanglaQR' && g.is_enabled !== false
  );
  const currentGwConfig = studentPaymentGateways.find(
    (g) => g.provider === selectedGatewayProvider && g.is_enabled !== false
  );

  // Tenant-scoped invoices excluding Cancelled/Refunded/Void from due calculations
  const studentInvoices = useMemo(() => {
    if (!student) return [];
    const sIds = new Set([student.id, student.student_id].filter(Boolean).map(String));
    return (invoices || []).filter(
      (i) =>
        (i.institution_id || activeInstId) === activeInstId &&
        Boolean(i.student_id && sIds.has(String(i.student_id)))
    );
  }, [invoices, student, activeInstId]);

  const dueInvoices = useMemo(
    () =>
      studentInvoices.filter((i) => {
        const st = String(i.status || '');
        if (st === 'Paid' || VOIDED_INVOICE_STATUSES.has(st)) return false;
        return computeInvoiceRemainingDue(i) > 0;
      }),
    [studentInvoices]
  );

  const paidInvoices = useMemo(
    () =>
      studentInvoices.filter((i) => {
        const st = String(i.status || '');
        if (st === 'Paid' || st === 'Refunded' || st === 'Cancelled') return true;
        return st === 'Partial' && Number(i.paid_amount || 0) > 0;
      }),
    [studentInvoices]
  );

  const totalDueAmount = useMemo(
    () => dueInvoices.reduce((sum, inv) => sum + computeInvoiceRemainingDue(inv), 0),
    [dueInvoices]
  );

  const isFeeCleared = totalDueAmount === 0;
  const isStudentActive = Boolean(student && (student.status === 'active' || !student.status));
  const isAdmitCardPermitted = isFeeCleared && isStudentActive;

  // Strict ID-only performance matching within tenant (no substring name collision)
  const myPerformances = useMemo(() => {
    if (!student) return [];
    const sIds = new Set([student.id, student.student_id].filter(Boolean).map(String));
    return (studentPerformances || []).filter((p) => {
      const perfInst = p.institution_id || activeInstId;
      if (perfInst !== activeInstId) return false;
      const isApproved =
        p.is_public === true &&
        String(p.approval_status || '').toLowerCase() === 'approved';
      if (!isApproved) return false;
      const linked = Array.isArray(p.student_ids) ? p.student_ids : [];
      return linked.some((idVal: any) => sIds.has(String(idVal)));
    });
  }, [studentPerformances, student, activeInstId]);

  const selectedPerformanceMedia = useMemo(
    () =>
      selectedPerformanceMediaId
        ? myPerformances.find((p) => p.id === selectedPerformanceMediaId) || null
        : null,
    [myPerformances, selectedPerformanceMediaId]
  );

  const setSelectedPerformanceMedia = (media: any) => {
    setSelectedPerformanceMediaId(media?.id || null);
  };

  const hasPublishedMarksheet = useMemo(() => {
    if (!student) return false;
    const publishedExamIds = new Set(
      tenantExams
        .filter((e) => e.status === 'Published' || e.approved_by_principal)
        .map((e) => String(e.id))
    );
    if (publishedExamIds.size === 0) return false;
    return (marksheets || []).some(
      (m) => publishedExamIds.has(String(m.exam_id || '')) && doesMarkMatchStudent(m, student)
    );
  }, [tenantExams, marksheets, student]);

  const handlePayOnline = (inv: any) => {
    if (!inv || computeInvoiceRemainingDue(inv) <= 0) {
      showToast('এই ইনভয়েসে কোনো বকেয়া অবশিষ্ট নেই।', 'info');
      return;
    }
    if (
      inv.verification_status === 'Pending Verification' ||
      inv.verification_status === 'Pending_Verification'
    ) {
      showToast('এই ইনভয়েসের অনলাইন পেমেন্ট ইতিমধ্যে হিসাব বিভাগের যাচাইয়ের অপেক্ষায় রয়েছে।', 'info');
      return;
    }
    if (enabledGatewayProviders.length > 0 && !enabledGatewayProviders.includes(selectedGatewayProvider)) {
      setSelectedGatewayProvider(enabledGatewayProviders[0]);
    }
    setGatewayModalInvoice(inv);
    const rawMobile = (student?.guardian_mobile || student?.mobile || guardian?.mobile || '').trim();
    const cleanPhone = rawMobile !== '--' ? rawMobile : '';
    setGatewayMobile(cleanPhone);
    setGatewayPin('');
  };

  const handleConfirmGatewayPayment = async () => {
    if (!gatewayModalInvoice || isProcessingPayment) return;
    if (enabledGatewayProviders.length === 0 || !enabledGatewayProviders.includes(selectedGatewayProvider)) {
      showToast('নির্বাচিত পেমেন্ট মাধ্যমটি বর্তমানে প্রতিষ্ঠানে সক্রিয় নেই।', 'warning');
      return;
    }
    const inv = gatewayModalInvoice;
    const payableAmount = computeInvoiceRemainingDue(inv);
    if (payableAmount <= 0) {
      showToast('এই ইনভয়েসটির বকেয়া ইতিমধ্যেই পরিশোধিত।', 'info');
      setGatewayModalInvoice(null);
      return;
    }

    const normMob = normalizeBdMobile10(gatewayMobile);
    if (!normMob) {
      showToast('সঠিক ১১ সংখ্যার বাংলাদেশি মোবাইল নম্বর (01XXXXXXXXX) দিন।', 'warning');
      return;
    }
    const cleanRef = gatewayPin.trim();
    if (cleanRef.length < 4 || !/^[A-Za-z0-9_-]{4,40}$/.test(cleanRef)) {
      showToast('সঠিক ট্রানজেকশন আইডি বা পেমেন্ট রেফারেন্স কোড (কমপক্ষে ৪ অক্ষর) দিন।', 'warning');
      return;
    }

    setIsProcessingPayment(true);
    try {
      const result = await payStudentInvoiceOnline({
        invoiceId: inv.id || inv.invoice_no,
        paymentMethod: selectedGatewayProvider,
        payerMobile: gatewayMobile,
        referenceCode: cleanRef,
      });

      if (result.success && result.invoice) {
        setGatewayModalInvoice(null);
        setGatewayPin('');
        if (result.pendingVerification) {
          showToast(
            `${selectedGatewayProvider} পেমেন্ট তথ্য (৳${payableAmount}) জমা হয়েছে। হিসাব বিভাগ যাচাই করে অনুমোদন করলে রশিদ পরিশোধিত (Paid) হবে।`,
            'info'
          );
        } else {
          showToast(
            `মুবারকবাদ! ${studentInstitution?.name_bn || 'প্রতিষ্ঠান'}-এ ${selectedGatewayProvider} মাধ্যমে ৳${payableAmount} ফি পরিশোধ সফল হয়েছে।`,
            'success'
          );
          setSelectedInvoice(result.invoice);
        }
      }
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const studentAttendance = useMemo(() => {
    if (!student) return [];
    const sIds = new Set([student.id, student.student_id].filter(Boolean).map(String));
    return (attendanceRecords || []).filter(
      (r) =>
        (!r.institution_id || r.institution_id === activeInstId) &&
        Boolean(r.person_id && sIds.has(String(r.person_id)))
    );
  }, [attendanceRecords, student, activeInstId]);

  const totalDays = studentAttendance.length;
  const presentDays = studentAttendance.filter((r) =>
    ['present', 'late'].includes((r.status || '').toLowerCase())
  ).length;
  const attPercentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  const studentNotifications = useMemo(() => {
    if (!student) return [];
    const sIds = new Set([student.id, student.student_id].filter(Boolean).map(String));
    return (portalNotifications || []).filter(
      (n) =>
        (!n.institution_id || n.institution_id === activeInstId) &&
        n.target_portal === 'student_guardian' &&
        (!n.recipient_id || sIds.has(String(n.recipient_id)))
    );
  }, [portalNotifications, student, activeInstId]);

  const latestPunchNotification = studentNotifications.find(
    (n) => n.type === 'attendance_punch' || n.type === 'attendance_absent'
  );

  return {
    institution: studentInstitution,
    showToast,
    currentUserDetails,
    currentUserRole,
    isAdminViewer,
    authorizedStudents,
    setSelectedStudentId,
    issueDocument,
    notices: tenantNotices,
    setCurrentView,
    students,
    marksheets,
    exams: tenantExams,
    classes: tenantClasses,
    subjects: tenantSubjects,
    resultSummaries,
    seatingPlans,
    getExamRemark,
    routines: tenantRoutines,
    likeStudentPerformance,
    activeTab,
    setActiveTab,
    selectedPerformanceMedia,
    setSelectedPerformanceMedia,
    selectedExamId,
    setSelectedExamId,
    selectedAdmitExamId,
    setSelectedAdmitExamId,
    selectedInvoice,
    setSelectedInvoice,
    isMadrasa,
    gatewayModalInvoice,
    setGatewayModalInvoice,
    selectedGatewayProvider,
    setSelectedGatewayProvider,
    gatewayMobile,
    setGatewayMobile,
    gatewayPin,
    setGatewayPin,
    isProcessingPayment,
    student,
    guardian,
    classObj,
    className,
    fatherName,
    motherName,
    guardianMobile,
    presentAddress,
    studentDocuments,
    studentInstitution,
    studentBanglaQR,
    currentGwConfig,
    enabledGatewayProviders,
    dueInvoices,
    paidInvoices,
    totalDueAmount,
    isFeeCleared,
    isAdmitCardPermitted,
    hasPublishedMarksheet,
    myPerformances,
    handlePayOnline,
    handleConfirmGatewayPayment,
    studentAttendance,
    presentDays,
    attPercentage,
    studentNotifications,
    latestPunchNotification,
  };
};
