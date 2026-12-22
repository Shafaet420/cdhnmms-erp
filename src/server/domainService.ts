import crypto from 'crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import type { PlatformDomainConfig } from '../types/core.ts';

const RESERVED_SUBDOMAINS = new Set([
  'www',
  'api',
  'admin',
  'superadmin',
  'app',
  'cname',
  'mail',
  'smtp',
  'ftp',
  'ns1',
  'ns2',
  'cdn',
  'static',
  'assets',
  'status',
  'auth',
  'login',
  'portal',
  'root',
  'localhost',
]);

const BLOCKED_HOST_SUFFIXES = [
  '.local',
  '.localhost',
  '.internal',
  '.lan',
  '.home',
  '.arpa',
  '.run.app',
  '.web.app',
  '.firebaseapp.com',
  '.aistudio.google',
  '.googleusercontent.com',
  '.onrender.com',
];

const HOSTNAME_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;
const DNS_TIMEOUT_MS = 5000;

export function getPlatformDomainConfig(): PlatformDomainConfig {
  const rawBase = String(process.env.PLATFORM_BASE_DOMAIN || 'cdhnm.top')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^\.+|\.+$/g, '');
  const base_domain = rawBase && rawBase.includes('.') ? rawBase : 'cdhnm.top';

  const rawCname = String(process.env.PLATFORM_CNAME_TARGET || `cname.${base_domain}`)
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^\.+|\.+$/g, '');
  const cname_target = rawCname && rawCname.includes('.') ? rawCname : `cname.${base_domain}`;

  const rawIp = String(process.env.PLATFORM_SERVER_IP || '').trim();
  const server_ip = net.isIPv4(rawIp) ? rawIp : '';

  const envRootRaw = process.env.ROOT_DOMAIN_INSTITUTION_ID;
  const rawRootInst =
    envRootRaw === undefined || String(envRootRaw).trim() === ''
      ? 'inst-001'
      : String(envRootRaw).trim();
  const root_domain_institution_id =
    rawRootInst.toLowerCase() === 'none'
      ? ''
      : /^[a-zA-Z0-9_-]{1,40}$/.test(rawRootInst)
      ? rawRootInst
      : 'inst-001';

  return {
    base_domain,
    cname_target,
    server_ip,
    txt_record_prefix: '_cdhnms-verify',
    root_domain_institution_id,
  };
}

export function isTrustProxyEnabled(): boolean {
  const raw = String(process.env.TRUST_PROXY || '').trim().toLowerCase();
  if (raw === 'true' || raw === '1') return true;
  if (raw === 'false' || raw === '0') return false;
  // Auto-enable behind Cloud Run, Render, cPanel Phusion Passenger, or production reverse proxies
  return Boolean(
    process.env.K_SERVICE ||
      process.env.RENDER ||
      process.env.PASSENGER_APP_ENV ||
      process.env.NODE_ENV === 'production'
  );
}

/**
 * Returns the authoritative request Host header, honoring X-Forwarded-Host ONLY when
 * TRUST_PROXY is enabled (blocks X-Forwarded-Host spoofing on direct deployments).
 */
export function getTrustedRequestHost(req: any): string {
  const headers = req?.headers || {};
  const raw = isTrustProxyEnabled()
    ? headers['x-forwarded-host'] || headers.host || req?.hostname || ''
    : headers.host || req?.hostname || '';
  const first = Array.isArray(raw) ? raw[0] : String(raw).split(',')[0];
  return String(first || '').trim();
}

export function getTrustedRequestProto(req: any): 'http' | 'https' {
  const headers = req?.headers || {};
  const raw = isTrustProxyEnabled()
    ? headers['x-forwarded-proto'] || req?.protocol || 'https'
    : req?.protocol || 'http';
  const first = Array.isArray(raw) ? raw[0] : String(raw).split(',')[0];
  return String(first || '').trim().toLowerCase() === 'http' ? 'http' : 'https';
}

