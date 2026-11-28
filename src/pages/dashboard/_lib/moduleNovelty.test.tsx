// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useModuleNovelty } from "./moduleNovelty";
import type { ModuleSnapshot } from "./navigationApi";
beforeEach(() => localStorage.clear());
afterEach(cleanup);
const snapshot = (revision = "1"): ModuleSnapshot => ({
  total: 1,
  limited: false,
  tokens: [{ key: "order:a", revision }],
});
describe("DEC432: novidade independente do total e da tarefa", () => {
  it("não pisca o histórico inicial; alterações com total estável permanecem novas até a ação", async () => {
    const { result, rerender } = renderHook(
      ({ data }) => useModuleNovelty("operador/unidade/pedidos", data),
      { initialProps: { data: snapshot() } },
    );
    await waitFor(() => expect(result.current.newCount).toBe(0));
    rerender({ data: snapshot("2") });
    expect(result.current.newCount).toBe(1);
    rerender({ data: snapshot("3") });
    expect(result.current.newCount).toBe(1);
    act(() => result.current.observe());
    expect(result.current.newCount).toBe(0);
    rerender({ data: snapshot("4") });
    expect(result.current.newCount).toBe(1);
  });
  it("mantém novidades após remontar, isola operadores e retira registros encerrados", async () => {
    const a = renderHook(
      ({ data }) => useModuleNovelty("A/matriz/agenda", data),
      { initialProps: { data: snapshot() } },
    );
    await waitFor(() => expect(localStorage.length).toBe(1));
    a.rerender({ data: snapshot("2") });
    expect(a.result.current.newCount).toBe(1);
    a.unmount();
    const b = renderHook(({ owner, data }) => useModuleNovelty(owner, data), {
      initialProps: { owner: "A/matriz/agenda", data: snapshot("2") },
    });
    expect(b.result.current.newCount).toBe(1);
    b.rerender({ owner: "B/matriz/agenda", data: snapshot("2") });
    await waitFor(() => expect(b.result.current.newCount).toBe(0));
    b.rerender({
      owner: "A/matriz/agenda",
      data: { total: 0, tokens: [], limited: false },
    });
    expect(b.result.current.newCount).toBe(0);
  });
  it("o clique não reconhece uma revisão que chega depois", async () => {
    const { result, rerender } = renderHook(
      ({ data }) => useModuleNovelty("concorrência", data),
      { initialProps: { data: snapshot() } },
    );
    await waitFor(() => expect(localStorage.length).toBe(1));
    rerender({ data: snapshot("2") });
    const previousClick = result.current.observe;
    rerender({ data: snapshot("3") });
    act(() => previousClick());
    expect(result.current.newCount).toBe(1);
  });
});
