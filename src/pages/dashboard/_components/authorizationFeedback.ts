import { savedPushVibration } from "@/pages/operations/deliveryPushBrowser";

const preferenceKey = "alvorada-authorization-alerts";
export function authorizationPreferences() {
  try {
    const value = JSON.parse(localStorage.getItem(preferenceKey) ?? "null");
    return {
      vibration:
        typeof value?.vibration === "boolean"
          ? value.vibration
          : savedPushVibration(),
      system: value?.system !== false,
    };
  } catch {
    return { vibration: true, system: true };
  }
}
export function saveAuthorizationPreferences(value: {
  vibration: boolean;
  system: boolean;
}) {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(value));
  } catch {
    /* feedback remains optional */
  }
}

/** Native notifications own sound: never synthesize a tone that bypasses phone settings. */
export function createAuthorizationFeedback(onOpen: (key: string) => void) {
  try {
    // Refresh an existing worker's click handler; never register or ask permission on entry.
    void navigator.serviceWorker
      ?.getRegistration("/")
      .then((registration) => registration?.update?.())
      .catch(() => {});
  } catch {
    /* Native feedback is optional. */
  }
  let disposed = false,
    activated = navigator.userActivation?.hasBeenActive ?? false,
    lastPulse = -Infinity;
  const notifications = new Map<string, Notification>();
  const tags = new Set<string>();
  let activeKeys: Set<string> | null = null;
  const prefix = `alvorada-authorization:${crypto.randomUUID()}:`;
  async function closeTags(active: Set<string>) {
    for (const [key, notification] of notifications)
      if (!active.has(key)) {
        notification.close();
        notifications.delete(key);
      }
    try {
      const registration = await navigator.serviceWorker?.getRegistration("/");
      if (!registration?.getNotifications) return;
      const current = await registration.getNotifications();
      for (const notification of current) {
        if (!tags.has(notification.tag)) continue;
        const key = notification.tag.slice(prefix.length);
        if (disposed || !(activeKeys ?? active).has(key)) notification.close();
      }
    } catch {
      /* the in-app queue remains the source */
    }
  }
  return {
    activate() {
      activated = true;
    },
    async notify(key: string) {
      if (disposed || !activated || Date.now() - lastPulse < 700) return;
      lastPulse = Date.now();
      const preference = authorizationPreferences();
      const tag = prefix + key;
      if (
        preference.system &&
        "Notification" in window &&
        Notification.permission === "granted"
      ) {
        const options: NotificationOptions = {
          body: "Uma solicitação aguarda sua autorização. Abra o sistema para analisar.",
          tag,
          icon: "/icons/alvorada-pwa-192.png",
          data: { kind: "authorization", path: "/" },
          // Omit silent: the phone owns sound/silent/DND configuration.
          vibrate: preference.vibration ? [200, 100, 200] : [],
        } as NotificationOptions;
        try {
          const registration =
            await navigator.serviceWorker?.getRegistration("/");
          if (disposed || (activeKeys && !activeKeys.has(key))) return;
          if (registration?.showNotification) {
            tags.add(tag);
            await registration.showNotification(
              "Alvorada · Autorização",
              options,
            );
            if (disposed || (activeKeys && !activeKeys.has(key)))
              await closeTags(activeKeys ?? new Set());
            return;
          }
          const notification = new Notification(
            "Alvorada · Autorização",
            options,
          );
          notifications.set(key, notification);
          notification.onclick = () => {
            if (!disposed) {
              window.focus();
              onOpen(key);
            }
            notification.close();
          };
          return;
        } catch {
          /* mobile restrictions fall back to tactile and visual feedback */
        }
      }
      if (
        !disposed &&
        preference.vibration &&
        document.visibilityState === "visible"
      ) {
        try {
          navigator.vibrate?.([200, 100, 200]);
        } catch {
          /* unsupported is non-blocking */
        }
      }
    },
    reconcile(keys: string[]) {
      activeKeys = new Set(keys);
      void closeTags(activeKeys);
    },
    dispose() {
      disposed = true;
      activated = false;
      void closeTags(new Set());
    },
  };
}
