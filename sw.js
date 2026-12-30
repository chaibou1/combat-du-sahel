// Cache hors-ligne : le jeu fonctionne sans réseau après la première visite.
const CACHE = 'combat-du-sahel-v3-phases';
const CORE = [
  './', 'index.html', 'css/style.css',
  'js/main.js', 'js/engine.js', 'js/data.js', 'js/audio.js',
  'js/vfx.js', 'js/specials.js', 'js/kinetic-text.js',
  'vendor/three.module.min.js', 'manifest.webmanifest',
  'js/core/clock.js', 'js/core/state-machine.js', 'js/core/input-buffer.js',
  'js/combat/moves.js', 'js/combat/hitboxes.js', 'js/combat/combo.js',
  'js/combat/damage.js', 'js/combat/characters.js',
  'js/animation/clips.js', 'js/animation/animator.js', 'js/animation/rig.js',
  'js/ai/brain.js', 'js/physics/movement.js', 'js/physics/collision.js',
  'js/render/camera.js'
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
