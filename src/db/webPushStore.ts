import * as webpush from 'web-push';
import { loadCollectionSync, persistCollectionAsync } from './persistentStore.ts';
import { resolveInstitutionStringId } from './tenant.ts';
import { decryptSecretAtRest, encryptSecretAtRest } from '../server/secretCipher.ts';
import type { PortalNotification } from '../types/securityAndComms.ts';
import { isSqlConfigured } from './index.ts';
import { readSqlKvJsonStrict, writeSqlKvJson } from './kvSqlBridge.ts';

const ALLOWED_PUSH_ENDPOINT_DOMAINS = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'updates-autopush.stage.mozaws.net',
  'push.services.mozilla.com',
  'web.push.apple.com',
  'push.apple.com',
  'notify.windows.com',
  'push.api.opera.com',
  'push.samsungosp.com',
];

function isIpOrPrivateHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!lower || lower === 'localhost' || lower.endsWith('.local') || lower.endsWith('.internal')) {
    return true;
  }
  // Reject IPv4 or IPv6 literals directly
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower) || lower.includes(':')) {
    return true;
  }
  return false;
}

export function isAllowedPushEndpointUrl(rawEndpoint: string): { valid: boolean; reason?: string } {
  const clean = String(rawEndpoint || '').trim();
  if (!clean || clean.length > 2048 || !clean.startsWith('https://')) {
    return { valid: false, reason: 'অবৈধ পুশ এন্ডপয়েন্ট URL।' };
  }
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    return { valid: false, reason: 'অবৈধ পুশ এন্ডপয়েন্ট URL।' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'শুধুমাত্র HTTPS পুশ এন্ডপয়েন্ট অনুমোদিত।' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'অননুমোদিত পুশ এন্ডপয়েন্ট ফরম্যাট।' };
  }
  if (parsed.port && parsed.port !== '443') {
    return { valid: false, reason: 'অননুমোদিত পোর্ট যুক্ত পুশ এন্ডপয়েন্ট।' };
  }
  const host = parsed.hostname.toLowerCase();
  if (isIpOrPrivateHost(host)) {
    return { valid: false, reason: 'অভ্যন্তরীণ বা অননুমোদিত পুশ সার্ভার ঠিকানা।' };
  }
  const matchesAllowedDomain = ALLOWED_PUSH_ENDPOINT_DOMAINS.some(
    (domain) => host === domain || host.endsWith(`.${domain}`)
  );
  if (!matchesAllowedDomain) {
    return { valid: false, reason: 'শুধুমাত্র অনুমোদিত ব্রাউজার পুশ সার্ভার সমর্থিত।' };
  }
  return { valid: true };
}

export interface StoredVapidConfig {
  id: 'default';
  publicKey: string;
  privateKey: string;
  subject: string;
  created_at: string;
}

export type PushPortalGroup = 'admin' | 'teacher' | 'student_guardian';

export interface StoredWebPushSubscription {
  id: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  institution_id: string;
  user_uid: string;
  role: string;
  roles?: string[];
  portal_group: PushPortalGroup;
  recipient_ids: string[];
  device_label: string;
  created_at: string;
  updated_at: string;
}

const VAPID_COLLECTION = 'web_push_vapid_config';
const SUBS_COLLECTION = 'web_push_subscriptions';
const MAX_SUBSCRIPTIONS = 5000;

let vapidConfigCache: StoredVapidConfig | null = null;
let subscriptionsStore: StoredWebPushSubscription[] = loadCollectionSync<StoredWebPushSubscription>(
  SUBS_COLLECTION,
  []
);
let subsHydrated = !isSqlConfigured;
let inFlightSubsHydration: Promise<boolean> | null = null;
let subsPersistChain: Promise<void> = Promise.resolve();
const pendingRemovedEndpoints = new Set<string>();

