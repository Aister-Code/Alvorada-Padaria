// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { customerContextCredentialStorageKey } from "./customerContextCredential";
import { useCustomerContext } from "./useCustomerContext";

const state = vi.hoisted(() => ({ clients: vi.fn(), load: vi.fn() }));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    constructor(url: string) {
      state.clients(url);
    }
    query = vi.fn();
    mutation = vi.fn();
  },
}));
vi.mock("./customerContextClient", () => ({
  CustomerContextClient: class {
    load = state.load;
    save = vi.fn();
    revoke = vi.fn();
  },
}));
beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: true,
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  window.localStorage.clear();
  Reflect.deleteProperty(navigator, "onLine");
});

describe("Customer context connection and credentials", () => {
  it("uses the page origin proxy for a local development backend, enabling the same credential on mobile", () => {
    vi.stubEnv("VITE_CONVEX_URL", "http://127.0.0.1:3210");
    vi.stubEnv("DEV", true);
    renderHook(() => useCustomerContext());
    expect(state.clients).toHaveBeenCalledWith(
      `${window.location.origin}/__convex`,
    );
  });

  it("preserves the configured HTTPS backend in production", () => {
    vi.stubEnv("VITE_CONVEX_URL", "https://example.convex.cloud");
    vi.stubEnv("DEV", false);
    renderHook(() => useCustomerContext());
    expect(state.clients).toHaveBeenCalledWith("https://example.convex.cloud");
  });

  it("publishes only recovered credentials and clears private access when another tab changes the context", async () => {
    vi.stubEnv("VITE_CONVEX_URL", "https://example.convex.cloud");
    const credential = "a".repeat(64);
    const snapshot = {
      contextId: "context",
      unit: "matriz",
      version: 1,
      contact: { name: "Ana", phone: "69999990000" },
      addresses: [],
      selectedAddressId: null,
      ruralCustomer: false,
    };
    window.localStorage.setItem(
      customerContextCredentialStorageKey,
      JSON.stringify({ version: 1, credential }),
    );
    state.load.mockResolvedValue(snapshot);
    const view = renderHook(() => useCustomerContext());
    expect(view.result.current.access).toBeNull();
    await act(async () => {
      await view.result.current.load();
    });
    expect(view.result.current.access?.credential).toBe(credential);
    await act(async () => {
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: customerContextCredentialStorageKey,
          newValue: null,
        }),
      );
    });
    expect(view.result.current.access).toBeNull();
    expect(view.result.current.hasContext).toBe(false);
  });
});
