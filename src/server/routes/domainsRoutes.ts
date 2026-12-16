import type { Express } from 'express';
import { verifyTenantGuard, requireRoles, type AuthRequest } from '../../middleware/auth.ts';
import { rateLimiter } from '../../middleware/security.ts';
import { getInstitutions, updateInstitutionDb, ensureHostMapHydrated } from '../../db/institutions.ts';
import {
  extractTenantId,
  resolveInstitutionIdFromHost,
  resolveInstitutionStringId,
} from '../../db/tenant.ts';
import {
  getPlatformDomainConfig,
  getTrustedRequestHost,
  generateDomainVerificationToken,
  stripWwwPrefix,
  validateCustomHostname,
  validateSubdomainSlug,
  verifyDomainDnsRecords,
} from '../domainService.ts';
import { ADMIN_INSTITUTION_ROLES } from '../serverHelpers.ts';
import { toSafeClientError, withKeyLock } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import type { CustomDomainBinding } from '../../types/core.ts';

const DOMAIN_LOCK_KEY = 'domains:governance';
const DOMAIN_DELETE_ROLES = ['super_admin', 'institution_admin', 'principal'];

function sanitizePublicInstitution(inst: any, includeDomainBindings = false) {
  if (!inst || typeof inst !== 'object') return inst;
  const {
    _tenant_settings_sync,
    _website_config_sync,
    _global_messaging_control_sync,
    _is_seed_only,
    _persisted_from_disk,
    domain_bindings,
    ai_quota_limit,
    sms_balance,
    subscription_plan,
    subscription_status,
    ...rest
  } = inst;
  const safeInst: Record<string, any> = {};
  for (const [key, val] of Object.entries(rest)) {
    if (key.startsWith('_')) continue;
    safeInst[key] = val;
  }
  if (includeDomainBindings) {
    return {
      ...safeInst,
      ...(domain_bindings !== undefined ? { domain_bindings } : {}),
      ...(ai_quota_limit !== undefined ? { ai_quota_limit } : {}),
      ...(sms_balance !== undefined ? { sms_balance } : {}),
      ...(subscription_plan !== undefined ? { subscription_plan } : {}),
      ...(subscription_status !== undefined ? { subscription_status } : {}),
    };
  }
  return safeInst;
}

function isHostnameClaimedByAnotherInstitution(
  allInstitutions: any[],
  targetInstId: string,
  bareHostname: string
): { claimed: boolean; ownerName?: string } {
  const normalizedTarget = resolveInstitutionStringId(targetInstId).toLowerCase();
  for (const inst of allInstitutions) {
    const instId = resolveInstitutionStringId(inst?.id).toLowerCase();
    if (!instId || instId === normalizedTarget) continue;

    if (inst.domain && stripWwwPrefix(inst.domain) === bareHostname) {
      return { claimed: true, ownerName: inst.name_bn || inst.name_en || inst.id };
    }
    if (
      Array.isArray(inst.custom_domains) &&
      inst.custom_domains.some((d: string) => stripWwwPrefix(d) === bareHostname)
    ) {
      return { claimed: true, ownerName: inst.name_bn || inst.name_en || inst.id };
    }
    if (
      Array.isArray(inst.domain_bindings) &&
      inst.domain_bindings.some(
        (b: CustomDomainBinding) => b && b.status !== 'rejected' && stripWwwPrefix(b.hostname) === bareHostname
      )
    ) {
      return { claimed: true, ownerName: inst.name_bn || inst.name_en || inst.id };
    }
  }
  return { claimed: false };
}

