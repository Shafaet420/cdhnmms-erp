import type { Express } from 'express';
import {
  requireAuth,
  verifyTenantGuard,
  ensureAuthStoresHydrated,
  validateSessionEligibility,
  issueServerSession,
  revokeServerSession,
  setServerUserPasswordHash,
  registerServerCustomUser,
  removeServerCustomUser,
  blockAccountLoginIdentifiers,
  restoreAccountAccess,
  resolveFirebaseUserAuthority,
  canManageTargetAccount,
  isProtectedRootAccountId,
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
import {
  resolveAuthorizedTenantId,
  matchesGuardianMobileIdentity,
} from '../serverHelpers.ts';
import { sendSafeErrorResponse } from '../concurrencyLock.ts';
import { evaluateTenantAccessPolicy } from '../tenantPolicyGuard.ts';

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

  // Server-Side HMAC-SHA256 Session Issuance & Verification Route
  app.post('/api/auth/session', loginRateLimiter, async (req, res) => {
    const clientIp = extractClientIp(req);
    const rawUid = String(req.body?.uid || '').trim();
    try {
      await ensureAuthStoresHydrated();
      const tenantId = extractTenantId(req);
      const { uid, name, role, roles, institution_id, password } = req.body || {};
      const resolvedInst = resolveInstitutionStringId(institution_id || tenantId || 'inst-001');
      const cleanUid = String(uid || '').trim();
      const existingSessionToken = String(
        req.headers['x-session-token'] || extractSessionCookie(req) || req.body?.sessionToken || ''
      );

      // Cross-check against authoritative tenant records (students, teachers, staff, and system accounts) to prevent role spoofing
      let knownRecordRole: string | null = null;
      const knownRecordRoles: string[] = [];
      const knownSecrets: string[] = [];
      const knownAliases: string[] = [];

      if (cleanUid) {
        const lowerUid = cleanUid.toLowerCase();
        if (
          lowerUid === 'usr-acct-01' ||
          lowerUid === 'accountant' ||
          lowerUid === 'usr-acct-02' ||
          lowerUid === 'accountant_duqma' ||
          lowerUid === 'usr-acct-03' ||
          lowerUid === 'accountant_alhera' ||
          lowerUid === 'usr-acct-04' ||
          lowerUid === 'accountant_likg' ||
          lowerUid === 'usr-acct-05' ||
          lowerUid === 'accountant_cmpti'
        ) {
          knownRecordRole = 'accountant';
          knownSecrets.push(SEED_DEFAULT_PASSWORD_HASH);
        }
        try {
          if (!knownRecordRole) {
            const tenantStudents = await getStudents(resolvedInst);
            const requestedGuardian =
              role === 'guardian' ||
              (Array.isArray(roles) && roles.includes('guardian')) ||
              cleanUid.toLowerCase().startsWith('grd-') ||
              cleanUid.toUpperCase().startsWith('G-');
            const directStudentMatches = (tenantStudents || []).filter((s: any) => {
              const sId = s.id || s.metaPayload?.id;
              const stdCode = s.student_id || s.studentId || s.metaPayload?.student_id;
              const admNo = s.admission_no || s.metaPayload?.admission_no;
              return sId === cleanUid || stdCode === cleanUid || admNo === cleanUid;
            });
            const matchedStudents =
              !requestedGuardian && directStudentMatches.length > 0
                ? directStudentMatches
                : (tenantStudents || []).filter((s: any) => {
                    const sId = s.id || s.metaPayload?.id;
                    const stdCode = s.student_id || s.studentId || s.metaPayload?.student_id;
                    const admNo = s.admission_no || s.metaPayload?.admission_no;
                    const gId = s.guardian_id || s.metaPayload?.guardian_id;
                    const gMob = String(
                      s.guardian_mobile || s.metaPayload?.guardian_mobile || s.mobile || s.metaPayload?.mobile || ''
                    ).trim();

                    if (sId === cleanUid || stdCode === cleanUid || admNo === cleanUid || gId === cleanUid) return true;
                    if (matchesGuardianMobileIdentity(cleanUid, gMob)) return true;
                    return false;
                  });
            if (matchedStudents.length > 0) {
              const enabledStudents = matchedStudents.filter(
                (ms: any) => !Boolean(ms.login_disabled || ms.metaPayload?.login_disabled)
              );
              if (enabledStudents.length === 0) {
                recordFailedLogin(clientIp, cleanUid);
                return res.status(403).json({
                  success: false,
                  error: 'Forbidden: এই অ্যাকাউন্টের পোর্টাল লগইন এক্সেস বাতিল করা হয়েছে।',
                });
              }
              const firstMatched = enabledStudents[0];
              knownRecordRole = requestedGuardian
                ? 'guardian'
                : firstMatched.role || firstMatched.metaPayload?.role || 'student';
              knownSecrets.push(SEED_DEFAULT_PASSWORD_HASH);
              for (const ms of enabledStudents) {
                const sId = ms.id || ms.metaPayload?.id;
                const stdCode = ms.student_id || ms.studentId || ms.metaPayload?.student_id;
                const admNo = ms.admission_no || ms.metaPayload?.admission_no;
                const mob =
                  ms.mobile ||
                  ms.metaPayload?.mobile ||
                  ms.guardian_mobile ||
                  ms.metaPayload?.guardian_mobile;
                const gMob = ms.guardian_mobile || ms.metaPayload?.guardian_mobile;
                const gId = ms.guardian_id || ms.metaPayload?.guardian_id;
                [sId, stdCode, admNo, mob, gMob, gId].forEach((al) => {
                  if (al) knownAliases.push(String(al));
                });
                if (mob) knownSecrets.push(String(mob));
                if (gMob) knownSecrets.push(String(gMob));
                if (gId) knownSecrets.push(String(gId));
                const customPass = ms.password || ms.metaPayload?.password;
                if (customPass) knownSecrets.push(String(customPass));
              }
            }
          }
          if (!knownRecordRole) {
            const tenantTeachers = await getTeachers(resolvedInst);
            const matchedTeacher = (tenantTeachers || []).find((t: any) => {
              const tMob = String(t.mobile || t.metaPayload?.mobile || '').trim();
              const tEmail = String(t.email || t.metaPayload?.email || '').trim().toLowerCase();
              return (
                String(t.id || '') === cleanUid ||
                t.teacher_id === cleanUid ||
                t.teacherId === cleanUid ||
                t.metaPayload?.teacher_id === cleanUid ||
                t.metaPayload?.id === cleanUid ||
                (tMob && matchesGuardianMobileIdentity(cleanUid, tMob)) ||
                (tEmail && tEmail === cleanUid.toLowerCase())
              );
            });
            if (matchedTeacher) {
              if (Boolean(matchedTeacher.login_disabled || matchedTeacher.metaPayload?.login_disabled)) {
                recordFailedLogin(clientIp, cleanUid);
                return res.status(403).json({
                  success: false,
                  error: 'Forbidden: এই শিক্ষকের পোর্টাল লগইন এক্সেস বাতিল করা হয়েছে।',
                });
              }
              knownRecordRole = matchedTeacher.role || matchedTeacher.metaPayload?.role || 'teacher';
              const teacherDbRoles = matchedTeacher.roles || matchedTeacher.metaPayload?.roles;
              if (Array.isArray(teacherDbRoles)) {
                teacherDbRoles.forEach((r: any) => r && knownRecordRoles.push(String(r)));
              }
              knownSecrets.push(SEED_DEFAULT_PASSWORD_HASH);
              const mob = matchedTeacher.mobile || matchedTeacher.metaPayload?.mobile;
              const email = matchedTeacher.email || matchedTeacher.metaPayload?.email;
              [
                matchedTeacher.id,
                matchedTeacher.teacher_id,
                matchedTeacher.teacherId,
                matchedTeacher.metaPayload?.id,
                matchedTeacher.metaPayload?.teacher_id,
                mob,
                email,
              ].forEach((al) => {
                if (al) knownAliases.push(String(al));
              });
              if (mob) knownSecrets.push(String(mob));
              const customPass = matchedTeacher.password || matchedTeacher.metaPayload?.password;
              if (customPass) knownSecrets.push(String(customPass));
            }
          }
          if (!knownRecordRole) {
            const tenantStaff = await getStaff(resolvedInst);
            const matchedStaff = (tenantStaff || []).find((st: any) => {
              const sMob = String(st.mobile || st.metaPayload?.mobile || '').trim();
              const sEmail = String(st.email || st.metaPayload?.email || '').trim().toLowerCase();
              return (
                String(st.id || '') === cleanUid ||
                st.employee_id === cleanUid ||
                st.staff_id === cleanUid ||
                st.staffId === cleanUid ||
                st.metaPayload?.employee_id === cleanUid ||
                st.metaPayload?.staff_id === cleanUid ||
                st.metaPayload?.id === cleanUid ||
                (sMob && matchesGuardianMobileIdentity(cleanUid, sMob)) ||
                (sEmail && sEmail === cleanUid.toLowerCase())
              );
            });
            if (matchedStaff) {
              if (Boolean(matchedStaff.login_disabled || matchedStaff.metaPayload?.login_disabled)) {
                recordFailedLogin(clientIp, cleanUid);
                return res.status(403).json({
                  success: false,
                  error: 'Forbidden: এই কর্মকর্তা/কর্মচারীর পোর্টাল লগইন এক্সেস বাতিল করা হয়েছে।',
                });
              }
              knownRecordRole = matchedStaff.role || matchedStaff.metaPayload?.role || 'office_staff';
              const staffDbRoles = matchedStaff.roles || matchedStaff.metaPayload?.roles;
              if (Array.isArray(staffDbRoles)) {
                staffDbRoles.forEach((r: any) => r && knownRecordRoles.push(String(r)));
              }
              knownSecrets.push(SEED_DEFAULT_PASSWORD_HASH);
              const mob = matchedStaff.mobile || matchedStaff.metaPayload?.mobile;
              const email = matchedStaff.email || matchedStaff.metaPayload?.email;
              [
                matchedStaff.id,
                matchedStaff.employee_id,
                matchedStaff.staff_id,
                matchedStaff.staffId,
                matchedStaff.metaPayload?.id,
                matchedStaff.metaPayload?.staff_id,
                matchedStaff.metaPayload?.employee_id,
                mob,
                email,
              ].forEach((al) => {
                if (al) knownAliases.push(String(al));
              });
              if (mob) knownSecrets.push(String(mob));
              const customPass = matchedStaff.password || matchedStaff.metaPayload?.password;
              if (customPass) knownSecrets.push(String(customPass));
            }
          }
        } catch {
          // ignore lookup errors
        }
      }

      const eligibility = validateSessionEligibility({
        uid,
        role,
        roles,
        institution_id: resolvedInst,
        knownRecordRole,
        knownRecordRoles,
        knownSecrets,
        knownAliases,
        password,
        existingSessionToken,
      });
      const hasPasswordAttempt = typeof password === 'string' && password.trim().length > 0;
      if (!eligibility.valid) {
        const status = eligibility.status || (eligibility.error?.startsWith('Forbidden:') ? 403 : 400);
        // Only count credential guesses or 403 privilege/revocation rejections toward brute-force lockout;
        // passwordless silent cookie-refresh probes returning 401 must not lock out legitimate users.
        if (hasPasswordAttempt || status === 403) {
          recordFailedLogin(clientIp, cleanUid);
        }
        return res.status(status).json({
          success: false,
          error: eligibility.error || 'Invalid session request',
        });
      }

      const isSuperEligible = Boolean(
        eligibility.cleanRole === 'super_admin' ||
          (Array.isArray(eligibility.cleanRoles) && eligibility.cleanRoles.includes('super_admin'))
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
        name: String(name || uid),
        role: eligibility.cleanRole,
        roles: eligibility.cleanRoles,
        institution_id: resolvedInst,
        allowExtendedPortalTtl: eligibility.isAutoLogoutExemptSession,
      });

      recordSuccessfulLogin(clientIp, cleanUid);
      const cookieMaxAgeSec = Math.max(60, Math.floor((session.expiresAt - session.issuedAt) / 1000));
      setSessionCookie(res, token, req, cookieMaxAgeSec);
      res.json({
        success: true,
        sessionToken: token,
        session,
      });
    } catch (error: any) {
      recordFailedLogin(clientIp, rawUid);
      return sendSafeErrorResponse(res, error, 'সেশন তৈরি করা যায়নি।');
    }
  });

  // Server-Side Password Hash & Custom User Registry Sync Route (for authenticated users/admins)
  app.post('/api/auth/password-sync', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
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

        // Gather all linked login aliases (mobile/email/student_id/teacher_id/staff_id) in this tenant so password reset blocks default fallback on all aliases
        const linkedAliases: string[] = [];
        if (isAdminCaller && targetUsername) linkedAliases.push(targetUsername);
        if (isAdminCaller && targetEmail) linkedAliases.push(targetEmail);
        if (isAdminCaller && targetMobile) linkedAliases.push(targetMobile);
        try {
          const lookupIds = new Set<string>(
            [targetUid, targetUsername, targetEmail, targetMobile].filter(Boolean).map((v) => v.toLowerCase())
          );
          const [tenantStudents, tenantTeachers, tenantStaff] = await Promise.all([
            getStudents(targetInst),
            getTeachers(targetInst),
            getStaff(targetInst),
          ]);
          for (const st of tenantStudents || []) {
            const ids = [
              st.id,
              st.metaPayload?.id,
              st.student_id,
              st.studentId,
              st.metaPayload?.student_id,
              st.admission_no,
              st.metaPayload?.admission_no,
              st.guardian_id,
              st.metaPayload?.guardian_id,
              st.mobile,
              st.metaPayload?.mobile,
              st.guardian_mobile,
              st.metaPayload?.guardian_mobile,
            ]
              .map((v) => String(v || '').trim())
              .filter(Boolean);
            if (ids.some((id) => lookupIds.has(id.toLowerCase()))) {
              linkedAliases.push(...ids);
            }
          }
          for (const tc of tenantTeachers || []) {
            const ids = [
              tc.id,
              tc.metaPayload?.id,
              tc.teacher_id,
              tc.teacherId,
              tc.metaPayload?.teacher_id,
              tc.mobile,
              tc.metaPayload?.mobile,
              tc.email,
              tc.metaPayload?.email,
            ]
              .map((v) => String(v || '').trim())
              .filter(Boolean);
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
            const ids = [
              sf.id,
              sf.metaPayload?.id,
              sf.staff_id,
              sf.staffId,
              sf.employee_id,
              sf.metaPayload?.staff_id,
              sf.metaPayload?.employee_id,
              sf.mobile,
              sf.metaPayload?.mobile,
              sf.email,
              sf.metaPayload?.email,
            ]
              .map((v) => String(v || '').trim())
              .filter(Boolean);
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

        const passwordScopeInst = isProtectedRootAccountId(targetUid) ? undefined : targetInst;
        setServerUserPasswordHash(targetUid, newHash, passwordScopeInst, linkedAliases);
      }

      // If an admin is registering or updating a custom user's role metadata, persist it in the server registry
      if (isAdminCaller && req.body?.role) {
        const requestedRole = String(req.body.role).trim();
        const requestedRoles = Array.isArray(req.body.roles) ? req.body.roles.map((r: any) => String(r).trim()) : [requestedRole];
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
          username: targetUsername || undefined,
          email: req.body.email ? String(req.body.email).trim() : undefined,
          mobile: req.body.mobile ? String(req.body.mobile).trim() : undefined,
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
