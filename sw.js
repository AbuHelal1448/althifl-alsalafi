const CACHE_NAME = 'althifl-salafi-v129';
const SNAPSHOT_CACHE = 'althifl-salafi-snapshot-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './offline.html',
  './activities.js'
];

async function warmCache() {
  const cache = await caches.open(CACHE_NAME);
  const snap = await caches.open(SNAPSHOT_CACHE);
  for (const url of ASSETS) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (res && res.ok) {
        await cache.put(url, res.clone());
        if (url === './' || url === './index.html' || url === './offline.html') {
          await snap.put(url, res.clone());
        }
      }
    } catch (_) {}
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    warmCache().then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== SNAPSHOT_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'WARM_OFFLINE_CACHE') {
    event.waitUntil(warmCache());
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);

  if (
    reqUrl.hostname.includes('script.google.com') ||
    reqUrl.hostname.includes('script.googleusercontent.com') ||
    reqUrl.hostname.includes('drive.google.com') ||
    reqUrl.hostname.includes('googleusercontent.com')
  ) {
    return;
  }

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            const snapCopy = response.clone();
            caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy)).catch(() => {});
            caches.open(SNAPSHOT_CACHE).then((c) => c.put('./index.html', snapCopy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          return (
            (await caches.match(event.request)) ||
            (await caches.match('./index.html')) ||
            (await caches.match('./')) ||
            (await caches.match('./offline.html'))
          );
        })
    );
    return;
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((c) => c.put(event.request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then((res) => res || caches.match('./offline.html'))
      )
  );
});
