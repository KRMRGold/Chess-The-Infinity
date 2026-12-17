"use strict";

const cachePrefix = "chess-infinity-" + self.registration.scope + "-";
const cacheName = cachePrefix + "v1.56.2";
const appUrl = new URL("index.html", self.registration.scope).href;
const offlineFiles = [
  "index.html",
  "favicon.svg",
  "tree-utils.js",
  "pgn-import.js",
  "vendor/chess.js",
  "vendor/pgn-parser.js",
  "vendor/lozza.js"
];
const assetUrls = new Set(offlineFiles.map(file => new URL(file, self.registration.scope).href));

self.addEventListener("install", event => {
  // Activate immediately: without skipWaiting, a cache-first worker keeps
  // serving the previous version until every tab closes, and pages can end
  // up mixing a new index with old cached scripts.
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(offlineFiles.map(file => new Request(new URL(file, self.registration.scope), {cache:"reload"})))
  ).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const oldCaches = (await caches.keys()).filter(key => key.startsWith(cachePrefix) && key !== cacheName);
    await Promise.all(oldCaches.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const isApp = event.request.mode === "navigate" &&
    (url.href.split(/[?#]/, 1)[0] === appUrl || url.href.split(/[?#]/, 1)[0] === self.registration.scope);
  if (!isApp && !assetUrls.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(isApp ? appUrl : event.request) || fetch(event.request);
  })());
});
