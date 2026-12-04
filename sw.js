// Eenvoudige service worker: maakt de app installeerbaar en laadt de schil ook bij slecht bereik.
const CACHE = 'verkoop-v60';
const SHELL = ['./', 'index.html', 'app.js', 'config.js', 'manifest.webmanifest', 'icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())) });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())) });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return; // database en foto's altijd live
  // Eerst netwerk, zonder browsercache (anders blijft een oude versie tot 10 min hangen), anders de opgeslagen versie
  e.respondWith(fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' })).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); return r }).catch(() => caches.match(e.request)));
});

self.addEventListener('notificationclick', e => { e.notification.close(); const u = e.notification.data?.url || './#accu'; e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => { const w = ws[0]; if (w) { w.navigate?.(u); return w.focus() } return clients.openWindow(u) })) });
