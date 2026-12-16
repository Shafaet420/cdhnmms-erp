import {
  AcademicClass,
  AdmissionApplication,
  AttendanceRecord,
  FeeInvoice,
  AccountingTransaction,
  Student,
} from '../../../types';

export interface MonthlyFinancePoint {
  idx: number;
  key: string;
  label: string;
  income: number;
  expense: number;
  due: number;
}

export interface ClassBreakdownItem {
  id: string;
  name: string;
  count: number;
  capacity: number;
  fillPercent: number;
  attRate: number;
  presentCount: number;
  absentCount: number;
}

export function computeMonthlyFinanceSeries(
  invoices: FeeInvoice[],
  transactions: AccountingTransaction[]
): MonthlyFinancePoint[] {
  const allMonths = [
    { idx: 0, key: 'জানু', label: 'জানুয়ারি', match: ['jan', 'জানু', '-01-'] },
    { idx: 1, key: 'ফেব্রু', label: 'ফেব্রুয়ারি', match: ['feb', 'ফেব্রু', '-02-'] },
    { idx: 2, key: 'মার্চ', label: 'মার্চ', match: ['mar', 'মার্চ', '-03-'] },
    { idx: 3, key: 'এপ্রিল', label: 'এপ্রিল', match: ['apr', 'এপ্রিল', '-04-'] },
    { idx: 4, key: 'মে', label: 'মে', match: ['may', 'মে', '-05-'] },
    { idx: 5, key: 'জুন', label: 'জুন', match: ['jun', 'জুন', '-06-'] },
    { idx: 6, key: 'জুলাই', label: 'জুলাই', match: ['jul', 'জুলাই', '-07-'] },
    { idx: 7, key: 'আগস্ট', label: 'আগস্ট', match: ['aug', 'আগস্ট', '-08-'] },
    { idx: 8, key: 'সেপ্টে', label: 'সেপ্টেম্বর', match: ['sep', 'সেপ্টে', '-09-'] },
    { idx: 9, key: 'অক্টো', label: 'অক্টোবর', match: ['oct', 'অক্টো', '-10-'] },
    { idx: 10, key: 'নভে', label: 'নভেম্বর', match: ['nov', 'নভে', '-11-'] },
    { idx: 11, key: 'ডিসে', label: 'ডিসেম্বর', match: ['dec', 'ডিসে', '-12-'] },
  ];

  const isCancelledOrRefunded = (inv: FeeInvoice) =>
    inv.status === 'Cancelled' || inv.status === 'Refunded' || (inv.status as string) === 'Void';

  const computedAll = allMonths.map((m) => {
    const matchedPaid = invoices
      .filter(
        (inv) =>
          !isCancelledOrRefunded(inv) &&
          (inv.paid_amount || 0) > 0 &&
          m.match.some(
            (k) =>
              (inv.month || '').toLowerCase().includes(k) ||
              (inv.payment_date || '').toLowerCase().includes(k)
          )
      )
      .reduce((s, i) => s + (i.paid_amount || 0), 0);

    const matchedIncomeTx = transactions
      .filter(
        (v) =>
          v.type === 'Income' &&
          m.match.some((k) => (v.date || '').toLowerCase().includes(k))
      )
      .reduce((s, v) => s + (v.amount || 0), 0);

    const matchedExp = transactions
      .filter(
        (v) =>
          v.type === 'Expense' &&
          m.match.some((k) => (v.date || '').toLowerCase().includes(k))
      )
      .reduce((s, v) => s + (v.amount || 0), 0);

    const matchedDue = invoices
      .filter(
        (inv) =>
          !isCancelledOrRefunded(inv) &&
          inv.status !== 'Paid' &&
          m.match.some((k) => (inv.month || '').toLowerCase().includes(k))
      )
      .reduce((s, i) => {
        const waiver = Number((i as any).waiver_discount ?? (i as any).discount_amount ?? 0);
        const due =
          i.due_amount !== undefined
            ? i.due_amount
            : Math.max(0, (i.total_amount || 0) - waiver - (i.paid_amount || 0));
        return s + due;
      }, 0);

    const income = Math.max(matchedPaid, matchedIncomeTx);
    const expense = matchedExp;
    const due = matchedDue;
    return { idx: m.idx, key: m.key, label: m.label, income, expense, due };
  });

  const currentMonthIdx = new Date().getMonth();
  const rollingSix: MonthlyFinancePoint[] = [];
  for (let i = 5; i >= 0; i--) {
    const targetIdx = (currentMonthIdx - i + 12) % 12;
    rollingSix.push(computedAll[targetIdx]);
  }
  const hasRollingActivity = rollingSix.some((m) => m.income > 0 || m.expense > 0 || m.due > 0);
  if (hasRollingActivity) {
    return rollingSix;
  }
  const activeMonths = computedAll.filter((m) => m.income > 0 || m.expense > 0 || m.due > 0);
  return activeMonths.length >= 6 ? activeMonths.slice(-6) : rollingSix;
}