export function normalizeHostname(input: string): string {
  return String(input || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .split(':')[0]
    .replace(/\.+$/, '');
}

export function stripWwwPrefix(hostname: string): string {
  const clean = normalizeHostname(hostname);
  return clean.startsWith('www.') && clean.split('.').length >= 3 ? clean.slice(4) : clean;
}

export function validateSubdomainSlug(rawSlug: string): { ok: boolean; slug: string; error?: string } {
  const slug = String(rawSlug || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');

  if (!slug || slug.length < 2 || slug.length > 40) {
    return { ok: false, slug: '', error: 'সাব-ডোমেইন ২ থেকে ৪০ অক্ষরের মধ্যে হতে হবে (শুধু ইংরেজি অক্ষর, সংখ্যা ও হাইফেন)।' };
  }
  if (!HOSTNAME_LABEL_RE.test(slug)) {
    return { ok: false, slug: '', error: 'সাব-ডোমেইন শুরু বা শেষে হাইফেন থাকতে পারবে না।' };
  }
  if (RESERVED_SUBDOMAINS.has(slug)) {
    return { ok: false, slug: '', error: `"${slug}" একটি সংরক্ষিত সাব-ডোমেইন; অনুগ্রহ করে অন্য নাম নির্বাচন করুন।` };
  }
  return { ok: true, slug };
}

export function validateCustomHostname(rawHost: string): { ok: boolean; hostname: string; error?: string } {
  const normalized = stripWwwPrefix(rawHost);
  if (!normalized || normalized.length < 4 || normalized.length > 253) {
    return { ok: false, hostname: '', error: 'সঠিক ডোমেইন নাম লিখুন (যেমন: abcmadrasa.edu.bd বা portal.abcmadrasa.edu.bd)।' };
  }
  if (net.isIP(normalized) !== 0 || normalized === 'localhost') {
    return { ok: false, hostname: '', error: 'IP অ্যাড্রেস বা localhost কাস্টম ডোমেইন হিসেবে ব্যবহার করা যাবে না।' };
  }
  if (BLOCKED_HOST_SUFFIXES.some((suffix) => normalized.endsWith(suffix))) {
    return { ok: false, hostname: '', error: 'সিস্টেম বা প্রাইভেট হোস্টনেম কাস্টম ডোমেইন হিসেবে অনুমোদিত নয়।' };
  }

  const { base_domain } = getPlatformDomainConfig();
  if (normalized === base_domain || normalized.endsWith(`.${base_domain}`)) {
    return {
      ok: false,
      hostname: '',
      error: `প্ল্যাটফর্মের নিজস্ব ডোমেইন (${base_domain}) কাস্টম ডোমেইন হিসেবে যুক্ত করা যাবে না; সাব-ডোমেইন অপশন ব্যবহার করুন।`,
    };
  }

  const labels = normalized.split('.');
  if (labels.length < 2) {
    return { ok: false, hostname: '', error: 'ডোমেইনে অবশ্যই বৈধ এক্সটেনশন থাকতে হবে (যেমন .edu.bd, .com, .org)।' };
  }
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,24}$/.test(tld)) {
    return { ok: false, hostname: '', error: 'ডোমেইনের এক্সটেনশন (TLD) সঠিক নয়।' };
  }
  for (const label of labels) {
    if (!HOSTNAME_LABEL_RE.test(label)) {
      return { ok: false, hostname: '', error: 'ডোমেইন নামে কেবল ইংরেজি অক্ষর (a-z), সংখ্যা (0-9) এবং হাইফেন (-) ব্যবহার করুন।' };
    }
  }

  return { ok: true, hostname: normalized };
}

export function generateDomainVerificationToken(): string {
  return `cdh-verify-${crypto.randomBytes(12).toString('hex')}`;
}

function withDnsTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => {
      const timer = setTimeout(() => resolve(fallback), DNS_TIMEOUT_MS);
      timer.unref?.();
    }),
  ]);
}

export interface DnsVerificationResult {
  txtVerified: boolean;
  routingVerified: boolean;
  cnameMatched: boolean;
  cnameTargetLive: boolean;
  cnameTargetResolvedIps: string[];
  txtRecordsFound: string[];
  cnameRecordsFound: string[];
  aRecordsFound: string[];
  expectedTxtHost: string;
  expectedCnameTargets: string[];
  summary: string;
  checkedAt: string;
}

