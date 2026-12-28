import type {
  Institution,
  AcademicClass,
  AcademicSubject,
} from "../../types/index.ts";

export const initialInstitution: Institution = {
  id: 'inst-001',
  name_bn: '',
  name_en: '',
  name_ar: '',
  code: '',
  category: 'madrasa_nurani',
  type: 'Combined',
  established_year: '',
  address_bn: '',
  address_en: '',
  phone: '',
  email: '',
  website: '',
  principal_name: '',
  principal_designation: '',
  principal_photo: '',
  principal_speech: '',
  eiin_or_reg_no: '',
  logo_url: '',
  signature_url: '',
  seal_url: '',
  primary_brand_color: '#047857',
  brand_typography: 'bangla',
  theme_color: '#047857',
  theme_color_primary: '#047857',
  secondary_color: '#0f172a',
  accent_color: '#d97706',
  id_card_template: 'emerald_arch',
  teacher_id_card_template: 'golden_crescent',
  staff_id_card_template: 'solar_ribbon',
  id_card_use_brand_colors: false,
  status: 'active',
  current_session: String(new Date().getFullYear()),
  hijri_session: '',
  semester_mode: '2-semester',
  footer_text: '',
};

export const initialInstitutions: Institution[] = [];

export const initialDepartments: any[] = [];

export const initialClasses: AcademicClass[] = [];

export const initialSubjects: AcademicSubject[] = [];
