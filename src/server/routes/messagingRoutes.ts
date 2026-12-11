import type { Express } from 'express';
import {
  verifyTenantGuard,
  requireRoles,
  ACADEMIC_WRITE_ROLES,
  type AuthRequest,
} from '../../middleware/auth.ts';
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
  isSafeMediaUrl,
} from '../serverHelpers.ts';
import { toSafeClientError } from '../concurrencyLock.ts';
import { appendServerAuditLog } from '../studentAdmissionAudit.ts';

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
  // WhatsApp Notification Route (Protected by verifyTenantGuard)
  app.post('/api/whatsapp/notify', verifyTenantGuard, requireRoles(ACADEMIC_WRITE_ROLES), async (req: AuthRequest, res) => {
    try {
      const tenantId = resolveAuthorizedTenantId(req);
      const to = String(req.body?.to || '').trim();
      const message = String(req.body?.message || '').trim();
      if (!to || !/^[0-9+\-\s]{7,20}$/.test(to) || !message || message.length > 2000) {
        return res.status(400).json({
          success: false,
          error: 'Valid recipient phone number (to) and message (max 2000 chars) are required',
        });
      }

      const whatsappToken = process.env.WHATSAPP_API_TOKEN;
      const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;

      if (!whatsappToken || !phoneNumberId) {
        return res.status(503).json({
          success: false,
          configured: false,
          error:
            'হোয়াটসঅ্যাপ ক্লাউড API কনফিগার করা হয়নি। সার্ভার এনভায়রনমেন্টে WHATSAPP_API_TOKEN এবং WHATSAPP_PHONE_NUMBER_ID সেট করুন।',
        });
      }

      // Real WhatsApp Cloud API Call (Graph API v21.0)
      const response = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${whatsappToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: to,
          type: 'text',
          text: {
            body: message,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error?.message || 'Failed to send WhatsApp message');
      }

      await appendServerAuditLog(req, {
        institution_id: tenantId,
        action_type: 'CREATE',
        module: 'WHATSAPP_NOTIFY',
        target_id: to.slice(-6),
        details: `হোয়াটসঅ্যাপ বার্তা প্রেরণ সম্পন্ন (${message.length} অক্ষর)`,
      });

      res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('WhatsApp API Error:', error);
      res.status(500).json({ success: false, error: toSafeClientError(error, 'হোয়াটসঅ্যাপ বার্তা পাঠানো যায়নি।') });
    }
  });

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
          ? Array.from(await resolveCallerMessagingIds(tenantId, String(authUser.uid), String(role || '')))
          : req.query.user_id
          ? [String(req.query.user_id).slice(0, 120)]
          : undefined;

      const convs = await getTenantConversations(tenantId, userId, role, allowedIds);
      res.json({ success: true, data: convs });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'কথোপকথন লোড করা যায়নি।') });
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
          ? Array.from(await resolveCallerMessagingIds(tenantId, String(authUser.uid), String(role || '')))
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
      res.status(500).json({ success: false, error: toSafeClientError(error, 'বার্তা থ্রেড লোড করা যায়নি।') });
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
      if (authUser && !isAdminSender) {
        const allowedSenderIds = await resolveCallerMessagingIds(
          authorizedTenantId,
          String(authUser.uid || ''),
          String(authUser.role || '')
        );
        if (!allowedSenderIds.has(sender_id)) {
          return res.status(403).json({
            success: false,
            error: 'Forbidden: প্রেরকের পরিচয় সেশনের সাথে মিলছে না (Sender spoofing blocked)',
          });
        }
        if ((callerRoleLower === 'student' || callerRoleLower === 'guardian') && student_id) {
          const allowedStudentIds = await resolveCallerStudentIds(
            authorizedTenantId,
            String(authUser.uid || '')
          );
          if (!allowedStudentIds.has(student_id)) {
            return res.status(403).json({
              success: false,
              error: 'Forbidden: কেবল নিজস্ব বা সংযুক্ত শিক্ষার্থীর বিষয়েই বার্তা পাঠানো যাবে।',
            });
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
      const safeReceiverRole = ALLOWED_MESSAGE_ROLES.has(String(body.receiver_role || ''))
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
        attachment_name: body.attachment_name ? String(body.attachment_name).trim().slice(0, 160) : undefined,
        attachment_type:
          body.attachment_type && ['image', 'pdf', 'audio', 'file'].includes(String(body.attachment_type))
            ? body.attachment_type
            : undefined,
        conversation_id: body.conversation_id ? String(body.conversation_id).trim().slice(0, 180) : undefined,
      });

      res.status(201).json({ success: true, data: msg });
    } catch (error: any) {
      res.status(500).json({ success: false, error: toSafeClientError(error, 'বার্তা পাঠানো যায়নি।') });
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
          String(authUser.role || '')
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
      res.status(500).json({ success: false, error: toSafeClientError(error, 'বার্তা পঠিত হিসেবে চিহ্নিত করা যায়নি।') });
    }
  });
}
