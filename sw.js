const CACHE_NAME = 'airframe-pwa-v2.7';
const CORE_FILES = [
  './',
  './index.html',
  './manifest.json',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './to_index.json',
  './drive_tree.json',
  './quiz_data.json',
  './hub_data.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(
      CORE_FILES.map((url) =>
        fetch(url, { cache: 'reload' }).then((res) => {
          if (res && res.ok) return cache.put(url, res);
        })
      )
    );
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Biarkan request lintas domain (Google Drive PDF preview) langsung ke jaringan
  if (url.origin !== self.location.origin) return;

  // Stale-while-revalidate hanya untuk gambar & ikon agar ringan dibuka
  if (url.pathname.endsWith('.png')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(req, { ignoreSearch: true });
      const netPromise = fetch(req).then((res) => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      }).catch(() => null);
      if (cached) {
        event.waitUntil(netPromise);
        return cached;
      }
      const netRes = await netPromise;
      return netRes || Response.error();
    })());
    return;
  }

  // Network-first untuk HTML, manifest, to_index.json, quiz_data.json & hub_data.json agar update langsung tampil
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res && res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const cached = await cache.match(req, { ignoreSearch: true });
      return cached || (await cache.match('./index.html')) || Response.error();
    }
  })());
});
