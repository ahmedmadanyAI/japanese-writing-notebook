/* Service worker: keeps a complete copy of the app on the device so it works offline.
 * VERSION and FILES are written by `npm run build:sw`; do not edit them by hand. */
'use strict';
const VERSION = '61665852ae32';
const FILES = [
  './',
  'data/audio.json',
  'data/content.json',
  'data/strokes.json',
  'fonts/klee-one-400.woff2',
  'fonts/klee-one-600.woff2',
  'fonts/nunito.woff2',
  'icons/apple-touch-icon.png',
  'icons/favicon-64.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'index.html',
  'manifest.webmanifest',
  'src/app.js',
  'src/core/content.js',
  'src/core/grader.js',
  'src/core/progress.js',
  'src/core/session.js',
  'src/core/srs.js',
  'src/core/storage.js',
  'src/data.js',
  'src/main.js',
  'src/screens/chart.js',
  'src/screens/home.js',
  'src/screens/practice.js',
  'src/screens/progress.js',
  'src/screens/session.js',
  'src/screens/settings.js',
  'src/strings.js',
  'src/ui/audio.js',
  'src/ui/dom.js',
  'src/ui/icons.js',
  'src/ui/mic.js',
  'src/ui/pad.js',
  'src/ui/strokeOrder.js',
  'src/ui/widgets.js',
  'styles/app.css'
];
const CACHE = 'kaki-' + VERSION;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (cache) {
    return Promise.all(FILES.map(function (f) {
      return fetch(new Request(f, { cache: 'reload' })).then(function (res) {
        if (!res.ok) throw new Error(f + ': ' + res.status);
        return cache.put(f, res);
      });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('kaki-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope);
  let path = url.pathname.indexOf(scope.pathname) === 0 ? url.pathname.slice(scope.pathname.length) : url.pathname;
  if (req.mode === 'navigate' || path === '') path = 'index.html';
  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(path).then(function (hit) {
      if (hit) return hit;
      return fetch(req).catch(function () {
        return req.mode === 'navigate' ? cache.match('index.html') : Response.error();
      });
    });
  }));
});
