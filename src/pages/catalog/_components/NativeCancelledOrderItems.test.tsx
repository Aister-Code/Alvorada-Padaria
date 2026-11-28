// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import { getFunctionName } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import { NativeCancelledOrderItems } from "./NativeCancelledOrderItems";
const transport = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "atendimento",
};
const order = {
  kind: "presencial" as const,
  pedidoId: "order" as Id<"pedidos">,
};
const previous = {
  id: "old",
  nome: "Misto Quente",
  quantidade: 1,
  preco: 9,
  subtotal: 9,
  status: "cancelado",
  observacao: "Versão anterior: sem presunto e sem orégano",
};
beforeEach(() => {
  transport.read.mockReset().mockReturnValue({
    itens: [
      previous,
      {
        ...previous,
        id: "active",
        status: "aguardando",
        observacao: "Versão atual",
      },
    ],
  });
});
afterEach(cleanup);
function mount({
  role = "atendente",
  units = ["matriz"],
  credential = scope.credential,
  ready = true,
  ref = order as BasketOrder,
} = {}) {
  return render(
    <OperatorContext.Provider
      value={{
        operator: {
          operatorId: "operator",
          name: "Operador de teste",
          role,
          units,
        },
        credential,
        ready,
        login: () => {},
        logout: async () => {},
      }}
    >
      <NativeCancelledOrderItems scope={scope} order={ref} />
    </OperatorContext.Provider>,
  );
}
it("DEC486 anteriores aparecem só após abrir a seção do Histórico, sem edição ou total somado", () => {
  mount();
  expect(screen.queryByText(previous.observacao)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Itens cancelados" }));
  expect(screen.getByText(previous.observacao)).toBeTruthy();
  expect(screen.queryByText("Versão atual")).toBeNull();
  expect(
    (
      screen.getByRole("button", {
        name: "Editar Misto Quente",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  expect(screen.queryByText("Total")).toBeNull();
  expect(transport.read).toHaveBeenCalledWith("venda/presencial:detail", {
    credential: scope.credential,
    unit: scope.unit,
    pedidoId: order.pedidoId,
  });
});
it.each(["gerente", "caixa", "proprietaria"])(
  "preserva a leitura nativa autorizada para %s",
  (role) => {
    mount({ role });
    expect(
      screen.getByRole("button", { name: "Itens cancelados" }),
    ).toBeTruthy();
  },
);
it.each(["entregador", "producao"])(
  "não faz consulta presencial para papel sem essa permissão: %s",
  (role) => {
    const ui = mount({ role });
    expect(transport.read).not.toHaveBeenCalled();
    expect(ui.container.textContent).toBe("");
  },
);
it("não consulta outra unidade nem uma credencial antiga", () => {
  const ui = mount({ units: ["filial-1"] });
  expect(transport.read).not.toHaveBeenCalled();
  ui.unmount();
  mount({ credential: "b".repeat(64) });
  expect(transport.read).not.toHaveBeenCalled();
});
it("não consulta antes da sessão pronta nem para pedido de catálogo", () => {
  const ui = mount({ ready: false });
  expect(transport.read).not.toHaveBeenCalled();
  ui.unmount();
  mount({
    ref: {
      kind: "catalog",
      requestId: "request" as Id<"catalogOrderRequests">,
    },
  });
  expect(transport.read).not.toHaveBeenCalled();
});
it("não cria seção quando não existem versões canceladas", () => {
  transport.read.mockReturnValue({
    itens: [{ ...previous, status: "aguardando" }],
  });
  const ui = mount();
  expect(ui.container.textContent).toBe("");
});
