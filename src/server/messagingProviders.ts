import { isSafeExternalGatewayUrl, isSafeExternalGatewayUrlResolved } from './financeValidators.ts';
import {
  calculateSmsUnits,
  consumeInstitutionMessagingQuotaAtomic,
  ensureMessagingControlHydrated,
  getGlobalMessagingConfigRaw,
  recordSmsDispatchLog,
  refundInstitutionMessagingQuotaAtomic,
} from '../db/messagingControl.ts';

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

function evaluateProviderBody(provider: string, status: number, rawBody: string): { ok: boolean; statusText: string } {
  const body = String(rawBody || '').trim();
  const lower = body.toLowerCase();
  const prov = String(provider || '').toLowerCase();

  let parsedJson: any = null;
  if (body.startsWith('{') || body.startsWith('[')) {
    try {
      parsedJson = JSON.parse(body);
    } catch {
      parsedJson = null;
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

  // Generic JSON failure detection for Elitbuzz / Custom HTTPS
  if (parsedJson && !Array.isArray(parsedJson)) {
    if (
      parsedJson.success === false ||
      String(parsedJson.status || '').toLowerCase() === 'failed' ||
      String(parsedJson.status || '').toLowerCase() === 'error' ||
      (parsedJson.error && typeof parsedJson.error === 'string')
    ) {
      return {
        ok: false,
        statusText: String(parsedJson.error || parsedJson.message || 'Provider Rejected').slice(0, 90),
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
}): Promise<{ ok: boolean; statusText: string }> {
  const safeEndpoint = await isSafeExternalGatewayUrlResolved(params.endpoint);
  if (!safeEndpoint) {
    return { ok: false, statusText: 'Blocked unsafe or unreachable gateway URL' };
  }

  const normalizedPhone = normalizeBdSmsPhone(params.to);
  if (!normalizedPhone || normalizedPhone.length < 8) {
    return { ok: false, statusText: 'Invalid recipient phone number' };
  }

  const prov = String(params.provider || '').toLowerCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const url = new URL(params.endpoint);
    let headers: Record<string, string> = {
      Accept: 'application/json, text/plain, */*',
    };
    let body: string;

    if (prov.includes('ssl')) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify({
        api_token: params.apiKey,
        sid: params.senderId || '',
        msisdn: normalizedPhone,
        sms: params.message,
        csms_id: `cdh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      });
    } else if (prov.includes('reve')) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify({
        apikey: params.apiKey,
        callerID: params.senderId || '',
        messageContent: params.message,
        toUser: normalizedPhone,
      });
    } else if (prov.includes('bulksmsbd')) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams({
        api_key: params.apiKey,
        type: /[^\x00-\x7F]/.test(params.message) ? 'unicode' : 'text',
        number: normalizedPhone,
        senderid: params.senderId || '',
        message: params.message,
      }).toString();
    } else if (prov.includes('elitbuzz')) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams({
        api_key: params.apiKey,
        type: /[^\x00-\x7F]/.test(params.message) ? 'unicode' : 'text',
        contacts: normalizedPhone,
        senderid: params.senderId || '',
        msg: params.message,
      }).toString();
    } else {
      // GreenwebBD & Custom HTTPS default
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams({
        token: params.apiKey,
        api_key: params.apiKey,
        senderid: params.senderId || '',
        to: normalizedPhone,
        number: normalizedPhone,
        message: params.message,
      }).toString();
    }

    const res = await fetch(url.toString(), {
      method: 'POST',
      redirect: 'error',
      headers,
      body,
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    if (!res.ok) {
      return { ok: false, statusText: `Provider HTTP ${res.status}` };
    }
    return evaluateProviderBody(params.provider, res.status, text);
  } catch (err: any) {
    return { ok: false, statusText: err?.name === 'AbortError' ? 'Timeout' : 'Network Error' };
  } finally {
    clearTimeout(timer);
  }
}

export function supportsNativeOneToMany(provider: string, endpoint?: string): boolean {
  const prov = String(provider || '').toLowerCase();
  if (prov.includes('greenweb') || prov.includes('bulksmsbd') || prov.includes('elitbuzz')) {
    return true;
  }
  if (prov.includes('ssl') && String(endpoint || '').toLowerCase().includes('/bulk')) {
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

  // Case 1: JSON array of per-number statuses ([{ to, status, statusmsg }, ...])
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

  // Case 2: Multi-line plain-text response (one line per recipient)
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
 * Native One-to-Many SMS dispatch (1 HTTP POST for up to 50 recipients sharing the exact same message).
 * Never auto-retries on timeout to prevent duplicate SMS charges.
 */
export async function dispatchLiveMasterSmsOneToMany(params: {
  provider: string;
  endpoint: string;
  apiKey: string;
  senderId: string;
  recipients: string[];
  message: string;
}): Promise<{
  ok: boolean;
  statusText: string;
  perRecipientResults?: Record<string, OneToManyRecipientOutcome>;
}> {
  const safeEndpoint = await isSafeExternalGatewayUrlResolved(params.endpoint);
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

  const prov = String(params.provider || '').toLowerCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const url = new URL(params.endpoint);
    const headers: Record<string, string> = {
      Accept: 'application/json, text/plain, */*',
    };
    let body: string;

    if (prov.includes('ssl')) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify({
        api_token: params.apiKey,
        sid: params.senderId || '',
        msisdn: normalizedList,
        sms: params.message,
        batch_csms_id: `cdh_b_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      });
    } else if (prov.includes('bulksmsbd')) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams({
        api_key: params.apiKey,
        type: /[^\x00-\x7F]/.test(params.message) ? 'unicode' : 'text',
        number: normalizedList.join(','),
        senderid: params.senderId || '',
        message: params.message,
      }).toString();
    } else if (prov.includes('elitbuzz')) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      // Legacy Elitbuzz /smsapi expects '+'-separated contacts; newer v2 gateways use commas
      const elitSeparator = url.pathname.toLowerCase().includes('smsapi') ? '+' : ',';
      body = new URLSearchParams({
        api_key: params.apiKey,
        type: /[^\x00-\x7F]/.test(params.message) ? 'unicode' : 'text',
        contacts: normalizedList.join(elitSeparator),
        senderid: params.senderId || '',
        msg: params.message,
      }).toString();
    } else {
      // GreenwebBD comma-separated One-to-Many
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams({
        token: params.apiKey,
        api_key: params.apiKey,
        senderid: params.senderId || '',
        to: normalizedList.join(','),
        number: normalizedList.join(','),
        message: params.message,
      }).toString();
    }

    const res = await fetch(url.toString(), {
      method: 'POST',
      redirect: 'error',
      headers,
      body,
      signal: controller.signal,
    });
    const text = await res.text().catch(() => '');
    if (!res.ok) {
      return { ok: false, statusText: `Provider HTTP ${res.status}` };
    }
    if (prov.includes('greenweb')) {
      return evaluateGreenwebBatchBody(text, normalizedList);
    }
    const evaluated = evaluateProviderBody(params.provider, res.status, text);
    return evaluated.ok
      ? { ok: true, statusText: 'Batch Delivered (One-to-Many)' }
      : evaluated;
  } catch (err: any) {
    return { ok: false, statusText: err?.name === 'AbortError' ? 'Timeout' : 'Network Error' };
  } finally {
    clearTimeout(timer);
  }
}

