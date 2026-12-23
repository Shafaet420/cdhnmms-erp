import { eq, and, desc, or, inArray } from 'drizzle-orm';
import {
  db,
  isSqlAvailable,
  isSqlConfigured,
  withDbRetry,
  withSqlWrite,
  withSequenceHeal,
  handleSqlWriteError,
} from './index.ts';
import { parentTeacherMessages } from './schema.ts';
import type { DirectMessage, ConversationThread } from '../types/index.ts';
import { initialDirectMessages } from '../mock/initialMessages.ts';
import { resolveInstitutionNumericId, resolveInstitutionStringId } from './tenant.ts';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';

// Durable fallback message store with tenant isolation
let memoryMessages: DirectMessage[] = loadCollectionSync<DirectMessage>('messages', initialDirectMessages);

const ADMIN_MESSAGE_ROLES = new Set([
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
]);

/**
 * Fetch messages for a specific tenant and optional conversation or user filter
 */
export async function getTenantMessages(
  tenantId: string | number,
  options: {
    conversationId?: string;
    userId?: string;
    userRole?: string;
    allowedUserIds?: string[];
  } = {}
): Promise<DirectMessage[]> {
  const instNumericId = await resolveInstitutionNumericId(tenantId);
  const instStringId = resolveInstitutionStringId(instNumericId);

  const { conversationId, userId, userRole, allowedUserIds } = options;
  const idList = Array.from(
    new Set([...(allowedUserIds || []), ...(userId ? [userId] : [])].map((x) => String(x).trim()).filter(Boolean))
  );

  // Database path
  if (isSqlAvailable()) {
    try {
      const records = await withDbRetry(async () => {
        let condition = eq(parentTeacherMessages.institutionId, instNumericId);

        if (conversationId) {
          condition = and(condition, eq(parentTeacherMessages.conversationId, conversationId)) as any;
        }

        if (idList.length > 0 && !ADMIN_MESSAGE_ROLES.has(String(userRole || ''))) {
          condition = and(
            condition,
            or(
              inArray(parentTeacherMessages.senderId, idList),
              inArray(parentTeacherMessages.receiverId, idList),
              inArray(parentTeacherMessages.studentId, idList)
            )
          ) as any;
        }

        return await db
          .select()
          .from(parentTeacherMessages)
          .where(condition)
          .orderBy(desc(parentTeacherMessages.createdAt));
      });

      return records.map((r: any) => ({
        id: String(r.id),
        institution_id: instStringId,
        conversation_id: r.conversationId,
        sender_id: r.senderId,
        sender_name: r.senderName,
        sender_role: r.senderRole as any,
        receiver_id: r.receiverId,
        receiver_name: r.receiverName,
        receiver_role: r.receiverRole as any,
        student_id: r.studentId || undefined,
        student_name: r.studentName || undefined,
        student_roll: (r.metaPayload as any)?.student_roll || undefined,
        class_name: r.className || undefined,
        subject: r.subject || undefined,
        message_text: r.messageText,
        attachment_url: r.attachmentUrl || undefined,
        attachment_name: r.attachmentName || undefined,
        attachment_type: (r.attachmentType as any) || undefined,
        is_read: Boolean(r.isRead),
        read_at: r.readAt ? new Date(r.readAt).toISOString() : undefined,
        created_at: r.createdAt ? new Date(r.createdAt).toISOString() : new Date().toISOString(),
      }));
    } catch {
      // Fall through to memory store
    }
  }

  // Memory fallback path
  const idSet = new Set(idList);
  return memoryMessages
    .filter((m) => {
      const tenantMatch = m.institution_id === instStringId || m.institution_id === String(instNumericId);
      if (!tenantMatch) return false;

      if (conversationId && m.conversation_id !== conversationId) return false;

      if (idSet.size > 0 && !ADMIN_MESSAGE_ROLES.has(String(userRole || ''))) {
        const participantMatch =
          idSet.has(m.sender_id) ||
          idSet.has(m.receiver_id) ||
          Boolean(m.student_id && idSet.has(m.student_id));
        if (!participantMatch) return false;
      }

      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

/**
 * Group messages into distinct conversation threads for a user within a tenant
 */
export async function getTenantConversations(
  tenantId: string | number,
  userId?: string,
  userRole?: string,
  allowedUserIds?: string[]
): Promise<ConversationThread[]> {
  const messages = await getTenantMessages(tenantId, { userId, userRole, allowedUserIds });
  const instNumericId = await resolveInstitutionNumericId(tenantId);
  const instStringId = resolveInstitutionStringId(instNumericId);
  const idSet = new Set(
    [...(allowedUserIds || []), ...(userId ? [userId] : [])].map((x) => String(x).trim()).filter(Boolean)
  );

  const threadsMap = new Map<string, ConversationThread>();

  for (const msg of messages) {
    if (!threadsMap.has(msg.conversation_id)) {
      const isSenderTeacher = msg.sender_role !== 'guardian' && String(msg.sender_role) !== 'student';
      const teacherId = isSenderTeacher ? msg.sender_id : msg.receiver_id;
      const teacherName = isSenderTeacher ? msg.sender_name : msg.receiver_name;
      const guardianId = isSenderTeacher ? msg.receiver_id : msg.sender_id;
      const guardianName = isSenderTeacher ? msg.receiver_name : msg.sender_name;

      threadsMap.set(msg.conversation_id, {
        conversation_id: msg.conversation_id,
        institution_id: instStringId,
        teacher_id: teacherId,
        teacher_name: teacherName,
        guardian_id: guardianId,
        guardian_name: guardianName,
        student_id: msg.student_id || '',
        student_name: msg.student_name || 'শিক্ষার্থী',
        student_roll: msg.student_roll || '',
        class_name: msg.class_name || 'সাধারণ শ্রেণি',
        last_message: msg,
        unread_count: 0,
        updated_at: msg.created_at,
      });
    }

    const thread = threadsMap.get(msg.conversation_id)!;
    // Count unread messages destined for the current user
    if (!msg.is_read && idSet.size > 0 && idSet.has(msg.receiver_id)) {
      thread.unread_count += 1;
    }
  }

  return Array.from(threadsMap.values()).sort(
    (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

/**
 * Create and send a new message with strict tenant scoping and sanitization
 */
export async function createDirectMessage(
  tenantId: string | number,
  data: Partial<DirectMessage>
): Promise<DirectMessage> {
  const instNumericId = await resolveInstitutionNumericId(tenantId || data.institution_id);
  const instStringId = resolveInstitutionStringId(instNumericId);

  if (!data.message_text || !data.message_text.trim()) {
    throw new Error('বার্তার মূল বিষয়বস্তু খালি রাখা যাবে না');
  }
  if (!data.sender_id || !data.receiver_id) {
    throw new Error('প্রেরক ও প্রাপকের সঠিক পরিচয় প্রদান বাধ্যতামূলক');
  }

  // Consistent conversation ID generator if not provided
  const convId =
    data.conversation_id ||
    `conv_${[data.sender_id, data.receiver_id].sort().join('_')}_${data.student_id || 'general'}`;

  const nowIso = new Date().toISOString();
  const newMsg: DirectMessage = {
    id: data.id || `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    institution_id: instStringId,
    conversation_id: convId,
    sender_id: String(data.sender_id).trim(),
    sender_name: String(data.sender_name || 'প্রেরক').trim(),
    sender_role: data.sender_role || 'teacher',
    receiver_id: String(data.receiver_id).trim(),
    receiver_name: String(data.receiver_name || 'প্রাপক').trim(),
    receiver_role: data.receiver_role || 'guardian',
    student_id: data.student_id ? String(data.student_id).trim() : undefined,
    student_name: data.student_name ? String(data.student_name).trim() : undefined,
    student_roll: data.student_roll ? String(data.student_roll).trim() : undefined,
    class_name: data.class_name ? String(data.class_name).trim() : undefined,
    subject: data.subject ? String(data.subject).trim() : undefined,
    message_text: String(data.message_text).trim(),
    attachment_url: data.attachment_url || undefined,
    attachment_name: data.attachment_name || undefined,
    attachment_type: data.attachment_type || undefined,
    is_read: false,
    created_at: nowIso,
  };

  if (isSqlConfigured && db) {
    try {
      const result = await withSqlWrite(() =>
        withSequenceHeal('parent_teacher_messages', async () => {
          return await db
            .insert(parentTeacherMessages)
            .values({
              institutionId: instNumericId,
              conversationId: newMsg.conversation_id,
              senderId: newMsg.sender_id,
              senderName: newMsg.sender_name,
              senderRole: newMsg.sender_role,
              receiverId: newMsg.receiver_id,
              receiverName: newMsg.receiver_name,
              receiverRole: newMsg.receiver_role,
              studentId: newMsg.student_id,
              studentName: newMsg.student_name,
              className: newMsg.class_name,
              subject: newMsg.subject,
              messageText: newMsg.message_text,
              attachmentUrl: newMsg.attachment_url,
              attachmentName: newMsg.attachment_name,
              attachmentType: newMsg.attachment_type,
              isRead: false,
              metaPayload: {
                student_roll: newMsg.student_roll,
              },
            })
            .returning();
        })
      );

      if (result && result[0]) {
        newMsg.id = String(result[0].id);
      }
    } catch (err) {
      handleSqlWriteError('messages.create', err);
    }
  }

  // Always update memory store for instantaneous responsive UI with deduplication & cap
  const existingIdx = memoryMessages.findIndex((m) => m.id === newMsg.id);
  if (existingIdx >= 0) {
    memoryMessages[existingIdx] = newMsg;
  } else {
    memoryMessages.unshift(newMsg);
    if (memoryMessages.length > 5000) {
      memoryMessages.length = 5000;
    }
  }
  await persistCollectionAsync('messages', memoryMessages);
  return newMsg;
}

/**
 * Mark all messages in a conversation read by a specific reader
 */
export async function markConversationMessagesRead(
  tenantId: string | number,
  conversationId: string,
  readerId: string,
  allowedReaderIds?: string[]
): Promise<{ success: boolean; count: number }> {
  const instNumericId = await resolveInstitutionNumericId(tenantId);
  const instStringId = resolveInstitutionStringId(instNumericId);
  const now = new Date();
  const idList = Array.from(
    new Set([...(allowedReaderIds || []), ...(readerId ? [readerId] : [])].map((x) => String(x).trim()).filter(Boolean))
  );

  let updatedCount = 0;

  if (isSqlConfigured && db && idList.length > 0) {
    try {
      await withSqlWrite(async () => {
        await db
          .update(parentTeacherMessages)
          .set({
            isRead: true,
            readAt: now,
          })
          .where(
            and(
              eq(parentTeacherMessages.institutionId, instNumericId),
              eq(parentTeacherMessages.conversationId, conversationId),
              inArray(parentTeacherMessages.receiverId, idList),
              eq(parentTeacherMessages.isRead, false)
            )
          );
      });
    } catch (err) {
      handleSqlWriteError('messages.markRead', err);
    }
  }

  // Update memory store
  const idSet = new Set(idList);
  memoryMessages.forEach((m) => {
    if (
      (m.institution_id === instStringId || m.institution_id === String(instNumericId)) &&
      m.conversation_id === conversationId &&
      idSet.has(m.receiver_id) &&
      !m.is_read
    ) {
      m.is_read = true;
      m.read_at = now.toISOString();
      updatedCount++;
    }
  });
  if (updatedCount > 0) {
    await persistCollectionAsync('messages', memoryMessages);
  }

  return { success: true, count: updatedCount };
}

export function getMemoryMessagesSnapshot(): any[] {
  return [...memoryMessages];
}

export async function replaceMemoryMessagesSnapshot(next: any[]): Promise<void> {
  memoryMessages = Array.isArray(next) ? [...next] : [];
  await persistCollectionAsync('messages', memoryMessages);
}


