import { Student, Teacher, Staff, AdmissionApplication } from '../../types';
import { initialGuardians } from '../../mock/initialData';
import { formatDynamicInstitutionCode3 } from '../../utils/studentIdGenerator';

export const resolveInstCode = (id?: string | number | null): string => {
  if (!id) return 'inst-001';
  const str = String(id).trim();
  if (str.startsWith('inst-')) return str;
  const numMap: Record<string, string> = {
    '1': 'inst-001',
    '2': 'inst-002',
    '3': 'inst-003',
    '4': 'inst-004',
    '5': 'inst-005',
  };
  return numMap[str] || (str ? `inst-00${str}` : 'inst-001');
};

export const getInstitutionPrefix = (nameEn?: string): string => {
  if (!nameEn) return 'STD';
  return nameEn
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .substring(0, 3)
    .toUpperCase();
};

export const getDefaultClassIdForInst = (instId: string): string => {
  if (instId === 'inst-003') return 'cls-cdt-01';
  if (instId === 'inst-004') return 'cls-kg-01';
  if (instId === 'inst-005') return 'cls-tec-01';
  if (instId === 'inst-002') return 'cls-qwm-01';
  return 'cls-nurani-1';
};

export const normalizeClassId = (rawClassId?: string | null, instId: string = 'inst-001'): string => {
  const defaultId = getDefaultClassIdForInst(instId);
  if (!rawClassId) return defaultId;
  const legacyMap: Record<string, string> = {
    'cls-ahca-6': 'cls-cdt-01',
    'cls-cdt-6': 'cls-cdt-01',
    'cls-likg-play': 'cls-kg-01',
    'cls-cmpti-cst1': 'cls-tec-01',
    'cls-duq-mishkat': 'cls-qwm-01',
  };
  return legacyMap[rawClassId] || rawClassId;
};

