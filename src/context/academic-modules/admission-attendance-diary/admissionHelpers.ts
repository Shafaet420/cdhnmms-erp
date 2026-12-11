import {
  AdmissionApplication,
  Student,
  Guardian,
  AcademicClass,
  Institution,
  IssuedDocument,
} from '../../../types';
import { getInstitutionPrefix } from '../normalizers';

const MAX_LOCAL_STORAGE_ADMISSIONS_CHARS = 2_800_000;

export const sanitizeAdmissionsForStorage = (list: AdmissionApplication[]): AdmissionApplication[] => {
  const fullJson = JSON.stringify(list);
  if (fullJson.length <= MAX_LOCAL_STORAGE_ADMISSIONS_CHARS) {
    return list;
  }
  // Keep newest 5 applications intact (up to 1.5MB data URLs) and trim older base64 blobs only when near localStorage quota
  return list.map((app, idx) => {
    const keepFull = idx < 5;
    const photoLimit = keepFull ? 1_500_000 : 200_000;
    const docLimit = keepFull ? 1_500_000 : 50_000;
    return {
      ...app,
      photo_url:
        app.photo_url && app.photo_url.startsWith('data:') && app.photo_url.length > photoLimit
          ? ''
          : app.photo_url,
      uploaded_documents: Array.isArray(app.uploaded_documents)
        ? app.uploaded_documents.map((d) =>
            d.url && d.url.startsWith('data:') && d.url.length > docLimit
              ? { name: d.name, url: '' }
              : d
          )
        : [],
    };
  });
};

export function buildApprovedStudentAndGuardian({
  app,
  resolvedAppInst,
  institution,
  students,
  guardians,
  classObj,
}: {
  app: AdmissionApplication;
  resolvedAppInst: string;
  institution: Institution;
  students: Student[];
  guardians: Guardian[];
  classObj?: AcademicClass;
}) {
  const classStudents = students.filter(
    (s) => s.class_id === app.class_id && (s.institution_id || 'inst-001') === resolvedAppInst
  );
  const parseRollInt = (val?: string) => {
    if (!val) return 0;
    const ascii = String(val).replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
    return parseInt(ascii.replace(/\D/g, ''), 10) || 0;
  };
  const maxExistingRoll = classStudents.reduce(
    (maxR, s) => Math.max(maxR, parseRollInt(s.roll_no)),
    0
  );
  const nextRoll = String(Math.max(classStudents.length + 1, maxExistingRoll + 1)).padStart(2, '0');

  const cleanGuardianMobile = String(app.guardian_mobile || '').trim();
  const existingGuardian = cleanGuardianMobile
    ? guardians.find(
        (g) =>
          (g.institution_id || 'inst-001') === resolvedAppInst &&
          String(g.mobile || '').trim() === cleanGuardianMobile
      )
    : undefined;

  const newGuardianId =
    existingGuardian?.id ||
    `grd-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  const guardianUsername = `G-${cleanGuardianMobile.substring(
    Math.max(0, cleanGuardianMobile.length - 6)
  )}`;

  let newlyCreatedGuardian: Guardian | null = null;
  if (!existingGuardian) {
    newlyCreatedGuardian = {
      id: newGuardianId,
      institution_id: resolvedAppInst,
      father_name_bn: app.father_name,
      father_name_en: app.father_name_en || app.father_name,
      mother_name_bn: app.mother_name,
      mother_name_en: app.mother_name_en || app.mother_name,
      mother_nid: app.mother_nid,
      mother_occupation: app.mother_occupation,
      occupation: app.father_occupation || 'অভিভাবক',
      annual_income: '৩,০০,০০০',
      mobile: app.guardian_mobile,
      nid:
        app.father_nid ||
        '1985' + Math.floor(1000000000 + Math.random() * 9000000000),
      relationship: 'Father',
      address: app.present_address,
      emergency_contact: app.guardian_mobile,
    };
  }

  const tenantExistingStudents = students.filter(
    (s) => (s.institution_id || 'inst-001') === resolvedAppInst
  );
  const year = new Date().getFullYear();
  const prefix = institution?.code?.split('-')[0] || getInstitutionPrefix(institution.name_en);
  const maxStdSeq = tenantExistingStudents.reduce((max, s) => {
    const match = String(s.student_id || '').match(/(\d+)$/);
    const num = match ? parseInt(match[1], 10) : 0;
    return num > max ? num : max;
  }, tenantExistingStudents.length);
  let nextStdNum = maxStdSeq + 1;
  let candidateStudentId = `${prefix}-${year}-${String(nextStdNum).padStart(4, '0')}`;
  while (students.some((s) => s.student_id === candidateStudentId)) {
    nextStdNum += 1;
    candidateStudentId = `${prefix}-${year}-${String(nextStdNum).padStart(4, '0')}`;
  }
  const student_id = candidateStudentId;
  const qr_token = `QR-VERIFY-${student_id}`;
  const activeSession = app.session_id || institution.current_session || String(year);
  const newStd: Student = {
    id: `std-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    institution_id: resolvedAppInst,
    student_id,
    admission_no: app.application_no,
    roll_no: nextRoll,
    name_bn: app.applicant_name_bn,
    name_en: app.applicant_name_en,
    photo_url:
      app.photo_url ||
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&auto=format&fit=crop&q=80',
    gender: app.gender,
    dob: app.dob,
    blood_group: app.blood_group,
    religion: app.religion,
    birth_registration_number: app.birth_reg_no,
    nationality: 'Bangladeshi',
    mobile: app.guardian_mobile,
    father_name: app.father_name,
    mother_name: app.mother_name,
    guardian_mobile: app.guardian_mobile,
    present_address: app.present_address,
    permanent_address: app.permanent_address || app.present_address,
    admission_date: new Date().toISOString().split('T')[0],
    status: 'active',
    session_id: activeSession,
    class_id: app.class_id,
    section_id: app.section || classObj?.sections[0] || 'ক',
    shift: 'Morning',
    guardian_id: newGuardianId,
    qr_token,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return {
    newStd,
    newlyCreatedGuardian,
    newGuardianId,
    guardianUsername,
    nextStdNumForId: nextStdNum,
  };
}