export async function verifyDomainDnsRecords(
  rawHostname: string,
  verificationToken: string,
  institutionSubdomain?: string
): Promise<DnsVerificationResult> {
  const hostname = stripWwwPrefix(rawHostname);
  const cfg = getPlatformDomainConfig();
  const expectedTxtHost = `${cfg.txt_record_prefix}.${hostname}`;
  const expectedCnameTargets = [cfg.cname_target];
  if (institutionSubdomain) {
    expectedCnameTargets.push(`${institutionSubdomain.toLowerCase()}.${cfg.base_domain}`);
  }

  const [prefixedTxt, rootTxt, cnameRecords, wwwCnameRecords, aRecords, aaaaRecords] = await Promise.all([
    withDnsTimeout(dns.resolveTxt(expectedTxtHost), [] as string[][]),
    withDnsTimeout(dns.resolveTxt(hostname), [] as string[][]),
    withDnsTimeout(dns.resolveCname(hostname), [] as string[]),
    withDnsTimeout(dns.resolveCname(`www.${hostname}`), [] as string[]),
    withDnsTimeout(dns.resolve4(hostname), [] as string[]),
    withDnsTimeout(dns.resolve6(hostname), [] as string[]),
  ]);

  const flatTxt = [...prefixedTxt, ...rootTxt].map((chunks) => chunks.join('').trim());
  const normalizedCnames = [...cnameRecords, ...wwwCnameRecords].map((c) => normalizeHostname(c));

  const txtVerified = Boolean(
    verificationToken && flatTxt.some((entry) => entry === verificationToken || entry.includes(verificationToken))
  );

  const matchedCnameTargets = Array.from(
    new Set(
      normalizedCnames.filter((target) =>
        expectedCnameTargets.some((expected) => target === expected)
      )
    )
  );
  const cnameMatched = matchedCnameTargets.length > 0;

  // Verify that the matched CNAME target actually resolves to a live server IP (A / AAAA)
  let cnameTargetResolvedIps: string[] = [];
  if (cnameMatched) {
    const ipLookups = await Promise.all(
      matchedCnameTargets.flatMap((target) => [
        withDnsTimeout(dns.resolve4(target), [] as string[]),
        withDnsTimeout(dns.resolve6(target), [] as string[]),
      ])
    );
    cnameTargetResolvedIps = Array.from(new Set(ipLookups.flat().filter(Boolean)));
  }

  const cnameTargetLive =
    cnameTargetResolvedIps.length > 0 || aRecords.length > 0 || aaaaRecords.length > 0;
  const aMatched = Boolean(cfg.server_ip && aRecords.includes(cfg.server_ip));
  const routingVerified = (cnameMatched && cnameTargetLive) || aMatched;
  const cnameTargetUnresolvable = cnameMatched && !cnameTargetLive && !aMatched;

  let summary = '';
  if (txtVerified && routingVerified) {
    summary = 'TXT মালিকানা ও CNAME/A রাউটিং উভয় রেকর্ড সফলভাবে যাচাই হয়েছে।';
  } else if (cnameTargetUnresolvable) {
    const deadTarget = matchedCnameTargets[0] || cfg.cname_target;
    summary = txtVerified
      ? `সতর্কতা: TXT ও CNAME (${deadTarget}) মিলেছে, কিন্তু টার্গেট "${deadTarget}"-এর কোনো লাইভ সার্ভার IP (A/AAAA) নেই। সার্ভারের PLATFORM_CNAME_TARGET-এ আপনার আসল লাইভ সার্ভার/প্রক্সি ডোমেইন সেট করুন।`
      : `সতর্কতা: CNAME (${deadTarget}) পাওয়া গেছে, তবে টার্গেট "${deadTarget}"-এর কোনো লাইভ সার্ভার IP (A/AAAA) নেই এবং TXT রেকর্ডও এখনো যাচাই হয়নি।`;
  } else if (txtVerified && !routingVerified) {
    summary = `TXT মালিকানা যাচাই সফল, তবে CNAME টার্গেট (${cfg.cname_target}) এখনো পাওয়া যায়নি।`;
  } else if (!txtVerified && routingVerified) {
    summary = `রাউটিং পয়েন্টিং মিলেছে, তবে ${expectedTxtHost} TXT রেকর্ড এখনো পাওয়া যায়নি।`;
  } else {
    summary = 'DNS রেকর্ড এখনো প্রচারিত (Propagated) হয়নি। রেকর্ড বসানোর ৫–৩০ মিনিট পর পুনরায় যাচাই করুন।';
  }

  return {
    txtVerified,
    routingVerified,
    cnameMatched,
    cnameTargetLive,
    cnameTargetResolvedIps: cnameTargetResolvedIps.slice(0, 10),
    txtRecordsFound: flatTxt.slice(0, 10),
    cnameRecordsFound: normalizedCnames.slice(0, 10),
    aRecordsFound: aRecords.slice(0, 10),
    expectedTxtHost,
    expectedCnameTargets,
    summary,
    checkedAt: new Date().toISOString(),
  };
}

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeSafePublicColor(raw?: string): string {
  const val = String(raw || '').trim();
  return /^#[0-9a-fA-F]{6}$/.test(val) ? val : '#047857';
}

