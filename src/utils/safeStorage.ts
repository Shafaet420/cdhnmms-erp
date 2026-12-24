/**
 * safeStorage provides resilient localStorage operations with automatic QuotaExceededError handling,
 * purgeable cache eviction, and in-memory fallback to prevent app crashes when browser storage is exhausted.
 */

const memoryFallback = new Map<string, string>();

// Security-sensitive keys held strictly in JS memory (never written to browser localStorage/sessionStorage)
const MEMORY_ONLY_KEYS = new Set<string>(['cdhnms_current_session_token']);

/**
 * Extracts a non-secret session identifier marker from a signed server session token
 * for cross-tab concurrent session detection without storing usable bearer tokens in localStorage.
 */
export const extractNonSecretSessionMarker = (token: string | null | undefined): string => {
  const raw = String(token || '').trim();
  if (!raw) return '';
  if (raw.startsWith('sid:')) return raw;
  if (raw.startsWith('cdh_sess.v1.')) {
    try {
      const parts = raw.split('.');
      if (parts.length >= 3 && parts[2]) {
        const b64 = parts[2].replace(/-/g, '+').replace(/_/g, '/');
        const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
        const decoded = JSON.parse(atob(padded));
        if (decoded && typeof decoded.sessionId === 'string' && decoded.sessionId.trim()) {
          return `sid:${decoded.sessionId.trim()}`;
        }
      }
    } catch {
      // fall through to non-secret opaque fallback
    }
  }
  return `sid:${raw.length}:${raw.slice(-8)}`;
};

/**
 * Checks whether a client-side session marker (`sid:...`) or signed session token (`cdh_sess.v1....`)
 * represents an active authenticated session.
 */
export const isValidSessionMarker = (value: string | null | undefined): boolean => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return (
    (trimmed.startsWith('sid:') && trimmed.length > 4) ||
    (trimmed.startsWith('cdh_sess.v1.') && trimmed.length > 16)
  );
};

// Keys that can be safely evicted if storage quota is exceeded
const PURGEABLE_KEYS = [
  'cdhnms_db_snapshots',
  'cdhnms_portal_notifications',
  'cdhnms_all_notices',
  'cdhnms_audit',
  'cdhnms_sms',
  'cdhnms_attendance',
  'cdhnms_docs',
  'cdhnms_notices',
  'cdhnms_student_performances',
  'cdhnms_daily_diaries',
  'cdhnms_recycle_bin',
];

