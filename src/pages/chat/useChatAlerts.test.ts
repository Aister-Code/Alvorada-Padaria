// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { createNativeChatFeedback, useChatAlerts } from "./useChatAlerts";
const state = vi.hoisted(() => ({
  data: undefined as unknown,
  queries: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    state.queries(getFunctionName(ref), args);
    return args === "skip" ? undefined : state.data;
  },
}));
const scope = {
  audience: "operator" as const,
  credential: "a".repeat(64),
  unit: "matriz",
};
const arrival = (seq: number, threadId = "thread") => ({
  threadId,
  target: { kind: "help" },
  name: "Ana",
  status: "pending",
  pending: true,
  lastIncomingSeq: seq,
  lastReadSeq: 0,
  unreadCount: seq,
  preview: "Olá",
  at: seq,
});
const context = (arrivals: unknown[] = []) => ({
  available: true,
  unreadCount: arrivals.length,
  arrivals,
  orders: [],
});
beforeEach(() => {
  state.data = undefined;
  state.queries.mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, "AudioContext");
  Reflect.deleteProperty(navigator, "vibrate");
  Reflect.deleteProperty(document, "visibilityState");
});
describe("DEC-338 arrival sequences", () => {
  it("keeps first-load pending data without old sounds, then signals only a newer incoming sequence", () => {
    const onArrival = vi.fn();
    const view = renderHook(() => useChatAlerts(scope, onArrival));
    state.data = context([arrival(3)]);
    view.rerender();
    expect(view.result.current?.arrivals).toHaveLength(1);
    expect(onArrival).not.toHaveBeenCalled();
    state.data = context([arrival(4)]);
    view.rerender();
    expect(onArrival).toHaveBeenCalledTimes(1);
    expect(onArrival.mock.calls[0][0][0].lastIncomingSeq).toBe(4);
    view.rerender();
    state.data = context([
      {
        ...arrival(4),
        lastReadSeq: 4,
        unreadCount: 0,
        pending: true,
        status: "active",
      },
    ]);
    view.rerender();
    expect(onArrival).toHaveBeenCalledTimes(1);
  });
  it("an initially empty inbox recognizes a new thread without marking it read or done", () => {
    const onArrival = vi.fn();
    state.data = context();
    const view = renderHook(() => useChatAlerts(scope, onArrival));
    state.data = context([arrival(1)]);
    view.rerender();
    expect(onArrival).toHaveBeenCalledOnce();
    expect(
      state.queries.mock.calls.every(
        ([name]) => name === "chat/native:context",
      ),
    ).toBe(true);
  });
  it("scope changes and permission restoration reset the silent baseline", () => {
    const onArrival = vi.fn();
    state.data = context([arrival(1)]);
    const view = renderHook(
      ({ unit }) => useChatAlerts({ ...scope, unit }, onArrival),
      { initialProps: { unit: "matriz" } },
    );
    state.data = context([arrival(5, "other")]);
    view.rerender({ unit: "filial" });
    expect(onArrival).not.toHaveBeenCalled();
    state.data = { ...context(), available: false };
    view.rerender({ unit: "filial" });
    state.data = context([arrival(7, "other")]);
    view.rerender({ unit: "filial" });
    expect(onArrival).not.toHaveBeenCalled();
    state.data = context([arrival(8, "other")]);
    view.rerender({ unit: "filial" });
    expect(onArrival).toHaveBeenCalledOnce();
  });
  it("does not query a missing session", () => {
    renderHook(() => useChatAlerts(null));
    expect(state.queries).toHaveBeenCalledWith("chat/native:context", "skip");
  });
});
describe("DEC-338 optional foreground feedback", () => {
  it("waits for a gesture, feature-detects vibration, throttles bursts and releases sound resources", () => {
    const oscillator = {
      frequency: { setValueAtTime: vi.fn() },
      connect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      disconnect: vi.fn(),
      onended: null,
    };
    const gain = {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: vi.fn(),
      disconnect: vi.fn(),
    };
    const audio = {
      state: "running",
      currentTime: 1,
      destination: {},
      resume: vi.fn().mockResolvedValue(undefined),
      close: vi.fn().mockResolvedValue(undefined),
      createOscillator: vi.fn(() => oscillator),
      createGain: vi.fn(() => gain),
    };
    const constructor = vi.fn(function () {
      return audio;
    });
    const vibrate = vi.fn();
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      value: constructor,
    });
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: vibrate,
    });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    vi.spyOn(Date, "now").mockReturnValue(1000);
    const feedback = createNativeChatFeedback();
    feedback.notify();
    expect(constructor).not.toHaveBeenCalled();
    expect(vibrate).not.toHaveBeenCalled();
    feedback.activate();
    feedback.notify();
    feedback.notify();
    expect(constructor).toHaveBeenCalledOnce();
    expect(vibrate).toHaveBeenCalledOnce();
    expect(oscillator.start).toHaveBeenCalledOnce();
    feedback.dispose();
    feedback.notify();
    expect(audio.close).toHaveBeenCalledOnce();
    expect(vibrate).toHaveBeenCalledOnce();
  });
  it("unsupported audio/vibration and a hidden page do not block the application", () => {
    Object.defineProperty(window, "AudioContext", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: vibrate,
    });
    const feedback = createNativeChatFeedback();
    expect(() => {
      feedback.activate();
      feedback.notify();
      feedback.dispose();
    }).not.toThrow();
    expect(vibrate).not.toHaveBeenCalled();
  });
});
