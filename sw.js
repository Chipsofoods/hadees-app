const CACHE = 'hadees-v8';
const SHELL = ['./', 'index.html', 'style.css?v=7', 'app.js?v=7', 'masala.js?v=7', 'assistant.js?v=7', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
// each file is cached on its own, so one missing file (e.g. an icon) can never break the install
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => Promise.allSettled(SHELL.map(u => c.add(u)))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(ch => ch.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request).then(m => m || caches.match('index.html')))
  );
});
