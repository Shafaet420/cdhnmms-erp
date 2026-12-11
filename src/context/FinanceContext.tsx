import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { FeeStructure, FeeInvoice, AccountingTransaction, PayrollRecord } from '../types';
import { initialFeeStructures, initialInvoices, initialTransactions, initialPayrollRecords } from '../mock/initialData';
import { useERP } from './ERPContext';
import { safeStorage, fetchSettingsBundle, fetchWithAuthRetry } from '../utils/safeStorage';
import { hasFinanceWriteAuthority, hasSensitiveHrAuthority } from '../utils/deletePermissions';

interface FinanceContextType {
  feeStructures: FeeStructure[];
  invoices: FeeInvoice[];
  allInvoices?: FeeInvoice[];
  transactions: AccountingTransaction[];
  allTransactions?: AccountingTransaction[];
  payrollRecords: PayrollRecord[];
  addFeeStructure: (data: Omit<FeeStructure, 'id'>) => FeeStructure;
  updateFeeStructure: (id: string, updated: Partial<FeeStructure>) => void;
  deleteFeeStructure: (id: string) => void;
  addInvoice: (data: Omit<FeeInvoice, 'id' | 'invoice_no'>) => any;
  updateInvoiceStatus: (id: string, status: FeeInvoice['status']) => void;
  cancelOrRefundInvoice: (id: string, mode: 'Cancelled' | 'Refunded', reason: string) => boolean;
  deleteInvoice: (id: string) => void;
  deleteTransaction: (id: string) => void;
  reverseTransaction: (id: string, reason?: string) => AccountingTransaction | null;
  addTransaction: (data: Omit<AccountingTransaction, 'id' | 'voucher_no'> & { voucher_no?: string }, options?: { silent?: boolean }) => any;
  collectFeePayment: (invOrData: any, amount?: number, paymentMethod?: string, transactionId?: string) => FeeInvoice;
  payStudentInvoiceOnline: (params: {
    invoiceId: string;
    paymentMethod: string;
    payerMobile?: string;
    referenceCode?: string;
  }) => Promise<{ success: boolean; invoice?: FeeInvoice; pendingVerification?: boolean; error?: string }>;
  verifyStudentPayment: (
    invoiceId: string,
    action: 'approve' | 'reject',
    reason?: string
  ) => Promise<{ success: boolean; invoice?: FeeInvoice; error?: string }>;
  addPayrollRecord: (data: Omit<PayrollRecord, 'id' | 'payslip_no'>) => PayrollRecord;
  updatePayrollRecord: (id: string, updated: Partial<PayrollRecord>) => void;
  disburseSalary: (payrollId: string, paymentMethod?: 'Cash' | 'bKash' | 'Nagad' | 'Bank Transfer') => void;
  generateMonthlyPayroll: (month: string, year: number, beneficiaries: Array<{ id: string; name_bn: string; designation: string; salary_amount: number; type: 'teacher' | 'staff' }>) => PayrollRecord[];
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

import { normalizeInvoice, normalizeTransaction } from './financeNormalizers';

export { normalizeInvoice, normalizeTransaction };

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { showToast, addAuditLog, institution, activeInstitutionId, issueDocument, issuedDocuments, revokeDocument, currentUserRole, currentUserRoles, currentUserDetails, currentSessionId, moveToRecycleBin, isOnline, setOfflineSyncQueue } = useERP();
  const isSuperAdmin = currentUserRole === 'super_admin' || (Array.isArray(currentUserRoles) && currentUserRoles.includes('super_admin'));
  const actorCtx = { currentUserDetails, currentUserRole, currentUserRoles, activeInstitutionId };
  const canWriteFinance = hasFinanceWriteAuthority(actorCtx);
  const canManagePayroll = hasSensitiveHrAuthority(actorCtx);

  const [feeStructures, setFeeStructures] = useState<FeeStructure[]>(() => {
    const saved = safeStorage.getJSON<FeeStructure[]>('cdhnms_fee_structures', initialFeeStructures);
    if (Array.isArray(saved) && saved.length > 0) {
      const savedInsts = new Set(saved.map((s) => s.institution_id || 'inst-001'));
      const missing = initialFeeStructures.filter(
        (i) => !savedInsts.has(i.institution_id || 'inst-001')
      );
      return missing.length > 0 ? [...saved, ...missing] : saved;
    }
    return initialFeeStructures;
  });

  const [invoices, setInvoices] = useState<FeeInvoice[]>(() => {
    const saved = safeStorage.getJSON<FeeInvoice[]>('cdhnms_invoices', initialInvoices);
    if (Array.isArray(saved) && saved.length > 0) {
      const normalized = saved.map(normalizeInvoice);
      const savedInsts = new Set(normalized.map((i) => i.institution_id || 'inst-001'));
      const missing = initialInvoices.filter(
        (i) => !savedInsts.has(i.institution_id || 'inst-001')
      );
      return missing.length > 0 ? [...normalized, ...missing] : normalized;
    }
    return initialInvoices;
  });

  const [transactions, setTransactions] = useState<AccountingTransaction[]>(() => {
    const saved = safeStorage.getJSON<AccountingTransaction[]>('cdhnms_transactions', initialTransactions);
    if (Array.isArray(saved) && saved.length > 0) {
      const savedInsts = new Set(saved.map((t) => t.institution_id || 'inst-001'));
      const missing = initialTransactions.filter(
        (t) => !savedInsts.has(t.institution_id || 'inst-001')
      );
      return missing.length > 0 ? [...saved, ...missing] : saved;
    }
    return initialTransactions;
  });

  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>(() => {
    const saved = safeStorage.getJSON<PayrollRecord[]>('cdhnms_payroll_records', initialPayrollRecords);
    if (Array.isArray(saved) && saved.length > 0) {
      const savedInsts = new Set(saved.map((p) => p.institution_id || 'inst-001'));
      const missing = initialPayrollRecords.filter(
        (p) => !savedInsts.has(p.institution_id || 'inst-001')
      );
      return missing.length > 0 ? [...saved, ...missing] : saved;
    }
    return initialPayrollRecords;
  });

  useEffect(() => {
    safeStorage.setItem('cdhnms_payroll_records', JSON.stringify(payrollRecords));
  }, [payrollRecords]);

  const currentInstId = activeInstitutionId || institution.id || 'inst-001';

  // Helper to strictly guard cross-institution operations for non-super admins
  const checkTenantAccess = (targetInstId?: string, actionName: string = 'পরিবর্তন'): boolean => {
    if (isSuperAdmin) return true;
    const resolvedTarget = targetInstId || 'inst-001';
    if (resolvedTarget !== currentInstId) {
      showToast(`নিরাপত্তা সতর্কতা: অন্য প্রতিষ্ঠানের ফি বা আর্থিক রেকর্ড ${actionName} করার অনুমতি নেই।`, 'error');
      return false;
    }
    return true;
  };

  // Fetch from PostgreSQL single source of truth via consolidated settings bundle
  useEffect(() => {
    let isMounted = true;
    const fetchFinanceData = async () => {
      const isSelfScopedLearner =
        currentUserRole === 'student' || currentUserRole === 'guardian';

      try {
        const bundleJson = await fetchSettingsBundle(currentInstId);
        if (!isMounted || !bundleJson?.success || !bundleJson?.data) return;
        const bundle = bundleJson.data;

        if (Array.isArray(bundle.feeStructures)) {
          setFeeStructures((prev) => {
            const others = prev.filter((f) => (f.institution_id || 'inst-001') !== currentInstId);
            return [...bundle.feeStructures, ...others];
          });
        }
        if (isSelfScopedLearner) {
          setPayrollRecords([]);
        } else if (Array.isArray(bundle.payrollRecords)) {
          const isSelfScopedEmployee = currentUserRole === 'teacher';
          setPayrollRecords((prev) => {
            if (isSelfScopedEmployee) {
              return bundle.payrollRecords;
            }
            const others = prev.filter((p) => (p.institution_id || 'inst-001') !== currentInstId);
            return [...bundle.payrollRecords, ...others];
          });
        }

        if (!currentSessionId || !currentSessionId.startsWith('cdh_sess.v1.')) {
          return;
        }

        if (Array.isArray(bundle.transactions)) {
          const mapped = bundle.transactions.map(normalizeTransaction);
          setTransactions((prev) => {
            if (isSelfScopedLearner) {
              return mapped;
            }
            const others = prev.filter((t) => (t.institution_id || 'inst-001') !== currentInstId);
            return [...mapped, ...others];
          });
        }

        if (Array.isArray(bundle.invoices)) {
          const mapped = bundle.invoices.map(normalizeInvoice);
          setInvoices((prev) => {
            if (isSelfScopedLearner) {
              return mapped;
            }
            const others = prev.filter((i) => (i.institution_id || 'inst-001') !== currentInstId);
            return [...mapped, ...others];
          });
        }
      } catch (err) {
        console.warn('Finance settings bundle fetch fallback used:', err);
      }
    };
    fetchFinanceData();
    return () => {
      isMounted = false;
    };
  }, [activeInstitutionId, institution.id, currentSessionId, currentUserRole]);