export async function ensurePushSubscriptionsHydrated(): Promise<boolean> {
  if (!isSqlConfigured || subsHydrated) return true;
  if (!inFlightSubsHydration) {
    inFlightSubsHydration = (async () => {
      const res = await readSqlKvJsonStrict<StoredWebPushSubscription[]>('store:web_push_subscriptions', {
        bypassCooldown: false,
      });
      if (!res.ok) return false;
      if (res.found && Array.isArray(res.value)) {
        const localEndpoints = new Set(subscriptionsStore.map((s) => s?.endpoint).filter(Boolean));
        const merged = [...subscriptionsStore];
        for (const item of res.value) {
          if (item && item.endpoint && !localEndpoints.has(item.endpoint) && !pendingRemovedEndpoints.has(item.endpoint)) {
            merged.push(item);
            localEndpoints.add(item.endpoint);
          }
        }
        subscriptionsStore = merged.slice(0, MAX_SUBSCRIPTIONS);
      }
      pendingRemovedEndpoints.clear();
      subsHydrated = true;
      return true;
    })().finally(() => {
      inFlightSubsHydration = null;
    });
  }
  return inFlightSubsHydration;
}

void (async () => {
  await ensurePushSubscriptionsHydrated();
  if (!isSqlConfigured) return;
  const sqlVapidRes = await readSqlKvJsonStrict<StoredVapidConfig>('store:web_push_vapid_config', {
    bypassCooldown: false,
  });
  if (sqlVapidRes.ok && sqlVapidRes.found && sqlVapidRes.value?.publicKey && sqlVapidRes.value?.privateKey) {
    const decryptedPrivate = decryptSecretAtRest(sqlVapidRes.value.privateKey);
    if (decryptedPrivate) {
      vapidConfigCache = {
        ...sqlVapidRes.value,
        privateKey: decryptedPrivate,
      };
    }
  }
})();

function saveSubscriptions(): void {
  const localSnapshot = subscriptionsStore.slice(0, MAX_SUBSCRIPTIONS);
  void persistCollectionAsync(SUBS_COLLECTION, localSnapshot);
  if (!isSqlConfigured) return;

  subsPersistChain = subsPersistChain
    .catch(() => {})
    .then(async () => {
      if (!subsHydrated) {
        const ok = await ensurePushSubscriptionsHydrated();
        if (!ok) {
          // Never overwrite existing Supabase subscriptions before hydration succeeds
          return;
        }
      }
      const mergedSnapshot = subscriptionsStore.slice(0, MAX_SUBSCRIPTIONS);
      await writeSqlKvJson('store:web_push_subscriptions', mergedSnapshot);
    });
}

export function resolvePortalGroupForRole(role: string): PushPortalGroup {
  const lower = String(role || '').toLowerCase();
  if (lower === 'student' || lower === 'guardian') return 'student_guardian';
  if (lower === 'teacher') return 'teacher';
  return 'admin';
}

