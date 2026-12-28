import type {
  AuditLog,
  InstitutionSecuritySettings,
  RecycleBinItem,
  SMSQueueItem,
  SMSGatewayConfig,
} from "../../types/index.ts";

export const initialAuditLogs: AuditLog[] = [];

export const initialSecuritySettings: InstitutionSecuritySettings = {
  inactivity_timeout_minutes: 15,
  inactivity_warning_seconds: 60,
  enable_inactivity_timeout: true,
  enable_concurrent_session_block: true,
  hmac_secret_salt: 'CDHNMS_SECURE_HMAC_SALT_KEY_v2026_CUMILLA',
  enable_daily_snapshot: true,
  last_snapshot_at: '',
  auto_backup_cloud_target: 'Google Cloud Storage (Coldline Encrypted)',
  soft_delete_retention_days: 30,
};

export const initialRecycleBin: RecycleBinItem[] = [];

export const initialSMSQueue: SMSQueueItem[] = [];

export const initialSMSGateways: SMSGatewayConfig[] = [
  {
    provider: 'Greenweb',
    title_bn: 'গ্রিনওয়েব এসএমএস গেটওয়ে (Greenweb BD)',
    is_enabled: false,
    is_active_default: false,
    api_key: '',
    sender_id: '',
    api_endpoint: 'https://api.greenweb.com.bd/api.php',
    balance: 0,
    currency: 'BDT',
    status: 'disabled',
  },
  {
    provider: 'BulkSMSBD',
    title_bn: 'বাল্ক এসএমএস বিডি (BulkSMSBD API)',
    is_enabled: false,
    is_active_default: false,
    api_key: '',
    sender_id: '',
    api_endpoint: 'https://bulksmsbd.net/api/smsapi',
    balance: 0,
    currency: 'BDT',
    status: 'disabled',
  },
  {
    provider: 'Teletalk',
    title_bn: 'টেলিটক সরকারি এডুকেশন গেটওয়ে (Teletalk SMS)',
    is_enabled: false,
    is_active_default: false,
    api_key: '',
    sender_id: '',
    api_endpoint: 'https://bulk.teletalk.com.bd/api',
    balance: 0,
    currency: 'BDT',
    status: 'disabled',
  },
  {
    provider: 'ReveSMS',
    title_bn: 'রিভ সিস্টেমস (Reve SMS Gateway)',
    is_enabled: false,
    is_active_default: false,
    api_key: '',
    sender_id: '',
    api_endpoint: 'https://smpp.revesms.com/api',
    balance: 0,
    currency: 'BDT',
    status: 'disabled',
  },
];