  useEffect(() => {
    safeStorage.setItem('cdhnms_fee_structures', JSON.stringify(feeStructures));
  }, [feeStructures]);

  useEffect(() => {
    // Persist up to 500 invoices to prevent local record loss while respecting storage quota
    const invoicesToPersist = invoices.slice(0, 500);
    safeStorage.setItem('cdhnms_invoices', JSON.stringify(invoicesToPersist));
  }, [invoices]);

  useEffect(() => {
    // Persist up to 500 transactions to prevent local record loss while respecting storage quota
    const txToPersist = transactions.slice(0, 500);
    safeStorage.setItem('cdhnms_transactions', JSON.stringify(txToPersist));
  }, [transactions]);

  const enqueueFinanceOffline = (
    entityType: 'fee_payment' | 'transaction',
    action: 'CREATE' | 'UPDATE',
    summaryBn: string,
    payload: any
  ) => {
    if (!setOfflineSyncQueue) return;
    setOfflineSyncQueue((prev) => [
      {
        id: `q-fin-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        entity_type: entityType as any,
        action,
        summary_bn: summaryBn,
        payload,
        created_at: new Date().toISOString(),
        synced: false,
        retry_count: 0,
      },
      ...prev,
    ]);
  };

  const syncFinanceMutation = async (
    endpoint: string,
    method: 'POST' | 'PUT',
    payload: any,
    targetInstId: string,
    offlineEntity: 'fee_payment' | 'transaction',
    offlineAction: 'CREATE' | 'UPDATE',
    offlineSummary: string
  ) => {
    if (!isOnline) {
      enqueueFinanceOffline(offlineEntity, offlineAction, offlineSummary, payload);
      return;
    }
    try {
      const res = await fetchWithAuthRetry(
        endpoint,
        {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        targetInstId
      );
      if (res.ok) return;
      if (res.status >= 400 && res.status < 500) {
        let errMsg = '';
        try {
          const j = await res.json();
          errMsg = j?.error || '';
        } catch {
          errMsg = '';
        }
        showToast(errMsg || 'সার্ভার অনুমোদন বা ডাটা যাচাই ব্যর্থ হয়েছে।', 'error');
        return;
      }
      throw new Error(`HTTP ${res.status}`);
    } catch (err) {
      console.warn('Finance sync failed, queued offline:', err);
      enqueueFinanceOffline(offlineEntity, offlineAction, offlineSummary, payload);
    }
  };

  const syncFeeStructuresToServer = (allStructures: FeeStructure[], targetInstId: string) => {
    const tenantItems = allStructures.filter((f) => (f.institution_id || 'inst-001') === targetInstId);
    fetchWithAuthRetry(
      '/api/settings/collections',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feeStructures: tenantItems }),
      },
      targetInstId
    )
      .then(async (res) => {
        if (!res.ok && res.status >= 400 && res.status < 500) {
          const j = await res.json().catch(() => null);
          showToast(j?.error || 'ফি স্ট্রাকচার সার্ভারে সংরক্ষণের অনুমতি নেই।', 'error');
        }
      })
      .catch((err) => console.warn('Fee structures sync fallback:', err));
  };

  const syncPayrollRecordsToServer = (allPayroll: PayrollRecord[], targetInstId: string) => {
    const tenantItems = allPayroll.filter((p) => (p.institution_id || 'inst-001') === targetInstId);
    fetchWithAuthRetry(
      '/api/settings/collections',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payrollRecords: tenantItems }),
      },
      targetInstId
    )
      .then(async (res) => {
        if (!res.ok && res.status >= 400 && res.status < 500) {
          const j = await res.json().catch(() => null);
          showToast(j?.error || 'পেরোল ডাটা সার্ভারে সংরক্ষণের অনুমতি নেই।', 'error');
        }
      })
      .catch((err) => console.warn('Payroll records sync fallback:', err));
  };

  const addFeeStructure = (data: Omit<FeeStructure, 'id'>): FeeStructure => {
    if (!canWriteFinance) {
      showToast('অননুমোদিত: ফি কাঠামো যোগ করার অনুমতি আপনার নেই।', 'error');
      return {} as FeeStructure;
    }
    const amountNum = Number(data.amount);
    if (!data.fee_name_bn?.trim() || isNaN(amountNum) || amountNum < 0) {
      showToast('ত্রুটি: ফি খাতের নাম এবং একটি সঠিক অ-ঋণাত্মক পরিমাণ দিন।', 'error');
      return {} as FeeStructure;
    }
    const targetInst = data.institution_id || currentInstId;
    if (!checkTenantAccess(targetInst, 'ফি কাঠামো যোগ')) return {} as FeeStructure;
    const newStructure: FeeStructure = {
      ...data,
      fee_name_bn: data.fee_name_bn.trim(),
      amount: amountNum,
      id: `fee-str-${Date.now()}`,
      institution_id: targetInst,
      is_active: data.is_active !== undefined ? data.is_active : true,
    };
    setFeeStructures((prev) => {
      const next = [newStructure, ...prev];
      syncFeeStructuresToServer(next, targetInst);
      return next;
    });
    showToast(`নতুন ফি '${newStructure.fee_name_bn || 'ফি হেড'}' সফলভাবে যুক্ত হয়েছে।`, 'success');
    addAuditLog('CREATE', 'FEE_FINANCE_MANAGEMENT', newStructure.id, `নতুন ফি স্কেল যুক্ত: ${newStructure.fee_name_bn} (৳${newStructure.amount})`);
    return newStructure;
  };

  const updateFeeStructure = (id: string, updated: Partial<FeeStructure>) => {
    if (!canWriteFinance) {
      showToast('অননুমোদিত: ফি কাঠামো সম্পাদনার অনুমতি আপনার নেই।', 'error');
      return;
    }
    const target = feeStructures.find((f) => f.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return;
    if (updated.amount !== undefined && (isNaN(Number(updated.amount)) || Number(updated.amount) < 0)) {
      showToast('ত্রুটি: ফি-এর পরিমাণ অ-ঋণাত্মক সংখ্যা হতে হবে।', 'error');
      return;
    }
    const targetInst = target.institution_id || currentInstId;
    setFeeStructures((prev) => {
      const next = prev.map((f) => (f.id === id ? { ...f, ...updated, institution_id: targetInst } : f));
      syncFeeStructuresToServer(next, targetInst);
      return next;
    });
    showToast('ফি এর তথ্য সফলভাবে আপডেট করা হয়েছে।', 'success');
    addAuditLog('UPDATE', 'FEE_FINANCE_MANAGEMENT', id, `ফি স্কেল আপডেট করা হয়েছে: ${updated.fee_name_bn || target.fee_name_bn}`);
  };

  const deleteFeeStructure = (id: string) => {
    if (!canWriteFinance) {
      showToast('অননুমোদিত: ফি কাঠামো মুছে ফেলার অনুমতি আপনার নেই।', 'error');
      return;
    }
    const target = feeStructures.find((f) => f.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'মুছে ফেলা')) return;
    const targetInst = target.institution_id || currentInstId;
    setFeeStructures((prev) => {
      const next = prev.filter((f) => f.id !== id);
      syncFeeStructuresToServer(next, targetInst);
      return next;
    });
    moveToRecycleBin({
      item_type: 'transaction',
      item_id: id,
      item_name: target.fee_name_bn || 'ফি কাঠামো',
      item_subtext: `পরিমাণ: ৳${target.amount} | শ্রেণি: ${target.class_id}`,
      item_data: target,
      institution_id: target.institution_id,
      reason: 'ফি কাঠামো থেকে মোছা হয়েছে',
    });
  };

  // Listen to Recycle Bin Restore and Database Restore Events
  useEffect(() => {
    const handleRestore = (e: any) => {
      const item = e.detail;
      if (!item) return;
      const targetInstId = item.institution_id || item.item_data?.institution_id || currentInstId || 'inst-001';
      if (item.item_type === 'transaction' && item.item_data) {
        if (item.item_data.amount !== undefined && item.item_data.fee_name_bn !== undefined) {
          setFeeStructures((prev) => {
            if (prev.some((f) => f.id === item.item_data.id)) return prev;
            const next = [item.item_data, ...prev];
            syncFeeStructuresToServer(next, targetInstId);
            return next;
          });
        } else if (item.item_data.voucher_no || item.item_data.amount !== undefined) {
          setTransactions((prev) => {
            if (prev.some((t) => t.id === item.item_data.id)) return prev;
            return [item.item_data, ...prev];
          });
          fetchWithAuthRetry(
            '/api/finance/transactions',
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ ...item.item_data, institution_id: targetInstId }),
            },
            targetInstId
          ).catch((err) => console.warn('API sync fallback:', err));
        }
      } else if (item.item_type === 'invoice' && item.item_data) {
        setInvoices((prev) => {
          if (prev.some((inv) => inv.id === item.item_data.id)) return prev;
          return [item.item_data, ...prev];
        });
        fetchWithAuthRetry(
          '/api/finance/invoices',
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
      const mergeTenantList = <T extends { id: string; institution_id?: string }>(prev: T[], incoming: T[]) => {
        const incomingIds = new Set(incoming.map((item) => item.id));
        const otherTenants = prev.filter(
          (item) => (item.institution_id || 'inst-001') !== restoredInst && !incomingIds.has(item.id)
        );
        return [...incoming, ...otherTenants];
      };
      if (Array.isArray(payload.transactions)) {
        setTransactions((prev) => mergeTenantList(prev, payload.transactions));
      }
      if (Array.isArray(payload.invoices)) {
        setInvoices((prev) => mergeTenantList(prev, payload.invoices));
      }
      if (Array.isArray(payload.feeStructures)) {
        setFeeStructures((prev) => mergeTenantList(prev, payload.feeStructures));
      }
      if (Array.isArray(payload.payrollRecords)) {
        setPayrollRecords((prev) => mergeTenantList(prev, payload.payrollRecords));
      }
    };

    window.addEventListener('cdhnms_recycle_bin_restore', handleRestore);
    window.addEventListener('cdhnms_database_restored', handleDatabaseRestored);
    return () => {
      window.removeEventListener('cdhnms_recycle_bin_restore', handleRestore);
      window.removeEventListener('cdhnms_database_restored', handleDatabaseRestored);
    };
  }, [currentInstId]);

  const getNextSequence = (items: any[], field: string, fallbackBase: number): number => {
    let maxSeq = fallbackBase;
    for (const item of items) {
      const raw = String(item?.[field] || '');
      const matches = raw.match(/\d+/g);
      if (matches && matches.length >= 2) {
        const candidate = parseInt(matches[1], 10);
        if (!isNaN(candidate) && candidate > maxSeq) {
          maxSeq = candidate;
        }
      }
    }
    return maxSeq + 1;
  };

  const addInvoice = (data: Omit<FeeInvoice, 'id' | 'invoice_no'>): any => {
    if (!canWriteFinance) {
      showToast('অননুমোদিত: নতুন ইনভয়েস তৈরি করার অনুমতি আপনার নেই।', 'error');
      return null;
    }
    const targetInst = data.institution_id || currentInstId;
    if (!checkTenantAccess(targetInst, 'ইনভয়েস তৈরি')) return null;
    const nextNum = getNextSequence(invoices, 'invoice_no', invoices.length);
    const year = new Date().getFullYear();
    const invoice_no = `INV-${year}-${String(nextNum).padStart(4, '0')}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`;
    const totalAmt = Number(data.total_amount ?? 0);
    const paidAmt = Number(data.paid_amount ?? 0);
    const waiverAmt = Number((data as any).waiver_discount ?? (data as any).discount_amount ?? 0);
    const dueAmt = data.due_amount !== undefined ? Number(data.due_amount) : Math.max(0, totalAmt - waiverAmt - paidAmt);
    const newInvoice: FeeInvoice = {
      ...data,
      id: `inv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      institution_id: targetInst,
      invoice_no,
      total_amount: totalAmt,
      paid_amount: paidAmt,
      due_amount: dueAmt,
      status: data.status || (dueAmt === 0 ? 'Paid' : paidAmt > 0 ? 'Partial' : 'Unpaid'),
    };
    setInvoices((prev) => [newInvoice, ...prev]);

    void syncFinanceMutation(
      '/api/finance/invoices',
      'POST',
      newInvoice,
      targetInst,
      'fee_payment',
      'CREATE',
      `ইনভয়েস: ${invoice_no} (${newInvoice.student_name})`
    );

    showToast('নতুন ইনভয়েস তৈরি করা হয়েছে।', 'success');
    addAuditLog('CREATE', 'FEE_FINANCE_MANAGEMENT', newInvoice.id, `নতুন ইনভয়েস তৈরি করা হয়েছে: ${invoice_no}`);
    return newInvoice;
  };

  const updateInvoiceStatus = (id: string, status: FeeInvoice['status']) => {
    if (!canWriteFinance) {
      showToast('অননুমোদিত: ইনভয়েস স্ট্যাটাস পরিবর্তনের অনুমতি আপনার নেই।', 'error');
      return;
    }
    const target = invoices.find((inv) => inv.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'স্ট্যাটাস পরিবর্তন')) return;

    if (target.status === 'Cancelled' || target.status === 'Refunded') {
      showToast('বাতিল বা রিফান্ডকৃত ইনভয়েসের স্ট্যাটাস পরিবর্তন করা যাবে না।', 'warning');
      return;
    }

    if (status === 'Cancelled' || status === 'Refunded') {
      cancelOrRefundInvoice(id, status, status === 'Refunded' ? 'হিসাব শাখা কর্তৃক রিফান্ড' : 'হিসাব শাখা কর্তৃক বাতিল');
      return;
    }

    if (target.status === status && target.verification_status !== 'Pending_Verification') {
      showToast('ইনভয়েসটি ইতিমধ্যেই এই অবস্থায় রয়েছে।', 'info');
      return;
    }

    const waiver = Math.max(0, Number(target.waiver_discount ?? target.discount_amount ?? 0) || 0);
    const netPayable = Math.max(0, (Number(target.total_amount) || 0) - waiver);
    const prevPaid = Math.max(0, Number(target.paid_amount || 0));
    const newlyPaid = status === 'Paid' ? Math.max(0, netPayable - prevPaid) : 0;
    const reversedPaid = status === 'Unpaid' ? prevPaid : 0;
    const todayDate = new Date().toISOString().split('T')[0];

    const updatedInvoice: FeeInvoice = {
      ...target,
      status,
      paid_amount: status === 'Paid' ? netPayable : status === 'Unpaid' ? 0 : target.paid_amount,
      due_amount: status === 'Paid' ? 0 : status === 'Unpaid' ? netPayable : target.due_amount,
      payment_date: status === 'Paid' ? todayDate : target.payment_date,
      verification_status: status === 'Paid' ? 'Verified' : target.verification_status,
    };
    setInvoices((prev) =>
      prev.map((inv) => (inv.id === id ? updatedInvoice : inv))
    );
    const targetInst = target.institution_id || currentInstId;
    void syncFinanceMutation(
      `/api/finance/invoices/${encodeURIComponent(target.id)}`,
      'PUT',
      updatedInvoice,
      targetInst,
      'fee_payment',
      'UPDATE',
      `ইনভয়েস আপডেট: ${updatedInvoice.invoice_no} (${status})`
    );

    if (status === 'Unpaid' && reversedPaid > 0) {
      addTransaction(
        {
          institution_id: targetInst,
          type: 'Expense',
          category_head: 'ফি স্ট্যাটাস সংশোধন (রিভার্সাল)',
          amount: reversedPaid,
          date: todayDate,
          description: `${updatedInvoice.student_name} (${updatedInvoice.student_id})-এর রশিদ ${updatedInvoice.invoice_no} অপরিশোধিত হিসেবে সংশোধনের বিপরীত এন্ট্রি`,
          payment_method: updatedInvoice.payment_method || 'Cash',
          handled_by: currentUserDetails?.name || 'হিসাব শাখা',
          reference_invoice_no: updatedInvoice.invoice_no,
          student_id: updatedInvoice.student_id,
        },
        { silent: true }
      );
    }

    if (status === 'Paid' && newlyPaid > 0) {
      addTransaction(
        {
          institution_id: targetInst,
          type: 'Income',
          category_head: 'শিক্ষার্থী ফি আদায় (অনুমোদিত)',
          amount: newlyPaid,
          date: todayDate,
          description: `${updatedInvoice.student_name} (${updatedInvoice.student_id}) এর ${updatedInvoice.month} ফি অনুমোদন ও আদায় (রশিদ: ${updatedInvoice.invoice_no})`,
          payment_method: updatedInvoice.payment_method || 'Cash',
          handled_by: updatedInvoice.collected_by || currentUserDetails?.name || 'হিসাব শাখা',
          reference_invoice_no: updatedInvoice.invoice_no,
          student_id: updatedInvoice.student_id,
        },
        { silent: true }
      );
      if (issueDocument) {
        (issueDocument as any)({
          institution_id: targetInst,
          document_type: 'Fee Receipt' as any,
          serial_no: updatedInvoice.invoice_no,
          recipient_id: updatedInvoice.student_id,
          recipient_name: updatedInvoice.student_name,
          class_or_designation: updatedInvoice.class_id,
          issue_date: todayDate,
          qr_token: updatedInvoice.qr_token || `QR-REC-${updatedInvoice.invoice_no}-VERIFIED`,
          status: 'Valid',
          meta_payload: {
            invoice_no: updatedInvoice.invoice_no,
            student_id: updatedInvoice.student_id,
            student_name: updatedInvoice.student_name,
            class_id: updatedInvoice.class_id,
            month: updatedInvoice.month,
            year: updatedInvoice.year,
            paid_amount: updatedInvoice.paid_amount,
            total_amount: updatedInvoice.total_amount,
            due_amount: updatedInvoice.due_amount,
            payment_method: updatedInvoice.payment_method,
            collected_by: updatedInvoice.collected_by || 'হিসাব শাখা',
          },
          digital_signature_present: true,
        });
      }
    }

    addAuditLog('UPDATE', 'FEE_FINANCE_MANAGEMENT', id, `ইনভয়েস স্ট্যাটাস আপডেট করা হয়েছে: ${status}`);
    showToast(
      status === 'Paid' && target.verification_status === 'Pending_Verification'
        ? `ইনভয়েস ${updatedInvoice.invoice_no}-এর পেমেন্ট সফলভাবে যাচাই ও অনুমোদন করা হয়েছে।`
        : 'ইনভয়েস স্ট্যাটাস আপডেট করা হয়েছে।',
      'success'
    );
  };

  const addTransaction = (
    data: Omit<AccountingTransaction, 'id' | 'voucher_no'> & { voucher_no?: string },
    options?: { silent?: boolean; skipServerSync?: boolean }
  ): any => {
    if (!options?.skipServerSync && !canWriteFinance) {
      showToast('অননুমোদিত: হিসাব লেনদেন যুক্ত করার অনুমতি আপনার নেই।', 'error');
      return null;
    }
    if (typeof data.amount !== 'number' || isNaN(data.amount) || data.amount <= 0) {
      showToast('ত্রুটি: লেনদেনের পরিমাণ একটি ধনাত্মক সংখ্যা হতে হবে। ঋণাত্মক বা অবৈধ মান গ্রহণযোগ্য নয়।', 'error');
      return null;
    }

    const targetInst = data.institution_id || currentInstId;
    if (!checkTenantAccess(targetInst, 'ভাউচার এন্ট্রি')) return null;
    const nextNum = getNextSequence(transactions, 'voucher_no', transactions.length + 44);
    const prefix = data.type === 'Income' ? 'CR' : 'DR';
    const suffix = Math.random().toString(36).substring(2, 4).toUpperCase();
    const voucher_no = data.voucher_no || `${prefix}-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}-${suffix}`;
    const normalizedDate = String(data.date || new Date().toISOString().split('T')[0]).slice(0, 10);

    const newTx: AccountingTransaction = {
      payment_method: 'Cash',
      handled_by: 'হিসাব শাখা',
      ...data,
      date: normalizedDate,
      id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      institution_id: targetInst,
      voucher_no,
    };
    setTransactions((prev) => [newTx, ...prev]);

    if (!options?.skipServerSync) {
      void syncFinanceMutation(
        '/api/finance/transactions',
        'POST',
        newTx,
        targetInst,
        'transaction',
        'CREATE',
        `ভাউচার: ${voucher_no} (৳${newTx.amount})`
      );
    }

    if (!options?.silent) {
      showToast('নতুন ট্রানজ্যাকশন রেকর্ড করা হয়েছে।', 'success');
    }
    addAuditLog('CREATE', 'ACCOUNTING_PORTAL', newTx.id, `নতুন ভাউচার রেকর্ড করা হয়েছে: ${voucher_no} (${data.amount} BDT)`);
    return newTx;
  };

  // Immutable financial audit policy: records a Contra/Reversal entry instead of hard-deleting DB vouchers
  const reverseTransaction = (id: string, reason?: string): AccountingTransaction | null => {
    if (!canWriteFinance) {
      showToast('অননুমোদিত: বিপরীত (Contra) ভাউচার তৈরি করার অনুমতি আপনার নেই।', 'error');
      return null;
    }
    const target = transactions.find((t) => t.id === id || t.voucher_no === id);
    if (!target) return null;
    if (!checkTenantAccess(target.institution_id, 'ভাউচার রিভার্সাল')) return null;

    const existingContra = transactions.find(
      (t) => (t as any).reversed_voucher_no === target.voucher_no
    );
    if (existingContra) {
      showToast(`ভাউচার ${target.voucher_no}-এর বিপরীতে ইতিমধ্যেই রিভার্সাল (${existingContra.voucher_no}) যুক্ত রয়েছে।`, 'warning');
      return null;
    }

    const cleanReason = String(reason || 'হিসাব সংশোধনী রিভার্সাল').trim().slice(0, 240);
    const reverseType: 'Income' | 'Expense' = target.type === 'Income' ? 'Expense' : 'Income';
    const contraTx = addTransaction(
      {
        institution_id: target.institution_id || currentInstId,
        type: reverseType,
        category_head: `ভাউচার রিভার্সাল (Contra: ${target.voucher_no})`,
        amount: Math.max(0, Number(target.amount) || 0),
        date: new Date().toISOString().split('T')[0],
        description: `মূল ভাউচার ${target.voucher_no} (${target.category_head || target.head || ''}) রিভার্সাল | কারণ: ${cleanReason}`,
        payment_method: target.payment_method || 'Cash',
        handled_by: currentUserDetails?.name || 'হিসাব শাখা',
        reversed_voucher_no: target.voucher_no,
      } as any,
      { silent: true }
    );
    if (contraTx) {
      addAuditLog(
        'UPDATE',
        'ACCOUNTING_PORTAL',
        target.id,
        `অডিট-সুরক্ষিত রিভার্সাল: মূল ভাউচার ${target.voucher_no}-এর বিপরীতে ${contraTx.voucher_no} (৳${target.amount}) যুক্ত হয়েছে।`
      );
      showToast(
        `ভাউচার ${target.voucher_no}-এর বিপরীতে অডিট-সুরক্ষিত Contra ভাউচার (${contraTx.voucher_no}) সংরক্ষিত হয়েছে।`,
        'success'
      );
    }
    return contraTx;
  };

  const deleteTransaction = (id: string) => {
    const target = transactions.find((t) => t.id === id || t.voucher_no === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'ভাউচার মুছে ফেলা')) return;
    showToast(
      'অপরিবর্তনীয় অডিট নীতি: আর্থিক ভাউচার স্থায়ীভাবে মুছে ফেলা যায় না। বিপরীত (Contra) ভাউচার তৈরি করুন।',
      'warning'
    );
  };

