import { isSafeExternalGatewayUrl, isSafeExternalGatewayUrlResolved } from './financeValidators.ts';
import {
  calculateSmsUnits,
  consumeInstitutionMessagingQuotaAtomic,
  ensureMessagingControlHydrated,
  getGlobalMessagingConfigRaw,
  recordSmsDispatchLog,
  refundInstitutionMessagingQuotaAtomic,
} from '../db/messagingControl.ts';
import type { SmsDynamicProfile, SmsPhoneFormat } from '../types/securityAndComms.ts';
import {
  detectPresetByEndpoint,
  findSmsProviderPreset,
  hasExplicitDynamicProfile,
} from '../utils/smsProviderPresets.ts';

const FORBIDDEN_HEADER_NAMES = new Set([
  'host',
  'cookie',
  'content-length',
  'transfer-encoding',
  'connection',
  'upgrade',
  'x-forwarded-for',
  'x-real-ip',
]);
const SAFE_HEADER_NAME_REGEX = /^[A-Za-z0-9-]{2,64}$/;
const DANGEROUS_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function isValidCustomHeaderName(name: unknown): boolean {
  if (name === undefined || name === null || name === '') return true;
  if (typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (!trimmed) return true;
  return SAFE_HEADER_NAME_REGEX.test(trimmed) && !FORBIDDEN_HEADER_NAMES.has(trimmed.toLowerCase());
}

export function isSafeJsonString(raw: unknown, requireObject = false): boolean {
  if (raw === undefined || raw === null || raw === '') return true;
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = JSON.parse(trimmed);
    if (requireObject && (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))) {
      return false;
    }
    const checkKeys = (node: any): boolean => {
      if (!node || typeof node !== 'object') return true;
      if (Array.isArray(node)) return node.every(checkKeys);
      for (const k of Object.keys(node)) {
        if (DANGEROUS_JSON_KEYS.has(k)) return false;
        if (!checkKeys(node[k])) return false;
      }
      return true;
    };
    return checkKeys(parsed);
  } catch {
    return false;
  }
}

const BN_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizePhoneDigits(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/[০-৯]/g, (d) => BN_DIGITS[d] || d)
    .replace(/[^\d+]/g, '');
}

/**
 * Normalizes Bangladeshi and international numbers for SMS gateways (8801XXXXXXXXX for BD).
 */
export function normalizeBdSmsPhone(raw: unknown): string {
  const digitsOnly = normalizePhoneDigits(raw).replace(/^\+/, '');
  if (!digitsOnly) return '';
  if (/^01[3-9]\d{8}$/.test(digitsOnly)) {
    return `88${digitsOnly}`;
  }
  if (/^1[3-9]\d{8}$/.test(digitsOnly)) {
    return `880${digitsOnly}`;
  }
  return digitsOnly;
}

/**
 * Meta WhatsApp Cloud API requires strict E.164 digits WITHOUT leading '+' or spaces/hyphens.
 */
export function normalizeWhatsAppE164(raw: unknown): string {
  const normalized = normalizeBdSmsPhone(raw);
  if (!/^\d{8,15}$/.test(normalized)) return '';
  return normalized;
}

