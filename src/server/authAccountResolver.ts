import { getStudents } from '../db/students.ts';
import { getTeachers, getStaff } from '../db/teachers.ts';
import { resolveInstitutionStringId } from '../db/tenant.ts';
import { withKeyLock } from './concurrencyLock.ts';
import { DEFAULT_SYSTEM_USERS } from '../context/modules/defaultSystemUsers.ts';
import { SYSTEM_ACCOUNT_DIRECTORY, getSystemAccountAliases } from '../middleware/authStores.ts';
import {
  getServerCustomUsersForTenant,
  hasNonPhonePasswordHash,
  provisionAccountPinBatchEntry,
  flushAuthPasswordAndVaultStoresAsync,
  isProtectedRootAccountId,
} from '../middleware/auth.ts';
import {
  generateRandom6DigitPin,
  normalizeLoginMobile,
  isPhoneLikeIdentifier,
} from '../middleware/credentialVault.ts';

export interface ResolvedLoginCandidate {
  key: string;
  accountType: 'super_admin' | 'teacher' | 'staff' | 'student' | 'guardian' | 'custom';
  uid: string;
  internalId: string;
  displayId: string;
  name: string;
  role: string;
  roles: string[];
  permissions: string[];
  institution_id: string;
  mobile: string;
  email: string;
  student_id?: string;
  guardian_id?: string;
  subtitle: string;
  roleLabelBn: string;
  portalView: 'super_admin' | 'teacher_portal' | 'dashboard';
  loginDisabled: boolean;
  inactive: boolean;
  knownAliases: string[];
  knownSecrets: string[];
}

const ROLE_LABEL_BN: Record<string, string> = {
  super_admin: 'সুপার অ্যাডমিন',
  institution_admin: 'প্রতিষ্ঠান অ্যাডমিন',
  principal: 'মুহতামিম / অধ্যক্ষ',
  vice_principal: 'সহ-মুহতামিম / উপাধ্যক্ষ',
  teacher: 'শিক্ষক / উস্তাদ',
  accountant: 'হিসাবরক্ষক',
  office_staff: 'অফিস সহকারী',
  exam_controller: 'পরীক্ষা নিয়ন্ত্রক',
  admission_officer: 'ভর্তি কর্মকর্তা',
  librarian: 'গ্রন্থাগারিক',
  hostel_super: 'হোস্টেল সুপার',
  student: 'শিক্ষার্থী',
  guardian: 'অভিভাবক',
  madrasa_admin: 'মাদ্রাসা অ্যাডমিন',
  nurani_admin: 'নূরানী অ্যাডমিন',
  hifz_admin: 'হিফজ অ্যাডমিন',
  school_admin: 'স্কুল অ্যাডমিন',
  cadet_admin: 'ক্যাডেট অ্যাডমিন',
  coaching_admin: 'কোচিং অ্যাডমিন',
  branch_admin: 'শাখা অ্যাডমিন',
};

export function getRoleLabelBn(role: string): string {
  return ROLE_LABEL_BN[String(role || '').trim()] || role || 'ব্যবহারকারী';
}

const lastProvisionTimestampByTenant = new Map<string, number>();
const PROVISION_RECHECK_TTL_MS = 30_000;

export function collectTeacherIds(t: any): string[] {
  const meta = t?.metaPayload && typeof t.metaPayload === 'object' ? t.metaPayload : {};
  return Array.from(
    new Set(
      [
        t?.teacher_id,
        t?.teacherId,
        meta.teacher_id,
        meta.teacherId,
        t?.legacy_teacher_id,
        meta.legacy_teacher_id,
        t?.id,
        meta.id,
        t?.email,
        meta.email,
      ]
        .map((v) => String(v || '').trim())
        .filter((v) => Boolean(v) && !isPhoneLikeIdentifier(v))
    )
  );
}

export function collectStaffIds(s: any): string[] {
  const meta = s?.metaPayload && typeof s.metaPayload === 'object' ? s.metaPayload : {};
  return Array.from(
    new Set(
      [
        s?.employee_id,
        s?.staff_id,
        s?.staffId,
        meta.employee_id,
        meta.staff_id,
        meta.staffId,
        s?.legacy_employee_id,
        meta.legacy_employee_id,
        s?.id,
        meta.id,
        s?.email,
        meta.email,
      ]
        .map((v) => String(v || '').trim())
        .filter((v) => Boolean(v) && !isPhoneLikeIdentifier(v))
    )
  );
}

