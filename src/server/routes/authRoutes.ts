import type { Express } from 'express';
import {
  requireAuth,
  verifyTenantGuard,
  ensureAuthStoresHydrated,
  validateSessionEligibility,
  issueServerSession,
  revokeServerSession,
  setServerUserPasswordHash,
  setServerUserPasswordWithVaultAsync,
  registerServerCustomUser,
  removeServerCustomUser,
  blockAccountLoginIdentifiers,
  restoreAccountAccess,
  resolveFirebaseUserAuthority,
  canManageTargetAccount,
  isProtectedRootAccountId,
  signAccountSelectionToken,
  verifyAccountSelectionToken,
  INSTITUTION_ADMIN_ROLES,
  DELETE_AUTHORITY_ROLES,
  SEED_DEFAULT_PASSWORD_HASH,
  type AuthRequest,
} from '../../middleware/auth.ts';
import {
  extractSessionCookie,
  setSessionCookie,
  clearSessionCookie,
  hashPasswordScrypt,
  isSafeCookieMutationRequest,
} from '../../middleware/authCrypto.ts';
import { getVaultCredentialAsync } from '../../middleware/credentialVault.ts';
import { getOrCreateUser } from '../../db/users.ts';
import { getStudents } from '../../db/students.ts';
import { getTeachers, getStaff } from '../../db/teachers.ts';
import { extractTenantId, resolveInstitutionStringId } from '../../db/tenant.ts';
import {
  rateLimiter,
  loginRateLimiter,
  extractClientIp,
  recordFailedLogin,
  recordSuccessfulLogin,
} from '../../middleware/security.ts';
import { resolveAuthorizedTenantId } from '../serverHelpers.ts';
import { sendSafeErrorResponse } from '../concurrencyLock.ts';
import { evaluateTenantAccessPolicy } from '../tenantPolicyGuard.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import {
  ensureTenantCredentialsProvisioned,
  resolveCandidateAccountsForLogin,
  resolveTargetForAdminCredentialReveal,
  collectTeacherIds,
  collectStaffIds,
  collectStudentIds,
  getRoleLabelBn,
  type ResolvedLoginCandidate,
} from '../authAccountResolver.ts';
import { ALLOWED_SYSTEM_ROLES } from '../studentAdmissionValidators.ts';

function formatAuthUserPayload(candidate: ResolvedLoginCandidate, finalRole: string, finalRoles: string[]) {
  return {
    id: candidate.uid,
    internal_id: candidate.internalId,
    displayId: candidate.displayId,
    username: candidate.accountType === 'custom' ? candidate.displayId : undefined,
    name: candidate.name,
    type:
      candidate.accountType === 'super_admin'
        ? 'admin'
        : candidate.accountType === 'custom'
        ? candidate.role === 'teacher'
          ? 'teacher'
          : 'staff'
        : candidate.accountType,
    role: finalRole,
    roles: finalRoles,
    permissions: candidate.permissions,
    institution_id: candidate.institution_id,
    mobile: candidate.mobile,
    email: candidate.email,
    ...(candidate.student_id ? { student_id: candidate.student_id } : {}),
    ...(candidate.guardian_id ? { guardian_id: candidate.guardian_id } : {}),
    portalView: candidate.portalView,
  };
}