export function formatSmsTimestamp(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function formatPhoneForProfile(raw: unknown, phoneFormat: SmsPhoneFormat = '880'): string {
  const normalized = normalizeBdSmsPhone(raw);
  if (!normalized) return '';
  if (phoneFormat === '01' && /^8801[3-9]\d{8}$/.test(normalized)) {
    return normalized.slice(2);
  }
  if (phoneFormat === '+880') {
    return normalized.startsWith('+') ? normalized : `+${normalized}`;
  }
  return normalized;
}

function isHtmlResponse(body: string, contentType?: string | null): boolean {
  if (contentType && contentType.toLowerCase().includes('text/html')) return true;
  return /^\s*(<!doctype\s+html\b|<html[\s>]|<head[\s>])/i.test(body);
}

function getNestedValue(obj: any, dotPath: string): unknown {
  if (!obj || typeof obj !== 'object' || !dotPath) return undefined;
  const parts = dotPath.split('.').map((p) => p.trim()).filter(Boolean);
  let cur: any = obj;
  for (const part of parts) {
    if (DANGEROUS_JSON_KEYS.has(part)) return undefined;
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[part];
  }
  return cur;
}

function getRootDomain(hostname: string): string {
  const parts = hostname.toLowerCase().split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  if (['com.bd', 'net.bd', 'org.bd', 'co.uk', 'com.au'].includes(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

async function safeGatewayFetch(
  targetUrl: string,
  init: Omit<RequestInit, 'redirect'>,
  authHeaderKey?: string
): Promise<Response> {
  const initialSafe = await isSafeExternalGatewayUrlResolved(targetUrl);
  if (!initialSafe) {
    throw new Error('UNSAFE_GATEWAY_URL');
  }

  const res = await fetch(targetUrl, { ...init, redirect: 'manual' });
  if (res.status >= 300 && res.status < 400) {
    const location = res.headers.get('location');
    if (location) {
      const originUrl = new URL(targetUrl);
      const nextUrl = new URL(location, originUrl);
      const nextStr = nextUrl.toString();
      const nextSafe = await isSafeExternalGatewayUrlResolved(nextStr);
      if (!nextSafe) {
        throw new Error('UNSAFE_GATEWAY_REDIRECT');
      }
      const sameRoot = getRootDomain(originUrl.hostname) === getRootDomain(nextUrl.hostname);
      const nextHeaders: Record<string, string> = {};
      if (init.headers && typeof init.headers === 'object' && !Array.isArray(init.headers)) {
        for (const [k, v] of Object.entries(init.headers as Record<string, string>)) {
          const kl = k.toLowerCase();
          if (!sameRoot && (kl === 'authorization' || (authHeaderKey && kl === authHeaderKey.toLowerCase()))) {
            continue;
          }
          nextHeaders[k] = v;
        }
      }
      const nextMethod = res.status === 303 ? 'GET' : init.method;
      const nextBody = nextMethod === 'GET' || nextMethod === 'HEAD' ? undefined : init.body;
      return fetch(nextStr, {
        ...init,
        method: nextMethod,
        body: nextBody,
        headers: nextHeaders,
        redirect: 'error',
      });
    }
  }
  return res;
}

function resolveEffectiveProfile(
  provider: string,
  endpoint: string,
  profile?: SmsDynamicProfile
): Required<
  Pick<
    SmsDynamicProfile,
    | 'http_method'
    | 'request_format'
    | 'auth_mode'
    | 'auth_header_name'
    | 'auth_param_name'
    | 'to_field'
    | 'message_field'
    | 'sender_field'
    | 'phone_format'
    | 'bulk_mode'
    | 'bulk_endpoint'
    | 'balance_endpoint'
    | 'payload_template'
    | 'extra_params'
    | 'success_key'
    | 'success_value'
  >
> {
  const endpointPreset = detectPresetByEndpoint(endpoint);
  const providerPreset = findSmsProviderPreset(provider);
  const explicit = hasExplicitDynamicProfile(profile);
  // If user pasted a known vendor domain (e.g. bulksmsdhaka.net) without custom dynamic overrides, honor endpoint preset
  const basePreset = !explicit && endpointPreset ? endpointPreset : providerPreset || endpointPreset;

  const isDynamicPath = String(endpoint || '').toLowerCase().includes('/sms/dynamic');
  const http_method = profile?.http_method || basePreset?.http_method || 'POST';
  const request_format = profile?.request_format || basePreset?.request_format || 'form';
  const auth_mode = profile?.auth_mode || basePreset?.auth_mode || 'body';
  const auth_header_name = profile?.auth_header_name || basePreset?.auth_header_name || 'X-API-Key';
  const auth_param_name = profile?.auth_param_name || basePreset?.auth_param_name || 'api_key';
  const to_field = profile?.to_field || basePreset?.to_field || 'to';
  const message_field = profile?.message_field || basePreset?.message_field || 'message';
  const sender_field = profile?.sender_field || basePreset?.sender_field || 'sender_id';
  const phone_format = profile?.phone_format || basePreset?.phone_format || '880';
  const bulk_mode =
    profile?.bulk_mode || (isDynamicPath ? 'json_messages' : basePreset?.bulk_mode || 'none');

  // Avoid using a mismatched provider's hardcoded balance URL on a different domain
  let balance_endpoint = String(profile?.balance_endpoint || '').trim();
  if (!balance_endpoint && basePreset?.balance_endpoint) {
    try {
      const epHost = new URL(endpoint).hostname;
      const presetHost = new URL(basePreset.balance_endpoint).hostname;
      if (getRootDomain(epHost) === getRootDomain(presetHost)) {
        balance_endpoint = basePreset.balance_endpoint;
      }
    } catch {
      balance_endpoint = '';
    }
  }

  let bulk_endpoint = String(profile?.bulk_endpoint || '').trim();
  if (!bulk_endpoint && basePreset?.bulk_endpoint && !isDynamicPath) {
    try {
      const epHost = new URL(endpoint).hostname;
      const presetHost = new URL(basePreset.bulk_endpoint).hostname;
      if (getRootDomain(epHost) === getRootDomain(presetHost)) {
        bulk_endpoint = basePreset.bulk_endpoint;
      }
    } catch {
      bulk_endpoint = '';
    }
  }

  return {
    http_method,
    request_format,
    auth_mode,
    auth_header_name,
    auth_param_name,
    to_field,
    message_field,
    sender_field,
    phone_format,
    bulk_mode,
    bulk_endpoint,
    balance_endpoint,
    payload_template: String(profile?.payload_template || basePreset?.payload_template || '').trim(),
    extra_params: String(profile?.extra_params || basePreset?.extra_params || '').trim(),
    success_key: String(profile?.success_key || basePreset?.success_key || '').trim(),
    success_value: String(profile?.success_value || basePreset?.success_value || '').trim(),
  };
}

function parseExtraParamsObject(raw?: string): Record<string, any> {
  if (!raw || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw.trim());
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const safe: Record<string, any> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (!DANGEROUS_JSON_KEYS.has(k)) safe[k] = v;
    }
    return safe;
  } catch {
    return {};
  }
}

function renderSafeJsonTemplate(
  templateStr: string,
  vars: {
    to: string;
    message: string;
    sender_id: string;
    api_key: string;
    type: string;
    recipients?: string[];
    messages?: Array<{ to: string; message: string }>;
  }
): Record<string, any> | null {
  try {
    const ast = JSON.parse(templateStr);
    if (!ast || typeof ast !== 'object') return null;
    const replaceStr = (str: string): any => {
      if (str === '{{recipients_array}}' && Array.isArray(vars.recipients)) return vars.recipients;
      if (str === '{{messages_array}}' && Array.isArray(vars.messages)) return vars.messages;
      return str
        .replace(/\{\{to\}\}/g, vars.to)
        .replace(/\{\{message\}\}/g, vars.message)
        .replace(/\{\{sender_id\}\}/g, vars.sender_id)
        .replace(/\{\{api_key\}\}/g, vars.api_key)
        .replace(/\{\{type\}\}/g, vars.type)
        .replace(/\{\{recipients_csv\}\}/g, (vars.recipients || [vars.to]).join(','));
    };
    const walk = (node: any): any => {
      if (typeof node === 'string') return replaceStr(node);
      if (Array.isArray(node)) return node.map(walk);
      if (node && typeof node === 'object') {
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(node)) {
          if (DANGEROUS_JSON_KEYS.has(k)) continue;
          out[k] = walk(v);
        }
        return out;
      }
      return node;
    };
    return walk(ast);
  } catch {
    return null;
  }
}

function applyDynamicAuth(
  url: URL,
  headers: Record<string, string>,
  payloadObj: Record<string, any>,
  apiKey: string,
  profile: ReturnType<typeof resolveEffectiveProfile>
): string | undefined {
  if (profile.auth_mode === 'bearer') {
    headers['Authorization'] = `Bearer ${apiKey}`;
    return 'Authorization';
  }
  if (profile.auth_mode === 'header') {
    const headerName = isValidCustomHeaderName(profile.auth_header_name)
      ? profile.auth_header_name.trim() || 'X-API-Key'
      : 'X-API-Key';
    headers[headerName] = apiKey;
    return headerName;
  }
  if (profile.auth_mode === 'query' || profile.http_method === 'GET' || profile.request_format === 'query') {
    url.searchParams.set(profile.auth_param_name || 'api_key', apiKey);
    return undefined;
  }
  payloadObj[profile.auth_param_name || 'api_key'] = apiKey;
  return undefined;
}

function evaluateProviderBody(
  provider: string,
  status: number,
  rawBody: string,
  contentType?: string | null,
  profile?: { success_key?: string; success_value?: string }
): { ok: boolean; statusText: string } {
  const body = String(rawBody || '').trim();
  const lower = body.toLowerCase();
  const prov = String(provider || '').toLowerCase();

  if (isHtmlResponse(body, contentType)) {
    return {
      ok: false,
      statusText: `গেটওয়ে JSON-এর বদলে HTML ওয়েবপেজ দিয়েছে (HTTP ${status})। প্রোভাইডার ও Endpoint URL যাচাই করুন।`,
    };
  }

  let parsedJson: any = null;
  if (body.startsWith('{') || body.startsWith('[')) {
    try {
      parsedJson = JSON.parse(body);
    } catch {
      parsedJson = null;
    }
  }

  // Dynamic configured success_key / success_value rule (works for any provider)
  if (parsedJson && !Array.isArray(parsedJson) && profile?.success_key) {
    const actualVal = getNestedValue(parsedJson, profile.success_key);
    if (actualVal !== undefined) {
      const expected = String(profile.success_value || '').trim();
      const matched = expected
        ? String(actualVal).toLowerCase() === expected.toLowerCase()
        : Boolean(actualVal) && String(actualVal).toLowerCase() !== 'false' && String(actualVal) !== '0';
      if (matched) return { ok: true, statusText: 'Delivered' };
      const errDetail =
        parsedJson.error_message ||
        parsedJson.message ||
        (typeof parsedJson.error === 'string' ? parsedJson.error : parsedJson.error?.message) ||
        parsedJson.status ||
        `Gateway rejected (${profile.success_key}=${String(actualVal)})`;
      return { ok: false, statusText: String(errDetail).slice(0, 110) };
    }
  }

  // BulkSMSBD JSON codes (202 = submitted successfully)
  if (prov.includes('bulksmsbd')) {
    if (parsedJson && parsedJson.response_code !== undefined) {
      const code = Number(parsedJson.response_code);
      if (code === 202) return { ok: true, statusText: 'Delivered' };
      return {
        ok: false,
        statusText: String(parsedJson.error_message || `BulkSMSBD Error ${code}`).slice(0, 90),
      };
    }
    if (/\b(100[1-9]|101[0-9]|102[0-9]|103[0-9])\b/.test(body)) {
      return { ok: false, statusText: `BulkSMSBD Error (${body.slice(0, 60)})` };
    }
  }

  // SSL Wireless JSON response
  if (prov.includes('ssl')) {
    if (parsedJson) {
      const st = String(parsedJson.status || '').toUpperCase();
      if (st === 'SUCCESS' || Number(parsedJson.status_code) === 200) {
        return { ok: true, statusText: 'Delivered' };
      }
      return {
        ok: false,
        statusText: String(parsedJson.error_message || parsedJson.status || 'SSL Wireless Failed').slice(0, 90),
      };
    }
  }

  // ReveSMS JSON response (Status === "0" or Text === "ACCEPTD")
  if (prov.includes('reve')) {
    if (parsedJson) {
      const st = String(parsedJson.Status ?? parsedJson.status ?? '');
      const txt = String(parsedJson.Text || '').toUpperCase();
      if (st === '0' || txt === 'ACCEPTD' || txt === 'ACCEPTED') {
        return { ok: true, statusText: 'Delivered' };
      }
      return {
        ok: false,
        statusText: String(parsedJson.Text || parsedJson.Error || `ReveSMS Error ${st}`).slice(0, 90),
      };
    }
  }

  // GreenwebBD plain text / JSON ("Ok: SMS Sent Successfully" vs "Error: ...")
  if (prov.includes('greenweb')) {
    if (lower.includes('error') || lower.includes('invalid') || lower.includes('insufficient')) {
      return { ok: false, statusText: body.slice(0, 90) || 'GreenwebBD Rejected' };
    }
    if (parsedJson && Array.isArray(parsedJson) && parsedJson[0]?.status) {
      const st = String(parsedJson[0].status).toUpperCase();
      if (st === 'SENT' || st === 'OK') return { ok: true, statusText: 'Delivered' };
      return { ok: false, statusText: String(parsedJson[0].statusmsg || st).slice(0, 90) };
    }
  }

  // Generic JSON failure detection for BulkSMSDhaka / Alpha SMS / Elitbuzz / Custom HTTPS
  if (parsedJson && !Array.isArray(parsedJson)) {
    if (
      parsedJson.success === false ||
      String(parsedJson.status || '').toLowerCase() === 'failed' ||
      String(parsedJson.status || '').toLowerCase() === 'error' ||
      (parsedJson.error && typeof parsedJson.error === 'string') ||
      (typeof parsedJson.error === 'number' && parsedJson.error !== 0)
    ) {
      return {
        ok: false,
        statusText: String(
          parsedJson.error_message ||
            parsedJson.message ||
            (typeof parsedJson.error === 'string' ? parsedJson.error : 'Provider Rejected')
        ).slice(0, 110),
      };
    }
  }

  // Generic plain-text error signatures returned with HTTP 200
  if (
    /^(error|err|fail|failed|invalid|unauthorized|forbidden)\b/i.test(body) ||
    lower.includes('invalid token') ||
    lower.includes('invalid api') ||
    lower.includes('insufficient balance')
  ) {
    return { ok: false, statusText: body.slice(0, 90) };
  }

  return status >= 200 && status < 300
    ? { ok: true, statusText: 'Delivered' }
    : { ok: false, statusText: `Provider HTTP ${status}` };
}

export async function dispatchLiveMasterSms(params: {
  provider: string;
  endpoint: string;
  apiKey: string;
  senderId: string;
  to: string;
  message: string;
  profile?: SmsDynamicProfile;
}): Promise<{ ok: boolean; statusText: string }> {
  const safeEndpoint = await isSafeExternalGatewayUrlResolved(params.endpoint);
  if (!safeEndpoint) {
    return { ok: false, statusText: 'Blocked unsafe or unreachable gateway URL' };
  }

  const profile = resolveEffectiveProfile(params.provider, params.endpoint, params.profile);
  const formattedPhone = formatPhoneForProfile(params.to, profile.phone_format);
  if (!formattedPhone || formattedPhone.replace(/^\+/, '').length < 8) {
    return { ok: false, statusText: 'Invalid recipient phone number' };
  }

  const prov = String(params.provider || '').toLowerCase();
  const isUnicode = /[^\x00-\x7F]/.test(params.message);
  const msgType = isUnicode ? 'unicode' : 'text';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const url = new URL(params.endpoint);
    const headers: Record<string, string> = {
      Accept: 'application/json, text/plain, */*',
    };
    const isDynamicMessagesEndpoint = url.pathname.toLowerCase().includes('/dynamic');

    let payloadObj: Record<string, any> = parseExtraParamsObject(profile.extra_params);
    if (profile.payload_template && profile.request_format === 'json') {
      const rendered = renderSafeJsonTemplate(profile.payload_template, {
        to: formattedPhone,
        message: params.message,
        sender_id: params.senderId || '',
        api_key: params.apiKey,
        type: msgType,
        recipients: [formattedPhone],
        messages: [{ to: formattedPhone, message: params.message }],
      });
      if (rendered) {
        payloadObj = { ...payloadObj, ...rendered };
      }
    } else if (isDynamicMessagesEndpoint) {
      payloadObj[profile.sender_field || 'sender_id'] = params.senderId || '';
      payloadObj.messages = [{ [profile.to_field || 'to']: formattedPhone, [profile.message_field || 'message']: params.message }];
    } else {
      payloadObj[profile.to_field] = formattedPhone;
      payloadObj[profile.message_field] = params.message;
      if (profile.sender_field) {
        payloadObj[profile.sender_field] = params.senderId || '';
      }
      if (prov.includes('ssl') && !payloadObj.csms_id) {
        payloadObj.csms_id = `cdh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      }
      if ((prov.includes('bulksmsbd') || prov.includes('elitbuzz')) && !payloadObj.type) {
        payloadObj.type = msgType;
      }
    }

    const authHeaderKey = applyDynamicAuth(url, headers, payloadObj, params.apiKey, profile);

    let body: string | undefined;
    if (profile.http_method === 'GET' || profile.request_format === 'query') {
      for (const [k, v] of Object.entries(payloadObj)) {
        if (v !== undefined && v !== null) {
          url.searchParams.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
        }
      }
    } else if (profile.request_format === 'json') {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(payloadObj);
    } else {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      const formParams = new URLSearchParams();
      for (const [k, v] of Object.entries(payloadObj)) {
        if (v !== undefined && v !== null) {
          formParams.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
        }
      }
      body = formParams.toString();
    }

    const res = await safeGatewayFetch(
      url.toString(),
      {
        method: profile.http_method,
        headers,
        ...(body !== undefined ? { body } : {}),
        signal: controller.signal,
      },
      authHeaderKey
    );
    const contentType = res.headers.get('content-type');
    const text = await res.text().catch(() => '');
    const evaluated = evaluateProviderBody(params.provider, res.status, text, contentType, profile);
    if (!res.ok) {
      return {
        ok: false,
        statusText: evaluated.ok ? `Provider HTTP ${res.status}` : evaluated.statusText,
      };
    }
    return evaluated;
  } catch (err: any) {
    if (err?.message === 'UNSAFE_GATEWAY_URL' || err?.message === 'UNSAFE_GATEWAY_REDIRECT') {
      return { ok: false, statusText: 'Blocked unsafe gateway URL or redirect' };
    }
    return { ok: false, statusText: err?.name === 'AbortError' ? 'Timeout' : 'Network Error' };
  } finally {
    clearTimeout(timer);
  }
}

export function supportsNativeOneToMany(
  provider: string,
  endpoint?: string,
  profile?: SmsDynamicProfile
): boolean {
  const resolved = resolveEffectiveProfile(provider, endpoint || '', profile);
  if (resolved.bulk_mode !== 'none') return true;
  const prov = String(provider || '').toLowerCase();
  if (prov.includes('ssl') && String(resolved.bulk_endpoint || endpoint || '').toLowerCase().includes('/bulk')) {
    return true;
  }
  return false;
}

export interface OneToManyRecipientOutcome {
  ok: boolean;
  statusText: string;
}

function evaluateGreenwebBatchBody(
  bodyText: string,
  normalizedList: string[]
): {
  ok: boolean;
  statusText: string;
  perRecipientResults?: Record<string, OneToManyRecipientOutcome>;
} {
  const body = String(bodyText || '').trim();
  if (!body) {
    return { ok: false, statusText: 'Empty response from GreenwebBD' };
  }

  let parsedJson: any = null;
  if (body.startsWith('{') || body.startsWith('[')) {
    try {
      parsedJson = JSON.parse(body);
    } catch {
      parsedJson = null;
    }
  }

  if (Array.isArray(parsedJson) && parsedJson.length > 0) {
    const perRecipientResults: Record<string, OneToManyRecipientOutcome> = {};
    let sentCount = 0;
    parsedJson.forEach((item: any, idx: number) => {
      const st = String(item?.status || '').toUpperCase();
      const itemOk = st === 'SENT' || st === 'OK';
      const itemText = itemOk
        ? 'Batch Delivered (One-to-Many)'
        : String(item?.statusmsg || item?.error || st || 'GreenwebBD Rejected').slice(0, 90);
      const rawPhone = String(item?.to || item?.number || '');
      const normPhone = normalizeBdSmsPhone(rawPhone);
      const matchedKey =
        (normPhone && normalizedList.includes(normPhone) ? normPhone : null) ||
        normalizedList[idx];
      if (matchedKey) {
        perRecipientResults[matchedKey] = { ok: itemOk, statusText: itemText };
      }
      if (itemOk) sentCount++;
    });
    if (Object.keys(perRecipientResults).length > 0) {
      return {
        ok: sentCount > 0,
        statusText:
          sentCount === normalizedList.length
            ? 'Batch Delivered (One-to-Many)'
            : sentCount > 0
            ? `Partial Batch (${sentCount}/${normalizedList.length} Delivered)`
            : Object.values(perRecipientResults)[0]?.statusText || 'GreenwebBD Rejected',
        perRecipientResults,
      };
    }
  }

  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length > 1) {
    const perRecipientResults: Record<string, OneToManyRecipientOutcome> = {};
    let sentCount = 0;

    lines.forEach((line, idx) => {
      const lower = line.toLowerCase();
      const lineFailed =
        /^(error|err|fail|failed|invalid|unauthorized|forbidden)\b/i.test(line) ||
        lower.includes('error') ||
        lower.includes('invalid') ||
        lower.includes('insufficient');
      const lineOk = !lineFailed && (lower.includes('ok') || lower.includes('sent') || lower.includes('success'));
      const digitsMatch = line.match(/(?:\+?88)?01\d{9}/);
      const matchedPhone = digitsMatch ? normalizeBdSmsPhone(digitsMatch[0]) : '';
      const key =
        (matchedPhone && normalizedList.includes(matchedPhone) ? matchedPhone : null) ||
        (lines.length === normalizedList.length ? normalizedList[idx] : undefined);
      if (key) {
        perRecipientResults[key] = {
          ok: lineOk,
          statusText: lineOk ? 'Batch Delivered (One-to-Many)' : line.slice(0, 90),
        };
      }
      if (lineOk) sentCount++;
    });

    if (Object.keys(perRecipientResults).length > 0) {
      return {
        ok: sentCount > 0,
        statusText:
          sentCount === normalizedList.length
            ? 'Batch Delivered (One-to-Many)'
            : sentCount > 0
            ? `Partial Batch (${sentCount}/${normalizedList.length} Delivered)`
            : Object.values(perRecipientResults)[0]?.statusText || 'GreenwebBD Rejected',
        perRecipientResults,
      };
    }
  }

  const fallback = evaluateProviderBody('greenweb', 200, body);
  return fallback.ok ? { ok: true, statusText: 'Batch Delivered (One-to-Many)' } : fallback;
}

/**
 * Native One-to-Many SMS dispatch (1 HTTP call for up to 50 recipients sharing the exact same message).
 * Never auto-retries on timeout to prevent duplicate SMS charges.
 */
export async function dispatchLiveMasterSmsOneToMany(params: {
  provider: string;
  endpoint: string;
  apiKey: string;
  senderId: string;
  recipients: string[];
  message: string;
  profile?: SmsDynamicProfile;
}): Promise<{
  ok: boolean;
  statusText: string;
  perRecipientResults?: Record<string, OneToManyRecipientOutcome>;
}> {
  const profile = resolveEffectiveProfile(params.provider, params.endpoint, params.profile);
  const targetEndpoint = profile.bulk_endpoint || params.endpoint;
  const safeEndpoint = await isSafeExternalGatewayUrlResolved(targetEndpoint);
  if (!safeEndpoint) {
    return { ok: false, statusText: 'Blocked unsafe or unreachable gateway URL' };
  }

  const normalizedList = Array.from(
    new Set(
      (params.recipients || [])
        .map((r) => normalizeBdSmsPhone(r))
        .filter((p) => p && /^\d{8,15}$/.test(p))
    )
  );
  if (normalizedList.length === 0) {
    return { ok: false, statusText: 'No valid recipient phone numbers' };
  }

  const formattedList = normalizedList.map((p) => formatPhoneForProfile(p, profile.phone_format));
  const prov = String(params.provider || '').toLowerCase();
  const isUnicode = /[^\x00-\x7F]/.test(params.message);
  const msgType = isUnicode ? 'unicode' : 'text';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const url = new URL(targetEndpoint);
    const headers: Record<string, string> = {
      Accept: 'application/json, text/plain, */*',
    };

    let payloadObj: Record<string, any> = parseExtraParamsObject(profile.extra_params);
    const effectiveBulkMode =
      url.pathname.toLowerCase().includes('/dynamic') ? 'json_messages' : profile.bulk_mode;

    if (profile.payload_template && profile.request_format === 'json') {
      const rendered = renderSafeJsonTemplate(profile.payload_template, {
        to: formattedList.join(','),
        message: params.message,
        sender_id: params.senderId || '',
        api_key: params.apiKey,
        type: msgType,
        recipients: formattedList,
        messages: formattedList.map((num) => ({ to: num, message: params.message })),
      });
      if (rendered) {
        payloadObj = { ...payloadObj, ...rendered };
      }
    } else if (effectiveBulkMode === 'json_messages') {
      payloadObj[profile.sender_field || 'sender_id'] = params.senderId || '';
      payloadObj.messages = formattedList.map((num) => ({
        [profile.to_field || 'to']: num,
        [profile.message_field || 'message']: params.message,
      }));
    } else if (effectiveBulkMode === 'json_array') {
      payloadObj[profile.to_field] = formattedList;
      payloadObj[profile.message_field] = params.message;
      if (profile.sender_field) payloadObj[profile.sender_field] = params.senderId || '';
      if (prov.includes('ssl') && !payloadObj.batch_csms_id) {
        payloadObj.batch_csms_id = `cdh_b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      }
    } else {
      const separator = effectiveBulkMode === 'plus' ? '+' : ',';
      payloadObj[profile.to_field] = formattedList.join(separator);
      payloadObj[profile.message_field] = params.message;
      if (profile.sender_field) payloadObj[profile.sender_field] = params.senderId || '';
      if ((prov.includes('bulksmsbd') || prov.includes('elitbuzz')) && !payloadObj.type) {
        payloadObj.type = msgType;
      }
    }

    const authHeaderKey = applyDynamicAuth(url, headers, payloadObj, params.apiKey, profile);

    let body: string | undefined;
    const useJson =
      profile.request_format === 'json' ||
      effectiveBulkMode === 'json_array' ||
      effectiveBulkMode === 'json_messages';

    if (profile.http_method === 'GET' || profile.request_format === 'query') {
      for (const [k, v] of Object.entries(payloadObj)) {
        if (v !== undefined && v !== null) {
          url.searchParams.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
        }
      }
    } else if (useJson) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(payloadObj);
    } else {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      const formParams = new URLSearchParams();
      for (const [k, v] of Object.entries(payloadObj)) {
        if (v !== undefined && v !== null) {
          formParams.set(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
        }
      }
      body = formParams.toString();
    }

    const res = await safeGatewayFetch(
      url.toString(),
      {
        method: profile.http_method,
        headers,
        ...(body !== undefined ? { body } : {}),
        signal: controller.signal,
      },
      authHeaderKey
    );
    const contentType = res.headers.get('content-type');
    const text = await res.text().catch(() => '');
    if (!res.ok) {
      const errEval = evaluateProviderBody(params.provider, res.status, text, contentType, profile);
      return { ok: false, statusText: errEval.ok ? `Provider HTTP ${res.status}` : errEval.statusText };
    }
    if (prov.includes('greenweb')) {
      return evaluateGreenwebBatchBody(text, normalizedList);
    }
    const evaluated = evaluateProviderBody(params.provider, res.status, text, contentType, profile);
    return evaluated.ok
      ? { ok: true, statusText: 'Batch Delivered (One-to-Many)' }
      : evaluated;
  } catch (err: any) {
    if (err?.message === 'UNSAFE_GATEWAY_URL' || err?.message === 'UNSAFE_GATEWAY_REDIRECT') {
      return { ok: false, statusText: 'Blocked unsafe gateway URL or redirect' };
    }
    return { ok: false, statusText: err?.name === 'AbortError' ? 'Timeout' : 'Network Error' };
  } finally {
    clearTimeout(timer);
  }
}

