// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OrderSearchVisibilityContext } from "@/pages/operations/OrderSearchContext";
import {
  useOperationalQueueNotices,
  useQueueRowsViewed,
  type QueueNoticeScope,
} from "./useOperationalQueueNotices";

const mocks = vi.hoisted(() => ({
  query: vi.fn(),
  mutation: vi.fn(),
  urls: [] as string[],
}));
vi.mock("convex/react", () => ({
  useConvex: () => ({ url: "http://192.168.1.43:5173/__convex" }),
  useQuery: mocks.query,
}));
vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    constructor(url: string) {
      mocks.urls.push(url);
    }
    mutation = mocks.mutation;
  },
}));
const scope: QueueNoticeScope = {
  credential: "a".repeat(64),
  unit: "matriz",
  context: "dispatch",
  mode: "delivery",
};
const token = { key: "order:pdv:ficticio", revision: "b".repeat(64) };
beforeEach(() => {
  mocks.query.mockReset();
  mocks.mutation.mockReset().mockResolvedValue({ marked: 1 });
  mocks.urls.length = 0;
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: "visible",
  });
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: true,
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("DEC331: consulta e recibos das páginas efetivamente consultadas", () => {
  it("DEC490 não reconhece linhas ocultas pela pesquisa; reconhece quando a origem volta a ficar visível", async () => {
    const view = renderHook(
      () => useQueueRowsViewed(scope, "assigned", [token]),
      {
        wrapper: ({ children }) => (
          <OrderSearchVisibilityContext.Provider value={false}>
            {children}
          </OrderSearchVisibilityContext.Provider>
        ),
      },
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(mocks.mutation).not.toHaveBeenCalled();
    view.unmount();
    renderHook(() => useQueueRowsViewed(scope, "assigned", [token]));
    await waitFor(() => expect(mocks.mutation).toHaveBeenCalledOnce());
  });
  it("usa assinatura do servidor por credencial/unidade e não grava ao consultar o seletor", () => {
    const data = {
      queues: [{ value: "assigned", count: 2, unread: true, available: true }],
    };
    mocks.query.mockReturnValue(data);
    const result = renderHook(() => useOperationalQueueNotices(scope));
    expect(result.result.current.data).toBe(data);
    expect(getFunctionName(mocks.query.mock.calls[0][0])).toBe(
      "operations/queueNotices:snapshot",
    );
    expect(mocks.query.mock.calls[0][1]).toEqual(scope);
    expect(mocks.mutation).not.toHaveBeenCalled();
  });

  it("confirma somente os tokens renderizados pela URL canônica LAN do provider", async () => {
    const { rerender } = renderHook(
      ({ rows }) => useQueueRowsViewed(scope, "assigned", rows),
      { initialProps: { rows: [token, undefined] } },
    );
    await waitFor(() => expect(mocks.mutation).toHaveBeenCalledTimes(1));
    expect(mocks.urls).toEqual(["http://192.168.1.43:5173/__convex"]);
    expect(getFunctionName(mocks.mutation.mock.calls[0][0])).toBe(
      "operations/queueNotices:markViewed",
    );
    expect(mocks.mutation.mock.calls[0][1]).toEqual({
      ...scope,
      queue: "assigned",
      observed: [token],
    });
    rerender({ rows: [{ ...token, revision: "c".repeat(64) }] });
    await waitFor(() => expect(mocks.mutation).toHaveBeenCalledTimes(2));
    expect(mocks.mutation.mock.calls[1][1].observed).toEqual([
      { ...token, revision: "c".repeat(64) },
    ]);
  });

  it("não marca sem sessão, sem página ou em arquivo de consultas", () => {
    renderHook(() => {
      useOperationalQueueNotices(null);
      useQueueRowsViewed(null, "assigned", [token]);
      useQueueRowsViewed(scope, "assigned", undefined);
      useQueueRowsViewed(scope, "assigned", [token], false);
      useQueueRowsViewed(scope, "finalized", [token]);
      useQueueRowsViewed(scope, "history", [token]);
    });
    expect(mocks.query.mock.calls[0][1]).toBe("skip");
    expect(mocks.mutation).not.toHaveBeenCalled();
  });

  it("espera a aba ficar visível ou a conexão voltar sem gravar leituras em segundo plano", async () => {
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "hidden",
    });
    const { unmount } = renderHook(() =>
      useQueueRowsViewed(scope, "assigned", [token]),
    );
    expect(mocks.mutation).not.toHaveBeenCalled();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    });
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(mocks.mutation).not.toHaveBeenCalled();
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: true,
    });
    act(() => window.dispatchEvent(new Event("online")));
    await waitFor(() => expect(mocks.mutation).toHaveBeenCalledTimes(1));
    unmount();
    act(() => window.dispatchEvent(new Event("online")));
    expect(mocks.mutation).toHaveBeenCalledTimes(1);
  });

  it("falha HTTP não apaga novidades e cancela tentativas após sair da fila", async () => {
    vi.useFakeTimers();
    mocks.mutation.mockRejectedValue(new Error("offline"));
    const { unmount } = renderHook(() =>
      useQueueRowsViewed(scope, "assigned", [token]),
    );
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(mocks.mutation).toHaveBeenCalledTimes(1);
    unmount();
    await act(async () => {
      vi.advanceTimersByTime(5000);
    });
    expect(mocks.mutation).toHaveBeenCalledTimes(1);
  });
});
