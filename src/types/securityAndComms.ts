import type { AttendanceStatus, UserRole } from './core.ts';

export type LogSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export interface AuditLog {
  id: string;
  timestamp: string;
  user_name: string;
  user_role: UserRole;
  action_type: 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'REJECT' | 'LOGIN' | 'LOGIN_FAILED' | 'SECURITY_VIOLATION' | 'OVERRIDE' | 'EXPORT' | 'SETTINGS_CHANGE' | 'RESTORE' | 'BACKUP' | 'SNAPSHOT';
  module: string;
  target_id: string;
  ip_address: string;
  details: string;
  severity?: LogSeverity;
  browser_device?: string;
  checksum?: string;
  prev_hash?: string;
  hash_chain?: string;
  is_sensitive?: boolean;
  tamper_verified?: boolean;
  device_fingerprint?: {
    browser?: string;
    os?: string;
    screen?: string;
    device_id?: string;
    user_agent?: string;
    platform?: string;
  };
  previous_state?: string;
  new_state?: string;
  compliance_tag?: string;
  institution_id?: string;
}

export interface RecycleBinItem {
  id: string;
  item_type: 'student' | 'teacher' | 'staff' | 'transaction' | 'invoice' | 'notice' | 'exam' | string;
  item_id: string;
  item_name: string;
  item_subtext?: string;
  item_data: any;
  institution_id: string;
  deleted_at: string;
  deleted_by_name?: string;
  deleted_by_role?: string;
  deleted_by?: string;
  ip_address?: string;
  retention_until?: string;
  retention_days?: number;
  days_left?: number;
  reason?: string;
}

export interface InstitutionSecuritySettings {
  institution_id?: string;
  inactivity_timeout_minutes: number;
  inactivity_warning_seconds: number;
  enable_inactivity_timeout: boolean;
  enable_concurrent_session_block: boolean;
  hmac_secret_salt: string;
  enable_daily_snapshot: boolean;
  last_snapshot_at?: string;
  auto_backup_cloud_target?: string;
  soft_delete_retention_days: number;
  maintenance_mode?: boolean;
  maintenance_message?: string;
  require_2fa?: boolean;
  strict_ip_whitelist?: boolean;
  allowed_ips?: string[];
  client_ip?: string;
}

export interface DatabaseSnapshot {
  id: string;
  label?: string;
  trigger?: 'daily_cron' | 'manual' | string;
  size_kb?: number;
  records_count?: number;
  created_at: string;
  institution_id: string;
  institution_name: string;
  version: string;
  record_counts?: {
    students: number;
    teachers: number;
    staff: number;
    classes: number;
    transactions: number;
    invoices: number;
    audit_logs: number;
    recycle_bin: number;
  };
  checksum: string;
  encrypted: boolean;
  created_by: string;
  data_payload?: any;
}

export interface SMSQueueItem {
  id: string;
  institution_id?: string;
  recipient_mobile: string;
  recipient_name: string;
  template_type: 'Admission' | 'Attendance' | 'Fee Reminder' | 'Result' | 'Notice' | 'General' | string;
  message: string;
  sent_at: string;
  status: 'Sent' | 'Failed' | 'Queued';
  delivery_status?: 'Delivered' | 'Pending' | 'Failed' | string;
  mode?: 'live_master_api' | 'central_sandbox';
  units_used?: number;
}

export interface WhatsAppDeliveryLog {
  id: string;
  institution_id: string;
  recipient_mobile: string;
  recipient_name?: string;
  trigger_type?: string;
  message_type: 'template' | 'text';
  template_name?: string;
  message_preview: string;
  meta_message_id?: string;
  status: 'sent' | 'delivered' | 'read' | 'failed' | 'sandbox';
  error_message?: string;
  mode: 'live_master_api' | 'central_sandbox';
  units_used: number;
  refunded?: boolean;
  sent_at: string;
  updated_at?: string;
}

export interface OfflineSyncQueueItem {
  id: string;
  entity_type:
    | 'attendance'
    | 'student'
    | 'teacher'
    | 'staff'
    | 'fee'
    | 'fee_payment'
    | 'transaction'
    | 'admission'
    | 'exam'
    | 'mark'
    | 'diary'
    | 'diary_interaction'
    | 'notice'
    | 'performance'
    | 'cms_event'
    | 'cms_media'
    | 'settings'
    | string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'PATCH' | 'BULK_ATTENDANCE';
  summary_bn: string;
  payload: any;
  endpoint?: string;
  method?: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  institution_id?: string;
  created_at: string;
  synced: boolean;
  synced_at?: string;
  retry_count: number;
  last_error?: string;
}

