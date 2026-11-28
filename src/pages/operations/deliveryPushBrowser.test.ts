// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createOperationalSubscription,
  operationalWorker,
  pushDeviceId,
  savedPushVibration,
  supportsOperationalPush,
  vapidBytes,
} from "./deliveryPushBrowser";
beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
function supported() {
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("PushManager", class {});
  vi.stubGlobal("Notification", { permission: "granted" });
  const subscription = {
    toJSON: () => ({
      endpoint: "https://fcm.googleapis.com/example",
      keys: { p256dh: "key", auth: "auth" },
    }),
  };
  const register = vi.fn().mockResolvedValue({
    active: true,
    pushManager: {
      getSubscription: vi.fn().mockResolvedValue(null),
      subscribe: vi.fn().mockResolvedValue(subscription),
    },
  });
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: { register },
  });
  return register;
}
describe("DEC390: inscrição do aparelho", () => {
  it("guarda apenas identificador aleatório do aparelho e vibração optativa", () => {
    const id = pushDeviceId();
    expect(id).toMatch(/^[a-f0-9]{64}$/);
    expect(pushDeviceId()).toBe(id);
    expect(savedPushVibration()).toBe(true);
    localStorage.setItem("alvorada-push-vibration", "false");
    expect(savedPushVibration()).toBe(false);
    expect(localStorage.getItem("alvorada_operator_session")).toBeNull();
  });
  it("não registra worker em HTTP inseguro", async () => {
    const register = supported();
    vi.stubGlobal("isSecureContext", false);
    expect(supportsOperationalPush()).toBe(false);
    await expect(operationalWorker()).rejects.toThrow("push_unsupported");
    expect(register).not.toHaveBeenCalled();
  });
  it("negação não registra nem inscreve e permissão concedida usa worker operacional", async () => {
    const register = supported();
    await expect(
      createOperationalSubscription(Promise.resolve("denied"), "BAA"),
    ).rejects.toThrow("push_permission_denied");
    expect(register).not.toHaveBeenCalled();
    expect(
      await createOperationalSubscription(Promise.resolve("granted"), "BAA"),
    ).toEqual({
      endpoint: "https://fcm.googleapis.com/example",
      p256dh: "key",
      auth: "auth",
    });
    expect(register).toHaveBeenCalledWith("/operational-sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
    expect([...vapidBytes("BAA")]).toEqual([4, 0]);
  });
});
