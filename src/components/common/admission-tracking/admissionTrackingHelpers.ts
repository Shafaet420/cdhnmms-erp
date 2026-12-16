import { AdmissionApplication, AcademicClass, Institution } from '../../../types';
import { normalizeBdMobile, isValidBdMobile } from '../../../utils/numberValidation';

export interface TrackingStep {
  step: number;
  title: string;
  desc: string;
  isCompleted: boolean;
  isCurrent: boolean;
  time: string;
}

export interface TrackFetchResult {
  application: AdmissionApplication | null;
  isMaskedPublic: boolean;
  error?: string;
}

export const maskMobileClient = (raw?: string): string => {
  const digits = normalizeBdMobile(String(raw || ''));
  if (digits.length >= 11) {
    return `${digits.slice(0, 3)}****${digits.slice(-4)}`;
  }
  return 'গোপন (সুরক্ষিত)';
};

export const maskNameClient = (raw?: string): string => {
  const text = String(raw || '').trim();
  if (!text) return '';
  return text
    .split(/\s+/)
    .map((part) => (part.length <= 2 ? `${part.charAt(0)}*` : `${part.slice(0, 2)}${'*'.repeat(Math.min(4, part.length - 2))}`))
    .join(' ');
};

export const getStepProgress = (status: string) => {
  switch (status) {
    case 'Submitted':
      return { index: 1, label: 'আবেদন গৃহীত', color: 'blue' };
    case 'Verified':
      return { index: 2, label: 'কাগজপত্র যাচাই সম্পন্ন', color: 'indigo' };
    case 'Under Review':
      return { index: 3, label: 'সাক্ষাৎকার ও পর্যালোচনা', color: 'purple' };
    case 'Approved':
    case 'Completed':
      return { index: 4, label: 'ভর্তি অনুমোদিত ও নিশ্চিত', color: 'emerald' };
    case 'Rejected':
      return { index: 1, label: 'আবেদন বাতিল', color: 'red' };
    case 'Need Correction':
      return { index: 1, label: 'সংশোধন প্রয়োজন', color: 'amber' };
    default:
      return { index: 1, label: 'আবেদন গৃহীত', color: 'blue' };
  }
};

export const buildWorkflowSteps = (
  stepInfo: { index: number; label: string; color: string },
  activeApplication: AdmissionApplication | null,
  isMadrasa: boolean,
  institution: Institution
): TrackingStep[] => [
  {
    step: 1,
    title: 'আবেদন জমা গ্রহণ',
    desc: 'অনলাইন আবেদন ও প্রাথমিক তথ্য আর্কাইভে সংরক্ষিত হয়েছে',
    isCompleted: stepInfo.index >= 1 && activeApplication?.workflow_status !== 'Rejected',
    isCurrent: stepInfo.index === 1,
    time: activeApplication?.submitted_at
      ? new Date(activeApplication.submitted_at).toLocaleDateString('bn-BD', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })
      : 'সম্পন্ন',
  },
  {
    step: 2,
    title: 'কাগজপত্র যাচাই (Verification)',
    desc: 'জন্ম নিবন্ধন, ছবি ও প্রার্থীর তথ্য ভর্তি সেল কর্তৃক যাচাই',
    isCompleted: stepInfo.index >= 2,
    isCurrent: stepInfo.index === 2,
    time: activeApplication?.verified_by
      ? `যাচাইকারী: ${activeApplication.verified_by}`
      : stepInfo.index >= 2
      ? 'যাচাই সম্পন্ন'
      : 'অপেক্ষমাণ',
  },
  {
    step: 3,
    title: 'মৌখিক পরীক্ষা / সাক্ষাৎকার',
    desc: isMadrasa
      ? 'কুরআন তেলাওয়াত, উচ্চারণ ও প্রাথমিক মেধা মূল্যায়ন'
      : 'লিখিত/মৌখিক সাক্ষাৎকার ও প্রাথমিক মেধা মূল্যায়ন',
    isCompleted: stepInfo.index >= 3,
    isCurrent: stepInfo.index === 3,
    time:
      stepInfo.index >= 3
        ? 'মূল্যায়ন সম্পন্ন'
        : stepInfo.index === 2
        ? 'তারিখ নির্ধারিত হবে'
        : 'অপেক্ষমাণ',
  },
  {
    step: 4,
    title: 'ভর্তি অনুমোদন ও রোল বরাদ্দ',
    desc: `${institution?.principal_designation || (isMadrasa ? 'মুহতামিম' : 'অধ্যক্ষ / প্রধান শিক্ষক')}-এর স্বাক্ষর ও চূড়ান্ত অনুমোদন`,
    isCompleted: stepInfo.index >= 4,
    isCurrent: stepInfo.index === 4,
    time: activeApplication?.approved_by
      ? `অনুমোদনকারী: ${activeApplication.approved_by}`
      : stepInfo.index >= 4
      ? 'অনুমোদিত'
      : 'প্রক্রিয়াধীন',
  },
];

