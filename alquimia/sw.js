/* Service worker: guarda todos os arquivos para o jogo funcionar offline. */
var CACHE = 'elemental-god-v2';
var FILES = ['./', 'index.html', 'css/style.css', 'manifest.webmanifest', 'assets/icon.svg',
  'js/data/categories.js', 'js/data/era1.js', 'js/data/era2.js', 'js/data/era3.js', 'js/data/era4.js', 'js/data/era5.js', 'js/data/era6.js', 'js/data/era7.js', 'js/data/era8.js', 'js/data/extras.js',
  'js/core/db.js', 'js/core/engine.js', 'js/core/progression.js', 'js/core/achievements.js', 'js/core/missions.js', 'js/core/hints.js', 'js/core/challenges.js', 'js/core/save.js',
  'js/ui/util.js', 'js/ui/audio.js', 'js/ui/fx.js', 'js/ui/board.js', 'js/ui/inventory.js', 'js/ui/panels.js', 'js/ui/app.js'];
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).then(function (r) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r; })
    .catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