export const normalizeStudent = (raw: any): Student => {
  const meta = raw.metaPayload || {};
  const rawId = String(meta.id || raw.id || '');
  const studentId = raw.studentId || raw.student_id || meta.student_id || `STD-${raw.id || Date.now()}`;
  const fullNameBn = raw.fullNameBn || raw.name_bn || meta.name_bn || 'শিক্ষার্থী';
  const fullNameEn = raw.fullNameEn || raw.name_en || meta.name_en || 'Student';
  const gender = raw.gender || meta.gender || 'Male';
  const defaultAvatar =
    gender === 'Female'
      ? 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80'
      : 'https://images.unsplash.com/photo-1543332164-6e82f355badc?w=200&auto=format&fit=crop&q=80';
  const rawPhoto = String(raw.photo_url || meta.photo_url || raw.photoUrl || '').trim();
  const photoUrl =
    rawPhoto && !rawPhoto.toLowerCase().startsWith('data:image/svg') ? rawPhoto : defaultAvatar;

  const resolvedInstPreview = resolveInstCode(raw.institution_id || meta.institution_id || raw.institutionId || 'inst-001');
  const isInst001Seed = resolvedInstPreview === 'inst-001';
  const isSeed001 = rawId === 'std-001' || (isInst001Seed && studentId.endsWith('-001'));
  const isSeed002 = rawId === 'std-002' || (isInst001Seed && studentId.endsWith('-002'));
  const isSeed003 = rawId === 'std-003' || (isInst001Seed && studentId.endsWith('-003'));
  const isSeed004 = rawId === 'std-004' || (isInst001Seed && studentId.endsWith('-004'));

  let guardianId = raw.guardian_id || meta.guardian_id;
  if (!guardianId || (guardianId === 'grd-001' && (isSeed002 || isSeed003 || isSeed004))) {
    if (isSeed002) guardianId = 'grd-002';
    else if (isSeed003) guardianId = 'grd-003';
    else if (isSeed004) guardianId = 'grd-004';
    else guardianId = guardianId || 'grd-001';
  }

  const matchedGuardian = initialGuardians.find((g) => g.id === guardianId);

  let fatherName = raw.father_name || meta.father_name || meta.father_name_bn || raw.father_name_bn || '';
  let motherName = raw.mother_name || meta.mother_name || meta.mother_name_bn || raw.mother_name_bn || '';

  const isErroneousDefaultFather =
    !isSeed001 && fatherName === 'মোঃ রফিকুল ইসলাম';
  const isErroneousDefaultMother =
    !isSeed001 &&
    (motherName === 'মোসাঃ ফাতেমা বেগম' || motherName === 'মোসাম্মৎ আয়েশা বেগম');

  if (!fatherName || isErroneousDefaultFather) {
    if (matchedGuardian?.father_name_bn) {
      fatherName = matchedGuardian.father_name_bn;
    } else if (isSeed001) {
      fatherName = 'মোঃ রফিকুল ইসলাম';
    } else if (isSeed002) {
      fatherName = 'মাওলানা মাহমুদ উল্লাহ';
    } else if (isSeed003) {
      fatherName = 'মোঃ দেলোয়ার হোসেন';
    } else if (isSeed004) {
      fatherName = 'মুহাম্মদ জামিলুর রহমান';
    }
  }

  if (!motherName || isErroneousDefaultMother) {
    if (matchedGuardian?.mother_name_bn) {
      motherName = matchedGuardian.mother_name_bn;
    } else if (isSeed001) {
      motherName = 'মোসাম্মৎ আয়েশা বেগম';
    } else if (isSeed002) {
      motherName = 'ফাতেমা আক্তার';
    } else if (isSeed003) {
      motherName = 'নাজমা পারভীন';
    } else if (isSeed004) {
      motherName = 'মোসাম্মৎ রাবেয়া বসরী';
    }
  }

  const guardianMobile =
    raw.guardian_mobile ||
    meta.guardian_mobile ||
    matchedGuardian?.mobile ||
    raw.mobile ||
    meta.mobile ||
    '';
  const resolvedStudentInstId = resolveInstCode(raw.institution_id || meta.institution_id || raw.institutionId || 'inst-001');
  const defaultInstAddress =
    resolvedStudentInstId === 'inst-002'
      ? 'মনোহরগঞ্জ রোড, লাকসাম, কুমিল্লা'
      : resolvedStudentInstId === 'inst-003'
      ? 'দৌলতগঞ্জ বাজার সংলগ্ন, লাকসাম, কুমিল্লা'
      : resolvedStudentInstId === 'inst-004'
      ? 'পশ্চিমগাঁও মডেল টাউন, লাকসাম, কুমিল্লা'
      : resolvedStudentInstId === 'inst-005'
      ? 'কান্দিরপাড়, কুমিল্লা সদর, কুমিল্লা'
      : resolvedStudentInstId === 'inst-001'
      ? 'ছনগাঁও, লাকসাম, কুমিল্লা'
      : 'বাংলাদেশ';
  const presentAddress =
    raw.present_address || meta.present_address || matchedGuardian?.address || defaultInstAddress;
  const permanentAddress =
    raw.permanent_address || meta.permanent_address || matchedGuardian?.address || presentAddress;

  return {
    ...meta,
    ...raw,
    id: String(meta.id || raw.id || `std-${Date.now()}`),
    institution_id: resolvedStudentInstId,
    student_id: studentId,
    ...(raw.legacy_student_id || meta.legacy_student_id
      ? { legacy_student_id: String(raw.legacy_student_id || meta.legacy_student_id) }
      : {}),
    name_bn: fullNameBn,
    name_en: fullNameEn,
    name_ar: raw.name_ar || meta.name_ar || '',
    photo_url: photoUrl,
    roll_no: raw.roll_no || meta.roll_no || '01',
    class_id: normalizeClassId(raw.class_id || meta.class_id, resolvedStudentInstId),
    section_id: raw.section_id || meta.section_id || 'ক',
    shift: raw.shift || meta.shift || 'Morning',
    gender,
    dob: raw.dob || meta.dob || '2020-01-01',
    blood_group: raw.blood_group || meta.blood_group || 'A+',
    religion: raw.religion || meta.religion || 'Islam',
    nationality: raw.nationality || meta.nationality || 'Bangladeshi',
    mobile: raw.mobile || meta.mobile || guardianMobile,
    guardian_mobile: guardianMobile,
    present_address: presentAddress,
    permanent_address: permanentAddress,
    admission_no: raw.admission_no || meta.admission_no || `ADM-${String(new Date().getFullYear()).slice(-2)}-${raw.id || '01'}`,
    admission_date: raw.admission_date || meta.admission_date || `${new Date().getFullYear()}-01-01`,
    father_name: fatherName,
    mother_name: motherName,
    guardian_id: guardianId || 'grd-001',
    discount_type: raw.discount_type || meta.discount_type || 'None',
    discount_amount: Number(raw.discount_amount ?? meta.discount_amount ?? 0),
    scholarship_percentage: Number(raw.scholarship_percentage ?? meta.scholarship_percentage ?? 0),
    special_waiver_remarks: raw.special_waiver_remarks || meta.special_waiver_remarks || '',
    qr_token: raw.qr_token || meta.qr_token || `QR-VERIFY-${studentId}`,
    status:
      raw.status?.toLowerCase() === 'active' || meta.status === 'active'
        ? 'active'
        : raw.status || meta.status || 'active',
    session_id: raw.session_id || meta.session_id || String(new Date().getFullYear()),
    birth_registration_number: raw.birth_registration_number || meta.birth_registration_number || '',
    role: raw.role || meta.role || 'student',
    roles: raw.roles || meta.roles || (raw.role ? [raw.role] : ['student']),
    permissions: raw.permissions || meta.permissions || [],
    created_at: raw.createdAt || raw.created_at || meta.created_at || new Date().toISOString(),
    updated_at: raw.updatedAt || raw.updated_at || meta.updated_at || new Date().toISOString(),
  };
};

