import { findInstitutionByIdExact } from '../db/institutions.ts';
import { getTenantSettingsBundle } from '../db/settings.ts';
import { resolveInstitutionStringId } from '../db/tenant.ts';

export interface TenantPolicyDecision {
  allowed: boolean;
  status?: number;
  code?: 'INSTITUTION_SUSPENDED' | 'MAINTENANCE_MODE' | 'IP_NOT_WHITELISTED';
  error?: string;
}

const IPV4_REGEX =
  /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV4_CIDR_REGEX =
  /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\/(?:3[0-2]|[12]?\d)$/;
const IPV6_BASIC_REGEX = /^[0-9a-fA-F:]{2,45}$/;

export function normalizeIpAddress(rawIp: string): string {
  let ip = String(rawIp || '').trim();
  if (!ip) return '';
  if (ip.includes(',')) {
    ip = ip.split(',')[0].trim();
  }
  if (ip.startsWith('[') && ip.includes(']')) {
    ip = ip.slice(1, ip.indexOf(']'));
  }
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  if (ip === '::1' || ip.toLowerCase() === 'localhost') {
    return '127.0.0.1';
  }
  // Strip IPv4 port suffix e.g. 1.2.3.4:54321
  if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(ip)) {
    ip = ip.split(':')[0];
  }
  return ip.trim();
}

function ipv4ToUint32(ip: string): number | null {
  if (!IPV4_REGEX.test(ip)) return null;
  const parts = ip.split('.').map((p) => Number(p));
  return (((parts[0] << 24) >>> 0) + ((parts[1] << 16) >>> 0) + ((parts[2] << 8) >>> 0) + parts[3]) >>> 0;
}

export function isValidWhitelistEntry(entry: string): boolean {
  const clean = normalizeIpAddress(entry);
  if (!clean || clean.length > 64) return false;
  if (clean === '127.0.0.1') return true;
  if (IPV4_REGEX.test(clean) || IPV4_CIDR_REGEX.test(clean)) return true;
  if (clean.includes(':') && IPV6_BASIC_REGEX.test(clean)) return true;
  return false;
}

export function sanitizeAllowedIpsList(rawList: unknown): {
  valid: boolean;
  ips: string[];
  invalidEntry?: string;
} {
  if (!Array.isArray(rawList)) {
    return { valid: false, ips: [], invalidEntry: 'array required' };
  }
  if (rawList.length > 50) {
    return { valid: false, ips: [], invalidEntry: 'max 50 entries' };
  }
  const seen = new Set<string>();
  const ips: string[] = [];
  for (const item of rawList) {
    const clean = normalizeIpAddress(String(item || ''));
    if (!clean) continue;
    if (!isValidWhitelistEntry(clean)) {
      return { valid: false, ips: [], invalidEntry: String(item || '').slice(0, 64) };
    }
    if (!seen.has(clean)) {
      seen.add(clean);
      ips.push(clean);
    }
  }
  return { valid: true, ips };
}

export function isIpInWhitelist(clientIp: string, allowedIps: string[]): boolean {
  const normalizedClient = normalizeIpAddress(clientIp);
  if (!normalizedClient) return false;
  const clientNum = ipv4ToUint32(normalizedClient);

  for (const rawRule of allowedIps) {
    const rule = normalizeIpAddress(rawRule);
    if (!rule) continue;
    if (rule === normalizedClient) return true;

    if (IPV4_CIDR_REGEX.test(rule) && clientNum !== null) {
      const [networkIp, prefixStr] = rule.split('/');
      const prefix = Number(prefixStr);
      const netNum = ipv4ToUint32(networkIp);
      if (netNum !== null && Number.isFinite(prefix) && prefix >= 0 && prefix <= 32) {
        const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
        if ((clientNum & mask) === (netNum & mask)) {
          return true;
        }
      }
    }
  }
  return false;
}

/**
 * Enforces live institution-level access policies for non-super-admin users:
 * 1. Institution suspension check (status === 'suspended')
 * 2. Maintenance mode check (securitySettings.maintenance_mode === true)
 * 3. Strict IP Whitelist check (securitySettings.strict_ip_whitelist === true & allowed_ips non-empty)
 *
 * Super admins always bypass these restrictions so root access can never be locked out.
 */
export async function evaluateTenantAccessPolicy(
  tenantId: string | number,
  clientIp: string,
  isSuperAdmin: boolean
): Promise<TenantPolicyDecision> {
  if (isSuperAdmin) {
    return { allowed: true };
  }

  const resolvedId = resolveInstitutionStringId(tenantId || 'inst-001');

  try {
    const institution = await findInstitutionByIdExact(resolvedId);
    if (institution && String(institution.status || '').toLowerCase() === 'suspended') {
      return {
        allowed: false,
        status: 403,
        code: 'INSTITUTION_SUSPENDED',
        error:
          'এই প্রতিষ্ঠানটির পোর্টাল এক্সেস সাময়িকভাবে স্থগিত (Suspended) করা হয়েছে। বিস্তারিত জানতে সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।',
      };
    }

    const bundle = await getTenantSettingsBundle(resolvedId);
    const sec = bundle?.securitySettings || {};

    if (sec.maintenance_mode === true) {
      const customMsg =
        typeof sec.maintenance_message === 'string' && sec.maintenance_message.trim()
          ? sec.maintenance_message.trim()
          : 'সিস্টেম বর্তমানে মেইনটেন্যান্স মোডে রয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।';
      return {
        allowed: false,
        status: 503,
        code: 'MAINTENANCE_MODE',
        error: customMsg,
      };
    }

    if (
      sec.strict_ip_whitelist === true &&
      Array.isArray(sec.allowed_ips) &&
      sec.allowed_ips.length > 0
    ) {
      const permitted = isIpInWhitelist(clientIp, sec.allowed_ips);
      if (!permitted) {
        return {
          allowed: false,
          status: 403,
          code: 'IP_NOT_WHITELISTED',
          error:
            'নিরাপত্তা নীতিমালা অনুযায়ী আপনার বর্তমান IP অ্যাড্রেস অনুমোদিত তালিকায় (IP Whitelist) নেই।',
        };
      }
    }
  } catch {
    // Fail open on unexpected store lookup error so legitimate traffic isn't broken by transient IO error
  }

  return { allowed: true };
}
