import crypto from 'crypto';
import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  type AuthRequest,
} from '../../middleware/auth.ts';
import { rateLimiter } from '../../middleware/security.ts';
import {
  getTenantMessages,
  getTenantConversations,
  createDirectMessage,
  markConversationMessagesRead,
} from '../../db/messages.ts';
import {
  ADMIN_INSTITUTION_ROLES,
  resolveAuthorizedTenantId,
  resolveCallerMessagingIds,
  resolveCallerStudentIds,
  resolveEffectiveLearnerRole,
  isSafeMediaUrl,
} from '../serverHelpers.ts';
import { classifyClientError, sendSafeErrorResponse } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';
import {
  consumeInstitutionMessagingQuotaAtomic,
  ensureMessagingControlHydrated,
  getGlobalMessagingConfigRaw,
  reconcileWhatsAppWebhookStatus,
  recordWhatsAppDispatchLog,
  recordWhatsAppDispatchLogsBatch,
  refundInstitutionMessagingQuotaAtomic,
} from '../../db/messagingControl.ts';
import { getTeachers, getStaff } from '../../db/teachers.ts';
import {
  dispatchLiveWhatsAppCloud,
  formatSmsTimestamp,
  normalizeWhatsAppE164,
} from '../messagingProviders.ts';
import { handleInboundWhatsAppMessage } from '../whatsappAutoReply.ts';

const WHATSAPP_DISPATCH_ROLES = Array.from(
  new Set([...ADMIN_INSTITUTION_ROLES, 'office_staff', 'accountant', 'admission_officer'])
);

const ALLOWED_MESSAGE_ROLES = new Set([
  'teacher',
  'guardian',
  'student',
  'principal',
  'vice_principal',
  'institution_admin',
  'super_admin',
  'office_staff',
  'staff',
]);

