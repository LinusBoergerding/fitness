// Service Worker: legt alle Dateien der App auf dem iPhone ab, damit sie ohne Internet startet.
//
// WICHTIG: Wenn du irgendeine Datei änderst, erhöhe hier die VERSION (1.0.0 -> 1.0.1).
// Nur dann merkt das iPhone, dass es etwas Neues gibt.
// Hier liegen nur Programmdateien. Deine Daten liegen in der IndexedDB und werden hier nie angefasst.
const VERSION = '1.0.0';

const VORSILBE = 'linus-fitness-';
const SPEICHER = VORSILBE + VERSION;
const DATEIEN = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'js/app.js', 'js/db.js', 'js/ui.js', 'js/format.js', 'js/diagramme.js', 'js/startdaten.js',
  'js/training.js', 'js/essen.js', 'js/koerper.js', 'js/laufen.js', 'js/einstellungen.js', 'js/backup.js',
  'fonts/barlow-condensed-latin-500-normal.woff2', 'fonts/barlow-condensed-latin-600-normal.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' holt die Dateien frisch vom Server statt aus dem Browser-Zwischenspeicher.
  e.waitUntil(caches.open(SPEICHER).then((c) => c.addAll(DATEIEN.map((d) => new Request(d, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(VORSILBE) && name !== SPEICHER) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(SPEICHER);
    const treffer = await cache.match(e.request, { ignoreSearch: true });
    if (treffer) return treffer;
    try {
      return await fetch(e.request);
    } catch (fehler) {
      if (e.request.mode === 'navigate') return cache.match('./');
      throw fehler;
    }
  })());
});

// Die App schickt diese Nachrichten (siehe js/app.js und js/einstellungen.js).
self.addEventListener('message', (e) => {
  if (e.data === 'aktualisieren') self.skipWaiting();
  if (e.data === 'version') e.ports[0].postMessage(VERSION);
});
