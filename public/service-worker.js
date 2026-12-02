/* HYMKOORA Progressive Web App Service Worker */
const STATIC_CACHE = 'hymkoora-static-v2';
const RUNTIME_CACHE = 'hymkoora-runtime-v2';
const API_CACHE = 'hymkoora-api-v2';
const IMAGE_CACHE = 'hymkoora-images-v2';

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/offline.html',
  '/manifest.json',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const allowed = new Set([STATIC_CACHE, RUNTIME_CACHE, API_CACHE, IMAGE_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => (allowed.has(key) ? Promise.resolve() : caches.delete(key))),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirstWithFallback(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);
    const networkResponse = await fetch(request, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (networkResponse && networkResponse.ok) {
      cache.put(request, networkResponse.clone()).catch(() => {});
    }
    return networkResponse;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    if (fallbackUrl) {
      const staticCache = await caches.open(STATIC_CACHE);
      const appShell = await staticCache.match('/index.html');
      if (appShell) return appShell;
      const offlinePage = await staticCache.match(fallbackUrl);
      if (offlinePage) return offlinePage;
    }
    throw new Error('Offline and not cached');
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((res) => {
      if (res && (res.ok || res.type === 'opaque')) {
        cache.put(request, res.clone()).catch(() => {});
      }
      return res;
    })
    .catch(() => cached || Response.error());

  return cached || networkPromise;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Navigation requests (HTML routes in Chrome)
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (networkResponse && networkResponse.ok) {
            const cache = await caches.open(STATIC_CACHE);
            cache.put(request, networkResponse.clone()).catch(() => {});
            cache.put('/index.html', networkResponse.clone()).catch(() => {});
          }
          return networkResponse;
        } catch {
          const staticCache = await caches.open(STATIC_CACHE);
          const cachedRoute = await staticCache.match(request);
          if (cachedRoute) return cachedRoute;
          const cachedShell = await staticCache.match('/index.html');
          if (cachedShell) return cachedShell;
          const offlineFallback = await staticCache.match('/offline.html');
          if (offlineFallback) return offlineFallback;
          return new Response('Sin conexión a Internet — HYMKOORA', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }
      })(),
    );
    return;
  }

  // Football & Robot API GET requests (exclude ?live=true live-only queries)
  if (
    url.origin === self.location.origin &&
    (url.pathname === '/api/robot/status' ||
      url.pathname === '/api/matches' ||
      (url.pathname.startsWith('/api/football/') && !url.searchParams.has('live')))
  ) {
    event.respondWith(
      networkFirstWithFallback(request, API_CACHE).catch(
        () =>
          new Response(
            JSON.stringify({
              error: 'Sin conexión a Internet y sin datos guardados para esta consulta.',
              offline: true,
            }),
            {
              status: 503,
              headers: { 'Content-Type': 'application/json; charset=utf-8' },
            },
          ),
      ),
    );
    return;
  }

  // Team & league crests / images (local + ESPN + Flashscore)
  if (
    request.destination === 'image' ||
    /\.(png|jpg|jpeg|svg|webp|ico)(\?|$)/i.test(url.pathname) ||
    url.hostname.includes('espncdn.com') ||
    url.hostname.includes('flashscore.com')
  ) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE));
    return;
  }

  // Same-origin HTML/CSS/JS/Fonts/Assets
  if (
    url.origin === self.location.origin ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com'
  ) {
    if (url.pathname.startsWith('/api/')) return;
    event.respondWith(
      networkFirstWithFallback(request, RUNTIME_CACHE).catch(async () => {
        const staticCache = await caches.open(STATIC_CACHE);
        return (await staticCache.match(request)) || Response.error();
      }),
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

/* Push & Notification Click Handlers (FCM + Web Push) */
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: 'HYMKOORA · Alerta en directo', body: event.data.text() };
  }

  const notif = payload.notification && typeof payload.notification === 'object' ? payload.notification : {};
  const data = payload.data && typeof payload.data === 'object' ? payload.data : {};

  const title = payload.title || notif.title || 'HYMKOORA · Alerta en directo';
  const kind = payload.kind || data.kind || 'goal';
  const targetUrl = payload.url || data.url || (data.matchId ? `/partido/${data.matchId}` : '/');
  const image = payload.image || notif.image || data.image || undefined;

  const options = {
    body: payload.body || notif.body || 'Actualización de tus equipos y ligas favoritas.',
    icon: payload.icon || notif.icon || '/pwa-192x192.png',
    badge: payload.badge || '/pwa-192x192.png',
    tag: payload.tag || data.tag || 'hymkoora-live-alert',
    renotify: true,
    vibrate:
      kind === 'goal'
        ? [220, 90, 220, 90, 260]
        : kind === 'red_card' || kind === 'var_disallowed'
          ? [300, 100, 300]
          : kind === 'postponed_delayed'
            ? [180, 120, 180]
            : [140, 60, 140],
    requireInteraction:
      kind === 'goal' || kind === 'red_card' || kind === 'var_disallowed' || kind === 'fulltime',
    actions: [{ action: 'open_match', title: 'Ver partido' }],
    data: {
      url: targetUrl,
    },
  };
  if (image) {
    options.image = image;
  }

  event.waitUntil(self.registration.showNotification(title, options));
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

