import * as webpush from 'web-push';
import type { PortalNotification } from '../types/securityAndComms.ts';
import {
  findMatchingPushSubscriptions,
  getOrCreateVapidConfig,
  getUserPushSubscriptions,
  isAllowedPushEndpointUrl,
  removePushSubscriptionByEndpoint,
  type StoredWebPushSubscription,
} from '../db/webPushStore.ts';

let configuredVapidPublicKey = '';

function ensureWebPushConfigured(): void {
  const cfg = getOrCreateVapidConfig();
  if (configuredVapidPublicKey === cfg.publicKey) return;
  webpush.setVapidDetails(cfg.subject, cfg.publicKey, cfg.privateKey);
  configuredVapidPublicKey = cfg.publicKey;
}

const STUDENT_ALLOWED_PUSH_VIEWS = new Set([
  'student_portal',
  'student_performance',
  'bangla_qr',
  'messaging',
  'dashboard',
  'public_website',
]);

export function resolveNotificationActionView(
  notification: Pick<PortalNotification, 'type' | 'target_portal' | 'meta' | 'category'>,
  recipientPortalGroup?: 'student_guardian' | 'teacher' | 'admin'
): string {
  const effectiveGroup =
    recipientPortalGroup ||
    (notification.target_portal === 'student_guardian'
      ? 'student_guardian'
      : notification.target_portal === 'teacher'
      ? 'teacher'
      : 'admin');

  const isStudentPortal = effectiveGroup === 'student_guardian';
  const isTeacherPortal = effectiveGroup === 'teacher';

  const rawMetaView =
    typeof (notification.meta as any)?.action_view === 'string'
      ? String((notification.meta as any).action_view).trim()
      : '';
  const normalizedMetaView =
    rawMetaView === 'performance_hub'
      ? 'student_performance'
      : rawMetaView === 'diary'
      ? 'academics'
      : rawMetaView === 'notices'
      ? 'notice_board'
      : rawMetaView;

  if (normalizedMetaView) {
    if (isStudentPortal && !STUDENT_ALLOWED_PUSH_VIEWS.has(normalizedMetaView)) {
      return 'student_portal';
    }
    return normalizedMetaView;
  }

  if (notification.type === 'notice') {
    return isStudentPortal ? 'student_portal' : 'notice_board';
  }
  if (
    notification.type === 'attendance_punch' ||
    notification.type === 'attendance_absent' ||
    notification.type === 'attendance_submission'
  ) {
    return isStudentPortal ? 'student_portal' : isTeacherPortal ? 'teacher_portal' : 'attendance';
  }
  if (notification.type === 'fee' || notification.category === 'fee') {
    return isStudentPortal ? 'student_portal' : 'fees';
  }
  if (notification.type === 'admission' || notification.category === 'admission') {
    return isStudentPortal ? 'student_portal' : 'admissions';
  }
  if (notification.category === 'diary') {
    return isStudentPortal ? 'student_portal' : isTeacherPortal ? 'teacher_portal' : 'academics';
  }
  if (notification.category === 'exam') {
    return isStudentPortal ? 'student_portal' : 'exams';
  }
  if (notification.category === 'performance') {
    return isStudentPortal ? 'student_portal' : 'student_performance';
  }

  return isStudentPortal ? 'student_portal' : isTeacherPortal ? 'teacher_portal' : 'dashboard';
}

async function sendPayloadToSubscription(
  sub: StoredWebPushSubscription,
  payloadJson: string
): Promise<'sent' | 'expired' | 'failed'> {
  if (!isAllowedPushEndpointUrl(sub.endpoint).valid) {
    removePushSubscriptionByEndpoint(sub.endpoint);
    return 'failed';
  }
  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
        },
      },
      payloadJson,
      {
        TTL: 60 * 60 * 12,
        urgency: 'high',
      }
    );
    return 'sent';
  } catch (err: any) {
    const statusCode = Number(err?.statusCode || 0);
    if (statusCode === 404 || statusCode === 410) {
      removePushSubscriptionByEndpoint(sub.endpoint);
      return 'expired';
    }
    return 'failed';
  }
}

export async function dispatchWebPushForNotification(
  notification: PortalNotification
): Promise<{ matched: number; sent: number; failed: number }> {
  try {
    const targets = findMatchingPushSubscriptions(notification);
    if (targets.length === 0) {
      return { matched: 0, sent: 0, failed: 0 };
    }

    ensureWebPushConfigured();
    const payloadCache = new Map<string, string>();
    const buildPayloadForGroup = (group: 'student_guardian' | 'teacher' | 'admin'): string => {
      const cached = payloadCache.get(group);
      if (cached) return cached;
      const actionView = resolveNotificationActionView(notification, group);
      const serialized = JSON.stringify({
        id: notification.id,
        title: notification.title,
        body: notification.message,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: notification.id,
        actionView,
        url: `/?view=${encodeURIComponent(actionView)}`,
        type: notification.type || 'system',
        category: notification.category || undefined,
        institution_id: notification.institution_id,
        created_at: notification.created_at || new Date().toISOString(),
      });
      payloadCache.set(group, serialized);
      return serialized;
    };

    const results = await Promise.all(
      targets.map((sub) => sendPayloadToSubscription(sub, buildPayloadForGroup(sub.portal_group)))
    );

    const sent = results.filter((r) => r === 'sent').length;
    const failed = results.length - sent;
    return { matched: targets.length, sent, failed };
  } catch (err) {
    console.warn('[WebPush] Dispatch error:', (err as any)?.message || err);
    return { matched: 0, sent: 0, failed: 0 };
  }
}

export async function sendTestWebPushToUser(params: {
  institutionId: string;
  userUid: string;
  role: string;
  title?: string;
  message?: string;
}): Promise<{ totalSubscriptions: number; sent: number; failed: number }> {
  const subs = getUserPushSubscriptions({
    institutionId: params.institutionId,
    userUid: params.userUid,
    role: params.role,
  });

  if (subs.length === 0) {
    return { totalSubscriptions: 0, sent: 0, failed: 0 };
  }

  ensureWebPushConfigured();
  const payloadJson = JSON.stringify({
    id: `push-test-${Date.now()}`,
    title: params.title || 'পুশ নোটিফিকেশন সফলভাবে চালু আছে',
    body:
      params.message ||
      'অভিনন্দন! আপনার এই ডিভাইসের নোটিফিকেশন বারে এখন থেকে সকল অটোমেটিক ERP আপডেট তাৎক্ষণিকভাবে পৌঁছাবে।',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'cdhnms-push-test',
    actionView: 'dashboard',
    url: '/?view=dashboard',
    type: 'system',
    institution_id: params.institutionId,
    created_at: new Date().toISOString(),
  });

  const results = await Promise.all(
    subs.map((sub) => sendPayloadToSubscription(sub, payloadJson))
  );
  const sent = results.filter((r) => r === 'sent').length;
  return {
    totalSubscriptions: subs.length,
    sent,
    failed: subs.length - sent,
  };
}
