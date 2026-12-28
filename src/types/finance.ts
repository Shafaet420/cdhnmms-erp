export interface FeeStructure {
  id: string;
  institution_id?: string;
  department_id?: string; // নির্দিষ্ট বিভাগ (হিফজ, কিতাব, নূরানী ইত্যাদি) অথবা 'all'
  class_id: string; // নির্দিষ্ট শ্রেণি অথবা 'all'
  fee_name_bn?: string;
  fee_name_en?: string;
  fee_type: 'Admission' | 'Monthly Tuition' | 'Exam Fee' | 'Library' | 'Hostel' | 'Transport' | 'Development' | 'Id Card' | 'Event / Milad' | 'Cultural' | 'Special' | string;
  amount: number;
  frequency: 'One-Time' | 'Monthly' | 'Per-Exam' | 'Yearly' | 'Event' | string;
  description?: string; // ফি এর উদ্দেশ্য যেমন: মিলাদ মাহফিল, সাংস্কৃতিক অনুষ্ঠান
  is_active?: boolean;
}

export interface FeeInvoice {
  id: string;
  institution_id: string;
  invoice_no: string; // e.g. "REC-2026-0881"
  student_id: string;
  student_name: string;
  class_id: string;
  roll_no?: string;
  month: string;
  year: number;
  items: { description?: string; head_id?: string; head_name?: string; amount: number }[];
  total_amount: number;
  waiver_discount?: number;
  discount_amount?: number;
  payable_amount?: number;
  fine_amount?: number;
  paid_amount: number;
  due_amount: number;
  payment_method: 'Cash' | 'bKash' | 'Nagad' | 'Bank Transfer' | string;
  payment_date: string;
  status: 'Paid' | 'Partial' | 'Unpaid' | 'Cancelled' | 'Refunded';
  collected_by?: string;
  qr_token: string;
  transaction_id?: string;
  payer_mobile?: string;
  verification_status?: 'Verified' | 'Pending_Verification' | 'Pending Verification' | 'Rejected';
  verification_note?: string;
  pending_payment?: {
    payment_method?: string;
    transaction_id?: string;
    payer_mobile?: string;
    amount?: number;
    submitted_at?: string;
  } | null;
  cancel_reason?: string;
  refund_reason?: string;
  cancelled_at?: string;
  cancelled_by?: string;
  contra_voucher_no?: string;
}

export interface AccountingTransaction {
  id: string;
  institution_id: string;
  voucher_no: string;
  type: 'Income' | 'Expense';
  category_head: string;
  head?: string;
  amount: number;
  date: string;
  description: string;
  payment_method: string;
  handled_by: string;
  status?: 'Active' | 'Cancelled' | 'Refunded' | 'Void';
  reference_invoice_no?: string;
  student_id?: string;
}

export interface IssuedDocument {
  id: string;
  institution_id: string;
  document_type:
    | 'Student ID Card'
    | 'Teacher ID Card'
    | 'Staff ID Card'
    | 'Admit Card'
    | 'Marksheet'
    | '4-Semester Result Sheet'
    | 'Progress Report'
    | 'Transfer Certificate'
    | 'Testimonial'
    | 'Character Certificate'
    | 'Bonafide Certificate'
    | 'Study Certificate'
    | 'Attendance Certificate'
    | 'Promotion Certificate'
    | 'Completion Certificate'
    | 'Experience Certificate'
    | 'Salary Certificate'
    | 'Employment Certificate'
    | 'Joining Letter'
    | 'Appointment Letter'
    | 'Resignation Acceptance'
    | 'Admission Form'
    | 'Admission Slip'
    | 'Fee Receipt'
    | 'Money Receipt'
    | 'Payment Voucher'
    | 'Income Voucher'
    | 'Expense Voucher'
    | 'Notice'
    | 'Circular'
    | 'Guardian Letter'
    | 'Recommendation Letter'
    | 'Custom Document'
    | string;
  serial_no: string; // e.g. "DOC-2026-TC-0042"
  recipient_id: string; // student_id or teacher_id
  recipient_name: string;
  class_or_designation: string;
  issue_date: string;
  qr_token: string;
  status: 'Valid' | 'Pending' | 'Revoked' | 'Expired' | 'Archived' | 'Cancelled' | 'Reissued' | 'Invalid';
  meta_payload: Record<string, any>;
  digital_signature_present: boolean;
  reissue_count?: number;
  print_count?: number;
  download_count?: number;
}

export interface DocumentTemplate {
  id: string;
  code: string;
  name_bn: string;
  name_en: string;
  category: 'id_card' | 'academic_exam' | 'certificate' | 'hr_employment' | 'finance_voucher' | 'administrative' | 'custom';
  layout_type: 'id_card' | 'certificate' | 'marksheet' | 'admit_card' | 'letter' | 'receipt' | 'voucher' | 'form' | 'custom';
  paper_size: 'A4' | 'A5' | 'CR80_ID' | 'Letter';
  orientation: 'portrait' | 'landscape';
  body_template: string;
  header_style: 'standard_islamic' | 'classic_board' | 'modern_minimal' | 'dual_logo';
  border_style: 'islamic_ornamental' | 'royal_gold' | 'double_line' | 'minimal' | 'none';
  watermark_text?: string;
  has_qr_code: boolean;
  has_barcode: boolean;
  has_official_seal: boolean;
  signatures: { title: string; enabled: boolean; key: 'principal' | 'office' | 'controller' | 'accountant' }[];
  is_system_default?: boolean;
  is_active: boolean;
  updated_at?: string;
}

export interface DocumentRequest {
  id: string;
  institution_id?: string;
  request_no: string;
  student_id: string;
  student_name: string;
  class_name: string;
  document_type: string;
  reason: string;
  requested_date: string;
  status: 'Pending' | 'Reviewing' | 'Approved' | 'Rejected' | 'Issued';
  reviewed_by?: string;
  approved_by?: string;
  issued_document_id?: string;
  remarks?: string;
}

// -------------------------------------------------------------
// MODULE 4: PAYROLL & SALARY DISBURSEMENT
// -------------------------------------------------------------
export interface PayrollRecord {
  id: string;
  institution_id: string;
  payslip_no: string;
  person_id: string; // teacher_id or employee_id
  person_name: string;
  person_type: 'teacher' | 'staff';
  designation: string;
  month: string; // e.g. "সেপ্টেম্বর ২০২৬"
  year: number;
  basic_salary: number;
  housing_allowance: number;
  medical_allowance: number;
  special_bonus: number;
  attendance_deduction: number;
  advance_deduction: number;
  provident_fund: number;
  net_salary: number;
  payment_method: 'Cash' | 'bKash' | 'Nagad' | 'Bank Transfer';
  payment_date: string;
  status: 'Paid' | 'Pending' | 'Draft';
  remarks?: string;
  disbursed_by?: string;
  voucher_no?: string;
}