export interface PortalNotification {
  id: string;
  institution_id?: string;
  target_portal: 'student_guardian' | 'teacher' | 'admin' | 'all';
  target_roles?: string[];
  recipient_id?: string;
  recipient_ids?: string[];
  recipient_name?: string;
  recipient_mobile?: string;
  title: string;
  message: string;
  category?: string;
  type?: 'attendance_punch' | 'attendance_submission' | 'attendance_absent' | 'notice' | 'fee' | 'admission' | 'system' | 'general';
  timestamp: string;
  created_at?: string;
  is_read: boolean;
  meta?: {
    person_type?: 'student' | 'teacher' | 'staff';
    status?: AttendanceStatus;
    method?: 'Card Punch' | 'Fingerprint' | 'Manual Submission' | 'Biometric Device' | string;
    in_time?: string;
    date?: string;
    class_name?: string;
    device_name?: string;
    roll_no?: string;
    action_view?: string;
  };
}

// -------------------------------------------------------------
// MODULE 7: PAYMENT & SMS GATEWAY CONFIGURATIONS
// -------------------------------------------------------------
export interface PaymentGatewayConfig {
  institution_id?: string;
  provider: 'bKash' | 'Nagad' | 'Rocket' | 'SSLCommerz' | 'Shurjopay' | 'BanglaQR' | string;
  title_bn: string;
  is_enabled: boolean;
  is_active?: boolean;
  mode: 'sandbox' | 'live';
  merchant_id: string;
  merchant_number?: string;
  app_key: string;
  has_app_key?: boolean;
  app_key_masked?: string;
  clear_app_key?: boolean;
  app_secret: string;
  has_app_secret?: boolean;
  app_secret_masked?: string;
  clear_app_secret?: boolean;
  webhook_url?: string;
  logo?: string;
  bank_name?: string;
  bank_account_no?: string;
  routing_no?: string;
  merchant_name_bn?: string;
  merchant_name_en?: string;
  terminal_id?: string;
}

export interface BanglaQRConfig {
  institution_id?: string;
  merchant_name_bn: string;
  merchant_name_en: string;
  merchant_id: string; // MID e.g. "BQR-CDH-3570"
  terminal_id: string; // TID e.g. "TID-01"
  acquiring_bank: string; // e.g. "Islami Bank Bangladesh PLC"
  bank_account_no: string;
  routing_no: string;
  merchant_category_code: string; // "8211"
  is_enabled: boolean;
  supported_wallets: string[];
}

export interface SMSGatewayConfig {
  id?: string;
  institution_id?: string;
  provider: 'Greenweb' | 'BulkSMSBD' | 'Teletalk' | 'ReveSMS' | 'Elitbuzz' | string;
  provider_name?: string;
  title_bn: string;
  is_enabled: boolean;
  is_active?: boolean;
  is_active_default: boolean;
  api_key: string;
  has_api_key?: boolean;
  api_key_masked?: string;
  clear_api_key?: boolean;
  sender_id: string;
  api_endpoint: string;
  balance: number;
  balance_credits?: number;
  balance_sms?: number;
  currency: string;
  last_checked?: string;
  last_tested_at?: string;
  status: 'active' | 'insufficient_balance' | 'invalid_key' | 'disabled';
}

// -------------------------------------------------------------
// MODULE 8: TEACHER-GUARDIAN DIRECT MESSAGING (MULTI-TENANT)
// -------------------------------------------------------------
export interface DirectMessage {
  id: string;
  institution_id: string;
  conversation_id: string; // e.g. "conv_tch-001_grd-001_std-001"
  sender_id: string;
  sender_name: string;
  sender_role: 'teacher' | 'guardian' | 'institution_admin' | 'principal' | 'staff';
  receiver_id: string;
  receiver_name: string;
  receiver_role: 'teacher' | 'guardian' | 'institution_admin' | 'principal' | 'staff';
  student_id?: string;
  student_name?: string;
  student_roll?: string;
  class_name?: string;
  subject?: string;
  message_text: string;
  attachment_url?: string;
  attachment_name?: string;
  attachment_type?: 'image' | 'pdf' | 'audio' | 'document';
  is_read: boolean;
  read_at?: string;
  created_at: string;
}

export interface ConversationThread {
  conversation_id: string;
  institution_id: string;
  teacher_id: string;
  teacher_name: string;
  teacher_designation?: string;
  teacher_avatar?: string;
  teacher_mobile?: string;
  guardian_id: string;
  guardian_name: string;
  guardian_mobile?: string;
  guardian_avatar?: string;
  student_id: string;
  student_name: string;
  student_roll?: string;
  class_name?: string;
  last_message?: DirectMessage;
  unread_count: number;
  updated_at: string;
}

