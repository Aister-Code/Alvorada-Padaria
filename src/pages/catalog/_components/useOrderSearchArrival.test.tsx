// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useOrderSearchArrival } from "./useOrderSearchArrival";
import { StrictMode, type PropsWithChildren } from "react";
import {
  halfGuidancePulseCss,
  halfPulseRgb,
  orderArrivalPulseRgb,
  orderSearchArrivalGuidanceMs,
} from "./halfGuidance";
const scheduler = vi.hoisted(() => ({
  calls: vi.fn(),
  cancel: vi.fn(),
  aligned: null as null | (() => void),
}));
vi.mock("./useOrderActionReveal", () => ({
  scheduleOrderActionReveal: (
    root: unknown,
    height: unknown,
    options: { onAligned?: () => void },
  ) => {
    scheduler.calls(root, height, options);
    scheduler.aligned = options.onAligned ?? null;
    return scheduler.cancel;
  },
}));
beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  scheduler.aligned = null;
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) =>
    window.setTimeout(() => callback(16), 16),
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) =>
    window.clearTimeout(id),
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("não pulsa antes da chegada e não repete em atualizações ou recolhimento", () => {
  const root = { current: document.createElement("article") };
  const hook = renderHook(
    ({ active }) => useOrderSearchArrival(root, active, "presencial:1"),
    { initialProps: { active: true } },
  );
  expect(hook.result.current).toBe(false);
  act(() => vi.advanceTimersByTime(16));
  act(() => scheduler.aligned?.());
  expect(hook.result.current).toBe(true);
  hook.rerender({ active: true });
  expect(scheduler.calls).toHaveBeenCalledOnce();
  act(() => vi.advanceTimersByTime(orderSearchArrivalGuidanceMs));
  expect(hook.result.current).toBe(false);
  hook.rerender({ active: false });
  expect(scheduler.cancel).toHaveBeenCalledOnce();
  hook.rerender({ active: true });
  expect(scheduler.calls).toHaveBeenCalledOnce();
});
it("não agenda vizinhos e cancela o efeito ao sair", () => {
  const root = { current: document.createElement("article") };
  const hook = renderHook(
    ({ active }) => useOrderSearchArrival(root, active, "presencial:1"),
    { initialProps: { active: false } },
  );
  expect(scheduler.calls).not.toHaveBeenCalled();
  hook.rerender({ active: true });
  act(() => vi.advanceTimersByTime(16));
  act(() => scheduler.aligned?.());
  hook.unmount();
  expect(scheduler.cancel).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});
it("preserva a chegada após a verificação dupla de efeitos do React", () => {
  const root = { current: document.createElement("article") };
  const hook = renderHook(
    () => useOrderSearchArrival(root, true, "presencial:1"),
    {
      wrapper: ({ children }: PropsWithChildren) => (
        <StrictMode>{children}</StrictMode>
      ),
    },
  );
  act(() => vi.advanceTimersByTime(16));
  expect(scheduler.calls).toHaveBeenCalledOnce();
  act(() => scheduler.aligned?.());
  expect(hook.result.current).toBe(true);
});
it("DEC495 usa dois pulsos laranja e preserva os tons e a animação das metades", () => {
  expect(halfGuidancePulseCss).toContain(orderArrivalPulseRgb.day);
  expect(halfGuidancePulseCss).toContain(orderArrivalPulseRgb.night);
  expect(halfPulseRgb).toEqual({
    flavor1: { day: "166, 83, 18", night: "224, 130, 74" },
    flavor2: { day: "98, 106, 73", night: "148, 161, 105" },
  });
  expect(halfGuidancePulseCss).toContain("@keyframes pizzaHalfGuidancePulse");
  expect(halfGuidancePulseCss).toContain("34%");
  expect(halfGuidancePulseCss).toContain("84%");
  expect(halfGuidancePulseCss).toContain("prefers-reduced-motion: reduce");
});
