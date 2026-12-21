export type Language = 'bn' | 'en' | 'ar';
export type ThemeMode = 'light' | 'dark';

export type UserRole =
  | 'super_admin'
  | 'institution_admin'
  | 'principal'
  | 'vice_principal'
  | 'madrasa_admin'
  | 'nurani_admin'
  | 'hifz_admin'
  | 'school_admin'
  | 'cadet_admin'
  | 'coaching_admin'
  | 'branch_admin'
  | 'office_staff'
  | 'admission_officer'
  | 'teacher'
  | 'accountant'
  | 'exam_controller'
  | 'librarian'
  | 'hostel_super'
  | 'student'
  | 'guardian';

export type InstitutionCategory =
  | 'madrasa_nurani'
  | 'madrasa_qawmi'
  | 'madrasa_hifz'
  | 'school_primary'
  | 'school_high'
  | 'college'
  | 'kindergarten'
  | 'islamic_academy'
  | 'technical_institute';

export type WorkflowState =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'Verified'
  | 'Need Correction'
  | 'Approved'
  | 'Rejected'
  | 'Completed'
  | 'Archived';

export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave' | 'half_day' | 'Present' | 'Absent' | 'Late' | 'Leave';

export type CustomDomainStatus = 'pending_dns' | 'dns_verified' | 'active' | 'rejected';

export interface CustomDomainBinding {
  hostname: string;
  verification_token: string;
  status: CustomDomainStatus;
  dns_txt_verified: boolean;
  dns_routing_verified: boolean;
  requested_at: string;
  requested_by?: string;
  last_checked_at?: string;
  last_check_summary?: string;
  approved_at?: string;
  approved_by?: string;
  rejection_reason?: string;
}

export interface PlatformDomainConfig {
  base_domain: string;
  cname_target: string;
  server_ip: string;
  txt_record_prefix: string;
  root_domain_institution_id?: string;
}

export type IdCardTemplateId =
  | 'emerald_arch'
  | 'golden_crescent'
  | 'sunset_coral'
  | 'sapphire_sky'
  | 'aurora_landscape'
  | 'solar_ribbon';

export interface Institution {
  id: string;
  name_bn: string;
  name_en: string;
  name_ar: string;
  code: string;
  category: InstitutionCategory;
  institution_type?: string;
  type: 'Boys' | 'Girls' | 'Co-education' | 'Combined';
  established_year: string;
  address_bn: string;
  address_en: string;
  address?: string;
  phone: string;
  email: string;
  website: string;
  principal_teacher_id?: string;
  principal_name: string;
  principal_designation?: string;
  principal_photo?: string;
  principal_speech?: string;
  eiin_or_reg_no: string;
  eiin?: string;
  logo_url: string;
  signature_url: string;
  controller_signature_url?: string;
  seal_url: string;
  primary_brand_color?: string;
  brand_typography?: string;
  theme_color: string;
  theme_color_primary?: string;
  secondary_color: string;
  accent_color: string;
  id_card_template?: IdCardTemplateId;
  teacher_id_card_template?: IdCardTemplateId;
  staff_id_card_template?: IdCardTemplateId;
  id_card_use_brand_colors?: boolean;
  subdomain?: string;
  domain?: string;
  custom_domains?: string[];
  domain_bindings?: CustomDomainBinding[];
  status: 'active' | 'suspended' | 'inactive';
  current_session: string;
  hijri_session?: string;
  semester_mode?: '2-semester' | '3-semester' | '4-semester';
  motto?: string;
  motto_bn?: string;
  footer_text: string;
}

export interface BannerSlide {
  id: string;
  image_url: string;
  title_bn?: string;
  subtitle_bn?: string;
  badge?: string;
  link_action?: string;
  is_active: boolean;
  order?: number;
}

export interface WebsiteConfig {
  institution_id?: string;
  hero_title_bn: string;
  hero_subtitle_bn: string;
  hero_title_en?: string;
  hero_subtitle_en?: string;
  hero_banner_image?: string;
  banner_slides?: BannerSlide[];
  primary_color: string;
  layout_theme?: 'classic_islamic' | 'modern_academy' | 'university_portal';
  admission_open?: boolean;
  featured_video_url?: string;
  about_text_bn?: string;
  about_text_en?: string;
  principal_message_bn?: string;
  principal_message_en?: string;
  office_hours_bn?: string;
  updated_at?: string;
}

export interface User {
  id: string;
  username: string;
  name: string;
  email: string;
  mobile: string;
  role: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  institution_id: string;
  status: 'active' | 'inactive' | 'suspended' | 'locked' | 'archived';
  avatar?: string;
  created_at: string;
  last_login?: string;
  linked_entity_id?: string; // student_id, teacher_id, etc.
}