// -------------------------------------------------------------
// MODULE 9: CENTRALIZED SUPER ADMIN SMS & WHATSAPP QUOTA ENGINE
// -------------------------------------------------------------
export type MessagingChannel = 'sms' | 'whatsapp';
export type MessagingLedgerType = 'purchase' | 'allocation' | 'deduction' | 'adjustment';

export type SmsHttpMethod = 'POST' | 'GET';
export type SmsRequestFormat = 'json' | 'form' | 'query';
export type SmsAuthMode = 'bearer' | 'header' | 'body' | 'query';
export type SmsPhoneFormat = '880' | '01' | '+880';
export type SmsBulkMode = 'none' | 'comma' | 'plus' | 'json_array' | 'json_messages';

export interface SmsDynamicProfile {
  bulk_endpoint?: string;
  balance_endpoint?: string;
  http_method?: SmsHttpMethod;
  request_format?: SmsRequestFormat;
  auth_mode?: SmsAuthMode;
  auth_header_name?: string;
  auth_param_name?: string;
  to_field?: string;
  message_field?: string;
  sender_field?: string;
  phone_format?: SmsPhoneFormat;
  bulk_mode?: SmsBulkMode;
  payload_template?: string;
  extra_params?: string;
  success_key?: string;
  success_value?: string;
}

export interface GlobalMasterSmsConfigPublic extends SmsDynamicProfile {
  provider: string;
  sender_id: string;
  api_endpoint: string;
  master_enabled: boolean;
  batch_mode?: 'auto' | 'one_to_one';
  default_rate_bdt: number;
  has_api_key: boolean;
  api_key_masked: string;
  last_tested_at?: string;
  last_test_status?: 'ok' | 'error' | 'untested';
  last_test_message?: string;
}

export interface GlobalMasterWhatsAppConfigPublic {
  phone_number_id: string;
  business_account_id: string;
  api_version: string;
  verified_sender_name: string;
  master_enabled: boolean;
  default_rate_bdt: number;
  has_access_token: boolean;
  access_token_masked: string;
  last_tested_at?: string;
  last_test_status?: 'ok' | 'error' | 'untested';
  last_test_message?: string;
}

export interface GlobalMessagingConfigPublic {
  sms: GlobalMasterSmsConfigPublic;
  whatsapp: GlobalMasterWhatsAppConfigPublic;
  encryption_key_configured?: boolean;
  updated_at: string;
  updated_by: string;
}

export interface InstitutionMessagingQuota {
  institution_id: string;
  sms_enabled: boolean;
  whatsapp_enabled: boolean;
  sms_total_allocated: number;
  sms_used: number;
  sms_remaining: number;
  whatsapp_total_allocated: number;
  whatsapp_used: number;
  whatsapp_remaining: number;
  updated_at: string;
  updated_by?: string;
}

export interface MessagingCreditLedgerEntry {
  id: string;
  institution_id: string;
  channel: MessagingChannel;
  type: MessagingLedgerType;
  quantity: number;
  unit_price_bdt?: number;
  total_price_bdt?: number;
  note: string;
  balance_after: number;
  performed_by: string;
  created_at: string;
}

export type MessagingPackRequestStatus = 'pending' | 'approved' | 'rejected';

export interface MessagingPackRequest {
  id: string;
  institution_id: string;
  institution_name?: string;
  channel: MessagingChannel;
  quantity: number;
  unit_price_bdt: number;
  total_price_bdt: number;
  payment_method: 'bKash' | 'Nagad' | 'Rocket' | 'Bank' | 'Cash' | string;
  trx_id: string;
  sender_number?: string;
  note?: string;
  status: MessagingPackRequestStatus;
  requested_by: string;
  requested_at: string;
  reviewed_by?: string;
  reviewed_at?: string;
  review_note?: string;
  ledger_entry_id?: string;
}

export interface TenantMessagingSummary {
  quota: InstitutionMessagingQuota;
  ledger: MessagingCreditLedgerEntry[];
  pack_requests?: MessagingPackRequest[];
  sms_default_rate_bdt?: number;
  whatsapp_default_rate_bdt?: number;
  global_sms_enabled: boolean;
  global_whatsapp_enabled: boolean;
  sms_configured: boolean;
  whatsapp_configured: boolean;
  sms_provider_label: string;
  whatsapp_sender_label: string;
}