export function computeClassBreakdown(
  classes: AcademicClass[],
  students: Student[],
  todayAttendance: AttendanceRecord[]
): ClassBreakdownItem[] {
  return classes.slice(0, 9).map((cls) => {
    const clsStudents = students.filter(
      (s) => s.class_id === cls.id || s.class_id === cls.name_bn
    );
    const count = clsStudents.length;
    const capacity = cls.total_seats || cls.max_capacity || 0;
    const fillPercent = capacity > 0 ? Math.min(100, Math.round((count / capacity) * 100)) : 0;

    const clsStudentIds = new Set(clsStudents.flatMap((s) => [s.id, s.student_id].filter(Boolean)));
    const clsAttRecords = todayAttendance.filter((r) => clsStudentIds.has(r.person_id) || r.class_id === cls.id);
    const clsPresent = clsAttRecords.filter((r) => {
      const st = String(r.status || '').toLowerCase();
      return st === 'present' || st === 'late';
    }).length;
    const clsAbsent = clsAttRecords.filter(
      (r) => String(r.status || '').toLowerCase() === 'absent'
    ).length;
    const attRate =
      clsAttRecords.length > 0 && count > 0
        ? Math.min(100, Math.round((clsPresent / Math.max(count, clsAttRecords.length)) * 100))
        : 0;

    return {
      id: cls.id,
      name: cls.name_bn,
      count,
      capacity,
      fillPercent,
      attRate,
      presentCount: clsPresent,
      absentCount: clsAbsent,
    };
  });
}

export function computePendingDueTotal(invoices: FeeInvoice[]): {
  pendingDueInvoices: FeeInvoice[];
  totalDueAmount: number;
} {
  const computeDue = (inv: FeeInvoice) => {
    const waiver = Number((inv as any).waiver_discount ?? (inv as any).discount_amount ?? 0);
    return inv.due_amount !== undefined
      ? Math.max(0, Number(inv.due_amount) || 0)
      : Math.max(0, (inv.total_amount || 0) - waiver - (inv.paid_amount || 0));
  };
  const pendingDueInvoices = invoices.filter(
    (i) =>
      i.status !== 'Paid' &&
      i.status !== 'Cancelled' &&
      i.status !== 'Refunded' &&
      (i.status as string) !== 'Void' &&
      computeDue(i) > 0
  );
  const totalDueAmount = pendingDueInvoices.reduce((sum, inv) => sum + computeDue(inv), 0);
  return { pendingDueInvoices, totalDueAmount };
}

export function getPendingAdmissions(admissions: AdmissionApplication[]): AdmissionApplication[] {
  return admissions.filter(
    (a) =>
      a.workflow_status === 'Submitted' ||
      a.workflow_status === 'Under Review' ||
      a.workflow_status === 'Verified'
  );
}
