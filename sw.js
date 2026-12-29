// Service worker: shell offline + headere COOP/COEP (ca wllama să poată folosi multi-thread pe GitHub Pages)
const CACHE = 'ablit-shell-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
});
self.addEventListener('activate', (e) => { e.waitUntil(self.clients.claim()); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // lasă CDN/HuggingFace în pace

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let resp = await cache.match(req, { ignoreSearch: true });
    if (!resp) {
      try { resp = await fetch(req); } catch (err) { resp = await cache.match('./index.html'); }
      if (resp && resp.status === 200) cache.put(req, resp.clone()).catch(() => {});
    }
    if (!resp) return new Response('offline', { status: 503 });
    const headers = new Headers(resp.headers);
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
    return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
  })());
});