export async function probeMasterSmsGateway(params: {
  provider: string;
  endpoint: string;
  apiKey: string;
  profile?: SmsDynamicProfile;
}): Promise<{ ok: boolean; message: string }> {
  const safeEndpoint = await isSafeExternalGatewayUrlResolved(params.endpoint);
  if (!safeEndpoint) {
    return {
      ok: false,
      message: 'API এন্ডপয়েন্টটি পাবলিক নিরাপদ HTTPS ডোমেইন হিসেবে যাচাই করা যায়নি (DNS/IP ব্লক)।',
    };
  }

  const profile = resolveEffectiveProfile(params.provider, params.endpoint, params.profile);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);

  try {
    const balanceUrlStr = profile.balance_endpoint;
    if (balanceUrlStr) {
      const balanceSafe = await isSafeExternalGatewayUrlResolved(balanceUrlStr);
      if (!balanceSafe) {
        return {
          ok: false,
          message: 'ব্যালেন্স এন্ডপয়েন্টটি পাবলিক নিরাপদ HTTPS ডোমেইন হিসেবে যাচাই করা যায়নি।',
        };
      }
      const u = new URL(balanceUrlStr);
      const headers: Record<string, string> = { Accept: 'application/json, text/plain, */*' };
      let authHeaderKey: string | undefined;
      if (profile.auth_mode === 'bearer') {
        headers['Authorization'] = `Bearer ${params.apiKey}`;
        authHeaderKey = 'Authorization';
      } else if (profile.auth_mode === 'header') {
        const hdr = isValidCustomHeaderName(profile.auth_header_name)
          ? profile.auth_header_name.trim() || 'X-API-Key'
          : 'X-API-Key';
        headers[hdr] = params.apiKey;
        authHeaderKey = hdr;
      } else {
        u.searchParams.set(profile.auth_param_name || 'api_key', params.apiKey);
      }

      const res = await safeGatewayFetch(
        u.toString(),
        { method: 'GET', headers, signal: controller.signal },
        authHeaderKey
      );
      const contentType = res.headers.get('content-type');
      const body = (await res.text().catch(() => '')).trim();

      if (isHtmlResponse(body, contentType)) {
        return {
          ok: false,
          message: `${params.provider} ব্যালেন্স এন্ডপয়েন্ট JSON-এর বদলে HTML ওয়েবপেজ দিয়েছে (HTTP ${res.status})। প্রোভাইডার ও Balance URL যাচাই করুন।`,
        };
      }

      let parsed: any = null;
      if (body.startsWith('{') || body.startsWith('[')) {
        try {
          parsed = JSON.parse(body);
        } catch {
          parsed = null;
        }
      }

      const code = Number(parsed?.response_code);
      const failedJson =
        parsed &&
        !Array.isArray(parsed) &&
        (parsed.success === false ||
          (Number.isFinite(code) && code !== 0 && code !== 200 && code !== 202) ||
          (typeof parsed.error === 'number' && parsed.error !== 0) ||
          (typeof parsed.error === 'string' && parsed.error.length > 0));

      if (!res.ok || failedJson || (!parsed && /invalid|error|unauthorized|forbidden/i.test(body))) {
        const errText =
          parsed?.error_message ||
          parsed?.message ||
          (typeof parsed?.error === 'string' ? parsed.error : '') ||
          body.slice(0, 100) ||
          `HTTP ${res.status}`;
        return {
          ok: false,
          message: `${params.provider} API Key যাচাই ব্যর্থ: ${String(errText).slice(0, 120)}`,
        };
      }

      const balanceCandidate =
        parsed?.data?.balance ?? parsed?.balance ?? parsed?.data?.credit ?? parsed?.credit;
      const currency = parsed?.data?.currency || parsed?.currency || '';
      const balanceLabel =
        balanceCandidate !== undefined
          ? `ব্যালেন্স: ${balanceCandidate}${currency ? ` ${currency}` : ''}`
          : body.slice(0, 60) || 'OK';

      return {
        ok: true,
        message: `${params.provider} লাইভ সংযোগ ও ব্যালেন্স যাচাই সফল (${balanceLabel})।`,
      };
    }

    // No dedicated balance endpoint: perform safe HEAD probe on Send Endpoint
    const headers: Record<string, string> = {};
    let authHeaderKey: string | undefined;
    if (profile.auth_mode === 'bearer') {
      headers['Authorization'] = `Bearer ${params.apiKey}`;
      authHeaderKey = 'Authorization';
    } else if (profile.auth_mode === 'header') {
      const hdr = isValidCustomHeaderName(profile.auth_header_name)
        ? profile.auth_header_name.trim() || 'X-API-Key'
        : 'X-API-Key';
      headers[hdr] = params.apiKey;
      authHeaderKey = hdr;
    }

    const res = await safeGatewayFetch(
      params.endpoint,
      { method: 'HEAD', headers, signal: controller.signal },
      authHeaderKey
    );

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        message: `${params.provider} গেটওয়ে অনুমোদন প্রত্যাখ্যান করেছে (HTTP ${res.status})। API Key ও IP হোয়াইটলিস্ট যাচাই করুন।`,
      };
    }

    if (res.status >= 500 || res.status === 404) {
      return {
        ok: false,
        message: `${params.provider} এন্ডপয়েন্ট HTTP ${res.status} রিটার্ন করেছে। URL যাচাই করুন।`,
      };
    }

    return {
      ok: true,
      message: `${params.provider} এন্ডপয়েন্ট সক্রিয় আছে (HTTP ${res.status})। সম্পূর্ণ API Key যাচাইয়ের জন্য নিচে ১টি লাইভ টেস্ট SMS পাঠান।`,
    };
  } catch (err: any) {
    if (err?.message === 'UNSAFE_GATEWAY_URL' || err?.message === 'UNSAFE_GATEWAY_REDIRECT') {
      return {
        ok: false,
        message: 'গেটওয়ে URL বা রিডাইরেক্ট নিরাপদ পাবলিক HTTPS ডোমেইন হিসেবে যাচাই করা যায়নি।',
      };
    }
    return {
      ok: false,
      message:
        err?.name === 'AbortError'
          ? `${params.provider} গেটওয়ে সংযোগে টাইমআউট হয়েছে।`
          : `${params.provider} গেটওয়ে সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।`,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function dispatchLiveWhatsAppCloud(params: {
  apiVersion: string;
  phoneNumberId: string;
  accessToken: string;
  to: string;
  message: string;
  templateName?: string;
  templateLang?: string;
  templateParams?: string[];
}): Promise<{ ok: boolean; status: number; data: any; error?: string }> {
  const e164 = normalizeWhatsAppE164(params.to);
  if (!e164) {
    return { ok: false, status: 400, data: null, error: 'অবৈধ WhatsApp মোবাইল নম্বর (E.164 ফরম্যাট প্রয়োজন)।' };
  }

  const apiVersion = /^v\d+\.\d+$/.test(params.apiVersion || '') ? params.apiVersion : 'v21.0';
  const payload =
    params.templateName && /^[a-z0-9_]{2,128}$/.test(params.templateName)
      ? {
          messaging_product: 'whatsapp',
          to: e164,
          type: 'template',
          template: {
            name: params.templateName,
            language: { code: params.templateLang || 'bn' },
            ...(Array.isArray(params.templateParams) && params.templateParams.length > 0
              ? {
                  components: [
                    {
                      type: 'body',
                      parameters: params.templateParams.slice(0, 10).map((text) => ({
                        type: 'text',
                        text: String(text || '').slice(0, 250),
                      })),
                    },
                  ],
                }
              : {}),
          },
        }
      : {
          messaging_product: 'whatsapp',
          to: e164,
          type: 'text',
          text: { body: params.message },
        };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(
      `https://graph.facebook.com/${apiVersion}/${encodeURIComponent(params.phoneNumberId)}/messages`,
      {
        method: 'POST',
        redirect: 'error',
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      }
    );
    const data: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        data,
        error: data?.error?.message || `Meta Graph API HTTP ${response.status}`,
      };
    }
    return { ok: true, status: response.status, data };
  } catch (err: any) {
    return {
      ok: false,
      status: err?.name === 'AbortError' ? 504 : 502,
      data: null,
      error: err?.name === 'AbortError' ? 'Meta WhatsApp API টাইমআউট হয়েছে।' : 'Meta WhatsApp API সংযোগ ব্যর্থ।',
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Trusted server-side SMS dispatch (used for public admission confirmations so guests don't call protected SMS endpoints).
 */
export async function sendServerSideTenantSms(params: {
  tenantId: string;
  to: string;
  recipientName: string;
  templateType: string;
  message: string;
}): Promise<{
  ok: boolean;
  mode?: 'live_master_api' | 'central_sandbox';
  code?: string;
  units_used?: number;
  quota?: any;
  error?: string;
}> {
  const normalizedPhone = normalizeBdSmsPhone(params.to);
  if (!normalizedPhone || normalizedPhone.length < 8 || !params.message.trim()) {
    return { ok: false, code: 'INVALID_INPUT', error: 'Invalid phone or message' };
  }

  await ensureMessagingControlHydrated();
  const raw = getGlobalMessagingConfigRaw();
  const hasLiveConfig = Boolean(
    raw.sms.api_key && raw.sms.api_endpoint && isSafeExternalGatewayUrl(raw.sms.api_endpoint)
  );
  const units = calculateSmsUnits(params.message);

  if (!hasLiveConfig) {
    return {
      ok: false,
      code: 'GATEWAY_NOT_CONFIGURED',
      error: 'কেন্দ্রীয় SMS গেটওয়ে এখনো কনফিগার করা হয়নি।',
    };
  }

  let consumed = false;
  try {
    const consumption = await consumeInstitutionMessagingQuotaAtomic(params.tenantId, 'sms', units);
    if (consumption.ok === false) {
      return { ok: false, code: consumption.code, error: consumption.error, quota: consumption.quota };
    }
    consumed = true;

    const live = await dispatchLiveMasterSms({
      provider: raw.sms.provider,
      endpoint: raw.sms.api_endpoint,
      apiKey: raw.sms.api_key,
      senderId: raw.sms.sender_id,
      to: normalizedPhone,
      message: params.message,
      profile: raw.sms,
    });

    if (!live.ok) {
      const refundedQuota = await refundInstitutionMessagingQuotaAtomic(params.tenantId, 'sms', units);
      consumed = false;
      await recordSmsDispatchLog({
        institution_id: params.tenantId,
        recipient_mobile: normalizedPhone,
        recipient_name: params.recipientName,
        template_type: params.templateType,
        message: params.message,
        sent_at: formatSmsTimestamp(),
        status: 'Failed',
        delivery_status: live.statusText,
        mode: 'live_master_api',
        units_used: 0,
      }).catch(() => {});
      return { ok: false, code: 'PROVIDER_FAILED', error: live.statusText, quota: refundedQuota };
    }

    consumed = false;
    await recordSmsDispatchLog({
      institution_id: params.tenantId,
      recipient_mobile: normalizedPhone,
      recipient_name: params.recipientName,
      template_type: params.templateType,
      message: params.message,
      sent_at: formatSmsTimestamp(),
      status: 'Sent',
      delivery_status: live.statusText,
      mode: 'live_master_api',
      units_used: units,
    }).catch(() => {});
    return { ok: true, mode: 'live_master_api', units_used: units, quota: consumption.quota };
  } catch (err: any) {
    let refundedQuota: any;
    if (consumed) {
      refundedQuota = await refundInstitutionMessagingQuotaAtomic(params.tenantId, 'sms', units).catch(
        () => undefined
      );
    }
    return {
      ok: false,
      code: 'SMS_ERROR',
      error: String(err?.message || 'SMS dispatch failed'),
      ...(refundedQuota ? { quota: refundedQuota } : {}),
    };
  }
}
