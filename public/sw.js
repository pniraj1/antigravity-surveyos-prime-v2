// SurveyOS app-shell service worker. Hand-written on purpose: it caches the
// shell and hashed static chunks only. Every cross-origin call (Firestore,
// Drive, Google APIs, AI providers, the Sync Worker) is left untouched.
// ponytail: no update prompt - an online load always fetches the fresh shell;
// add a "new version, reload" toast only if stale shells cause support calls.
const CACHE = 'surveyos-shell-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.add('/')).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// The page posts the hashed chunks it loaded before this worker took control.
// On a new deploy (build id changed) the old deploy's chunks are dropped first: hashed
// names never repeat, so without this every deploy's ~10 MB stayed in storage for good.
const BUILD_KEY = '/__surveyos-build';
async function dropOldBuild(c, build) {
  if (!build) return;
  const seen = await c.match(BUILD_KEY);
  if (seen && (await seen.text()) === build) return;
  const keys = await c.keys();
  await Promise.all(keys.filter((r) => new URL(r.url).pathname.startsWith('/_next/static/')).map((r) => c.delete(r)));
  await c.put(BUILD_KEY, new Response(build));
}
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'CACHE_URLS' || !Array.isArray(data.urls)) return;
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => dropOldBuild(c, data.build).catch(() => {}).then(() => c))
      .then((c) => Promise.all(data.urls.map((u) => c.match(u).then((hit) => hit || c.add(u)).catch(() => {})))),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Firebase Auth's redirect handler lives under /__/ - never intercept it.
  if (url.pathname.startsWith('/__/')) return;

  if (req.mode === 'navigate') {
    // Network first. Only the app root ('/') refreshes the cached shell;
    // marketing pages (/landing, /blog, ...) are separate HTML files.
    // On weak signal, serve the cached shell if the network is silent for 4 s.
    event.respondWith(new Promise((resolve) => {
      let settled = false;
      const settle = (res) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(res);
      };
      const timer = setTimeout(() => {
        caches.match('/').then((hit) => { if (hit) settle(hit); });
      }, 4000);
      fetch(req)
        .then((res) => {
          if (url.pathname === '/' && res.ok) {
            const copy = res.clone();
            event.waitUntil(caches.open(CACHE).then((c) => c.put('/', copy)));
          }
          settle(res);
        })
        .catch(() => caches.match('/').then((hit) => settle(hit || Response.error())));
    }));
    return;
  }

  if (url.pathname.startsWith('/_next/static/')) {
    // Content-hashed filenames never change, so cache first is safe.
    event.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        // Hosting can answer a missing chunk with the HTML shell; never cache that under a .js URL.
        if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {
          const copy = res.clone();
          event.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)));
        }
        return res;
      })),
    );
  }
});
