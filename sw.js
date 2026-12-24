const C = 'noneang-v71';
const SHELL = ['./', 'index.html', 'app.js', 'data.js', 'fooddb.js', 'kann.js', 'prices.js', 'supabase.js', 'cloud.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'w/today-girl.webp', 'w/girl-santa.webp', 'w/girl-deer.webp'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(C).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  if (e.request.url.includes('supabase.co')) return;
  if (e.request.url.endsWith('config.js')) { e.respondWith(fetch(e.request).then((res) => { const cp = res.clone(); caches.open(C).then((c) => c.put(e.request, cp)); return res; }).catch(() => caches.match(e.request))); return; }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok && (e.request.url.startsWith(self.location.origin) || e.request.url.includes('fonts.g'))) { const cp = res.clone(); caches.open(C).then((c) => c.put(e.request, cp)); }
    return res;
  }).catch(() => hit)));
});
