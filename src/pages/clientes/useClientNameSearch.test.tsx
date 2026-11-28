// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ClientSummary } from "./clientRequests";
import type { Id } from "@/convex/_generated/dataModel";
import { useClientNameSearch } from "./useClientNameSearch";
const transport = vi.hoisted(() => ({
  direct: "CanLoadMore",
  similar: "CanLoadMore",
  calls: vi.fn(),
  load: vi.fn(),
}));
const row = (name: string, code: number): ClientSummary => ({
  _id: name as Id<"clientRegistrations">,
  unit: "matriz",
  kind: "presencial",
  name,
  code,
  phone: "69999990000",
  complete: true,
  ruralCustomer: false,
  version: 1,
});
vi.mock("convex/react", () => ({
  usePaginatedQuery: (_ref: unknown, args: { match?: string } | "skip") => {
    transport.calls(args);
    const phase = args === "skip" ? "skip" : (args.match ?? "direct");
    return {
      results:
        phase === "direct"
          ? [row("Water", 2)]
          : phase === "similar"
            ? [row("Aiter", 3), row("Walter", 4)]
            : phase === "other"
              ? [row("Aister", 5)]
              : [],
      status:
        phase === "direct"
          ? transport.direct
          : phase === "similar"
            ? transport.similar
            : "Exhausted",
      loadMore: transport.load,
    };
  },
}));
beforeEach(() => {
  transport.direct = "CanLoadMore";
  transport.similar = "CanLoadMore";
  vi.clearAllMocks();
});
afterEach(cleanup);
it("mantém a paginação e o texto digitado, esgotando as faixas na ordem de confiança", () => {
  const args = { credential: "test", unit: "matriz", search: " water " };
  const hook = renderHook(() => useClientNameSearch(args, 10));
  expect(hook.result.current.results.map((row) => row.name)).toEqual(["Water"]);
  hook.result.current.loadMore(10);
  expect(transport.load).toHaveBeenCalledWith(10);
  expect(transport.calls).toHaveBeenCalledWith({ ...args, match: "direct" });
  transport.direct = "Exhausted";
  hook.rerender();
  expect(hook.result.current.results.map((row) => row.name)).toEqual([
    "Water",
    "Walter",
    "Aiter",
  ]);
  expect(
    transport.calls.mock.calls.some(
      ([value]) => value !== "skip" && value.match === "other",
    ),
  ).toBe(false);
  transport.similar = "Exhausted";
  hook.rerender();
  expect(hook.result.current.results.map((row) => row.name)).toEqual([
    "Water",
    "Walter",
    "Aiter",
    "Aister",
  ]);
  expect(
    hook.result.current.rank(hook.result.current.results[3]),
  ).toBeGreaterThan(100);
});
it("números e pesquisa vazia conservam somente a consulta original", () => {
  const hook = renderHook(
    ({ search }) =>
      useClientNameSearch({ credential: "test", unit: "matriz", search }, 10),
    { initialProps: { search: "0002" } },
  );
  expect(transport.calls).toHaveBeenCalledWith({
    credential: "test",
    unit: "matriz",
    search: "0002",
  });
  expect(
    transport.calls.mock.calls.filter(([args]) => args !== "skip"),
  ).toHaveLength(1);
  transport.calls.mockClear();
  hook.rerender({ search: "" });
  expect(
    transport.calls.mock.calls.filter(([args]) => args !== "skip"),
  ).toHaveLength(1);
});
