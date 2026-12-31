/* Hors ligne : réseau d'abord pour rester à jour, cache sinon. */
const CACHE = 'dactylo-3';
const FILES = ['./', 'css/style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  ...['samples', 'ambiances', 'audio', 'store', 'machine', 'keyboard', 'fables', 'import', 'reader', 'main'].map(f => `js/${f}.js`),
  ...['special-elite', 'courier-prime', 'courier-prime-bold', 'cutive-mono', 'literata', 'literata-italic'].map(f => `fonts/${f}.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('dactylo-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