/**
 * Returns ONLY unique per-student non-phone identifiers (never shared guardian_id or G-xxxxxx)
 * so siblings sharing a guardian mobile each maintain independent 6-digit PINs.
 */
export function collectStudentIds(st: any): string[] {
  const meta = st?.metaPayload && typeof st.metaPayload === 'object' ? st.metaPayload : {};
  return Array.from(
    new Set(
      [
        st?.student_id,
        st?.studentId,
        meta.student_id,
        meta.studentId,
        st?.legacy_student_id,
        meta.legacy_student_id,
        st?.id,
        meta.id,
        st?.admission_no,
        meta.admission_no,
      ]
        .map((v) => String(v || '').trim())
        .filter((v) => Boolean(v) && !isPhoneLikeIdentifier(v))
    )
  );
}

/**
 * Idempotently provisions a unique cryptographically random 6-digit numeric PIN for every
 * non-root user in the tenant (teachers, staff, students, system & custom users) who does not
 * yet have a server password hash. Persists both scrypt hashes and AES-256-GCM vault entries in one batch.
 */
export async function ensureTenantCredentialsProvisioned(
  tenantId: string,
  opts?: { force?: boolean }
): Promise<number> {
  const cleanInst = resolveInstitutionStringId(tenantId || 'inst-001');
  const now = Date.now();
  const lastRun = lastProvisionTimestampByTenant.get(cleanInst) || 0;
  if (!opts?.force && now - lastRun < PROVISION_RECHECK_TTL_MS) {
    return 0;
  }

  return withKeyLock(`auth-provision:${cleanInst}`, async () => {
    const recheckNow = Date.now();
    const recheckLast = lastProvisionTimestampByTenant.get(cleanInst) || 0;
    if (!opts?.force && recheckNow - recheckLast < PROVISION_RECHECK_TTL_MS) {
      return 0;
    }

    let provisionedCount = 0;
    try {
      const [tenantTeachers, tenantStaff, tenantStudents] = await Promise.all([
        getTeachers(cleanInst).catch(() => []),
        getStaff(cleanInst).catch(() => []),
        getStudents(cleanInst).catch(() => []),
      ]);

      // 1. Teachers
      for (const t of tenantTeachers || []) {
        const ids = collectTeacherIds(t);
        if (ids.length === 0) continue;
        if (!hasNonPhonePasswordHash(ids, cleanInst)) {
          const pin = generateRandom6DigitPin();
          if (await provisionAccountPinBatchEntry({ institutionId: cleanInst, identifiers: ids, plainPin: pin })) {
            provisionedCount++;
          }
        }
      }

      // 2. Staff
      for (const s of tenantStaff || []) {
        const ids = collectStaffIds(s);
        if (ids.length === 0) continue;
        if (!hasNonPhonePasswordHash(ids, cleanInst)) {
          const pin = generateRandom6DigitPin();
          if (await provisionAccountPinBatchEntry({ institutionId: cleanInst, identifiers: ids, plainPin: pin })) {
            provisionedCount++;
          }
        }
      }

      // 3. Students & Guardians
      for (const st of tenantStudents || []) {
        const ids = collectStudentIds(st);
        if (ids.length === 0) continue;
        if (!hasNonPhonePasswordHash(ids, cleanInst)) {
          const pin = generateRandom6DigitPin();
          if (await provisionAccountPinBatchEntry({ institutionId: cleanInst, identifiers: ids, plainPin: pin })) {
            provisionedCount++;
          }
        }
      }

      // 4. Tenant System Accounts (non-root)
      const seenCanonical = new Set<string>();
      for (const [alias, meta] of Object.entries(SYSTEM_ACCOUNT_DIRECTORY)) {
        if (meta.role === 'super_admin' || isProtectedRootAccountId(alias) || isProtectedRootAccountId(meta.canonicalId)) {
          continue;
        }
        if (resolveInstitutionStringId(meta.institution_id) !== cleanInst) continue;
        if (seenCanonical.has(meta.canonicalId)) continue;
        seenCanonical.add(meta.canonicalId);

        const defaultDef = DEFAULT_SYSTEM_USERS.find(
          (u) => u.id === meta.canonicalId && resolveInstitutionStringId(u.institution_id || 'inst-001') === cleanInst
        );
        const ids = Array.from(
          new Set(
            [
              meta.canonicalId,
              ...getSystemAccountAliases(meta.canonicalId),
              defaultDef?.username,
              defaultDef?.email,
            ]
              .map((v) => String(v || '').trim())
              .filter((v) => Boolean(v) && !isPhoneLikeIdentifier(v))
          )
        );
        if (ids.length > 0 && !hasNonPhonePasswordHash(ids, cleanInst)) {
          const pin = generateRandom6DigitPin();
          if (await provisionAccountPinBatchEntry({ institutionId: cleanInst, identifiers: ids, plainPin: pin })) {
            provisionedCount++;
          }
        }
      }

      // 5. Registered Custom Users in Tenant (non-root)
      for (const cu of getServerCustomUsersForTenant(cleanInst)) {
        if (cu.role === 'super_admin' || isProtectedRootAccountId(cu.id)) continue;
        const ids = [cu.id, cu.username, cu.email]
          .map((v) => String(v || '').trim())
          .filter((v) => Boolean(v) && !isPhoneLikeIdentifier(v));
        if (ids.length > 0 && !hasNonPhonePasswordHash(ids, cleanInst)) {
          const pin = generateRandom6DigitPin();
          if (await provisionAccountPinBatchEntry({ institutionId: cleanInst, identifiers: ids, plainPin: pin })) {
            provisionedCount++;
          }
        }
      }

      if (provisionedCount > 0) {
        await flushAuthPasswordAndVaultStoresAsync();
      }
      lastProvisionTimestampByTenant.set(cleanInst, Date.now());
    } catch (err) {
      console.error(`[auth-provision] Failed for tenant ${cleanInst}:`, err);
    }
    return provisionedCount;
  });
}

