// Cache hors-ligne : le jeu fonctionne sans réseau après la première visite.
const CACHE = 'combat-du-sahel-v2';
const CORE = [
  './', 'index.html', 'css/style.css',
  'js/main.js', 'js/engine.js', 'js/data.js', 'js/audio.js',
  'js/vfx.js', 'js/specials.js', 'js/kinetic-text.js',
  'vendor/three.module.min.js', 'manifest.webmanifest'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
