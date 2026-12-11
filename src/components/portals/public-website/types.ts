export type PublicWebsiteTab =
  | 'home'
  | 'apply'
  | 'results'
  | 'verify'
  | 'notices'
  | 'events'
  | 'gallery'
  | 'teachers'
  | 'academic'
  | 'downloads'
  | 'contact'
  | 'tracking';

export type AcademicSubTab =
  | 'departments'
  | 'classes'
  | 'curriculum'
  | 'teachers'
  | 'routines'
  | 'exams';

export type LayoutTheme = 'classic_islamic' | 'modern_academy' | 'university_portal';

export interface HeroSlideItem {
  id: string;
  image_url: string;
  title_bn?: string;
  subtitle_bn?: string;
  badge?: string;
  link_action?: string;
  is_active?: boolean;
}

export interface ApplyFormState {
  name_bn: string;
  name_en: string;
  gender: '' | 'Male' | 'Female';
  dob: string;
  religion: string;
  blood_group: string;
  birth_reg_no: string;
  department_id: string;
  class_id: string;
  session_id: string;
  father_name: string;
  father_name_en: string;
  mother_name: string;
  mother_name_en: string;
  guardian_mobile: string;
  present_address: string;
  permanent_address: string;
  photo_url: string;
  father_nid: string;
  father_occupation: string;
  mother_nid: string;
  mother_occupation: string;
  previous_school: string;
  section: string;
  uploaded_documents: { name: string; url: string }[];
}