function matchesIdentifierOrMobile(
  rawIdentifier: string,
  normMobileInput: string,
  textIdentifiers: Array<string | undefined | null>,
  mobiles: Array<string | undefined | null>
): { matchedText: boolean; matchedMobile: boolean } {
  const lowerInput = rawIdentifier.trim().toLowerCase();
  const matchedText = textIdentifiers.some((id) => {
    const clean = String(id || '').trim().toLowerCase();
    return Boolean(clean && clean === lowerInput);
  });
  let matchedMobile = false;
  if (normMobileInput.length >= 10) {
    matchedMobile = mobiles.some((m) => {
      const normM = normalizeLoginMobile(String(m || ''));
      return Boolean(normM && normM.length >= 10 && normM === normMobileInput);
    });
  }
  return { matchedText, matchedMobile };
}

/**
 * Resolves ALL candidate accounts in a tenant matching the given login identifier
 * (case-insensitive ID, username, email, or normalized mobile number).
 */
export async function resolveCandidateAccountsForLogin(
  tenantId: string,
  rawIdentifier: string
): Promise<ResolvedLoginCandidate[]> {
  const cleanInst = resolveInstitutionStringId(tenantId || 'inst-001');
  const cleanInput = String(rawIdentifier || '').trim();
  if (!cleanInput) return [];
  const lowerInput = cleanInput.toLowerCase();
  const normMobileInput = isPhoneLikeIdentifier(cleanInput) ? normalizeLoginMobile(cleanInput) : '';

  const candidates: ResolvedLoginCandidate[] = [];
  const seenKeys = new Set<string>();
  const addCandidate = (c: ResolvedLoginCandidate) => {
    const k = c.key.toLowerCase();
    if (seenKeys.has(k)) return;
    seenKeys.add(k);
    candidates.push(c);
  };

  // 1. Root Super Admin (works from any tenant URL)
  if (
    lowerInput === 'admin' ||
    lowerInput === 'usr-admin-01' ||
    lowerInput === 'admin@cdhnms.edu.bd' ||
    lowerInput === 'shafaet1111@gmail.com'
  ) {
    addCandidate({
      key: 'super_admin::admin',
      accountType: 'super_admin',
      uid: 'admin',
      internalId: 'usr-admin-01',
      displayId: 'admin',
      name: 'Super Admin',
      role: 'super_admin',
      roles: ['super_admin'],
      permissions: ['all'],
      institution_id: cleanInst,
      mobile: '01700000000',
      email: 'admin@cdhnms.edu.bd',
      subtitle: 'প্রধান সিস্টেম অ্যাডমিন',
      roleLabelBn: getRoleLabelBn('super_admin'),
      portalView: 'super_admin',
      loginDisabled: false,
      inactive: false,
      knownAliases: ['admin', 'usr-admin-01', 'admin@cdhnms.edu.bd', 'shafaet1111@gmail.com'],
      knownSecrets: [],
    });
  }

  const [tenantTeachers, tenantStaff, tenantStudents] = await Promise.all([
    getTeachers(cleanInst).catch(() => []),
    getStaff(cleanInst).catch(() => []),
    getStudents(cleanInst).catch(() => []),
  ]);

  // 2. Teachers
  for (const t of tenantTeachers || []) {
    const meta = t?.metaPayload && typeof t.metaPayload === 'object' ? t.metaPayload : {};
    const tId = String(t.teacher_id || t.teacherId || meta.teacher_id || meta.teacherId || meta.id || t.id || '').trim();
    const internalId = String(meta.id || t.id || tId).trim();
    const tMob = String(t.mobile || meta.mobile || '').trim();
    const tEmail = String(t.email || meta.email || '').trim();
    const legacyTId = String(t.legacy_teacher_id || meta.legacy_teacher_id || '').trim();
    const match = matchesIdentifierOrMobile(cleanInput, normMobileInput, [tId, legacyTId, internalId, String(t.id || ''), tEmail], [tMob]);
    if (!match.matchedText && !match.matchedMobile) continue;

    const primaryRole = String(t.role || meta.role || 'teacher').trim() || 'teacher';
    const rawRoles = Array.isArray(t.roles)
      ? t.roles
      : Array.isArray(meta.roles)
      ? meta.roles
      : [primaryRole];
    const rolesList = Array.from(new Set([primaryRole, ...rawRoles.map(String).filter(Boolean)]));
    const statusStr = String(t.status ?? meta.status ?? 'active').trim().toLowerCase();
    const nameBn = String(t.name_bn || meta.name_bn || t.fullNameEn || meta.name_en || 'শিক্ষক').trim();
    const designation = String(t.designation || meta.designation || 'শিক্ষক').trim();
    const customPass = t.password || meta.password;

    addCandidate({
      key: `teacher::${tId || internalId}`,
      accountType: 'teacher',
      uid: tId || internalId,
      internalId,
      displayId: tId || internalId,
      name: nameBn,
      role: primaryRole,
      roles: rolesList,
      permissions: Array.isArray(t.permissions) ? t.permissions : Array.isArray(meta.permissions) ? meta.permissions : [],
      institution_id: cleanInst,
      mobile: tMob,
      email: tEmail,
      subtitle: `${designation} • ${tId}`,
      roleLabelBn: getRoleLabelBn(primaryRole),
      portalView: primaryRole === 'principal' || primaryRole === 'institution_admin' ? 'dashboard' : 'teacher_portal',
      loginDisabled: Boolean(t.login_disabled || meta.login_disabled),
      inactive: Boolean(statusStr && statusStr !== 'active'),
      knownAliases: collectTeacherIds(t),
      knownSecrets: customPass ? [String(customPass)] : [],
    });
  }

  // 3. Staff
  for (const s of tenantStaff || []) {
    const meta = s?.metaPayload && typeof s.metaPayload === 'object' ? s.metaPayload : {};
    const sId = String(
      s.employee_id || s.staff_id || s.staffId || meta.employee_id || meta.staff_id || meta.id || s.id || ''
    ).trim();
    const internalId = String(meta.id || s.id || sId).trim();
    const sMob = String(s.mobile || meta.mobile || '').trim();
    const sEmail = String(s.email || meta.email || '').trim();
    const legacySId = String(s.legacy_employee_id || meta.legacy_employee_id || '').trim();
    const match = matchesIdentifierOrMobile(
      cleanInput,
      normMobileInput,
      [sId, legacySId, internalId, String(s.id || ''), s.staff_id, s.staffId, sEmail],
      [sMob]
    );
    if (!match.matchedText && !match.matchedMobile) continue;

    const primaryRole = String(s.role || meta.role || 'office_staff').trim() || 'office_staff';
    const rawRoles = Array.isArray(s.roles)
      ? s.roles
      : Array.isArray(meta.roles)
      ? meta.roles
      : [primaryRole];
    const rolesList = Array.from(new Set([primaryRole, ...rawRoles.map(String).filter(Boolean)]));
    const statusStr = String(s.status ?? meta.status ?? 'active').trim().toLowerCase();
    const nameBn = String(s.name_bn || meta.name_bn || s.fullNameEn || meta.name_en || 'কর্মকর্তা').trim();
    const designation = String(s.designation || meta.designation || 'অফিস সহকারী').trim();
    const customPass = s.password || meta.password;

    addCandidate({
      key: `staff::${sId || internalId}`,
      accountType: 'staff',
      uid: sId || internalId,
      internalId,
      displayId: sId || internalId,
      name: nameBn,
      role: primaryRole,
      roles: rolesList,
      permissions: Array.isArray(s.permissions) ? s.permissions : Array.isArray(meta.permissions) ? meta.permissions : [],
      institution_id: cleanInst,
      mobile: sMob,
      email: sEmail,
      subtitle: `${designation} • ${sId}`,
      roleLabelBn: getRoleLabelBn(primaryRole),
      portalView: 'dashboard',
      loginDisabled: Boolean(s.login_disabled || meta.login_disabled),
      inactive: Boolean(statusStr && statusStr !== 'active'),
      knownAliases: collectStaffIds(s),
      knownSecrets: customPass ? [String(customPass)] : [],
    });
  }

  // 4. Students & Guardians
  for (const st of tenantStudents || []) {
    const meta = st?.metaPayload && typeof st.metaPayload === 'object' ? st.metaPayload : {};
    const stdId = String(st.student_id || st.studentId || meta.student_id || meta.studentId || meta.id || st.id || '').trim();
    const legacyStdId = String(st.legacy_student_id || meta.legacy_student_id || '').trim();
    const internalId = String(meta.id || st.id || stdId).trim();
    const admNo = String(st.admission_no || meta.admission_no || '').trim();
    const gId = String(st.guardian_id || meta.guardian_id || '').trim();
    const stdMob = String(st.mobile || meta.mobile || '').trim();
    const gMob = String(st.guardian_mobile || meta.guardian_mobile || stdMob).trim();
    const normGMob = normalizeLoginMobile(gMob);
    const gShort = normGMob.length >= 6 ? `G-${normGMob.slice(-6)}` : '';

    const directStudentMatch = matchesIdentifierOrMobile(
      cleanInput,
      normMobileInput,
      [stdId, legacyStdId, internalId, String(st.id || ''), admNo],
      stdMob && stdMob !== gMob ? [stdMob] : []
    );
    const guardianMatch = matchesIdentifierOrMobile(
      cleanInput,
      normMobileInput,
      [gId, gShort],
      [gMob]
    );
    if (!directStudentMatch.matchedText && !directStudentMatch.matchedMobile && !guardianMatch.matchedText && !guardianMatch.matchedMobile) {
      continue;
    }

    const isGuardianMode =
      !directStudentMatch.matchedText &&
      (guardianMatch.matchedText || (guardianMatch.matchedMobile && !directStudentMatch.matchedMobile));
    const primaryRole = isGuardianMode ? 'guardian' : 'student';
    const rolesList = isGuardianMode ? ['guardian'] : ['student'];
    const statusStr = String(st.status ?? meta.status ?? 'active').trim().toLowerCase();
    const stdName = String(st.name_bn || meta.name_bn || st.fullNameEn || meta.name_en || 'শিক্ষার্থী').trim();
    const fatherName = String(st.father_name || meta.father_name || '').trim();
    const displayName = isGuardianMode ? (fatherName || `${stdName}-এর অভিভাবক`) : stdName;
    const rollNo = String(st.roll_no || meta.roll_no || '').trim();
    const customPass = st.password || meta.password;

    addCandidate({
      key: `${isGuardianMode ? 'guardian' : 'student'}::${stdId || internalId}`,
      accountType: isGuardianMode ? 'guardian' : 'student',
      uid: stdId || internalId,
      internalId,
      displayId: stdId || internalId,
      name: displayName,
      role: primaryRole,
      roles: rolesList,
      permissions: Array.isArray(st.permissions) ? st.permissions : Array.isArray(meta.permissions) ? meta.permissions : [],
      institution_id: cleanInst,
      mobile: gMob || stdMob,
      email: String(st.email || meta.email || '').trim(),
      student_id: stdId || internalId,
      guardian_id: gId || gShort || undefined,
      subtitle: isGuardianMode
        ? `অভিভাবক (${stdName}) • ${stdId}`
        : `শিক্ষার্থী${rollNo ? ` (রোল: ${rollNo})` : ''} • ${stdId}`,
      roleLabelBn: getRoleLabelBn(primaryRole),
      portalView: 'dashboard',
      loginDisabled: Boolean(st.login_disabled || meta.login_disabled),
      inactive: Boolean(statusStr && statusStr !== 'active'),
      knownAliases: collectStudentIds(st),
      knownSecrets: customPass ? [String(customPass)] : [],
    });
  }

  // 5. Custom Users (server registry) & Built-in Tenant System Users
  const customUsers = getServerCustomUsersForTenant(cleanInst);
  const handledSystemCanonicalIds = new Set<string>();

  for (const cu of customUsers) {
    if (cu.role === 'super_admin' || isProtectedRootAccountId(cu.id)) continue;
    const match = matchesIdentifierOrMobile(
      cleanInput,
      normMobileInput,
      [cu.id, cu.username, cu.email],
      [cu.mobile]
    );
    if (!match.matchedText && !match.matchedMobile) continue;
    handledSystemCanonicalIds.add(cu.id.toLowerCase());
    if (cu.username) handledSystemCanonicalIds.add(cu.username.toLowerCase());

    const rolesList = Array.isArray(cu.roles) && cu.roles.length > 0 ? cu.roles : [cu.role];
    const displayName = cu.name || cu.username || cu.id;
    addCandidate({
      key: `custom::${cu.id}`,
      accountType: 'custom',
      uid: cu.id,
      internalId: cu.id,
      displayId: cu.username || cu.id,
      name: displayName,
      role: cu.role,
      roles: rolesList,
      permissions: cu.role === 'institution_admin' || cu.role === 'principal' ? ['all'] : [],
      institution_id: cleanInst,
      mobile: cu.mobile || '',
      email: cu.email || '',
      subtitle: `${getRoleLabelBn(cu.role)} • ${cu.username || cu.id}`,
      roleLabelBn: getRoleLabelBn(cu.role),
      portalView: cu.role === 'teacher' ? 'teacher_portal' : 'dashboard',
      loginDisabled: false,
      inactive: Boolean(cu.status && cu.status.toLowerCase() !== 'active'),
      knownAliases: [cu.id, cu.username, cu.email].filter(Boolean) as string[],
      knownSecrets: [],
    });
  }

  for (const defUser of DEFAULT_SYSTEM_USERS) {
    if (defUser.role === 'super_admin' || isProtectedRootAccountId(defUser.id)) continue;
    if (resolveInstitutionStringId(defUser.institution_id || 'inst-001') !== cleanInst) continue;
    if (
      handledSystemCanonicalIds.has(defUser.id.toLowerCase()) ||
      (defUser.username && handledSystemCanonicalIds.has(defUser.username.toLowerCase()))
    ) {
      continue;
    }
    const sysAliases = getSystemAccountAliases(defUser.id);
    const match = matchesIdentifierOrMobile(
      cleanInput,
      normMobileInput,
      [defUser.id, defUser.username, defUser.email, ...sysAliases],
      [defUser.mobile]
    );
    if (!match.matchedText && !match.matchedMobile) continue;

    const rolesList = Array.isArray(defUser.roles) && defUser.roles.length > 0 ? defUser.roles : [defUser.role];
    addCandidate({
      key: `custom::${defUser.id}`,
      accountType: 'custom',
      uid: defUser.id,
      internalId: defUser.id,
      displayId: defUser.username || defUser.id,
      name: defUser.name,
      role: defUser.role,
      roles: rolesList,
      permissions: defUser.permissions || [],
      institution_id: cleanInst,
      mobile: defUser.mobile || '',
      email: defUser.email || '',
      subtitle: `${getRoleLabelBn(defUser.role)} • ${defUser.username || defUser.id}`,
      roleLabelBn: getRoleLabelBn(defUser.role),
      portalView: defUser.role === 'teacher' ? 'teacher_portal' : 'dashboard',
      loginDisabled: false,
      inactive: defUser.status !== 'active',
      knownAliases: Array.from(new Set([defUser.id, defUser.username, defUser.email, ...sysAliases].filter(Boolean) as string[])),
      knownSecrets: [],
    });
  }

  return candidates;
}