export const findAdmissionMatchTwoFactorLocal = (
  instAdmissions: AdmissionApplication[],
  applicationNo: string,
  guardianMobile: string
): AdmissionApplication | undefined => {
  const cleanAppNo = applicationNo.trim().toLowerCase();
  const cleanMobile = normalizeBdMobile(guardianMobile);
  if (!cleanAppNo || !isValidBdMobile(cleanMobile)) return undefined;

  const found = instAdmissions.find((app) => {
    const appNo = (app.application_no || '').trim().toLowerCase();
    const appId = (app.id || '').trim().toLowerCase();
    const storedMob = normalizeBdMobile(app.guardian_mobile || '');
    return (
      (appNo === cleanAppNo || appId === cleanAppNo) &&
      storedMob.length >= 11 &&
      storedMob.slice(-11) === cleanMobile.slice(-11)
    );
  });

  if (!found) return undefined;

  // Return strictly masked representation on public fallback
  return {
    ...found,
    applicant_name_bn: maskNameClient(found.applicant_name_bn),
    applicant_name_en: maskNameClient(found.applicant_name_en),
    father_name: maskNameClient(found.father_name),
    mother_name: '',
    guardian_mobile: maskMobileClient(found.guardian_mobile),
    dob: '',
    birth_reg_no: '',
    father_nid: '',
    mother_nid: '',
    present_address: '',
    permanent_address: '',
    uploaded_documents: [],
  };
};

export const fetchAdmissionTrackTwoFactor = async (
  applicationNo: string,
  guardianMobile: string,
  institution: Institution,
  classes: AcademicClass[]
): Promise<TrackFetchResult> => {
  const instId = institution?.id || 'inst-001';
  const cleanAppNo = applicationNo.trim();
  const cleanMobile = normalizeBdMobile(guardianMobile);

  if (!cleanAppNo || cleanAppNo.length < 4 || !isValidBdMobile(cleanMobile)) {
    return {
      application: null,
      isMaskedPublic: true,
      error: 'সঠিক আবেদন নম্বর এবং অভিভাবকের ১১ ডিজিটের মোবাইল নম্বর—উভয়ই প্রদান করুন।',
    };
  }

  const params = new URLSearchParams({
    application_no: cleanAppNo,
    mobile: cleanMobile,
    institution_id: instId,
  });

  const res = await fetch(`/api/admissions/track?${params.toString()}`, {
    headers: { 'x-institution-id': instId },
  });
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    return {
      application: null,
      isMaskedPublic: true,
      error: data?.error || 'আবেদন নম্বর ও মোবাইল নম্বর মেলেনি।',
    };
  }

  if (data?.success && Array.isArray(data.data) && data.data.length > 0) {
    const raw = data.data[0];
    const isMaskedPublic = Boolean(data.isMaskedPublic ?? raw.is_masked_public ?? true);
    const meta = raw.metaPayload || {};
    const mapped: AdmissionApplication = {
      id: String(raw.id || `adm-${Date.now()}`),
      institution_id: instId,
      application_no: raw.application_no || raw.applicationNo || cleanAppNo.toUpperCase(),
      applicant_name_bn: raw.applicant_name_bn || raw.applicantNameBn || 'শিক্ষার্থী',
      applicant_name_en: raw.applicant_name_en || raw.applicantNameEn || '',
      gender: raw.gender || 'Male',
      dob: isMaskedPublic ? '' : raw.dob || meta.dob || '',
      religion: isMaskedPublic ? '' : raw.religion || meta.religion || '',
      blood_group: isMaskedPublic ? '' : raw.blood_group || meta.blood_group || '',
      birth_reg_no: isMaskedPublic ? '' : raw.birth_reg_no || meta.birth_reg_no || '',
      class_id: raw.class_id || raw.classApplied || meta.class_id || classes[0]?.id || '',
      session_id: raw.session_id || meta.session_id || institution?.current_session || String(new Date().getFullYear()),
      father_name: raw.father_name || raw.guardianName || '',
      mother_name: isMaskedPublic ? '' : raw.mother_name || meta.mother_name || '',
      guardian_mobile: raw.guardian_mobile || raw.guardianMobile || maskMobileClient(cleanMobile),
      present_address: isMaskedPublic ? '' : raw.present_address || meta.present_address || '',
      permanent_address: isMaskedPublic ? '' : raw.permanent_address || meta.permanent_address || '',
      workflow_status: raw.workflow_status || raw.status || 'Submitted',
      payment_status: raw.payment_status || raw.paymentStatus || 'Unpaid',
      application_fee: Number(raw.application_fee ?? meta.application_fee ?? 0) || 0,
      official_admission_fee: raw.official_admission_fee,
      admission_invoice_no: raw.admission_invoice_no,
      admitted_student_id: raw.admitted_student_id,
      admitted_roll_no: raw.admitted_roll_no || meta.admitted_roll_no || undefined,
      review_notes: raw.review_notes || '',
      verified_by: raw.verified_by || '',
      approved_by: raw.approved_by || '',
      photo_url: raw.photo_url || '',
      submitted_at: raw.submitted_at || raw.createdAt || new Date().toISOString(),
    };
    return { application: mapped, isMaskedPublic };
  }

  return {
    application: null,
    isMaskedPublic: true,
    error: 'আবেদন নম্বর ও মোবাইল নম্বর মেলেনি।',
  };
};
