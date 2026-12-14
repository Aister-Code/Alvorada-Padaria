// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { OperatorContext } from "@/auth/sessionCredential";
import AcompanhamentoPage from "./page";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
  useMutation: () => transport.write,
}));
vi.mock("sonner", () => ({
  toast: { success: transport.success, error: transport.error },
}));
vi.mock("./_components/ModalCancelamento.tsx", () => ({
  default: ({
    onConfirm,
  }: {
    onConfirm: (reason: string) => Promise<void>;
  }) => (
    <button onClick={() => void onConfirm("Teste isolado")}>
      Confirmar cancelamento fictício
    </button>
  ),
}));
const order = {
  _id: "isolated-order",
  numero: "000777",
  unit: "filial-1",
  status: "pronto",
  canalOrigem: "balcao",
  modalidadeAtendimento: "retirada",
  dataAbertura: "2026-10-07T00:00:00.000Z",
  totalLiquido: 10,
  totalBruto: 10,
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.read.mockImplementation((name: string) =>
    name.endsWith("listarPedidosEmAndamento")
      ? [order]
      : name.endsWith("getPedidoDetalhe")
        ? {
            pedido: {
              ...order,
              operadorAberturaNomeSnapshot: "Autor fictício",
            },
            itens: [],
            eventos: [],
          }
        : [],
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function page(
  role = "gerente",
  ready = true,
  credential: string | null = "a".repeat(64),
  unit = "filial-1",
) {
  const operator = {
    operatorId: "real",
    name: "Autor da sessão",
    role,
    units: [unit],
  };
  return (
    <OperatorContext.Provider
      value={{ operator, ready, credential, login: vi.fn(), logout: vi.fn() }}
    >
      <AcompanhamentoPage
        operator={{
          ...operator,
          operatorId: "forged",
          role: "superadmin",
          units: ["outra"],
        }}
        onBack={vi.fn()}
      />
    </OperatorContext.Provider>
  );
}
describe("DEC-283 — acompanhamento com contexto validado", () => {
  it.each(["delivery", "producao", "estoque", "financeiro", "superadmin"])(
    "não consulta para perfil %s",
    (role) => {
      render(page(role));
      expect(transport.read).not.toHaveBeenCalled();
      expect(screen.queryByText("Painel de Pedidos")).toBeNull();
    },
  );
  it("não consulta enquanto valida ou após sair", () => {
    const view = render(page("gerente", false));
    expect(transport.read).not.toHaveBeenCalled();
    view.rerender(page("gerente", true, null));
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("usa sessão/unidade reais na fila, detalhe e confirmação", async () => {
    render(page("proprietaria"));
    fireEvent.click(screen.getByRole("button", { name: /#000777/ }));
    fireEvent.click(
      screen.getByRole("button", { name: "Marcar como Entregue" }),
    );
    await act(async () => {});
    expect(transport.write).toHaveBeenCalledWith({
      credential: "a".repeat(64),
      unit: "filial-1",
      pedidoId: "isolated-order",
      forcar: false,
    });
    expect(
      transport.read.mock.calls.every(
        ([name, args]) =>
          !name.includes("resolveOperatorConvexId") &&
          args.credential === "a".repeat(64) &&
          args.unit === "filial-1",
      ),
    ).toBe(true);
  });
  it("trocar sessão/unidade limpa detalhe e seleção antigos", () => {
    const view = render(page());
    fireEvent.click(screen.getByRole("button", { name: /#000777/ }));
    expect(screen.getByText("Detalhes")).toBeTruthy();
    transport.read.mockClear();
    view.rerender(page("gerente", true, "b".repeat(64), "matriz"));
    expect(screen.queryByText("Detalhes")).toBeNull();
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.endsWith("getPedidoDetalhe"),
      ),
    ).toBe(false);
    expect(
      transport.read.mock.calls.every(
        ([, args]) =>
          args.unit === "matriz" && args.credential === "b".repeat(64),
      ),
    ).toBe(true);
  });
  it("resposta após sair não confirma visualmente uma ação antiga", async () => {
    let resolve!: () => void;
    transport.write.mockImplementation(
      () =>
        new Promise<void>((done) => {
          resolve = done;
        }),
    );
    const view = render(page());
    fireEvent.click(screen.getByRole("button", { name: /#000777/ }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar Pedido" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar cancelamento fictício" }),
    );
    view.rerender(page("gerente", true, "b".repeat(64)));
    await act(async () => resolve());
    expect(transport.success).not.toHaveBeenCalled();
    expect(transport.error).not.toHaveBeenCalled();
  });
  it("erro de autorização mostra a proteção canônica", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    transport.read.mockImplementation(() => {
      throw new ConvexError("client_forbidden");
    });
    render(page());
    expect(screen.getByRole("alert").textContent).toBe(
      "Acesso não autorizado. Faça login novamente.",
    );
    expect(screen.queryByText("Painel de Pedidos")).toBeNull();
  });
});
