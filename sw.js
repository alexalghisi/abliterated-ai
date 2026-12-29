// Service worker: shell offline + headere COOP/COEP (ca wllama să poată folosi multi-thread pe GitHub Pages)
const CACHE = 'ablit-shell-v3';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}));
});
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });

function withHeaders(resp) {
  const headers = new Headers(resp.headers);
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Resource-Policy', 'cross-origin');
  return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // CDN / HuggingFace rămân neatinse

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (req.mode === 'navigate') {
      // network-first pentru HTML, ca update-urile aplicației să ajungă imediat
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.status === 200) cache.put('./index.html', fresh.clone()).catch(() => {});
        return withHeaders(fresh);
      } catch (err) {
        const cached = (await cache.match('./index.html')) || (await cache.match('./'));
        if (cached) return withHeaders(cached);
        return new Response('offline', { status: 503 });
      }
    }
    let resp = await cache.match(req, { ignoreSearch: true });
    if (!resp) {
      try { resp = await fetch(req); } catch (err) { resp = null; }
      if (resp && resp.status === 200) cache.put(req, resp.clone()).catch(() => {});
    }
    if (!resp) return new Response('offline', { status: 503 });
    return withHeaders(resp);
  })());
});
