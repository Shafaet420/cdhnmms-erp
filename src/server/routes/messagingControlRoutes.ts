import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  ACADEMIC_WRITE_ROLES,
  FINANCE_WRITE_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { rateLimiter } from '../../middleware/security.ts';
import {
  ADMIN_INSTITUTION_ROLES,
  resolveAuthorizedTenantId,
  resolveCallerMessagingIds,
  resolveCallerStudentIds,
  resolveEffectiveLearnerRole,
} from '../serverHelpers.ts';
import { getInstitutions } from '../../db/institutions.ts';
import {
  adjustInstitutionMessagingQuota,
  calculateSmsUnits,
  checkInstitutionMessagingQuotaOnly,
  consumeInstitutionMessagingQuotaAtomic,
  ensureMessagingControlHydrated,
  getAllInstitutionQuotas,
  getAllMessagingLedger,
  getGlobalMessagingConfigMasked,
  getGlobalMessagingConfigRaw,
  getTenantMessagingSummary,
  getTenantSmsLogs,
  isValidInstitutionId,
  recordSmsDispatchLog,
  refundInstitutionMessagingQuotaAtomic,
  toggleInstitutionMessagingStatus,
  updateGlobalMessagingConfig,
} from '../../db/messagingControl.ts';
import {
  clearPortalNotificationsForUser,
  createServerPortalNotification,
  getTenantPortalNotificationsForUser,
  markPortalNotificationsReadForUser,
} from '../../db/portalNotifications.ts';
import {
  getOrCreateVapidConfig,
  getUserPushSubscriptions,
  isAllowedPushEndpointUrl,
  removePushSubscriptionByEndpoint,
  upsertPushSubscription,
} from '../../db/webPushStore.ts';
import { sendTestWebPushToUser } from '../webPushDispatcher.ts';
import { isSafeExternalGatewayUrl } from '../financeValidators.ts';
import {
  dispatchLiveMasterSms,
  formatSmsTimestamp,
  normalizeBdSmsPhone,
  probeMasterSmsGateway,
} from '../messagingProviders.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import { toSafeClientError } from '../concurrencyLock.ts';
import type { MessagingChannel, MessagingLedgerType, SMSQueueItem } from '../../types/securityAndComms.ts';

const SMS_DISPATCH_ROLES = Array.from(
  new Set([...ADMIN_INSTITUTION_ROLES, ...ACADEMIC_WRITE_ROLES, ...FINANCE_WRITE_ROLES])
);

const ALLOWED_CHANNELS = new Set<MessagingChannel>(['sms', 'whatsapp']);
const ALLOWED_LEDGER_TYPES = new Set<MessagingLedgerType>([
  'purchase',
  'allocation',
  'deduction',
  'adjustment',
]);

