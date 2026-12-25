// Service worker for /v10 only. Caches the app shell so the page opens offline
// and on weak signal. Never caches /api/ calls or cross-origin requests.
const CACHE = 'rc-v10-shell-3';
const SHELL = ['/restorationcanada-preview/v10', '/restorationcanada-preview/styles.css?v=38', '/restorationcanada-preview/js/main-v10.js?v=3', '/restorationcanada-preview/icons/icon-192.png', '/restorationcanada-preview/icons/apple-touch-icon.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('rc-v10-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/restorationcanada-preview/api/')) return;
  if (!url.pathname.startsWith('/restorationcanada-preview/v10') && !SHELL.includes(url.pathname + url.search)) return;

  // Network first so content and fixes reach visitors; fall back to cache when offline.
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('/restorationcanada-preview/v10')))
  );
});