export function registerDomainsRoutes(app: Express) {
  // 1. Public Host-to-Tenant bootstrap resolver (eliminates first-load inst-001 fallback mismatch)
  app.get('/api/tenant/resolve', rateLimiter(60000, 120, 'tenant_resolve'), async (req, res) => {
    try {
      const platformConfig = getPlatformDomainConfig();
      const rawHostHeader = getTrustedRequestHost(req);
      const simHost = typeof req.query.host === 'string' ? req.query.host.trim() : '';

      await ensureHostMapHydrated(false);
      let matchedInstId = resolveInstitutionIdFromHost(rawHostHeader);
      if (!matchedInstId && rawHostHeader) {
        await ensureHostMapHydrated(true);
        matchedInstId = resolveInstitutionIdFromHost(rawHostHeader);
      }
      // Allow ?host= simulation ONLY when the actual request host is not already domain-bound
      if (!matchedInstId && simHost) {
        matchedInstId = resolveInstitutionIdFromHost(simHost);
      }

      if (!matchedInstId) {
        return res.json({
          success: true,
          isDomainBound: false,
          institution: null,
          platformConfig,
        });
      }

      const list = await getInstitutions();
      const matched = list.find(
        (i) => String(i.id || '').toLowerCase() === matchedInstId!.toLowerCase()
      );
      if (!matched) {
        return res.json({
          success: true,
          isDomainBound: false,
          institution: null,
          platformConfig,
        });
      }

      return res.json({
        success: true,
        isDomainBound: true,
        institution: sanitizePublicInstitution(matched, false),
        platformConfig,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, error: toSafeClientError(error) });
    }
  });

  // 2. Super Admin centralized custom domain requests queue
  app.get(
    '/api/domains/requests',
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (_req, res) => {
      try {
        const list = await getInstitutions();
        const requests: Array<
          CustomDomainBinding & {
            institution_id: string;
            institution_name_bn: string;
            institution_name_en: string;
            institution_code: string;
            institution_subdomain: string;
          }
        > = [];

        for (const inst of list) {
          const bindings: CustomDomainBinding[] = Array.isArray(inst.domain_bindings)
            ? inst.domain_bindings
            : [];
          for (const b of bindings) {
            if (!b || !b.hostname) continue;
            requests.push({
              ...b,
              institution_id: inst.id,
              institution_name_bn: inst.name_bn || inst.name_en || inst.id,
              institution_name_en: inst.name_en || '',
              institution_code: inst.code || '',
              institution_subdomain: inst.subdomain || '',
            });
          }
        }

        // Pending & DNS-verified requests first, then newest
        const priorityOrder: Record<string, number> = {
          dns_verified: 0,
          pending_dns: 1,
          active: 2,
          rejected: 3,
        };
        requests.sort((a, b) => {
          const pDiff = (priorityOrder[a.status] ?? 9) - (priorityOrder[b.status] ?? 9);
          if (pDiff !== 0) return pDiff;
          return Date.parse(b.requested_at || '0') - Date.parse(a.requested_at || '0');
        });

        return res.json({
          success: true,
          data: requests,
          platformConfig: getPlatformDomainConfig(),
        });
      } catch (error: any) {
        return res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  // 3. Institution Admin (or Super Admin) submits a custom domain request -> receives TXT/CNAME instructions
  app.post(
    '/api/domains/request',
    rateLimiter(60000, 20, 'domain_request'),
    verifyTenantGuard,
    requireRoles(ADMIN_INSTITUTION_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const isSuper = Boolean(req.user?.is_super_admin || req.user?.role === 'super_admin');
        const targetInstId = isSuper && req.body?.institution_id
          ? resolveInstitutionStringId(req.body.institution_id)
          : resolveInstitutionStringId(req.user?.institution_id || extractTenantId(req));

        const check = validateCustomHostname(String(req.body?.hostname || ''));
        if (!check.ok) {
          return res.status(400).json({ success: false, error: check.error });
        }

        const outcome = await withKeyLock(DOMAIN_LOCK_KEY, async () => {
          const allInstitutions = await getInstitutions();
          const targetInst = allInstitutions.find(
            (i) => resolveInstitutionStringId(i.id) === targetInstId
          );
          if (!targetInst) {
            return { status: 404, body: { success: false, error: 'প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।' } };
          }

          const claimCheck = isHostnameClaimedByAnotherInstitution(
            allInstitutions,
            targetInstId,
            check.hostname
          );
          if (claimCheck.claimed) {
            return {
              status: 409,
              body: {
                success: false,
                error: 'এই ডোমেইনটি ইতিমধ্যে অন্য একটি প্রতিষ্ঠানে নিবন্ধিত রয়েছে।',
              },
            };
          }

          const existingBindings: CustomDomainBinding[] = Array.isArray(targetInst.domain_bindings)
            ? [...targetInst.domain_bindings]
            : [];
          const existingIdx = existingBindings.findIndex(
            (b) => stripWwwPrefix(b.hostname) === check.hostname
          );

          const nowIso = new Date().toISOString();
          let nextBinding: CustomDomainBinding;
          if (existingIdx >= 0) {
            const prev = existingBindings[existingIdx];
            if (prev.status === 'active') {
              return {
                status: 409,
                body: {
                  success: false,
                  error: 'এই ডোমেইনটি ইতিমধ্যে আপনার প্রতিষ্ঠানে সক্রিয় রয়েছে।',
                },
              };
            }
            nextBinding = {
              ...prev,
              hostname: check.hostname,
              verification_token: prev.verification_token || generateDomainVerificationToken(),
              status: 'pending_dns',
              rejection_reason: undefined,
              requested_at: nowIso,
              requested_by: req.user?.name || req.user?.uid || 'admin',
            };
            existingBindings[existingIdx] = nextBinding;
          } else {
            if (existingBindings.filter((b) => b.status !== 'rejected').length >= 5) {
              return {
                status: 400,
                body: {
                  success: false,
                  error: 'একটি প্রতিষ্ঠানে সর্বোচ্চ ৫টি কাস্টম ডোমেইন যুক্ত করা যায়।',
                },
              };
            }
            nextBinding = {
              hostname: check.hostname,
              verification_token: generateDomainVerificationToken(),
              status: 'pending_dns',
              dns_txt_verified: false,
              dns_routing_verified: false,
              requested_at: nowIso,
              requested_by: req.user?.name || req.user?.uid || 'admin',
            };
            existingBindings.unshift(nextBinding);
          }

          const updatedInst = await updateInstitutionDb(targetInstId, {
            domain_bindings: existingBindings,
          });

          return {
            status: 200,
            body: {
              success: true,
              data: nextBinding,
              institution: sanitizePublicInstitution(updatedInst, true),
              platformConfig: getPlatformDomainConfig(),
            },
          };
        });

        return res.status(outcome.status).json(outcome.body);
      } catch (error: any) {
        return res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  // 4. Live Node DNS TXT + CNAME/A verification endpoint
  app.post(
    '/api/domains/verify',
    rateLimiter(60000, 15, 'dns_verify'),
    verifyTenantGuard,
    requireRoles(ADMIN_INSTITUTION_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const isSuper = Boolean(req.user?.is_super_admin || req.user?.role === 'super_admin');
        const targetInstId = isSuper && req.body?.institution_id
          ? resolveInstitutionStringId(req.body.institution_id)
          : resolveInstitutionStringId(req.user?.institution_id || extractTenantId(req));

        const cleanHost = stripWwwPrefix(String(req.body?.hostname || ''));
        if (!cleanHost) {
          return res.status(400).json({ success: false, error: 'যাচাইয়ের জন্য বৈধ ডোমেইন নাম দিন।' });
        }

        const allInstitutions = await getInstitutions();
        const targetInst = allInstitutions.find(
          (i) => resolveInstitutionStringId(i.id) === targetInstId
        );
        if (!targetInst) {
          return res.status(404).json({ success: false, error: 'প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।' });
        }

        const bindings: CustomDomainBinding[] = Array.isArray(targetInst.domain_bindings)
          ? [...targetInst.domain_bindings]
          : [];
        const idx = bindings.findIndex((b) => stripWwwPrefix(b.hostname) === cleanHost);
        if (idx < 0) {
          return res.status(404).json({
            success: false,
            error: 'এই ডোমেইনের কোনো আবেদন পাওয়া যায়নি। প্রথমে ডোমেইন যুক্ত করুন।',
          });
        }

        const binding = bindings[idx];
        const dnsResult = await verifyDomainDnsRecords(
          binding.hostname,
          binding.verification_token,
          targetInst.subdomain
        );

        const outcome = await withKeyLock(DOMAIN_LOCK_KEY, async () => {
          const freshInstitutions = await getInstitutions();
          const freshInst = freshInstitutions.find(
            (i) => resolveInstitutionStringId(i.id) === targetInstId
          );
          if (!freshInst) {
            return { status: 404, body: { success: false, error: 'প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।' } };
          }
          const freshBindings: CustomDomainBinding[] = Array.isArray(freshInst.domain_bindings)
            ? [...freshInst.domain_bindings]
            : [];
          const freshIdx = freshBindings.findIndex((b) => stripWwwPrefix(b.hostname) === cleanHost);
          if (freshIdx < 0) {
            return {
              status: 404,
              body: {
                success: false,
                error: 'এই ডোমেইনের কোনো আবেদন পাওয়া যায়নি। প্রথমে ডোমেইন যুক্ত করুন।',
              },
            };
          }

          const currentBinding = freshBindings[freshIdx];
          const nextStatus =
            currentBinding.status === 'active'
              ? 'active'
              : dnsResult.txtVerified && dnsResult.routingVerified
                ? 'dns_verified'
                : 'pending_dns';

          const updatedBinding: CustomDomainBinding = {
            ...currentBinding,
            status: nextStatus,
            dns_txt_verified: dnsResult.txtVerified,
            dns_routing_verified: dnsResult.routingVerified,
            last_checked_at: dnsResult.checkedAt,
            last_check_summary: dnsResult.summary,
          };
          freshBindings[freshIdx] = updatedBinding;

          const updatedInst = await updateInstitutionDb(targetInstId, {
            domain_bindings: freshBindings,
          });

          return {
            status: 200,
            body: {
              success: true,
              data: updatedBinding,
              dns: dnsResult,
              institution: sanitizePublicInstitution(updatedInst, true),
              platformConfig: getPlatformDomainConfig(),
            },
          };
        });

        return res.status(outcome.status).json(outcome.body);
      } catch (error: any) {
        return res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  // 5. Super Admin final approval, rejection, or revocation (two-step security governance)
  app.post(
    '/api/domains/approve',
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const rawInstId = String(req.body?.institution_id || '').trim();
        const cleanHost = stripWwwPrefix(String(req.body?.hostname || ''));
        const action = String(req.body?.action || 'approve').toLowerCase();
        const reason = String(req.body?.reason || '').trim().slice(0, 240);
        const forceApprove = Boolean(req.body?.forceApprove);

        if (!rawInstId || !cleanHost) {
          return res.status(400).json({ success: false, error: 'প্রতিষ্ঠান আইডি ও ডোমেইন নাম আবশ্যক।' });
        }
        const targetInstId = resolveInstitutionStringId(rawInstId);

        const outcome = await withKeyLock(DOMAIN_LOCK_KEY, async () => {
          const allInstitutions = await getInstitutions();
          const targetInst = allInstitutions.find(
            (i) => resolveInstitutionStringId(i.id) === targetInstId
          );
          if (!targetInst) {
            return { status: 404, body: { success: false, error: 'প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।' } };
          }

          const bindings: CustomDomainBinding[] = Array.isArray(targetInst.domain_bindings)
            ? [...targetInst.domain_bindings]
            : [];
          const idx = bindings.findIndex((b) => stripWwwPrefix(b.hostname) === cleanHost);
          if (idx < 0) {
            return { status: 404, body: { success: false, error: 'ডোমেইন আবেদনটি পাওয়া যায়নি।' } };
          }

          const existingCustomDomains: string[] = Array.isArray(targetInst.custom_domains)
            ? [...targetInst.custom_domains]
            : [];
          const nowIso = new Date().toISOString();
          const actor = req.user?.name || req.user?.uid || 'super_admin';

          if (action === 'approve') {
            const claimCheck = isHostnameClaimedByAnotherInstitution(
              allInstitutions,
              targetInstId,
              cleanHost
            );
            if (claimCheck.claimed) {
              return {
                status: 409,
                body: {
                  success: false,
                  error: 'এই ডোমেইনটি অন্য একটি প্রতিষ্ঠানে ইতিমধ্যে নিবন্ধিত আছে।',
                },
              };
            }

            if (!bindings[idx].dns_txt_verified && !forceApprove) {
              return {
                status: 400,
                body: {
                  success: false,
                  error:
                    'অনুমোদনের আগে DNS TXT মালিকানা যাচাই সম্পন্ন হতে হবে। জরুরি ক্ষেত্রে "DNS ছাড়াই অনুমোদন (Force)" অপশন ব্যবহার করুন।',
                },
              };
            }

            bindings[idx] = {
              ...bindings[idx],
              status: 'active',
              approved_at: nowIso,
              approved_by: actor,
              rejection_reason: undefined,
            };

            const mergedCustomDomains = Array.from(
              new Set([
                ...existingCustomDomains.filter((d) => stripWwwPrefix(d) !== cleanHost),
                cleanHost,
              ])
            );

            const updatedInst = await updateInstitutionDb(targetInstId, {
              domain: cleanHost,
              custom_domains: mergedCustomDomains,
              domain_bindings: bindings,
            });

            await appendServerAuditLog(req, {
              institution_id: targetInstId,
              action_type: 'APPROVE',
              module: 'Domain Governance',
              target_id: cleanHost,
              severity: forceApprove ? 'high' : 'medium',
              compliance_tag: 'CUSTOM_DOMAIN_APPROVED',
              details: `কাস্টম ডোমেইন অনুমোদিত: ${cleanHost} (প্রতিষ্ঠান: ${targetInst.name_bn || targetInstId}${forceApprove ? ', Force Override' : ''})`,
            });

            return {
              status: 200,
              body: {
                success: true,
                data: bindings[idx],
                institution: sanitizePublicInstitution(updatedInst, true),
              },
            };
          }

          if (action === 'reject' || action === 'revoke') {
            bindings[idx] = {
              ...bindings[idx],
              status: 'rejected',
              rejection_reason: reason || (action === 'revoke' ? 'সুপার অ্যাডমিন কর্তৃক বাতিলকৃত' : 'অনুমোদন প্রত্যাখ্যাত'),
            };

            const remainingDomains = existingCustomDomains.filter(
              (d) => stripWwwPrefix(d) !== cleanHost
            );
            const nextPrimaryDomain =
              targetInst.domain && stripWwwPrefix(targetInst.domain) === cleanHost
                ? remainingDomains[0] || ''
                : targetInst.domain || '';

            const updatedInst = await updateInstitutionDb(targetInstId, {
              domain: nextPrimaryDomain,
              custom_domains: remainingDomains,
              domain_bindings: bindings,
            });

            await appendServerAuditLog(req, {
              institution_id: targetInstId,
              action_type: 'REJECT',
              module: 'Domain Governance',
              target_id: cleanHost,
              severity: 'medium',
              compliance_tag: action === 'revoke' ? 'CUSTOM_DOMAIN_REVOKED' : 'CUSTOM_DOMAIN_REJECTED',
              details: `কাস্টম ডোমেইন ${action === 'revoke' ? 'বাতিল (Revoke)' : 'প্রত্যাখ্যাত'}: ${cleanHost}${reason ? ` (কারণ: ${reason})` : ''}`,
            });

            return {
              status: 200,
              body: {
                success: true,
                data: bindings[idx],
                institution: sanitizePublicInstitution(updatedInst, true),
              },
            };
          }

          return { status: 400, body: { success: false, error: 'অবৈধ অ্যাকশন নির্দেশনা।' } };
        });

        return res.status(outcome.status).json(outcome.body);
      } catch (error: any) {
        return res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  // 6. Super Admin assigns/updates an institution's platform subdomain slug safely
  app.put(
    '/api/domains/subdomain',
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const rawInstId = String(req.body?.institution_id || '').trim();
        const check = validateSubdomainSlug(String(req.body?.subdomain || ''));
        if (!rawInstId || !check.ok) {
          return res.status(400).json({
            success: false,
            error: !rawInstId ? 'প্রতিষ্ঠান আইডি আবশ্যক।' : check.error || 'সঠিক সাব-ডোমেইন দিন।',
          });
        }
        const targetInstId = resolveInstitutionStringId(rawInstId);

        const outcome = await withKeyLock(DOMAIN_LOCK_KEY, async () => {
          const allInstitutions = await getInstitutions();
          const targetInst = allInstitutions.find(
            (i) => resolveInstitutionStringId(i.id) === targetInstId
          );
          if (!targetInst) {
            return { status: 404, body: { success: false, error: 'প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।' } };
          }

          const duplicate = allInstitutions.find(
            (i) =>
              resolveInstitutionStringId(i.id) !== targetInstId &&
              String(i.subdomain || '').toLowerCase() === check.slug
          );
          if (duplicate) {
            return {
              status: 409,
              body: {
                success: false,
                error: `"${check.slug}" সাব-ডোমেইনটি ইতিমধ্যে অন্য প্রতিষ্ঠানে ব্যবহৃত হচ্ছে।`,
              },
            };
          }

          const updatedInst = await updateInstitutionDb(targetInstId, {
            subdomain: check.slug,
          });

          await appendServerAuditLog(req, {
            institution_id: targetInstId,
            action_type: 'UPDATE',
            module: 'Domain Governance',
            target_id: check.slug,
            severity: 'medium',
            compliance_tag: 'SUBDOMAIN_UPDATED',
            details: `সাব-ডোমেইন আপডেট: ${targetInst.subdomain || 'N/A'} -> ${check.slug}`,
          });

          return {
            status: 200,
            body: {
              success: true,
              institution: sanitizePublicInstitution(updatedInst, true),
              platformConfig: getPlatformDomainConfig(),
            },
          };
        });

        return res.status(outcome.status).json(outcome.body);
      } catch (error: any) {
        return res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  // 7. Remove a custom domain binding (strict delete authority roles or Super Admin)
  app.delete(
    '/api/domains/:hostname',
    verifyTenantGuard,
    requireRoles(DOMAIN_DELETE_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const isSuper = Boolean(req.user?.is_super_admin || req.user?.role === 'super_admin');
        const targetInstId = isSuper && req.query?.institution_id
          ? resolveInstitutionStringId(String(req.query.institution_id))
          : resolveInstitutionStringId(req.user?.institution_id || extractTenantId(req));

        let rawParamHost = String(req.params.hostname || '');
        try {
          rawParamHost = decodeURIComponent(rawParamHost);
        } catch {
          // keep Express-decoded param if malformed percent-encoding
        }
        const cleanHost = stripWwwPrefix(rawParamHost);
        if (!cleanHost) {
          return res.status(400).json({ success: false, error: 'বৈধ ডোমেইন নাম প্রয়োজন।' });
        }

        const outcome = await withKeyLock(DOMAIN_LOCK_KEY, async () => {
          const allInstitutions = await getInstitutions();
          const targetInst = allInstitutions.find(
            (i) => resolveInstitutionStringId(i.id) === targetInstId
          );
          if (!targetInst) {
            return { status: 404, body: { success: false, error: 'প্রতিষ্ঠানটি খুঁজে পাওয়া যায়নি।' } };
          }

          const nextBindings = (Array.isArray(targetInst.domain_bindings) ? targetInst.domain_bindings : []).filter(
            (b: CustomDomainBinding) => stripWwwPrefix(b.hostname) !== cleanHost
          );
          const nextCustomDomains = (Array.isArray(targetInst.custom_domains) ? targetInst.custom_domains : []).filter(
            (d: string) => stripWwwPrefix(d) !== cleanHost
          );
          const nextPrimaryDomain =
            targetInst.domain && stripWwwPrefix(targetInst.domain) === cleanHost
              ? nextCustomDomains[0] || ''
              : targetInst.domain || '';

          const updatedInst = await updateInstitutionDb(targetInstId, {
            domain: nextPrimaryDomain,
            custom_domains: nextCustomDomains,
            domain_bindings: nextBindings,
          });

          await appendServerAuditLog(req, {
            institution_id: targetInstId,
            action_type: 'DELETE',
            module: 'Domain Governance',
            target_id: cleanHost,
            severity: 'high',
            compliance_tag: 'CUSTOM_DOMAIN_REMOVED',
            details: `কাস্টম ডোমেইন মুছে ফেলা হয়েছে: ${cleanHost}`,
          });

          return {
            status: 200,
            body: {
              success: true,
              institution: sanitizePublicInstitution(updatedInst, true),
            },
          };
        });

        return res.status(outcome.status).json(outcome.body);
      } catch (error: any) {
        return res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );
}
