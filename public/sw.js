/* Lets Papyr open without a connection. Pages always come from the network when there is one, so updates are never held back. */
const CACHE = 'papyr-1';
// Their names change whenever their contents do, so a kept copy is always right.
const lasting = (url) => url.origin === location.origin && (url.pathname.startsWith('/_expo/static/') || url.pathname.startsWith('/assets/'));

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// The page lists what it loaded. Anything missing is fetched, and code from earlier versions is let go.
self.addEventListener('message', (event) => {
  if (!Array.isArray(event.data)) return;
  const wanted = event.data.filter((name) => lasting(new URL(name)));
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(['/', ...wanted].map(async (name) => (await cache.match(name)) || cache.add(name).catch(() => {})));
      const code = (name) => new URL(name).pathname.startsWith('/_expo/static/js/');
      if (!wanted.some(code)) return;
      for (const { url } of await cache.keys()) if (code(url) && !wanted.includes(url)) await cache.delete(url);
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const answer = await fetch(request);
          if (url.pathname === '/' && answer.ok) {
            const copy = answer.clone();
            event.waitUntil(caches.open(CACHE).then((cache) => cache.put('/', copy)));
          }
          return answer;
        } catch (error) {
          // Every screen starts from the front one, which is the only page kept.
          const kept = await caches.match('/');
          if (!kept) throw error;
          return url.pathname === '/' ? kept : Response.redirect('/');
        }
      })(),
    );
    return;
  }

  // Safari asks for sound in pieces, which can't be kept.
  if (!lasting(url) || request.headers.has('range')) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const kept = await cache.match(request);
      if (kept) return kept;
      const answer = await fetch(request);
      if (answer.status === 200) event.waitUntil(cache.put(request, answer.clone()));
      return answer;
    })(),
  );
});
