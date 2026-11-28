export const pushDeviceStorageKey = "alvorada-push-device";
export const pushVibrationStorageKey = "alvorada-push-vibration";
export function existingPushDeviceId() {
  try {
    const id = localStorage.getItem(pushDeviceStorageKey);
    return id && /^[a-f0-9]{64}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
export function pushDeviceId() {
  try {
    const saved = localStorage.getItem(pushDeviceStorageKey);
    if (saved && /^[a-f0-9]{64}$/.test(saved)) return saved;
    const id = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    localStorage.setItem(pushDeviceStorageKey, id);
    return id;
  } catch {
    return null;
  }
}
export function supportsOperationalPush() {
  return (
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}
export async function operationalWorker() {
  if (!supportsOperationalPush()) throw new Error("push_unsupported");
  return navigator.serviceWorker.register("/operational-sw.js", {
    scope: "/",
    updateViaCache: "none",
  });
}
export function vapidBytes(key: string) {
  const raw = atob(
    key.replace(/-/g, "+").replace(/_/g, "/") +
      "=".repeat((4 - (key.length % 4)) % 4),
  );
  return Uint8Array.from(raw, (character) => character.charCodeAt(0));
}
export async function createOperationalSubscription(
  permission: Promise<NotificationPermission>,
  key: string,
) {
  if ((await permission) !== "granted")
    throw new Error("push_permission_denied");
  const registration = await operationalWorker();
  // register() may return before activation; ready resolves for the current scope.
  const ready = registration.active
    ? registration
    : await navigator.serviceWorker.ready;
  const subscription =
    (await ready.pushManager.getSubscription()) ??
    (await ready.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: vapidBytes(key),
    }));
  const value = subscription.toJSON();
  if (!value.endpoint || !value.keys?.p256dh || !value.keys?.auth)
    throw new Error("push_invalid_subscription");
  return {
    endpoint: value.endpoint,
    p256dh: value.keys.p256dh,
    auth: value.keys.auth,
  };
}
export function savedPushVibration() {
  try {
    return localStorage.getItem(pushVibrationStorageKey) !== "false";
  } catch {
    return true;
  }
}