const normalizeEmployeeStatus = (rawStatus: unknown): 'active' | 'inactive' | 'leave' | 'resigned' => {
  const val = String(rawStatus ?? '').trim().toLowerCase();
  if (val === 'inactive' || val === 'leave' || val === 'resigned') return val;
  return 'active';
};

const normalizeEmployeeGender = (rawGender: unknown): 'Male' | 'Female' => {
  return String(rawGender ?? '').trim().toLowerCase() === 'female' ? 'Female' : 'Male';
};

export const normalizeTeacher = (raw: any): Teacher => {
  const meta = raw.metaPayload || raw.meta_payload || {};
  const nameBn =
    meta.name_bn ||
    raw.name_bn ||
    meta.fullNameBn ||
    raw.fullNameBn ||
    meta.name ||
    raw.name ||
    meta.name_en ||
    raw.fullNameEn ||
    raw.name_en ||
    'সম্মানিত শিক্ষক';
  const nameEn =
    meta.name_en || raw.name_en || raw.fullNameEn || meta.fullNameEn || nameBn || 'Faculty Member';
  const instId = resolveInstCode(meta.institution_id || raw.institution_id || raw.institutionId || 'inst-001');
  const instCode3 = formatDynamicInstitutionCode3(instId);
  const currentYr = new Date().getFullYear();
  const teacherId =
    raw.teacherId ||
    raw.teacher_id ||
    meta.teacher_id ||
    meta.teacherId ||
    `TCH-${instCode3}-${currentYr}-${String(raw.id || '001').replace(/\D/g, '').slice(-3).padStart(3, '0')}`;
  const isNonMadrasa = ['inst-003', 'inst-004', 'inst-005'].includes(instId);
  const defaultClassId = getDefaultClassIdForInst(instId);
  const designation =
    meta.designation ||
    raw.designation ||
    meta.designation_bn ||
    raw.designation_bn ||
    meta.title ||
    raw.title ||
    (isNonMadrasa ? 'সহকারী শিক্ষক' : 'সহকারী শিক্ষক / উস্তাদ');
  const qualification =
    meta.qualification ||
    raw.qualification ||
    meta.educational_qualification ||
    raw.educational_qualification ||
    meta.degree ||
    raw.degree ||
    (isNonMadrasa ? 'এম.এ / এম.এসসি (স্নাতকোত্তর)' : 'দাওরায়ে হাদিস / কামিল (মাস্টার্স সমমান)');
  const department =
    meta.department ||
    raw.department ||
    meta.department_bn ||
    raw.department_bn ||
    (isNonMadrasa ? 'সাধারণ শিক্ষা বিভাগ' : 'নূরানী ও ইসলামিক স্টাডিজ');

  const rawAssignedClasses: any = meta.assigned_classes ?? raw.assigned_classes;
  const normalizedAssignedClasses =
    Array.isArray(rawAssignedClasses) && rawAssignedClasses.length > 0
      ? rawAssignedClasses.map((cid) => normalizeClassId(cid, instId))
      : [];

  const resolvedPhoto =
    meta.photo_url !== undefined
      ? meta.photo_url
      : raw.photo_url !== undefined
      ? raw.photo_url
      : '';

  return {
    ...raw,
    ...meta,
    id: String(meta.id || raw.id || `tch-${Date.now()}`),
    institution_id: instId,
    teacher_id: teacherId,
    ...(raw.legacy_teacher_id || meta.legacy_teacher_id
      ? { legacy_teacher_id: String(raw.legacy_teacher_id || meta.legacy_teacher_id) }
      : {}),
    role: raw.role || meta.role || 'teacher',
    roles: raw.roles || meta.roles || (raw.role ? [raw.role] : ['teacher']),
    ...(raw.is_principal !== undefined || meta.is_principal !== undefined
      ? { is_principal: Boolean(raw.is_principal ?? meta.is_principal) }
      : {}),
    permissions: raw.permissions || meta.permissions || [],
    name_bn: nameBn,
    name_en: nameEn,
    designation,
    department,
    department_id: meta.department_id || raw.department_id || raw.departmentId || 'dept-01',
    qualification,
    mobile: raw.mobile || meta.mobile || '',
    email: raw.email || meta.email || '',
    gender: normalizeEmployeeGender(meta.gender ?? raw.gender),
    photo_url: typeof resolvedPhoto === 'string' ? resolvedPhoto.trim() : '',
    blood_group: meta.blood_group || raw.blood_group || 'O+',
    nid: meta.nid || raw.nid || '',
    address: meta.address || raw.address || '',
    joining_date: meta.joining_date || raw.joining_date || '2020-01-01',
    salary_amount: Number(meta.salary_amount ?? raw.salary_amount ?? 25000),
    experience_years: Number(meta.experience_years ?? raw.experience_years ?? 5),
    assigned_classes: normalizedAssignedClasses,
    assigned_subjects: Array.isArray(meta.assigned_subjects)
      ? meta.assigned_subjects
      : Array.isArray(raw.assigned_subjects)
      ? raw.assigned_subjects
      : [],
    status: normalizeEmployeeStatus(raw.status ?? meta.status),
    qr_token: meta.qr_token || raw.qr_token || `QR-${teacherId}-VERIFIED`,
  };
};

