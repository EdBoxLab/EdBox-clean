const CACHE = 'edbox-v2';
const IS_LOCAL = ['localhost', '127.0.0.1'].includes(self.location.hostname);

self.addEventListener('install', (event) => {
  if (!IS_LOCAL) event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(['/offline', '/manifest.json'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('edbox-') && (IS_LOCAL || name !== CACHE)).map((name) => caches.delete(name)));
    await self.clients.claim();
    if (IS_LOCAL) await self.registration.unregister();
  })());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (IS_LOCAL || request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (new URL(request.url).pathname.startsWith('/_next/static/')) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) (await caches.open(CACHE)).put(request, response.clone());
      return response;
    })());
    return;
  }

  if (request.mode === 'navigate') event.respondWith(fetch(request).catch(() => caches.match('/offline')));
});