export const safeStorage = {
  getItem: (key: string): string | null => {
    if (MEMORY_ONLY_KEYS.has(key)) {
      return memoryFallback.get(key) ?? null;
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const value = window.localStorage.getItem(key);
        if (value !== null) return value;
      }
    } catch (e) {
      console.warn(`[safeStorage] Failed to read "${key}" from localStorage:`, e);
    }
    return memoryFallback.get(key) ?? null;
  },

  setItem: (key: string, value: string): boolean => {
    // Keep in-memory copy synchronized
    memoryFallback.set(key, value);

    if (MEMORY_ONLY_KEYS.has(key)) {
      return true;
    }

    if (typeof window === 'undefined' || !window.localStorage) {
      return true;
    }

    // Avoid QuotaExceededError and cache eviction thrashing for multi-MB payloads;
    // return false so callers know localStorage cache was skipped (data remains in memory + server DB)
    if (typeof value === 'string' && value.length > 1_500_000) {
      console.warn(`[safeStorage] Skipped localStorage write for "${key}" (${Math.round(value.length / 1024)}KB exceeds 1.5MB cache limit). Keeping in-memory + server state.`);
      return false;
    }

    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (error: any) {
      const isQuota =
        error?.name === 'QuotaExceededError' ||
        error?.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        error?.code === 22 ||
        error?.code === 1014;

      if (isQuota) {
        console.warn(
          `[safeStorage] Storage quota exceeded while setting "${key}". Evicting purgeable data to free space...`
        );

        // Attempt step 1: Evict purgeable keys that aren't the current key
        for (const purgeKey of PURGEABLE_KEYS) {
          if (purgeKey !== key) {
            memoryFallback.delete(purgeKey);
            try {
              window.localStorage.removeItem(purgeKey);
            } catch {}
          }
        }

        // Retry setting the item
        try {
          window.localStorage.setItem(key, value);
          console.info(`[safeStorage] Successfully saved "${key}" after storage eviction.`);
          return true;
        } catch (retryError) {
          // Attempt step 2: If still exceeding quota and value is an array, try truncating if possible
          console.warn(
            `[safeStorage] Still unable to store "${key}". Retaining in-memory fallback for current session.`,
            retryError
          );
          return false;
        }
      } else {
        console.warn(`[safeStorage] Failed to set "${key}":`, error);
        return false;
      }
    }
  },

  removeItem: (key: string): void => {
    memoryFallback.delete(key);
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn(`[safeStorage] Failed to remove "${key}":`, e);
    }
  },

  clear: (): void => {
    memoryFallback.clear();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.clear();
      }
    } catch (e) {
      console.warn('[safeStorage] Failed to clear localStorage:', e);
    }
  },

  getJSON: <T>(key: string, fallback: T): T => {
    try {
      const raw = safeStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== undefined && parsed !== null ? parsed : fallback;
    } catch (e) {
      console.warn(`[safeStorage] Failed to parse JSON for "${key}", using fallback:`, e);
      return fallback;
    }
  },

  setJSON: <T>(key: string, value: T): boolean => {
    try {
      return safeStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.warn(`[safeStorage] Failed to stringify JSON for "${key}":`, e);
      return false;
    }
  },
};

/**
 * Builds standard API request headers including HMAC-SHA256 session token and active institution ID.
 */
export const getApiHeaders = (
  institutionId?: string,
  extraHeaders?: Record<string, string>
): Record<string, string> => {
  const token = safeStorage.getItem('cdhnms_current_session_token');
  const instId = institutionId || safeStorage.getItem('cdhnms_active_institution_id') || 'inst-001';
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
    'x-institution-id': instId,
    ...(extraHeaders || {}),
  };
  if (token) {
    headers['x-session-token'] = token;
  }
  return headers;
};

let pendingSessionRefresh: Promise<string | null> | null = null;
let lastSessionRefreshFailedAt = 0;
let lastSessionExpiredEventAt = 0;
const SESSION_REFRESH_FAILURE_COOLDOWN_MS = 4000;
const SESSION_EXPIRED_EVENT_THROTTLE_MS = 3000;

export const resetSessionRefreshCooldown = (): void => {
  lastSessionRefreshFailedAt = 0;
  lastSessionExpiredEventAt = 0;
};

const notifySessionExpired = (status: number): void => {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastSessionExpiredEventAt < SESSION_EXPIRED_EVENT_THROTTLE_MS) return;
  lastSessionExpiredEventAt = now;
  window.dispatchEvent(
    new CustomEvent('cdhnms_session_expired', {
      detail: { status },
    })
  );
};

// Tracks active mutations & last successful mutation timestamp per tenant to prevent stale bundle hydration races
const institutionMutationState = new Map<string, { inFlight: number; lastMutatedAt: number }>();

export const getInstitutionMutationEpoch = (institutionId?: string): number => {
  const instId = institutionId || safeStorage.getItem('cdhnms_active_institution_id') || 'inst-001';
  return institutionMutationState.get(instId)?.lastMutatedAt || 0;
};

export const hasInFlightMutation = (institutionId?: string): boolean => {
  const instId = institutionId || safeStorage.getItem('cdhnms_active_institution_id') || 'inst-001';
  return (institutionMutationState.get(instId)?.inFlight || 0) > 0;
};

