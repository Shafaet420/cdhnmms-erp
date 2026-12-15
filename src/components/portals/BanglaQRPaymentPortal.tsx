import React, { useState, useEffect, useRef, useMemo } from 'react';
import { AlertTriangle, CheckCircle2, Settings } from 'lucide-react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { createBanglaQRDataUrl } from '../../utils/banglaQR';
import {
  getDynamicFeeMonths,
  getInvoiceDueAmount,
  isInvoiceCancelled,
  matchesInstitutionId,
} from './fee-finance/feeFinanceHelpers';
import {
  BanglaQRHeaderAndTenantBar,
  BanglaQRMerchantConfig,
} from './bangla-qr/BanglaQRHeaderAndTenantBar';
import { BanglaQRCounterTab } from './bangla-qr/BanglaQRCounterTab';
import { BanglaQRStandeeTab } from './bangla-qr/BanglaQRStandeeTab';
import {
  BanglaQRConfigTab,
  BanglaQRReceiptModal,
} from './bangla-qr/BanglaQRConfigAndReceipt';
import {
  hasFinanceWriteAuthority,
  hasInstitutionAdminAuthority,
} from '../../utils/deletePermissions';

export const BanglaQRPaymentPortal: React.FC = () => {
  const {
    institution,
    institutions,
    activeInstitutionId,
    getInstitutionPaymentGateways,
    updatePaymentGateway,
    showToast,
    sendSMSNotification,
    currentUserRole,
    currentUserRoles = [],
    currentUserDetails,
  } = useERP();
  const { students, classes } = useAcademic();
  const { collectFeePayment, invoices, feeStructures } = useFinance();

  const isSuperAdmin = currentUserRole === 'super_admin' || currentUserRoles.includes('super_admin');
  const actorCtx = { currentUserDetails, currentUserRole, currentUserRoles, activeInstitutionId };
  const canConfigureMerchant = hasInstitutionAdminAuthority(actorCtx);
  const canCollectPayment = hasFinanceWriteAuthority(actorCtx);

  const [activeTab, setActiveTab] = useState<'counter' | 'standee' | 'config'>('counter');
  const [selectedInstId, setSelectedInstId] = useState<string>(() => {
    return isSuperAdmin ? (activeInstitutionId || institution.id || 'inst-001') : institution.id;
  });

  useEffect(() => {
    setSelectedInstId(isSuperAdmin ? (activeInstitutionId || institution.id || 'inst-001') : institution.id);
  }, [activeInstitutionId, institution.id, isSuperAdmin]);

  const effectiveInstId = isSuperAdmin ? selectedInstId : institution.id;
  const targetInstitution = institutions.find((i) => i.id === effectiveInstId) || institution;
  const isMadrasa = !targetInstitution.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(targetInstitution.category);
  const instGateways = getInstitutionPaymentGateways(effectiveInstId);
  const currentBQR = instGateways.find((g) => g.provider === 'BanglaQR');

  // Strict tenant-isolated datasets
  const institutionStudents = useMemo(
    () => students.filter((s) => matchesInstitutionId(s.institution_id, effectiveInstId)),
    [students, effectiveInstId]
  );
  const institutionClasses = useMemo(
    () => classes.filter((c) => matchesInstitutionId(c.institution_id, effectiveInstId)),
    [classes, effectiveInstId]
  );
  const institutionFeeStructures = useMemo(
    () =>
      feeStructures.filter(
        (f) => matchesInstitutionId(f.institution_id, effectiveInstId) && f.is_active !== false
      ),
    [feeStructures, effectiveInstId]
  );
  const institutionInvoices = useMemo(
    () => invoices.filter((i) => matchesInstitutionId(i.institution_id, effectiveInstId)),
    [invoices, effectiveInstId]
  );

  const { sessionYearEn, sessionYearBn, dynamicFeeMonths } = useMemo(
    () => getDynamicFeeMonths(targetInstitution.current_session),
    [targetInstitution.current_session]
  );

  // Counter State
  const [selectedStudentId, setSelectedStudentId] = useState(() => institutionStudents[0]?.id || '');
  const [feeCategory, setFeeCategory] = useState('মাসিক বেতন ও টিউশন ফি');
  const [customAmount, setCustomAmount] = useState<number>(0);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(
    () => dynamicFeeMonths[new Date().getMonth()] || dynamicFeeMonths[0] || `জানুয়ারি ${sessionYearBn}`
  );
  const [dynamicQRUrl, setDynamicQRUrl] = useState<string>('');
  const [staticStandeeQRUrl, setStaticStandeeQRUrl] = useState<string>('');
  const [trxIdInput, setTrxIdInput] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Update selected student if institution switches
  useEffect(() => {
    if (institutionStudents.length === 0) {
      if (selectedStudentId !== '') setSelectedStudentId('');
      return;
    }
    if (!institutionStudents.some((s) => s.id === selectedStudentId)) {
      setSelectedStudentId(institutionStudents[0].id);
    }
  }, [effectiveInstId, institutionStudents, selectedStudentId]);

  // Generated receipt state
  const [showReceiptModal, setShowReceiptModal] = useState(false);
  const [lastGeneratedInvoice, setLastGeneratedInvoice] = useState<any>(null);

  const isMerchantConfigured = Boolean(
    currentBQR?.merchant_id?.trim() && currentBQR?.bank_account_no?.trim()
  );

  // Merchant Bangla QR Config State (no fake hardcoded bank account/routing defaults)
  const [merchantConfig, setMerchantConfigRaw] = useState<BanglaQRMerchantConfig>({
    merchant_name_bn: currentBQR?.merchant_name_bn || targetInstitution.name_bn,
    merchant_name_en: currentBQR?.merchant_name_en || targetInstitution.name_en,
    merchant_id: currentBQR?.merchant_id || '',
    terminal_id: currentBQR?.terminal_id || 'TID-01',
    acquiring_bank: currentBQR?.bank_name || '',
    bank_branch: (currentBQR as any)?.bank_branch || targetInstitution.address || '',
    bank_account_no: currentBQR?.bank_account_no || '',
    routing_no: currentBQR?.routing_no || '',
    merchant_category_code: '8211',
  });

  const merchantDirtyRef = useRef(false);
  const lastBqrTenantRef = useRef(effectiveInstId);

  const setMerchantConfig: React.Dispatch<React.SetStateAction<BanglaQRMerchantConfig>> = (updater) => {
    merchantDirtyRef.current = true;
    setMerchantConfigRaw(updater);
  };

  useEffect(() => {
    const switchedTenant = lastBqrTenantRef.current !== effectiveInstId;
    if (switchedTenant) {
      lastBqrTenantRef.current = effectiveInstId;
      merchantDirtyRef.current = false;
    }
    if (!switchedTenant && merchantDirtyRef.current) {
      return;
    }
    setMerchantConfigRaw({
      merchant_name_bn: currentBQR?.merchant_name_bn || targetInstitution.name_bn,
      merchant_name_en: currentBQR?.merchant_name_en || targetInstitution.name_en,
      merchant_id: currentBQR?.merchant_id || '',
      terminal_id: currentBQR?.terminal_id || 'TID-01',
      acquiring_bank: currentBQR?.bank_name || '',
      bank_branch: (currentBQR as any)?.bank_branch || targetInstitution.address || '',
      bank_account_no: currentBQR?.bank_account_no || '',
      routing_no: currentBQR?.routing_no || '',
      merchant_category_code: '8211',
    });
  }, [effectiveInstId, currentBQR, targetInstitution]);

  const selectedStudent = institutionStudents.find((s) => s.id === selectedStudentId) || institutionStudents[0];
  const selectedStudentClass = institutionClasses.find((c) => c.id === selectedStudent?.class_id);
  const className = selectedStudentClass?.name_bn || 'প্রযোজ্য শ্রেণি';

  // Existing active invoices for this student & month (duplicate guard)
  const existingMonthActiveInvoices = useMemo(() => {
    if (!selectedStudent) return [];
    return institutionInvoices.filter(
      (inv) =>
        !isInvoiceCancelled(inv) &&
        (inv.student_id === selectedStudent.student_id || inv.student_id === selectedStudent.id) &&
        inv.month === selectedMonth
    );
  }, [institutionInvoices, selectedStudent, selectedMonth]);

  const existingDueInvoice = useMemo(
    () => existingMonthActiveInvoices.find((inv) => getInvoiceDueAmount(inv) > 0),
    [existingMonthActiveInvoices]
  );

  const existingPaidInvoice = useMemo(
    () => existingMonthActiveInvoices.find((inv) => inv.status === 'Paid' && getInvoiceDueAmount(inv) === 0),
    [existingMonthActiveInvoices]
  );

  // Compute student's dynamic fee from active FeeStructures (no hardcoded 800 fallback)
  const studentFeeSummary = useMemo(() => {
    if (!selectedStudent) return { baseFee: 0, discountAmount: 0, netAmount: 0 };
    const matchingStructures = institutionFeeStructures.filter((f) => {
      const matchClass = !f.class_id || f.class_id === 'all' || f.class_id === selectedStudent.class_id;
      const matchDept =
        !f.department_id ||
        f.department_id === 'all' ||
        f.department_id === selectedStudentClass?.department;
      return matchClass && matchDept;
    });
    const monthlyStructures = matchingStructures.filter(
      (f) => f.fee_type === 'Monthly Tuition' || f.frequency === 'Monthly'
    );
    const structureSum = monthlyStructures.reduce((sum, f) => sum + (Number(f.amount) || 0), 0);
    const baseFee =
      structureSum > 0
        ? structureSum
        : Math.max(0, Number(selectedStudentClass?.monthly_tuition_fee) || 0);

    const isPct = selectedStudent.discount_type === 'Percentage';
    const discountPct = isPct
      ? Math.min(100, Math.max(0, Number(selectedStudent.scholarship_percentage || (selectedStudent as any).discount_percent || 0)))
      : 0;
    const discountFixed =
      !isPct && selectedStudent.discount_type && selectedStudent.discount_type !== 'None'
        ? Math.max(0, Number(selectedStudent.discount_amount || 0))
        : 0;
    const rawDiscount = isPct ? Math.round((baseFee * discountPct) / 100) : Math.round(discountFixed);
    const discountAmount = Math.min(baseFee, Math.max(0, rawDiscount));
    const netAmount = Math.max(0, baseFee - discountAmount);
    return { baseFee, discountAmount, netAmount };
  }, [
    selectedStudent,
    institutionFeeStructures,
    selectedStudentClass?.monthly_tuition_fee,
    selectedStudentClass?.department,
  ]);

  // Reset TrxID input when switching student/month
  useEffect(() => {
    setTrxIdInput('');
  }, [selectedStudent?.id, selectedMonth]);

  // Sync customAmount with existing due or real fee structure when student/month changes
  useEffect(() => {
    if (!selectedStudent) {
      setCustomAmount(0);
      return;
    }
    if (existingDueInvoice) {
      setCustomAmount(getInvoiceDueAmount(existingDueInvoice));
      return;
    }
    setCustomAmount(studentFeeSummary.netAmount);
  }, [selectedStudent?.id, selectedMonth, existingDueInvoice?.id, studentFeeSummary.netAmount]);

  // Generate dynamic QR for the selected student & amount
  useEffect(() => {
    if (!selectedStudent) {
      setDynamicQRUrl('');
      return;
    }
    createBanglaQRDataUrl(
      {
        merchantName: merchantConfig.merchant_name_en || targetInstitution.name_en,
        merchantId: merchantConfig.merchant_id || `DRAFT-${targetInstitution.code || 'INST'}`,
        terminalId: merchantConfig.terminal_id || 'TID-01',
        amount: customAmount,
        referenceNo: selectedStudent.student_id,
        isDynamic: true,
        city: 'Bangladesh',
        categoryCode: '8211',
      },
      260
    ).then((url) => setDynamicQRUrl(url));
  }, [selectedStudent, customAmount, merchantConfig, targetInstitution.name_en, targetInstitution.code]);

  // Generate static standee QR for table counter
  useEffect(() => {
    createBanglaQRDataUrl(
      {
        merchantName: merchantConfig.merchant_name_en || targetInstitution.name_en,
        merchantId: merchantConfig.merchant_id || `DRAFT-${targetInstitution.code || 'INST'}`,
        terminalId: merchantConfig.terminal_id || 'TID-01',
        isDynamic: false,
        city: 'Bangladesh',
        categoryCode: '8211',
      },
      320
    ).then((url) => setStaticStandeeQRUrl(url));
  }, [merchantConfig, targetInstitution.name_en, targetInstitution.code]);

  // Filter students strictly within this institution
  const filteredStudents = institutionStudents.filter(
    (s) =>
      s.name_bn.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.student_id.toLowerCase().includes(studentSearch.toLowerCase()) ||
      (s.roll_no && s.roll_no.includes(studentSearch)) ||
      (s.guardian_mobile && s.guardian_mobile.includes(studentSearch))
  );

  // Confirm Verified Bangla QR Payment with real cashier-entered TrxID
  const handleConfirmQRPayment = () => {
    if (!canCollectPayment) {
      showToast('অননুমোদিত: ফি আদায় ও রশিদ ইস্যু করার অনুমতি আপনার নেই।', 'error');
      return;
    }
    if (!selectedStudent || isProcessing) return;
    if (!isMerchantConfigured) {
      showToast('বাংলা কিউআর মার্চেন্ট আইডি ও ব্যাংক অ্যাকাউন্ট আগে কনফিগার করুন।', 'warning');
      if (canConfigureMerchant) setActiveTab('config');
      return;
    }
    const amt = Number(customAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast('পরিশোধের সঠিক ধনাত্মক পরিমাণ দিন।', 'error');
      return;
    }
    const cleanTrxId = trxIdInput.trim();
    if (!/^[A-Za-z0-9_-]{4,40}$/.test(cleanTrxId)) {
      showToast('অনুগ্রহ করে ব্যাংক/ওয়ালেট নোটিফিকেশনে প্রাপ্ত বৈধ TrxID লিখুন (৪-৪০ অক্ষর)।', 'error');
      return;
    }
    if (existingPaidInvoice && !existingDueInvoice && feeCategory === 'মাসিক বেতন ও টিউশন ফি') {
      showToast(
        `${selectedMonth} মাসের মাসিক বেতন ইতিমধ্যে রশিদ (${existingPaidInvoice.invoice_no}) এর মাধ্যমে পরিশোধিত। অন্য ফি ক্যাটাগরি নির্বাচন করুন।`,
        'warning'
      );
      return;
    }

    setIsProcessing(true);
    try {
      const guardianPhone = selectedStudent.guardian_mobile || selectedStudent.mobile;

      // If student already has an unpaid/partial invoice for this month, settle that due instead of duplicating
      if (existingDueInvoice && amt <= getInvoiceDueAmount(existingDueInvoice)) {
        const isPendingVer =
          existingDueInvoice.verification_status === 'Pending Verification' ||
          existingDueInvoice.verification_status === 'Pending_Verification' ||
          Boolean(existingDueInvoice.pending_payment);
        if (isPendingVer) {
          showToast(
            `সতর্কতা: রশিদ ${existingDueInvoice.invoice_no}-এ অভিভাবকের অনলাইন পেমেন্ট${
              existingDueInvoice.pending_payment?.transaction_id
                ? ` (TrxID: ${existingDueInvoice.pending_payment.transaction_id})`
                : ''
            } ইতিমধ্যে যাচাইাধীন আছে। আগে "ফি ও লেজার" ট্যাবে তা যাচাই করুন।`,
            'warning'
          );
          return;
        }

        const updatedInv = collectFeePayment(existingDueInvoice.id, amt, 'BanglaQR', cleanTrxId);
        if (!updatedInv?.id) {
          return;
        }

        if (guardianPhone) {
          sendSMSNotification(
            guardianPhone,
            selectedStudent.name_bn,
            'Fee Collection',
            `${isMadrasa ? 'মুহতারাম অভিভাবক' : 'শ্রদ্ধেয় অভিভাবক'}, ${targetInstitution.name_bn}-এ ${selectedStudent.name_bn}-এর ${selectedMonth} মাসের বকেয়া ফি ৳${amt} বাংলা কিউআরে সফলভাবে জমা হয়েছে। ট্রানজ্যাকশন: ${cleanTrxId}`
          );
        }

        setTrxIdInput('');
        setLastGeneratedInvoice({
          ...updatedInv,
          class_name: className,
          father_name: selectedStudent.father_name,
          student_name: selectedStudent.name_bn,
          transaction_id: cleanTrxId,
        });
        setShowReceiptModal(true);
        return;
      }

      const appliedWaiver =
        feeCategory === 'মাসিক বেতন ও টিউশন ফি' && amt === studentFeeSummary.netAmount
          ? studentFeeSummary.discountAmount
          : 0;
      const grossTotal = amt + appliedWaiver;

      const newInv = collectFeePayment({
        institution_id: selectedStudent.institution_id || effectiveInstId,
        student_id: selectedStudent.student_id,
        student_name: selectedStudent.name_bn,
        class_id: selectedStudent.class_id,
        roll_no: selectedStudent.roll_no,
        month: selectedMonth,
        year: sessionYearEn,
        items: [
          {
            head_id: 'ft-bqr',
            head_name: feeCategory,
            fee_type_id: 'ft-bqr',
            description: `${feeCategory} (${selectedMonth})`,
            amount: grossTotal,
          },
        ],
        total_amount: grossTotal,
        waiver_discount: appliedWaiver,
        discount_amount: appliedWaiver,
        payable_amount: amt,
        paid_amount: amt,
        due_amount: 0,
        payment_method: 'BanglaQR',
        transaction_id: cleanTrxId,
        collected_by: currentUserDetails?.name || 'বাংলা কিউআর কাউন্টার',
      });

      if (!newInv?.id) {
        return;
      }

      if (guardianPhone) {
        sendSMSNotification(
          guardianPhone,
          selectedStudent.name_bn,
          'Fee Collection',
          `${isMadrasa ? 'মুহতারাম অভিভাবক' : 'শ্রদ্ধেয় অভিভাবক'}, ${targetInstitution.name_bn}-এ ${selectedStudent.name_bn}-এর ${selectedMonth} মাসের ফি ৳${amt} বাংলা কিউআরে সফলভাবে জমা হয়েছে। ট্রানজ্যাকশন: ${cleanTrxId}`
        );
      }

      setTrxIdInput('');
      if (newInv?.id) {
        setLastGeneratedInvoice({
          ...newInv,
          class_name: className,
          father_name: selectedStudent.father_name,
          student_name: selectedStudent.name_bn,
          transaction_id: cleanTrxId,
        });
        setShowReceiptModal(true);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfigureMerchant) {
      showToast('অননুমোদিত: শুধুমাত্র প্রতিষ্ঠান প্রশাসক মার্চেন্ট সেটিংস সংরক্ষণ করতে পারবেন।', 'error');
      return;
    }
    if (
      !merchantConfig.merchant_name_bn.trim() ||
      !merchantConfig.merchant_name_en.trim() ||
      !merchantConfig.merchant_id.trim() ||
      !merchantConfig.bank_account_no.trim()
    ) {
      showToast('মার্চেন্ট নাম (বাংলা/ইংরেজি), মার্চেন্ট আইডি এবং ব্যাংক অ্যাকাউন্ট নম্বর আবশ্যক।', 'error');
      return;
    }
    const ok = await updatePaymentGateway(
      'BanglaQR',
      {
        merchant_name_bn: merchantConfig.merchant_name_bn.trim(),
        merchant_name_en: merchantConfig.merchant_name_en.trim(),
        merchant_id: merchantConfig.merchant_id.trim(),
        terminal_id: merchantConfig.terminal_id.trim(),
        bank_name: merchantConfig.acquiring_bank.trim(),
        bank_account_no: merchantConfig.bank_account_no.trim(),
        routing_no: merchantConfig.routing_no.trim(),
        ...({ bank_branch: merchantConfig.bank_branch.trim() } as any),
      },
      effectiveInstId
    );
    if (ok !== false) {
      merchantDirtyRef.current = false;
    }
  };

  return (
    <div className="space-y-6">
      <BanglaQRHeaderAndTenantBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        isSuperAdmin={isSuperAdmin}
        canConfigureMerchant={canConfigureMerchant}
        selectedInstId={selectedInstId}
        setSelectedInstId={setSelectedInstId}
        institutions={institutions}
        institution={institution}
        targetInstitution={targetInstitution}
      />

      {!isMerchantConfigured && activeTab !== 'config' && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-xs">
              <p className="font-bold text-amber-900 dark:text-amber-200">
                বাংলা কিউআর মার্চেন্ট কনফিগার করা হয়নি ({targetInstitution.name_bn})
              </p>
              <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                নিরাপদ পেমেন্ট গ্রহণ ও স্ট্যান্ডি প্রিন্টের আগে প্রতিষ্ঠানের প্রকৃত মার্চেন্ট আইডি ও ব্যাংক অ্যাকাউন্ট নম্বর কনফিগার করুন।
              </p>
            </div>
          </div>
          {canConfigureMerchant && (
            <button
              type="button"
              onClick={() => setActiveTab('config')}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>এখনই কনফিগার করুন</span>
            </button>
          )}
        </div>
      )}

      {activeTab === 'counter' && selectedStudent && existingMonthActiveInvoices.length > 0 && (
        <div
          className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            existingDueInvoice
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
              : 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {existingDueInvoice ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div>
              {existingDueInvoice ? (
                <>
                  <p className="font-bold text-amber-900 dark:text-amber-200">
                    {selectedMonth} মাসের বিদ্যমান বকেয়া রশিদ পাওয়া গেছে ({existingDueInvoice.invoice_no})
                  </p>
                  <p className="text-amber-700 dark:text-amber-300 mt-0.5">
                    বকেয়া পরিমাণ ৳{getInvoiceDueAmount(existingDueInvoice).toLocaleString('bn-BD')}। নিচে কনফার্ম করলে নতুন ডুপ্লিকেট রশিদ না বানিয়ে এই বকেয়া রশিদই সমন্বয় হবে।
                  </p>
                </>
              ) : (
                <>
                  <p className="font-bold text-emerald-900 dark:text-emerald-200">
                    {selectedMonth} মাসের ফি ইতিমধ্যে পরিশোধিত ({existingPaidInvoice?.invoice_no})
                  </p>
                  <p className="text-emerald-700 dark:text-emerald-300 mt-0.5">
                    ডুপ্লিকেট বেতন এড়াতে মাসিক বেতন ব্লক রাখা হয়েছে; অন্য ফি (যেমন: পরীক্ষা বা সনদ ফি) নিতে ক্যাটাগরি পরিবর্তন করুন।
                  </p>
                </>
              )}
            </div>
          </div>
          {existingPaidInvoice && !existingDueInvoice && (
            <button
              type="button"
              onClick={() => {
                setLastGeneratedInvoice({
                  ...existingPaidInvoice,
                  class_name: className,
                  father_name: selectedStudent.father_name,
                  student_name: selectedStudent.name_bn,
                });
                setShowReceiptModal(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0 cursor-pointer"
            >
              রশিদ দেখুন
            </button>
          )}
        </div>
      )}

      {activeTab === 'counter' && (
        <BanglaQRCounterTab
          studentSearch={studentSearch}
          setStudentSearch={setStudentSearch}
          filteredStudents={filteredStudents}
          selectedStudent={selectedStudent}
          setSelectedStudentId={setSelectedStudentId}
          className={className}
          feeCategory={feeCategory}
          setFeeCategory={setFeeCategory}
          isMadrasa={isMadrasa}
          selectedMonth={selectedMonth}
          setSelectedMonth={setSelectedMonth}
          dynamicFeeMonths={dynamicFeeMonths}
          customAmount={customAmount}
          setCustomAmount={setCustomAmount}
          trxIdInput={trxIdInput}
          setTrxIdInput={setTrxIdInput}
          canCollectPayment={canCollectPayment}
          isProcessing={isProcessing}
          onConfirmPayment={handleConfirmQRPayment}
          targetInstitution={targetInstitution}
          merchantConfig={merchantConfig}
          dynamicQRUrl={dynamicQRUrl}
        />
      )}

      {activeTab === 'standee' && (
        <BanglaQRStandeeTab
          targetInstitution={targetInstitution}
          staticStandeeQRUrl={staticStandeeQRUrl}
          merchantConfig={merchantConfig}
        />
      )}

      {canConfigureMerchant && activeTab === 'config' && (
        <BanglaQRConfigTab
          merchantConfig={merchantConfig}
          setMerchantConfig={setMerchantConfig}
          onSaveConfig={handleSaveConfig}
        />
      )}

      <BanglaQRReceiptModal
        isOpen={showReceiptModal}
        invoice={lastGeneratedInvoice}
        className={className}
        onClose={() => setShowReceiptModal(false)}
      />
    </div>
  );
};

