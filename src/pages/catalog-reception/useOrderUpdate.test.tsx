// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { OrderUpdate } from "@/convex/catalog/trackingProgress";
import { useOrderUpdate, orderUpdateMessage } from "./useOrderUpdate";
const update: OrderUpdate = {
  key: "request:accepted",
  protocol: "#000001",
  timestamp: 100,
  kind: "accepted",
  sector: null,
};
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
describe("DEC-262: avisos reais sem marcar leitura", () => {
  it("carga inicial e reconsulta do mesmo fato não avisam; mudança expira mesmo com novo objeto", () => {
    vi.useFakeTimers();
    const { result, rerender } = renderHook(
      ({ latest }) => useOrderUpdate(latest),
      { initialProps: { latest: update as OrderUpdate | null | undefined } },
    );
    expect(result.current).toBeNull();
    rerender({ latest: { ...update } });
    expect(result.current).toBeNull();
    const ready: OrderUpdate = {
      ...update,
      key: "request:ready",
      timestamp: 200,
      kind: "ready",
    };
    rerender({ latest: ready });
    expect(orderUpdateMessage(result.current!)).toBe("Pedido #000001: pronto.");
    act(() => vi.advanceTimersByTime(4000));
    rerender({ latest: { ...ready } });
    act(() => vi.advanceTimersByTime(4000));
    expect(result.current).toBeNull();
  });
  it("zero confirmado permite avisar chegada; resposta antiga/carregamento não criam aviso", () => {
    const { result, rerender } = renderHook(
      ({ latest }) => useOrderUpdate(latest),
      { initialProps: { latest: undefined as OrderUpdate | null | undefined } },
    );
    rerender({ latest: null });
    expect(result.current).toBeNull();
    rerender({ latest: update });
    expect(result.current?.key).toBe(update.key);
    rerender({ latest: undefined });
    rerender({ latest: { ...update, key: "old", timestamp: 50 } });
    expect(result.current?.key).toBe(update.key);
  });
});
