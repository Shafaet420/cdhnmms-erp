import React, { useState, useEffect } from 'react';
import { useERP } from '../../context/ERPContext';
import { useAcademic } from '../../context/AcademicContext';
import { useFinance } from '../../context/FinanceContext';
import { PayrollRecord } from '../../types';
import { PayrollHeaderAndMetrics } from './payroll-management/PayrollHeaderAndMetrics';
import { PayrollLedgerTable } from './payroll-management/PayrollLedgerTable';
import { PayrollDisburseModal } from './payroll-management/PayrollDisburseModal';
import { OfficialPayslipModal } from './payroll-management/OfficialPayslipModal';
import { CustomPayrollEntryModal } from './payroll-management/CustomPayrollEntryModal';
import { hasSensitiveHrAuthority } from '../../utils/deletePermissions';

export const PayrollManagementTab: React.FC = () => {
  const { institution, showToast, currentUserDetails, currentUserRole, currentUserRoles, activeInstitutionId } = useERP();
  const { teachers, staffList } = useAcademic();
  const canManagePayroll = hasSensitiveHrAuthority({
    currentUserDetails,
    currentUserRole,
    currentUserRoles,
    activeInstitutionId,
  });
  const {
    payrollRecords,
    generateMonthlyPayroll,
    disburseSalary,
    addPayrollRecord,
  } = useFinance();

  const isMadrasa = !institution.category || ['Qaumi_Madrasa', 'Alia_Madrasa', 'Noorani_Hafizia', 'madrasa_nurani', 'madrasa_qawmi', 'madrasa_hifz', 'islamic_academy'].includes(institution.category);
  const sessionBn = institution.current_session || '২০২৬';
  const currentYear = parseInt(String(institution.current_session || '').replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))), 10) || new Date().getFullYear();
  const monthOptions = [
    `জানুয়ারি ${sessionBn}`,
    `ফেব্রুয়ারি ${sessionBn}`,
    `মার্চ ${sessionBn}`,
    `এপ্রিল ${sessionBn}`,
    `মে ${sessionBn}`,
    `জুন ${sessionBn}`,
    `জুলাই ${sessionBn}`,
    `আগস্ট ${sessionBn}`,
    `সেপ্টেম্বর ${sessionBn}`,
    `অক্টোবর ${sessionBn}`,
    `নভেম্বর ${sessionBn}`,
    `ডিসেম্বর ${sessionBn}`,
  ];

  const currentMonthOption = monthOptions[new Date().getMonth()] || monthOptions[0];
  const [selectedMonth, setSelectedMonth] = useState(currentMonthOption);
  const [filterType, setFilterType] = useState<'all' | 'teacher' | 'staff'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'Paid' | 'Pending'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [selectedRecordForPayslip, setSelectedRecordForPayslip] = useState<PayrollRecord | null>(null);
  const [selectedRecordForPay, setSelectedRecordForPay] = useState<PayrollRecord | null>(null);
  const [showAddCustomModal, setShowAddCustomModal] = useState(false);

  useEffect(() => {
    const defaultM = monthOptions[new Date().getMonth()] || monthOptions[0];
    setSelectedMonth((prev) => (monthOptions.includes(prev) ? prev : defaultM));
  }, [institution.id, sessionBn]);

  // Filter records
  const filteredRecords = payrollRecords.filter((rec) => {
    const matchMonth = rec.month === selectedMonth;
    const matchType = filterType === 'all' || rec.person_type === filterType;
    const matchStatus = filterStatus === 'all' || rec.status === filterStatus;
    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      (rec.person_name || '').toLowerCase().includes(q) ||
      (rec.designation || '').toLowerCase().includes(q) ||
      (rec.payslip_no || '').toLowerCase().includes(q) ||
      (rec.person_id || '').toLowerCase().includes(q);
    return matchMonth && matchType && matchStatus && matchSearch;
  });

  // Aggregates for current selected month
  const monthRecords = payrollRecords.filter((r) => r.month === selectedMonth);
  const totalBudget = monthRecords.reduce((sum, r) => sum + (Number(r.net_salary) || 0), 0);
  const totalPaid = monthRecords
    .filter((r) => r.status === 'Paid')
    .reduce((sum, r) => sum + (Number(r.net_salary) || 0), 0);
  const totalPending = monthRecords
    .filter((r) => r.status === 'Pending')
    .reduce((sum, r) => sum + (Number(r.net_salary) || 0), 0);

  // One-click batch generate (excludes inactive/resigned teachers & staff)
  const handleBulkGenerate = () => {
    if (!canManagePayroll) {
      showToast('অননুমোদিত: পেরোল তৈরি করার অনুমতি শুধুমাত্র হিসাবরক্ষক বা প্রশাসকের।', 'error');
      return;
    }
    const beneficiaries: Array<{
      id: string;
      name_bn: string;
      designation: string;
      salary_amount: number;
      type: 'teacher' | 'staff';
    }> = [];

    teachers
      .filter((t) => t.status !== 'inactive' && t.status !== 'resigned')
      .forEach((t) => {
        beneficiaries.push({
          id: t.teacher_id,
          name_bn: t.name_bn,
          designation: t.designation || 'শিক্ষক',
          salary_amount: Number(t.salary_amount) || 0,
          type: 'teacher',
        });
      });

    staffList
      .filter((s) => s.status !== 'inactive' && (s.status as any) !== 'resigned')
      .forEach((s) => {
        beneficiaries.push({
          id: s.employee_id,
          name_bn: s.name_bn,
          designation: s.designation || 'কর্মকর্তা',
          salary_amount: Number(s.salary_amount) || 0,
          type: 'staff',
        });
      });

    if (beneficiaries.length === 0) {
      showToast('পেরোল তৈরির জন্য কোনো সক্রিয় শিক্ষক বা কর্মচারী পাওয়া যায়নি।', 'warning');
      return;
    }

    generateMonthlyPayroll(selectedMonth, currentYear, beneficiaries);
  };

  const livePayslipRecord = selectedRecordForPayslip
    ? payrollRecords.find((r) => r.id === selectedRecordForPayslip.id) || selectedRecordForPayslip
    : null;

  return (
    <div className="space-y-6">
      <PayrollHeaderAndMetrics
        selectedMonth={selectedMonth}
        monthOptions={monthOptions}
        onChangeMonth={setSelectedMonth}
        onBulkGenerate={handleBulkGenerate}
        onOpenCustomModal={() => {
          if (!canManagePayroll) return;
          setShowAddCustomModal(true);
        }}
        canManagePayroll={canManagePayroll}
        totalBudget={totalBudget}
        totalPaid={totalPaid}
        totalPending={totalPending}
        beneficiaryCount={monthRecords.length}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        filterType={filterType}
        onFilterTypeChange={setFilterType}
        filterStatus={filterStatus}
        onFilterStatusChange={setFilterStatus}
      />

      <PayrollLedgerTable
        selectedMonth={selectedMonth}
        filteredRecords={filteredRecords}
        canManagePayroll={canManagePayroll}
        onBulkGenerate={handleBulkGenerate}
        onSelectPay={(rec) => {
          if (!canManagePayroll) {
            showToast('অননুমোদিত: বেতন পরিশোধ করার অনুমতি শুধুমাত্র হিসাবরক্ষক বা প্রশাসকের।', 'error');
            return;
          }
          setSelectedRecordForPay(rec);
        }}
        onSelectPayslip={setSelectedRecordForPayslip}
      />

      {canManagePayroll && selectedRecordForPay && (
        <PayrollDisburseModal
          record={selectedRecordForPay}
          onConfirm={disburseSalary}
          onClose={() => setSelectedRecordForPay(null)}
        />
      )}

      {livePayslipRecord && (
        <OfficialPayslipModal
          record={livePayslipRecord}
          institution={institution}
          isMadrasa={isMadrasa}
          onClose={() => setSelectedRecordForPayslip(null)}
        />
      )}

      {canManagePayroll && showAddCustomModal && (
        <CustomPayrollEntryModal
          institution={institution}
          selectedMonth={selectedMonth}
          monthOptions={monthOptions}
          currentYear={currentYear}
          teachers={teachers.filter((t) => t.status !== 'inactive' && t.status !== 'resigned')}
          staffList={staffList.filter((s) => s.status !== 'inactive' && s.status !== 'resigned')}
          onAddPayrollRecord={addPayrollRecord}
          showToast={showToast}
          onClose={() => setShowAddCustomModal(false)}
        />
      )}
    </div>
  );
};

export default PayrollManagementTab;
