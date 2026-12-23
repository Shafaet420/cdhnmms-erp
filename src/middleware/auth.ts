import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { adminAuth } from '../lib/firebase-admin.ts';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { extractTenantId, validateTenantAccess, resolveInstitutionStringId } from '../db/tenant.ts';
import { isSqlAvailable } from '../db/index.ts';
import { extractClientIp } from './security.ts';
import { evaluateTenantAccessPolicy } from '../server/tenantPolicyGuard.ts';
import { isAutoLogoutExemptRoles } from '../utils/deletePermissions.ts';
import {
  resolveServerSessionSecret,
  hashPasswordScrypt,
  isScryptHash,
  verifyServerPassword,
  extractSessionCookie,
  isSafeCookieMutationRequest,
  createSignedMediaQuery,
  verifySignedMediaQuery,
} from './authCrypto.ts';
import {
  type RegisteredCustomUserRecord,
  type PersistedActiveSessionRecord,
  loadPersistedCustomPasswordsSync,
  savePersistedCustomPasswordsAsync,
  loadPersistedCustomUsersRegistrySync,
  savePersistedCustomUsersRegistryAsync,
  loadPersistedRevokedSessionsSync,
  savePersistedRevokedSessionsAsync,
  loadPersistedRevokedBeforeSync,
  savePersistedRevokedBeforeAsync,
  loadPersistedDeletedAccountsSync,
  savePersistedDeletedAccountsAsync,
  savePersistedActiveSessionsToSqlAsync,
  hydrateAuthStoresFromSql,
  SEED_DEFAULT_PASSWORD_HASH,
  isDemoSeedLoginEnabled,
  SYSTEM_ACCOUNT_DIRECTORY,
  getSystemAccountAliases,
  ALLOWED_SYSTEM_ROLES,
  AUTHORIZED_SUPER_ADMIN_UIDS,
  DELETE_AUTHORITY_ROLES,
} from './authStores.ts';
import {
  hydrateCredentialVaultFromSql,
  setVaultCredentialAsync,
  setVaultCredentialSyncIfKeyReady,
  deleteVaultCredentials,
  isPhoneLikeIdentifier,
  saveCredentialVaultAsync,
} from './credentialVault.ts';

export {
  type RegisteredCustomUserRecord,
  SEED_DEFAULT_PASSWORD_HASH,
  AUTHORIZED_SUPER_ADMIN_UIDS,
  DELETE_AUTHORITY_ROLES,
};

// Server-only HMAC secret for signing session tokens (read from env or ephemeral CSPRNG; never written to disk)
const SERVER_SESSION_SECRET = resolveServerSessionSecret();

export interface AccountSelectionTokenPayload {
  tenantId: string;
  identifier: string;
  allowedKeys: string[];
  exp: number;
}

export function signAccountSelectionToken(
  tenantId: string,
  identifier: string,
  allowedKeys: string[],
  ttlMs = 120_000
): string {
  const payload: AccountSelectionTokenPayload = {
    tenantId: resolveInstitutionStringId(tenantId),
    identifier: String(identifier || '').trim(),
    allowedKeys: Array.from(new Set(allowedKeys.filter(Boolean))),
    exp: Date.now() + Math.max(30_000, Math.min(300_000, ttlMs)),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SERVER_SESSION_SECRET)
    .update(`acct_pick.v1.${encoded}`)
    .digest('hex');
  return `cdh_pick.v1.${encoded}.${sig}`;
}