export function getOrCreateVapidConfig(): StoredVapidConfig {
  const envPublic = String(process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPrivate = String(process.env.VAPID_PRIVATE_KEY || '').trim();
  const envSubject = String(process.env.VAPID_SUBJECT || 'mailto:notifications@cdhnms-erp.local').trim();

  if (envPublic && envPrivate) {
    return {
      id: 'default',
      publicKey: envPublic,
      privateKey: envPrivate,
      subject: envSubject.startsWith('mailto:') || envSubject.startsWith('https://')
        ? envSubject
        : `mailto:${envSubject}`,
      created_at: new Date().toISOString(),
    };
  }

  if (vapidConfigCache && vapidConfigCache.publicKey && vapidConfigCache.privateKey) {
    return vapidConfigCache;
  }

  const persisted = loadCollectionSync<StoredVapidConfig>(VAPID_COLLECTION, []);
  const existing = persisted.find((c) => c?.publicKey && c?.privateKey);
  if (existing) {
    const decryptedPrivate = decryptSecretAtRest(existing.privateKey);
    if (decryptedPrivate) {
      const hydrated: StoredVapidConfig = {
        ...existing,
        privateKey: decryptedPrivate,
      };
      vapidConfigCache = hydrated;
      // Upgrade legacy plaintext persisted privateKey to encrypted at rest
      if (!String(existing.privateKey).startsWith('enc:v1:')) {
        const encRecord = { ...hydrated, privateKey: encryptSecretAtRest(decryptedPrivate) };
        void persistCollectionAsync(VAPID_COLLECTION, [encRecord]);
        if (isSqlConfigured) {
          void (async () => {
            const sqlCheck = await readSqlKvJsonStrict<StoredVapidConfig>('store:web_push_vapid_config');
            if (sqlCheck.ok && !sqlCheck.found) {
              await writeSqlKvJson('store:web_push_vapid_config', encRecord);
            }
          })();
        }
      }
      return hydrated;
    }
  }

  const generated = webpush.generateVAPIDKeys();
  const created: StoredVapidConfig = {
    id: 'default',
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    subject: envSubject.startsWith('mailto:') || envSubject.startsWith('https://')
      ? envSubject
      : 'mailto:notifications@cdhnms-erp.local',
    created_at: new Date().toISOString(),
  };

  vapidConfigCache = created;
  const encryptedCreated = { ...created, privateKey: encryptSecretAtRest(created.privateKey) };
  void persistCollectionAsync(VAPID_COLLECTION, [encryptedCreated]);
  if (isSqlConfigured) {
    void (async () => {
      const sqlCheck = await readSqlKvJsonStrict<StoredVapidConfig>('store:web_push_vapid_config');
      if (!sqlCheck.ok) return;
      if (sqlCheck.found && sqlCheck.value?.publicKey && sqlCheck.value?.privateKey) {
        const decrypted = decryptSecretAtRest(sqlCheck.value.privateKey);
        if (decrypted) {
          vapidConfigCache = { ...sqlCheck.value, privateKey: decrypted };
          return;
        }
      }
      await writeSqlKvJson('store:web_push_vapid_config', encryptedCreated);
    })();
  }
  return created;
}

export function upsertPushSubscription(params: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  institutionId: string;
  userUid: string;
  role: string;
  roles?: string[];
  recipientIds?: string[];
  deviceLabel?: string;
}): StoredWebPushSubscription {
  const instId = resolveInstitutionStringId(params.institutionId || 'inst-001');
  const endpoint = String(params.endpoint || '').trim();
  const nowIso = new Date().toISOString();
  const normalizedRecipientIds = Array.from(
    new Set(
      (params.recipientIds || [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )
  ).slice(0, 40);

  pendingRemovedEndpoints.delete(endpoint);
  const portalGroup = resolvePortalGroupForRole(params.role);
  const existingIndex = subscriptionsStore.findIndex((s) => s.endpoint === endpoint);

  const record: StoredWebPushSubscription = {
    id: existingIndex >= 0
      ? subscriptionsStore[existingIndex].id
      : `push-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    endpoint,
    keys: {
      p256dh: String(params.keys.p256dh || '').trim(),
      auth: String(params.keys.auth || '').trim(),
    },
    institution_id: instId,
    user_uid: String(params.userUid || '').trim().slice(0, 120),
    role: String(params.role || 'student').trim().toLowerCase().slice(0, 48),
    roles: Array.isArray(params.roles)
      ? Array.from(new Set(params.roles.map((r) => String(r || '').trim().toLowerCase()).filter(Boolean))).slice(0, 10)
      : undefined,
    portal_group: portalGroup,
    recipient_ids: normalizedRecipientIds,
    device_label: String(params.deviceLabel || 'Web Device').trim().slice(0, 80),
    created_at: existingIndex >= 0 ? subscriptionsStore[existingIndex].created_at : nowIso,
    updated_at: nowIso,
  };

  if (existingIndex >= 0) {
    subscriptionsStore[existingIndex] = record;
  } else {
    subscriptionsStore.unshift(record);
    if (subscriptionsStore.length > MAX_SUBSCRIPTIONS) {
      subscriptionsStore = subscriptionsStore.slice(0, MAX_SUBSCRIPTIONS);
    }
  }

  saveSubscriptions();
  return record;
}

export function removePushSubscriptionByEndpoint(
  endpoint: string,
  ownershipScope?: { institutionId: string; userUid: string; isSuperAdmin?: boolean }
): boolean {
  const clean = String(endpoint || '').trim();
  if (!clean) return false;
  const scopedInst = ownershipScope?.institutionId
    ? resolveInstitutionStringId(ownershipScope.institutionId)
    : null;
  const scopedUid = ownershipScope?.userUid ? String(ownershipScope.userUid).trim() : '';

  const before = subscriptionsStore.length;
  subscriptionsStore = subscriptionsStore.filter((s) => {
    if (s.endpoint !== clean) return true;
    if (!ownershipScope) return false; // Internal server cleanup (404/410)
    const sameTenant = !scopedInst || resolveInstitutionStringId(s.institution_id || 'inst-001') === scopedInst;
    const sameUser = !scopedUid || s.user_uid === scopedUid;
    if (ownershipScope.isSuperAdmin && sameTenant) return false;
    if (sameTenant && sameUser) return false;
    return true;
  });

  if (subscriptionsStore.length !== before) {
    if (!subsHydrated) {
      pendingRemovedEndpoints.add(clean);
    }
    saveSubscriptions();
    return true;
  }
  return false;
}

export function getUserPushSubscriptions(params: {
  institutionId: string;
  userUid: string;
  role?: string;
}): StoredWebPushSubscription[] {
  const instId = resolveInstitutionStringId(params.institutionId || 'inst-001');
  const uid = String(params.userUid || '').trim();
  const roleLower = params.role ? String(params.role).trim().toLowerCase() : '';
  return subscriptionsStore.filter((s) => {
    if (resolveInstitutionStringId(s.institution_id || 'inst-001') !== instId) return false;
    if (uid && s.user_uid !== uid) return false;
    if (roleLower && s.role !== roleLower && !(Array.isArray(s.roles) && s.roles.includes(roleLower))) {
      return false;
    }
    return true;
  });
}

export function findMatchingPushSubscriptions(notification: PortalNotification): StoredWebPushSubscription[] {
  const instId = resolveInstitutionStringId(notification.institution_id || 'inst-001');
  const targetPortal = notification.target_portal || 'admin';
  const recipientId = notification.recipient_id ? String(notification.recipient_id).trim() : '';
  const targetRecipientSet =
    Array.isArray(notification.recipient_ids) && notification.recipient_ids.length > 0
      ? new Set(notification.recipient_ids.map((id) => String(id || '').trim()).filter(Boolean))
      : null;
  if (recipientId && targetRecipientSet) {
    targetRecipientSet.add(recipientId);
  }
  const targetRoles = Array.isArray(notification.target_roles) && notification.target_roles.length > 0
    ? new Set(notification.target_roles.map((r) => String(r || '').trim().toLowerCase()))
    : null;

  return subscriptionsStore.filter((sub) => {
    if (resolveInstitutionStringId(sub.institution_id || 'inst-001') !== instId) {
      return false;
    }

    if (targetPortal !== 'all' && sub.portal_group !== targetPortal) {
      return false;
    }

    if (targetRoles && sub.portal_group === 'admin') {
      const subRoles = Array.isArray(sub.roles) && sub.roles.length > 0 ? sub.roles : [sub.role];
      const matchesRole = subRoles.some((r) => targetRoles.has(r) || r === 'super_admin' || r === 'institution_admin');
      if (!matchesRole) return false;
    }

    if ((recipientId || targetRecipientSet) && (sub.portal_group === 'student_guardian' || sub.portal_group === 'teacher')) {
      const ids = Array.isArray(sub.recipient_ids) ? sub.recipient_ids : [];
      if (targetRecipientSet) {
        const matchesSet = targetRecipientSet.has(sub.user_uid) || ids.some((id) => targetRecipientSet.has(id));
        if (!matchesSet) return false;
      } else if (recipientId && sub.user_uid !== recipientId && !ids.includes(recipientId)) {
        return false;
      }
    }

    return true;
  });
}
