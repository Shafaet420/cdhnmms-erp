import { Institution } from '../../../types';
import { DEFAULT_INSTITUTION_HMAC_SALT, generateSignedQRPayload } from '../../../utils/securityCrypto';

export const ISLAMIC_PATTERN_BG = `url("data:image/svg+xml,%3Csvg width='40' height='40' viewBox='0 0 40 40' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M20 20.5V18H0v-2h20v-2H0v-2h20v-2H0V8h20V6H0V4h20V2H0V0h22v20h2V0h2v20h2V0h2v20h2V0h2v20h2V0h2v20h2v2H20v-1.5zM0 20h2v20H0V20zm4 0h2v20H4V20zm4 0h2v20H8V20zm4 0h2v20h-2V20zm4 0h2v20h-2V20zm4 4h20v2H20v-2zm0 4h20v2H20v-2zm0 4h20v2H20v-2zm0 4h20v2H20v-2z' fill='%23ffffff' fill-opacity='0.05' fill-rule='evenodd'/%3E%3C/svg%3E")`;

export const CERTIFICATE_DOCUMENT_TYPES = [
  'Transfer Certificate',
  'Testimonial',
  'Experience Certificate',
  'Character Certificate',
  'Bonafide Certificate',
  'Salary Certificate',
  'Promotion Certificate',
];

export const STANDARD_SPECIALIZED_TYPES = [
  'Student ID Card',
  'Teacher ID Card',
  'Staff ID Card',
  'Admit Card',
  'Marksheet',
  '4-Semester Result Sheet',
  'Transfer Certificate',
  'Testimonial',
  'Character Certificate',
  'Bonafide Certificate',
  'Experience Certificate',
  'Salary Certificate',
  'Salary Payslip',
  'Fee Receipt',
  'Money Receipt',
  'Admission Form',
  'Promotion Certificate',
];

export interface DocumentTemplateSharedProps {
  documentType: string;
  data: any;
  institution: Institution;
  isMadrasa: boolean;
  qrDataUrl: string;
  validPhotoUrl: string;
  resolvedControllerSig: string;
  onPhotoError: () => void;
}

export const buildDocumentQrToken = (
  documentType: string,
  data: any,
  institution: Institution,
  hmacSalt?: string
): string => {
  if (typeof data?.signed_token === 'string' && data.signed_token.startsWith('CDH-SIG:v1:')) {
    return data.signed_token;
  }
  if (typeof data?.qr_token === 'string' && data.qr_token.startsWith('CDH-SIG:v1:')) {
    return data.qr_token;
  }
  let type: any = 'DOCUMENT';
  if (documentType === 'Student ID Card') type = 'STUDENT_ID';
  else if (documentType === 'Teacher ID Card') type = 'TEACHER_ID';
  else if (documentType === 'Staff ID Card') type = 'STAFF_ID';
  else if (documentType === 'Admit Card') type = 'ADMIT_CARD';
  else if (documentType.includes('Receipt')) type = 'RECEIPT';

  const signed = generateSignedQRPayload(
    {
      type,
      id: String(
        data?.student_id || data?.teacher_id || data?.employee_id || data?.recipient_id || data?.id || 'ID-001'
      ),
      serial_no: String(
        data?.serial_no || data?.student_id || data?.teacher_id || data?.employee_id || data?.recipient_id || 'SN-001'
      ),
      institution_id: data?.institution_id || institution?.id || 'inst-001',
      session: institution?.current_session || String(new Date().getFullYear()),
      roll: data?.roll_no ? String(data.roll_no) : undefined,
      class_name: data?.class_name || data?.class_id,
      name: data?.name_bn || data?.student_name || data?.recipient_name,
      exam_title: data?.exam_title,
    },
    hmacSalt || DEFAULT_INSTITUTION_HMAC_SALT
  );

  return (
    signed.token ||
    data?.qr_token ||
    `QR-VERIFY-${data?.serial_no || data?.id || institution?.code || 'ERP'}`
  );
};
