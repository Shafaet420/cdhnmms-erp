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

const CLIENT_RESERVED_SUBDOMAINS = new Set([
  'www', 'api', 'admin', 'superadmin', 'app', 'cname', 'mail', 'smtp',
  'ftp', 'ns1', 'ns2', 'cdn', 'static', 'assets', 'status', 'auth',
  'login', 'portal', 'root', 'localhost',
]);

const RESERVED_ADMIN_USERNAMES = new Set(['admin', 'superadmin', 'super_admin', 'root', 'sysadmin']);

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
    create_initial_admin: false,
    admin_username: '',
    admin_password: '',
    admin_email: '',
  };
}

export function validateNewInstitutionForm(
  data: Record<string, any>,
  existingInstitutions: Array<{ id?: string; name_bn?: string; subdomain?: string }> = []
): { ok: boolean; error?: string } {
  const nameBn = String(data?.name_bn || '').trim();
  if (!nameBn) {
    return { ok: false, error: 'প্রতিষ্ঠানের নাম (বাংলা) পূরণ করা আবশ্যক।' };
  }
  if (!String(data?.category || '').trim()) {
    return { ok: false, error: 'প্রতিষ্ঠানের ক্যাটাগরি নির্বাচন করা আবশ্যক।' };
  }

  const rawTheme = String(data?.theme_color || '').trim();
  if (rawTheme && !/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(rawTheme)) {
    return { ok: false, error: 'থিম কালার সঠিক Hex ফরম্যাটে হতে হবে (যেমন: #047857)।' };
  }

  const rawSub = String(data?.subdomain || '').trim().toLowerCase();
  if (rawSub) {
    if (rawSub.length < 2 || rawSub.length > 40 || !/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(rawSub)) {
      return {
        ok: false,
        error: 'সাব-ডোমেইন ২–৪০ অক্ষরের ইংরেজি অক্ষর/সংখ্যা হতে হবে এবং শুরু বা শেষে হাইফেন থাকতে পারবে না।',
      };
    }
    if (CLIENT_RESERVED_SUBDOMAINS.has(rawSub)) {
      return {
        ok: false,
        error: `"${rawSub}" একটি সংরক্ষিত সাব-ডোমেইন; অনুগ্রহ করে অন্য নাম নির্বাচন করুন।`,
      };
    }
    const dup = existingInstitutions.find((i) => String(i?.subdomain || '').toLowerCase() === rawSub);
    if (dup) {
      return {
        ok: false,
        error: `"${rawSub}" সাব-ডোমেইনটি ইতিমধ্যে "${dup.name_bn || dup.id}" প্রতিষ্ঠানে ব্যবহৃত হচ্ছে।`,
      };
    }
  }

  const wantsAdmin = Boolean(data?.create_initial_admin) || Boolean(String(data?.admin_username || '').trim()) || Boolean(String(data?.admin_password || '').trim());
  if (wantsAdmin) {
    const adminUser = String(data?.admin_username || '').trim();
    const adminPass = String(data?.admin_password || '').trim();
    if (!/^[a-zA-Z0-9._@-]{3,40}$/.test(adminUser)) {
      return {
        ok: false,
        error: 'অ্যাডমিন ইউজারনেম ৩ থেকে ৪০ অক্ষরের ইংরেজি অক্ষর, সংখ্যা বা . _ @ - হতে হবে।',
      };
    }
    if (RESERVED_ADMIN_USERNAMES.has(adminUser.toLowerCase())) {
      return {
        ok: false,
        error: 'এই ইউজারনেমটি সিস্টেমের জন্য সংরক্ষিত; অনুগ্রহ করে প্রতিষ্ঠানের জন্য স্বতন্ত্র ইউজারনেম দিন।',
      };
    }
    if (adminPass.length < 6 || adminPass.length > 128) {
      return { ok: false, error: 'অ্যাডমিন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' };
    }
  }

  return { ok: true };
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