export const normalizeStaff = (raw: any): Staff => {
  const meta = raw.metaPayload || raw.meta_payload || {};
  const resolvedStaffInstId = resolveInstCode(meta.institution_id || raw.institution_id || raw.institutionId || 'inst-001');
  const instCode3 = formatDynamicInstitutionCode3(resolvedStaffInstId);
  const currentYr = new Date().getFullYear();
  const staffId =
    raw.employee_id ||
    meta.employee_id ||
    raw.staffId ||
    raw.staff_id ||
    meta.staff_id ||
    `STF-${instCode3}-${currentYr}-${String(raw.id || '001').replace(/\D/g, '').slice(-3).padStart(3, '0')}`;
  const resolvedPhoto =
    meta.photo_url !== undefined
      ? meta.photo_url
      : raw.photo_url !== undefined
      ? raw.photo_url
      : '';

  return {
    ...raw,
    ...meta,
    id: String(meta.id || raw.id || `stf-${Date.now()}`),
    institution_id: resolvedStaffInstId,
    employee_id: staffId,
    ...(raw.legacy_employee_id || meta.legacy_employee_id
      ? { legacy_employee_id: String(raw.legacy_employee_id || meta.legacy_employee_id) }
      : {}),
    role: raw.role || meta.role || 'office_staff',
    roles: raw.roles || meta.roles || (raw.role ? [raw.role] : ['office_staff']),
    permissions: raw.permissions || meta.permissions || [],
    name_bn: meta.name_bn || raw.name_bn || 'মোঃ কর্মকর্তা',
    name_en: raw.fullNameEn || raw.name_en || meta.name_en || 'Staff Member',
    designation: meta.designation || raw.designation || 'কর্মকর্তা',
    department: meta.department || raw.department || 'প্রশাসনিক শাখা',
    salary_amount: Number(meta.salary_amount ?? raw.salary_amount ?? 20000),
    mobile: raw.mobile || meta.mobile || '',
    email: raw.email || meta.email || '',
    gender: normalizeEmployeeGender(meta.gender ?? raw.gender),
    blood_group: meta.blood_group || raw.blood_group || '',
    nid: meta.nid || raw.nid || '',
    address: meta.address || raw.address || '',
    photo_url: typeof resolvedPhoto === 'string' ? resolvedPhoto.trim() : '',
    qr_token: meta.qr_token || raw.qr_token || `QR-${staffId}-VERIFIED`,
    joining_date: meta.joining_date || raw.joining_date || '2020-01-01',
    status: normalizeEmployeeStatus(raw.status ?? meta.status),
  };
};

