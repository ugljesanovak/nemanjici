// Service worker: чува целу игру у прегледачу да би радила и без интернета.
// Док има интернета, увек се учитава најновија верзија са сервера (и успут чува),
// а без интернета се користи сачувана копија.
'use strict';

importScripts('js/data.js');

const CACHE = 'nemanjici-v5';
const NETWORK_TIMEOUT_MS = 4000;

// Слике се читају из IMAGE_CREDITS, а карте из MAPS, па нова слика или карта не мора посебно да се дописује овде.
const APP_FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/data.js',
  'js/vremeplov.js',
  'js/tasks.js',
  'js/scores.js',
  'js/quiz.js',
  'js/bonus.js',
  'js/app.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png'
].concat(Object.keys(self.IMAGE_CREDITS).map((key) => `images/${key}.jpg`),
  Object.keys(self.MAPS).map((id) => `images/karte/${id}.svg`));

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('nemanjici-') && key !== CACHE)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function fromCache(request) {
  return caches.match(request, { ignoreSearch: true })
    .then((hit) => hit || (request.mode === 'navigate' ? caches.match('index.html') : undefined));
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  let saved;
  const network = fetch(request).then((response) => {
    if (response.ok) {
      const copy = response.clone();
      saved = caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  });
  event.waitUntil(network.then(() => saved, () => undefined));

  // Ако мрежа не одговори брзо (слаб сигнал), прикажи сачувану копију.
  event.respondWith(new Promise((resolve) => {
    const timer = setTimeout(() => {
      fromCache(request).then((hit) => { if (hit) resolve(hit); });
    }, NETWORK_TIMEOUT_MS);
    network.then(
      (response) => { clearTimeout(timer); resolve(response); },
      () => {
        clearTimeout(timer);
        fromCache(request).then((hit) => resolve(hit || Response.error()));
      }
    );
  }));
});
