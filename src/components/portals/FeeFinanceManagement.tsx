import React, { useState, useEffect, useMemo } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { FeeInvoice, FeeStructure } from '../../types';
import { BanglaQRPaymentPortal } from './BanglaQRPaymentPortal';
import {
  Bell,
  BookOpen,
  CircleDollarSign,
  Printer,
  QrCode,
} from 'lucide-react';
import {
  FeeFinanceTab,
  PaymentMethodType,
  getDynamicFeeMonths,
  getInvoiceDueAmount,
  isInvoiceCancelled,
  isInvoicePendingVerification,
  matchesInstitutionId,
} from './fee-finance/feeFinanceHelpers';
import { FeeCollectionCounterTab } from './fee-finance/FeeCollectionCounterTab';
import { FeeInvoicesLedgerTab } from './fee-finance/FeeInvoicesLedgerTab';
import { FeeCashbookTab } from './fee-finance/FeeCashbookTab';
import { FeeStructuresTab } from './fee-finance/FeeStructuresTab';
import { FeeDueRemindersTab } from './fee-finance/FeeDueRemindersTab';
import { FeePaymentReceiptModals } from './fee-finance/FeePaymentReceiptModals';
import { FeeConfigModals } from './fee-finance/FeeConfigModals';
import { hasFinanceWriteAuthority } from '../../utils/deletePermissions';

interface FeeFinanceManagementProps {
  initialTab?: FeeFinanceTab;
}