export const normalizeAdmission = (raw: any): AdmissionApplication => {
  const meta = raw.metaPayload || {};
  const resolvedAdmInstId = resolveInstCode(meta.institution_id || raw.institution_id || raw.institutionId || 'inst-001');
  const appNo = raw.applicationNo || raw.application_no || meta.application_no || `ADM-${new Date().getFullYear()}-${raw.id || '101'}`;
  const rawPhoto = meta.photo_url || raw.photo_url || '';
  return {
    ...meta,
    id: String(meta.id || raw.id || `adm-${Date.now()}`),
    institution_id: resolvedAdmInstId,
    application_no: appNo,
    applicant_name_bn: raw.applicantNameBn || raw.applicant_name_bn || meta.applicant_name_bn || '',
    applicant_name_en: raw.applicantNameEn || raw.applicant_name_en || meta.applicant_name_en || '',
    gender: meta.gender || raw.gender || 'Male',
    dob: meta.dob || raw.dob || '',
    religion: meta.religion || raw.religion || '',
    blood_group: meta.blood_group || raw.blood_group || '',
    birth_reg_no: meta.birth_reg_no || raw.birth_reg_no || '',
    class_id: normalizeClassId(raw.classApplied || raw.class_id || meta.class_id, resolvedAdmInstId),
    session_id: meta.session_id || raw.session_id || String(new Date().getFullYear()),
    father_name: raw.guardianName || meta.father_name || meta.father_name_bn || raw.father_name || '',
    father_name_en: meta.father_name_en || raw.father_name_en || '',
    mother_name: meta.mother_name || meta.mother_name_bn || raw.mother_name || '',
    mother_name_en: meta.mother_name_en || raw.mother_name_en || '',
    guardian_mobile: raw.guardianMobile || raw.guardian_mobile || meta.guardian_mobile || '',
    present_address: meta.present_address || raw.present_address || '',
    permanent_address: meta.permanent_address || raw.permanent_address || '',
    father_occupation: meta.father_occupation || raw.father_occupation || '',
    mother_nid: meta.mother_nid || raw.mother_nid || '',
    mother_occupation: meta.mother_occupation || raw.mother_occupation || '',
    previous_school: meta.previous_school || raw.previous_school || '',
    section: meta.section || meta.section_id || raw.section || raw.section_id || '',
    workflow_status: raw.status || meta.workflow_status || raw.workflow_status || 'Submitted',
    payment_status: raw.payment_status || meta.payment_status || 'Unpaid',
    application_fee: Number(meta.application_fee ?? raw.application_fee ?? 0) || 0,
    official_admission_fee:
      meta.official_admission_fee !== undefined || raw.official_admission_fee !== undefined
        ? Number(meta.official_admission_fee ?? raw.official_admission_fee)
        : undefined,
    admission_invoice_no: meta.admission_invoice_no || raw.admission_invoice_no,
    admitted_student_id: meta.admitted_student_id || raw.admitted_student_id,
    admitted_roll_no: meta.admitted_roll_no || raw.admitted_roll_no,
    uploaded_documents: Array.isArray(meta.uploaded_documents)
      ? meta.uploaded_documents
      : Array.isArray(raw.uploaded_documents)
      ? raw.uploaded_documents
      : [],
    review_notes: meta.review_notes || raw.review_notes || raw.reviewNotes || '',
    verified_by: meta.verified_by || raw.verified_by,
    approved_by: meta.approved_by || raw.approved_by,
    submitted_at: raw.createdAt || meta.submitted_at || raw.submitted_at || new Date().toISOString(),
    photo_url: typeof rawPhoto === 'string' ? rawPhoto.trim() : '',
  };
};