/**
 * Resolves a single target's canonical non-phone identifiers and roles within a tenant
 * for admin credential reveal / audit enforcement.
 */
export async function resolveTargetForAdminCredentialReveal(
  tenantId: string,
  targetId: string,
  displayId?: string
): Promise<{
  found: boolean;
  identifiers: string[];
  roles: string[];
  isProtectedRoot: boolean;
  name: string;
} | null> {
  const cleanInst = resolveInstitutionStringId(tenantId || 'inst-001');
  const lookupKeys = new Set<string>(
    [targetId, displayId].map((v) => String(v || '').trim().toLowerCase()).filter(Boolean)
  );
  if (lookupKeys.size === 0) return null;

  for (const k of lookupKeys) {
    if (isProtectedRootAccountId(k)) {
      return { found: true, identifiers: [], roles: ['super_admin'], isProtectedRoot: true, name: 'Super Admin' };
    }
  }

  const [tenantTeachers, tenantStaff, tenantStudents] = await Promise.all([
    getTeachers(cleanInst).catch(() => []),
    getStaff(cleanInst).catch(() => []),
    getStudents(cleanInst).catch(() => []),
  ]);

  for (const t of tenantTeachers || []) {
    const ids = collectTeacherIds(t);
    if (ids.some((id) => lookupKeys.has(id.toLowerCase()))) {
      const meta = t?.metaPayload || {};
      const roles = Array.from(
        new Set([t.role, meta.role, ...(Array.isArray(t.roles) ? t.roles : []), ...(Array.isArray(meta.roles) ? meta.roles : [])].filter(Boolean).map(String))
      );
      return {
        found: true,
        identifiers: ids,
        roles: roles.length > 0 ? roles : ['teacher'],
        isProtectedRoot: false,
        name: String(t.name_bn || meta.name_bn || t.fullNameEn || 'শিক্ষক'),
      };
    }
  }

  for (const s of tenantStaff || []) {
    const ids = collectStaffIds(s);
    if (ids.some((id) => lookupKeys.has(id.toLowerCase()))) {
      const meta = s?.metaPayload || {};
      const roles = Array.from(
        new Set([s.role, meta.role, ...(Array.isArray(s.roles) ? s.roles : []), ...(Array.isArray(meta.roles) ? meta.roles : [])].filter(Boolean).map(String))
      );
      return {
        found: true,
        identifiers: ids,
        roles: roles.length > 0 ? roles : ['office_staff'],
        isProtectedRoot: false,
        name: String(s.name_bn || meta.name_bn || s.fullNameEn || 'কর্মকর্তা'),
      };
    }
  }

  for (const st of tenantStudents || []) {
    const ids = collectStudentIds(st);
    if (ids.some((id) => lookupKeys.has(id.toLowerCase()))) {
      const meta = st?.metaPayload || {};
      return {
        found: true,
        identifiers: ids,
        roles: ['student'],
        isProtectedRoot: false,
        name: String(st.name_bn || meta.name_bn || st.fullNameEn || 'শিক্ষার্থী'),
      };
    }
  }

  for (const cu of getServerCustomUsersForTenant(cleanInst)) {
    const ids = [cu.id, cu.username, cu.email].filter(Boolean).map(String);
    if (ids.some((id) => lookupKeys.has(id.toLowerCase()))) {
      const roles = Array.from(new Set([cu.role, ...(cu.roles || [])].filter(Boolean)));
      return {
        found: true,
        identifiers: ids,
        roles,
        isProtectedRoot: roles.includes('super_admin') || isProtectedRootAccountId(cu.id),
        name: cu.name || cu.username || cu.id,
      };
    }
  }

  for (const defUser of DEFAULT_SYSTEM_USERS) {
    if (resolveInstitutionStringId(defUser.institution_id || 'inst-001') !== cleanInst) continue;
    const ids = Array.from(
      new Set([defUser.id, defUser.username, defUser.email, ...getSystemAccountAliases(defUser.id)].filter(Boolean).map(String))
    );
    if (ids.some((id) => lookupKeys.has(id.toLowerCase()))) {
      const roles = Array.from(new Set([defUser.role, ...(defUser.roles || [])].filter(Boolean)));
      return {
        found: true,
        identifiers: ids,
        roles,
        isProtectedRoot: roles.includes('super_admin') || isProtectedRootAccountId(defUser.id),
        name: defUser.name,
      };
    }
  }

  return null;
}