export function registerMessagingRoutes(app: Express) {
  // Real Meta WhatsApp Cloud API Webhook Status (Auth-protected)
  app.get('/api/whatsapp/webhook-status', verifyTenantGuard, async (_req: AuthRequest, res) => {
    await ensureMessagingControlHydrated();
    const rawMaster = getGlobalMessagingConfigRaw().whatsapp;
    const cloudConfigured = Boolean(rawMaster.access_token && rawMaster.phone_number_id);
    const verifyTokenConfigured = Boolean(String(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '').trim());
    const appSecretConfigured = Boolean(String(process.env.WHATSAPP_APP_SECRET || '').trim());
    res.json({
      success: true,
      data: {
        cloud_api_configured: cloudConfigured,
        live_api_configured: cloudConfigured,
        webhook_verify_configured: verifyTokenConfigured,
        webhook_verified_token_configured: verifyTokenConfigured,
        webhook_signature_verified: appSecretConfigured,
        webhook_path: '/api/whatsapp/webhook',
        api_version: rawMaster.api_version || 'v21.0',
        verified_sender_name: rawMaster.verified_sender_name || '',
        status_label:
          cloudConfigured && verifyTokenConfigured
            ? 'Live & Connected'
            : cloudConfigured
            ? 'Outbound Live (Webhook Verify Token Pending)'
            : 'Not Configured (Master API Pending)',
      },
    });
  });

  // Real Meta WhatsApp Cloud API Inbound Webhook Verification (GET)
  app.get('/api/whatsapp/webhook', (req, res) => {
    const mode = String(req.query['hub.mode'] || '');
    const token = String(req.query['hub.verify_token'] || '');
    const challenge = String(req.query['hub.challenge'] || '');
    const expected = String(process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '').trim();

    if (!expected || mode !== 'subscribe' || !token || !challenge) {
      return res.sendStatus(403);
    }

    const tokenBuf = Buffer.from(token, 'utf8');
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (tokenBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(tokenBuf, expectedBuf)) {
      return res.sendStatus(403);
    }
    return res.status(200).type('text/plain').send(challenge);
  });

  // Real Meta WhatsApp Cloud API Inbound Webhook Receiver (POST)
  app.post('/api/whatsapp/webhook', rateLimiter(60000, 120, 'whatsapp_webhook'), async (req, res) => {
    try {
      const appSecret = String(process.env.WHATSAPP_APP_SECRET || '').trim();
      if (!appSecret) {
        return res.status(403).json({ success: false, error: 'Webhook signature verification is not configured' });
      }
      const providedSig = String(req.headers['x-hub-signature-256'] || '').trim();
      const rawPayload: Buffer = Buffer.isBuffer((req as any).rawBody)
        ? (req as any).rawBody
        : Buffer.from(JSON.stringify(req.body || {}), 'utf8');
      const expectedSig = `sha256=${crypto
        .createHmac('sha256', appSecret)
        .update(rawPayload)
        .digest('hex')}`;
      const a = Buffer.from(providedSig, 'utf8');
      const b = Buffer.from(expectedSig, 'utf8');
      if (!providedSig || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(403).json({ success: false, error: 'Invalid webhook signature' });
      }

      const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
      for (const entry of entries) {
        const changes = Array.isArray(entry?.changes) ? entry.changes : [];
        for (const change of changes) {
          const metaPhoneNumberId = String(change?.value?.metadata?.phone_number_id || '').trim();
          const metaDisplayPhone = String(change?.value?.metadata?.display_phone_number || '').trim();

          // 1. Reconcile outbound delivery statuses (sent / delivered / read / failed + auto-refund on async failure)
          const statuses = Array.isArray(change?.value?.statuses) ? change.value.statuses : [];
          for (const st of statuses.slice(0, 40)) {
            const msgId = String(st?.id || '').trim();
            const rawStatus = String(st?.status || '').trim().toLowerCase();
            if (msgId && (rawStatus === 'sent' || rawStatus === 'delivered' || rawStatus === 'read' || rawStatus === 'failed')) {
              const errMsg =
                st?.errors?.[0]?.message ||
                st?.errors?.[0]?.error_data?.details ||
                st?.errors?.[0]?.title ||
                undefined;
              await reconcileWhatsAppWebhookStatus({
                metaMessageId: msgId,
                status: rawStatus as 'sent' | 'delivered' | 'read' | 'failed',
                errorMessage: errMsg ? String(errMsg) : undefined,
              }).catch(() => {});
            }
          }

          // 2. Process inbound guardian messages (live auto-reply bot + admin portal notification)
          const messages = Array.isArray(change?.value?.messages) ? change.value.messages : [];
          for (const msg of messages.slice(0, 20)) {
            const from = String(msg?.from || '').trim().slice(0, 24);
            const textBody = String(msg?.text?.body || msg?.button?.text || '').trim().slice(0, 400);
            if (from && textBody) {
              await handleInboundWhatsAppMessage({
                phoneNumberId: metaPhoneNumberId,
                displayPhoneNumber: metaDisplayPhone,
                senderPhone: from,
                textBody,
              });
            }
          }
        }
      }

      return res.status(200).json({ success: true });
    } catch (err: any) {
      console.error('[whatsapp-webhook] Inbound processing error:', err?.message || err);
      return res.status(200).json({ success: true });
    }
  });

  // WhatsApp Single Notification Route (Protected by verifyTenantGuard + Super Admin Master API & Per-Tenant Quota)
  app.post(
    '/api/whatsapp/notify',
    rateLimiter(60000, 60, 'whatsapp_notify'),
    verifyTenantGuard,
    requireRoles(WHATSAPP_DISPATCH_ROLES),
    async (req: AuthRequest, res) => {
      let tenantId = '';
      let quotaConsumed = false;
      try {
        await ensureMessagingControlHydrated();
        tenantId = resolveAuthorizedTenantId(req);
        const rawTo = String(req.body?.to || '').trim();
        const e164To = normalizeWhatsAppE164(rawTo);
        const message = String(req.body?.message || '').trim();
        const recipientName = String(req.body?.recipient_name || 'অভিভাবক').trim().slice(0, 120);
        const triggerType = String(req.body?.trigger_type || 'Notification').trim().slice(0, 60);
        const templateName = req.body?.template_name ? String(req.body.template_name).trim() : undefined;
        const templateLang = req.body?.template_lang ? String(req.body.template_lang).trim() : undefined;
        const templateParams = Array.isArray(req.body?.template_params)
          ? req.body.template_params.map((p: any) => String(p ?? ''))
          : undefined;
        const usedMessageType: 'template' | 'text' =
          templateName && /^[a-z0-9_]{2,128}$/.test(templateName) ? 'template' : 'text';
        const previewText = (message || (templateName ? `[Template: ${templateName}]` : '')).slice(0, 220);

        if (!e164To || (!message && !templateName) || message.length > 2000) {
          return res.status(400).json({
            success: false,
            error: 'সঠিক মোবাইল নম্বর (যেমন 017XXXXXXXX বা 88017XXXXXXXX) এবং বার্তা (সর্বোচ্চ ২০০০ অক্ষর) প্রদান করুন।',
          });
        }

        const rawMaster = getGlobalMessagingConfigRaw().whatsapp;
        const whatsappToken = rawMaster.access_token;
        const phoneNumberId = rawMaster.phone_number_id;
        const apiVersion = /^v\d+\.\d+$/.test(rawMaster.api_version || '') ? rawMaster.api_version : 'v21.0';

        // Block dispatch when master WhatsApp Cloud API credentials are not configured
        if (!whatsappToken || !phoneNumberId) {
          return res.status(503).json({
            success: false,
            code: 'GATEWAY_NOT_CONFIGURED',
            configured: false,
            error: 'কেন্দ্রীয় WhatsApp Cloud API এখনো কনফিগার করা হয়নি। সুপার এডমিন প্যানেল থেকে Access Token ও Phone Number ID সেট করুন।',
          });
        }

        // Live API: atomically consume 1 credit, then dispatch via Meta Cloud API (auto-refund on failure)
        const consumption = await consumeInstitutionMessagingQuotaAtomic(tenantId, 'whatsapp', 1);
        if (consumption.ok === false) {
          return res.status(consumption.status).json({
            success: false,
            code: consumption.code,
            error: consumption.error,
            quota: consumption.quota,
          });
        }
        quotaConsumed = true;

        const live = await dispatchLiveWhatsAppCloud({
          apiVersion,
          phoneNumberId,
          accessToken: whatsappToken,
          to: e164To,
          message,
          templateName,
          templateLang,
          templateParams,
        });

        const metaMsgId = String(live.data?.messages?.[0]?.id || '').trim() || undefined;
        if (!live.ok) {
          const refunded = await refundInstitutionMessagingQuotaAtomic(tenantId, 'whatsapp', 1);
          quotaConsumed = false;
          const failLog = await recordWhatsAppDispatchLog({
            institution_id: tenantId,
            recipient_mobile: rawTo || e164To,
            recipient_name: recipientName,
            trigger_type: triggerType,
            message_type: usedMessageType,
            template_name: usedMessageType === 'template' ? templateName : undefined,
            message_preview: previewText,
            meta_message_id: metaMsgId,
            status: 'failed',
            error_message: live.error || 'Meta API Error',
            mode: 'live_master_api',
            units_used: 0,
            refunded: true,
            sent_at: formatSmsTimestamp(),
          });
          return res.status(live.status === 504 ? 504 : 502).json({
            success: false,
            code: live.status === 504 ? 'PROVIDER_TIMEOUT' : 'PROVIDER_FAILED',
            error: `${live.error || 'হোয়াটসঅ্যাপ ক্লাউড API থেকে বার্তা পাঠানো যায়নি।'} (আপনার ক্রেডিট ফেরত দেওয়া হয়েছে)`,
            quota: refunded,
            log: failLog,
          });
        }

        quotaConsumed = false;
        const okLog = await recordWhatsAppDispatchLog({
          institution_id: tenantId,
          recipient_mobile: rawTo || e164To,
          recipient_name: recipientName,
          trigger_type: triggerType,
          message_type: usedMessageType,
          template_name: usedMessageType === 'template' ? templateName : undefined,
          message_preview: previewText,
          meta_message_id: metaMsgId,
          status: 'sent',
          mode: 'live_master_api',
          units_used: 1,
          sent_at: formatSmsTimestamp(),
        });
        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'CREATE',
          module: 'WHATSAPP_NOTIFY',
          target_id: e164To.slice(-6),
          details: `হোয়াটসঅ্যাপ বার্তা প্রেরণ সম্পন্ন (${e164To}) — অবশিষ্ট কোটা: ${consumption.quota.whatsapp_remaining}`,
        });

        res.status(200).json({
          success: true,
          mode: 'live_master_api',
          configured: true,
          units_used: 1,
          quota: consumption.quota,
          log: okLog,
          data: live.data,
        });
      } catch (error: any) {
        let refundedQuota: any;
        if (quotaConsumed && tenantId) {
          refundedQuota = await refundInstitutionMessagingQuotaAtomic(tenantId, 'whatsapp', 1).catch(
            () => undefined
          );
        }
        console.error('WhatsApp API Error:', error?.message || error);
        const isTimeout = error?.name === 'AbortError';
        if (isTimeout) {
          return res.status(504).json({
            success: false,
            code: 'PROVIDER_TIMEOUT',
            error: 'হোয়াটসঅ্যাপ ক্লাউড API টাইমআউট হয়েছে। আপনার ক্রেডিট ফেরত দেওয়া হয়েছে। [কোড: PROVIDER_TIMEOUT]',
            ...(refundedQuota ? { quota: refundedQuota } : {}),
          });
        }
        const classified = classifyClientError(error, 'হোয়াটসঅ্যাপ বার্তা পাঠানো যায়নি। আপনার ক্রেডিট ফেরত দেওয়া হয়েছে।');
        const statusCode = classified.code === 'SERVER_ERR' ? 502 : classified.statusCode;
        const code = classified.code === 'SERVER_ERR' ? 'PROVIDER_FAILED' : classified.code;
        return res.status(statusCode).json({
          success: false,
          code,
          error: classified.message,
          ...(refundedQuota ? { quota: refundedQuota } : {}),
        });
      }
    }
  );

  // WhatsApp Batch Notification Route (up to 100 recipients per request)
  app.post(
    '/api/whatsapp/notify-batch',
    rateLimiter(60000, 15, 'whatsapp_notify_batch'),
    verifyTenantGuard,
    requireRoles(WHATSAPP_DISPATCH_ROLES),
    async (req: AuthRequest, res) => {
      let tenantId = '';
      let reservedUnits = 0;
      try {
        await ensureMessagingControlHydrated();
        tenantId = resolveAuthorizedTenantId(req);
        const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
        if (rawItems.length === 0 || rawItems.length > 100) {
          return res.status(400).json({
            success: false,
            error: 'একবারে ১ থেকে ১০০ জন প্রাপকের তালিকা প্রদান করুন।',
          });
        }

        const sanitized = rawItems
          .map((item: any) => ({
            rawTo: String(item?.to || '').trim(),
            to: normalizeWhatsAppE164(item?.to),
            recipientName: String(item?.recipient_name || 'অভিভাবক').trim().slice(0, 120),
            triggerType: String(item?.trigger_type || 'Broadcast').trim().slice(0, 60),
            message: String(item?.message || '').trim(),
            templateName: item?.template_name ? String(item.template_name).trim() : undefined,
            templateLang: item?.template_lang ? String(item.template_lang).trim() : undefined,
            templateParams: Array.isArray(item?.template_params)
              ? item.template_params.map((p: any) => String(p ?? ''))
              : undefined,
          }))
          .filter((it: any) => it.to && (it.message || it.templateName) && it.message.length <= 2000);

        if (sanitized.length === 0) {
          return res.status(400).json({
            success: false,
            error: 'তালিকায় কোনো বৈধ WhatsApp মোবাইল নম্বর ও বার্তা পাওয়া যায়নি।',
          });
        }

        const rawMaster = getGlobalMessagingConfigRaw().whatsapp;
        const whatsappToken = rawMaster.access_token;
        const phoneNumberId = rawMaster.phone_number_id;
        const apiVersion = /^v\d+\.\d+$/.test(rawMaster.api_version || '') ? rawMaster.api_version : 'v21.0';

        if (!whatsappToken || !phoneNumberId) {
          return res.status(503).json({
            success: false,
            code: 'GATEWAY_NOT_CONFIGURED',
            configured: false,
            error: 'কেন্দ্রীয় WhatsApp Cloud API এখনো কনফিগার করা হয়নি। সুপার এডমিন প্যানেল থেকে Access Token ও Phone Number ID সেট করুন।',
          });
        }

        const consumption = await consumeInstitutionMessagingQuotaAtomic(tenantId, 'whatsapp', sanitized.length);
        if (consumption.ok === false) {
          return res.status(consumption.status).json({
            success: false,
            code: consumption.code,
            error: consumption.error,
            quota: consumption.quota,
          });
        }
        reservedUnits = sanitized.length;
        let finalQuota = consumption.quota;

        let sentCount = 0;
        let failedCount = 0;
        let firstError = '';
        const pendingWaLogs: Array<Parameters<typeof recordWhatsAppDispatchLog>[0]> = [];
        const CONCURRENCY = 5;
        for (let i = 0; i < sanitized.length; i += CONCURRENCY) {
          const chunk = sanitized.slice(i, i + CONCURRENCY);
          const outcomes = await Promise.all(
            chunk.map(async (it: any) => {
              const live = await dispatchLiveWhatsAppCloud({
                apiVersion,
                phoneNumberId,
                accessToken: whatsappToken,
                to: it.to,
                message: it.message,
                templateName: it.templateName,
                templateLang: it.templateLang,
                templateParams: it.templateParams,
              });
              return { it, live };
            })
          );
          const ts = formatSmsTimestamp();
          for (const { it, live } of outcomes) {
            const msgType: 'template' | 'text' =
              it.templateName && /^[a-z0-9_]{2,128}$/.test(it.templateName) ? 'template' : 'text';
            const metaMsgId = String(live.data?.messages?.[0]?.id || '').trim() || undefined;
            if (live.ok) {
              sentCount++;
              pendingWaLogs.push({
                institution_id: tenantId,
                recipient_mobile: it.rawTo || it.to,
                recipient_name: it.recipientName,
                trigger_type: it.triggerType,
                message_type: msgType,
                template_name: msgType === 'template' ? it.templateName : undefined,
                message_preview: (it.message || `[Template: ${it.templateName}]`).slice(0, 220),
                meta_message_id: metaMsgId,
                status: 'sent',
                mode: 'live_master_api',
                units_used: 1,
                sent_at: ts,
              });
            } else {
              failedCount++;
              if (!firstError && live.error) firstError = live.error;
              pendingWaLogs.push({
                institution_id: tenantId,
                recipient_mobile: it.rawTo || it.to,
                recipient_name: it.recipientName,
                trigger_type: it.triggerType,
                message_type: msgType,
                template_name: msgType === 'template' ? it.templateName : undefined,
                message_preview: (it.message || `[Template: ${it.templateName}]`).slice(0, 220),
                meta_message_id: metaMsgId,
                status: 'failed',
                error_message: live.error || 'Meta API Error',
                mode: 'live_master_api',
                units_used: 0,
                refunded: true,
                sent_at: ts,
              });
            }
          }
        }

        reservedUnits = failedCount;
        if (failedCount > 0) {
          finalQuota = await refundInstitutionMessagingQuotaAtomic(tenantId, 'whatsapp', failedCount);
          reservedUnits = 0;
        }

        await recordWhatsAppDispatchLogsBatch(pendingWaLogs).catch((logErr) => {
          console.error('[WhatsApp Batch] Log persistence warning (messages already dispatched):', logErr);
        });

        await appendServerAuditLog(req, {
          institution_id: tenantId,
          action_type: 'CREATE',
          module: 'WHATSAPP_BATCH_NOTIFY',
          target_id: `wa_batch_${sentCount}`,
          details: `বাল্ক WhatsApp প্রেরণ: সফল ${sentCount}, ব্যর্থ ${failedCount}, অবশিষ্ট ${finalQuota.whatsapp_remaining}`,
        }).catch(() => {});

        res.status(200).json({
          success: sentCount > 0,
          mode: 'live_master_api',
          sent_count: sentCount,
          failed_count: failedCount,
          units_used: sentCount,
          quota: finalQuota,
          ...(firstError && sentCount === 0 ? { error: firstError } : {}),
        });
      } catch (error: any) {
        let refundedQuota: any;
        if (reservedUnits > 0 && tenantId) {
          refundedQuota = await refundInstitutionMessagingQuotaAtomic(
            tenantId,
            'whatsapp',
            reservedUnits
          ).catch(() => undefined);
        }
        const classified = classifyClientError(error, 'বাল্ক হোয়াটসঅ্যাপ বার্তা পাঠানো যায়নি।');
        const statusCode = classified.code === 'SERVER_ERR' ? 502 : classified.statusCode;
        return res.status(statusCode).json({
          success: false,
          code: classified.code,
          error: classified.message,
          ...(refundedQuota ? { quota: refundedQuota } : {}),
        });
      }
    }
  );

  // -------------------------------------------------------------
  // Teacher - Guardian Direct Messaging Routes (Protected by verifyTenantGuard)
  // -------------------------------------------------------------
  app.get('/api/messages/conversations', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const authUser = req.user;
      const authRoles: string[] = Array.isArray((authUser as any)?.roles) && (authUser as any).roles.length > 0
        ? (authUser as any).roles
        : authUser?.role
        ? [String(authUser.role)]
        : [];
      const isAdminUser = Boolean(
        authUser && (
          authUser.is_super_admin ||
          authRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(String(r)))
        )
      );

      const userId = isAdminUser
        ? (req.query.user_id ? String(req.query.user_id).slice(0, 120) : authUser?.uid)
        : authUser?.uid;
      const role = isAdminUser
        ? (req.query.role ? String(req.query.role).slice(0, 48) : authUser?.role)
        : authUser?.role;

      const allowedIds =
        !isAdminUser && authUser?.uid
          ? Array.from(
              await resolveCallerMessagingIds(
                tenantId,
                String(authUser.uid),
                resolveEffectiveLearnerRole(authUser) || String(role || '')
              )
            )
          : req.query.user_id
          ? [String(req.query.user_id).slice(0, 120)]
          : undefined;

      const convs = await getTenantConversations(tenantId, userId, role, allowedIds);
      res.json({ success: true, data: convs });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'কথোপকথন লোড করা যায়নি।');
    }
  });

  app.get('/api/messages/thread', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const conversationId = req.query.conversation_id ? String(req.query.conversation_id).trim().slice(0, 180) : undefined;
      if (!conversationId) {
        return res.status(400).json({ success: false, error: 'conversation_id is required' });
      }

      const authUser = req.user;
      const authRoles: string[] = Array.isArray((authUser as any)?.roles) && (authUser as any).roles.length > 0
        ? (authUser as any).roles
        : authUser?.role
        ? [String(authUser.role)]
        : [];
      const isAdminUser = Boolean(
        authUser && (
          authUser.is_super_admin ||
          authRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(String(r)))
        )
      );

      const userId = isAdminUser
        ? (req.query.user_id ? String(req.query.user_id).slice(0, 120) : authUser?.uid)
        : authUser?.uid;
      const role = isAdminUser
        ? (req.query.role ? String(req.query.role).slice(0, 48) : authUser?.role)
        : authUser?.role;

      const allowedIds =
        !isAdminUser && authUser?.uid
          ? Array.from(
              await resolveCallerMessagingIds(
                tenantId,
                String(authUser.uid),
                resolveEffectiveLearnerRole(authUser) || String(role || '')
              )
            )
          : req.query.user_id
          ? [String(req.query.user_id).slice(0, 120)]
          : undefined;

      const msgs = await getTenantMessages(tenantId, {
        conversationId,
        userId,
        userRole: role,
        allowedUserIds: allowedIds,
      });
      res.json({ success: true, data: msgs });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'বার্তা থ্রেড লোড করা যায়নি।');
    }
  });

  app.post('/api/messages/send', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const body = req.body || {};
      const sender_id = String(body.sender_id || '').trim().slice(0, 120);
      const receiver_id = String(body.receiver_id || '').trim().slice(0, 120);
      const message_text = String(body.message_text || '').trim();

      if (!message_text) {
        return res.status(400).json({ success: false, error: 'বার্তার বিষয়বস্তু খালি রাখা যাবে না' });
      }
      if (!sender_id || !receiver_id) {
        return res.status(400).json({ success: false, error: 'প্রেরক ও প্রাপকের পরিচয় বাধ্যতামূলক' });
      }
      if (message_text.length > 2000) {
        return res.status(400).json({ success: false, error: 'বার্তা সর্বোচ্চ ২০০০ অক্ষরের মধ্যে হতে হবে' });
      }
      if (body.attachment_url !== undefined && !isSafeMediaUrl(body.attachment_url, true)) {
        return res.status(400).json({ success: false, error: 'অবৈধ সংযুক্তি ফাইল লিংক প্রদান করা হয়েছে' });
      }

      const authorizedTenantId = resolveAuthorizedTenantId(req);
      const student_id = body.student_id ? String(body.student_id).trim().slice(0, 120) : undefined;

      // Prevent sender identity spoofing & learner student spoofing for non-admin sessions
      const authUser = req.user;
      const authRoles: string[] = Array.isArray((authUser as any)?.roles) && (authUser as any).roles.length > 0
        ? (authUser as any).roles
        : authUser?.role
        ? [String(authUser.role)]
        : [];
      const callerRoleLower = String(authUser?.role || '').toLowerCase();
      const isAdminSender = Boolean(
        authUser && (
          authUser.is_super_admin ||
          authRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(String(r)))
        )
      );
      const isLearnerSender =
        !isAdminSender &&
        (callerRoleLower === 'student' ||
          callerRoleLower === 'guardian' ||
          authRoles.includes('student') ||
          authRoles.includes('guardian'));
      const requestedConvId = body.conversation_id
        ? String(body.conversation_id).trim().slice(0, 180)
        : undefined;

      if (authUser && !isAdminSender) {
        const effectiveRole = resolveEffectiveLearnerRole(authUser) || String(authUser.role || '');
        const allowedSenderIds = await resolveCallerMessagingIds(
          authorizedTenantId,
          String(authUser.uid || ''),
          effectiveRole
        );
        if (!allowedSenderIds.has(sender_id)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: প্রেরকের পরিচয় সেশনের সাথে মিলছে না',
          });
        }
        if (isLearnerSender) {
          if (!student_id) {
            return res.status(400).json({
              success: false,
              error: 'বার্তা পাঠাতে সংশ্লিষ্ট শিক্ষার্থীর পরিচয় (student_id) প্রদান বাধ্যতামূলক।',
            });
          }
          const allowedStudentIds = await resolveCallerStudentIds(
            authorizedTenantId,
            String(authUser.uid || ''),
            effectiveRole
          );
          if (!allowedStudentIds.has(student_id)) {
            return res.status(403).json({
              success: false,
              error: 'Forbidden: কেবল নিজস্ব বা সংযুক্ত শিক্ষার্থীর বিষয়েই বার্তা পাঠানো যাবে।',
            });
          }
          // Verify receiver belongs to an active teacher or staff member of this institution
          const [tenantTeachers, tenantStaff] = await Promise.all([
            getTeachers(authorizedTenantId),
            getStaff(authorizedTenantId),
          ]);
          const validEducatorIds = new Set<string>();
          for (const t of tenantTeachers || []) {
            const st = String(t?.status || t?.metaPayload?.status || 'active').toLowerCase();
            if (st === 'inactive' || st === 'resigned') continue;
            [t.id, t.teacher_id, t.teacherId, t.metaPayload?.id, t.metaPayload?.teacher_id]
              .filter(Boolean)
              .map(String)
              .forEach((idVal) => validEducatorIds.add(idVal));
          }
          for (const stf of tenantStaff || []) {
            const st = String(stf?.status || stf?.metaPayload?.status || 'active').toLowerCase();
            if (st === 'inactive' || st === 'resigned') continue;
            [stf.id, stf.staff_id, stf.staffId, stf.employee_id, stf.metaPayload?.id, stf.metaPayload?.staff_id]
              .filter(Boolean)
              .map(String)
              .forEach((idVal) => validEducatorIds.add(idVal));
          }
          if (!validEducatorIds.has(receiver_id)) {
            return res.status(403).json({
              success: false,
              error: 'Forbidden: শিক্ষার্থী ও অভিভাবক কেবল নিজ প্রতিষ্ঠানের সক্রিয় শিক্ষক বা স্টাফকে বার্তা পাঠাতে পারবেন।',
            });
          }
        }

        // Prevent injecting messages into another user's existing conversation thread
        if (requestedConvId) {
          const existingThreadMsgs = await getTenantMessages(authorizedTenantId, {
            conversationId: requestedConvId,
            userRole: 'super_admin',
          });
          if (existingThreadMsgs.length > 0) {
            const isExistingParticipant = existingThreadMsgs.some(
              (m) =>
                allowedSenderIds.has(String(m.sender_id || '')) ||
                allowedSenderIds.has(String(m.receiver_id || '')) ||
                Boolean(m.student_id && allowedSenderIds.has(String(m.student_id)))
            );
            if (!isExistingParticipant) {
              return res.status(403).json({
                success: false,
                error: 'Forbidden: এই কথোপকথন থ্রেডে বার্তা পাঠানোর অনুমতি আপনার নেই।',
              });
            }
          }
        }
      }

      const safeSenderRole = isAdminSender
        ? ALLOWED_MESSAGE_ROLES.has(String(body.sender_role || ''))
          ? String(body.sender_role)
          : callerRoleLower || 'principal'
        : ALLOWED_MESSAGE_ROLES.has(callerRoleLower)
        ? callerRoleLower
        : 'teacher';
      const safeSenderName = isAdminSender
        ? String(body.sender_name || (authUser as any)?.name || 'প্রেরক').trim().slice(0, 120)
        : String((authUser as any)?.name || body.sender_name || 'প্রেরক').trim().slice(0, 120);
      const safeReceiverRole = isLearnerSender
        ? 'teacher'
        : ALLOWED_MESSAGE_ROLES.has(String(body.receiver_role || ''))
        ? String(body.receiver_role)
        : 'guardian';

      const rawAttachmentUrl = typeof body.attachment_url === 'string' ? body.attachment_url.trim() : '';
      const safeAttachmentUrl = rawAttachmentUrl
        ? rawAttachmentUrl.startsWith('data:')
          ? rawAttachmentUrl.slice(0, 524288)
          : rawAttachmentUrl.slice(0, 2000)
        : undefined;

      const msg = await createDirectMessage(authorizedTenantId, {
        institution_id: authorizedTenantId,
        sender_id,
        sender_name: safeSenderName,
        sender_role: safeSenderRole as any,
        receiver_id,
        receiver_name: String(body.receiver_name || 'প্রাপক').trim().slice(0, 120),
        receiver_role: safeReceiverRole as any,
        student_id,
        student_name: body.student_name ? String(body.student_name).trim().slice(0, 120) : undefined,
        student_roll: body.student_roll ? String(body.student_roll).trim().slice(0, 40) : undefined,
        class_name: body.class_name ? String(body.class_name).trim().slice(0, 80) : undefined,
        subject: body.subject ? String(body.subject).trim().slice(0, 160) : undefined,
        message_text,
        attachment_url: safeAttachmentUrl,
        attachment_name: safeAttachmentUrl && body.attachment_name ? String(body.attachment_name).trim().slice(0, 160) : undefined,
        attachment_type:
          safeAttachmentUrl &&
          body.attachment_type &&
          ['image', 'pdf', 'audio', 'file'].includes(String(body.attachment_type))
            ? body.attachment_type
            : undefined,
        conversation_id: requestedConvId,
      });

      res.status(201).json({ success: true, data: msg });
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'বার্তা পাঠানো যায়নি।');
    }
  });

  app.post('/api/messages/read', verifyTenantGuard, async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const conversation_id = String(req.body?.conversation_id || '').trim().slice(0, 180);
      const user_id = String(req.body?.user_id || '').trim().slice(0, 120);
      if (!conversation_id || !user_id) {
        return res.status(400).json({ success: false, error: 'conversation_id and user_id are required' });
      }

      const authUser = req.user;
      const authRoles: string[] = Array.isArray((authUser as any)?.roles) && (authUser as any).roles.length > 0
        ? (authUser as any).roles
        : authUser?.role
        ? [String(authUser.role)]
        : [];
      const isAdminReader = Boolean(
        authUser && (
          authUser.is_super_admin ||
          authRoles.some((r) => ADMIN_INSTITUTION_ROLES.includes(String(r)))
        )
      );
      let allowedReaderIds: string[] | undefined;
      if (authUser && !isAdminReader) {
        const resolvedSet = await resolveCallerMessagingIds(
          tenantId,
          String(authUser.uid || ''),
          resolveEffectiveLearnerRole(authUser) || String(authUser.role || '')
        );
        if (!resolvedSet.has(user_id)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: ব্যবহারকারীর পরিচয় সেশনের সাথে মিলছে না',
          });
        }
        allowedReaderIds = Array.from(resolvedSet);
      }

      const result = await markConversationMessagesRead(tenantId, conversation_id, user_id, allowedReaderIds);
      res.json(result);
    } catch (error: any) {
      return sendSafeErrorResponse(res, error, 'বার্তা পঠিত হিসেবে চিহ্নিত করা যায়নি।');
    }
  });
}
