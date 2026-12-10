/* KUMITE '88 — sw.js : offline cache with versioning. Bump VERSION on every release. */
const VERSION = '2.0.0';
const CACHE = 'kumite88-' + VERSION;
const ASSETS = [
  './', './index.html', './style.css', './manifest.json',
  './lang.js', './storage.js', './sprites.js', './paint.js', './physics.js', './combat.js', './fighters.js', './ai.js', './match.js',
  './renderer.js', './arenas.js', './stage.js', './pottery.js', './art.js', './audio.js', './controls.js', './ui.js', './game.js',
  './icon-192.png', './icon-512.png', './apple-touch-icon.png', './art-fighters.webp', './art-arenas.webp'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('kumite88-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(caches.match('./index.html').then(r => r || fetch(req)).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  })));
});
