import { useCallback, useEffect, useState } from 'react';
import { fetchWithAuthRetry, getApiHeaders, safeStorage } from '../utils/safeStorage';

const PUSH_PREF_KEY = 'cdhnms_web_push_enabled';
const PUSH_STATE_EVENT = 'cdhnms:push-state-changed';

export type PushPermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Web Device';
  const ua = navigator.userAgent || '';
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  if (/android/i.test(ua)) return /mobile/i.test(ua) ? 'Android Phone' : 'Android Tablet';
  if (/macintosh|mac os x/i.test(ua)) return 'Mac Desktop';
  if (/windows/i.test(ua)) return 'Windows PC';
  if (/linux/i.test(ua)) return 'Linux Desktop';
  return 'Web Browser';
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function areUint8ArraysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function getSubscriptionApplicationServerKey(sub: PushSubscription): Uint8Array | null {
  try {
    const rawKey = sub?.options?.applicationServerKey;
    if (!rawKey) return null;
    return new Uint8Array(rawKey);
  } catch {
    return null;
  }
}

async function ensureFreshBrowserSubscription(
  reg: ServiceWorkerRegistration,
  serverPublicKey: string
): Promise<PushSubscription> {
  const expectedKey = urlBase64ToUint8Array(serverPublicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub) {
    const existingKey = getSubscriptionApplicationServerKey(sub);
    if (!existingKey || !areUint8ArraysEqual(existingKey, expectedKey)) {
      await sub.unsubscribe().catch(() => {});
      sub = null;
    }
  }
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: expectedKey as unknown as BufferSource,
    });
  }
  return sub;
}

async function ensurePushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing) {
      await navigator.serviceWorker.ready;
      return existing;
    }
    const reg = await navigator.serviceWorker.register('/push-sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    return reg;
  } catch {
    try {
      const reg = await navigator.serviceWorker.register('/push-sw.js');
      await navigator.serviceWorker.ready;
      return reg;
    } catch {
      return null;
    }
  }
}

export async function detachCurrentDevicePushSubscription(institutionId?: string): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    const endpoint = sub.endpoint;
    activeServerPushSubscribed = false;
    await fetchWithAuthRetry(
      '/api/notifications/push/unsubscribe',
      {
        method: 'POST',
        headers: {
          ...getApiHeaders(institutionId),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ endpoint }),
      },
      institutionId
    ).catch(() => {});
  } catch {
    // non-blocking cleanup on logout
  }
}

const shownForegroundIds = new Set<string>();
let activeServerPushSubscribed = false;
let swPushListenerBound = false;

export function markForegroundNotificationSeen(id?: string): void {
  if (!id) return;
  shownForegroundIds.add(id);
  if (shownForegroundIds.size > 250) {
    const first = shownForegroundIds.values().next().value;
    if (first) shownForegroundIds.delete(first);
  }
}

export function hasActiveServerWebPush(): boolean {
  return activeServerPushSubscribed;
}

function bindServiceWorkerPushAckListener(): void {
  if (swPushListenerBound || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }
  swPushListenerBound = true;
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const data = event?.data;
    if (data && data.type === 'ERP_PUSH_RECEIVED' && typeof data.id === 'string') {
      markForegroundNotificationSeen(data.id);
    }
  });
}

export function triggerForegroundDeviceNotification(item: {
  id: string;
  title: string;
  message: string;
  actionView?: string;
}): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  if (safeStorage.getItem(PUSH_PREF_KEY) === '0') return;
  if (!item?.id || shownForegroundIds.has(item.id)) return;
  markForegroundNotificationSeen(item.id);

  const title = item.title || 'CDHNMS ERP নোটিফিকেশন';
  const options: NotificationOptions = {
    body: item.message || '',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: item.id,
    data: {
      id: item.id,
      actionView: item.actionView || 'dashboard',
      url: `/?view=${encodeURIComponent(item.actionView || 'dashboard')}`,
    },
  };

  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker
      .getRegistration('/')
      .then((reg) => {
        if (reg && typeof reg.showNotification === 'function') {
          return reg.showNotification(title, options);
        }
        new Notification(title, options);
      })
      .catch(() => {
        try {
          new Notification(title, options);
        } catch {}
      });
  } else {
    try {
      new Notification(title, options);
    } catch {}
  }
}

interface UseWebPushOptions {
  institutionId?: string;
  userRole?: string;
  userUid?: string;
  isAuthenticated: boolean;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info' | 'warning') => void;
}

