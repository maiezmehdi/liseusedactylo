/* Hors ligne. Réseau d'abord pour rester à jour ; si la connexion est absente ou trop lente, on sert la copie gardée. */
const CACHE = 'dactylo-7', PATIENCE = 3000;
const FILES = ['./', 'css/style.css', 'manifest.webmanifest', ...['icon-180', 'icon-192', 'icon-512', 'maskable-512'].map(f => `icons/${f}.png`),
  ...['samples', 'ambiances', 'audio', 'store', 'machine', 'keyboard', 'fables', 'import', 'voix', 'voix-worker', 'scene3d', 'ort/ort.wasm.min', 'reader', 'main'].map(f => `js/${f}.js`),
  'js/ort/ort-wasm-simd-threaded.mjs',
  ...['special-elite', 'courier-prime', 'courier-prime-bold', 'cutive-mono', 'literata', 'literata-italic'].map(f => `fonts/${f}.woff2`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('dactylo-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, page = r.mode === 'navigate';
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const saved = () => caches.match(page ? './' : r, { ignoreSearch: true });
  const net = fetch(r).then(res => {
    if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(CACHE).then(x => x.put(page ? './' : r, c))); }
    return res;
  });
  e.respondWith((async () => {
    const late = new Promise(ok => setTimeout(ok, PATIENCE)).then(saved).then(s => s || net);
    try { const res = await Promise.race([net, late]); return res.ok ? res : (await saved()) || res; }
    catch (x) { return (await saved()) || Response.error(); }
  })());
});
