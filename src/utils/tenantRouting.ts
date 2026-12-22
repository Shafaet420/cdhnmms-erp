import { Institution } from '../types';

let runtimePlatformBaseDomain = 'cdhnm.top';
let runtimeRootDomainInstitutionId = 'inst-001';

const RESERVED_PLATFORM_SUBDOMAINS = new Set([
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

export const setPlatformBaseDomain = (baseDomain?: string, rootInstitutionId?: string) => {
  const clean = String(baseDomain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/^\.+|\.+$/g, '');
  if (clean && clean.includes('.')) {
    runtimePlatformBaseDomain = clean;
  }
  if (rootInstitutionId !== undefined) {
    runtimeRootDomainInstitutionId = String(rootInstitutionId || '').trim().toLowerCase();
  }
};

export const getPlatformBaseDomain = (): string => runtimePlatformBaseDomain;
export const getPlatformRootDomainInstitutionId = (): string => runtimeRootDomainInstitutionId;

export const normalizeClientHostname = (raw?: string): string =>
  String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .split(':')[0]
    .replace(/\.+$/, '');

export const stripWwwClient = (raw?: string): string => {
  const clean = normalizeClientHostname(raw);
  return clean.startsWith('www.') && clean.split('.').length >= 3 ? clean.slice(4) : clean;
};

const isGenericPreviewHostname = (hostname: string): boolean => {
  const clean = normalizeClientHostname(hostname);
  return (
    !clean ||
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    clean === '0.0.0.0' ||
    clean.endsWith('.run.app') ||
    clean.endsWith('.web.app') ||
    clean.endsWith('.firebaseapp.com') ||
    clean.endsWith('.aistudio.google') ||
    clean.endsWith('.onrender.com')
  );
};

const cleanUrl = (url: string) => url.replace(/\/+$/, '');

/**
 * Generates the canonical public URL link for an institution.
 * Uses clean root URL when the browser is already on the institution's custom domain/subdomain,
 * otherwise falls back to hash-based multi-tenant preview URL (/#/inst/{id}).
 */
export const getInstitutionPublicUrl = (inst: {
  id: string;
  code?: string;
  domain?: string;
  subdomain?: string;
  custom_domains?: string[];
}): string => {
  if (typeof window === 'undefined') {
    return `/#/inst/${inst.id}`;
  }
  const currentBareHost = stripWwwClient(window.location.hostname);
  if (!isGenericPreviewHostname(currentBareHost)) {
    const instBareDomain = inst.domain ? stripWwwClient(inst.domain) : '';
    const hasCustomMatch =
      (instBareDomain && instBareDomain === currentBareHost) ||
      (Array.isArray(inst.custom_domains) &&
        inst.custom_domains.some((d) => stripWwwClient(d) === currentBareHost));
    const hasSubdomainMatch =
      inst.subdomain &&
      (currentBareHost === `${inst.subdomain.toLowerCase()}.${runtimePlatformBaseDomain}` ||
        currentBareHost === `${inst.subdomain.toLowerCase()}.cdhnms.com`);
    const hasRootDomainMatch = Boolean(
      runtimeRootDomainInstitutionId &&
        inst.id.toLowerCase() === runtimeRootDomainInstitutionId &&
        currentBareHost === runtimePlatformBaseDomain
    );

    if (hasCustomMatch || hasSubdomainMatch || hasRootDomainMatch) {
      return window.location.origin;
    }
  }
  const base = `${window.location.origin}${window.location.pathname}`.replace(/\/+$/, '');
  return `${cleanUrl(base)}/#/inst/${inst.id}`;
};

/**
 * Returns the domain/subdomain URL for the institution using configured base domain (no hardcoded domain lock).
 */
export const getInstitutionDomainUrl = (
  inst: { id: string; domain?: string; subdomain?: string },
  baseDomain?: string
): string => {
  if (inst.domain) {
    return `https://${stripWwwClient(inst.domain)}`;
  }
  if (
    runtimeRootDomainInstitutionId &&
    inst.id.toLowerCase() === runtimeRootDomainInstitutionId
  ) {
    return `https://${baseDomain || runtimePlatformBaseDomain}`;
  }
  if (inst.subdomain) {
    return `https://${inst.subdomain.toLowerCase()}.${baseDomain || runtimePlatformBaseDomain}`;
  }
  return getInstitutionPublicUrl(inst);
};

/**
 * Detects the institution identifier from the current hostname / subdomain.
 * Properly normalizes www. prefixes and ONLY extracts subdomains under the configured platform base domain
 * (preventing false-positive matches like treating "www" as a subdomain on custom domains).
 */
export const parseInstitutionIdentifierFromHostname = (
  institutions: Institution[] = []
): {
  identifier: string | null;
  hostname: string;
  subdomain: string | null;
  isDomainBound: boolean;
} => {
  if (typeof window === 'undefined') {
    return { identifier: null, hostname: '', subdomain: null, isDomainBound: false };
  }

  let hostname = normalizeClientHostname(window.location.hostname);
  let hasSimulationOverride = false;

  try {
    const searchParams = new URLSearchParams(window.location.search);
    const domainOverride =
      searchParams.get('domain') || searchParams.get('hostname') || searchParams.get('subdomain');
    if (domainOverride && domainOverride.trim()) {
      hostname = normalizeClientHostname(domainOverride);
      hasSimulationOverride = true;
    } else {
      const savedSimulated = sessionStorage.getItem('cdhnms_simulated_hostname');
      if (savedSimulated && savedSimulated.trim()) {
        hostname = normalizeClientHostname(savedSimulated);
        hasSimulationOverride = true;
      }
    }
  } catch {
    // Ignore storage errors
  }

  const isGenericHost = isGenericPreviewHostname(hostname);
  if (isGenericHost && !hasSimulationOverride) {
    return { identifier: null, hostname, subdomain: null, isDomainBound: false };
  }

  const bareHostname = stripWwwClient(hostname);

  // 1. Direct exact or bare (www-stripped) match against institution domain or custom_domains
  for (const inst of institutions) {
    if (inst.domain && stripWwwClient(inst.domain) === bareHostname) {
      return {
        identifier: inst.id,
        hostname,
        subdomain: inst.subdomain || null,
        isDomainBound: true,
      };
    }
    if (
      Array.isArray(inst.custom_domains) &&
      inst.custom_domains.some((d) => stripWwwClient(d) === bareHostname)
    ) {
      return {
        identifier: inst.id,
        hostname,
        subdomain: inst.subdomain || null,
        isDomainBound: true,
      };
    }
  }

  // 1.5. Configured bare platform root domain binding (e.g., cdhnm.top -> inst-001)
  if (runtimeRootDomainInstitutionId && bareHostname === runtimePlatformBaseDomain) {
    const matchedRootInst = institutions.find(
      (i) => i.id.toLowerCase() === runtimeRootDomainInstitutionId
    );
    return {
      identifier: matchedRootInst?.id || runtimeRootDomainInstitutionId,
      hostname,
      subdomain: matchedRootInst?.subdomain || null,
      isDomainBound: true,
    };
  }

  // 2. Subdomain match ONLY if hostname belongs to the platform base domain (or legacy cdhnms.com)
  const platformSuffix = bareHostname.endsWith(`.${runtimePlatformBaseDomain}`)
    ? `.${runtimePlatformBaseDomain}`
    : bareHostname.endsWith('.cdhnms.com')
      ? '.cdhnms.com'
      : null;

  if (platformSuffix) {
    const candidateSubdomain = bareHostname.slice(0, -platformSuffix.length);
    if (
      candidateSubdomain &&
      !candidateSubdomain.includes('.') &&
      !RESERVED_PLATFORM_SUBDOMAINS.has(candidateSubdomain)
    ) {
      for (const inst of institutions) {
        if (inst.subdomain && inst.subdomain.toLowerCase() === candidateSubdomain) {
          return {
            identifier: inst.id,
            hostname,
            subdomain: candidateSubdomain,
            isDomainBound: true,
          };
        }
        if (inst.id.toLowerCase() === candidateSubdomain) {
          return {
            identifier: inst.id,
            hostname,
            subdomain: candidateSubdomain,
            isDomainBound: true,
          };
        }
        if (inst.code && inst.code.toLowerCase() === candidateSubdomain) {
          return {
            identifier: inst.id,
            hostname,
            subdomain: candidateSubdomain,
            isDomainBound: true,
          };
        }
      }
      return {
        identifier: candidateSubdomain,
        hostname,
        subdomain: candidateSubdomain,
        isDomainBound: true,
      };
    }
  }

  // 3. Simulation override fallback when testing a bare slug like ?subdomain=duqma
  if (hasSimulationOverride && !bareHostname.includes('.')) {
    return {
      identifier: bareHostname,
      hostname,
      subdomain: bareHostname,
      isDomainBound: true,
    };
  }

  return { identifier: null, hostname, subdomain: null, isDomainBound: false };
};

/**
 * Parses the institution identifier (ID, code, or slug) from the current URL.
 * Checks hostname first, then query parameters, hash, and pathname.
 */
export const parseInstitutionIdentifierFromUrl = (
  institutions: Institution[] = []
): string | null => {
  if (typeof window === 'undefined') return null;

  // 1. First priority: Check Hostname / Subdomain (Domain-Driven Multi-Tenancy)
  const hostCheck = parseInstitutionIdentifierFromHostname(institutions);
  if (hostCheck.identifier) {
    const matched = resolveInstitutionFromIdentifier(institutions, hostCheck.identifier);
    if (matched) return matched.id;
  }

  // 2. Check Query Search Param (?inst=inst-002 or ?institution=... or ?code=...)
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const instParam =
      searchParams.get('inst') || searchParams.get('institution') || searchParams.get('code');
    if (instParam && instParam.trim()) {
      return instParam.trim();
    }
  } catch {
    // Ignore URL parse errors
  }

  // 3. Check Hash (e.g. #/inst/inst-002, #/site/inst-002, #/inst-002)
  const hash = window.location.hash || '';
  if (hash) {
    const cleanHash = hash.replace(/^#\/?/, '');
    const parts = cleanHash.split('/').filter(Boolean);

    if (
      parts.length >= 2 &&
      (parts[0] === 'inst' || parts[0] === 'site' || parts[0] === 'institution' || parts[0] === 'p')
    ) {
      return decodeURIComponent(parts[1].trim());
    }

    if (parts.length === 1 && (parts[0].startsWith('inst-') || parts[0].includes('-'))) {
      return decodeURIComponent(parts[0].trim());
    }
  }

  // 4. Check Pathname (e.g. /inst/inst-002 or /site/inst-002)
  const pathname = window.location.pathname || '';
  if (pathname) {
    const pathParts = pathname.split('/').filter(Boolean);
    if (
      pathParts.length >= 2 &&
      (pathParts[0] === 'inst' || pathParts[0] === 'site' || pathParts[0] === 'institution')
    ) {
      return decodeURIComponent(pathParts[1].trim());
    }
  }

  return null;
};

/**
 * Resolves an institution from the list of institutions by ID, code, subdomain, or domain (www-aware).
 */
export const resolveInstitutionFromIdentifier = (
  institutions: Institution[],
  identifier: string | null
): Institution | null => {
  if (!identifier || !institutions || institutions.length === 0) return null;

  const key = identifier.toLowerCase().trim();
  const bareKey = stripWwwClient(key);

  const matchById = institutions.find((i) => i.id.toLowerCase() === key);
  if (matchById) return matchById;

  const matchBySubdomain = institutions.find(
    (i) => i.subdomain && i.subdomain.toLowerCase() === key
  );
  if (matchBySubdomain) return matchBySubdomain;

  const matchByDomain = institutions.find(
    (i) => i.domain && stripWwwClient(i.domain) === bareKey
  );
  if (matchByDomain) return matchByDomain;

  const matchByCustomDomain = institutions.find(
    (i) =>
      Array.isArray(i.custom_domains) &&
      i.custom_domains.some((d) => stripWwwClient(d) === bareKey)
  );
  if (matchByCustomDomain) return matchByCustomDomain;

  const matchByCode = institutions.find((i) => i.code && i.code.toLowerCase() === key);
  if (matchByCode) return matchByCode;

  const cleanKey = key.replace(/[^a-z0-9]/g, '');
  const matchByCleanCode = institutions.find((i) => {
    const c = (i.code || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const idClean = i.id.toLowerCase().replace(/[^a-z0-9]/g, '');
    const subClean = (i.subdomain || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return c === cleanKey || idClean === cleanKey || subClean === cleanKey;
  });
  if (matchByCleanCode) return matchByCleanCode;

  const matchByEiin = institutions.find(
    (i) => i.eiin_or_reg_no && i.eiin_or_reg_no.toLowerCase() === key
  );
  if (matchByEiin) return matchByEiin;

  return null;
};

/**
 * Updates the browser URL hash on generic preview hosts, while keeping clean hashless URLs
 * on domain-bound custom domains and subdomains for true white-label UX.
 */
export const setInstitutionUrlHash = (institutionId: string, isDomainBound = false) => {
  if (typeof window === 'undefined') return;
  const hostIsCustom = !isGenericPreviewHostname(window.location.hostname);

  if (isDomainBound || hostIsCustom) {
    // Keep clean root URL without #/inst/... leakage on custom domains
    if (window.location.hash && /^#\/?(?:inst|site|institution)\//i.test(window.location.hash)) {
      const cleanPath = `${window.location.pathname || '/'}${window.location.search || ''}`;
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', cleanPath);
      }
    }
    return;
  }

  const targetHash = `#/inst/${institutionId}`;
  if (window.location.hash !== targetHash) {
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, '', targetHash);
    } else {
      window.location.hash = targetHash;
    }
  }
};
