'use strict';

const cachePrefix = 'atk-checker-';
const cacheName = `${cachePrefix}v3`;
const files = [
  './', './index.html', './style.css', './app.js', './manifest.json',
  './assets/wylder.png', './assets/duchess.png', './assets/icon.png', './assets/icon-192.png',
  './assets/icon-32.png', './assets/icon-180.png', './assets/icon-maskable.png',
  './assets/red-hal.png', './assets/blue-hal.png',
  './assets/invader-1.png', './assets/invader-2.png', './assets/invader-3.png', './assets/invader-4.png',
];
const urls = new Set(files.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files.map(file => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !urls.has(request.url)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(request)) ?? fetch(request);
  })());
});
