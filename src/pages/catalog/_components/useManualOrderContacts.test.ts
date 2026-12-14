// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { useManualOrderContacts } from "./useManualOrderContacts";
const state = vi.hoisted(() => ({ data: undefined as unknown, read: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    state.read(getFunctionName(ref), args);
    return args === "skip" ? undefined : state.data;
  },
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("DEC-338 native compatibility counters", () => {
  it("retains queue placements only for actual native pending/active threads", () => {
    state.data = {
      available: true,
      orders: [
        {
          threadId: "one",
          orderKey: "catalog:one",
          status: "pending",
          deliveryQueue: "received",
        },
        {
          threadId: "two",
          orderKey: "catalog:two",
          status: "active",
          deliveryQueue: "accepted",
        },
        {
          threadId: "three",
          orderKey: "catalog:three",
          status: "done",
          deliveryQueue: "accepted",
        },
      ],
    };
    const { result } = renderHook(() =>
      useManualOrderContacts({ credential: "a".repeat(64), unit: "matriz" }),
    );
    expect(result.current?.orders).toHaveLength(2);
    expect(result.current?.orders.map((entry) => entry.deliveryQueue)).toEqual([
      "received",
      "accepted",
    ]);
    expect(state.read).toHaveBeenCalledWith("chat/native:context", {
      scope: {
        audience: "operator",
        credential: "a".repeat(64),
        unit: "matriz",
      },
    });
    expect(
      state.read.mock.calls.some(([name]) =>
        name.includes("manualOrderContacts"),
      ),
    ).toBe(false);
  });
  it("revocation and absent scope return no stale queue counter", () => {
    state.data = { available: false, orders: [] };
    const view = renderHook(({ scope }) => useManualOrderContacts(scope), {
      initialProps: {
        scope: { credential: "a".repeat(64), unit: "matriz" } as {
          credential: string;
          unit: string;
        } | null,
      },
    });
    expect(view.result.current).toBeUndefined();
    view.rerender({ scope: null });
    expect(view.result.current).toBeUndefined();
    expect(state.read).toHaveBeenLastCalledWith("chat/native:context", "skip");
  });
});
