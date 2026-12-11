import { AttendanceStatus } from '../../../types';

export const ATTENDANCE_BACKDATE_LOCK_DAYS = 7;

export interface BiometricDevice {
  id: string;
  name: string;
  ip: string;
  port: string;
  status: string;
  lastSync: string;
}

export interface LivePunchFeedback {
  personName: string;
  roleOrRoll: string;
  time: string;
  method: string;
  targetPortal: string;
  avatar?: string;
  smsPhone?: string;
}

export const DEFAULT_BIOMETRIC_DEVICES: BiometricDevice[] = [
  {
    id: 'dev-1',
    name: 'Main Gate ZKTeco',
    ip: '192.168.1.201',
    port: '4370',
    status: 'connected',
    lastSync: 'প্রস্তুত',
  },
];

export function getTodayBangladeshISOClient(now: Date = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted;
    }
  } catch {
    // Fallback to fixed UTC+6
  }
  const bdMs = now.getTime() + 6 * 60 * 60 * 1000;
  return new Date(bdMs).toISOString().split('T')[0];
}

export function diffCalendarDaysClient(olderDateISO: string, newerDateISO: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(olderDateISO) || !/^\d{4}-\d{2}-\d{2}$/.test(newerDateISO)) {
    return 0;
  }
  const [y1, m1, d1] = olderDateISO.split('-').map(Number);
  const [y2, m2, d2] = newerDateISO.split('-').map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((t2 - t1) / (24 * 60 * 60 * 1000));
}

export function isValidIPv4(ip: string): boolean {
  const trimmed = String(ip || '').trim();
  const parts = trimmed.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) >= 0 && Number(part) <= 255);
}

export function isValidPort(port: string): boolean {
  const trimmed = String(port || '').trim();
  if (!/^\d{1,5}$/.test(trimmed)) return false;
  const num = Number(trimmed);
  return num >= 1 && num <= 65535;
}

export const buildInitialAttendanceMap = (
  list: any[],
  type: string,
  attendanceRecords: any[],
  selectedDate: string
): Record<string, AttendanceStatus> => {
  const initial: Record<string, AttendanceStatus> = {};
  list.forEach((p) => {
    const candidateIds =
      type === 'student'
        ? [p.student_id, p.id].filter(Boolean)
        : type === 'teacher'
        ? [p.teacher_id, p.id].filter(Boolean)
        : [p.employee_id, p.staff_id, p.id].filter(Boolean);
    const existing = attendanceRecords.find(
      (r) =>
        r.date === selectedDate &&
        (!r.person_type || r.person_type === type) &&
        candidateIds.includes(r.person_id)
    );
    initial[p.id] = existing ? existing.status : 'present';
  });
  return initial;
};

export const buildMonthlyReportData = (
  reportType: 'student' | 'teacher' | 'staff',
  selectedClassId: string,
  reportMonth: string,
  students: any[],
  teachers: any[],
  staffList: any[],
  attendanceRecords: any[]
) => {
  let list: any[] = [];
  if (reportType === 'student') {
    list = students.filter((s) => s.class_id === selectedClassId && s.status !== 'transferred');
  } else if (reportType === 'teacher') {
    list = teachers.filter((t) => t.status !== 'inactive' && t.status !== 'resigned');
  } else {
    list = staffList.filter((st) => st.status !== 'inactive' && st.status !== 'resigned');
  }

  return list.map((p) => {
    const candidateIds =
      reportType === 'student'
        ? [p.student_id, p.id].filter(Boolean)
        : reportType === 'teacher'
        ? [p.teacher_id, p.id].filter(Boolean)
        : [p.employee_id, p.staff_id, p.id].filter(Boolean);

    const records = attendanceRecords.filter(
      (r) =>
        (!r.person_type || r.person_type === reportType) &&
        candidateIds.includes(r.person_id) &&
        String(r.date || '').startsWith(reportMonth)
    );

    const present = records.filter((r) => r.status === 'present').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const late = records.filter((r) => r.status === 'late').length;
    const leave = records.filter((r) => r.status === 'leave').length;
    const total = records.length;

    return {
      ...p,
      present,
      absent,
      late,
      leave,
      total,
      attendanceRate: total > 0 ? Math.round(((present + late) / total) * 100) : 0,
    };
  });
};

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) before quoting CSV cells.
 */
const safeCsvCell = (val: unknown): string => {
  const raw = String(val ?? '');
  const sanitized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${sanitized.replace(/"/g, '""')}"`;
};

export const exportMonthlyReportCSV = (
  reportData: any[],
  institutionCode: string | undefined,
  reportMonth: string,
  showToast: (msg: string, type?: any) => void
) => {
  if (!reportData || reportData.length === 0) {
    showToast('রপ্তানি করার মতো কোনো মাসিক হাজিরা ডাটা পাওয়া যায়নি।', 'warning');
    return;
  }
  const headers = '\uFEFFনাম,আইডি,মোট দিন,উপস্থিত,বিলম্বে,অনুপস্থিত,ছুটিতে,উপস্থিতির হার\n';
  const rows = reportData
    .map((d: any) => {
      const pct =
        typeof d.attendanceRate === 'number'
          ? d.attendanceRate
          : d.total > 0
          ? Math.round(((d.present + (d.late || 0)) / d.total) * 100)
          : 0;
      const idStr = d.student_id || d.teacher_id || d.employee_id || d.staff_id || d.id;
      return [
        safeCsvCell(d.name_bn),
        safeCsvCell(idStr),
        safeCsvCell(d.total),
        safeCsvCell(d.present),
        safeCsvCell(d.late),
        safeCsvCell(d.absent),
        safeCsvCell(d.leave),
        safeCsvCell(`${pct}%`),
      ].join(',');
    })
    .join('\n');
  const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${institutionCode || 'Attendance'}_Monthly_Report_${reportMonth}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('ফর্মুলা-নিরাপদ মাসিক হাজিরা রিপোর্ট CSV আকারে ডাউনলোড হয়েছে।', 'success');
};
