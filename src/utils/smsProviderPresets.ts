import type {
  SmsAuthMode,
  SmsBulkMode,
  SmsDynamicProfile,
  SmsHttpMethod,
  SmsPhoneFormat,
  SmsRequestFormat,
} from '../types/securityAndComms.ts';

export interface SmsProviderPreset {
  id: string;
  label: string;
  api_endpoint: string;
  bulk_endpoint: string;
  balance_endpoint: string;
  http_method: SmsHttpMethod;
  request_format: SmsRequestFormat;
  auth_mode: SmsAuthMode;
  auth_header_name: string;
  auth_param_name: string;
  to_field: string;
  message_field: string;
  sender_field: string;
  phone_format: SmsPhoneFormat;
  bulk_mode: SmsBulkMode;
  payload_template: string;
  extra_params: string;
  success_key: string;
  success_value: string;
  hint_bn: string;
}

export const SMS_PROVIDER_PRESETS: SmsProviderPreset[] = [
  {
    id: 'BulkSMSDhaka',
    label: 'BulkSMSDhaka (API v2)',
    api_endpoint: 'https://www.bulksmsdhaka.net/api/v2/sms/send',
    bulk_endpoint: 'https://www.bulksmsdhaka.net/api/v2/sms/bulk',
    balance_endpoint: 'https://www.bulksmsdhaka.net/api/v2/balance',
    http_method: 'POST',
    request_format: 'json',
    auth_mode: 'bearer',
    auth_header_name: 'Authorization',
    auth_param_name: '',
    to_field: 'to',
    message_field: 'message',
    sender_field: 'sender_id',
    phone_format: '01',
    bulk_mode: 'json_array',
    payload_template: '',
    extra_params: '',
    success_key: 'success',
    success_value: 'true',
    hint_bn: 'Bearer Token হেডার + JSON API v2। /sms/send, /sms/bulk, /sms/dynamic এবং /balance পূর্ণ সমর্থিত।',
  },
  {
    id: 'GreenwebBD',
    label: 'GreenwebBD',
    api_endpoint: 'https://api.greenweb.com.bd/api.php',
    bulk_endpoint: '',
    balance_endpoint: 'https://api.greenweb.com.bd/g_api.php?balance',
    http_method: 'POST',
    request_format: 'form',
    auth_mode: 'body',
    auth_header_name: '',
    auth_param_name: 'token',
    to_field: 'to',
    message_field: 'message',
    sender_field: 'senderid',
    phone_format: '880',
    bulk_mode: 'comma',
    payload_template: '',
    extra_params: '',
    success_key: '',
    success_value: '',
    hint_bn: 'Form-POST (token, to, message)। একই URL-এ কমা দিয়ে One-to-Many বাল্ক সমর্থিত।',
  },
  {
    id: 'BulkSMSBD',
    label: 'BulkSMSBD (bulksmsbd.net)',
    api_endpoint: 'https://bulksmsbd.net/api/smsapi',
    bulk_endpoint: '',
    balance_endpoint: 'https://bulksmsbd.net/api/getBalanceApi',
    http_method: 'POST',
    request_format: 'form',
    auth_mode: 'body',
    auth_header_name: '',
    auth_param_name: 'api_key',
    to_field: 'number',
    message_field: 'message',
    sender_field: 'senderid',
    phone_format: '880',
    bulk_mode: 'comma',
    payload_template: '',
    extra_params: '',
    success_key: 'response_code',
    success_value: '202',
    hint_bn: 'bulksmsbd.net এর জন্য (Form-POST + response_code 202)।',
  },
  {
    id: 'SSL Wireless',
    label: 'SSL Wireless',
    api_endpoint: 'https://smsplus.sslwireless.com/api/v3/send-sms',
    bulk_endpoint: 'https://smsplus.sslwireless.com/api/v3/send-sms/bulk',
    balance_endpoint: '',
    http_method: 'POST',
    request_format: 'json',
    auth_mode: 'body',
    auth_header_name: '',
    auth_param_name: 'api_token',
    to_field: 'msisdn',
    message_field: 'sms',
    sender_field: 'sid',
    phone_format: '880',
    bulk_mode: 'json_array',
    payload_template: '',
    extra_params: '',
    success_key: 'status',
    success_value: 'SUCCESS',
    hint_bn: 'SSL Wireless JSON v3 API (api_token, sid, msisdn, sms)।',
  },
  {
    id: 'Alpha SMS',
    label: 'Alpha SMS (sms.net.bd)',
    api_endpoint: 'https://api.sms.net.bd/sendsms',
    bulk_endpoint: '',
    balance_endpoint: 'https://api.sms.net.bd/user/balance/',
    http_method: 'POST',
    request_format: 'form',
    auth_mode: 'body',
    auth_header_name: '',
    auth_param_name: 'api_key',
    to_field: 'to',
    message_field: 'msg',
    sender_field: 'sender_id',
    phone_format: '880',
    bulk_mode: 'comma',
    payload_template: '',
    extra_params: '',
    success_key: 'error',
    success_value: '0',
    hint_bn: 'api.sms.net.bd (api_key, to, msg, sender_id; error=0 মানে সফল)।',
  },
  {
    id: 'ReveSMS',
    label: 'ReveSMS',
    api_endpoint: 'https://smpp.revesms.com:7790/sendtext',
    bulk_endpoint: '',
    balance_endpoint: '',
    http_method: 'POST',
    request_format: 'json',
    auth_mode: 'body',
    auth_header_name: '',
    auth_param_name: 'apikey',
    to_field: 'toUser',
    message_field: 'messageContent',
    sender_field: 'callerID',
    phone_format: '880',
    bulk_mode: 'none',
    payload_template: '',
    extra_params: '',
    success_key: 'Status',
    success_value: '0',
    hint_bn: 'ReveSMS JSON API (apikey, callerID, toUser, messageContent)।',
  },
  {
    id: 'Elitbuzz',
    label: 'Elitbuzz',
    api_endpoint: 'https://msg.elitbuzz-bd.com/smsapi',
    bulk_endpoint: '',
    balance_endpoint: '',
    http_method: 'POST',
    request_format: 'form',
    auth_mode: 'body',
    auth_header_name: '',
    auth_param_name: 'api_key',
    to_field: 'contacts',
    message_field: 'msg',
    sender_field: 'senderid',
    phone_format: '880',
    bulk_mode: 'plus',
    payload_template: '',
    extra_params: '',
    success_key: '',
    success_value: '',
    hint_bn: 'Elitbuzz Form-POST (api_key, contacts, msg, senderid)।',
  },
  {
    id: 'Custom Dynamic',
    label: 'Custom Dynamic (যেকোনো প্রোভাইডার)',
    api_endpoint: '',
    bulk_endpoint: '',
    balance_endpoint: '',
    http_method: 'POST',
    request_format: 'json',
    auth_mode: 'bearer',
    auth_header_name: 'X-API-Key',
    auth_param_name: 'api_key',
    to_field: 'to',
    message_field: 'message',
    sender_field: 'sender_id',
    phone_format: '880',
    bulk_mode: 'none',
    payload_template: '',
    extra_params: '',
    success_key: '',
    success_value: '',
    hint_bn: 'যেকোনো দেশি বা আন্তর্জাতিক প্রোভাইডার: নিজের URL, Auth, ফিল্ডের নাম বা JSON টেমপ্লেট সেট করুন।',
  },
];

