import { DocumentTemplate, DocumentRequest } from '../types';
import { ACADEMIC_AND_ID_TEMPLATES } from './document-engine/templatesAcademicAndId';
import { CERTIFICATE_TEMPLATES } from './document-engine/templatesCertificates';
import { ADMIN_AND_HR_TEMPLATES } from './document-engine/templatesAdminAndHr';

export {
  toBengaliDigits,
  numberToBengaliWords,
  generateDocumentSerial,
  interpolateDocumentTemplate,
  buildDocumentContext
} from './document-engine/documentFormatting';

export const DEFAULT_DOCUMENT_TEMPLATES: DocumentTemplate[] = [
  ...ACADEMIC_AND_ID_TEMPLATES,
  ...CERTIFICATE_TEMPLATES,
  ...ADMIN_AND_HR_TEMPLATES
];

const currentDocYear = new Date().getFullYear();

export const INITIAL_DOCUMENT_REQUESTS: DocumentRequest[] = [
  {
    id: 'req-001',
    institution_id: 'inst-001',
    request_no: `REQ-${currentDocYear}-0042`,
    student_id: 'STD-001-2026-001',
    student_name: 'মুহাম্মদ আব্দুল্লাহ',
    class_name: 'হিফজুল কুরআন বিভাগ',
    document_type: 'Transfer Certificate (TC)',
    reason: 'পারিবারিক স্থানান্তর ও জেলা পরিবর্তন',
    requested_date: `${currentDocYear}-09-18`,
    status: 'Pending',
  },
  {
    id: 'req-002',
    institution_id: 'inst-001',
    request_no: `REQ-${currentDocYear}-0043`,
    student_id: 'STD-001-2026-002',
    student_name: 'মুহাম্মদ ওমর ফারুক',
    class_name: 'নূরানী ৩য় শ্রেণি',
    document_type: 'Testimonial',
    reason: 'উচ্চশিক্ষা প্রতিষ্ঠানে ভর্তি আবেদন',
    requested_date: `${currentDocYear}-09-19`,
    status: 'Approved',
    approved_by: 'মুহতামিম / অধ্যক্ষ',
    issued_document_id: `DOC-${currentDocYear}-TST-0012`
  },
  {
    id: 'req-003',
    institution_id: 'inst-001',
    request_no: `REQ-${currentDocYear}-0044`,
    student_id: 'STD-001-2026-003',
    student_name: 'মাহমুদা আক্তার',
    class_name: 'কিতাব ১ম বর্ষ',
    document_type: 'Bonafide Certificate',
    reason: 'সরকারি উপবৃত্তি ও ব্যাংক একাউন্ট ভেরিফিকেশন',
    requested_date: `${currentDocYear}-09-20`,
    status: 'Issued',
    approved_by: 'মুহতামিম / অধ্যক্ষ',
    issued_document_id: `DOC-${currentDocYear}-BNF-0031`
  }
];
