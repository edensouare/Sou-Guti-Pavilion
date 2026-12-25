const scope = new URL(self.registration.scope);
const prefix = 'sou-guti-pavilion:' + scope.pathname + ':';
const cacheName = prefix + '__BUILD_ID__';
const precache = /* PRECACHE */ [];
const shell = new URL('index.html', scope).href;
const coreURLs = new Set(precache.map(path => new URL(path, scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    // Fetch this version as a unit. Older open tabs can keep using their own worker.
    await cache.addAll([...coreURLs].map(url => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== scope.origin ||
      !url.pathname.startsWith(scope.pathname) || request.headers.has('range')) return;
  const path = url.pathname.slice(scope.pathname.length);
  if (request.mode === 'navigate' && (path === '' || path === 'index.html')) {
    event.respondWith((async () => (await (await caches.open(cacheName)).match(shell)) || fetch(request))());
    return;
  }
  const core = coreURLs.has(url.href);
  // Keep only bundled exhibit assets. Uploads, API results and video streams pass through.
  const exhibitAsset = /^assets\/(images|compact|lod|garden|vault|cloister|rotunda|crimson)\/[^/]+\.(glb|ktx2|jpe?g|png|webp)$/i.test(path);
  if (!core && (!exhibitAsset || url.search)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const saved = await cache.match(request);
    if (saved) return saved;
    const response = await fetch(request);
    if (response.status === 200 && !response.redirected && !response.headers.get('content-type')?.includes('text/html')) {
      event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
    }
    return response;
  })());
});