export function buildAdmissionIdCard({
  finalStd,
  app,
  resolvedAppInst,
  institution,
  classes,
  classObj,
  nextStdNumForId,
}: {
  finalStd: Student;
  app: AdmissionApplication;
  resolvedAppInst: string;
  institution: Institution;
  classes: AcademicClass[];
  classObj?: AcademicClass;
  nextStdNumForId: number;
}): IssuedDocument {
  const year = new Date().getFullYear();
  const prefix = institution?.code?.split('-')[0] || getInstitutionPrefix(institution.name_en);
  const activeSession = app.session_id || institution.current_session || String(year);
  return {
    id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
    institution_id: resolvedAppInst,
    document_type: 'Student ID Card',
    serial_no: `${prefix}-IDC-${activeSession}-${String(nextStdNumForId).padStart(4, '0')}`,
    recipient_id: finalStd.student_id,
    recipient_name: finalStd.name_bn,
    class_or_designation: `${classObj?.name_bn || 'শ্রেণি'} (রোল: ${finalStd.roll_no})`,
    issue_date: new Date().toISOString().split('T')[0],
    qr_token: `QR-VERIFY-IDC-${finalStd.student_id}`,
    status: 'Valid',
    meta_payload: {
      student_name: finalStd.name_bn,
      name_bn: finalStd.name_bn,
      name_en: finalStd.name_en,
      student_id: finalStd.student_id,
      roll_no: finalStd.roll_no,
      class_name: classObj?.name_bn || classes[0]?.name_bn || '১ম শ্রেণি',
      father: app.father_name,
      father_name: app.father_name,
      mother_name: app.mother_name,
      blood: app.blood_group,
      blood_group: app.blood_group,
      mobile: app.guardian_mobile,
      emergency: app.guardian_mobile,
      photo_url: finalStd.photo_url,
      dob: app.dob,
      present_address: app.present_address,
    },
    digital_signature_present: true,
  };
}
