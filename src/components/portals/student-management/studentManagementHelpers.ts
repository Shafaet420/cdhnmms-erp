import { Student } from '../../../types';

export interface NewStudentFormState {
  name_bn: string;
  name_en: string;
  name_ar: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  blood_group: string;
  religion: string;
  birth_registration_number: string;
  nationality: string;
  mobile: string;
  present_address: string;
  permanent_address: string;
  admission_date: string;
  class_id: string;
  section_id: string;
  roll_no: string;
  shift: string;
  father_name: string;
  mother_name: string;
  guardian_mobile: string;
}

export const toBnDigits = (str: string): string =>
  (str || '').replace(/\d/g, (d) => ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'][Number(d)]);

export const toEnDigits = (str: string): string =>
  (str || '').replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));

export const getDefaultStudentPhoto = (gender?: string): string =>
  gender === 'Female'
    ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'
    : 'https://images.unsplash.com/photo-1543332164-6e82f355badc?w=200&auto=format&fit=crop&q=80';

export const computeNextRollForClass = (
  students: Student[],
  classId: string,
  sectionId?: string
): string => {
  const classStudents = (students || []).filter(
    (s) =>
      s.status !== 'transferred' &&
      s.class_id === classId &&
      (!sectionId || (s.section_id || 'ক') === sectionId)
  );
  const maxRoll = classStudents.reduce((max, s) => {
    const numeric = parseInt(toEnDigits(String(s.roll_no || '')).replace(/\D/g, ''), 10) || 0;
    return numeric > max ? numeric : max;
  }, 0);
  return String(Math.max(classStudents.length + 1, maxRoll + 1)).padStart(2, '0');
};

export const getStudentUnpaidDues = (invoices: any[], student: Student): number => {
  return (invoices || [])
    .filter(
      (inv) =>
        (inv.student_id === student.id || inv.student_id === student.student_id) &&
        inv.status !== 'Paid' &&
        inv.status !== 'Cancelled' &&
        inv.status !== 'Refunded' &&
        inv.status !== 'Void'
    )
    .reduce((sum, inv) => {
      if (inv.due_amount !== undefined && inv.due_amount !== null) {
        return sum + Math.max(0, Number(inv.due_amount) || 0);
      }
      const total = Math.max(0, Number(inv.total_amount) || 0);
      const waiver = Math.max(0, Number(inv.waiver_discount ?? inv.discount_amount ?? 0) || 0);
      const paid = Math.max(0, Number(inv.paid_amount) || 0);
      return sum + Math.max(0, total - waiver - paid);
    }, 0);
};

const escapeCsvCell = (val: unknown): string =>
  `"${String(val ?? '').replace(/"/g, '""')}"`;

export const exportStudentsToCSV = (
  filteredStudents: Student[],
  classes: any[],
  showToast: (msg: string, type?: any) => void
) => {
  if (!filteredStudents || filteredStudents.length === 0) {
    showToast('এক্সপোর্ট করার মতো কোনো শিক্ষার্থী পাওয়া যায়নি।', 'warning');
    return;
  }
  const headers = 'SL,Student ID,Roll,Name (Bangla),Name (English),Class,Mobile,Blood Group,Status\n';
  const rows = filteredStudents
    .map((s, idx) => {
      const className = classes.find((c) => c.id === s.class_id)?.name_bn || s.class_id;
      return [
        idx + 1,
        s.student_id,
        s.roll_no,
        s.name_bn,
        s.name_en,
        className,
        s.mobile,
        s.blood_group,
        s.status,
      ]
        .map(escapeCsvCell)
        .join(',');
    })
    .join('\n');
  const blob = new Blob(['\uFEFF' + headers + rows], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `student_list_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('শিক্ষার্থী তালিকা CSV আকারে এক্সপোর্ট সম্পন্ন হয়েছে।', 'success');
};

export const exportStudentsToPDF = (
  filteredStudents: Student[],
  classes: any[],
  showToast: (msg: string, type?: any) => void
) => {
  if (!filteredStudents || filteredStudents.length === 0) {
    showToast('এক্সপোর্ট করার মতো কোনো শিক্ষার্থী পাওয়া যায়নি।', 'warning');
    return;
  }
  import('jspdf').then(({ default: jsPDF }) => {
    import('jspdf-autotable').then(({ default: autoTable }) => {
      const doc = new jsPDF();
      doc.text('Student List', 14, 15);
      autoTable(doc, {
        head: [['SL', 'ID', 'Roll', 'Name', 'Class', 'Mobile', 'Blood Group', 'Status']],
        body: filteredStudents.map((s, idx) => [
          idx + 1,
          s.student_id || '',
          s.roll_no || '',
          s.name_en || s.name_bn || '',
          classes.find((c) => c.id === s.class_id)?.name_en || s.class_id || '',
          s.mobile || '',
          s.blood_group || '',
          s.status || 'active',
        ]),
        startY: 20,
      });
      doc.save(`student_list_${new Date().toISOString().slice(0, 10)}.pdf`);
      showToast('শিক্ষার্থী তালিকা PDF আকারে এক্সপোর্ট সম্পন্ন হয়েছে।', 'success');
    });
  });
};
