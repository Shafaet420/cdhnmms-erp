import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';
import { resolveInstitutionStringId } from './tenant.ts';
import type { PortalNotification } from '../types/securityAndComms.ts';
import { dispatchWebPushForNotification } from '../server/webPushDispatcher.ts';
import { isSqlConfigured } from './index.ts';
import { readSqlKvJsonStrict, writeSqlKvJson } from './kvSqlBridge.ts';

interface StoredPortalNotification extends PortalNotification {
  institution_id: string;
  read_by?: string[];
  dismissed_by?: string[];
}

const COLLECTION_NAME = 'portal_notifications';
const MAX_PER_INSTITUTION = 200;
const MAX_TOTAL_NOTIFICATIONS = 2500;

let notificationsStore: StoredPortalNotification[] = loadCollectionSync<StoredPortalNotification>(
  COLLECTION_NAME,
  []
);
let sqlHydrated = !isSqlConfigured;
let inFlightHydration: Promise<boolean> | null = null;
let sqlPersistChain: Promise<void> = Promise.resolve();

function pruneStore(): void {
  const counts = new Map<string, number>();
  const kept: StoredPortalNotification[] = [];
  for (const item of notificationsStore) {
    const inst = resolveInstitutionStringId(item.institution_id || 'inst-001');
    const c = counts.get(inst) || 0;
    if (c < MAX_PER_INSTITUTION) {
      counts.set(inst, c + 1);
      kept.push(item);
    }
    if (kept.length >= MAX_TOTAL_NOTIFICATIONS) break;
  }
  notificationsStore = kept;
}

export async function ensurePortalNotificationsHydrated(): Promise<boolean> {
  if (!isSqlConfigured || sqlHydrated) return true;
  if (!inFlightHydration) {
    inFlightHydration = (async () => {
      const res = await readSqlKvJsonStrict<StoredPortalNotification[]>('store:portal_notifications', {
        bypassCooldown: false,
      });
      if (!res.ok) return false;
      if (res.found && Array.isArray(res.value)) {
        const localIds = new Set(notificationsStore.map((n) => n?.id).filter(Boolean));
        const merged = [...notificationsStore];
        for (const item of res.value) {
          if (item && item.id && !localIds.has(item.id)) {
            merged.push(item);
            localIds.add(item.id);
          }
        }
        merged.sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
        notificationsStore = merged;
        pruneStore();
      }
      sqlHydrated = true;
      return true;
    })().finally(() => {
      inFlightHydration = null;
    });
  }
  return inFlightHydration;
}

void ensurePortalNotificationsHydrated();

function saveStore(): void {
  const localSnapshot = notificationsStore.slice(0, MAX_TOTAL_NOTIFICATIONS);
  void persistCollectionAsync(COLLECTION_NAME, localSnapshot);
  if (!isSqlConfigured) return;

  sqlPersistChain = sqlPersistChain
    .catch(() => {})
    .then(async () => {
      if (!sqlHydrated) {
        const ok = await ensurePortalNotificationsHydrated();
        if (!ok) {
          // Never overwrite Supabase KV before hydrating existing production notifications
          return;
        }
      }
      const mergedSnapshot = notificationsStore.slice(0, MAX_TOTAL_NOTIFICATIONS);
      await writeSqlKvJson('store:portal_notifications', mergedSnapshot);
    });
}