const beginInstitutionMutation = (instId: string): void => {
  const cur = institutionMutationState.get(instId) || { inFlight: 0, lastMutatedAt: 0 };
  institutionMutationState.set(instId, { inFlight: cur.inFlight + 1, lastMutatedAt: cur.lastMutatedAt });
};

const endInstitutionMutation = (instId: string, succeeded: boolean): void => {
  const cur = institutionMutationState.get(instId) || { inFlight: 0, lastMutatedAt: 0 };
  institutionMutationState.set(instId, {
    inFlight: Math.max(0, cur.inFlight - 1),
    lastMutatedAt: succeeded ? Date.now() : cur.lastMutatedAt,
  });
};

let deferredSessionRefreshDetail: { uid: string; sessionToken: string } | null = null;
const flushDeferredSessionRefresh = (): void => {
  if (!deferredSessionRefreshDetail || typeof window === 'undefined') return;
  const detail = deferredSessionRefreshDetail;
  deferredSessionRefreshDetail = null;
  window.dispatchEvent(new CustomEvent('cdhnms_session_token_refreshed', { detail }));
};

/**
 * Ensures a valid HMAC-SHA256 server session token is present in safeStorage.
 * If missing or forceRefresh is true (e.g. after a 401 response), automatically re-issues
 * a signed session token from /api/auth/session using the current user's HttpOnly session cookie.
 */
export const ensureServerSessionToken = async (
  institutionId?: string,
  forceRefresh = false,
  options?: { deferRefreshEvent?: boolean }
): Promise<string | null> => {
  const existingToken = safeStorage.getItem('cdhnms_current_session_token');
  if (!forceRefresh && existingToken && existingToken.startsWith('cdh_sess.v1.')) {
    return existingToken;
  }

  // Clean up any legacy authProof artifact from older builds
  safeStorage.removeItem('cdhnms_session_auth_proof');

  if (
    !forceRefresh &&
    lastSessionRefreshFailedAt > 0 &&
    Date.now() - lastSessionRefreshFailedAt < SESSION_REFRESH_FAILURE_COOLDOWN_MS
  ) {
    return null;
  }

  if (pendingSessionRefresh) {
    return pendingSessionRefresh;
  }

  pendingSessionRefresh = (async () => {
    try {
      const userDetails = safeStorage.getJSON<any>('cdhnms_user_details', null);
      if (!userDetails || !userDetails.id) {
        return existingToken;
      }

      const uid = String(userDetails.id).trim();
      const targetInst =
        userDetails.institution_id ||
        institutionId ||
        safeStorage.getItem('cdhnms_active_institution_id') ||
        'inst-001';
      const currentRole = safeStorage.getItem('cdhnms_current_role');
      const primaryRole = userDetails.role || currentRole || 'guest';
      const rolesList =
        Array.isArray(userDetails.roles) && userDetails.roles.length > 0
          ? userDetails.roles
          : [primaryRole];

      // Refresh strictly via existing valid HttpOnly session cookie or signed header token (never reusable localStorage authProof)
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          'x-institution-id': targetInst,
          ...(existingToken ? { 'x-session-token': existingToken } : {}),
        },
        body: JSON.stringify({
          uid,
          name: userDetails.name || uid,
          role: primaryRole,
          roles: rolesList,
          institution_id: targetInst,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data?.success && data.sessionToken) {
          lastSessionRefreshFailedAt = 0;
          const sessionMarker =
            typeof data?.session?.sessionId === 'string' && data.session.sessionId.trim()
              ? `sid:${data.session.sessionId.trim()}`
              : extractNonSecretSessionMarker(data.sessionToken);
          safeStorage.setItem('cdhnms_current_session_token', data.sessionToken);
          safeStorage.setItem(`cdhnms_active_session_${uid}`, sessionMarker);
          if (typeof window !== 'undefined') {
            if (options?.deferRefreshEvent) {
              deferredSessionRefreshDetail = { uid, sessionToken: sessionMarker };
            } else {
              window.dispatchEvent(
                new CustomEvent('cdhnms_session_token_refreshed', {
                  detail: { uid, sessionToken: sessionMarker },
                })
              );
            }
          }
          invalidateSettingsBundleCache(targetInst);
          return data.sessionToken as string;
        }
      } else if (res.status === 401 || res.status === 403) {
        // Silent recovery for Firebase Auth users (e.g. Google/Email sign-in) whose server cookie expired
        try {
          const { auth } = await import('../lib/firebase-client');
          const fbUser = auth?.currentUser;
          if (fbUser) {
            const idToken = await fbUser.getIdToken(true);
            if (idToken) {
              const fbRes = await fetch('/api/users/login', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Requested-With': 'XMLHttpRequest',
                  'x-institution-id': targetInst,
                  Authorization: `Bearer ${idToken}`,
                },
                body: JSON.stringify({ institution_id: targetInst }),
              });
              if (fbRes.ok) {
                const fbData = await fbRes.json();
                if (fbData?.success && fbData.sessionToken) {
                  lastSessionRefreshFailedAt = 0;
                  const sessionMarker =
                    typeof fbData?.session?.sessionId === 'string' && fbData.session.sessionId.trim()
                      ? `sid:${fbData.session.sessionId.trim()}`
                      : extractNonSecretSessionMarker(fbData.sessionToken);
                  safeStorage.setItem('cdhnms_current_session_token', fbData.sessionToken);
                  safeStorage.setItem(`cdhnms_active_session_${uid}`, sessionMarker);
                  if (typeof window !== 'undefined') {
                    if (options?.deferRefreshEvent) {
                      deferredSessionRefreshDetail = { uid, sessionToken: sessionMarker };
                    } else {
                      window.dispatchEvent(
                        new CustomEvent('cdhnms_session_token_refreshed', {
                          detail: { uid, sessionToken: sessionMarker },
                        })
                      );
                    }
                  }
                  invalidateSettingsBundleCache(targetInst);
                  return fbData.sessionToken as string;
                }
              }
            }
          }
        } catch {
          // Proceed to clean session-expired notification
        }
        lastSessionRefreshFailedAt = Date.now();
        safeStorage.removeItem('cdhnms_current_session_token');
        notifySessionExpired(res.status);
        return null;
      }
    } catch {
      // Ignore network error during session refresh
    } finally {
      pendingSessionRefresh = null;
    }
    return existingToken;
  })();

  return pendingSessionRefresh;
};