function sanitizePublicIconOrImageUrl(raw?: string): string {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^https?:\/\//i.test(val) || (val.startsWith('/') && !val.startsWith('//'))) {
    return val;
  }
  return '';
}

export function buildTenantShortName(inst: any): string {
  const code = String(inst?.code || '').trim();
  if (code && code.length <= 12) return code;
  const rawName = String(inst?.name_en || inst?.name_bn || 'EduERP').trim();
  return rawName.length <= 12 ? rawName : rawName.slice(0, 12).trim();
}

export function buildTenantManifestJson(inst: any) {
  const name = String(inst?.name_bn || inst?.name_en || 'Smart Education ERP').trim();
  const short_name = buildTenantShortName(inst);
  const theme_color = sanitizeSafePublicColor(
    inst?.theme_color_primary || inst?.primary_brand_color || inst?.theme_color
  );
  const description = String(
    inst?.motto_bn ||
      inst?.motto ||
      `${name} — অনলাইন ও অফলাইন স্মার্ট শিক্ষা ব্যবস্থাপনা ও অভিভাবক পোর্টাল।`
  ).slice(0, 180);

  return {
    id: '/',
    name,
    short_name,
    description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: theme_color,
    theme_color,
    orientation: 'any',
    categories: ['education', 'productivity'],
    lang: 'bn',
    dir: 'ltr',
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
    shortcuts: [
      {
        name: 'দৈনিক হাজিরা',
        short_name: 'হাজিরা',
        description: 'এক ক্লিকে দৈনিক হাজিরা গ্রহণ করুন',
        url: '/?view=attendance',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: 'শিক্ষার্থী ও অভিভাবক পোর্টাল',
        short_name: 'পোর্টাল',
        description: 'ডায়েরি, ফলাফল, হাজিরা ও ফি পরিশোধ',
        url: '/?view=student_portal',
        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
  };
}

export function injectTenantSeoIntoHtml(html: string, inst: any, canonicalOrigin: string): string {
  if (!inst || !html) return html;
  const displayName = String(inst.name_bn || inst.name_en || 'Smart Education ERP').trim();
  const titleText = `${displayName} — অফিসিয়াল ওয়েবসাইট ও স্মার্ট ইআরপি`;
  const descText = String(
    inst.motto_bn ||
      inst.motto ||
      `${displayName}${inst.address_bn ? `, ${inst.address_bn}` : ''} — অনলাইন ভর্তি, ফলাফল, হাজিরা ও অভিভাবক পোর্টাল।`
  ).slice(0, 160);
  const shortName = buildTenantShortName(inst);
  const themeColor = sanitizeSafePublicColor(
    inst.theme_color_primary || inst.primary_brand_color || inst.theme_color
  );
  const safeCanonical = /^https?:\/\//i.test(canonicalOrigin) ? canonicalOrigin : '';
  const safeLogoUrl = sanitizePublicIconOrImageUrl(inst.logo_url);

  const safeTitle = escapeHtml(titleText);
  const safeDesc = escapeHtml(descText);
  const safeShort = escapeHtml(shortName);
  const safeDisplayName = escapeHtml(displayName);

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: displayName,
    alternateName: inst.name_en || undefined,
    url: safeCanonical || undefined,
    telephone: inst.phone || undefined,
    email: inst.email || undefined,
    address: inst.address_bn || inst.address_en || undefined,
  })
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

  const extraHeadTags = [
    safeCanonical ? `<link rel="canonical" href="${escapeHtml(safeCanonical)}/" />` : '',
    safeCanonical ? `<meta property="og:url" content="${escapeHtml(safeCanonical)}/" />` : '',
    `<meta property="og:site_name" content="${safeDisplayName}" />`,
    `<meta name="twitter:title" content="${safeTitle}" />`,
    `<meta name="twitter:description" content="${safeDesc}" />`,
    safeLogoUrl ? `<meta property="og:image" content="${escapeHtml(safeLogoUrl)}" />` : '',
    `<script type="application/ld+json">${jsonLd}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ');

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${safeTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta property="og:description" content="${safeDesc}" />`
    )
    .replace(
      /<meta\s+name="theme-color"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="theme-color" content="${themeColor}" />`
    )
    .replace(
      /<meta\s+name="apple-mobile-web-app-title"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="apple-mobile-web-app-title" content="${safeShort}" />`
    )
    .replace(
      /<meta\s+name="application-name"\s+content="[^"]*"\s*\/?>/i,
      () => `<meta name="application-name" content="${safeShort}" />`
    )
    .replace(/<\/head>/i, () => `    ${extraHeadTags}\n  </head>`);
}