export async function probeMasterSmsGateway(params: {
  provider: string;
  endpoint: string;
  apiKey: string;
}): Promise<{ ok: boolean; message: string }> {
  const safeEndpoint = await isSafeExternalGatewayUrlResolved(params.endpoint);
  if (!safeEndpoint) {
    return {
      ok: false,
      message: 'API এন্ডপয়েন্টটি পাবলিক নিরাপদ HTTPS ডোমেইন হিসেবে যাচাই করা যায়নি (DNS/IP ব্লক)।',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const prov = String(params.provider || '').toLowerCase();
    let probeUrl = params.endpoint;
    let method: 'GET' | 'HEAD' = 'HEAD';

    // GreenwebBD supports read-only balance probe with ?token=...&balance
    if (prov.includes('greenweb')) {
      const u = new URL(params.endpoint);
      u.searchParams.set('token', params.apiKey);
      u.searchParams.set('balance', '');
      probeUrl = u.toString();
      method = 'GET';
    } else if (prov.includes('bulksmsbd')) {
      const u = new URL(params.endpoint);
      u.pathname = '/api/getBalanceApi';
      u.search = '';
      u.searchParams.set('api_key', params.apiKey);
      const balanceSafe = await isSafeExternalGatewayUrlResolved(u.toString());
      if (balanceSafe) {
        probeUrl = u.toString();
        method = 'GET';
      }
    }

    const res = await fetch(probeUrl, {
      method,
      redirect: 'error',
      signal: controller.signal,
    });

    if (prov.includes('greenweb')) {
      const body = (await res.text().catch(() => '')).trim();
      if (!res.ok || /invalid|error|unauthorized/i.test(body)) {
        return {
          ok: false,
          message: `GreenwebBD টোকেন যাচাই ব্যর্থ: ${body.slice(0, 100) || `HTTP ${res.status}`}`,
        };
      }
      return {
        ok: true,
        message: `GreenwebBD লাইভ সংযোগ ও ব্যালেন্স যাচাই সফল (রেসপন্স: ${body.slice(0, 60) || 'OK'})।`,
      };
    }

    if (prov.includes('bulksmsbd') && method === 'GET') {
      const body = (await res.text().catch(() => '')).trim();
      let parsed: any = null;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = null;
      }
      const code = Number(parsed?.response_code);
      if (!res.ok || (parsed && code && code !== 202) || /invalid|error|unauthorized/i.test(body)) {
        return {
          ok: false,
          message: `BulkSMSBD API Key যাচাই ব্যর্থ: ${String(parsed?.error_message || body || `HTTP ${res.status}`).slice(0, 100)}`,
        };
      }
      const balanceVal = parsed?.balance !== undefined ? `ব্যালেন্স: ${parsed.balance}` : 'OK';
      return {
        ok: true,
        message: `BulkSMSBD লাইভ API Key যাচাই সফল (${balanceVal})।`,
      };
    }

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
