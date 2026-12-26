// Network first and past the browser's own cache, so updates show at once; the saved copy only opens the app offline.
const CACHE = 'sendable';
const SHELL = ['./', 'app', 'style.css', 'app.js', 'landing.js', 'boldness.js', 'ai.js', 'motion.js', 'manifest.webmanifest', 'icons/icon.svg',
  'fonts/m-plus-rounded-1c-500-latin.woff2', 'fonts/m-plus-rounded-1c-800-latin.woff2'];

self.addEventListener('install', (event) => event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: 'no-cache' });
      if (response.ok) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then((c) => c.put(request, copy)));
      }
      return response;
    } catch {
      return (await caches.match(request, { ignoreSearch: true })) ?? Response.error();
    }
  })());
});