export const FeeFinanceManagement: React.FC<FeeFinanceManagementProps> = ({ initialTab }) => {
  const {
    showToast,
    sendSMSNotification,
    currentView,
    institution,
    institutions,
    activeInstitutionId,
    getInstitutionPaymentGateways,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
  } = useERP();
  const hasWriteAuthority = hasFinanceWriteAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId,
  });
  const { students, classes, departments, updateStudent } = useAcademic();
  const {
    invoices,
    feeStructures,
    collectFeePayment,
    addFeeStructure,
    updateFeeStructure,
    deleteFeeStructure,
    updateInvoiceStatus,
    verifyStudentPayment,
    cancelOrRefundInvoice,
    transactions,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<FeeFinanceTab>(
    initialTab || (currentView === 'bangla_qr' ? 'bangla_qr' : 'collection')
  );

  useEffect(() => {
    if (currentView === 'bangla_qr') {
      setActiveTab('bangla_qr');
    }
  }, [currentView]);

  // Strict multi-tenant isolation using centralized matcher
  const currentInstId = activeInstitutionId || institution.id || 'inst-001';

  const institutionStudents = useMemo(
    () => students.filter((s) => matchesInstitutionId(s.institution_id, currentInstId)),
    [students, currentInstId]
  );

  const institutionClasses = useMemo(
    () => classes.filter((c) => matchesInstitutionId(c.institution_id, currentInstId)),
    [classes, currentInstId]
  );

  const institutionDepartments = useMemo(
    () => departments.filter((d) => matchesInstitutionId(d.institution_id, currentInstId)),
    [departments, currentInstId]
  );

  const instInvoices = useMemo(
    () => invoices.filter((i) => matchesInstitutionId(i.institution_id, currentInstId)),
    [invoices, currentInstId]
  );

  const instFeeStructures = useMemo(
    () => feeStructures.filter((f) => matchesInstitutionId(f.institution_id, currentInstId)),
    [feeStructures, currentInstId]
  );

  const { sessionYearEn, dynamicFeeMonths } = getDynamicFeeMonths(institution.current_session);

  const [selectedStudentId, setSelectedStudentId] = useState(() => institutionStudents[0]?.id || '');
  const [selectedMonth, setSelectedMonth] = useState(
    () => dynamicFeeMonths[new Date().getMonth()] || dynamicFeeMonths[0]
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('BanglaQR');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<FeeInvoice | null>(null);
  const [qrModalInvoice, setQrModalInvoice] = useState<FeeInvoice | null>(null);
  const [isStandeeModalOpen, setIsStandeeModalOpen] = useState(false);
  const [collectingDueInvoice, setCollectingDueInvoice] = useState<FeeInvoice | null>(null);
  const [duePaymentAmount, setDuePaymentAmount] = useState<number>(0);
  const [duePaymentMethod, setDuePaymentMethod] = useState<PaymentMethodType>('Cash');

  // Dynamic Fee Structure CRUD Modal Trigger State
  const [isFeeModalOpen, setIsFeeModalOpen] = useState(false);
  const [editingFeeStructure, setEditingFeeStructure] = useState<FeeStructure | null>(null);

  // Student Scholarship & Discount Modal Trigger State
  const [isScholarshipModalOpen, setIsScholarshipModalOpen] = useState(false);
  const [scholarshipStudent, setScholarshipStudent] = useState<(typeof institutionStudents)[0] | null>(null);

  // Dynamic selected fee heads in counter
  const [selectedFeeHeadIds, setSelectedFeeHeadIds] = useState<string[]>([]);

  useEffect(() => {
    if (institutionStudents.length === 0) {
      if (selectedStudentId !== '') setSelectedStudentId('');
      return;
    }
    if (!institutionStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(institutionStudents[0].id);
    }
  }, [currentInstId, institutionStudents, selectedStudentId]);

  const currentStudent =
    institutionStudents.find((s) => s.id === selectedStudentId) || institutionStudents[0] || null;
  const currentClassObj = institutionClasses.find((c) => c.id === currentStudent?.class_id);

  // Eligible fee structures for the selected student based on active institution, class & department
  const eligibleFeeStructures = useMemo(
    () =>
      instFeeStructures.filter((f) => {
        if (f.is_active === false) return false;
        const matchClass = f.class_id === 'all' || f.class_id === currentStudent?.class_id;
        const matchDept =
          !f.department_id ||
          f.department_id === 'all' ||
          f.department_id === currentClassObj?.department;
        return matchClass && matchDept;
      }),
    [instFeeStructures, currentStudent?.class_id, currentClassObj?.department]
  );

  // Pre-select default tuition fee or first eligible fee when student/class changes (single clean effect)
  useEffect(() => {
    if (eligibleFeeStructures.length === 0) {
      setSelectedFeeHeadIds([]);
      return;
    }
    setSelectedFeeHeadIds((prev) => {
      const validPrev = prev.filter((id) => eligibleFeeStructures.some((f) => f.id === id));
      if (validPrev.length > 0) return validPrev;
      const tuitionFee =
        eligibleFeeStructures.find((f) => f.fee_type === 'Monthly Tuition') ||
        eligibleFeeStructures[0];
      return tuitionFee ? [tuitionFee.id] : [];
    });
  }, [selectedStudentId, currentStudent?.class_id, eligibleFeeStructures]);

  const selectedGrossTotal = useMemo(() => {
    if (eligibleFeeStructures.length === 0) return 0;
    return eligibleFeeStructures
      .filter((f) => selectedFeeHeadIds.includes(f.id))
      .reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
  }, [eligibleFeeStructures, selectedFeeHeadIds]);

  // Recompute discount & payable amount cleanly whenever fee heads or student scholarship changes
  useEffect(() => {
    let computedDiscount = 0;
    if (currentStudent && selectedGrossTotal > 0) {
      if (currentStudent.discount_type === 'Percentage' && currentStudent.scholarship_percentage) {
        computedDiscount = Math.min(
          selectedGrossTotal,
          Math.round((selectedGrossTotal * currentStudent.scholarship_percentage) / 100)
        );
      } else if (
        currentStudent.discount_type &&
        currentStudent.discount_type !== 'None' &&
        currentStudent.discount_amount
      ) {
        computedDiscount = Math.min(selectedGrossTotal, Number(currentStudent.discount_amount) || 0);
      }
    }
    setDiscountAmount(computedDiscount);
    setPaidAmount(Math.max(0, selectedGrossTotal - computedDiscount));
  }, [
    selectedGrossTotal,
    currentStudent?.id,
    currentStudent?.discount_type,
    currentStudent?.scholarship_percentage,
    currentStudent?.discount_amount,
  ]);

  // Existing active (non-cancelled) invoices for the same student & month (Duplicate Billing Guard)
  const existingMonthInvoices = useMemo(() => {
    if (!currentStudent) return [];
    return instInvoices.filter(
      (inv) =>
        !isInvoiceCancelled(inv) &&
        (inv.student_id === currentStudent.student_id || inv.student_id === currentStudent.id) &&
        inv.month === selectedMonth
    );
  }, [instInvoices, currentStudent, selectedMonth]);

  const toggleFeeHeadSelection = (id: string) => {
    setSelectedFeeHeadIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleOpenAddFeeModal = () => {
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: নতুন ফি খাত যোগ করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    setEditingFeeStructure(null);
    setIsFeeModalOpen(true);
  };

  const handleOpenEditFeeModal = (fee: FeeStructure) => {
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: ফি খাত সম্পাদনা করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    setEditingFeeStructure(fee);
    setIsFeeModalOpen(true);
  };

  const handleDeleteFeeStructure = (id: string, _name?: string) => {
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: ফি খাত মুছে ফেলার অনুমতি আপনার নেই।', 'error');
      return;
    }
    deleteFeeStructure(id);
    setSelectedFeeHeadIds((prev) => prev.filter((x) => x !== id));
  };

  const handleToggleFeeStructureActive = (fee: FeeStructure) => {
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: ফি খাতের স্ট্যাটাস পরিবর্তনের অনুমতি আপনার নেই।', 'error');
      return;
    }
    const nextActive = fee.is_active === false;
    updateFeeStructure(fee.id, { is_active: nextActive });
    if (!nextActive) {
      setSelectedFeeHeadIds((prev) => prev.filter((x) => x !== fee.id));
    }
  };

  const handleOpenScholarshipModal = (std: (typeof institutionStudents)[0]) => {
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: স্কলারশিপ বা ছাড় নির্ধারণের অনুমতি আপনার নেই।', 'error');
      return;
    }
    setScholarshipStudent(std);
    setIsScholarshipModalOpen(true);
  };

  const handleCollect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: ফি আদায় ও রশিদ ইস্যু করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (isSubmittingPayment) return;
    if (!currentStudent) {
      showToast('অনুগ্রহ করে একজন শিক্ষার্থী নির্বাচন করুন।', 'warning');
      return;
    }
    if (selectedGrossTotal <= 0) {
      showToast('অনুগ্রহ করে অন্তত একটি বৈধ ফি খাত নির্বাচন বা যুক্ত করুন।', 'error');
      return;
    }

    const safeDiscount = Math.max(0, Number(discountAmount) || 0);
    const safePaid = Math.max(0, Number(paidAmount) || 0);
    if (safeDiscount < 0 || safeDiscount > selectedGrossTotal) {
      showToast(`ছাড়ের পরিমাণ ৳০ থেকে ৳${selectedGrossTotal.toLocaleString()}-এর মধ্যে হতে হবে।`, 'error');
      return;
    }
    const maxPayable = Math.max(0, selectedGrossTotal - safeDiscount);
    if (safePaid < 0 || safePaid > maxPayable) {
      showToast(`পরিশোধের পরিমাণ ৳০ থেকে ৳${maxPayable.toLocaleString()}-এর মধ্যে হতে হবে।`, 'error');
      return;
    }

    const chosenHeads = eligibleFeeStructures.filter((f) => selectedFeeHeadIds.includes(f.id));
    const items =
      chosenHeads.length > 0
        ? chosenHeads.map((f) => ({
            head_id: f.id,
            head_name: f.fee_name_bn,
            fee_type_id: f.id,
            description: `${f.fee_name_bn} (${selectedMonth})`,
            amount: f.amount,
          }))
        : [
            {
              head_id: 'ft-01',
              head_name: 'মাসিক বেতন ও ফি',
              fee_type_id: 'ft-01',
              description: `মাসিক বেতন ও ফি (${selectedMonth})`,
              amount: selectedGrossTotal,
            },
          ];

    setIsSubmittingPayment(true);
    try {
      const newInv = collectFeePayment({
        institution_id: currentStudent.institution_id || currentInstId,
        student_id: currentStudent.student_id,
        student_name: currentStudent.name_bn,
        class_id: currentStudent.class_id,
        roll_no: currentStudent.roll_no,
        month: selectedMonth,
        year: sessionYearEn,
        items,
        total_amount: selectedGrossTotal,
        discount_amount: safeDiscount,
        waiver_discount: safeDiscount,
        payable_amount: maxPayable,
        paid_amount: safePaid,
        due_amount: Math.max(0, maxPayable - safePaid),
        payment_method: paymentMethod,
        collected_by: currentUserDetails?.name || 'হিসাবরক্ষণ শাখা',
      });

      if (newInv?.id) {
        setSelectedInvoiceForPrint(newInv);
        setShowReceiptModal(true);
      }
    } finally {
      window.setTimeout(() => setIsSubmittingPayment(false), 350);
    }
  };

  const handleOpenReceipt = (inv: FeeInvoice) => {
    setSelectedInvoiceForPrint(inv);
    setShowReceiptModal(true);
  };

  // Accurate Financial KPIs: strictly exclude Cancelled / Refunded invoices and use unified due math
  const activeInvoices = useMemo(
    () => instInvoices.filter((i) => !isInvoiceCancelled(i)),
    [instInvoices]
  );

  const totalCollected = useMemo(
    () => activeInvoices.reduce((sum, i) => sum + (Number(i.paid_amount) || 0), 0),
    [activeInvoices]
  );

  const totalDues = useMemo(
    () => activeInvoices.reduce((sum, i) => sum + getInvoiceDueAmount(i), 0),
    [activeInvoices]
  );

  const dueInvoicesCount = useMemo(
    () =>
      activeInvoices.filter(
        (i) =>
          i.status !== 'Paid' &&
          getInvoiceDueAmount(i) > 0 &&
          !isInvoicePendingVerification(i)
      ).length,
    [activeInvoices]
  );

  const digitalCollectedAmount = useMemo(
    () =>
      activeInvoices
        .filter((i) => {
          const m = String(i.payment_method || '').trim();
          return Boolean(m) && m !== 'Cash' && !/ক্যাশ/i.test(m);
        })
        .reduce((sum, i) => sum + (Number(i.paid_amount) || 0), 0),
    [activeInvoices]
  );

  const digitalCollectionRate =
    totalCollected > 0 ? Math.round((digitalCollectedAmount / totalCollected) * 100) : 0;

  const handleCancelOrRefundInvoice = (
    id: string,
    mode: 'Cancelled' | 'Refunded',
    reason: string
  ) => cancelOrRefundInvoice(id, mode, reason);

  const handleStartCollectDue = (inv: FeeInvoice) => {
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: বকেয়া ফি আদায় করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (isInvoiceCancelled(inv)) {
      showToast('বাতিল বা রিফান্ডকৃত ইনভয়েসে বকেয়া আদায় করা যাবে না।', 'warning');
      return;
    }
    if (isInvoicePendingVerification(inv)) {
      showToast(
        'এই ইনভয়েসের একটি অনলাইন পেমেন্ট যাচাইাধীন রয়েছে। আগে "সকল রশিদ" ট্যাব থেকে সেটি অনুমোদন বা প্রত্যাখ্যান করুন।',
        'warning'
      );
      return;
    }
    const computedDue = getInvoiceDueAmount(inv);
    if (computedDue <= 0) {
      showToast('এই ইনভয়েসে কোনো বকেয়া অবশিষ্ট নেই।', 'info');
      return;
    }
    setCollectingDueInvoice(inv);
    setDuePaymentAmount(computedDue);
    setDuePaymentMethod('Cash');
  };

  const handleOpenQrModalSafe = (inv: FeeInvoice | null) => {
    if (inv && !String(inv.id || '').startsWith('temp-') && isInvoicePendingVerification(inv)) {
      showToast(
        'এই ইনভয়েসের একটি অনলাইন পেমেন্ট যাচাইাধীন রয়েছে। আগে "সকল রশিদ" ট্যাব থেকে সেটি অনুমোদন বা প্রত্যাখ্যান করুন।',
        'warning'
      );
      return;
    }
    setQrModalInvoice(inv);
  };

  const handleCollectDueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasWriteAuthority) {
      showToast('অননুমোদিত: বকেয়া ফি আদায় করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (isSubmittingPayment || !collectingDueInvoice) return;
    const maxDue = getInvoiceDueAmount(collectingDueInvoice);
    const amountNum = Number(duePaymentAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      showToast('সঠিক টাকার পরিমাণ দিন।', 'error');
      return;
    }
    if (maxDue > 0 && amountNum > maxDue) {
      showToast(`বকেয়া ৳${maxDue.toLocaleString()}-এর বেশি আদায় করা যাবে না।`, 'error');
      return;
    }
    setIsSubmittingPayment(true);
    try {
      const updated = collectFeePayment(collectingDueInvoice.id, amountNum, duePaymentMethod);
      setCollectingDueInvoice(null);
      if (updated?.id) {
        setSelectedInvoiceForPrint(updated);
        setShowReceiptModal(true);
      }
    } finally {
      window.setTimeout(() => setIsSubmittingPayment(false), 350);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-5 rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <CircleDollarSign className="w-6 h-6 text-amber-600 dark:text-amber-400" />
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              ফি আদায়, হিসাব ও ক্যাশ বুক (Fees & Finance Engine)
            </h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            ডিজিটাল মানি রিসিট, বিকাশ/নগদ/ক্যাশ ট্রানজ্যাকশন, মওকুফ ও অডিট-সুরক্ষিত ডেইলি লেজার
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 max-w-full min-w-0">
          <button
            onClick={() => setIsStandeeModalOpen(true)}
            className="px-3 py-1.5 rounded-xl border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-100 cursor-pointer shadow-2xs whitespace-nowrap shrink-0"
            title="কাউন্টার অ্যাক্রিলিক স্ট্যান্ডি প্রিন্ট করুন"
          >
            <Printer className="w-3.5 h-3.5 shrink-0" />
            <span>বাংলা কিউআর স্ট্যান্ডি প্রিন্ট</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-700 rounded-xl overflow-x-auto no-scrollbar max-w-full">
            <button
              onClick={() => setActiveTab('bangla_qr')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'bangla_qr'
                  ? 'bg-gradient-to-r from-emerald-700 to-teal-800 text-white shadow-xs'
                  : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-slate-800'
              }`}
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span>বাংলা কিউআর হাব</span>
            </button>
            <button
              onClick={() => setActiveTab('collection')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'collection'
                  ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              ফি কালেকশন কাউন্টার
            </button>
            <button
              onClick={() => setActiveTab('invoices')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'invoices'
                  ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              সকল রশিদ ({activeInvoices.length})
            </button>
            <button
              onClick={() => setActiveTab('cashbook')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'cashbook'
                  ? 'bg-gradient-to-r from-blue-700 to-indigo-800 text-white shadow-xs'
                  : 'text-blue-700 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>ক্যাশবুক ও লেজার</span>
            </button>
            <button
              onClick={() => setActiveTab('structures')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'structures'
                  ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              ফি চার্ট ও স্কেল ({instFeeStructures.length})
            </button>
            <button
              onClick={() => setActiveTab('due_reminders')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'due_reminders'
                  ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-white shadow-xs'
                  : 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-slate-800'
              }`}
            >
              <Bell className="w-3.5 h-3.5 shrink-0" />
              <span>বকেয়া ও অটো রিমাইন্ডার ({dueInvoicesCount})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Finance Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-emerald-50 dark:bg-emerald-950/40 p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800">
          <span className="text-[11px] font-bold text-emerald-700 uppercase">মোট সংগৃহীত ফি (সক্রিয়)</span>
          <p className="text-xl font-extrabold text-emerald-900 dark:text-emerald-200 mt-1">
            ৳{totalCollected.toLocaleString()}
          </p>
        </div>
        <div className="bg-amber-50 dark:bg-amber-950/40 p-4 rounded-2xl border border-amber-200 dark:border-amber-800">
          <span className="text-[11px] font-bold text-amber-700 uppercase">বকেয়া ফি (Total Dues)</span>
          <p className="text-xl font-extrabold text-amber-900 dark:text-amber-200 mt-1">
            ৳{totalDues.toLocaleString()}
          </p>
        </div>
        <div className="bg-blue-50 dark:bg-blue-950/40 p-4 rounded-2xl border border-blue-200 dark:border-blue-800">
          <span className="text-[11px] font-bold text-blue-700 uppercase">সক্রিয় রশিদের সংখ্যা</span>
          <p className="text-xl font-extrabold text-blue-900 dark:text-blue-200 mt-1">
            {activeInvoices.length} টি
          </p>
        </div>
        <div className="bg-purple-50 dark:bg-purple-950/40 p-4 rounded-2xl border border-purple-200 dark:border-purple-800">
          <span className="text-[11px] font-bold text-purple-700 uppercase">বিকাশ ও ডিজিটাল আদায়</span>
          <p className="text-xl font-extrabold text-purple-900 dark:text-purple-200 mt-1">
            {digitalCollectionRate.toLocaleString('bn-BD')}%
          </p>
        </div>
      </div>

      {/* 1. FEE COLLECTION COUNTER */}
      {activeTab === 'collection' && (
        <FeeCollectionCounterTab
          institution={institution}
          classes={institutionClasses}
          institutionStudents={institutionStudents}
          currentStudent={currentStudent}
          currentClassObj={currentClassObj}
          eligibleFeeStructures={eligibleFeeStructures}
          existingMonthInvoices={existingMonthInvoices}
          selectedStudentId={selectedStudentId}
          setSelectedStudentId={setSelectedStudentId}
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          dynamicFeeMonths={dynamicFeeMonths}
          sessionYearEn={sessionYearEn}
          selectedFeeHeadIds={selectedFeeHeadIds}
          toggleFeeHeadSelection={toggleFeeHeadSelection}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          discountAmount={discountAmount}
          setDiscountAmount={setDiscountAmount}
          paidAmount={paidAmount}
          setPaidAmount={setPaidAmount}
          selectedGrossTotal={selectedGrossTotal}
          isSubmittingPayment={isSubmittingPayment}
          handleCollect={handleCollect}
          setQrModalInvoice={setQrModalInvoice}
          handleOpenScholarshipModal={handleOpenScholarshipModal}
          handleStartCollectDue={handleStartCollectDue}
          handleOpenReceipt={handleOpenReceipt}
          onNavigateStructures={() => setActiveTab('structures')}
          hasWriteAuthority={hasWriteAuthority}
        />
      )}

      {/* 2. ALL INVOICES LEDGER */}
      {activeTab === 'invoices' && (
        <FeeInvoicesLedgerTab
          instInvoices={instInvoices}
          updateInvoiceStatus={updateInvoiceStatus}
          verifyStudentPayment={verifyStudentPayment}
          showToast={showToast}
          handleStartCollectDue={handleStartCollectDue}
          setQrModalInvoice={handleOpenQrModalSafe}
          handleOpenReceipt={handleOpenReceipt}
          handleCancelOrRefundInvoice={handleCancelOrRefundInvoice}
          hasWriteAuthority={hasWriteAuthority}
        />
      )}

      {/* 3. FEE STRUCTURES CHART */}
      {activeTab === 'structures' && (
        <FeeStructuresTab
          instFeeStructures={instFeeStructures}
          departments={institutionDepartments}
          classes={institutionClasses}
          hasWriteAuthority={hasWriteAuthority}
          handleOpenAddFeeModal={handleOpenAddFeeModal}
          handleOpenEditFeeModal={handleOpenEditFeeModal}
          handleDeleteFeeStructure={handleDeleteFeeStructure}
          onToggleActive={handleToggleFeeStructureActive}
        />
      )}

      {/* 4. CASHBOOK & LEDGER */}
      {activeTab === 'cashbook' && (
        <FeeCashbookTab transactions={transactions} currentInstId={currentInstId} />
      )}

      {/* 5. BANGLA QR PAYMENT HUB */}
      {activeTab === 'bangla_qr' && <BanglaQRPaymentPortal />}

      {/* 6. DUE FEES & AUTO REMINDERS */}
      {activeTab === 'due_reminders' && (
        <FeeDueRemindersTab
          institution={institution}
          currentInstId={currentInstId}
          invoices={instInvoices}
          students={institutionStudents}
          classes={institutionClasses}
          sendSMSNotification={sendSMSNotification}
          showToast={showToast}
          setQrModalInvoice={handleOpenQrModalSafe}
          handleStartCollectDue={handleStartCollectDue}
          hasWriteAuthority={hasWriteAuthority}
        />
      )}

      {/* MODALS: Bangla QR, Standee, Receipt Print & Due Collection */}
      <FeePaymentReceiptModals
        institution={institution}
        institutions={institutions}
        activeInstitutionId={activeInstitutionId}
        classes={institutionClasses}
        students={institutionStudents}
        getInstitutionPaymentGateways={getInstitutionPaymentGateways}
        collectFeePayment={collectFeePayment}
        showToast={showToast}
        qrModalInvoice={qrModalInvoice}
        setQrModalInvoice={setQrModalInvoice}
        isStandeeModalOpen={isStandeeModalOpen}
        setIsStandeeModalOpen={setIsStandeeModalOpen}
        showReceiptModal={showReceiptModal}
        setShowReceiptModal={setShowReceiptModal}
        selectedInvoiceForPrint={selectedInvoiceForPrint}
        setSelectedInvoiceForPrint={setSelectedInvoiceForPrint}
        collectingDueInvoice={collectingDueInvoice}
        setCollectingDueInvoice={setCollectingDueInvoice}
        duePaymentAmount={duePaymentAmount}
        setDuePaymentAmount={setDuePaymentAmount}
        duePaymentMethod={duePaymentMethod}
        setDuePaymentMethod={setDuePaymentMethod}
        isSubmittingPayment={isSubmittingPayment}
        hasWriteAuthority={hasWriteAuthority}
        handleCollectDueSubmit={handleCollectDueSubmit}
      />

      {/* MODALS: Fee Structure CRUD & Student Scholarship/Waiver */}
      <FeeConfigModals
        currentInstId={currentInstId}
        departments={institutionDepartments}
        classes={institutionClasses}
        existingFeeStructures={instFeeStructures}
        isFeeModalOpen={isFeeModalOpen}
        setIsFeeModalOpen={setIsFeeModalOpen}
        editingFeeStructure={editingFeeStructure}
        addFeeStructure={addFeeStructure}
        updateFeeStructure={updateFeeStructure}
        isScholarshipModalOpen={isScholarshipModalOpen}
        setIsScholarshipModalOpen={setIsScholarshipModalOpen}
        scholarshipStudent={scholarshipStudent}
        updateStudent={updateStudent}
        showToast={showToast}
      />
    </div>
  );
};