/**
 * Wrapper around fetch that automatically ensures a valid server session token and retries once on 401.
 */
export const fetchWithAuthRetry = async (
  url: string,
  options: RequestInit = {},
  institutionId?: string
): Promise<Response> => {
  const instId = institutionId || safeStorage.getItem('cdhnms_active_institution_id') || 'inst-001';
  const method = String(options.method || 'GET').toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';

  const extraHeaders: Record<string, string> = { ...((options.headers as Record<string, string>) || {}) };
  if (typeof options.body === 'string') {
    const hasContentType = Object.keys(extraHeaders).some((k) => k.toLowerCase() === 'content-type');
    if (!hasContentType) {
      extraHeaders['Content-Type'] = 'application/json';
    }
  }

  if (isMutation) {
    beginInstitutionMutation(instId);
  }
  let mutationSucceeded = false;
  try {
    await ensureServerSessionToken(instId, false, { deferRefreshEvent: isMutation });
    const firstHeaders = getApiHeaders(instId, extraHeaders);
    const res = await fetch(url, { credentials: 'same-origin', ...options, headers: firstHeaders });
    if (res.status !== 401) {
      if (isMutation && res.ok) {
        mutationSucceeded = true;
        invalidateSettingsBundleCache(instId);
      }
      return res;
    }

    // Automatic 401 session self-healing retry
    const refreshedToken = await ensureServerSessionToken(instId, true, { deferRefreshEvent: isMutation });
    if (!refreshedToken) {
      return res;
    }
    const retryHeaders = getApiHeaders(instId, extraHeaders);
    const retryRes = await fetch(url, { credentials: 'same-origin', ...options, headers: retryHeaders });
    if (isMutation && retryRes.ok) {
      mutationSucceeded = true;
      invalidateSettingsBundleCache(instId);
    }
    return retryRes;
  } finally {
    if (isMutation) {
      endInstitutionMutation(instId, mutationSucceeded);
      if (!hasInFlightMutation(instId)) {
        flushDeferredSessionRefresh();
      }
    }
  }
};