export function registerMessagingControlRoutes(app: Express) {
  // -------------------------------------------------------------
  // SUPER ADMIN ONLY: Master SMS & WhatsApp API + Tenant Quotas
  // -------------------------------------------------------------
  app.get(
    '/api/super-admin/messaging/overview',
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (_req: AuthRequest, res) => {
      try {
        await ensureMessagingControlHydrated();
        const institutions = await getInstitutions();
        const instIds = institutions.map((i) => String(i.id || '')).filter(Boolean);
        const quotas = getAllInstitutionQuotas(instIds);
        const config = getGlobalMessagingConfigMasked();
        const ledger = getAllMessagingLedger(300);

        res.json({
          success: true,
          data: {
            config,
            quotas,
            ledger,
            institutions: institutions.map((i) => ({
              id: i.id,
              name_bn: i.name_bn,
              name_en: i.name_en,
              code: i.code,
              category: i.category,
              phone: i.phone,
              is_active: i.is_active !== false,
            })),
          },
        });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'কেন্দ্রীয় SMS ও WhatsApp কনসোল ডাটা লোড করা যায়নি।'),
        });
      }
    }
  );

  app.put(
    '/api/super-admin/messaging/config',
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const smsPatch = body.sms && typeof body.sms === 'object' ? body.sms : undefined;
        const whatsappPatch = body.whatsapp && typeof body.whatsapp === 'object' ? body.whatsapp : undefined;

        if (!smsPatch && !whatsappPatch) {
          return res.status(400).json({
            success: false,
            error: 'হালনাগাদ করার জন্য SMS অথবা WhatsApp কনফিগারেশন প্রদান করুন।',
          });
        }

        if (smsPatch?.api_endpoint !== undefined && !isSafeExternalGatewayUrl(smsPatch.api_endpoint)) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ SMS API Endpoint। কেবল পাবলিক https:// লিংক অনুমোদিত।',
          });
        }

        const actor = String((req.user as any)?.name || req.user?.uid || 'Super Admin');
        const updated = await updateGlobalMessagingConfig(
          {
            ...(smsPatch ? { sms: smsPatch } : {}),
            ...(whatsappPatch ? { whatsapp: whatsappPatch } : {}),
          },
          actor
        );

        await appendServerAuditLog(req, {
          institution_id: 'global',
          action_type: 'UPDATE',
          module: 'Global Messaging API',
          target_id: 'master_api',
          severity: 'high',
          compliance_tag: 'GLOBAL_MESSAGING_CONFIG_UPDATED',
          details: `গ্লোবাল মাস্টার API কনফিগারেশন হালনাগাদ: SMS(${updated.sms.master_enabled ? 'চালু' : 'বন্ধ'}, ${updated.sms.provider}), WhatsApp(${updated.whatsapp.master_enabled ? 'চালু' : 'বন্ধ'})`,
        });

        res.json({ success: true, data: updated });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'গ্লোবাল API কনফিগারেশন সংরক্ষণ করা যায়নি।'),
        });
      }
    }
  );

  app.post(
    '/api/super-admin/messaging/test',
    rateLimiter(60000, 15, 'master_msg_test'),
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const channel = String(req.body?.channel || '').trim() as MessagingChannel;
        if (!ALLOWED_CHANNELS.has(channel)) {
          return res.status(400).json({ success: false, error: 'চ্যানেল অবশ্যই sms অথবা whatsapp হতে হবে।' });
        }

        const raw = getGlobalMessagingConfigRaw();
        const actor = String((req.user as any)?.name || req.user?.uid || 'Super Admin');
        const nowIso = new Date().toISOString();

        if (channel === 'sms') {
          if (!raw.sms.api_key) {
            const config = await updateGlobalMessagingConfig(
              {
                sms: {
                  last_tested_at: nowIso,
                  last_test_status: 'error',
                  last_test_message: 'সার্ভারে কোনো মাস্টার SMS API Key সংরক্ষিত নেই।',
                },
              },
              actor
            );
            return res.status(400).json({
              success: false,
              error: 'আগে মাস্টার SMS API Key সংরক্ষণ করুন।',
              data: config,
            });
          }
          if (!raw.sms.api_endpoint || !isSafeExternalGatewayUrl(raw.sms.api_endpoint)) {
            return res.status(400).json({
              success: false,
              error: 'বৈধ https:// SMS API Endpoint প্রদান করুন।',
            });
          }

          const probe = await probeMasterSmsGateway({
            provider: raw.sms.provider,
            endpoint: raw.sms.api_endpoint,
            apiKey: raw.sms.api_key,
          });
          const config = await updateGlobalMessagingConfig(
            {
              sms: {
                last_tested_at: nowIso,
                last_test_status: probe.ok ? 'ok' : 'error',
                last_test_message: probe.message.slice(0, 180),
              },
            },
            actor
          );

          await appendServerAuditLog(req, {
            institution_id: 'global',
            action_type: 'UPDATE',
            module: 'Global Messaging Test',
            target_id: 'master_sms',
            severity: probe.ok ? 'info' : 'medium',
            details: probe.message,
          });

          if (!probe.ok) {
            return res.status(400).json({ success: false, error: probe.message, data: config });
          }
          return res.json({ success: true, message: probe.message, data: config });
        }

        // WhatsApp Cloud API verification
        if (!raw.whatsapp.access_token || !raw.whatsapp.phone_number_id) {
          const config = await updateGlobalMessagingConfig(
            {
              whatsapp: {
                last_tested_at: nowIso,
                last_test_status: 'error',
                last_test_message: 'Access Token অথবা Phone Number ID সংরক্ষিত নেই।',
              },
            },
            actor
          );
          return res.status(400).json({
            success: false,
            error: 'আগে Meta WhatsApp Access Token ও Phone Number ID সংরক্ষণ করুন।',
            data: config,
          });
        }

        const rawVer = String(raw.whatsapp.api_version || '').trim();
        const version = /^v\d+\.\d+$/.test(rawVer) ? rawVer : 'v21.0';
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        try {
          const graphRes = await fetch(
            `https://graph.facebook.com/${version}/${encodeURIComponent(raw.whatsapp.phone_number_id)}?fields=verified_name,display_phone_number`,
            {
              redirect: 'error',
              headers: { Authorization: `Bearer ${raw.whatsapp.access_token}` },
              signal: controller.signal,
            }
          );
          const graphJson: any = await graphRes.json().catch(() => ({}));
          if (!graphRes.ok) {
            const failMsg = graphJson?.error?.message || `Meta Graph API HTTP ${graphRes.status}`;
            const config = await updateGlobalMessagingConfig(
              {
                whatsapp: {
                  last_tested_at: nowIso,
                  last_test_status: 'error',
                  last_test_message: failMsg.slice(0, 180),
                },
              },
              actor
            );
            return res.status(400).json({
              success: false,
              error: `WhatsApp সংযোগ যাচাই ব্যর্থ: ${failMsg.slice(0, 140)}`,
              data: config,
            });
          }
          const verifiedLabel = graphJson?.verified_name || graphJson?.display_phone_number || raw.whatsapp.phone_number_id;
          const okMsg = `Meta WhatsApp Cloud সংযোগ সফল (${verifiedLabel})`;
          const config = await updateGlobalMessagingConfig(
            {
              whatsapp: {
                verified_sender_name: graphJson?.verified_name || raw.whatsapp.verified_sender_name,
                last_tested_at: nowIso,
                last_test_status: 'ok',
                last_test_message: okMsg,
              },
            },
            actor
          );
          return res.json({ success: true, message: okMsg, data: config });
        } catch (err: any) {
          const failMsg = err?.name === 'AbortError' ? 'Meta Graph API টাইমআউট হয়েছে।' : 'Meta Graph API-এর সাথে সংযোগ করা যায়নি।';
          const config = await updateGlobalMessagingConfig(
            {
              whatsapp: {
                last_tested_at: nowIso,
                last_test_status: 'error',
                last_test_message: failMsg,
              },
            },
            actor
          );
          return res.status(502).json({ success: false, error: failMsg, data: config });
        } finally {
          clearTimeout(timer);
        }
      } catch (error: any) {
        res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  app.patch(
    '/api/super-admin/messaging/institutions/:instId/status',
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const instId = String(req.params.instId || '').trim().slice(0, 64);
        if (!isValidInstitutionId(instId)) {
          return res.status(400).json({ success: false, error: 'বৈধ প্রতিষ্ঠানের আইডি প্রদান করুন।' });
        }
        const patch: { sms_enabled?: boolean; whatsapp_enabled?: boolean } = {};
        if (typeof req.body?.sms_enabled === 'boolean') patch.sms_enabled = req.body.sms_enabled;
        if (typeof req.body?.whatsapp_enabled === 'boolean') patch.whatsapp_enabled = req.body.whatsapp_enabled;

        if (patch.sms_enabled === undefined && patch.whatsapp_enabled === undefined) {
          return res.status(400).json({
            success: false,
            error: 'sms_enabled অথবা whatsapp_enabled স্ট্যাটাস প্রদান করুন।',
          });
        }

        const actor = String((req.user as any)?.name || req.user?.uid || 'Super Admin');
        const updated = await toggleInstitutionMessagingStatus(instId, patch, actor);

        await appendServerAuditLog(req, {
          institution_id: instId,
          action_type: 'UPDATE',
          module: 'Institution Messaging Control',
          target_id: instId,
          severity: 'medium',
          compliance_tag: 'INSTITUTION_MESSAGING_TOGGLED',
          details: `প্রতিষ্ঠান (${instId}) মেসেজিং স্ট্যাটাস হালনাগাদ: SMS=${updated.sms_enabled ? 'চালু' : 'বন্ধ'}, WhatsApp=${updated.whatsapp_enabled ? 'চালু' : 'বন্ধ'}`,
        });

        res.json({ success: true, data: updated });
      } catch (error: any) {
        res.status(500).json({ success: false, error: toSafeClientError(error) });
      }
    }
  );

  app.post(
    '/api/super-admin/messaging/institutions/:instId/credits',
    verifyTenantGuard,
    requireRoles(['super_admin']),
    async (req: AuthRequest, res) => {
      try {
        const instId = String(req.params.instId || '').trim().slice(0, 64);
        const channel = String(req.body?.channel || '').trim() as MessagingChannel;
        const type = String(req.body?.type || 'purchase').trim() as MessagingLedgerType;
        const quantity = Math.floor(Number(req.body?.quantity));
        const unitPrice = req.body?.unit_price_bdt !== undefined && req.body?.unit_price_bdt !== ''
          ? Number(req.body.unit_price_bdt)
          : undefined;
        const totalPrice = req.body?.total_price_bdt !== undefined && req.body?.total_price_bdt !== ''
          ? Number(req.body.total_price_bdt)
          : undefined;
        const note = String(req.body?.note || '').trim().slice(0, 300);

        if (!isValidInstitutionId(instId)) {
          return res.status(400).json({ success: false, error: 'বৈধ প্রতিষ্ঠানের আইডি প্রদান করুন।' });
        }
        if (!ALLOWED_CHANNELS.has(channel)) {
          return res.status(400).json({ success: false, error: 'অবৈধ মেসেজিং চ্যানেল (sms/whatsapp)।' });
        }
        if (!ALLOWED_LEDGER_TYPES.has(type)) {
          return res.status(400).json({ success: false, error: 'অবৈধ লেজার ধরন।' });
        }
        if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10_000_000) {
          return res.status(400).json({
            success: false,
            error: 'পরিমাণ অবশ্যই ১ থেকে ১,০০,০০,০০০ এর মধ্যে ধনাত্মক সংখ্যা হতে হবে।',
          });
        }

        const actor = String((req.user as any)?.name || req.user?.uid || 'Super Admin');
        const result = await adjustInstitutionMessagingQuota({
          institution_id: instId,
          channel,
          type,
          quantity,
          unit_price_bdt: unitPrice,
          total_price_bdt: totalPrice,
          note: note || (type === 'deduction' ? 'সুপার এডমিন কর্তৃক কোটা কর্তন' : 'সুপার এডমিন কর্তৃক প্যাক বরাদ্দ'),
          actor,
        });

        await appendServerAuditLog(req, {
          institution_id: instId,
          action_type: 'UPDATE',
          module: 'Institution Messaging Quota',
          target_id: instId,
          severity: 'medium',
          compliance_tag: 'INSTITUTION_MESSAGING_QUOTA_ADJUSTED',
          details: `${channel.toUpperCase()} ক্রেডিট ${type === 'deduction' ? 'কর্তন' : 'বরাদ্দ'}: ${Math.abs(result.entry.quantity)} টি (বর্তমান বাকি: ${result.entry.balance_after})`,
        });

        res.status(201).json({ success: true, data: result });
      } catch (error: any) {
        res.status(400).json({
          success: false,
          error: toSafeClientError(error, 'কোটা হালনাগাদ করা যায়নি।'),
        });
      }
    }
  );

  // -------------------------------------------------------------
  // TENANT READ-ONLY QUOTA & LEDGER (NO MASTER API SECRETS)
  // -------------------------------------------------------------
  app.get(
    '/api/messaging/quota',
    verifyTenantGuard,
    requireRoles(SMS_DISPATCH_ROLES),
    async (req: AuthRequest, res) => {
      try {
        await ensureMessagingControlHydrated();
        const tenantId = resolveAuthorizedTenantId(req);
        const summary = getTenantMessagingSummary(tenantId);
        const authRoles: string[] = Array.isArray((req.user as any)?.roles) && (req.user as any).roles.length > 0
          ? (req.user as any).roles.map(String)
          : req.user?.role
          ? [String(req.user.role)]
          : [];
        const isAdminViewer = Boolean(
          req.user?.is_super_admin ||
            authRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(r))
        );
        res.json({
          success: true,
          data: isAdminViewer ? summary : { ...summary, ledger: [] },
        });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'SMS ও WhatsApp ব্যালেন্স তথ্য লোড করা যায়নি।'),
        });
      }
    }
  );

  // -------------------------------------------------------------
  // TENANT SERVER-SIDE SMS DELIVERY LOGS
  // -------------------------------------------------------------
  app.get(
    '/api/messaging/sms/logs',
    verifyTenantGuard,
    requireRoles(SMS_DISPATCH_ROLES),
    async (req: AuthRequest, res) => {
      try {
        await ensureMessagingControlHydrated();
        const tenantId = resolveAuthorizedTenantId(req);
        const limit = Number(req.query.limit) || 200;
        const logs = getTenantSmsLogs(tenantId, limit);
        res.json({ success: true, data: logs });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'SMS ডেলিভারি লগ লোড করা যায়নি।'),
        });
      }
    }
  );

  // -------------------------------------------------------------
  // CENTRALIZED SINGLE SMS DISPATCH (ENFORCES TOGGLES + QUOTA + REFUND GUARD)
  // -------------------------------------------------------------
  app.post(
    '/api/messaging/sms/dispatch',
    rateLimiter(60000, 60, 'sms_dispatch'),
    verifyTenantGuard,
    requireRoles(SMS_DISPATCH_ROLES),
    async (req: AuthRequest, res) => {
      let tenantId = '';
      let consumedUnits = 0;
      try {
        await ensureMessagingControlHydrated();
        tenantId = resolveAuthorizedTenantId(req);
        const rawTo = String(req.body?.to || '').trim();
        const normalizedTo = normalizeBdSmsPhone(rawTo);
        const message = String(req.body?.message || '').trim();
        const recipientName = String(req.body?.recipient_name || 'অভিভাবক').trim().slice(0, 120);
        const templateType = String(req.body?.template_type || 'General').trim().slice(0, 40);

        if (!normalizedTo || !/^\d{8,15}$/.test(normalizedTo) || !message || message.length > 1600) {
          return res.status(400).json({
            success: false,
            error: 'সঠিক মোবাইল নম্বর এবং ১ থেকে ১৬০০ অক্ষরের মধ্যে বার্তা প্রদান করুন।',
          });
        }

        const units = calculateSmsUnits(message);
        const raw = getGlobalMessagingConfigRaw();
        const isLiveConfigured = Boolean(
          raw.sms.api_key && raw.sms.api_endpoint && isSafeExternalGatewayUrl(raw.sms.api_endpoint)
        );

        // Sandbox mode validates toggles & positive balance WITHOUT burning paid tenant credits
        if (!isLiveConfigured) {
          const check = await checkInstitutionMessagingQuotaOnly(tenantId, 'sms', units);
          if (check.ok === false) {
            return res.status(check.status).json({
              success: false,
              code: check.code,
              error: check.error,
              quota: check.quota,
            });
          }

          const logItem = await recordSmsDispatchLog({
            institution_id: tenantId,
            recipient_mobile: rawTo,
            recipient_name: recipientName,
            template_type: templateType,
            message,
            sent_at: formatSmsTimestamp(),
            status: 'Sent',
            delivery_status: 'স্যান্ডবক্স (ক্রেডিট কাটা হয়নি)',
            mode: 'central_sandbox',
            units_used: 0,
          });

          await appendServerAuditLog(req, {
            institution_id: tenantId,
            action_type: 'CREATE',
            module: 'SMS Dispatch',
            target_id: normalizedTo.slice(-6),
            severity: 'info',
            details: `${templateType} SMS স্যান্ডবক্স প্রেরণ (${recipientName}): ক্রেডিট কাটা হয়নি, অবশিষ্ট ${check.quota.sms_remaining} টি`,
          });

          return res.json({
            success: true,
            mode: 'central_sandbox',
            delivery_status: 'স্যান্ডবক্স (ক্রেডিট কাটা হয়নি)',
            units_used: 0,
            quota: check.quota,
            log: logItem,
          });
        }

        const consumption = await consumeInstitutionMessagingQuotaAtomic(tenantId, 'sms', units);
        if (consumption.ok === false) {
          return res.status(consumption.status).json({
            success: false,
            code: consumption.code,
            error: consumption.error,
            quota: consumption.quota,
          });
        }
        consumedUnits = units;

        const live = await dispatchLiveMasterSms({
          provider: raw.sms.provider,
          endpoint: raw.sms.api_endpoint,
          apiKey: raw.sms.api_key,
          senderId: raw.sms.sender_id,
          to: normalizedTo,
          message,
        });

        if (!live.ok) {
          const refunded = await refundInstitutionMessagingQuotaAtomic(tenantId, 'sms', units);
          consumedUnits = 0;
          const failLog = await recordSmsDispatchLog({
            institution_id: tenantId,
            recipient_mobile: rawTo,
            recipient_name: recipientName,
            template_type: templateType,
            message,
            sent_at: formatSmsTimestamp(),
            status: 'Failed',
            delivery_status: live.statusText,
            mode: 'live_master_api',
            units_used: 0,
          });
          return res.status(502).json({
            success: false,
            code: 'PROVIDER_FAILED',
            error: `কেন্দ্রীয় SMS গেটওয়ে থেকে ডেলিভারি ব্যর্থ হয়েছে (${live.statusText})। আপনার ক্রেডিট ফেরত দেওয়া হয়েছে।`,
            quota: refunded,
            log: failLog,
          });
        }

        consumedUnits = 0;
        const okLog = await recordSmsDispatchLog({
          institution_id: tenantId,
          recipient_mobile: rawTo,
          recipient_name: recipientName,
          template_type: templateType,
          message,
          sent_at: formatSmsTimestamp(),
          status: 'Sent',
          delivery_status: live.statusText,
          mode: 'live_master_api',
          units_used: units,
        });

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'CREATE',
          module: 'SMS Dispatch',
          target_id: normalizedTo.slice(-6),
          severity: 'info',
          details: `${templateType} SMS প্রেরণ (${recipientName}): ${units} ক্রেডিট কর্তন, অবশিষ্ট ${consumption.quota.sms_remaining} টি`,
        });

        res.json({
          success: true,
          mode: 'live_master_api',
          delivery_status: live.statusText,
          units_used: units,
          quota: consumption.quota,
          log: okLog,
        });
      } catch (error: any) {
        let refundedQuota: any;
        if (consumedUnits > 0 && tenantId) {
          refundedQuota = await refundInstitutionMessagingQuotaAtomic(tenantId, 'sms', consumedUnits).catch(
            () => undefined
          );
        }
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'SMS পাঠানো যায়নি।'),
          ...(refundedQuota ? { quota: refundedQuota } : {}),
        });
      }
    }
  );

  // -------------------------------------------------------------
  // CENTRALIZED BULK SMS BATCH DISPATCH (UP TO 500 RECIPIENTS PER REQUEST)
  // -------------------------------------------------------------
  app.post(
    '/api/messaging/sms/dispatch-batch',
    rateLimiter(60000, 15, 'sms_dispatch_batch'),
    verifyTenantGuard,
    requireRoles(SMS_DISPATCH_ROLES),
    async (req: AuthRequest, res) => {
      let tenantId = '';
      let reservedUnits = 0;
      try {
        await ensureMessagingControlHydrated();
        tenantId = resolveAuthorizedTenantId(req);
        const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
        if (rawItems.length === 0 || rawItems.length > 500) {
          return res.status(400).json({
            success: false,
            error: 'একবারে ১ থেকে ৫০০ জন প্রাপকের তালিকা প্রদান করুন।',
          });
        }

        const sanitizedItems: Array<{
          rawTo: string;
          normalizedTo: string;
          recipientName: string;
          templateType: string;
          message: string;
          units: number;
        }> = [];

        for (const item of rawItems) {
          const rawTo = String(item?.to || '').trim();
          const normalizedTo = normalizeBdSmsPhone(rawTo);
          const message = String(item?.message || '').trim();
          if (!normalizedTo || !/^\d{8,15}$/.test(normalizedTo) || !message || message.length > 1600) {
            continue;
          }
          sanitizedItems.push({
            rawTo,
            normalizedTo,
            recipientName: String(item?.recipient_name || 'অভিভাবক').trim().slice(0, 120),
            templateType: String(item?.template_type || 'General').trim().slice(0, 40),
            message,
            units: calculateSmsUnits(message),
          });
        }

        if (sanitizedItems.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'তালিকায় কোনো বৈধ মোবাইল নম্বর ও বার্তা পাওয়া যায়নি।',
          });
        }

        const totalUnitsNeeded = sanitizedItems.reduce((sum, it) => sum + it.units, 0);
        const raw = getGlobalMessagingConfigRaw();
        const isLiveConfigured = Boolean(
          raw.sms.api_key && raw.sms.api_endpoint && isSafeExternalGatewayUrl(raw.sms.api_endpoint)
        );

        const logs: SMSQueueItem[] = [];
        let sentCount = 0;
        let failedCount = 0;
        let actualUnitsUsed = 0;
        let finalQuota: any;

        if (!isLiveConfigured) {
          const check = await checkInstitutionMessagingQuotaOnly(tenantId, 'sms', totalUnitsNeeded);
          if (check.ok === false) {
            return res.status(check.status).json({
              success: false,
              code: check.code,
              error: check.error,
              quota: check.quota,
            });
          }
          finalQuota = check.quota;
          const ts = formatSmsTimestamp();
          for (const it of sanitizedItems) {
            sentCount++;
            const logItem = await recordSmsDispatchLog({
              institution_id: tenantId,
              recipient_mobile: it.rawTo,
              recipient_name: it.recipientName,
              template_type: it.templateType,
              message: it.message,
              sent_at: ts,
              status: 'Sent',
              delivery_status: 'স্যান্ডবক্স (ক্রেডিট কাটা হয়নি)',
              mode: 'central_sandbox',
              units_used: 0,
            });
            logs.push(logItem);
          }

          await appendServerAuditLog(req, {
            institution_id: tenantId,
            action_type: 'CREATE',
            module: 'SMS Batch Dispatch',
            target_id: `batch_${sentCount}`,
            severity: 'info',
            details: `বাল্ক স্যান্ডবক্স SMS প্রেরণ: ${sentCount} জন প্রাপক (ক্রেডিট কাটা হয়নি)`,
          });

          return res.json({
            success: true,
            mode: 'central_sandbox',
            sent_count: sentCount,
            failed_count: 0,
            skipped_count: rawItems.length - sanitizedItems.length,
            units_used: 0,
            quota: finalQuota,
            logs: logs.slice(0, 50),
          });
        }

        const consumption = await consumeInstitutionMessagingQuotaAtomic(tenantId, 'sms', totalUnitsNeeded);
        if (consumption.ok === false) {
          return res.status(consumption.status).json({
            success: false,
            code: consumption.code,
            error: consumption.error,
            quota: consumption.quota,
          });
        }
        reservedUnits = totalUnitsNeeded;
        finalQuota = consumption.quota;

        let failedUnits = 0;
        const CONCURRENCY = 5;
        for (let i = 0; i < sanitizedItems.length; i += CONCURRENCY) {
          const chunk = sanitizedItems.slice(i, i + CONCURRENCY);
          const outcomes = await Promise.all(
            chunk.map(async (it) => {
              const live = await dispatchLiveMasterSms({
                provider: raw.sms.provider,
                endpoint: raw.sms.api_endpoint,
                apiKey: raw.sms.api_key,
                senderId: raw.sms.sender_id,
                to: it.normalizedTo,
                message: it.message,
              });
              return { it, live };
            })
          );

          const ts = formatSmsTimestamp();
          for (const { it, live } of outcomes) {
            if (live.ok) {
              sentCount++;
              actualUnitsUsed += it.units;
              const okLog = await recordSmsDispatchLog({
                institution_id: tenantId,
                recipient_mobile: it.rawTo,
                recipient_name: it.recipientName,
                template_type: it.templateType,
                message: it.message,
                sent_at: ts,
                status: 'Sent',
                delivery_status: live.statusText,
                mode: 'live_master_api',
                units_used: it.units,
              });
              logs.push(okLog);
            } else {
              failedCount++;
              failedUnits += it.units;
              const failLog = await recordSmsDispatchLog({
                institution_id: tenantId,
                recipient_mobile: it.rawTo,
                recipient_name: it.recipientName,
                template_type: it.templateType,
                message: it.message,
                sent_at: ts,
                status: 'Failed',
                delivery_status: live.statusText,
                mode: 'live_master_api',
                units_used: 0,
              });
              logs.push(failLog);
            }
          }
        }

        if (failedUnits > 0) {
          finalQuota = await refundInstitutionMessagingQuotaAtomic(tenantId, 'sms', failedUnits);
        }
        reservedUnits = 0;

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'CREATE',
          module: 'SMS Batch Dispatch',
          target_id: `batch_${sentCount}`,
          severity: failedCount > 0 ? 'medium' : 'info',
          details: `বাল্ক SMS সম্পন্ন: সফল ${sentCount}, ব্যর্থ ${failedCount}, ব্যবহৃত ক্রেডিট ${actualUnitsUsed}, অবশিষ্ট ${finalQuota.sms_remaining}`,
        });

        res.json({
          success: sentCount > 0,
          mode: 'live_master_api',
          sent_count: sentCount,
          failed_count: failedCount,
          skipped_count: rawItems.length - sanitizedItems.length,
          units_used: actualUnitsUsed,
          quota: finalQuota,
          logs: logs.slice(0, 50),
          ...(sentCount === 0
            ? { error: 'গেটওয়ে ত্রুটির কারণে কোনো SMS পাঠানো যায়নি। আপনার ক্রেডিট ফেরত দেওয়া হয়েছে।' }
            : {}),
        });
      } catch (error: any) {
        let refundedQuota: any;
        if (reservedUnits > 0 && tenantId) {
          refundedQuota = await refundInstitutionMessagingQuotaAtomic(tenantId, 'sms', reservedUnits).catch(
            () => undefined
          );
        }
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'বাল্ক SMS পাঠানো যায়নি।'),
          ...(refundedQuota ? { quota: refundedQuota } : {}),
        });
      }
    }
  );

  // -------------------------------------------------------------
  // CROSS-DEVICE SERVER-SIDE PORTAL NOTIFICATIONS
  // -------------------------------------------------------------
  app.get('/api/notifications', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const role = String(req.user?.role || 'student');
      const uid = String(req.user?.uid || '');
      const userKey = `${role}:${uid}`;

      let allowedRecipientIds: Set<string> | undefined;
      const roleLower = role.toLowerCase();
      if (roleLower === 'student' || roleLower === 'guardian') {
        allowedRecipientIds = await resolveCallerStudentIds(
          tenantId,
          uid,
          resolveEffectiveLearnerRole(req.user)
        );
        if (uid) allowedRecipientIds.add(uid);
      } else if (roleLower === 'teacher') {
        allowedRecipientIds = await resolveCallerMessagingIds(tenantId, uid, role);
        if (uid) allowedRecipientIds.add(uid);
      }

      const userRoles: string[] = Array.isArray((req.user as any)?.roles)
        ? (req.user as any).roles.map((r: any) => String(r))
        : [role];

      const items = getTenantPortalNotificationsForUser({
        institutionId: tenantId,
        userKey,
        role,
        roles: userRoles,
        allowedRecipientIds,
        limit: Number(req.query.limit) || 100,
      });
      res.json({ success: true, data: items });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: toSafeClientError(error, 'নোটিফিকেশন লোড করা যায়নি।'),
      });
    }
  });

  app.post(
    '/api/notifications',
    rateLimiter(60000, 120, 'notifications_create'),
    verifyTenantGuard,
    requireRoles(SMS_DISPATCH_ROLES),
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const body = req.body && typeof req.body === 'object' ? req.body : {};
        const title = String(body.title || '').trim();
        const message = String(body.message || '').trim();
        if (!title || !message) {
          return res.status(400).json({ success: false, error: 'নোটিফিকেশনের শিরোনাম ও বার্তা আবশ্যক।' });
        }
        if (title.length > 200 || message.length > 1000) {
          return res.status(400).json({
            success: false,
            error: 'নোটিফিকেশনের শিরোনাম (সর্বোচ্চ ২০০ অক্ষর) ও বার্তা (সর্বোচ্চ ১০০০ অক্ষর) নির্ধারিত সীমার মধ্যে হতে হবে।',
          });
        }
        let safeMeta: Record<string, any> | undefined;
        if (body.meta && typeof body.meta === 'object' && !Array.isArray(body.meta)) {
          try {
            if (JSON.stringify(body.meta).length > 4096) {
              return res.status(400).json({
                success: false,
                error: 'নোটিফিকেশন মেটাডাটা অনুমোদিত সীমা অতিক্রম করেছে।',
              });
            }
            safeMeta = body.meta;
          } catch {
            return res.status(400).json({ success: false, error: 'অবৈধ নোটিফিকেশন মেটাডাটা।' });
          }
        }
        const safeTargetRoles = Array.isArray(body.target_roles)
          ? body.target_roles
              .slice(0, 20)
              .map((r: any) => String(r || '').trim().slice(0, 48))
              .filter(Boolean)
          : undefined;
        const created = createServerPortalNotification(tenantId, {
          institution_id: tenantId,
          target_portal: String(body.target_portal || 'admin').trim().slice(0, 32) as any,
          target_roles: safeTargetRoles,
          recipient_id: body.recipient_id ? String(body.recipient_id).trim().slice(0, 120) : undefined,
          recipient_name: body.recipient_name ? String(body.recipient_name).trim().slice(0, 120) : undefined,
          recipient_mobile: body.recipient_mobile ? String(body.recipient_mobile).trim().slice(0, 30) : undefined,
          title,
          message,
          category: body.category ? String(body.category).trim().slice(0, 40) : undefined,
          type: String(body.type || 'system').trim().slice(0, 40) as any,
          meta: safeMeta,
        });
        res.status(201).json({ success: true, data: created });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'নোটিফিকেশন সংরক্ষণ করা যায়নি।'),
        });
      }
    }
  );

  app.post('/api/notifications/read', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const userKey = `${String(req.user?.role || 'user')}:${String(req.user?.uid || '')}`;
      const notificationId = req.body?.id ? String(req.body.id).trim().slice(0, 120) : undefined;
      const updated = markPortalNotificationsReadForUser({
        institutionId: tenantId,
        userKey,
        notificationId,
      });
      res.json({ success: true, updated });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: toSafeClientError(error, 'নোটিফিকেশন পঠিত করা যায়নি।'),
      });
    }
  });

  app.delete('/api/notifications', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const userKey = `${String(req.user?.role || 'user')}:${String(req.user?.uid || '')}`;
      const cleared = clearPortalNotificationsForUser({
        institutionId: tenantId,
        userKey,
      });
      res.json({ success: true, cleared });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: toSafeClientError(error, 'নোটিফিকেশন পরিষ্কার করা যায়নি।'),
      });
    }
  });

  // -------------------------------------------------------------
  // MULTI-DEVICE WEB PUSH NOTIFICATIONS (Phone / Tablet / Desktop)
  // -------------------------------------------------------------
  app.get('/api/notifications/push/public-key', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const uid = String(req.user?.uid || '');
      const role = String(req.user?.role || 'student');
      const vapid = getOrCreateVapidConfig();
      const subs = getUserPushSubscriptions({ institutionId: tenantId, userUid: uid, role });
      res.json({
        success: true,
        data: {
          publicKey: vapid.publicKey,
          enabled: true,
          subscriptionCount: subs.length,
        },
      });
    } catch (error: any) {
      res.status(500).json({
        success: false,
        error: toSafeClientError(error, 'পুশ কনফিগারেশন লোড করা যায়নি।'),
      });
    }
  });

  app.post(
    '/api/notifications/push/subscribe',
    rateLimiter(60000, 30, 'push_subscribe'),
    verifyTenantGuard,
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const uid = String(req.user?.uid || '').trim();
        const role = String(req.user?.role || 'student').trim().toLowerCase();
        const userRoles: string[] = Array.isArray((req.user as any)?.roles)
          ? (req.user as any).roles.map((r: any) => String(r))
          : [role];

        const sub = req.body?.subscription || req.body || {};
        const endpoint = String(sub.endpoint || '').trim();
        const p256dh = String(sub?.keys?.p256dh || '').trim();
        const authKey = String(sub?.keys?.auth || '').trim();

        const base64UrlRegex = /^[A-Za-z0-9\-_=]+$/;
        if (
          !endpoint ||
          !p256dh ||
          !authKey ||
          p256dh.length > 200 ||
          authKey.length > 100 ||
          !base64UrlRegex.test(p256dh) ||
          !base64UrlRegex.test(authKey)
        ) {
          return res.status(400).json({
            success: false,
            error: 'অবৈধ পুশ সাবস্ক্রিপশন তথ্য প্রদান করা হয়েছে।',
          });
        }

        const endpointCheck = isAllowedPushEndpointUrl(endpoint);
        if (!endpointCheck.valid) {
          return res.status(400).json({
            success: false,
            error: endpointCheck.reason || 'অবৈধ পুশ এন্ডপয়েন্ট URL।',
          });
        }

        const recipientIds = new Set<string>();
        if (uid) recipientIds.add(uid);
        if (role === 'student' || role === 'guardian') {
          const stdIds = await resolveCallerStudentIds(
            tenantId,
            uid,
            resolveEffectiveLearnerRole(req.user)
          );
          stdIds.forEach((id) => recipientIds.add(id));
        } else if (role === 'teacher') {
          const tchIds = await resolveCallerMessagingIds(tenantId, uid, role);
          tchIds.forEach((id) => recipientIds.add(id));
        }

        const deviceLabel = String(req.body?.device_label || 'Web Device').trim().slice(0, 80);
        const saved = upsertPushSubscription({
          endpoint,
          keys: { p256dh, auth: authKey },
          institutionId: tenantId,
          userUid: uid,
          role,
          roles: userRoles,
          recipientIds: Array.from(recipientIds),
          deviceLabel,
        });

        res.status(201).json({
          success: true,
          data: {
            id: saved.id,
            device_label: saved.device_label,
            portal_group: saved.portal_group,
          },
        });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'ডিভাইস পুশ নোটিফিকেশন নিবন্ধন করা যায়নি।'),
        });
      }
    }
  );

  app.post(
    '/api/notifications/push/unsubscribe',
    rateLimiter(60000, 30, 'push_unsubscribe'),
    verifyTenantGuard,
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const uid = String(req.user?.uid || '').trim();
        const endpoint = String(req.body?.endpoint || '').trim();
        const removed = endpoint
          ? removePushSubscriptionByEndpoint(endpoint, {
              institutionId: tenantId,
              userUid: uid,
              isSuperAdmin: Boolean(req.user?.is_super_admin),
            })
          : false;
        res.json({ success: true, removed });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'পুশ সাবস্ক্রিপশন বাতিল করা যায়নি।'),
        });
      }
    }
  );

  app.post(
    '/api/notifications/push/test',
    rateLimiter(60000, 12, 'push_test'),
    verifyTenantGuard,
    async (req: AuthRequest, res) => {
      try {
        const tenantId = resolveAuthorizedTenantId(req);
        const uid = String(req.user?.uid || '');
        const role = String(req.user?.role || 'student');
        const outcome = await sendTestWebPushToUser({
          institutionId: tenantId,
          userUid: uid,
          role,
        });

        if (outcome.totalSubscriptions === 0) {
          return res.status(404).json({
            success: false,
            error: 'এই অ্যাকাউন্টের জন্য এখনো কোনো নিবন্ধিত ডিভাইস পাওয়া যায়নি। প্রথমে পুশ নোটিফিকেশন চালু করুন।',
          });
        }

        res.json({
          success: outcome.sent > 0,
          data: outcome,
          message:
            outcome.sent > 0
              ? `আপনার ${outcome.sent} টি ডিভাইসের নোটিফিকেশন বারে টেস্ট পুশ পাঠানো হয়েছে।`
              : 'ডিভাইসে টেস্ট পুশ পৌঁছায়নি। অনুগ্রহ করে পুশ সুইচটি বন্ধ করে পুনরায় চালু করুন।',
        });
      } catch (error: any) {
        res.status(500).json({
          success: false,
          error: toSafeClientError(error, 'টেস্ট পুশ নোটিফিকেশন পাঠানো যায়নি।'),
        });
      }
    }
  );
}
