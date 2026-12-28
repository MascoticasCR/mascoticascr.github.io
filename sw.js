// Service worker de Mascoticas: permite instalar la app y abrirla sin conexión.
// Estrategia: primero la red (para ver siempre lo último) y, si no hay, la copia guardada.
const CACHE = 'mascoticas-v4';
const SHELL = ['./', 'index.html', 'css/styles.css', 'js/app.js', 'js/config.js', 'js/db.js', 'js/seed.js', 'js/util.js', 'js/ui.js', 'js/state.js', 'js/deck.js', 'js/photos.js', 'js/views-home.js', 'js/views-adopt.js', 'js/views-lost.js', 'js/views-account.js', 'js/match.js', 'js/views-match.js', 'js/share-img.js', 'vendor/qrcode.js', 'fonts/bricolage-grotesque-latin-wght-normal.woff2', 'fonts/nunito-latin-wght-normal.woff2', 'icons/icon.svg', 'icons/icon-192.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase y mapas van directo a la red
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then((hit) => hit || caches.match('index.html')))
  );
});