export function findSmsProviderPreset(providerName?: string): SmsProviderPreset | undefined {
  const clean = String(providerName || '').trim().toLowerCase();
  if (!clean) return undefined;
  return SMS_PROVIDER_PRESETS.find(
    (p) => p.id.toLowerCase() === clean || p.label.toLowerCase() === clean
  );
}

export function detectPresetByEndpoint(endpoint?: string): SmsProviderPreset | undefined {
  const lower = String(endpoint || '').trim().toLowerCase();
  if (!lower) return undefined;
  if (lower.includes('bulksmsdhaka.')) return findSmsProviderPreset('BulkSMSDhaka');
  if (lower.includes('greenweb.com.bd')) return findSmsProviderPreset('GreenwebBD');
  if (lower.includes('bulksmsbd.net')) return findSmsProviderPreset('BulkSMSBD');
  if (lower.includes('sslwireless.com')) return findSmsProviderPreset('SSL Wireless');
  if (lower.includes('sms.net.bd')) return findSmsProviderPreset('Alpha SMS');
  if (lower.includes('revesms.com')) return findSmsProviderPreset('ReveSMS');
  if (lower.includes('elitbuzz')) return findSmsProviderPreset('Elitbuzz');
  return undefined;
}

export function hasExplicitDynamicProfile(profile?: SmsDynamicProfile | null): boolean {
  if (!profile) return false;
  return Boolean(
    profile.http_method ||
      profile.request_format ||
      profile.auth_mode ||
      profile.to_field ||
      profile.message_field ||
      profile.payload_template ||
      profile.bulk_endpoint ||
      profile.balance_endpoint
  );
}
