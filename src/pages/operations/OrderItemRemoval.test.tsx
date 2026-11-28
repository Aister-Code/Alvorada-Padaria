// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OrderItemRemoval } from "./OrderItemRemoval";
const state = vi.hoisted(() => ({ write: vi.fn() }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: state.write }),
  clientRequestId: () => "f".repeat(64),
}));
vi.mock("./OrderChanges", () => ({
  OrderChangeEditor: ({
    removeItemKey,
    initialAction,
  }: {
    removeItemKey: string;
    initialAction: string;
  }) => (
    <p>
      Editor {initialAction} · {removeItemKey}
    </p>
  ),
}));
vi.mock("../catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar painel" onClick={onClose}>
      ×
    </button>
  ),
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
}));
const scope = {
    credential: "c".repeat(64),
    unit: "matriz" as const,
    mode: "atendimento" as const,
  },
  order = { kind: "presencial" as const, pedidoId: "fixture" as never };
function data(count = 2, granted = true) {
  return {
    canRemoveItems: granted,
    canRemoveDirect: true,
    cancelled: false,
    fingerprint: "snapshot",
    items: Array.from({ length: count }, (_, i) => ({
      key: String(i),
      name: `Produto ${i + 1}`,
      quantity: 1,
      unitCents: 1000,
      note: "Sem cebola",
    })),
  } as unknown as Parameters<typeof OrderItemRemoval>[0]["data"];
}
beforeEach(() => {
  vi.clearAllMocks();
  state.write.mockResolvedValue({ state: "approved" });
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(cleanup);
it.each([false, true])(
  "exclusão confirmada guarda itens/observações e impede duplo clique, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    let finish!: (value: unknown) => void;
    state.write.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const close = vi.fn();
    render(
      <OrderItemRemoval
        scope={scope}
        order={order}
        data={data()}
        itemKey="0"
        onClose={close}
      />,
    );
    const button = screen.getByRole("button", { name: "Confirmar exclusão" });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(button);
    expect(state.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
    fireEvent.click(button);
    fireEvent.click(button);
    expect(state.write).toHaveBeenCalledTimes(1);
    expect(state.write.mock.calls[0][1].reason).toBe("Solicitado por: Cliente");
    expect(state.write.mock.calls[0][1].input.lines).toEqual([
      { key: "0", quantity: 0, unitCents: 1000, note: "Sem cebola" },
      { key: "1", quantity: 1, unitCents: 1000, note: "Sem cebola" },
    ]);
    expect(close).not.toHaveBeenCalled();
    await act(async () => finish({ state: "approved" }));
    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    document.documentElement.classList.remove("dark");
  },
);
it("último item não oferece exclusão nem substituição paralela", () => {
  render(
    <OrderItemRemoval
      scope={scope}
      order={order}
      data={data(1)}
      itemKey="0"
      onClose={vi.fn()}
    />,
  );
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Escolher substituto" }),
  ).toBeNull();
  expect(state.write).not.toHaveBeenCalled();
});
it("solicitação pendente registra Estabelecimento sem ampliar a autorização", async () => {
  const close = vi.fn();
  state.write.mockResolvedValue({ state: "pending" });
  render(
    <OrderItemRemoval
      scope={scope}
      order={order}
      data={{ ...data(), canRemoveDirect: false }}
      itemKey="0"
      onClose={close}
    />,
  );
  const button = screen.getByRole("button", { name: "Solicitar exclusão" });
  expect((button as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Estabelecimento" }));
  fireEvent.click(button);
  await waitFor(() => expect(close).toHaveBeenCalledOnce());
  expect(state.write.mock.calls[0][1]).toEqual(
    expect.objectContaining({
      reason: "Solicitado por: Estabelecimento",
      expectedFingerprint: "snapshot",
    }),
  );
});
it("resposta perdida preserva a escolha e repete o mesmo payload", async () => {
  state.write.mockRejectedValueOnce(new Error("network"));
  render(
    <OrderItemRemoval
      scope={scope}
      order={order}
      data={data()}
      itemKey="0"
      onClose={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Cliente" }));
  const button = screen.getByRole("button", { name: "Confirmar exclusão" });
  fireEvent.click(button);
  await waitFor(() =>
    expect((button as HTMLButtonElement).disabled).toBe(false),
  );
  expect(
    screen
      .getByRole("button", { name: "Cliente" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(button);
  await waitFor(() => expect(state.write).toHaveBeenCalledTimes(2));
  expect(state.write.mock.calls[1]).toEqual(state.write.mock.calls[0]);
});
it("sem concessão não mostra ação nem escreve", () => {
  render(
    <OrderItemRemoval
      scope={scope}
      order={order}
      data={data(2, false)}
      itemKey="0"
      onClose={vi.fn()}
    />,
  );
  expect(
    screen.queryByRole("button", { name: "Confirmar exclusão" }),
  ).toBeNull();
  expect(state.write).not.toHaveBeenCalled();
});