export function useWebPushNotifications({
  institutionId,
  userRole,
  userUid,
  isAuthenticated,
  showToast,
}: UseWebPushOptions) {
  const isBrowserNotifSupported = typeof window !== 'undefined' && 'Notification' in window;
  const isPushApiSupported =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    'serviceWorker' in navigator &&
    'PushManager' in window;

  const isIOS =
    typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent || '');
  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true);
  const needsIOSInstall = isIOS && !isStandalone;

  const [permission, setPermission] = useState<PushPermissionState>(() =>
    isBrowserNotifSupported ? (Notification.permission as PushPermissionState) : 'unsupported'
  );
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [hasServerSubscription, setHasServerSubscription] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  useEffect(() => {
    bindServiceWorkerPushAckListener();
  }, []);

  const updateServerSubState = useCallback((val: boolean) => {
    activeServerPushSubscribed = val;
    setHasServerSubscription(val);
  }, []);

  const broadcastStateChange = useCallback(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PUSH_STATE_EVENT));
    }
  }, []);

  const syncSubscriptionState = useCallback(async () => {
    if (!isBrowserNotifSupported) {
      setPermission('unsupported');
      setIsSubscribed(false);
      updateServerSubState(false);
      return;
    }

    const currentPerm = Notification.permission as PushPermissionState;
    setPermission(currentPerm);

    if (currentPerm !== 'granted' || safeStorage.getItem(PUSH_PREF_KEY) === '0') {
      setIsSubscribed(false);
      updateServerSubState(false);
      return;
    }

    if (!isPushApiSupported) {
      setIsSubscribed(true);
      updateServerSubState(false);
      return;
    }

    try {
      const reg = await navigator.serviceWorker.getRegistration('/');
      let existingSub = await reg?.pushManager?.getSubscription();
      if (existingSub && reg) {
        if (isAuthenticated && institutionId) {
          // Verify browser VAPID key matches current server public key; auto-rotate if mismatched
          try {
            const keyRes = await fetchWithAuthRetry(
              '/api/notifications/push/public-key',
              { method: 'GET', headers: getApiHeaders(institutionId) },
              institutionId
            );
            const keyJson = await keyRes.json().catch(() => null);
            const serverPublicKey = String(keyJson?.data?.publicKey || '').trim();
            if (keyRes.ok && serverPublicKey) {
              existingSub = await ensureFreshBrowserSubscription(reg, serverPublicKey);
            }
          } catch {
            // Keep existing subscription if network check fails
          }

          const subJson = existingSub.toJSON();
          if (subJson?.endpoint && subJson?.keys?.p256dh && subJson?.keys?.auth) {
            const saveRes = await fetchWithAuthRetry(
              '/api/notifications/push/subscribe',
              {
                method: 'POST',
                headers: {
                  ...getApiHeaders(institutionId),
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  subscription: subJson,
                  device_label: detectDeviceLabel(),
                }),
              },
              institutionId
            ).catch(() => null);
            setIsSubscribed(true);
            updateServerSubState(Boolean(saveRes?.ok));
            return;
          }
        }
        setIsSubscribed(true);
        updateServerSubState(true);
      } else {
        setIsSubscribed(safeStorage.getItem(PUSH_PREF_KEY) === '1');
        updateServerSubState(false);
      }
    } catch {
      setIsSubscribed(safeStorage.getItem(PUSH_PREF_KEY) === '1');
      updateServerSubState(false);
    }
  }, [isBrowserNotifSupported, isPushApiSupported, isAuthenticated, institutionId, updateServerSubState]);

  useEffect(() => {
    void syncSubscriptionState();
  }, [syncSubscriptionState, userRole, userUid, institutionId, isAuthenticated]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = () => {
      void syncSubscriptionState();
    };
    window.addEventListener(PUSH_STATE_EVENT, handler);
    return () => window.removeEventListener(PUSH_STATE_EVENT, handler);
  }, [syncSubscriptionState]);

  const enablePush = useCallback(async (): Promise<boolean> => {
    if (!isBrowserNotifSupported) {
      showToast?.('এই ব্রাউজারে ডিভাইস নোটিফিকেশন সাপোর্ট পাওয়া যায়নি।', 'warning');
      return false;
    }
    if (needsIOSInstall) {
      showToast?.('iPhone/iPad-এ পুশ পেতে প্রথমে Safari থেকে Add to Home Screen করুন।', 'info');
      return false;
    }

    setIsLoading(true);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm as PushPermissionState);

      if (perm !== 'granted') {
        safeStorage.setItem(PUSH_PREF_KEY, '0');
        setIsSubscribed(false);
        updateServerSubState(false);
        broadcastStateChange();
        showToast?.(
          perm === 'denied'
            ? 'নোটিফিকেশন অনুমতি ব্লক করা আছে। ব্রাউজার সেটিংস থেকে Allow করুন।'
            : 'নোটিফিকেশন অনুমতি দেওয়া হয়নি।',
          'warning'
        );
        return false;
      }

      safeStorage.setItem(PUSH_PREF_KEY, '1');
      let registeredServerSub = false;

      if (isPushApiSupported && isAuthenticated) {
        const reg = await ensurePushServiceWorker();
        if (reg && reg.pushManager) {
          const keyRes = await fetchWithAuthRetry(
            '/api/notifications/push/public-key',
            { method: 'GET', headers: getApiHeaders(institutionId) },
            institutionId
          );
          const keyJson = await keyRes.json().catch(() => null);
          const publicKey = String(keyJson?.data?.publicKey || '').trim();

          if (keyRes.ok && publicKey) {
            const sub = await ensureFreshBrowserSubscription(reg, publicKey);
            const subJson = sub.toJSON();
            if (subJson?.endpoint && subJson?.keys?.p256dh && subJson?.keys?.auth) {
              const saveRes = await fetchWithAuthRetry(
                '/api/notifications/push/subscribe',
                {
                  method: 'POST',
                  headers: {
                    ...getApiHeaders(institutionId),
                    'Content-Type': 'application/json',
                  },
                  body: JSON.stringify({
                    subscription: subJson,
                    device_label: detectDeviceLabel(),
                  }),
                },
                institutionId
              );
              if (saveRes.ok) {
                registeredServerSub = true;
              }
            }
          }
        }
      }

      setIsSubscribed(true);
      updateServerSubState(registeredServerSub);
      broadcastStateChange();
      showToast?.(
        registeredServerSub
          ? 'ডিভাইস পুশ নোটিফিকেশন চালু হয়েছে! এখন অ্যাপ বন্ধ থাকলেও নোটিফিকেশন বারে অ্যালার্ট পাবেন।'
          : 'ডিভাইস নোটিফিকেশন চালু হয়েছে! নতুন আপডেট এলে নোটিফিকেশন বারে দেখতে পাবেন।',
        'success'
      );
      return true;
    } catch {
      // Fallback when PushManager is restricted inside a preview iframe but Notification API is granted
      if (Notification.permission === 'granted') {
        safeStorage.setItem(PUSH_PREF_KEY, '1');
        setIsSubscribed(true);
        updateServerSubState(false);
        broadcastStateChange();
        showToast?.('ডিভাইস নোটিফিকেশন চালু হয়েছে (সক্রিয় ট্যাব মোড)।', 'success');
        return true;
      }
      showToast?.('পুশ নোটিফিকেশন চালু করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 'error');
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [
    isBrowserNotifSupported,
    needsIOSInstall,
    isPushApiSupported,
    isAuthenticated,
    institutionId,
    updateServerSubState,
    broadcastStateChange,
    showToast,
  ]);

  const disablePush = useCallback(async (): Promise<void> => {
    setIsLoading(true);
    try {
      safeStorage.setItem(PUSH_PREF_KEY, '0');
      if (isPushApiSupported) {
        const reg = await navigator.serviceWorker.getRegistration('/');
        const sub = await reg?.pushManager?.getSubscription();
        if (sub) {
          const endpoint = sub.endpoint;
          await sub.unsubscribe().catch(() => {});
          if (isAuthenticated) {
            await fetchWithAuthRetry(
              '/api/notifications/push/unsubscribe',
              {
                method: 'POST',
                headers: {
                  ...getApiHeaders(institutionId),
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ endpoint }),
              },
              institutionId
            ).catch(() => {});
          }
        }
      }
      setIsSubscribed(false);
      updateServerSubState(false);
      broadcastStateChange();
      showToast?.('এই ডিভাইসের পুশ নোটিফিকেশন বন্ধ করা হয়েছে।', 'info');
    } finally {
      setIsLoading(false);
    }
  }, [isPushApiSupported, isAuthenticated, institutionId, updateServerSubState, broadcastStateChange, showToast]);

  const sendTestPush = useCallback(async (): Promise<void> => {
    if (!isSubscribed) {
      showToast?.('প্রথমে পুশ নোটিফিকেশন চালু করুন।', 'warning');
      return;
    }
    setIsTesting(true);
    try {
      if (hasServerSubscription && isAuthenticated) {
        const res = await fetchWithAuthRetry(
          '/api/notifications/push/test',
          {
            method: 'POST',
            headers: {
              ...getApiHeaders(institutionId),
              'Content-Type': 'application/json',
            },
          },
          institutionId
        );
        const json = await res.json().catch(() => null);
        if (res.ok && json?.success) {
          showToast?.(json.message || 'টেস্ট পুশ নোটিফিকেশন পাঠানো হয়েছে!', 'success');
          return;
        }
      }

      // Direct local OS notification fallback
      triggerForegroundDeviceNotification({
        id: `local-test-${Date.now()}`,
        title: 'CDHNMS ERP টেস্ট নোটিফিকেশন',
        message: 'আপনার ডিভাইসের নোটিফিকেশন বার সফলভাবে কাজ করছে!',
        actionView: 'dashboard',
      });
      showToast?.('ডিভাইসের নোটিফিকেশন বারে টেস্ট অ্যালার্ট পাঠানো হয়েছে।', 'success');
    } catch {
      showToast?.('টেস্ট নোটিফিকেশন পাঠানো যায়নি।', 'error');
    } finally {
      setIsTesting(false);
    }
  }, [isSubscribed, hasServerSubscription, isAuthenticated, institutionId, showToast]);

  return {
    isSupported: isBrowserNotifSupported,
    isPushApiSupported,
    isIOS,
    isStandalone,
    needsIOSInstall,
    permission,
    isSubscribed,
    hasServerSubscription,
    isLoading,
    isTesting,
    deviceLabel: detectDeviceLabel(),
    enablePush,
    disablePush,
    sendTestPush,
  };
}