export function verifyAccountSelectionToken(token?: string | null): AccountSelectionTokenPayload | null {
  if (!token || typeof token !== 'string' || !token.startsWith('cdh_pick.v1.')) return null;
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [, ver, encoded, sig] = parts;
  if (ver !== 'v1' || !encoded || !sig || !/^[a-f0-9]{64}$/i.test(sig)) return null;
  const expectedSig = crypto
    .createHmac('sha256', SERVER_SESSION_SECRET)
    .update(`acct_pick.v1.${encoded}`)
    .digest('hex');
  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expectedSig, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AccountSelectionTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now() || !Array.isArray(parsed.allowedKeys)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function signPerformanceMediaQuery(tenantId: string, fileName: string, ttlSeconds = 900): string {
  return createSignedMediaQuery(SERVER_SESSION_SECRET, tenantId, fileName, ttlSeconds);
}

export function verifyPerformanceMediaSignature(
  tenantId: string,
  fileName: string,
  exp: unknown,
  sig: unknown
): boolean {
  return verifySignedMediaQuery(SERVER_SESSION_SECRET, tenantId, fileName, exp, sig);
}

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (Admin/Principal/Staff)
const PORTAL_EXEMPT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (General Teacher / Student / Guardian)

export interface ServerSessionRecord {
  sessionId: string;
  uid: string;
  name: string;
  role: string;
  roles: string[];
  institution_id: string;
  is_super_admin: boolean;
  issuedAt: number;
  expiresAt: number;
}

// Server-side authoritative session store & persisted revocation/user maps
const serverSessionMap = new Map<string, PersistedActiveSessionRecord>();
const MAX_ACTIVE_SESSIONS = 10000;
const revokedSessionIds = loadPersistedRevokedSessionsSync();
const userRevokedBeforeMap = loadPersistedRevokedBeforeSync();
const serverCustomPasswordMap = loadPersistedCustomPasswordsSync();
const serverCustomUserRegistry = loadPersistedCustomUsersRegistrySync();
const deletedAccountIdentifiers = loadPersistedDeletedAccountsSync();

let authStoresHydratedFromSql = false;
let authStoresHydrationInFlight: Promise<void> | null = null;

function runAuthStoresHydration(): Promise<void> {
  if (authStoresHydratedFromSql) return Promise.resolve();
  if (authStoresHydrationInFlight) return authStoresHydrationInFlight;
  const sqlReadyAtStart = isSqlAvailable();
  authStoresHydrationInFlight = Promise.all([
    hydrateAuthStoresFromSql({
      customPasswords: serverCustomPasswordMap,
      customUsersRegistry: serverCustomUserRegistry,
      revokedSessions: revokedSessionIds,
      revokedBefore: userRevokedBeforeMap,
      deletedAccounts: deletedAccountIdentifiers,
      activeSessions: serverSessionMap,
    }),
    hydrateCredentialVaultFromSql().catch(() => false),
  ])
    .then(([ok, vaultOk]) => {
      if (ok && vaultOk !== false && sqlReadyAtStart) {
        authStoresHydratedFromSql = true;
      }
    })
    .finally(() => {
      authStoresHydrationInFlight = null;
    });
  return authStoresHydrationInFlight;
}

void runAuthStoresHydration();

export function ensureAuthStoresHydrated(): Promise<void> {
  if (authStoresHydratedFromSql) return Promise.resolve();
  if (!isSqlAvailable()) return authStoresHydrationInFlight || Promise.resolve();
  return runAuthStoresHydration();
}

function computeSessionTokenHash(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function toPublicSessionRecord(record: PersistedActiveSessionRecord): ServerSessionRecord {
  return {
    sessionId: record.sessionId,
    uid: record.uid,
    name: record.name,
    role: record.role,
    roles: Array.isArray(record.roles) ? [...record.roles] : [record.role],
    institution_id: record.institution_id,
    is_super_admin: Boolean(record.is_super_admin),
    issuedAt: record.issuedAt,
    expiresAt: record.expiresAt,
  };
}

/**
 * Immediately revokes all active server sessions belonging to a specific user ID or username
 * (triggered when a user's password is changed/reset or when a custom user is removed).
 * Also persists a revocation timestamp so tokens issued before this moment are rejected even after restarts.
 */
export function revokeUserSessions(uidOrUsername: string, institutionId?: string): void {
  const cleanTarget = String(uidOrUsername || '').trim();
  if (!cleanTarget) return;
  const lowerTarget = cleanTarget.toLowerCase();
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : null;
  const now = Date.now();

  if (scopedInst) {
    userRevokedBeforeMap.set(`${scopedInst}::${lowerTarget}`, now);
  } else {
    userRevokedBeforeMap.set(lowerTarget, now);
  }
  void savePersistedRevokedBeforeAsync(userRevokedBeforeMap);

  let revokedAny = false;
  for (const [sid, sess] of serverSessionMap.entries()) {
    const uidMatches = sess.uid === cleanTarget || sess.uid.toLowerCase() === lowerTarget;
    const instMatches = !scopedInst || resolveInstitutionStringId(sess.institution_id) === scopedInst;
    if (uidMatches && instMatches) {
      serverSessionMap.delete(sid);
      revokedSessionIds.set(sid, sess.expiresAt || now + SESSION_TTL_MS);
      revokedAny = true;
    }
  }
  if (revokedAny) {
    void savePersistedRevokedSessionsAsync(revokedSessionIds);
    void savePersistedActiveSessionsToSqlAsync(serverSessionMap);
  }
}

export function isAccountDeletedInTenant(identifier?: string | null, institutionId?: string): boolean {
  const clean = String(identifier || '').trim().toLowerCase();
  if (!clean) return false;
  if (isProtectedRootAccountId(clean)) return false;
  if (institutionId) {
    const scopedInst = resolveInstitutionStringId(institutionId);
    if (deletedAccountIdentifiers.has(`${scopedInst}::${clean}`)) return true;
  }
  return deletedAccountIdentifiers.has(clean);
}

function findCustomUserInTenant(
  identifier: string,
  institutionId?: string
): RegisteredCustomUserRecord | undefined {
  const clean = String(identifier || '').trim();
  if (!clean) return undefined;
  const lower = clean.toLowerCase();
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : null;

  if (scopedInst) {
    const direct =
      serverCustomUserRegistry.get(`${scopedInst}::${clean}`) ||
      serverCustomUserRegistry.get(`${scopedInst}::${lower}`);
    if (direct && resolveInstitutionStringId(direct.institution_id) === scopedInst) {
      return direct;
    }
  }

  return Array.from(serverCustomUserRegistry.values()).find((u) => {
    if (scopedInst && resolveInstitutionStringId(u.institution_id) !== scopedInst) {
      return false;
    }
    return (
      u.id === clean ||
      u.id.toLowerCase() === lower ||
      u.username?.toLowerCase() === lower ||
      u.email?.toLowerCase() === lower ||
      u.mobile === clean
    );
  });
}

export function clearServerUserPasswordHash(uidOrUsername: string, institutionId?: string): void {
  const cleanKey = String(uidOrUsername || '').trim();
  if (!cleanKey) return;
  const lowerKey = cleanKey.toLowerCase();
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : null;
  let removed = false;
  for (const existingKey of Array.from(serverCustomPasswordMap.keys())) {
    const existingLower = existingKey.toLowerCase();
    if (scopedInst) {
      if (existingLower === `${scopedInst.toLowerCase()}::${lowerKey}`) {
        serverCustomPasswordMap.delete(existingKey);
        removed = true;
      }
    } else if (existingKey === cleanKey || existingLower === lowerKey) {
      serverCustomPasswordMap.delete(existingKey);
      removed = true;
    }
  }
  if (removed) {
    void savePersistedCustomPasswordsAsync(serverCustomPasswordMap);
  }
}

export function hasServerUserPasswordHash(uidOrUsername: string, institutionId?: string): boolean {
  const cleanKey = String(uidOrUsername || '').trim();
  if (!cleanKey) return false;
  const lowerKey = cleanKey.toLowerCase();
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : null;
  if (scopedInst) {
    return (
      serverCustomPasswordMap.has(`${scopedInst}::${cleanKey}`) ||
      serverCustomPasswordMap.has(`${scopedInst}::${lowerKey}`)
    );
  }
  return serverCustomPasswordMap.has(cleanKey) || serverCustomPasswordMap.has(lowerKey);
}

export function getServerCustomUsersForTenant(institutionId: string): RegisteredCustomUserRecord[] {
  const cleanInst = resolveInstitutionStringId(institutionId);
  const seen = new Set<string>();
  const out: RegisteredCustomUserRecord[] = [];
  for (const rec of serverCustomUserRegistry.values()) {
    if (!rec || resolveInstitutionStringId(rec.institution_id) !== cleanInst) continue;
    const dedupeKey = rec.id.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    out.push(rec);
  }
  return out;
}

export function hasNonPhonePasswordHash(
  identifiers: Array<string | undefined | null>,
  institutionId: string
): boolean {
  const cleanInst = resolveInstitutionStringId(institutionId);
  for (const rawId of identifiers) {
    const cleanId = String(rawId || '').trim();
    if (!cleanId || isPhoneLikeIdentifier(cleanId)) continue;
    if (
      serverCustomPasswordMap.has(`${cleanInst}::${cleanId}`) ||
      serverCustomPasswordMap.has(`${cleanInst}::${cleanId.toLowerCase()}`)
    ) {
      return true;
    }
  }
  return false;
}

export async function provisionAccountPinBatchEntry(params: {
  institutionId: string;
  identifiers: Array<string | undefined | null>;
  plainPin: string;
}): Promise<boolean> {
  const cleanInst = resolveInstitutionStringId(params.institutionId);
  const cleanPin = String(params.plainPin || '').trim();
  if (!cleanPin) return false;
  const nonPhoneIds = Array.from(
    new Set(
      params.identifiers
        .map((id) => String(id || '').trim())
        .filter((id) => Boolean(id) && !isPhoneLikeIdentifier(id) && !isProtectedRootAccountId(id))
    )
  );
  if (nonPhoneIds.length === 0) return false;
  const scryptDigest = hashPasswordScrypt(cleanPin);
  for (const alias of nonPhoneIds) {
    serverCustomPasswordMap.set(`${cleanInst}::${alias}`, scryptDigest);
    serverCustomPasswordMap.set(`${cleanInst}::${alias.toLowerCase()}`, scryptDigest);
  }
  await setVaultCredentialAsync({
    institutionId: cleanInst,
    identifiers: nonPhoneIds,
    plainPassword: cleanPin,
    skipPersist: true,
  });
  return true;
}

export async function flushAuthPasswordAndVaultStoresAsync(): Promise<void> {
  await Promise.all([
    savePersistedCustomPasswordsAsync(serverCustomPasswordMap),
    saveCredentialVaultAsync(),
  ]);
}

export function revokeAccountAccess(
  identifiers: Array<string | undefined | null>,
  institutionId?: string
): void {
  const uniqueIds = Array.from(
    new Set(
      identifiers
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : undefined;
  for (const id of uniqueIds) {
    revokeUserSessions(id, scopedInst);
    if (!isPhoneLikeIdentifier(id)) {
      clearServerUserPasswordHash(id, scopedInst);
    }
  }
  if (scopedInst) {
    deleteVaultCredentials(scopedInst, uniqueIds);
  }
}

export function blockAccountLoginIdentifiers(
  identifiers: Array<string | undefined | null>,
  institutionId?: string
): void {
  const uniqueIds = Array.from(
    new Set(
      identifiers
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  );
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : undefined;
  revokeAccountAccess(uniqueIds, scopedInst);
  let changed = false;
  for (const ident of uniqueIds) {
    const lower = ident.toLowerCase();
    // Never block shared mobile numbers globally — entity login_disabled / unique ID blocks only the targeted account
    if (isPhoneLikeIdentifier(ident)) continue;
    if (!AUTHORIZED_SUPER_ADMIN_UIDS.has(ident) && !AUTHORIZED_SUPER_ADMIN_UIDS.has(lower)) {
      const storageKey = scopedInst ? `${scopedInst}::${lower}` : lower;
      if (!deletedAccountIdentifiers.has(storageKey)) {
        deletedAccountIdentifiers.add(storageKey);
        changed = true;
      }
    }
  }
  if (changed) {
    void savePersistedDeletedAccountsAsync(deletedAccountIdentifiers);
  }
}

export function restoreAccountAccess(
  identifiers: Array<string | undefined | null>,
  institutionId?: string
): void {
  const uniqueIds = Array.from(
    new Set(
      identifiers
        .map((id) => String(id || '').trim().toLowerCase())
        .filter(Boolean)
    )
  );
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : undefined;
  let changed = false;
  for (const lower of uniqueIds) {
    if (scopedInst) {
      if (deletedAccountIdentifiers.delete(`${scopedInst}::${lower}`)) {
        changed = true;
      }
    } else if (deletedAccountIdentifiers.delete(lower)) {
      changed = true;
    }
  }
  if (changed) {
    void savePersistedDeletedAccountsAsync(deletedAccountIdentifiers);
  }
}

export function setServerUserPasswordHash(
  uid: string,
  passOrHash: string,
  institutionId?: string,
  extraAliases: Array<string | undefined | null> = []
): void {
  const cleanUid = String(uid || '').trim();
  const cleanPass = String(passOrHash || '').trim();
  if (!cleanUid || !cleanPass) return;
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : null;
  const rawWithoutPrefix = cleanPass.replace(/^sha256\$/, '');
  const digest = isScryptHash(cleanPass)
    ? cleanPass
    : /^[a-f0-9]{64}$/i.test(rawWithoutPrefix)
    ? rawWithoutPrefix.toLowerCase()
    : hashPasswordScrypt(cleanPass);

  const isRootTarget = isProtectedRootAccountId(cleanUid);
  const sysEntry = SYSTEM_ACCOUNT_DIRECTORY[cleanUid] || SYSTEM_ACCOUNT_DIRECTORY[cleanUid.toLowerCase()];
  const effectiveInst = scopedInst || (sysEntry ? resolveInstitutionStringId(sysEntry.institution_id) : null);

  const linkedAliases = new Set<string>([cleanUid]);
  if (isRootTarget) {
    for (const rootAlias of AUTHORIZED_SUPER_ADMIN_UIDS) {
      linkedAliases.add(rootAlias);
    }
  }
  if (sysEntry) {
    linkedAliases.add(sysEntry.canonicalId);
    for (const sysAlias of getSystemAccountAliases(cleanUid)) {
      linkedAliases.add(sysAlias);
    }
  }

  const customMatch = findCustomUserInTenant(cleanUid, effectiveInst || undefined);
  const matchInst = effectiveInst || (customMatch ? resolveInstitutionStringId(customMatch.institution_id) : null);
  if (customMatch) {
    if (customMatch.id) linkedAliases.add(customMatch.id);
    if (customMatch.username) linkedAliases.add(customMatch.username);
    if (customMatch.email) linkedAliases.add(customMatch.email);
    if (customMatch.mobile) linkedAliases.add(customMatch.mobile);
  }
  for (const extra of extraAliases) {
    const cleanExtra = String(extra || '').trim();
    if (cleanExtra && (!isProtectedRootAccountId(cleanExtra) || isRootTarget)) {
      linkedAliases.add(cleanExtra);
    }
  }

  const isPlainPasswordInput =
    !isScryptHash(cleanPass) && !/^[a-f0-9]{64}$/i.test(rawWithoutPrefix);
  const nonPhoneAliases: string[] = [];

  for (const alias of linkedAliases) {
    const lowerAlias = alias.toLowerCase();
    // Never store password hashes under shared phone numbers (prevents Teacher/Guardian collisions)
    if (!isRootTarget && isPhoneLikeIdentifier(alias)) {
      continue;
    }
    nonPhoneAliases.push(alias);
    if (isRootTarget && isProtectedRootAccountId(alias)) {
      serverCustomPasswordMap.set(alias, digest);
      serverCustomPasswordMap.set(lowerAlias, digest);
      revokeUserSessions(alias);
    } else if (matchInst) {
      serverCustomPasswordMap.set(`${matchInst}::${alias}`, digest);
      serverCustomPasswordMap.set(`${matchInst}::${lowerAlias}`, digest);
      revokeUserSessions(alias, matchInst);
    } else {
      serverCustomPasswordMap.set(alias, digest);
      serverCustomPasswordMap.set(lowerAlias, digest);
      revokeUserSessions(alias);
    }
  }

  void savePersistedCustomPasswordsAsync(serverCustomPasswordMap);
  if (!isRootTarget && matchInst && isPlainPasswordInput && nonPhoneAliases.length > 0) {
    setVaultCredentialSyncIfKeyReady({
      institutionId: matchInst,
      identifiers: nonPhoneAliases,
      plainPassword: cleanPass,
    });
  }
}

export async function setServerUserPasswordWithVaultAsync(params: {
  uid: string;
  passOrHash: string;
  plainPassword?: string;
  institutionId?: string;
  extraAliases?: Array<string | undefined | null>;
  isUserChanged?: boolean;
}): Promise<void> {
  const cleanUid = String(params.uid || '').trim();
  const cleanPass = String(params.plainPassword || params.passOrHash || '').trim();
  if (!cleanUid || !cleanPass) return;

  setServerUserPasswordHash(cleanUid, cleanPass, params.institutionId, params.extraAliases || []);

  const isRootTarget = isProtectedRootAccountId(cleanUid);
  const scopedInst = params.institutionId ? resolveInstitutionStringId(params.institutionId) : null;
  if (!isRootTarget && scopedInst && params.plainPassword && params.plainPassword.trim()) {
    const sysEntry = SYSTEM_ACCOUNT_DIRECTORY[cleanUid] || SYSTEM_ACCOUNT_DIRECTORY[cleanUid.toLowerCase()];
    const allIds = [
      cleanUid,
      ...(sysEntry ? [sysEntry.canonicalId, ...getSystemAccountAliases(cleanUid)] : []),
      ...(params.extraAliases || []),
    ];
    await setVaultCredentialAsync({
      institutionId: scopedInst,
      identifiers: allIds,
      plainPassword: params.plainPassword.trim(),
      isUserChanged: params.isUserChanged,
    });
  }
  await savePersistedCustomPasswordsAsync(serverCustomPasswordMap);
}

export function registerServerCustomUser(record: {
  id: string;
  name?: string;
  username?: string;
  email?: string;
  mobile?: string;
  status?: string;
  role: string;
  roles?: string[];
  institution_id: string;
}): void {
  const cleanId = String(record.id || '').trim();
  const cleanRole = String(record.role || '').trim();
  if (!cleanId || !cleanRole || !ALLOWED_SYSTEM_ROLES.has(cleanRole)) return;
  const cleanInst = resolveInstitutionStringId(record.institution_id || 'inst-001');
  const cleanRoles = Array.isArray(record.roles) && record.roles.length > 0
    ? record.roles.map(r => String(r).trim()).filter(r => ALLOWED_SYSTEM_ROLES.has(r))
    : [cleanRole];
  const prev = serverCustomUserRegistry.get(`${cleanInst}::${cleanId}`);

  const entry: RegisteredCustomUserRecord = {
    id: cleanId,
    name: record.name ? String(record.name).trim() : prev?.name,
    username: record.username ? String(record.username).trim() : prev?.username,
    email: record.email !== undefined ? String(record.email).trim() : prev?.email,
    mobile: record.mobile !== undefined ? String(record.mobile).trim() : prev?.mobile,
    status: record.status ? String(record.status).trim().toLowerCase() : prev?.status || 'active',
    role: cleanRole,
    roles: cleanRoles.length > 0 ? cleanRoles : [cleanRole],
    institution_id: cleanInst,
  };

  serverCustomUserRegistry.set(`${cleanInst}::${cleanId}`, entry);
  if (entry.username) {
    serverCustomUserRegistry.set(`${cleanInst}::${entry.username.toLowerCase()}`, entry);
  }
  // If this account was previously soft-deleted in this tenant, restore its login eligibility
  let restoredDeleted = false;
  [entry.id, entry.username, entry.email, entry.mobile].forEach((ident) => {
    const clean = String(ident || '').trim().toLowerCase();
    if (clean && deletedAccountIdentifiers.delete(`${cleanInst}::${clean}`)) {
      restoredDeleted = true;
    }
  });
  if (restoredDeleted) {
    void savePersistedDeletedAccountsAsync(deletedAccountIdentifiers);
  }
  void savePersistedCustomUsersRegistryAsync(serverCustomUserRegistry);
}

export function removeServerCustomUser(
  uidOrUsername: string,
  extraIdentifiers: Array<string | undefined | null> = [],
  institutionId?: string
): void {
  const cleanKey = String(uidOrUsername || '').trim();
  if (!cleanKey) return;
  const scopedInst = institutionId ? resolveInstitutionStringId(institutionId) : undefined;
  const existing = findCustomUserInTenant(cleanKey, scopedInst);
  const effectiveInst = scopedInst || (existing ? resolveInstitutionStringId(existing.institution_id) : undefined);

  const allIdentifiers = [
    cleanKey,
    existing?.id,
    existing?.username,
    existing?.email,
    existing?.mobile,
    ...extraIdentifiers,
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);

  if (effectiveInst) {
    serverCustomUserRegistry.delete(`${effectiveInst}::${cleanKey}`);
    serverCustomUserRegistry.delete(`${effectiveInst}::${cleanKey.toLowerCase()}`);
    if (existing?.username) {
      serverCustomUserRegistry.delete(`${effectiveInst}::${existing.username}`);
      serverCustomUserRegistry.delete(`${effectiveInst}::${existing.username.toLowerCase()}`);
    }
    if (existing?.id) {
      serverCustomUserRegistry.delete(`${effectiveInst}::${existing.id}`);
    }
  } else {
    serverCustomUserRegistry.delete(cleanKey);
    if (existing?.username) serverCustomUserRegistry.delete(existing.username);
    if (existing?.id) serverCustomUserRegistry.delete(existing.id);
  }

  blockAccountLoginIdentifiers(allIdentifiers, effectiveInst);
  void savePersistedCustomUsersRegistryAsync(serverCustomUserRegistry);
}

export function isProtectedRootAccountId(identifier?: string | null): boolean {
  const clean = String(identifier || '').trim();
  if (!clean) return false;
  return AUTHORIZED_SUPER_ADMIN_UIDS.has(clean) || AUTHORIZED_SUPER_ADMIN_UIDS.has(clean.toLowerCase());
}

export function hasDeleteAuthoritySession(user?: AuthRequest['user']): boolean {
  if (!user) return false;
  const role = String(user.role || '').trim();
  const roles: string[] =
    Array.isArray((user as any).roles) && (user as any).roles.length > 0
      ? (user as any).roles.map((r: any) => String(r).trim())
      : role
      ? [role]
      : [];
  if (user.is_super_admin || role === 'super_admin' || roles.includes('super_admin')) {
    return true;
  }
  return roles.some((r) => DELETE_AUTHORITY_ROLES.includes(r));
}

/**
 * Strips login_disabled mutations from profile PUT payloads when caller does NOT hold
 * strict 3-role deletion authority (super_admin, institution_admin, principal),
 * preventing non-authorized staff from revoking or re-enabling portal login access.
 */
export function sanitizeRestrictedProfileUpdateBody(req: AuthRequest, rawBody: any): any {
  if (!rawBody || typeof rawBody !== 'object' || hasDeleteAuthoritySession(req.user)) {
    return rawBody;
  }
  const copy = { ...rawBody };
  delete copy.login_disabled;
  if (copy.metaPayload && typeof copy.metaPayload === 'object') {
    const metaCopy = { ...copy.metaPayload };
    delete metaCopy.login_disabled;
    copy.metaPayload = metaCopy;
  }
  return copy;
}

export const INSTITUTION_ADMIN_ROLES = [
  'super_admin',
  'institution_admin',
  'principal',
  'vice_principal',
  'madrasa_admin',
  'nurani_admin',
  'hifz_admin',
  'school_admin',
  'cadet_admin',
  'coaching_admin',
  'branch_admin',
];

export const STAFF_MANAGEMENT_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'office_staff',
  'admission_officer',
];

export const ACADEMIC_WRITE_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'teacher',
  'exam_controller',
  'office_staff',
  'admission_officer',
  'librarian',
  'hostel_super',
];

export const FINANCE_WRITE_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'accountant',
  'office_staff',
];

export const CMS_WRITE_ROLES = [
  ...INSTITUTION_ADMIN_ROLES,
  'office_staff',
];

/**
 * Resolves a verified Firebase DecodedIdToken against authoritative server accounts
 * so unverified Firebase users never receive automatic 'institution_admin' or 'super_admin' roles.
 */
export function resolveFirebaseUserAuthority(
  decoded: DecodedIdToken,
  fallbackTenantId: string = 'inst-001'
): { role: string; roles: string[]; institution_id: string; is_super_admin: boolean } | null {
  const uid = String(decoded.uid || '').trim();
  const email = String(decoded.email || '').trim().toLowerCase();
  const isEmailVerified = Boolean(decoded.email_verified);

  // 1. Explicit Firebase custom claim set via Admin SDK
  const claimRole = String((decoded as any).role || '').trim();
  if (claimRole && ALLOWED_SYSTEM_ROLES.has(claimRole)) {
    const isSuper = claimRole === 'super_admin' || Boolean((decoded as any).is_super_admin);
    const claimInst = resolveInstitutionStringId((decoded as any).institution_id || fallbackTenantId);
    return {
      role: claimRole,
      roles: [claimRole],
      institution_id: claimInst,
      is_super_admin: isSuper,
    };
  }

  // 2. Authorized Super Admin UID or Verified Email
  if (AUTHORIZED_SUPER_ADMIN_UIDS.has(uid) || (isEmailVerified && email && AUTHORIZED_SUPER_ADMIN_UIDS.has(email))) {
    return {
      role: 'super_admin',
      roles: ['super_admin'],
      institution_id: resolveInstitutionStringId(fallbackTenantId),
      is_super_admin: true,
    };
  }

  // Block soft-deleted or login-revoked accounts in this tenant from re-authenticating via Firebase ID token
  const cleanFallbackInst = resolveInstitutionStringId(fallbackTenantId);
  if (
    isAccountDeletedInTenant(uid, cleanFallbackInst) ||
    (email && isAccountDeletedInTenant(email, cleanFallbackInst))
  ) {
    return null;
  }

  // 3. System Account Directory match (email matching requires email_verified === true)
  const sysMatch =
    SYSTEM_ACCOUNT_DIRECTORY[uid] ||
    SYSTEM_ACCOUNT_DIRECTORY[uid.toLowerCase()] ||
    (isEmailVerified && email ? SYSTEM_ACCOUNT_DIRECTORY[email] : undefined);
  if (sysMatch) {
    if (isAccountDeletedInTenant(sysMatch.canonicalId, sysMatch.institution_id)) {
      return null;
    }
    return {
      role: sysMatch.role,
      roles: [sysMatch.role],
      institution_id: sysMatch.institution_id,
      is_super_admin: sysMatch.role === 'super_admin',
    };
  }

  // 4. Registered Custom User match (tenant-scoped first, email matching requires email_verified === true)
  const customMatch =
    findCustomUserInTenant(uid, cleanFallbackInst) ||
    (isEmailVerified && email ? findCustomUserInTenant(email, cleanFallbackInst) : undefined) ||
    (isEmailVerified && email ? findCustomUserInTenant(email) : undefined);
  if (customMatch) {
    if (
      isAccountDeletedInTenant(customMatch.id, customMatch.institution_id) ||
      (customMatch.email && isAccountDeletedInTenant(customMatch.email, customMatch.institution_id))
    ) {
      return null;
    }
    return {
      role: customMatch.role,
      roles: customMatch.roles,
      institution_id: customMatch.institution_id,
      is_super_admin: customMatch.role === 'super_admin',
    };
  }

  return null;
}

// Periodic cleanup of expired sessions and expired revoked session IDs
setInterval(() => {
  const now = Date.now();
  let sessionsChanged = false;
  for (const [sid, record] of serverSessionMap.entries()) {
    if (record.expiresAt <= now) {
      serverSessionMap.delete(sid);
      sessionsChanged = true;
    }
  }
  if (sessionsChanged) {
    void savePersistedActiveSessionsToSqlAsync(serverSessionMap);
  }
  let revokedChanged = false;
  for (const [sid, exp] of revokedSessionIds.entries()) {
    if (exp <= now) {
      revokedSessionIds.delete(sid);
      revokedChanged = true;
    }
  }
  if (revokedChanged) {
    void savePersistedRevokedSessionsAsync(revokedSessionIds);
  }
}, 15 * 60 * 1000).unref?.();

/**
 * Validates that a session request has a legitimate UID in an authoritative server store,
 * valid system role(s), verified credentials/authProof, and does not attempt unauthorized
 * super_admin, cross-role, or cross-tenant privilege escalation.
 */
export function validateSessionEligibility(params: {
  uid?: string;
  role?: string;
  roles?: string[];
  institution_id?: string;
  knownRecordRole?: string | null;
  knownRecordRoles?: string[];
  knownSecrets?: string[];
  knownAliases?: string[];
  password?: string;
  passwordHash?: string;
  authProof?: string;
  existingSessionToken?: string;
}): {
  valid: boolean;
  status?: number;
  error?: string;
  cleanRole: string;
  cleanRoles: string[];
  isAutoLogoutExemptSession?: boolean;
} {
  const cleanUid = String(params.uid || '').trim();
  const cleanRole = String(params.role || '').trim();
  const cleanInst = resolveInstitutionStringId(params.institution_id || 'inst-001');
  if (!cleanUid || !cleanRole) {
    return { valid: false, status: 400, error: 'uid and role are required', cleanRole: '', cleanRoles: [] };
  }

  if (!ALLOWED_SYSTEM_ROLES.has(cleanRole)) {
    return { valid: false, status: 400, error: `Invalid system role: ${cleanRole}`, cleanRole: '', cleanRoles: [] };
  }

  const rawRoles = Array.isArray(params.roles) && params.roles.length > 0 ? params.roles.map(r => String(r).trim()) : [cleanRole];
  const cleanRoles = rawRoles.filter(r => ALLOWED_SYSTEM_ROLES.has(r));
  if (cleanRoles.length === 0) {
    return { valid: false, status: 400, error: 'No valid roles specified', cleanRole: '', cleanRoles: [] };
  }

  // Fast-path: if the caller already holds a cryptographically verified, unrevoked server session
  // for this exact UID, role, and tenant (including Firebase Auth super_admin UIDs), allow seamless refresh
  // strictly preserving the server-signed roles without permitting any privilege escalation.
  const verifiedExisting = verifyServerSessionToken(params.existingSessionToken);
  if (
    verifiedExisting &&
    verifiedExisting.uid === cleanUid &&
    verifiedExisting.role === cleanRole &&
    (verifiedExisting.is_super_admin ||
      resolveInstitutionStringId(verifiedExisting.institution_id) === cleanInst) &&
    !isAccountDeletedInTenant(cleanUid, cleanInst)
  ) {
    const grantedRolesSet = new Set<string>([
      verifiedExisting.role,
      ...(Array.isArray(verifiedExisting.roles) ? verifiedExisting.roles : []),
    ]);
    const allRequestedHeld = cleanRoles.every((r) => grantedRolesSet.has(r));
    if (allRequestedHeld || verifiedExisting.is_super_admin) {
      const preservedRoles = Array.from(grantedRolesSet).filter((r) => ALLOWED_SYSTEM_ROLES.has(r));
      const isExemptExisting =
        !verifiedExisting.is_super_admin &&
        !isProtectedRootAccountId(cleanUid) &&
        !cleanUid.toLowerCase().startsWith('usr-admin-') &&
        isAutoLogoutExemptRoles([verifiedExisting.role, ...preservedRoles]);
      return {
        valid: true,
        cleanRole: verifiedExisting.role,
        cleanRoles: preservedRoles.length > 0 ? preservedRoles : [verifiedExisting.role],
        isAutoLogoutExemptSession: isExemptExisting,
      };
    }
  }

  const requestsSuperAdmin = cleanRole === 'super_admin' || cleanRoles.includes('super_admin');
  if (requestsSuperAdmin && !AUTHORIZED_SUPER_ADMIN_UIDS.has(cleanUid)) {
    return {
      valid: false,
      status: 403,
      error: 'Forbidden: Unauthorized super_admin role claim rejected by server',
      cleanRole: '',
      cleanRoles: [],
    };
  }

  const sysEntry = SYSTEM_ACCOUNT_DIRECTORY[cleanUid] || SYSTEM_ACCOUNT_DIRECTORY[cleanUid.toLowerCase()];
  const customUserEntry = findCustomUserInTenant(cleanUid, cleanInst);
  const allLinkedAccountAliases = new Set<string>([cleanUid]);
  if (sysEntry) {
    allLinkedAccountAliases.add(sysEntry.canonicalId);
    getSystemAccountAliases(cleanUid).forEach((a) => allLinkedAccountAliases.add(a));
  }
  if (customUserEntry) {
    if (customUserEntry.id) allLinkedAccountAliases.add(customUserEntry.id);
    if (customUserEntry.username) allLinkedAccountAliases.add(customUserEntry.username);
    if (customUserEntry.email) allLinkedAccountAliases.add(customUserEntry.email);
    if (customUserEntry.mobile) allLinkedAccountAliases.add(customUserEntry.mobile);
  }
  if (Array.isArray(params.knownAliases)) {
    params.knownAliases.forEach((a) => {
      const cleanAlias = String(a || '').trim();
      if (cleanAlias) allLinkedAccountAliases.add(cleanAlias);
    });
  }

  const isDeletedAccount = Array.from(allLinkedAccountAliases).some((alias) =>
    isAccountDeletedInTenant(alias, cleanInst)
  );
  if (isDeletedAccount && !isProtectedRootAccountId(cleanUid)) {
    return {
      valid: false,
      status: 403,
      error: 'Forbidden: এই অ্যাকাউন্টটি ডিলিট বা বাতিল করা হয়েছে।',
      cleanRole: '',
      cleanRoles: [],
    };
  }
  const authoritativeRole = params.knownRecordRole || sysEntry?.role || customUserEntry?.role || null;
  const authoritativeInst = sysEntry?.institution_id || customUserEntry?.institution_id || null;

  // Reject unverified/unknown UIDs that do not exist in any authoritative server directory or tenant DB
  if (!authoritativeRole) {
    return {
      valid: false,
      status: 401,
      error: 'Unauthorized: Account does not exist in authoritative server directory',
      cleanRole: '',
      cleanRoles: [],
    };
  }

  // Enforce tenant boundary for non-super-admin system/custom accounts
  if (
    authoritativeInst &&
    authoritativeRole !== 'super_admin' &&
    resolveInstitutionStringId(authoritativeInst) !== cleanInst
  ) {
    return {
      valid: false,
      status: 403,
      error: 'Forbidden: Account does not belong to the requested institution',
      cleanRole: '',
      cleanRoles: [],
    };
  }

  // Validate EVERY role in requested cleanRoles[] against authoritative server permissions (prevents roles[] privilege escalation)
  const rolesToValidate = Array.from(new Set([cleanRole, ...cleanRoles]));
  const isAuthoritativeAdmin =
    authoritativeRole === 'super_admin' ||
    INSTITUTION_ADMIN_ROLES.includes(authoritativeRole);

  const dbAssignedRolesSet = new Set<string>(
    (Array.isArray(params.knownRecordRoles) ? params.knownRecordRoles : [])
      .map((r) => String(r || '').trim())
      .filter((r) => ALLOWED_SYSTEM_ROLES.has(r) && r !== 'super_admin')
  );

  for (const r of rolesToValidate) {
    if (r === 'super_admin' && !AUTHORIZED_SUPER_ADMIN_UIDS.has(cleanUid)) {
      return {
        valid: false,
        status: 403,
        error: 'Forbidden: Unauthorized super_admin role claim rejected by server',
        cleanRole: '',
        cleanRoles: [],
      };
    }

    if (
      (authoritativeRole === 'student' || authoritativeRole === 'guardian') &&
      r !== 'student' &&
      r !== 'guardian'
    ) {
      return {
        valid: false,
        status: 403,
        error: 'Forbidden: Student/Guardian account cannot claim administrative or staff roles',
        cleanRole: '',
        cleanRoles: [],
      };
    }

    if (
      authoritativeRole === 'teacher' &&
      (r === 'super_admin' || ((INSTITUTION_ADMIN_ROLES.includes(r) || r === 'accountant') && !dbAssignedRolesSet.has(r)))
    ) {
      return {
        valid: false,
        status: 403,
        error: 'Forbidden: Teacher account cannot claim administrative or finance roles',
        cleanRole: '',
        cleanRoles: [],
      };
    }

    if (
      (authoritativeRole === 'office_staff' ||
        authoritativeRole === 'accountant' ||
        authoritativeRole === 'admission_officer' ||
        authoritativeRole === 'exam_controller' ||
        authoritativeRole === 'librarian' ||
        authoritativeRole === 'hostel_super') &&
      (r === 'super_admin' || (INSTITUTION_ADMIN_ROLES.includes(r) && !dbAssignedRolesSet.has(r)))
    ) {
      return {
        valid: false,
        status: 403,
        error: 'Forbidden: Staff account cannot claim institutional admin or principal roles',
        cleanRole: '',
        cleanRoles: [],
      };
    }

    if (!isAuthoritativeAdmin && authoritativeRole !== 'student' && authoritativeRole !== 'guardian') {
      const allowedRolesForAccount = new Set<string>([
        authoritativeRole,
        ...dbAssignedRolesSet,
        ...(customUserEntry?.roles || []),
        ...(customUserEntry?.role ? [customUserEntry.role] : []),
      ]);
      if (!allowedRolesForAccount.has(r)) {
        return {
          valid: false,
          status: 403,
          error: `Forbidden: Account (${authoritativeRole}) cannot claim unassigned role (${r})`,
          cleanRole: '',
          cleanRoles: [],
        };
      }
    }

    if (customUserEntry && !customUserEntry.roles.includes(r) && customUserEntry.role !== r && !dbAssignedRolesSet.has(r)) {
      return {
        valid: false,
        status: 403,
        error: 'Forbidden: Custom user cannot claim unassigned role',
        cleanRole: '',
        cleanRoles: [],
      };
    }
  }

  // Derive final authoritative roles strictly from validated server-permitted roles
  const authoritativeRoles = customUserEntry
    ? Array.from(new Set(rolesToValidate.filter((r) => customUserEntry.roles.includes(r) || customUserEntry.role === r || dbAssignedRolesSet.has(r))))
    : authoritativeRole === 'super_admin'
    ? rolesToValidate
    : isAuthoritativeAdmin
    ? Array.from(new Set(rolesToValidate.filter((r) => r !== 'super_admin')))
    : authoritativeRole === 'student' || authoritativeRole === 'guardian'
    ? Array.from(new Set([cleanRole, ...rolesToValidate.filter((r) => r === 'student' || r === 'guardian')]))
    : Array.from(new Set([authoritativeRole, ...rolesToValidate.filter((r) => dbAssignedRolesSet.has(r))]));

  // Compute whether the account holds ONLY general teacher/student/guardian roles across all authoritative stores
  const allAuthoritativeAccountRoles: string[] = [
    authoritativeRole,
    ...(Array.isArray(params.knownRecordRoles) ? params.knownRecordRoles : []),
    ...(sysEntry?.role ? [sysEntry.role] : []),
    ...(customUserEntry?.role ? [customUserEntry.role] : []),
    ...(Array.isArray(customUserEntry?.roles) ? customUserEntry.roles : []),
    cleanRole,
    ...authoritativeRoles,
  ];
  const isAutoLogoutExemptSession =
    !isProtectedRootAccountId(cleanUid) &&
    !cleanUid.toLowerCase().startsWith('usr-admin-') &&
    isAutoLogoutExemptRoles(allAuthoritativeAccountRoles);

  // Verify credentials or existing valid session token for the same user, role, and tenant
  const existingSession = verifyServerSessionToken(params.existingSessionToken);
  if (
    existingSession &&
    existingSession.uid === cleanUid &&
    existingSession.role === cleanRole &&
    (existingSession.institution_id === cleanInst || existingSession.is_super_admin)
  ) {
    return { valid: true, cleanRole, cleanRoles: authoritativeRoles, isAutoLogoutExemptSession };
  }

  const inputPass = String(params.password || '').trim();

  if (!inputPass) {
    return {
      valid: false,
      status: 401,
      error: 'Unauthorized: Valid password or active signed session required',
      cleanRole: '',
      cleanRoles: [],
    };
  }

  const candidateSecrets = new Set<string>();
  const scopedUidKey = `${cleanInst}::${cleanUid}`;
  const isRootAdmin = isProtectedRootAccountId(cleanUid);
  const passwordLookupAliases = new Set<string>(allLinkedAccountAliases);
  if (isRootAdmin) {
    for (const rootAlias of AUTHORIZED_SUPER_ADMIN_UIDS) {
      passwordLookupAliases.add(rootAlias);
    }
  }

  let customSyncedHash: string | undefined;
  const sortedLookupAliases = Array.from(passwordLookupAliases).sort((a, b) => {
    const aPhone = isPhoneLikeIdentifier(a) ? 1 : 0;
    const bPhone = isPhoneLikeIdentifier(b) ? 1 : 0;
    return aPhone - bPhone;
  });
  for (const alias of sortedLookupAliases) {
    if (!isRootAdmin && isPhoneLikeIdentifier(alias)) continue;
    const lowerAlias = alias.toLowerCase();
    const hit =
      serverCustomPasswordMap.get(`${cleanInst}::${alias}`) ||
      serverCustomPasswordMap.get(`${cleanInst}::${lowerAlias}`) ||
      (isRootAdmin ? serverCustomPasswordMap.get(alias) || serverCustomPasswordMap.get(lowerAlias) : undefined);
    if (hit) {
      customSyncedHash = hit;
      break;
    }
  }
  if (!customSyncedHash && !isPhoneLikeIdentifier(cleanUid)) {
    // Legacy backward-compatible bare-key check ONLY for the primary non-phone UID if not yet migrated
    customSyncedHash = serverCustomPasswordMap.get(cleanUid) || serverCustomPasswordMap.get(cleanUid.toLowerCase());
  }

  const envAdminPasscode = String(process.env.ADMIN_PASSCODE || '').trim();

  if (isRootAdmin && envAdminPasscode) {
    // Environment-configured ADMIN_PASSCODE always takes precedence for root admin accounts
    candidateSecrets.add(envAdminPasscode);
  } else if (customSyncedHash) {
    // Enforce the account's server-provisioned random 6-digit PIN or user/admin-set password hash
    candidateSecrets.add(customSyncedHash);
  } else if (isRootAdmin && isDemoSeedLoginEnabled()) {
    if (sysEntry?.defaultSecrets) {
      sysEntry.defaultSecrets.forEach((s) => candidateSecrets.add(s));
    }
  } else if (Array.isArray(params.knownSecrets)) {
    // Accept only explicitly set scrypt hashes (never mobile numbers or generic 123456)
    params.knownSecrets
      .filter((s) => s && s !== SEED_DEFAULT_PASSWORD_HASH && isScryptHash(String(s)))
      .forEach((s) => candidateSecrets.add(String(s).trim()));
  }

  if (candidateSecrets.size === 0) {
    return {
      valid: false,
      status: 401,
      error: 'Unauthorized: No valid credentials configured for this account',
      cleanRole: '',
      cleanRoles: [],
    };
  }

  let matched = false;
  let matchedSecret = '';
  for (const rawSecret of candidateSecrets) {
    const secret = String(rawSecret || '').trim();
    if (verifyServerPassword(inputPass, secret)) {
      matched = true;
      matchedSecret = secret;
      break;
    }
  }

  if (!matched) {
    return {
      valid: false,
      status: 401,
      error: 'Unauthorized: Invalid credentials for account',
      cleanRole: '',
      cleanRoles: [],
    };
  }

  // Transparently upgrade legacy SHA-256 stored custom password to salted scrypt on successful login
  if (customSyncedHash && !isScryptHash(matchedSecret)) {
    const upgraded = hashPasswordScrypt(inputPass);
    const upgradeKey = isRootAdmin ? cleanUid : scopedUidKey;
    serverCustomPasswordMap.set(upgradeKey, upgraded);
    void savePersistedCustomPasswordsAsync(serverCustomPasswordMap);
  }

  return { valid: true, cleanRole, cleanRoles: authoritativeRoles, isAutoLogoutExemptSession };
}

/**
 * Issues a cryptographically signed HMAC-SHA256 session token and stores it in the server session map.
 * Token format: cdh_sess.v1.<base64url(payload)>.<hmac_sha256_hex>
 */
export function issueServerSession(params: {
  uid: string;
  name?: string;
  role: string;
  roles?: string[];
  institution_id?: string;
  allowExtendedPortalTtl?: boolean;
}): { token: string; session: ServerSessionRecord } {
  const now = Date.now();
  const cleanUid = String(params.uid || 'user').trim();
  const cleanRole = String(params.role || 'student').trim();
  const cleanRoles = Array.isArray(params.roles) && params.roles.length > 0 ? params.roles : [cleanRole];
  const isSuper = cleanRole === 'super_admin' || cleanRoles.includes('super_admin');
  const cleanInstId = resolveInstitutionStringId(params.institution_id || 'inst-001');
  const isExemptPortalSession =
    params.allowExtendedPortalTtl !== false &&
    !isSuper &&
    !isProtectedRootAccountId(cleanUid) &&
    !cleanUid.toLowerCase().startsWith('usr-admin-') &&
    isAutoLogoutExemptRoles([cleanRole, ...cleanRoles]);
  const sessionTtlMs = isExemptPortalSession
    ? PORTAL_EXEMPT_SESSION_TTL_MS
    : SESSION_TTL_MS;

  const sessionId = `sess-${cleanUid}-${now}-${crypto.randomBytes(6).toString('hex')}`;
  const session: ServerSessionRecord = {
    sessionId,
    uid: cleanUid,
    name: String(params.name || cleanUid),
    role: cleanRole,
    roles: cleanRoles,
    institution_id: cleanInstId,
    is_super_admin: isSuper,
    issuedAt: now,
    expiresAt: now + sessionTtlMs,
  };

  const payloadJson = JSON.stringify(session);
  const payloadB64 = Buffer.from(payloadJson, 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SERVER_SESSION_SECRET)
    .update(`cdh_sess.v1.${payloadB64}`)
    .digest('hex');

  const token = `cdh_sess.v1.${payloadB64}.${signature}`;
  const tokenHash = computeSessionTokenHash(token);

  if (serverSessionMap.size >= MAX_ACTIVE_SESSIONS) {
    const oldestKey = serverSessionMap.keys().next().value;
    if (oldestKey) serverSessionMap.delete(oldestKey);
  }
  serverSessionMap.set(sessionId, { ...session, tokenHash });
  void savePersistedActiveSessionsToSqlAsync(serverSessionMap);

  return { token, session };
}

/**
 * Verifies an HMAC-SHA256 signed session token against the server secret and persisted hashed session store.
 * Returns null if the token is missing, malformed, tampered with, expired, or revoked.
 */
export function verifyServerSessionToken(rawToken?: string | null): ServerSessionRecord | null {
  if (!rawToken || typeof rawToken !== 'string') return null;
  const trimmed = rawToken.trim();
  if (!trimmed.startsWith('cdh_sess.v1.')) return null;

  const parts = trimmed.split('.');
  if (parts.length !== 4) return null;

  const [, version, payloadB64, providedSig] = parts;
  if (version !== 'v1' || !payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SERVER_SESSION_SECRET)
    .update(`cdh_sess.v1.${payloadB64}`)
    .digest('hex');

  // Constant-time HMAC verification against current process key
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  const hmacMatched =
    providedBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(providedBuf, expectedBuf);

  try {
    const decodedJson = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const decodedPayload: ServerSessionRecord = JSON.parse(decodedJson);
    if (!decodedPayload || !decodedPayload.sessionId || !decodedPayload.uid || !decodedPayload.role) {
      return null;
    }

    let authoritativeRecord: PersistedActiveSessionRecord;
    if (hmacMatched) {
      const existing = serverSessionMap.get(decodedPayload.sessionId);
      authoritativeRecord = existing || {
        ...decodedPayload,
        tokenHash: computeSessionTokenHash(trimmed),
      };
    } else {
      // Fallback across ephemeral key rotation / container restart:
      // verify SHA-256 digest of the full signed token in constant time against PostgreSQL-hydrated session store
      const stored = serverSessionMap.get(decodedPayload.sessionId);
      if (!stored || typeof stored.tokenHash !== 'string' || !/^[a-f0-9]{64}$/i.test(stored.tokenHash)) {
        return null;
      }
      const actualHashBuf = Buffer.from(computeSessionTokenHash(trimmed), 'hex');
      const storedHashBuf = Buffer.from(stored.tokenHash, 'hex');
      if (
        actualHashBuf.length !== storedHashBuf.length ||
        !crypto.timingSafeEqual(actualHashBuf, storedHashBuf)
      ) {
        return null;
      }
      authoritativeRecord = stored;
    }

    if (isAccountDeletedInTenant(authoritativeRecord.uid, authoritativeRecord.institution_id)) {
      serverSessionMap.delete(authoritativeRecord.sessionId);
      return null;
    }

    const revokedExp = revokedSessionIds.get(authoritativeRecord.sessionId);
    if (revokedExp !== undefined) {
      if (revokedExp <= Date.now()) {
        revokedSessionIds.delete(authoritativeRecord.sessionId);
      }
      serverSessionMap.delete(authoritativeRecord.sessionId);
      return null;
    }

    // Check persistent user-level revocation timestamps (survives server restarts)
    const lowerUid = authoritativeRecord.uid.toLowerCase();
    const parsedInst = resolveInstitutionStringId(authoritativeRecord.institution_id || 'inst-001');
    const globalRevokedBefore = userRevokedBeforeMap.get(lowerUid);
    const tenantRevokedBefore = userRevokedBeforeMap.get(`${parsedInst}::${lowerUid}`);
    const effectiveRevokedBefore = Math.max(globalRevokedBefore || 0, tenantRevokedBefore || 0);
    if (
      effectiveRevokedBefore > 0 &&
      typeof authoritativeRecord.issuedAt === 'number' &&
      authoritativeRecord.issuedAt <= effectiveRevokedBefore
    ) {
      serverSessionMap.delete(authoritativeRecord.sessionId);
      return null;
    }

    if (typeof authoritativeRecord.expiresAt === 'number' && authoritativeRecord.expiresAt <= Date.now()) {
      serverSessionMap.delete(authoritativeRecord.sessionId);
      return null;
    }

    // Re-hydrate serverSessionMap if HMAC verified with persistent SESSION_HMAC_SECRET
    if (!serverSessionMap.has(authoritativeRecord.sessionId)) {
      if (serverSessionMap.size >= MAX_ACTIVE_SESSIONS) {
        const oldestKey = serverSessionMap.keys().next().value;
        if (oldestKey) serverSessionMap.delete(oldestKey);
      }
      serverSessionMap.set(authoritativeRecord.sessionId, authoritativeRecord);
    }

    return toPublicSessionRecord(authoritativeRecord);
  } catch {
    return null;
  }
}

/**
 * Revokes an active session token on logout and persists the revocation to disk and SQL.
 */
export function revokeServerSession(rawToken?: string | null): boolean {
  const verified = verifyServerSessionToken(rawToken);
  if (!verified) return false;
  serverSessionMap.delete(verified.sessionId);
  revokedSessionIds.set(verified.sessionId, verified.expiresAt || Date.now() + SESSION_TTL_MS);
  void savePersistedRevokedSessionsAsync(revokedSessionIds);
  void savePersistedActiveSessionsToSqlAsync(serverSessionMap);
  return true;
}

export interface AuthRequest extends Request {
  user?: (DecodedIdToken & {
    role?: string;
    roles?: string[];
    institution_id?: string;
    is_super_admin?: boolean;
  }) | {
    uid: string;
    name?: string;
    role?: string;
    roles?: string[];
    institution_id?: string;
    is_super_admin?: boolean;
    sessionId?: string;
  };
}

/**
 * Verifies whether an authenticated admin caller is permitted to modify or delete
 * a target user account or password hash (blocks cross-tenant and super-admin hijacking).
 */
export function canManageTargetAccount(
  caller: { uid?: string; role?: string; roles?: string[]; is_super_admin?: boolean; institution_id?: string } | undefined,
  targetIdentifier: string,
  authorizedTenantId: string
): { allowed: boolean; error?: string } {
  const cleanTarget = String(targetIdentifier || '').trim();
  if (!cleanTarget) {
    return { allowed: false, error: 'Target account identifier is required' };
  }
  const isSuperCaller = Boolean(
    caller?.is_super_admin ||
      caller?.role === 'super_admin' ||
      (Array.isArray(caller?.roles) && caller.roles.includes('super_admin'))
  );
  if (isSuperCaller) {
    return { allowed: true };
  }

  const lowerTarget = cleanTarget.toLowerCase();
  const callerInst = resolveInstitutionStringId(caller?.institution_id || authorizedTenantId || 'inst-001');
  const callerHasTopAuthority = hasDeleteAuthoritySession(caller as any);
  const isTopTenantRole = (r?: string) => r === 'institution_admin' || r === 'principal';

  // Block non-super-admins from modifying any super_admin account or alias
  if (AUTHORIZED_SUPER_ADMIN_UIDS.has(cleanTarget) || AUTHORIZED_SUPER_ADMIN_UIDS.has(lowerTarget)) {
    return {
      allowed: false,
      error: 'Forbidden: Only super_admin can modify a super_admin account',
    };
  }

  const sysMatch = SYSTEM_ACCOUNT_DIRECTORY[cleanTarget] || SYSTEM_ACCOUNT_DIRECTORY[lowerTarget];
  if (sysMatch) {
    if (sysMatch.role === 'super_admin') {
      return {
        allowed: false,
        error: 'Forbidden: Only super_admin can modify a super_admin account',
      };
    }
    if (resolveInstitutionStringId(sysMatch.institution_id) !== callerInst) {
      return {
        allowed: false,
        error: 'Forbidden: Cannot modify a system account belonging to another institution',
      };
    }
    if (!callerHasTopAuthority && isTopTenantRole(sysMatch.role)) {
      return {
        allowed: false,
        error: 'Forbidden: Only institution_admin, principal, or super_admin can modify a top-level admin account',
      };
    }
  }

  const customMatch = findCustomUserInTenant(cleanTarget, callerInst) || findCustomUserInTenant(cleanTarget);
  if (customMatch) {
    if (customMatch.role === 'super_admin' || customMatch.roles?.includes('super_admin')) {
      return {
        allowed: false,
        error: 'Forbidden: Only super_admin can modify a super_admin user',
      };
    }
    if (resolveInstitutionStringId(customMatch.institution_id) !== callerInst) {
      return {
        allowed: false,
        error: 'Forbidden: Cannot modify or delete a user belonging to another institution',
      };
    }
    const targetHasTopRole =
      isTopTenantRole(customMatch.role) ||
      (Array.isArray(customMatch.roles) && customMatch.roles.some((r) => isTopTenantRole(r)));
    if (!callerHasTopAuthority && targetHasTopRole) {
      return {
        allowed: false,
        error: 'Forbidden: Only institution_admin, principal, or super_admin can modify a top-level admin user',
      };
    }
  }

  return { allowed: true };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  await ensureAuthStoresHydrated();
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split('Bearer ')[1];
    try {
      const decodedToken = await adminAuth.verifyIdToken(token);
      const authority = resolveFirebaseUserAuthority(decodedToken, extractTenantId(req));
      req.user = authority
        ? {
            ...decodedToken,
            role: authority.role,
            roles: authority.roles,
            institution_id: authority.institution_id,
            is_super_admin: authority.is_super_admin,
          }
        : decodedToken;
      return next();
    } catch (error) {
      console.error('Error verifying Firebase ID token:', error);
      return res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
  }

  const headerSessionToken = req.headers['x-session-token'] as string | undefined;
  const cookieSessionToken = extractSessionCookie(req);
  const sessionToken = headerSessionToken || cookieSessionToken;
  const verifiedSession = verifyServerSessionToken(sessionToken);
  if (verifiedSession) {
    if (!headerSessionToken && cookieSessionToken && !isSafeCookieMutationRequest(req)) {
      return res.status(403).json({ error: 'Forbidden: Cross-site cookie mutation blocked' });
    }
    req.user = {
      uid: verifiedSession.uid,
      name: verifiedSession.name,
      role: verifiedSession.role,
      roles: verifiedSession.roles,
      institution_id: verifiedSession.institution_id,
      is_super_admin: verifiedSession.is_super_admin,
      sessionId: verifiedSession.sessionId,
    };
    return next();
  }

  return res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
};

/**
 * Multi-tenant read/write guard middleware:
 * 1. Verifies either a Firebase Bearer ID token OR an HMAC-SHA256 signed server session token (header or HttpOnly cookie).
 * 2. Never trusts raw client headers (x-user-role, x-user-tenant, x-is-superadmin) without cryptographic verification.
 * 3. Enforces strict tenant isolation across header, query, AND body tenant identifiers so non-super-admin users
 *    cannot bypass tenant guards by sending a valid header tenant while injecting a different body institution_id.
 */
export const verifyTenantGuard = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  await ensureAuthStoresHydrated();
  const targetTenantId = extractTenantId(req);
  const authHeader = req.headers.authorization;
  const headerSessionToken = req.headers['x-session-token'] as string | undefined;
  const cookieSessionToken = extractSessionCookie(req);
  const sessionToken = headerSessionToken || cookieSessionToken;

  // 1. Check HMAC-signed server session token first (carries verified role & institution_id)
  const verifiedSession = verifyServerSessionToken(sessionToken);
  if (verifiedSession) {
    if (!headerSessionToken && cookieSessionToken && !isSafeCookieMutationRequest(req)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Cross-site cookie mutation blocked',
      });
    }
    req.user = {
      uid: verifiedSession.uid,
      name: verifiedSession.name,
      role: verifiedSession.role,
      roles: verifiedSession.roles,
      institution_id: verifiedSession.institution_id,
      is_super_admin: verifiedSession.is_super_admin,
      sessionId: verifiedSession.sessionId,
    };
  } else if (authHeader && authHeader.startsWith('Bearer ')) {
    // 2. Fallback to Firebase Admin ID Token verification with strict role lookup
    const token = authHeader.split('Bearer ')[1];
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      const authority = resolveFirebaseUserAuthority(decoded, targetTenantId);
      if (!authority) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Firebase user does not have an assigned institutional role',
        });
      }
      req.user = {
        ...decoded,
        role: authority.role,
        roles: authority.roles,
        institution_id: authority.institution_id,
        is_super_admin: authority.is_super_admin,
      };
    } catch {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Invalid Bearer token',
      });
    }
  } else {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Valid HMAC-signed session token or Bearer token required',
    });
  }

  if (!validateTenantAccess(req.user, targetTenantId)) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Cross-tenant access or modification blocked',
    });
  }

  // Also validate explicit query or body tenant identifiers to block header-vs-body tenant spoofing
  const isSuper = Boolean(
    req.user?.is_super_admin ||
      req.user?.role === 'super_admin' ||
      (Array.isArray((req.user as any)?.roles) && (req.user as any).roles.includes('super_admin'))
  );
  if (!isSuper && req.user?.institution_id) {
    const queryInst = req.query?.institution_id || req.query?.institutionId || req.query?.tenant_id;
    if (queryInst && !validateTenantAccess(req.user, String(queryInst))) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Cross-tenant query parameter blocked',
      });
    }

    const pinnedInstId = resolveInstitutionStringId(req.user.institution_id);
    if (Array.isArray(req.body)) {
      for (const item of req.body) {
        if (item && typeof item === 'object') {
          const itemInst = item.institution_id || item.institutionId || item.institution;
          if (itemInst && !validateTenantAccess(req.user, String(itemInst))) {
            return res.status(403).json({
              success: false,
              error: 'Forbidden: Cross-tenant array item institution_id modification blocked',
            });
          }
          item.institution_id = pinnedInstId;
          if (item.institutionId !== undefined) {
            item.institutionId = pinnedInstId;
          }
        }
      }
    } else if (req.body && typeof req.body === 'object') {
      const bodyInst = req.body.institution_id || req.body.institutionId || req.body.institution;
      if (bodyInst && !validateTenantAccess(req.user, String(bodyInst))) {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Cross-tenant body institution_id modification blocked',
        });
      }
      // Pin body institution_id to the user's verified institution_id
      req.body.institution_id = pinnedInstId;
      if (req.body.institutionId !== undefined) {
        req.body.institutionId = pinnedInstId;
      }
    }
  }

  // Enforce live institution suspension, maintenance mode, and IP whitelist for non-super-admins
  if (!isSuper) {
    const effectiveTenantId = resolveInstitutionStringId(
      req.user?.institution_id || targetTenantId || 'inst-001'
    );
    const clientIp = extractClientIp(req);
    const policy = await evaluateTenantAccessPolicy(effectiveTenantId, clientIp, false);
    if (!policy.allowed) {
      return res.status(policy.status || 403).json({
        success: false,
        code: policy.code,
        error: policy.error || 'Forbidden: Institution access policy blocked this request',
      });
    }
  }

  next();
};

/**
 * Role-Based Access Control (RBAC) middleware for sensitive write routes.
 * Always allows verified super_admin, or users holding at least one of the allowedRoles.
 */
export const requireRoles = (allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    const user = req.user;
    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Missing authenticated session',
      });
    }

    if (
      user.is_super_admin ||
      user.role === 'super_admin' ||
      (Array.isArray((user as any).roles) && (user as any).roles.includes('super_admin'))
    ) {
      return next();
    }

    const userRoles: string[] = Array.isArray((user as any).roles) && (user as any).roles.length > 0
      ? (user as any).roles
      : (user.role ? [user.role] : []);

    const hasAllowedRole = userRoles.some(r => allowedRoles.includes(r));
    if (!hasAllowedRole) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Insufficient role permissions for this operation',
      });
    }

    next();
  };
};