  const cancelOrRefundInvoice = (
    id: string,
    mode: 'Cancelled' | 'Refunded',
    reason: string
  ): boolean => {
    if (!canWriteFinance) {
      showToast('অননুমোদিত: ইনভয়েস বাতিল বা রিফান্ড করার অনুমতি আপনার নেই।', 'error');
      return false;
    }
    const target = invoices.find((inv) => inv.id === id || inv.invoice_no === id);
    if (!target) return false;
    if (!checkTenantAccess(target.institution_id, 'ইনভয়েস বাতিল/রিফান্ড')) return false;

    if (target.status === 'Cancelled' || target.status === 'Refunded') {
      showToast(`ইনভয়েস ${target.invoice_no} ইতিমধ্যেই বাতিল বা রিফান্ড করা হয়েছে।`, 'warning');
      return false;
    }

    const cleanReason = String(reason || '').trim().slice(0, 400);
    if (!cleanReason) {
      showToast('ইনভয়েস বাতিল বা রিফান্ড করার একটি সুনির্দিষ্ট কারণ লিখুন।', 'error');
      return false;
    }

    const targetInst = target.institution_id || currentInstId;
    const prevPaid = Math.max(0, Number(target.paid_amount || 0));
    const effectiveMode: 'Cancelled' | 'Refunded' = prevPaid > 0 && mode === 'Cancelled' ? 'Refunded' : mode;
    const todayDate = new Date().toISOString().split('T')[0];
    const actorName = currentUserDetails?.name || 'হিসাব শাখা';

    let contraVoucherNo: string | undefined;
    if (prevPaid > 0) {
      const contraTx = addTransaction(
        {
          institution_id: targetInst,
          type: 'Expense',
          category_head: effectiveMode === 'Refunded' ? 'ফি রিফান্ড (Contra)' : 'রশিদ বাতিল রিভার্সাল (Contra)',
          amount: prevPaid,
          date: todayDate,
          description: `${target.student_name} (${target.student_id})-এর রশিদ ${target.invoice_no} ${effectiveMode === 'Refunded' ? 'রিফান্ড' : 'বাতিল'} | কারণ: ${cleanReason}`,
          payment_method: target.payment_method || 'Cash',
          handled_by: actorName,
          status: 'Refunded',
          reference_invoice_no: target.invoice_no,
          student_id: target.student_id,
        },
        { silent: true }
      );
      contraVoucherNo = contraTx?.voucher_no;
    }

    const updatedInvoice: FeeInvoice = {
      ...target,
      status: effectiveMode,
      due_amount: 0,
      cancel_reason: effectiveMode === 'Cancelled' ? cleanReason : target.cancel_reason,
      refund_reason: effectiveMode === 'Refunded' ? cleanReason : target.refund_reason,
      cancelled_at: new Date().toISOString(),
      cancelled_by: actorName,
      contra_voucher_no: contraVoucherNo || target.contra_voucher_no,
    };

    setInvoices((prev) =>
      prev.map((inv) => (inv.id === target.id || inv.invoice_no === target.invoice_no ? updatedInvoice : inv))
    );

    void syncFinanceMutation(
      `/api/finance/invoices/${encodeURIComponent(target.id)}`,
      'PUT',
      updatedInvoice,
      targetInst,
      'fee_payment',
      'UPDATE',
      `ইনভয়েস ${effectiveMode === 'Refunded' ? 'রিফান্ড' : 'বাতিল'}: ${target.invoice_no}`
    );

    // Cross-module sync: revoke issued Fee Receipt in Document Engine so QR verification reflects revocation
    if (revokeDocument && Array.isArray(issuedDocuments)) {
      const matchedDoc = issuedDocuments.find(
        (d: any) =>
          (d.serial_no === target.invoice_no || (target.qr_token && d.qr_token === target.qr_token)) &&
          (!d.institution_id || d.institution_id === targetInst)
      );
      if (matchedDoc?.id && matchedDoc.status !== 'Revoked') {
        revokeDocument(matchedDoc.id, `${effectiveMode === 'Refunded' ? 'ফি রিফান্ড' : 'রশিদ বাতিল'}: ${cleanReason}`);
      }
    }

    addAuditLog(
      'UPDATE',
      'FEE_FINANCE_MANAGEMENT',
      target.id,
      `ইনভয়েস ${target.invoice_no} ${effectiveMode === 'Refunded' ? 'রিফান্ড' : 'বাতিল'} করা হয়েছে (কারণ: ${cleanReason})${contraVoucherNo ? ` | রিভার্সাল ভাউচার: ${contraVoucherNo}` : ''}`
    );
    showToast(
      contraVoucherNo
        ? `ইনভয়েস ${target.invoice_no} রিফান্ড সম্পন্ন এবং ক্যাশবুকে বিপরীত ভাউচার (${contraVoucherNo}) যুক্ত হয়েছে।`
        : `ইনভয়েস ${target.invoice_no} নিরাপদে বাতিল (Cancelled) করা হয়েছে।`,
      'success'
    );
    return true;
  };

