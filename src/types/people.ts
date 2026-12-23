import type { UserRole } from './core.ts';

export interface Student {
  role?: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  id: string;
  institution_id: string;
  student_id: string; // e.g. "STD-001-2026-001"
  legacy_student_id?: string; // Preserved prior ID for alias login/search after unification
  admission_no: string;
  roll_no: string;
  name_bn: string;
  name_en: string;
  name_ar?: string;
  photo_url: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  blood_group: string;
  religion: string;
  birth_registration_number: string;
  nid?: string;
  nationality: string;
  mobile: string;
  email?: string;
  present_address: string;
  permanent_address: string;
  admission_date: string;
  status: 'active' | 'inactive' | 'suspended' | 'archived' | 'graduated' | 'transferred';
  login_disabled?: boolean;
  session_id: string;
  class_id: string;
  section_id: string;
  shift: string;
  guardian_id: string;
  father_name?: string;
  mother_name?: string;
  guardian_mobile?: string;
  discount_type?: 'None' | 'Percentage' | 'Fixed' | 'Scholarship' | 'Orphan' | 'Poor_Fund' | 'Merit'; // বিশেষ ছাড় / স্কলারশিপ সুবিধা
  discount_amount?: number; // নির্দিষ্ট টাকার পরিমাণ বা ছাড়ের হার
  scholarship_percentage?: number; // শতকরা ছাড় (যেমন: ৫০%, ১০০%)
  special_waiver_remarks?: string; // বিশেষ সুবিধার বিবরণ (যেমন: এতিম/মেধাবী ছাত্র কোটা)
  meta_payload?: Record<string, any>;
  qr_token: string;
  created_at: string;
  updated_at: string;
}

export interface Guardian {
  id: string;
  institution_id: string;
  father_name_bn: string;
  father_name_en: string;
  mother_name_bn: string;
  mother_name_en: string;
  mother_nid?: string;
  mother_occupation?: string;
  local_guardian_name?: string;
  occupation: string;
  annual_income: string;
  mobile: string;
  phone?: string;
  email?: string;
  nid: string;
  relationship: 'Father' | 'Mother' | 'Brother' | 'Uncle' | 'Guardian';
  address: string;
  emergency_contact: string;
  photo_url?: string;
}

export interface Teacher {
  role?: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  id: string;
  institution_id: string;
  teacher_id: string; // e.g. "TCH-001-2026-001"
  legacy_teacher_id?: string; // Preserved prior ID for alias login/search after unification
  name_bn: string;
  name_en: string;
  designation: string;
  department: string;
  qualification: string;
  experience_years: number;
  joining_date: string;
  salary_amount: number;
  mobile: string;
  email: string;
  gender: 'Male' | 'Female';
  blood_group: string;
  nid: string;
  address: string;
  assigned_classes: string[]; // class IDs
  assigned_subjects: string[]; // subject names
  status: 'active' | 'inactive' | 'leave' | 'resigned';
  login_disabled?: boolean;
  photo_url: string;
  signature_url?: string;
  qr_token: string;
}

export interface Staff {
  role?: UserRole;
  roles?: UserRole[];
  permissions?: string[];
  id: string;
  institution_id: string;
  employee_id: string; // e.g. "STF-001-2026-001"
  legacy_employee_id?: string; // Preserved prior ID for alias login/search after unification
  name_bn: string;
  name_en: string;
  designation: string;
  department: string;
  salary_amount: number;
  mobile: string;
  email: string;
  gender?: 'Male' | 'Female';
  blood_group?: string;
  nid?: string;
  address?: string;
  photo_url?: string;
  qr_token?: string;
  joining_date: string;
  status: 'active' | 'inactive' | 'leave' | 'resigned';
  login_disabled?: boolean;
}
