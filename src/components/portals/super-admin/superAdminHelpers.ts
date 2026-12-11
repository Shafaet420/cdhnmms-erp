export const MADRASA_CATEGORIES = [
  'Qaumi_Madrasa',
  'Alia_Madrasa',
  'Noorani_Hafizia',
  'madrasa_nurani',
  'madrasa_qawmi',
  'madrasa_hifz',
  'islamic_academy',
];

export function getCategoryLabel(category?: string): string {
  switch (category) {
    case 'Noorani_Hafizia':
    case 'madrasa_nurani':
      return 'নূরানী ও হাফেজিয়া মাদ্রাসা';
    case 'Qaumi_Madrasa':
    case 'madrasa_qawmi':
      return 'কওমি মাদ্রাসা';
    case 'Alia_Madrasa':
      return 'আলিয়া মাদ্রাসা';
    case 'madrasa_hifz':
      return 'হিফজ একাডেমি';
    case 'School':
    case 'school_high':
      return 'স্কুল ও একাডেমি';
    case 'school_primary':
      return 'প্রাইমারি স্কুল';
    case 'College':
    case 'college':
      return 'কলেজ ও কারিগরি ইনস্টিটিউট';
    case 'Kindergarten':
    case 'kindergarten':
      return 'কিন্ডারগার্টেন';
    case 'Coaching':
      return 'কোচিং ও একাডেমিক কেয়ার';
    case 'islamic_academy':
      return 'ইসলামিক ক্যাডেট একাডেমি';
    case 'technical_institute':
      return 'কারিগরি ইনস্টিটিউট';
    default:
      return (category || 'general').replace('_', ' ');
  }
}

export function createInitialInstitutionForm(): Partial<any> {
  return {
    name_bn: '',
    name_en: '',
    name_ar: '',
    category: 'madrasa_nurani',
    type: 'Combined',
    code: '',
    eiin_or_reg_no: '',
    principal_name: '',
    address_bn: '',
    phone: '',
    email: '',
    website: '',
    subdomain: '',
    theme_color: '#047857',
    current_session: new Date().getFullYear().toString(),
  };
}

export function exportFullTenantBackup(params: {
  institution: any;
  institutions: any[];
  students: any[];
  teachers: any[];
  allStudents: any[];
  allTeachers: any[];
  allStaff: any[];
  invoices: any[];
  auditLogs: any[];
  showToast: (msg: string, type?: any) => void;
}) {
  const { institution, institutions, students, teachers, allStudents, allTeachers, allStaff, invoices, auditLogs, showToast } =
    params;

  const backupData = {
    active_institution: institution,
    institutions,
    students: allStudents.length > 0 ? allStudents : students,
    teachers: allTeachers.length > 0 ? allTeachers : teachers,
    staff: allStaff,
    invoices,
    audit_logs: auditLogs,
    export_date: new Date().toISOString(),
    version: '2.5.0-ENTERPRISE',
  };
  const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(institution.code || 'erp').toLowerCase()}_full_backup_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('সম্পূর্ণ মাল্টি-টেন্যান্ট ডাটাবেজ ব্যাকআপ JSON ফাইলে ডাউনলোড সম্পন্ন হয়েছে।', 'success');
}
