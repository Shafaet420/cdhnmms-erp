// CDHNMS ERP — Multi-Device OS Push Notification Service Worker
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    id: 'cdhnms-push-' + Date.now(),
    title: 'CDHNMS ERP নোটিফিকেশন',
    body: 'আপনার প্রতিষ্ঠানের নতুন একটি আপডেট এসেছে।',
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: 'cdhnms-erp-notification',
    actionView: 'dashboard',
    url: '/?view=dashboard',
    type: 'system',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          ...payload,
          ...parsed,
          title: parsed.title || payload.title,
          body: parsed.body || parsed.message || payload.body,
          icon: parsed.icon || payload.icon,
          badge: parsed.badge || payload.badge,
          tag: parsed.tag || parsed.id || payload.tag,
          actionView: parsed.actionView || payload.actionView,
          url: parsed.url || (parsed.actionView ? `/?view=${encodeURIComponent(parsed.actionView)}` : payload.url),
        };
      }
    } catch {
      const rawText = event.data.text();
      if (rawText) payload.body = rawText;
    }
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: payload.icon,
        badge: payload.badge,
        tag: payload.tag,
        renotify: true,
        vibrate: [180, 80, 180],
        data: {
          id: payload.id,
          actionView: payload.actionView,
          url: payload.url,
          type: payload.type,
        },
      }),
      self.clients
        .matchAll({ type: 'window', includeUncontrolled: true })
        .then((clientList) => {
          for (const client of clientList) {
            try {
              client.postMessage({
                type: 'ERP_PUSH_RECEIVED',
                id: payload.id,
              });
            } catch {}
          }
        })
        .catch(() => {}),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  const targetUrl = data.url || '/?view=dashboard';
  const actionView = data.actionView || 'dashboard';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if (client.url && client.url.startsWith(self.location.origin)) {
            if ('focus' in client) {
              client.focus();
            }
            try {
              client.postMessage({
                type: 'ERP_NOTIFICATION_CLICK',
                actionView,
                url: targetUrl,
                id: data.id,
              });
            } catch {}
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});