export function createServerPortalNotification(
  institutionId: string,
  payload: Omit<PortalNotification, 'id' | 'timestamp' | 'is_read'>
): PortalNotification {
  const instId = resolveInstitutionStringId(institutionId || payload.institution_id || 'inst-001');
  const now = new Date();
  const safeTargetPortal =
    payload.target_portal === 'student_guardian' ||
    payload.target_portal === 'teacher' ||
    payload.target_portal === 'admin' ||
    payload.target_portal === 'all'
      ? payload.target_portal
      : 'admin';

  const cleanTitle = String(payload.title || 'নতুন নোটিফিকেশন').trim().slice(0, 200);
  const cleanMessage = String(payload.message || '').trim().slice(0, 1000);
  const cleanRecipientId = payload.recipient_id ? String(payload.recipient_id).trim().slice(0, 120) : '';
  const cleanRecipientIds = Array.isArray(payload.recipient_ids)
    ? Array.from(
        new Set(
          payload.recipient_ids
            .map((id) => String(id || '').trim().slice(0, 120))
            .filter(Boolean)
        )
      ).slice(0, 500)
    : undefined;
  const recipientKey = cleanRecipientIds && cleanRecipientIds.length > 0
    ? `${cleanRecipientId}|${cleanRecipientIds.length}:${cleanRecipientIds[0]}`
    : cleanRecipientId;

  // Prevent duplicate notification + double Web Push within a 15-second idempotency window
  const nowMs = now.getTime();
  const recentDuplicate = notificationsStore.find((existing) => {
    if (resolveInstitutionStringId(existing.institution_id || 'inst-001') !== instId) return false;
    if (existing.target_portal !== safeTargetPortal) return false;
    const existingRecipKey =
      Array.isArray(existing.recipient_ids) && existing.recipient_ids.length > 0
        ? `${existing.recipient_id || ''}|${existing.recipient_ids.length}:${existing.recipient_ids[0]}`
        : existing.recipient_id || '';
    if (existingRecipKey !== recipientKey) return false;
    if (existing.title !== cleanTitle || existing.message !== cleanMessage) return false;
    const existingMs = existing.created_at ? Date.parse(existing.created_at) : 0;
    return Number.isFinite(existingMs) && Math.abs(nowMs - existingMs) <= 15_000;
  });
  if (recentDuplicate) {
    const { read_by: _rb, dismissed_by: _db, ...existingPublicView } = recentDuplicate;
    return existingPublicView;
  }

  const record: StoredPortalNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    institution_id: instId,
    target_portal: safeTargetPortal,
    ...(Array.isArray(payload.target_roles)
      ? { target_roles: payload.target_roles.map((r) => String(r).slice(0, 48)).slice(0, 10) }
      : {}),
    ...(cleanRecipientId ? { recipient_id: cleanRecipientId } : {}),
    ...(cleanRecipientIds && cleanRecipientIds.length > 0 ? { recipient_ids: cleanRecipientIds } : {}),
    ...(payload.recipient_name ? { recipient_name: String(payload.recipient_name).trim().slice(0, 120) } : {}),
    ...(payload.recipient_mobile ? { recipient_mobile: String(payload.recipient_mobile).trim().slice(0, 30) } : {}),
    title: cleanTitle,
    message: cleanMessage,
    category: payload.category ? String(payload.category).trim().slice(0, 60) : undefined,
    type: payload.type || 'system',
    timestamp: now.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
    created_at: now.toISOString(),
    is_read: false,
    ...(payload.meta && typeof payload.meta === 'object' ? { meta: payload.meta } : {}),
    read_by: [],
    dismissed_by: [],
  };

  notificationsStore.unshift(record);
  pruneStore();
  saveStore();

  const { read_by: _rb, dismissed_by: _db, ...publicView } = record;
  void dispatchWebPushForNotification(publicView);
  return publicView;
}

