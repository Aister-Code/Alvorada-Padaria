// Operational push only. Never cache orders, sessions or customer information.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));
self.addEventListener("push", event => {
  let value;
  try { value = event.data?.json(); } catch { return; }
  if (!value || value.type !== "alvorada-delivery" || !Number.isFinite(value.expiresAt) || value.expiresAt < Date.now() ||
    typeof value.path !== "string" || !/^\/entregas\/aviso\/[a-z0-9]{16,128}$/.test(value.path)) return;
  const options = {
    body: typeof value.body === "string" ? value.body.slice(0, 140) : "Há uma atualização de entrega no sistema.",
    icon: "/icons/alvorada-pwa-192.png", badge: "/icons/alvorada-pwa-192.png",
    tag: typeof value.tag === "string" ? value.tag.slice(0, 160) : "alvorada-delivery",
    data: { path: value.path }, silent: false, vibrate: value.vibration === false ? [] : [200, 100, 200],
  };
  event.waitUntil(self.registration.showNotification("Alvorada · Delivery", options));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const path = event.notification.data?.path;
  if (event.notification.data?.kind === "authorization" && path === "/") {
    // Opening the authenticated app never approves or acknowledges a request.
    event.waitUntil(self.clients.openWindow(new URL("/", self.location.origin).href));
    return;
  }
  if (typeof path !== "string" || !/^\/entregas\/aviso\/[a-z0-9]{16,128}$/.test(path)) return;
  // No receipt/departure mutation is performed from a lock-screen notification.
  event.waitUntil(self.clients.openWindow(new URL(path, self.location.origin).href));
});
