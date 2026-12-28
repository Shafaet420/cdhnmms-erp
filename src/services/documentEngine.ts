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

export const INITIAL_DOCUMENT_REQUESTS: DocumentRequest[] = [];