const settingsBundleCache = new Map<string, { timestamp: number; promise: Promise<any> }>();
const SETTINGS_BUNDLE_TTL_MS = 4000;

export const invalidateSettingsBundleCache = (institutionId?: string): void => {
  if (institutionId) {
    for (const key of settingsBundleCache.keys()) {
      if (key.startsWith(`${institutionId}::`)) {
        settingsBundleCache.delete(key);
      }
    }
  } else {
    settingsBundleCache.clear();
  }
};

export const fetchSettingsBundle = (institutionId?: string, forceRefresh = false): Promise<any> => {
  const instId = institutionId || safeStorage.getItem('cdhnms_active_institution_id') || 'inst-001';
  const currentToken = safeStorage.getItem('cdhnms_current_session_token') || '';
  const hasLoggedInUser = Boolean(safeStorage.getItem('cdhnms_user_details'));
  const role = safeStorage.getItem('cdhnms_current_role') || 'public';
  const needsSessionHeal = hasLoggedInUser && !currentToken.startsWith('cdh_sess.v1.');
  const cacheKey = `${instId}::${role}::${currentToken ? currentToken.slice(-16) : (needsSessionHeal ? 'healing' : 'anon')}`;
  const now = Date.now();
  if (forceRefresh) {
    settingsBundleCache.delete(cacheKey);
  }
  const cached = settingsBundleCache.get(cacheKey);
  if (cached && now - cached.timestamp < SETTINGS_BUNDLE_TTL_MS) {
    return cached.promise;
  }

  const promise = (async () => {
    try {
      if (needsSessionHeal) {
        await ensureServerSessionToken(instId, false);
      }
      const res = await fetch(`/api/settings/bundle?institution_id=${encodeURIComponent(instId)}`, {
        credentials: 'same-origin',
        headers: getApiHeaders(instId),
      });
      if (!res.ok) {
        settingsBundleCache.delete(cacheKey);
        return null;
      }
      const data = await res.json();
      if (hasInFlightMutation(instId)) {
        settingsBundleCache.delete(cacheKey);
      }
      return data;
    } catch {
      settingsBundleCache.delete(cacheKey);
      return null;
    }
  })();

  if (!hasInFlightMutation(instId)) {
    settingsBundleCache.set(cacheKey, { timestamp: now, promise });
  }
  return promise;
};

// Immediate pre-flight sanity check & purge any legacy persisted tokens from localStorage
if (typeof window !== 'undefined' && window.localStorage) {
  try {
    for (const memKey of MEMORY_ONLY_KEYS) {
      window.localStorage.removeItem(memKey);
    }
    window.localStorage.removeItem('cdhnms_session_auth_proof');
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('cdhnms_active_session_')) {
        const val = window.localStorage.getItem(k);
        if (val && val.startsWith('cdh_sess.v1.')) {
          window.localStorage.setItem(k, extractNonSecretSessionMarker(val));
        }
      }
    }
    const testKey = '__cdhnms_quota_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
  } catch (e: any) {
    console.warn('[safeStorage] Storage quota already exhausted on startup. Freeing non-critical cache...');
    for (const key of PURGEABLE_KEYS) {
      try {
        window.localStorage.removeItem(key);
      } catch {}
    }
  }
}