export function getTenantPortalNotificationsForUser(params: {
  institutionId: string;
  userKey: string;
  role: string;
  roles?: string[];
  allowedRecipientIds?: Set<string>;
  limit?: number;
}): PortalNotification[] {
  const instId = resolveInstitutionStringId(params.institutionId || 'inst-001');
  const roleLower = String(params.role || '').toLowerCase();
  const callerRoles = new Set<string>(
    [roleLower, ...(Array.isArray(params.roles) ? params.roles : [])]
      .map((r) => String(r || '').trim().toLowerCase())
      .filter(Boolean)
  );
  const isStudentOrGuardian = roleLower === 'student' || roleLower === 'guardian';
  const isTeacher = roleLower === 'teacher';
  const limit = Math.min(200, Math.max(1, params.limit || 100));
  const userKey = String(params.userKey || '').trim();

  const results: PortalNotification[] = [];
  for (const item of notificationsStore) {
    if (resolveInstitutionStringId(item.institution_id || 'inst-001') !== instId) continue;
    if (userKey && Array.isArray(item.dismissed_by) && item.dismissed_by.includes(userKey)) {
      continue;
    }

    const itemRecipientIds =
      Array.isArray(item.recipient_ids) && item.recipient_ids.length > 0 ? item.recipient_ids : null;

    let visible = false;
    if (isStudentOrGuardian) {
      if (item.target_portal === 'student_guardian' || item.target_portal === 'all') {
        if (!item.recipient_id && !itemRecipientIds) {
          visible = true;
        } else if (params.allowedRecipientIds) {
          if (item.recipient_id && params.allowedRecipientIds.has(item.recipient_id)) {
            visible = true;
          } else if (itemRecipientIds && itemRecipientIds.some((id) => params.allowedRecipientIds!.has(id))) {
            visible = true;
          }
        }
      }
    } else if (isTeacher) {
      if (item.target_portal === 'teacher' || item.target_portal === 'all') {
        if (!item.recipient_id && !itemRecipientIds) {
          visible = true;
        } else if (params.allowedRecipientIds) {
          if (item.recipient_id && params.allowedRecipientIds.has(item.recipient_id)) {
            visible = true;
          } else if (itemRecipientIds && itemRecipientIds.some((id) => params.allowedRecipientIds!.has(id))) {
            visible = true;
          }
        }
      }
    } else {
      // Admin / Staff roles — respect target_roles restriction when present
      if (item.target_portal === 'admin' || item.target_portal === 'all') {
        if (Array.isArray(item.target_roles) && item.target_roles.length > 0) {
          const allowedTargetRoles = item.target_roles.map((r) => String(r || '').trim().toLowerCase());
          visible =
            callerRoles.has('super_admin') ||
            callerRoles.has('institution_admin') ||
            allowedTargetRoles.some((r) => callerRoles.has(r));
        } else {
          visible = true;
        }
      }
    }

    if (!visible) continue;

    const isReadForUser = Boolean(
      item.is_read || (userKey && Array.isArray(item.read_by) && item.read_by.includes(userKey))
    );
    const { read_by: _rb, dismissed_by: _db, recipient_ids: _rids, ...cleanWithoutRecipientIds } = item;
    if (isStudentOrGuardian || isTeacher) {
      results.push({ ...cleanWithoutRecipientIds, is_read: isReadForUser });
    } else {
      const { read_by: _rb2, dismissed_by: _db2, ...cleanAdmin } = item;
      results.push({ ...cleanAdmin, is_read: isReadForUser });
    }
    if (results.length >= limit) break;
  }

  return results;
}

export function markPortalNotificationsReadForUser(params: {
  institutionId: string;
  userKey: string;
  notificationId?: string;
}): number {
  const instId = resolveInstitutionStringId(params.institutionId || 'inst-001');
  const userKey = String(params.userKey || '').trim();
  if (!userKey) return 0;

  let changed = 0;
  for (const item of notificationsStore) {
    if (resolveInstitutionStringId(item.institution_id || 'inst-001') !== instId) continue;
    if (params.notificationId && item.id !== params.notificationId) continue;

    if (!Array.isArray(item.read_by)) item.read_by = [];
    if (!item.read_by.includes(userKey)) {
      item.read_by.push(userKey);
      if (item.read_by.length > 500) {
        item.read_by = item.read_by.slice(-500);
      }
      changed++;
    }
  }

  if (changed > 0) saveStore();
  return changed;
}

export function clearPortalNotificationsForUser(params: {
  institutionId: string;
  userKey: string;
}): number {
  const instId = resolveInstitutionStringId(params.institutionId || 'inst-001');
  const userKey = String(params.userKey || '').trim();
  if (!userKey) return 0;

  let changed = 0;
  for (const item of notificationsStore) {
    if (resolveInstitutionStringId(item.institution_id || 'inst-001') !== instId) continue;
    if (!Array.isArray(item.dismissed_by)) item.dismissed_by = [];
    if (!item.dismissed_by.includes(userKey)) {
      item.dismissed_by.push(userKey);
      if (item.dismissed_by.length > 500) {
        item.dismissed_by = item.dismissed_by.slice(-500);
      }
      changed++;
    }
  }

  if (changed > 0) saveStore();
  return changed;
}