export function registerAuthRoutes(app: Express) {
  // User Profile Route with Login Rate Limiter & Brute-force Shield
  app.post('/api/users/login', loginRateLimiter, requireAuth, async (req: AuthRequest, res) => {
    const clientIp = extractClientIp(req);
    try {
      if (!req.user) {
        recordFailedLogin(clientIp);
        return res.status(401).json({ error: 'Unauthorized' });
      }
      const tenantId = extractTenantId(req);
      const authority = resolveFirebaseUserAuthority(req.user as any, tenantId);
      if (!authority) {
        recordFailedLogin(clientIp, req.user.uid);
        return res.status(403).json({
          success: false,
          error: 'Forbidden: এই ইমেইল বা অ্যাকাউন্টের জন্য কোনো অ্যাডমিন বা সিস্টেম রোল বরাদ্দ নেই।',
        });
      }
      const isSuperAuthority = Boolean(
        authority.is_super_admin ||
          authority.role === 'super_admin' ||
          (Array.isArray(authority.roles) && authority.roles.includes('super_admin'))
      );
      const policy = await evaluateTenantAccessPolicy(
        authority.institution_id || tenantId || 'inst-001',
        clientIp,
        isSuperAuthority
      );
      if (!policy.allowed) {
        return res.status(policy.status || 403).json({
          success: false,
          code: policy.code,
          error: policy.error || 'Access blocked by institution security policy',
        });
      }
      const user = await getOrCreateUser(req.user.uid, (req.user as any).email || '');
      const { token: sessionToken, session } = issueServerSession({
        uid: user.uid,
        name: user.email || user.uid,
        role: authority.role,
        roles: authority.roles,
        institution_id: authority.institution_id,
      });
      recordSuccessfulLogin(clientIp, user.uid);
      const cookieMaxAgeSec = Math.max(60, Math.floor((session.expiresAt - session.issuedAt) / 1000));
      setSessionCookie(res, sessionToken, req, cookieMaxAgeSec);
      res.json({ success: true, user: { ...user, role: authority.role, institution_id: authority.institution_id }, sessionToken, session });
    } catch (error: any) {
      recordFailedLogin(clientIp);
      console.error('Failed to sync user:', error);
      return sendSafeErrorResponse(res, error, 'ব্যবহারকারী লগইন সিঙ্ক করা যায়নি।');
    }
  });

  // Server-Side HMAC-SHA256 Session Issuance & Verification Route (Server-First + Multi-Account Picker)
  app.post('/api/auth/session', loginRateLimiter, async (req, res) => {
    const clientIp = extractClientIp(req);
    const rawUid = String(req.body?.uid || '').trim();
    try {
      await ensureAuthStoresHydrated();
      const tenantId = extractTenantId(req);
      const {
        uid,
        name,
        role,
        roles,
        institution_id,
        password,
        selectionToken,
        selectedAccountKey,
      } = req.body || {};
      const resolvedInst = resolveInstitutionStringId(institution_id || tenantId || 'inst-001');
      const cleanUid = String(uid || '').trim();
      const existingSessionToken = String(
        req.headers['x-session-token'] || extractSessionCookie(req) || req.body?.sessionToken || ''
      );
      const hasPasswordAttempt = typeof password === 'string' && password.trim().length > 0;

      // Helper to finalize session issuance after candidate & eligibility pass
      const finalizeCandidateSession = async (
        candidate: ResolvedLoginCandidate,
        cleanRole: string,
        cleanRoles: string[],
        allowExtendedPortalTtl: boolean
      ) => {
        const isSuperEligible = Boolean(
          cleanRole === 'super_admin' || (Array.isArray(cleanRoles) && cleanRoles.includes('super_admin'))
        );
        const policy = await evaluateTenantAccessPolicy(resolvedInst, clientIp, isSuperEligible);
        if (!policy.allowed) {
          return res.status(policy.status || 403).json({
            success: false,
            code: policy.code,
            error: policy.error || 'Access blocked by institution security policy',
          });
        }

        const { token, session } = issueServerSession({
          uid: candidate.uid,
          name: candidate.name || String(name || candidate.uid),
          role: cleanRole,
          roles: cleanRoles,
          institution_id: resolvedInst,
          allowExtendedPortalTtl,
        });

        recordSuccessfulLogin(clientIp, candidate.uid);
        const cookieMaxAgeSec = Math.max(60, Math.floor((session.expiresAt - session.issuedAt) / 1000));
        setSessionCookie(res, token, req, cookieMaxAgeSec);
        return res.json({
          success: true,
          sessionToken: token,
          session,
          user: formatAuthUserPayload(candidate, cleanRole, cleanRoles),
        });
      };

      // Step A: Complete Multi-Account Picker Selection (password already verified in Step B)
      const cleanSelectionToken = String(selectionToken || '').trim();
      const cleanSelectedKey = String(selectedAccountKey || '').trim();
      if (cleanSelectionToken && cleanSelectedKey) {
        const selPayload = verifyAccountSelectionToken(cleanSelectionToken);
        if (!selPayload) {
          return res.status(401).json({
            success: false,
            error: 'অ্যাকাউন্ট নির্বাচনের সময় শেষ হয়ে গেছে। অনুগ্রহ করে পুনরায় লগইন করুন।',
          });
        }
        if (
          selPayload.tenantId !== resolvedInst ||
          !selPayload.allowedKeys.includes(cleanSelectedKey)
        ) {
          recordFailedLogin(clientIp, selPayload.identifier);
          return res.status(403).json({
            success: false,
            error: 'Forbidden: নির্বাচিত অ্যাকাউন্টটি বৈধ নয়।',
          });
        }
        const candidates = await resolveCandidateAccountsForLogin(resolvedInst, selPayload.identifier);
        const chosen = candidates.find((c) => c.key === cleanSelectedKey);
        if (!chosen) {
          return res.status(404).json({
            success: false,
            error: 'নির্বাচিত অ্যাকাউন্টটি পাওয়া যায়নি।',
          });
        }
        if (chosen.loginDisabled) {
          recordFailedLogin(clientIp, chosen.uid);
          return res.status(403).json({
            success: false,
            error: 'Forbidden: এই অ্যাকাউন্টের পোর্টাল লগইন এক্সেস বাতিল করা হয়েছে।',
          });
        }
        if (chosen.inactive) {
          recordFailedLogin(clientIp, chosen.uid);
          return res.status(403).json({
            success: false,
            error: 'Forbidden: এই অ্যাকাউন্টটি বর্তমানে নিষ্ক্রিয় (Inactive) রয়েছে।',
          });
        }
        const isExtended =
          !isProtectedRootAccountId(chosen.uid) &&
          !chosen.uid.toLowerCase().startsWith('usr-admin-') &&
          chosen.roles.every((r) => r === 'student' || r === 'guardian' || r === 'teacher');
        return await finalizeCandidateSession(chosen, chosen.role, chosen.roles, isExtended);
      }

      if (!cleanUid) {
        return res.status(400).json({
          success: false,
          error: 'অনুগ্রহ করে ইউজার আইডি অথবা মোবাইল নম্বর দিন।',
        });
      }

      // Ensure all existing tenant records have auto-provisioned 6-digit random PINs persisted
      await ensureTenantCredentialsProvisioned(resolvedInst);

      // Resolve all matching candidates in this tenant (ID / username / email / normalized mobile)
      const candidates = await resolveCandidateAccountsForLogin(resolvedInst, cleanUid);

      if (candidates.length === 0) {
        // Allow silent cookie refresh for an already-valid session token (e.g. super_admin cross-tenant)
        if (!hasPasswordAttempt && existingSessionToken) {
          const fallbackEligibility = validateSessionEligibility({
            uid: cleanUid,
            role,
            roles,
            institution_id: resolvedInst,
            password,
            existingSessionToken,
          });
          if (fallbackEligibility.valid) {
            const isSuperEligible = Boolean(
              fallbackEligibility.cleanRole === 'super_admin' ||
                (Array.isArray(fallbackEligibility.cleanRoles) &&
                  fallbackEligibility.cleanRoles.includes('super_admin'))
            );
            const policy = await evaluateTenantAccessPolicy(resolvedInst, clientIp, isSuperEligible);
            if (!policy.allowed) {
              return res.status(policy.status || 403).json({
                success: false,
                code: policy.code,
                error: policy.error || 'Access blocked by institution security policy',
              });
            }
            const { token, session } = issueServerSession({
              uid: cleanUid,
              name: String(name || cleanUid),
              role: fallbackEligibility.cleanRole,
              roles: fallbackEligibility.cleanRoles,
              institution_id: resolvedInst,
              allowExtendedPortalTtl: fallbackEligibility.isAutoLogoutExemptSession,
            });
            recordSuccessfulLogin(clientIp, cleanUid);
            const cookieMaxAgeSec = Math.max(60, Math.floor((session.expiresAt - session.issuedAt) / 1000));
            setSessionCookie(res, token, req, cookieMaxAgeSec);
            return res.json({ success: true, sessionToken: token, session });
          }
        }
        if (hasPasswordAttempt) {
          recordFailedLogin(clientIp, cleanUid);
        }
        return res.status(401).json({
          success: false,
          error: 'এই আইডি বা মোবাইল নম্বরের কোনো অ্যাকাউন্ট পাওয়া যায়নি।',
        });
      }

      const activeCandidates = candidates.filter((c) => !c.loginDisabled && !c.inactive);
      if (activeCandidates.length === 0) {
        const allDisabled = candidates.every((c) => c.loginDisabled);
        if (hasPasswordAttempt) {
          recordFailedLogin(clientIp, cleanUid);
        }
        return res.status(403).json({
          success: false,
          error: allDisabled
            ? 'Forbidden: এই অ্যাকাউন্টের পোর্টাল লগইন এক্সেস বাতিল করা হয়েছে। অ্যাডমিনের সাথে যোগাযোগ করুন।'
            : 'Forbidden: এই অ্যাকাউন্টটি বর্তমানে নিষ্ক্রিয় (Inactive) রয়েছে।',
        });
      }

      const matchedEntries: Array<{
        candidate: ResolvedLoginCandidate;
        cleanRole: string;
        cleanRoles: string[];
        isAutoLogoutExemptSession: boolean;
      }> = [];
      let bestErrorStatus = 401;
      let bestErrorMessage = '';

      for (const candidate of activeCandidates) {
        const eligibility = validateSessionEligibility({
          uid: candidate.uid,
          role: candidate.role,
          roles: candidate.roles,
          institution_id: candidate.institution_id,
          knownRecordRole: candidate.role,
          knownRecordRoles: candidate.roles,
          knownSecrets: candidate.knownSecrets,
          knownAliases: candidate.knownAliases,
          password,
          existingSessionToken,
        });
        if (eligibility.valid) {
          matchedEntries.push({
            candidate,
            cleanRole: eligibility.cleanRole,
            cleanRoles: eligibility.cleanRoles,
            isAutoLogoutExemptSession: Boolean(eligibility.isAutoLogoutExemptSession),
          });
        } else {
          const st = eligibility.status || (eligibility.error?.startsWith('Forbidden:') ? 403 : 401);
          if (st === 403 || !bestErrorMessage) {
            bestErrorStatus = st;
            bestErrorMessage = eligibility.error || '';
          }
        }
      }

      if (matchedEntries.length === 0) {
        if (hasPasswordAttempt || bestErrorStatus === 403) {
          recordFailedLogin(clientIp, cleanUid);
        }
        return res.status(bestErrorStatus).json({
          success: false,
          error:
            bestErrorStatus === 403
              ? bestErrorMessage || 'Forbidden: এই অ্যাকাউন্টের লগইন অনুমোদিত নয়।'
              : 'ভুল পাসওয়ার্ড বা পিন! সঠিক পাসওয়ার্ড দিন অথবা অ্যাডমিনের কাছ থেকে ৬-অঙ্কের পিন জেনে নিন।',
        });
      }

      if (matchedEntries.length === 1) {
        const single = matchedEntries[0];
        return await finalizeCandidateSession(
          single.candidate,
          single.cleanRole,
          single.cleanRoles,
          single.isAutoLogoutExemptSession
        );
      }

      // If silent refresh (no password) matched multiple candidates, prefer matching uid/role
      if (!hasPasswordAttempt) {
        const reqRole = String(role || '').trim();
        const preferred =
          matchedEntries.find((m) => m.candidate.uid === cleanUid && (!reqRole || m.cleanRole === reqRole)) ||
          matchedEntries.find((m) => reqRole && m.cleanRole === reqRole) ||
          matchedEntries[0];
        return await finalizeCandidateSession(
          preferred.candidate,
          preferred.cleanRole,
          preferred.cleanRoles,
          preferred.isAutoLogoutExemptSession
        );
      }

      // Multiple accounts share this identifier + matching password -> return signed Account Picker payload
      const pickerToken = signAccountSelectionToken(
        resolvedInst,
        cleanUid,
        matchedEntries.map((m) => m.candidate.key)
      );
      return res.json({
        success: false,
        requiresAccountSelection: true,
        selectionToken: pickerToken,
        accounts: matchedEntries.map((m) => ({
          key: m.candidate.key,
          displayId: m.candidate.displayId,
          name: m.candidate.name,
          role: m.cleanRole,
          roleLabelBn: m.candidate.roleLabelBn,
          subtitle: m.candidate.subtitle,
          accountType: m.candidate.accountType,
        })),
      });
    } catch (error: any) {
      recordFailedLogin(clientIp, rawUid);
      return sendSafeErrorResponse(res, error, 'সেশন তৈরি করা যায়নি।');
    }
  });

  // Server-Side Password Hash & Custom User Registry Sync Route (for authenticated users/admins)
  app.post('/api/auth/password-sync', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      await ensureAuthStoresHydrated();
      const callerRole = String(req.user?.role || '');
      const callerRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
        ? (req.user as any).roles.map((r: any) => String(r))
        : (callerRole ? [callerRole] : []);
      const callerUid = String(req.user?.uid || '');
      const isSuperCaller = Boolean(req.user?.is_super_admin || callerRole === 'super_admin' || callerRoles.includes('super_admin'));
      const isAdminCaller = isSuperCaller || callerRoles.some((r) => INSTITUTION_ADMIN_ROLES.includes(r));
      const hasDeleteAuthorityCaller = isSuperCaller || callerRoles.some((r) => DELETE_AUTHORITY_ROLES.includes(r));

      const targetUid = String(req.body?.userId || callerUid).trim();
      const targetUsername = req.body?.username ? String(req.body.username).trim() : '';
      const targetEmail = req.body?.email ? String(req.body.email).trim() : '';
      const targetMobile = req.body?.mobile ? String(req.body.mobile).trim() : '';
      const rawPlainPassword = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
      const newHash = rawPlainPassword
        ? hashPasswordScrypt(rawPlainPassword)
        : String(req.body?.passwordHash || '').trim();
      const action = String(req.body?.action || 'upsert').trim();
      const targetInst = resolveAuthorizedTenantId(req);

      if (!targetUid || targetUid.length > 128) {
        return res.status(400).json({ success: false, error: 'Valid userId is required' });
      }

      if (action === 'delete' || action === 'revoke_login' || action === 'restore_login') {
        if (!hasDeleteAuthorityCaller) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: শুধু সুপার এডমিন, প্রতিষ্ঠান এডমিন ও প্রধান শিক্ষক ইউজার ডিলিট বা লগইন নিয়ন্ত্রণ করতে পারেন।',
          });
        }
        const callerLower = callerUid.toLowerCase();
        const candidateIds = [targetUid, targetUsername, targetEmail, targetMobile].filter(Boolean);
        if (action !== 'restore_login' && callerLower && candidateIds.some((id) => id.toLowerCase() === callerLower)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: আপনি নিজের লগইন করা অ্যাকাউন্ট ডিলিট বা বাতিল করতে পারবেন না।',
          });
        }
        if (action !== 'restore_login' && candidateIds.some((id) => isProtectedRootAccountId(id))) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: মূল সুপার অ্যাডমিন অ্যাকাউন্ট ডিলিট বা বাতিল করা যাবে না।',
          });
        }
        if (!isSuperCaller) {
          for (const ident of candidateIds) {
            const check = canManageTargetAccount(req.user, ident, targetInst);
            if (!check.allowed) {
              return res.status(403).json({ success: false, error: check.error });
            }
          }
        }
        if (action === 'delete') {
          removeServerCustomUser(targetUid, [targetUsername, targetEmail, targetMobile], targetInst);
        } else if (action === 'revoke_login') {
          blockAccountLoginIdentifiers(candidateIds, targetInst);
        } else {
          restoreAccountAccess(candidateIds, targetInst);
        }
        return res.json({ success: true });
      }

      if (!isAdminCaller && targetUid !== callerUid) {
        return res.status(403).json({ success: false, error: 'Forbidden: Cannot change another user\'s password' });
      }

      // Block non-super-admin institutional admins from modifying super_admin, top-level admin, or cross-tenant accounts/aliases
      const upsertCandidateIds = [targetUid, targetUsername, targetEmail, targetMobile].filter(Boolean);
      if (isAdminCaller && !isSuperCaller) {
        for (const ident of upsertCandidateIds) {
          const aliasCheck = canManageTargetAccount(req.user, ident, targetInst);
          if (!aliasCheck.allowed) {
            return res.status(403).json({ success: false, error: aliasCheck.error });
          }
        }
      }

      if (newHash) {
        if (newHash.length < 6 || newHash.length > 256) {
          return res.status(400).json({ success: false, error: 'Invalid password digest format' });
        }
        if (!isSuperCaller && upsertCandidateIds.some((ident) => isProtectedRootAccountId(ident))) {
          return res.status(403).json({ success: false, error: 'Forbidden: Only super_admin can update root admin credentials' });
        }

        // Gather unique non-phone login aliases in this tenant (never match on shared mobiles or shared guardian_id)
        const linkedAliases: string[] = [];
        if (isAdminCaller && targetUsername) linkedAliases.push(targetUsername);
        if (isAdminCaller && targetEmail) linkedAliases.push(targetEmail);
        try {
          const lookupIds = new Set<string>(
            [targetUid, targetUsername, targetEmail].filter(Boolean).map((v) => v.toLowerCase())
          );
          const [tenantStudents, tenantTeachers, tenantStaff] = await Promise.all([
            getStudents(targetInst),
            getTeachers(targetInst),
            getStaff(targetInst),
          ]);
          for (const st of tenantStudents || []) {
            const ids = collectStudentIds(st);
            if (ids.some((id) => lookupIds.has(id.toLowerCase()))) {
              linkedAliases.push(...ids);
            }
          }
          for (const tc of tenantTeachers || []) {
            const ids = collectTeacherIds(tc);
            if (ids.some((id) => lookupIds.has(id.toLowerCase()))) {
              const tcRoles = [
                tc.role,
                tc.metaPayload?.role,
                ...(Array.isArray(tc.roles) ? tc.roles : []),
                ...(Array.isArray(tc.metaPayload?.roles) ? tc.metaPayload.roles : []),
              ].map((r) => String(r || ''));
              const isSelfTeacher = ids.some((id) => id.toLowerCase() === callerUid.toLowerCase());
              if (
                !hasDeleteAuthorityCaller &&
                !isSelfTeacher &&
                tcRoles.some((r) => r === 'institution_admin' || r === 'principal' || r === 'super_admin')
              ) {
                return res.status(403).json({
                  success: false,
                  error: 'Forbidden: প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষকের পাসওয়ার্ড পরিবর্তন করার অনুমতি আপনার নেই।',
                });
              }
              linkedAliases.push(...ids);
            }
          }
          for (const sf of tenantStaff || []) {
            const ids = collectStaffIds(sf);
            if (ids.some((id) => lookupIds.has(id.toLowerCase()))) {
              const sfRoles = [
                sf.role,
                sf.metaPayload?.role,
                ...(Array.isArray(sf.roles) ? sf.roles : []),
                ...(Array.isArray(sf.metaPayload?.roles) ? sf.metaPayload.roles : []),
              ].map((r) => String(r || ''));
              const isSelfStaff = ids.some((id) => id.toLowerCase() === callerUid.toLowerCase());
              if (
                !hasDeleteAuthorityCaller &&
                !isSelfStaff &&
                sfRoles.some((r) => r === 'institution_admin' || r === 'principal' || r === 'super_admin')
              ) {
                return res.status(403).json({
                  success: false,
                  error: 'Forbidden: প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষকের পাসওয়ার্ড পরিবর্তন করার অনুমতি আপনার নেই।',
                });
              }
              linkedAliases.push(...ids);
            }
          }
        } catch {
          // Proceed with provided aliases if DB lookup fails
        }

        // Strictly require & verify currentPassword on server whenever a user changes their own password
        const isSelfPasswordChange = Boolean(req.body?.isSelfChange) || !isAdminCaller;
        const currentPlainPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword.trim() : '';
        if (isSelfPasswordChange) {
          if (!currentPlainPassword) {
            return res.status(400).json({
              success: false,
              error: 'নিরাপত্তার জন্য বর্তমান পাসওয়ার্ড প্রদান করা আবশ্যক।',
            });
          }
          await ensureTenantCredentialsProvisioned(targetInst);
          const selfCheck = validateSessionEligibility({
            uid: targetUid,
            role: callerRole || 'student',
            roles: callerRoles,
            institution_id: targetInst,
            knownRecordRole: callerRole || 'student',
            knownRecordRoles: callerRoles,
            knownAliases: linkedAliases,
            password: currentPlainPassword,
          });
          if (!selfCheck.valid) {
            return res.status(401).json({
              success: false,
              error: 'বর্তমান পাসওয়ার্ডটি সঠিক নয়।',
            });
          }
        }

        const passwordScopeInst = isProtectedRootAccountId(targetUid) ? undefined : targetInst;
        await setServerUserPasswordWithVaultAsync({
          uid: targetUid,
          passOrHash: newHash,
          plainPassword: rawPlainPassword || undefined,
          institutionId: passwordScopeInst,
          extraAliases: linkedAliases,
          isUserChanged: isSelfPasswordChange,
        });

        // Re-issue a fresh session for the current device on self password change (all other devices remain revoked)
        if (isSelfPasswordChange && targetUid.toLowerCase() === callerUid.toLowerCase()) {
          const isExempt =
            !isSuperCaller &&
            !isProtectedRootAccountId(callerUid) &&
            !callerUid.toLowerCase().startsWith('usr-admin-') &&
            callerRoles.every((r) => r === 'student' || r === 'guardian' || r === 'teacher');
          const { token: freshToken, session: freshSession } = issueServerSession({
            uid: callerUid,
            name: String((req.user as any)?.name || callerUid),
            role: callerRole || 'student',
            roles: callerRoles.length > 0 ? callerRoles : [callerRole || 'student'],
            institution_id: targetInst,
            allowExtendedPortalTtl: isExempt,
          });
          const cookieMaxAgeSec = Math.max(60, Math.floor((freshSession.expiresAt - freshSession.issuedAt) / 1000));
          setSessionCookie(res, freshToken, req, cookieMaxAgeSec);
          return res.json({ success: true, sessionToken: freshToken, session: freshSession });
        }
      }

      // If an admin is registering or updating a custom user's role metadata, persist it in the server registry
      if (isAdminCaller && req.body?.role) {
        const requestedRole = String(req.body.role).trim();
        const requestedRoles: string[] = Array.isArray(req.body.roles)
          ? Array.from(new Set<string>(req.body.roles.map((r: unknown) => String(r || '').trim()).filter(Boolean)))
          : [requestedRole];
        if (!ALLOWED_SYSTEM_ROLES.has(requestedRole) || requestedRoles.length === 0 || requestedRoles.some((r) => !ALLOWED_SYSTEM_ROLES.has(r))) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ সিস্টেম রোল প্রদান করা হয়েছে।',
          });
        }
        if (!isSuperCaller && (requestedRole === 'super_admin' || requestedRoles.includes('super_admin'))) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: Only super_admin can register a super_admin user',
          });
        }
        const requestsTopAdminRole =
          requestedRole === 'institution_admin' ||
          requestedRole === 'principal' ||
          requestedRoles.includes('institution_admin') ||
          requestedRoles.includes('principal');
        if (!hasDeleteAuthorityCaller && requestsTopAdminRole) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: শুধুমাত্র সুপার অ্যাডমিন, প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষক শীর্ষ অ্যাডমিন/অধ্যক্ষ রোল নির্ধারণ করতে পারেন।',
          });
        }
        if (!isSuperCaller && targetUid.toLowerCase() === callerUid.toLowerCase()) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: আপনি নিজে নিজের সিস্টেম রোল পরিবর্তন করতে পারবেন না।',
          });
        }
        registerServerCustomUser({
          id: targetUid,
          name: req.body.name ? String(req.body.name).trim() : undefined,
          username: targetUsername || undefined,
          email: req.body.email !== undefined ? String(req.body.email).trim() : undefined,
          mobile: req.body.mobile !== undefined ? String(req.body.mobile).trim() : undefined,
          status: req.body.status ? String(req.body.status).trim() : undefined,
          role: requestedRole,
          roles: requestedRoles,
          institution_id: targetInst,
        });
      }

      res.json({ success: true });
    } catch (err: any) {
      return sendSafeErrorResponse(res, err, 'পাসওয়ার্ড বা ইউজার তথ্য সিঙ্ক করা যায়নি।');
    }
  });

  // Admin-Only Tenant-Scoped Encrypted Credential Reveal (Audit Logged)
  app.post(
    '/api/auth/credentials/reveal',
    rateLimiter(60_000, 60, 'credential_reveal'),
    verifyTenantGuard,
    async (req: AuthRequest, res) => {
      try {
        await ensureAuthStoresHydrated();
        const callerRole = String(req.user?.role || '');
        const callerRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
          ? (req.user as any).roles.map(String)
          : (callerRole ? [callerRole] : []);
        const isSuperCaller = Boolean(req.user?.is_super_admin || callerRole === 'super_admin' || callerRoles.includes('super_admin'));
        const isAdminCaller = isSuperCaller || callerRoles.some((r) => INSTITUTION_ADMIN_ROLES.includes(r));
        const hasDeleteAuthorityCaller = isSuperCaller || callerRoles.some((r) => DELETE_AUTHORITY_ROLES.includes(r));

        if (!isAdminCaller) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: শুধুমাত্র অনুমোদিত অ্যাডমিন পাসওয়ার্ড দেখতে পারেন।',
          });
        }

        const targetInst = resolveAuthorizedTenantId(req);
        const targetId = String(req.body?.targetUserId || req.body?.targetId || '').trim();
        const displayId = String(req.body?.displayId || '').trim();
        if (!targetId && !displayId) {
          return res.status(400).json({ success: false, error: 'বৈধ ইউজার আইডি প্রদান করুন।' });
        }

        await ensureTenantCredentialsProvisioned(targetInst, { force: true });
        const resolved = await resolveTargetForAdminCredentialReveal(targetInst, targetId || displayId, displayId);
        if (!resolved) {
          return res.status(404).json({ success: false, error: 'এই প্রতিষ্ঠানে সংশ্লিষ্ট ইউজার খুঁজে পাওয়া যায়নি।' });
        }
        if (resolved.isProtectedRoot) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: সুপার অ্যাডমিনের গোপন পাসওয়ার্ড প্রদর্শন করা যাবে না।',
          });
        }
        const targetIsTopAdmin = resolved.roles.some((r) => r === 'institution_admin' || r === 'principal' || r === 'super_admin');
        if (!isSuperCaller && targetIsTopAdmin && !hasDeleteAuthorityCaller) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: প্রতিষ্ঠান অ্যাডমিন বা প্রধান শিক্ষকের পাসওয়ার্ড দেখার অনুমতি আপনার নেই।',
          });
        }
        if (!isSuperCaller) {
          for (const ident of [targetId, displayId].filter(Boolean)) {
            const check = canManageTargetAccount(req.user, ident, targetInst);
            if (!check.allowed) {
              return res.status(403).json({ success: false, error: check.error });
            }
          }
        }

        const vaultData = await getVaultCredentialAsync(targetInst, resolved.identifiers);
        await appendServerAuditLog(req, {
          institution_id: targetInst,
          action_type: 'VIEW',
          module: 'USER_SECURITY',
          target_id: displayId || targetId,
          severity: 'medium',
          compliance_tag: 'ADMIN_CREDENTIAL_REVEAL',
          details: `অ্যাডমিন "${req.user?.uid}" ইউজার "${resolved.name}" (${displayId || targetId})-এর পিন/পাসওয়ার্ড যাচাই করেছেন।`,
        });

        return res.json({
          success: true,
          credential: vaultData?.password || null,
          password: vaultData?.password || null,
          updatedAt: vaultData?.updatedAt || null,
          isUserChanged: Boolean(vaultData?.isUserChanged),
        });
      } catch (err: any) {
        return sendSafeErrorResponse(res, err, 'পাসওয়ার্ড তথ্য লোড করা যায়নি।');
      }
    }
  );

  // Admin-Only Tenant-Scoped Batch Credentials Fetch (for Credentials Sheet Printing)
  app.post(
    '/api/auth/credentials/batch',
    rateLimiter(60_000, 15, 'credential_batch'),
    verifyTenantGuard,
    async (req: AuthRequest, res) => {
      try {
        await ensureAuthStoresHydrated();
        const callerRole = String(req.user?.role || '');
        const callerRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
          ? (req.user as any).roles.map(String)
          : (callerRole ? [callerRole] : []);
        const isSuperCaller = Boolean(req.user?.is_super_admin || callerRole === 'super_admin' || callerRoles.includes('super_admin'));
        const isAdminCaller = isSuperCaller || callerRoles.some((r) => INSTITUTION_ADMIN_ROLES.includes(r));
        const hasDeleteAuthorityCaller = isSuperCaller || callerRoles.some((r) => DELETE_AUTHORITY_ROLES.includes(r));

        if (!isAdminCaller) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: শুধুমাত্র অনুমোদিত অ্যাডমিন ক্রেডেনশিয়াল শিট দেখতে পারেন।',
          });
        }

        const targetInst = resolveAuthorizedTenantId(req);
        await ensureTenantCredentialsProvisioned(targetInst, { force: true });

        const credentials: Record<string, string> = {};
        const items: Array<{
          id: string;
          displayId: string;
          name: string;
          role: string;
          roleLabelBn: string;
          mobile: string;
          credential: string;
        }> = [];

        const includeTypes = Array.isArray(req.body?.includeTypes) ? req.body.includeTypes.map(String) : [];
        if (includeTypes.length > 0) {
          const isActiveRecord = (rec: any) => {
            const disabled = Boolean(rec?.login_disabled || rec?.metaPayload?.login_disabled);
            const st = String(rec?.status || rec?.metaPayload?.status || 'active').toLowerCase();
            return !disabled && (!st || st === 'active');
          };

          if (includeTypes.includes('teacher')) {
            const tenantTeachers = await getTeachers(targetInst);
            for (const t of tenantTeachers || []) {
              if (!isActiveRecord(t)) continue;
              const meta = t?.metaPayload || {};
              const tId = String(t.id || meta.id || '').trim();
              const dId = String(t.teacher_id || t.teacherId || meta.teacher_id || tId).trim();
              const ids = collectTeacherIds(t);
              if (ids.length === 0 || ids.some((id) => isProtectedRootAccountId(id))) continue;
              const roles = Array.from(
                new Set([t.role, meta.role, ...(Array.isArray(t.roles) ? t.roles : []), ...(Array.isArray(meta.roles) ? meta.roles : [])].filter(Boolean).map(String))
              );
              const targetIsTopAdmin = roles.some((r) => r === 'institution_admin' || r === 'principal' || r === 'super_admin');
              if (roles.includes('super_admin')) continue;
              if (!isSuperCaller && targetIsTopAdmin && !hasDeleteAuthorityCaller) continue;
              const vaultData = await getVaultCredentialAsync(targetInst, ids);
              if (vaultData?.password) {
                credentials[dId] = vaultData.password;
                credentials[tId] = vaultData.password;
                const primaryRole = roles[0] || 'teacher';
                items.push({
                  id: tId,
                  displayId: dId,
                  name: String(t.name_bn || meta.name_bn || t.fullNameEn || 'শিক্ষক'),
                  role: primaryRole,
                  roleLabelBn: t.designation || meta.designation || getRoleLabelBn(primaryRole),
                  mobile: String(t.mobile || meta.mobile || '-'),
                  credential: vaultData.password,
                });
              }
            }
          }

          if (includeTypes.includes('staff')) {
            const tenantStaff = await getStaff(targetInst);
            for (const st of tenantStaff || []) {
              if (!isActiveRecord(st)) continue;
              const meta = st?.metaPayload || {};
              const sId = String(st.id || meta.id || '').trim();
              const dId = String(st.employee_id || st.staff_id || meta.employee_id || sId).trim();
              const ids = collectStaffIds(st);
              if (ids.length === 0 || ids.some((id) => isProtectedRootAccountId(id))) continue;
              const roles = Array.from(
                new Set([st.role, meta.role, ...(Array.isArray(st.roles) ? st.roles : []), ...(Array.isArray(meta.roles) ? meta.roles : [])].filter(Boolean).map(String))
              );
              const targetIsTopAdmin = roles.some((r) => r === 'institution_admin' || r === 'principal' || r === 'super_admin');
              if (roles.includes('super_admin')) continue;
              if (!isSuperCaller && targetIsTopAdmin && !hasDeleteAuthorityCaller) continue;
              const vaultData = await getVaultCredentialAsync(targetInst, ids);
              if (vaultData?.password) {
                credentials[dId] = vaultData.password;
                credentials[sId] = vaultData.password;
                const primaryRole = roles[0] || 'office_staff';
                items.push({
                  id: sId,
                  displayId: dId,
                  name: String(st.name_bn || meta.name_bn || st.fullNameEn || 'কর্মকর্তা'),
                  role: primaryRole,
                  roleLabelBn: st.designation || meta.designation || getRoleLabelBn(primaryRole),
                  mobile: String(st.mobile || meta.mobile || '-'),
                  credential: vaultData.password,
                });
              }
            }
          }

          if (includeTypes.includes('student')) {
            const tenantStudents = await getStudents(targetInst);
            for (const s of tenantStudents || []) {
              if (!isActiveRecord(s)) continue;
              const meta = s?.metaPayload || {};
              const sId = String(s.id || meta.id || '').trim();
              const dId = String(s.student_id || s.studentId || meta.student_id || sId).trim();
              const ids = collectStudentIds(s);
              if (ids.length === 0 || ids.some((id) => isProtectedRootAccountId(id))) continue;
              const vaultData = await getVaultCredentialAsync(targetInst, ids);
              if (vaultData?.password) {
                credentials[dId] = vaultData.password;
                credentials[sId] = vaultData.password;
                const roll = s.roll_no || meta.roll_no;
                items.push({
                  id: sId,
                  displayId: dId,
                  name: String(s.name_bn || meta.name_bn || s.fullNameEn || 'শিক্ষার্থী'),
                  role: 'student',
                  roleLabelBn: roll ? `শিক্ষার্থী (রোল: ${roll})` : 'শিক্ষার্থী',
                  mobile: String(s.mobile || s.guardian_mobile || meta.guardian_mobile || '-'),
                  credential: vaultData.password,
                });
              }
            }
          }
        } else {
          const targets = Array.isArray(req.body?.targets) ? req.body.targets.slice(0, 500) : [];
          for (const item of targets) {
            const tId = String(item?.id || '').trim();
            const dId = String(item?.displayId || '').trim();
            if (!tId && !dId) continue;
            const resolved = await resolveTargetForAdminCredentialReveal(targetInst, tId || dId, dId);
            if (!resolved || resolved.isProtectedRoot) continue;
            const targetIsTopAdmin = resolved.roles.some((r) => r === 'institution_admin' || r === 'principal' || r === 'super_admin');
            if (!isSuperCaller && targetIsTopAdmin && !hasDeleteAuthorityCaller) continue;
            const vaultData = await getVaultCredentialAsync(targetInst, resolved.identifiers);
            if (vaultData?.password) {
              if (dId) credentials[dId] = vaultData.password;
              if (tId) credentials[tId] = vaultData.password;
              items.push({
                id: tId || dId,
                displayId: dId || tId,
                name: resolved.name,
                role: resolved.roles[0] || 'office_staff',
                roleLabelBn: getRoleLabelBn(resolved.roles[0] || 'office_staff'),
                mobile: '-',
                credential: vaultData.password,
              });
            }
          }
        }

        await appendServerAuditLog(req, {
          institution_id: targetInst,
          action_type: 'VIEW',
          module: 'USER_SECURITY',
          target_id: targetInst,
          severity: 'high',
          compliance_tag: 'ADMIN_CREDENTIAL_SHEET_VIEW',
          details: `অ্যাডমিন "${req.user?.uid}" প্রতিষ্ঠানের ${items.length} জন ইউজারের ক্রেডেনশিয়াল শিট দেখেছেন।`,
        });

        return res.json({ success: true, items, credentials });
      } catch (err: any) {
        return sendSafeErrorResponse(res, err, 'ক্রেডেনশিয়াল তালিকা লোড করা যায়নি।');
      }
    }
  );

  // Server-Side Session Logout & Revocation Route (clears HttpOnly cookie and revokes token)
  app.post('/api/auth/logout', async (req, res) => {
    await ensureAuthStoresHydrated();
    const headerToken = req.headers['x-session-token'] as string | undefined;
    const cookieToken = extractSessionCookie(req);
    if (!headerToken && cookieToken && !isSafeCookieMutationRequest(req)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Cross-site cookie logout blocked',
      });
    }
    const token = headerToken || cookieToken || req.body?.sessionToken;
    revokeServerSession(token);
    clearSessionCookie(res, req);
    res.json({ success: true });
  });
}
