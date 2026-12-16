import type { AttendanceStatus, WorkflowState } from './core.ts';

export interface AcademicDepartment {
  id: string;
  institution_id?: string;
  name_bn: string;
  name_en: string;
}

export interface AcademicClass {
  id: string;
  institution_id?: string;
  name_bn: string;
  name_en: string;
  name?: string;
  name_ar?: string;
  code?: string;
  numeric_code: number;
  department?: string;
  department_id?: string;
  sections: string[];
  total_seats: number;
  max_capacity?: number;
  monthly_tuition_fee: number;
  admission_fee?: number;
}

export interface AcademicSubject {
  id: string;
  institution_id?: string;
  code: string;
  name_bn: string;
  name_en: string;
  class_id: string;
  total_marks: number;
  full_marks?: number;
  pass_marks: number;
  is_optional?: boolean;
  is_compulsory?: boolean;
}

export interface AcademicRoutine {
  id: string;
  institution_id?: string;
  department_id?: string;
  class_id: string;
  day_of_week: string;
  period_no: number;
  start_time: string;
  end_time: string;
  subject_name: string;
  teacher_name: string;
  room_no: string;
}

export interface ClassRoutineItem {
  id: string;
  class_id: string;
  section: string;
  day: 'Saturday' | 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday';
  period: number;
  time_range: string;
  subject_id: string;
  subject_name: string;
  teacher_name: string;
  room_no: string;
}

export interface DailyDiaryItem {
  id: string;
  institution_id: string;
  class_id: string;
  section?: string;
  date: string; // YYYY-MM-DD
  day_of_week?: string; // রবিবার, সোমবার, ইত্যাদি
  period_no?: number;
  time_range?: string;
  subject_name: string;
  subject_code?: string;
  teacher_name: string;
  teacher_designation?: string;
  classwork: string; // আজকের শ্রেণি পাঠ / পঠিত বিষয়বস্তু
  homework: string; // বাড়ির কাজ / আগামীকালের হোমওয়ার্ক
  reference_page?: string; // বইয়ের পৃষ্ঠা / অধ্যায় / অনুচ্ছেদ
  submission_date?: string; // জমা দেওয়ার তারিখ
  teacher_note?: string; // শিক্ষকের বিশেষ নির্দেশনা বা মন্তব্য
  urgency?: 'normal' | 'important' | 'exam_prep';
  is_completed?: boolean; // শিক্ষার্থী কর্তৃক সম্পন্ন
  completed_at?: string;
  completed_by_students?: Record<string, { is_completed: boolean; completed_at?: string }>;
  guardian_signed?: boolean; // অভিভাবকের অনুমোদন
  guardian_signed_at?: string;
  guardian_remarks?: string; // অভিভাবকের মন্তব্য
  signed_by_guardians?: Record<
    string,
    { guardian_signed: boolean; guardian_signed_at?: string; guardian_remarks?: string }
  >;
  is_substitute?: boolean; // দায়িত্বপ্রাপ্ত / বদলি শিক্ষক কর্তৃক পাঠদান ও ডাইরি ইনপুট
  substitute_teacher_name?: string; // দায়িত্বপ্রাপ্ত শিক্ষকের নাম
  original_teacher_name?: string; // মূল (অনুপস্থিত) শিক্ষকের নাম
}

export interface AdmissionApplication {
  id: string;
  institution_id: string;
  application_no: string; // e.g. "ADM-2026-101"
  applicant_name_bn: string;
  applicant_name_en: string;
  gender: 'Male' | 'Female';
  dob: string;
  religion: string;
  blood_group: string;
  birth_reg_no: string;
  class_id: string;
  session_id: string;
  father_name: string;
  father_name_en?: string;
  mother_name: string;
  mother_name_en?: string;
  guardian_mobile: string;
  present_address: string;
  permanent_address?: string;
  photo_url?: string;
  father_nid?: string;
  father_occupation?: string;
  mother_nid?: string;
  mother_occupation?: string;
  previous_school?: string;
  section?: string;
  workflow_status: WorkflowState;
  payment_status: 'Paid' | 'Unpaid' | 'Partial' | 'Waived';
  application_fee: number;
  official_admission_fee?: number;
  admission_invoice_no?: string;
  admitted_student_id?: string;
  admitted_roll_no?: string;
  review_notes?: string;
  uploaded_documents?: { name: string; url: string }[];
  submitted_at: string;
  verified_by?: string;
  approved_by?: string;
}

export interface AttendanceRecord {
  id: string;
  institution_id: string;
  date: string; // YYYY-MM-DD
  person_id: string; // student_id or teacher_id
  person_type: 'student' | 'teacher' | 'staff';
  class_id?: string;
  section?: string;
  status: AttendanceStatus;
  in_time?: string;
  out_time?: string;
  remarks?: string;
  sms_sent: boolean;
  offline_logged?: boolean;
  synced_at?: string;
  backdate_override?: boolean;
  override_reason?: string;
}

export interface Exam {
  id: string;
  institution_id: string;
  title: string;
  title_bn?: string;
  academic_session: string;
  academic_year?: string;
  exam_type: 'Term-1' | 'Term-2' | 'Term-3' | 'Term-4' | 'Annual' | 'Model Test' | 'Hifz Evaluation' | 'Monthly Test' | string;
  start_date: string;
  end_date: string;
  status: 'Upcoming' | 'Ongoing' | 'Completed' | 'Marks Locked' | 'Published';
  approved_by_principal: boolean;
}

export interface ExamMarkItem {
  id: string;
  institution_id?: string;
  exam_id: string;
  student_id: string;
  student_name: string;
  roll_no: string;
  class_id: string;
  subject_id: string;
  subject_name: string;
  written_marks: number;
  mcq_marks?: number;
  practical_marks?: number;
  viva_or_practical: number;
  total_marks: number;
  max_marks: number;
  marks?: number;
  obtained_marks?: number;
  gpa: number;
  grade: string;
  is_locked: boolean;
  is_absent?: boolean;
}

export interface StudentResultSummary {
  id: string;
  exam_id: string;
  student_id: string;
  class_id: string;
  total_obtained: number;
  total_max: number;
  gpa: number;
  grade: string;
  merit_position: number;
  passed: boolean;
  remarks: string;
}

// -------------------------------------------------------------
// MODULE 6: EXAM SEATING ARRANGEMENT
// -------------------------------------------------------------
export interface ExamSeatingAllocation {
  student_id: string;
  roll_no: string;
  student_name: string;
  class_id: string;
  class_name: string;
  bench_no: number;
  seat_position: string; // e.g. "বেঞ্চ ০১ - বাম", "বেঞ্চ ০১ - ডান"
}

export interface ExamSeatingPlan {
  id: string;
  institution_id: string;
  exam_id: string;
  exam_title: string;
  room_no: string; // e.g. "হল রুম ১০১ (১ম তলা)"
  invigilator_name?: string;
  invigilator_id?: string;
  total_benches: number;
  capacity_per_bench: number;
  total_capacity: number;
  allocated_students: ExamSeatingAllocation[];
  created_at: string;
}
