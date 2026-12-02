/* HYMKOORA Service Worker Push & Notification Click Handler (FCM + Web Push) */
function extractPushPayload(rawData) {
  let payload = {};
  try {
    payload = rawData.json();
  } catch {
    payload = { title: 'HYMKOORA · Alerta en directo', body: rawData.text() };
  }

  const notif = payload.notification && typeof payload.notification === 'object' ? payload.notification : {};
  const data = payload.data && typeof payload.data === 'object' ? payload.data : {};

  const title = payload.title || notif.title || 'HYMKOORA · Alerta en directo';
  const body = payload.body || notif.body || 'Actualización en vivo de tus equipos favoritos.';
  const icon = payload.icon || notif.icon || '/pwa-192x192.png';
  const image = payload.image || notif.image || data.image || undefined;
  const badge = payload.badge || '/pwa-192x192.png';
  const kind = payload.kind || data.kind || 'goal';
  const tag = payload.tag || data.tag || 'hymkoora-live-alert';
  const url = payload.url || data.url || (data.matchId ? `/partido/${data.matchId}` : '/');

  const vibrate =
    kind === 'goal'
      ? [220, 90, 220, 90, 260]
      : kind === 'red_card' || kind === 'var_disallowed'
        ? [300, 100, 300]
        : kind === 'postponed_delayed'
          ? [180, 120, 180]
          : [140, 60, 140];

  const options = {
    body,
    icon,
    badge,
    tag,
    renotify: true,
    vibrate,
    requireInteraction:
      kind === 'goal' || kind === 'red_card' || kind === 'var_disallowed' || kind === 'fulltime',
    actions: [{ action: 'open_match', title: 'Ver partido' }],
    data: { url },
  };
  if (image) {
    options.image = image;
  }

  return {
    title,
    options,
  };
}

self.addEventListener('push', (event) => {
  if (!event.data) return;
  const parsed = extractPushPayload(event.data);
  event.waitUntil(self.registration.showNotification(parsed.title, parsed.options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({ type: 'HYMKOORA_NAVIGATE', url: targetUrl });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