  // Backwards-compatible wrapper: never hard-deletes financial records (preserves immutable audit trail)
  const deleteInvoice = (id: string) => {
    const target = invoices.find((inv) => inv.id === id || inv.invoice_no === id);
    if (!target) return;
    const mode: 'Cancelled' | 'Refunded' = Number(target.paid_amount || 0) > 0 ? 'Refunded' : 'Cancelled';
    cancelOrRefundInvoice(id, mode, 'ফি ম্যানেজমেন্ট থেকে বাতিল/রিফান্ড করা হয়েছে');
  };

  const collectFeePayment = (
    invOrData: any,
    paidAmountParam?: number,
    paymentMethodParam?: string,
    transactionIdParam?: string
  ): FeeInvoice => {
    // If called like: collectFeePayment(inv.id, amount, 'bKash', 'TXN-123')
    if (typeof invOrData === 'string') {
      if (!canWriteFinance) {
        showToast('অননুমোদিত: ফি আদায় ও ইনভয়েস হালনাগাদ করার অনুমতি আপনার নেই।', 'error');
        return {} as FeeInvoice;
      }
      const targetId = invOrData;
      const matchedInv = invoices.find((i) => i.id === targetId || i.invoice_no === targetId);
      if (!matchedInv) {
        showToast('ত্রুটি: সংশ্লিষ্ট ইনভয়েসটি খুঁজে পাওয়া যায়নি।', 'error');
        return {} as FeeInvoice;
      }
      if (!checkTenantAccess(matchedInv.institution_id, 'ফি আদায়')) {
        return matchedInv;
      }
      const paidAmt = paidAmountParam ?? (matchedInv.due_amount || matchedInv.total_amount || 0);

      if (typeof paidAmt !== 'number' || isNaN(paidAmt) || paidAmt <= 0) {
        showToast('ত্রুটি: আদায়কৃত ফির পরিমাণ একটি ধনাত্মক সংখ্যা হতে হবে।', 'error');
        return matchedInv;
      }

      const currentPaid = Number(matchedInv.paid_amount || 0);
      const totalAmount = Number(matchedInv.total_amount || paidAmt);
      const waiver = Number((matchedInv as any).waiver_discount ?? (matchedInv as any).discount_amount ?? 0);
      const netPayable = Math.max(0, totalAmount - waiver);
      const remainingDue = Math.max(0, netPayable - currentPaid);

      if (matchedInv.status === 'Cancelled' || matchedInv.status === 'Refunded') {
        showToast('বাতিল বা রিফান্ডকৃত ইনভয়েসে ফি আদায় করা যাবে না।', 'error');
        return matchedInv;
      }

      if (matchedInv.status === 'Paid' || remainingDue <= 0) {
        showToast('এই ইনভয়েসের সম্পূর্ণ ফি ইতিমধ্যে পরিশোধ করা হয়েছে।', 'info');
        return matchedInv;
      }

      const effectivePaidAmt = Math.min(paidAmt, remainingDue);
      const newPaid = currentPaid + effectivePaidAmt;
      const newDue = Math.max(0, netPayable - newPaid);
      const computedStatus: FeeInvoice['status'] = newDue === 0 ? 'Paid' : (newPaid > 0 ? 'Partial' : 'Unpaid');
      const targetInst = matchedInv.institution_id || currentInstId;

      const updatedInvoice: FeeInvoice = {
        ...matchedInv,
        paid_amount: newPaid,
        due_amount: newDue,
        status: computedStatus,
        payment_method: paymentMethodParam || matchedInv.payment_method || 'bKash',
        payment_date: new Date().toISOString().split('T')[0],
        transaction_id: transactionIdParam || matchedInv.transaction_id,
      };

      setInvoices((prev) =>
        prev.map((i) => (i.id === targetId || i.invoice_no === targetId ? updatedInvoice : i))
      );

      const endpoint = `/api/finance/invoices/${encodeURIComponent(updatedInvoice.invoice_no || updatedInvoice.id)}`;
      void syncFinanceMutation(
        endpoint,
        'PUT',
        updatedInvoice,
        targetInst,
        'fee_payment',
        'UPDATE',
        `ফি আদায়: ${updatedInvoice.student_name} (৳${effectivePaidAmt})`
      );

      addTransaction(
        {
          institution_id: targetInst,
          type: 'Income',
          category_head: 'শিক্ষার্থী ফি আদায় (বকেয়া/অনলাইন)',
          amount: effectivePaidAmt,
          date: new Date().toISOString().split('T')[0],
          description: `${updatedInvoice.student_name} (${updatedInvoice.student_id}) এর ফি পরিশোধ (${paymentMethodParam || 'অনলাইন'}, রশিদ: ${updatedInvoice.invoice_no})`,
          payment_method: paymentMethodParam || 'bKash',
          handled_by: updatedInvoice.collected_by || currentUserDetails?.name || 'হিসাব শাখা',
          reference_invoice_no: updatedInvoice.invoice_no,
          student_id: updatedInvoice.student_id,
        },
        { silent: true }
      );

      if (issueDocument) {
        (issueDocument as any)({
          institution_id: targetInst,
          document_type: 'Fee Receipt' as any,
          serial_no: updatedInvoice.invoice_no,
          recipient_id: updatedInvoice.student_id,
          recipient_name: updatedInvoice.student_name,
          class_or_designation: updatedInvoice.class_id,
          issue_date: updatedInvoice.payment_date || new Date().toISOString().split('T')[0],
          qr_token: updatedInvoice.qr_token || `QR-REC-${updatedInvoice.invoice_no}-VERIFIED`,
          status: 'Valid',
          meta_payload: {
            invoice_no: updatedInvoice.invoice_no,
            student_id: updatedInvoice.student_id,
            student_name: updatedInvoice.student_name,
            class_id: updatedInvoice.class_id,
            month: updatedInvoice.month,
            year: updatedInvoice.year,
            paid_amount: updatedInvoice.paid_amount,
            total_amount: updatedInvoice.total_amount,
            due_amount: updatedInvoice.due_amount,
            payment_method: updatedInvoice.payment_method,
            collected_by: updatedInvoice.collected_by || 'হিসাব শাখা',
          },
          digital_signature_present: true,
        });
      }

      addAuditLog('UPDATE', 'FEE_COLLECTION', updatedInvoice.invoice_no, `${updatedInvoice.student_name} এর ৳${effectivePaidAmt} বকেয়া/ফি আদায় সম্পন্ন।`);
      showToast(`৳${effectivePaidAmt.toLocaleString()} ফি আদায় সম্পন্ন হয়েছে (রশিদ: ${updatedInvoice.invoice_no})।`, 'success');
      return updatedInvoice;
    }

    // Otherwise called with data object: collectFeePayment(data)
    const skipServerSync = Boolean(invOrData?._skipServerSync);
    if (!skipServerSync && !canWriteFinance) {
      showToast('অননুমোদিত: ফি আদায় বা ইনভয়েস তৈরি করার অনুমতি আপনার নেই।', 'error');
      return {} as FeeInvoice;
    }
    const { _skipServerSync, ...cleanInvData } = invOrData || {};
    const rawPaidAmt = Number(cleanInvData.paid_amount ?? 0);
    const totalAmt = Number(cleanInvData.total_amount ?? 0);
    const rawWaiver = Number(cleanInvData.waiver_discount ?? cleanInvData.discount_amount ?? 0);
    if (isNaN(rawPaidAmt) || rawPaidAmt < 0 || isNaN(totalAmt) || totalAmt < 0 || isNaN(rawWaiver) || rawWaiver < 0) {
      showToast('ত্রুটি: ফির পরিমাণ ও ছাড় অবশ্যই সঠিক অ-ঋণাত্মক সংখ্যা হতে হবে।', 'error');
      return {} as FeeInvoice;
    }
    if (totalAmt <= 0 && rawPaidAmt <= 0) {
      showToast('ত্রুটি: মোট ফি বা পরিশোধের পরিমাণ শূন্যের বেশি হতে হবে।', 'error');
      return {} as FeeInvoice;
    }

    const waiver = totalAmt > 0 ? Math.min(totalAmt, rawWaiver) : 0;
    const netPayable = totalAmt > 0 ? Math.max(0, totalAmt - waiver) : rawPaidAmt;
    const paidAmt = totalAmt > 0 ? Math.min(rawPaidAmt, netPayable) : rawPaidAmt;

    const targetInst = cleanInvData.institution_id || currentInstId;
    if (!checkTenantAccess(targetInst, 'ফি আদায়')) {
      return {} as FeeInvoice;
    }
    const nextNum = getNextSequence(invoices, 'invoice_no', invoices.length + 884);
    const invoice_no = cleanInvData.invoice_no || `REC-${new Date().getFullYear()}-${nextNum}-${Math.random().toString(36).substring(2, 4).toUpperCase()}`;
    const qr_token = cleanInvData.qr_token || `QR-REC-${invoice_no}-VERIFIED`;
    const computedDue = Math.max(0, netPayable - paidAmt);
    const computedStatus: FeeInvoice['status'] = cleanInvData.status || (computedDue === 0 ? 'Paid' : (paidAmt > 0 ? 'Partial' : 'Unpaid'));

    const newInvoice: FeeInvoice = {
      ...cleanInvData,
      id: cleanInvData.id || `inv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      institution_id: targetInst,
      invoice_no,
      qr_token,
      total_amount: totalAmt || paidAmt,
      waiver_discount: waiver > 0 ? waiver : undefined,
      paid_amount: paidAmt,
      due_amount: computedDue,
      status: computedStatus,
      payment_date: cleanInvData.payment_date || new Date().toISOString().split('T')[0],
      year: cleanInvData.year || new Date().getFullYear(),
      items: cleanInvData.items || [{ head_id: 'ft-01', head_name: 'মাসিক ফি', amount: totalAmt || paidAmt }],
    };

    setInvoices((prev) => {
      const deduped = prev.filter((inv) => inv.id !== newInvoice.id && inv.invoice_no !== newInvoice.invoice_no);
      return [newInvoice, ...deduped];
    });

    if (!skipServerSync) {
      void syncFinanceMutation(
        '/api/finance/invoices',
        'POST',
        newInvoice,
        targetInst,
        'fee_payment',
        'CREATE',
        `ফি রশিদ: ${invoice_no} (${newInvoice.student_name})`
      );
    }

    if (newInvoice.paid_amount > 0) {
      addTransaction(
        {
          institution_id: targetInst,
          type: 'Income',
          category_head: 'শিক্ষার্থী ফি আদায়',
          amount: newInvoice.paid_amount,
          date: newInvoice.payment_date || new Date().toISOString().split('T')[0],
          description: `${newInvoice.student_name} (${newInvoice.student_id}) এর ${newInvoice.month} ফি আদায় (রশিদ: ${invoice_no})`,
          payment_method: newInvoice.payment_method,
          handled_by: newInvoice.collected_by || currentUserDetails?.name || 'হিসাব শাখা',
          reference_invoice_no: invoice_no,
          student_id: newInvoice.student_id,
        },
        { silent: true, skipServerSync }
      );

      // Automatically register in Document Engine
      if (issueDocument) {
        (issueDocument as any)({
          institution_id: targetInst,
          document_type: 'Fee Receipt' as any,
          serial_no: invoice_no,
          recipient_id: newInvoice.student_id,
          recipient_name: newInvoice.student_name,
          class_or_designation: newInvoice.class_id,
          issue_date: newInvoice.payment_date || new Date().toISOString().split('T')[0],
          qr_token: qr_token,
          status: 'Valid',
          meta_payload: {
            invoice_no,
            student_id: newInvoice.student_id,
            student_name: newInvoice.student_name,
            class_id: newInvoice.class_id,
            month: newInvoice.month,
            year: newInvoice.year,
            paid_amount: newInvoice.paid_amount,
            total_amount: newInvoice.total_amount,
            due_amount: newInvoice.due_amount,
            payment_method: newInvoice.payment_method,
            collected_by: newInvoice.collected_by || 'হিসাব শাখা',
          },
          digital_signature_present: true,
        });
      }
    }

    if (newInvoice.paid_amount > 0) {
      addAuditLog('CREATE', 'FEE_COLLECTION', invoice_no, `${newInvoice.student_name} এর ৳${newInvoice.paid_amount} ফি রশিদ তৈরি সম্পন্ন।`);
      showToast(`ফি রশিদ ${invoice_no} (৳${newInvoice.paid_amount.toLocaleString()}) সফলভাবে তৈরি ও আদায় সম্পন্ন হয়েছে।`, 'success');
    } else {
      addAuditLog('CREATE', 'FEE_INVOICE', invoice_no, `${newInvoice.student_name} এর ৳${newInvoice.due_amount} বকেয়া ইনভয়েস যুক্ত হয়েছে।`);
      showToast(`বকেয়া ইনভয়েস ${invoice_no} (৳${newInvoice.due_amount.toLocaleString()}) ফি লেজারে যুক্ত হয়েছে।`, 'info');
    }
    return newInvoice;
  };

  const addPayrollRecord = (data: Omit<PayrollRecord, 'id' | 'payslip_no'>): PayrollRecord => {
    if (!canManagePayroll) {
      showToast('অননুমোদিত: পেরোল তৈরি করার অনুমতি শুধুমাত্র হিসাবরক্ষক বা প্রশাসকের।', 'error');
      return {} as PayrollRecord;
    }
    const basic = Number(data.basic_salary ?? 0);
    const housing = Number(data.housing_allowance ?? 0);
    const medical = Number(data.medical_allowance ?? 0);
    const bonus = Number(data.special_bonus ?? 0);
    const attendanceDed = Number(data.attendance_deduction ?? 0);
    const advanceDed = Number(data.advance_deduction ?? 0);
    const pf = Number(data.provident_fund ?? 0);
    if (
      [basic, housing, medical, bonus, attendanceDed, advanceDed, pf].some((v) => isNaN(v) || v < 0) ||
      typeof data.net_salary !== 'number' ||
      isNaN(data.net_salary) ||
      data.net_salary <= 0
    ) {
      showToast('ত্রুটি: বেতন ও ভাতার পরিমাণ অবশ্যই সঠিক ধনাত্মক সংখ্যা হতে হবে।', 'error');
      return {} as PayrollRecord;
    }
    const targetInst = data.institution_id || currentInstId;
    if (!checkTenantAccess(targetInst, 'পেরোল এন্ট্রি')) return {} as PayrollRecord;
    const nextNum = getNextSequence(payrollRecords, 'payslip_no', payrollRecords.length);
    const suffix = Math.random().toString(36).substring(2, 4).toUpperCase();
    const payslip_no = `PAY-${data.year}-${String(nextNum).padStart(4, '0')}-${suffix}`;
    const newRecord: PayrollRecord = {
      ...data,
      institution_id: targetInst,
      id: `pay-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      payslip_no,
    };
    setPayrollRecords((prev) => {
      const next = [newRecord, ...prev];
      syncPayrollRecordsToServer(next, targetInst);
      return next;
    });
    addAuditLog('CREATE', 'PAYROLL', newRecord.payslip_no, `${newRecord.person_name}-এর ${newRecord.month} মাসের পেরোল প্রস্তুত করা হয়েছে (৳${newRecord.net_salary})`);
    showToast(`${newRecord.person_name}-এর পে-স্লিপ (${payslip_no}) সফলভাবে তৈরি হয়েছে।`, 'success');
    return newRecord;
  };

