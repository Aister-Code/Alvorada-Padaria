self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

// Keep catalog, prices and customer state network-owned. The service worker is
// intentionally pass-through so installation never introduces stale data.
self.addEventListener("fetch", () => {});