  const updatePayrollRecord = (id: string, updated: Partial<PayrollRecord>) => {
    if (!canManagePayroll) {
      showToast('অননুমোদিত: পেরোল সম্পাদনার অনুমতি শুধুমাত্র হিসাবরক্ষক বা প্রশাসকের।', 'error');
      return;
    }
    const target = payrollRecords.find(p => p.id === id);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'সম্পাদনা')) return;
    const targetInst = target.institution_id || currentInstId;
    setPayrollRecords((prev) => {
      const next = prev.map(p => p.id === id ? { ...p, ...updated } : p);
      syncPayrollRecordsToServer(next, targetInst);
      return next;
    });
    showToast('পেরোল রেকর্ড আপডেট করা হয়েছে।', 'info');
  };

  const disburseSalary = (payrollId: string, paymentMethod: 'Cash' | 'bKash' | 'Nagad' | 'Bank Transfer' = 'Bank Transfer') => {
    if (!canManagePayroll) {
      showToast('অননুমোদিত: বেতন পরিশোধ করার অনুমতি শুধুমাত্র হিসাবরক্ষক বা প্রশাসকের।', 'error');
      return;
    }
    const target = payrollRecords.find(p => p.id === payrollId);
    if (!target) return;
    if (!checkTenantAccess(target.institution_id, 'বিতরণ')) return;
    if (target.status === 'Paid') {
      showToast('এই পে-স্লিপের বেতন ইতিমধ্যে পরিশোধ করা হয়েছে।', 'warning');
      return;
    }

    const targetInst = target.institution_id || currentInstId;
    const nextNum = getNextSequence(transactions, 'voucher_no', transactions.length + 100);
    const suffix = Math.random().toString(36).substring(2, 4).toUpperCase();
    const voucher_no = `DR-${new Date().getFullYear()}-${String(nextNum).padStart(4, '0')}-${suffix}`;
    const updated = {
      ...target,
      institution_id: targetInst,
      status: 'Paid' as const,
      payment_method: paymentMethod,
      payment_date: new Date().toISOString().split('T')[0],
      disbursed_by: 'হিসাব শাখা',
      voucher_no,
    };

    setPayrollRecords((prev) => {
      const next = prev.map(p => p.id === payrollId ? updated : p);
      syncPayrollRecordsToServer(next, targetInst);
      return next;
    });

    // Automatically record an Expense Transaction in Accounting Cashbook with matching voucher_no!
    addTransaction(
      {
        institution_id: targetInst,
        voucher_no,
        type: 'Expense',
        category_head: 'শিক্ষক ও স্টাফ বেতন (Payroll)',
        amount: target.net_salary,
        date: new Date().toISOString().split('T')[0],
        description: `${target.person_name} (${target.designation}) এর ${target.month} মাসের বেতন পরিশোধ (পে-স্লিপ: ${target.payslip_no})`,
        payment_method: paymentMethod,
        handled_by: 'হিসাবরক্ষক',
      },
      { silent: true }
    );

    // Auto issue Salary Payslip document in Document Engine
    if (issueDocument) {
      (issueDocument as any)({
        institution_id: targetInst,
        document_type: 'Salary Payslip' as any,
        serial_no: target.payslip_no,
        recipient_id: target.person_id,
        recipient_name: target.person_name,
        class_or_designation: target.designation,
        issue_date: new Date().toISOString().split('T')[0],
        qr_token: `QR-VERIFY-PAY-${target.payslip_no}`,
        status: 'Valid',
        meta_payload: {
          person_name: target.person_name,
          person_id: target.person_id,
          designation: target.designation,
          month: target.month,
          year: target.year,
          basic_salary: target.basic_salary,
          housing_allowance: target.housing_allowance,
          medical_allowance: target.medical_allowance,
          special_bonus: target.special_bonus,
          attendance_deduction: target.attendance_deduction,
          advance_deduction: target.advance_deduction,
          provident_fund: target.provident_fund,
          net_salary: target.net_salary,
          payment_method: paymentMethod,
          voucher_no,
          disbursed_by: 'হিসাব শাখা',
        },
        digital_signature_present: true,
      });
    }

    addAuditLog('APPROVE', 'PAYROLL_DISBURSEMENT', target.payslip_no, `${target.person_name}-এর ৳${target.net_salary} বেতন পরিশোধ সম্পন্ন। খরচ ভাউচার: ${voucher_no}`);
    showToast(`${target.person_name}-এর বেতন (৳${target.net_salary.toLocaleString()}) পরিশোধ সম্পন্ন এবং খরচ ভাউচার (${voucher_no}) তৈরি হয়েছে।`, 'success');
  };

  const generateMonthlyPayroll = (
    month: string,
    year: number,
    beneficiaries: Array<{ id: string; name_bn: string; designation: string; salary_amount: number; type: 'teacher' | 'staff' }>
  ): PayrollRecord[] => {
    if (!canManagePayroll) {
      showToast('অননুমোদিত: মাসিক পেরোল তৈরি করার অনুমতি শুধুমাত্র হিসাবরক্ষক বা প্রশাসকের।', 'error');
      return [];
    }
    if (!beneficiaries || beneficiaries.length === 0) {
      showToast('পেরোল তৈরির জন্য কোনো সক্রিয় শিক্ষক বা স্টাফ পাওয়া যায়নি।', 'warning');
      return [];
    }
    const existingForMonth = payrollRecords.filter(p => matchTenant(p.institution_id) && p.month === month && p.year === year);
    const existingPersonIds = new Set(existingForMonth.map(p => p.person_id));
    const basePayslipSeq = getNextSequence(payrollRecords, 'payslip_no', payrollRecords.length);

    const newGenerated: PayrollRecord[] = [];
    beneficiaries.forEach((b, idx) => {
      if (!existingPersonIds.has(b.id)) {
        const basic = Math.max(1000, Number(b.salary_amount) || 15000);
        const housing = Math.round(basic * 0.1);
        const medical = 1000;
        const pf = Math.min(1000, Math.round(basic * 0.1));
        const net = Math.max(0, basic + housing + medical - pf);
        const suffix = Math.random().toString(36).substring(2, 4).toUpperCase();
        const payslip_no = `PAY-${year}-${String(basePayslipSeq + idx).padStart(4, '0')}-${suffix}`;

        newGenerated.push({
          id: `pay-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
          institution_id: currentInstId,
          payslip_no,
          person_id: b.id,
          person_name: b.name_bn,
          person_type: b.type,
          designation: b.designation,
          month,
          year,
          basic_salary: basic,
          housing_allowance: housing,
          medical_allowance: medical,
          special_bonus: 0,
          attendance_deduction: 0,
          advance_deduction: 0,
          provident_fund: pf,
          net_salary: net,
          payment_method: 'Bank Transfer',
          payment_date: new Date().toISOString().split('T')[0],
          status: 'Pending',
          remarks: `${month} সেশনের স্বয়ংক্রিয় পেরোল শিট`,
        });
      }
    });

    if (newGenerated.length > 0) {
      setPayrollRecords((prev) => {
        const next = [...newGenerated, ...prev];
        syncPayrollRecordsToServer(next, currentInstId);
        return next;
      });
      addAuditLog('CREATE', 'PAYROLL_BATCH', `${month}-${year}`, `${newGenerated.length} জন শিক্ষক ও স্টাফের ${month} মাসের পেরোল প্রস্তুত করা হয়েছে।`);
      showToast(`${month} মাসের জন্য মোট ${newGenerated.length} জনের পেরোল স্বয়ংক্রিয়ভাবে তৈরি হয়েছে।`, 'success');
    } else {
      showToast(`${month} মাসের পেরোল আগেই প্রস্তুত রয়েছে।`, 'info');
    }

    return newGenerated;
  };

  const payStudentInvoiceOnline = async (params: {
    invoiceId: string;
    paymentMethod: string;
    payerMobile?: string;
    referenceCode?: string;
  }): Promise<{ success: boolean; invoice?: FeeInvoice; pendingVerification?: boolean; error?: string }> => {
    if (!isOnline) {
      const msg = 'অনলাইন পেমেন্ট সম্পন্ন করতে ইন্টারনেট সংযোগ আবশ্যক।';
      showToast(msg, 'error');
      return { success: false, error: msg };
    }

    const matchedInv = invoices.find(
      (i) => i.id === params.invoiceId || i.invoice_no === params.invoiceId
    );
    const targetInst = matchedInv?.institution_id || currentInstId;
    if (matchedInv && !checkTenantAccess(matchedInv.institution_id, 'ফি পরিশোধ')) {
      return { success: false, error: 'অন্য প্রতিষ্ঠানের ইনভয়েস পরিশোধ করা যাবে না।' };
    }

    try {
      const res = await fetchWithAuthRetry(
        '/api/finance/student-pay',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            invoice_id: matchedInv?.id || params.invoiceId,
            invoice_no: matchedInv?.invoice_no,
            payment_method: params.paymentMethod,
            payer_mobile: params.payerMobile,
            reference_code: params.referenceCode,
          }),
        },
        targetInst
      );

      let json: any = null;
      try {
        json = await res.json();
      } catch {
        json = null;
      }

      if (!res.ok || !json?.success || !json?.data?.invoice) {
        const errMsg = json?.error || 'অনলাইন পেমেন্ট যাচাই সম্পন্ন করা যায়নি। পুনরায় চেষ্টা করুন।';
        showToast(errMsg, 'error');
        return { success: false, error: errMsg };
      }

      const serverInvoice = normalizeInvoice(json.data.invoice);
      setInvoices((prev) => {
        const exists = prev.some(
          (i) => i.id === serverInvoice.id || i.invoice_no === serverInvoice.invoice_no
        );
        return exists
          ? prev.map((i) =>
              i.id === serverInvoice.id || i.invoice_no === serverInvoice.invoice_no
                ? serverInvoice
                : i
            )
          : [serverInvoice, ...prev];
      });

      if (json.data.transaction) {
        const serverTx = normalizeTransaction(json.data.transaction);
        setTransactions((prev) => {
          const exists = prev.some(
            (t) => t.id === serverTx.id || (serverTx.voucher_no && t.voucher_no === serverTx.voucher_no)
          );
          return exists ? prev : [serverTx, ...prev];
        });
      }

      const isPending = Boolean(json.data.pendingVerification);
      addAuditLog(
        'UPDATE',
        'FEE_COLLECTION',
        serverInvoice.invoice_no,
        isPending
          ? `${serverInvoice.student_name}-এর অনলাইন ফি (${params.paymentMethod}) হিসাব বিভাগের যাচাইয়ের জন্য জমা হয়েছে।`
          : `${serverInvoice.student_name}-এর ৳${serverInvoice.paid_amount} অনলাইন ফি (${params.paymentMethod}) যাচাই ও পরিশোধ সম্পন্ন।`
      );
      return { success: true, invoice: serverInvoice, pendingVerification: isPending };
    } catch {
      const msg = 'সার্ভারের সাথে যোগাযোগ করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।';
      showToast(msg, 'error');
      return { success: false, error: msg };
    }
  };

  const verifyStudentPayment = async (
    invoiceId: string,
    action: 'approve' | 'reject',
    reason?: string
  ): Promise<{ success: boolean; invoice?: FeeInvoice; error?: string }> => {
    if (!canWriteFinance) {
      const msg = 'পেমেন্ট যাচাই করার অনুমতি আপনার নেই।';
      showToast(msg, 'error');
      return { success: false, error: msg };
    }
    const matchedInv = invoices.find((i) => i.id === invoiceId || i.invoice_no === invoiceId);
    const targetInst = matchedInv?.institution_id || currentInstId;
    if (matchedInv && !checkTenantAccess(matchedInv.institution_id, 'পেমেন্ট যাচাই')) {
      return { success: false, error: 'অন্য প্রতিষ্ঠানের ইনভয়েস যাচাই করা যাবে না।' };
    }

    try {
      const res = await fetchWithAuthRetry(
        `/api/finance/invoices/${encodeURIComponent(matchedInv?.id || invoiceId)}/verify-payment`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, reason }),
        },
        targetInst
      );
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data?.invoice) {
        const errMsg = json?.error || 'পেমেন্ট যাচাই প্রক্রিয়া সম্পন্ন করা যায়নি।';
        showToast(errMsg, 'error');
        return { success: false, error: errMsg };
      }

      const serverInvoice = normalizeInvoice(json.data.invoice);
      setInvoices((prev) =>
        prev.map((i) =>
          i.id === serverInvoice.id || i.invoice_no === serverInvoice.invoice_no ? serverInvoice : i
        )
      );
      if (json.data.transaction) {
        const serverTx = normalizeTransaction(json.data.transaction);
        setTransactions((prev) => {
          const exists = prev.some(
            (t) => t.id === serverTx.id || (serverTx.voucher_no && t.voucher_no === serverTx.voucher_no)
          );
          return exists ? prev : [serverTx, ...prev];
        });
      }
      showToast(
        action === 'approve'
          ? `ইনভয়েস ${serverInvoice.invoice_no}-এর অনলাইন পেমেন্ট অনুমোদিত ও পরিশোধিত হিসেবে যুক্ত হয়েছে।`
          : `ইনভয়েস ${serverInvoice.invoice_no}-এর পেন্ডিং পেমেন্ট প্রত্যাখ্যান করা হয়েছে।`,
        action === 'approve' ? 'success' : 'info'
      );
      return { success: true, invoice: serverInvoice };
    } catch {
      const msg = 'সার্ভারের সাথে যোগাযোগ করা যায়নি।';
      showToast(msg, 'error');
      return { success: false, error: msg };
    }
  };

  const matchTenant = (itemInstId?: string) => (!itemInstId && currentInstId === 'inst-001') || itemInstId === currentInstId;

  const tenantInvoices = useMemo(() => invoices.filter((i) => matchTenant(i.institution_id)), [invoices, currentInstId]);
  const tenantTransactions = useMemo(() => transactions.filter((t) => matchTenant(t.institution_id)), [transactions, currentInstId]);
  const tenantFeeStructures = useMemo(() => feeStructures.filter((f) => matchTenant(f.institution_id)), [feeStructures, currentInstId]);
  const tenantPayroll = useMemo(() => payrollRecords.filter((p) => matchTenant(p.institution_id)), [payrollRecords, currentInstId]);

  const contextValue = useMemo<FinanceContextType>(
    () => ({
      feeStructures: tenantFeeStructures,
      invoices: tenantInvoices,
      allInvoices: invoices,
      transactions: tenantTransactions,
      allTransactions: transactions,
      payrollRecords: tenantPayroll,
      addFeeStructure,
      updateFeeStructure,
      deleteFeeStructure,
      addInvoice,
      updateInvoiceStatus,
      cancelOrRefundInvoice,
      deleteInvoice,
      addTransaction,
      deleteTransaction,
      reverseTransaction,
      collectFeePayment,
      payStudentInvoiceOnline,
      verifyStudentPayment,
      addPayrollRecord,
      updatePayrollRecord,
      disburseSalary,
      generateMonthlyPayroll,
    }),
    [
      tenantFeeStructures,
      tenantInvoices,
      invoices,
      tenantTransactions,
      transactions,
      tenantPayroll,
      currentInstId,
      isOnline,
      canWriteFinance,
      canManagePayroll,
    ]
  );

  return (
    <FinanceContext.Provider value={contextValue}>
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = () => {
  const context = useContext(FinanceContext);
  if (context === undefined) {
    throw new Error('useFinance must be used within a FinanceProvider');
  }
  return context;
};
