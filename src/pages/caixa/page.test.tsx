// @vitest-environment jsdom
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
// Conversation transport has its own contract suite; queue fixtures remain scoped.
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));
vi.mock("../operations/ReceivableClientsPanel", () => ({
  ReceivableClientsPanel: ({
    scope,
  }: {
    scope: { unit: string; mode: string };
  }) => (
    <section aria-label="Contas dos clientes por período">
      {scope.unit} | {scope.mode}
    </section>
  ),
}));
// Keep the existing legacy-endpoint compatibility suite; the scoped primary
// payment panel has dedicated partial-payment/session tests in LegacyCashPayment.test.
vi.mock("./_components/ModalFecharVenda", async (original) => {
  const actual =
    await original<typeof import("./_components/ModalFecharVenda")>();
  return {
    default: (props: Parameters<typeof actual.default>[0]) => (
      <actual.default
        {...props}
        scope={undefined}
        pedidoId={undefined}
        onRegistered={undefined}
      />
    ),
  };
});
import type { ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalRequestsProvider } from "../dashboard/_components/OperationalRequestsFooter";
import CaixaPage from "./page";

const transport = vi.hoisted(() => ({
  read: vi.fn(),
  queueQueries: vi.fn(),
  write: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("../dashboard/_lib/useOperationalQueueNotices", () => ({
  useQueueRowsViewed: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { success: transport.success, error: transport.error },
}));
vi.mock("convex/react", () => ({
  useQueries: (queries: Record<string, { args: unknown }>) => {
    transport.queueQueries(queries);
    const result = { openCount: 2, urgentCount: 1, page: [], hasMore: false };
    return { count: result, list: result };
  },
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
  usePaginatedQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => ({
    results: transport.read(getFunctionName(ref), args)?.page ?? [],
    status: "Exhausted",
    loadMore: vi.fn(),
  }),
  useMutation: () => transport.write,
}));
vi.mock("../catalog/page", () => ({
  CatalogReadingSurface: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" onClick={onClose}>Fechar</button>
  ),
}));
beforeEach(() => {
  vi.clearAllMocks();
  transport.read.mockImplementation((name: string) =>
    name.endsWith(":queue")
      ? { page: [], isDone: true, continueCursor: "" }
      : name.includes("caixa/vendas:")
        ? []
        : undefined,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it("DEC516 revalidates the target unit instead of using the source's initial visit as authorization", () => {
  const operator = {
    operatorId: "001",
    name: "Ruth",
    role: "caixa",
    units: ["matriz"],
  };
  render(
    <OperatorContext.Provider
      value={{
        operator,
        credential: "a".repeat(64),
        ready: true,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <CaixaPage
        operator={operator}
        onBack={vi.fn()}
        initialPaymentVisit={{
          unit: "filial-1",
          order: { kind: "presencial", pedidoId: "order" as never },
          view: "check",
          receipt: { at: 10, amountCents: 5000, method: "cash" },
        }}
      />
    </OperatorContext.Provider>,
  );
  expect(screen.getByRole("alert").textContent).toContain(
    "Acesso não autorizado",
  );
  expect(
    transport.read.mock.calls.some(
      ([name]) =>
        name === "operations/finance:detail" ||
        name === "operations/finance:queue",
    ),
  ).toBe(false);
});
function page(
  unit = "matriz",
  role = "proprietaria",
  ready = true,
  credential: string | null = "a".repeat(64),
  operatorId = "001",
) {
  const name = operatorId === "008" ? "Caixa 01" : operatorId === "965" ? "Marcos · Repasse Teste 603" : "Ruth";
  const operator = { operatorId, name, role, units: [unit] };
  return (
    <OperatorContext.Provider
      value={{
        operator,
        credential,
        ready,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <CaixaPage operator={operator} onBack={vi.fn()} />
    </OperatorContext.Provider>
  );
}
it("DEC-ERP-713 abre Equipamentos do turno diretamente no menu do Caixa", () => {
  render(page("matriz", "caixa"));
  fireEvent.click(screen.getByRole("button", { name: "Mais do Caixa" }));
  fireEvent.click(within(screen.getByRole("dialog", { name: "Mais do Caixa" }))
    .getByRole("button", { name: "Equipamentos do turno" }));
  const equipment = within(screen.getByRole("region", { name: "Equipamentos do turno" }));
  expect(equipment.getByRole("button", { name: "Maquinetas" }).getAttribute("aria-pressed")).toBe("true");
  expect(equipment.getByRole("button", { name: "Impressoras" })).toBeTruthy();
  expect(equipment.queryByRole("button", { name: "Fundo de troco" })).toBeNull();
  expect(screen.queryByRole("dialog", { name: "Mais do Caixa" })).toBeNull();
});

it("DEC655 abre o Caixa do dia e alterna o turno sem entrar em filas de clientes", () => {
  transport.read.mockImplementation((name: string) => name.endsWith(":workspace") ? {
    shift: null, ledger: null, canOpen: true, canClose: false, canReceiveSafe: true, activeOwner: null,
  } : name.endsWith(":dayLedger") ? { rows: [], limited: false } : undefined);
  render(page());
  expect(screen.getByRole("button", { name: "Dia inteiro" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("region", { name: "Caixa do dia" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Filas de Clientes" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Turno atual" }));
  expect(screen.getByRole("region", { name: "Caixa do turno" })).toBeTruthy();
  const statement = screen.getByRole("button", { name: "Extrato" });
  expect(statement.parentElement).toBe(screen.getByRole("heading", { name: "Lançamentos" }).parentElement);
  fireEvent.click(statement);
  expect(within(screen.getByRole("region", { name: "Extrato" })).getByLabelText("Conta ou destino")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mais do Caixa" }));
  fireEvent.click(screen.getByRole("button", { name: "Voltar aos lançamentos" }));
  expect(screen.getByRole("button", { name: "Turno atual" }).getAttribute("aria-pressed")).toBe("true");
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC676 alinha o responsável com os períodos e usa o titular do turno ativo", () => {
  let ownShift = false;
  transport.read.mockImplementation((name: string) => name.endsWith(":workspace") ? {
    shift: { _id: "shift-676", status: "open" },
    otherShiftOwner: ownShift ? null : "Lúcia",
  } : name.endsWith(":dayLedger") ? { rows: [], limited: false } : undefined);
  const current = render(page("matriz", "caixa", true, undefined, "008"));
  const header = screen.getByRole("banner");
  const periods = within(header).getByRole("group", { name: "Período dos lançamentos" });
  const actions = periods.parentElement;
  const grid = actions?.parentElement;
  const ownerCell = within(header).getByText("Turno com Lúcia").parentElement;
  const date = grid?.querySelector("time");
  expect(date?.dateTime).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(date?.closest(".row-start-2")?.parentElement).toBe(grid);
  expect(ownerCell?.parentElement).toBe(grid);
  expect(ownerCell?.classList.contains("row-start-2")).toBe(true);
  expect(ownerCell?.classList.contains("col-start-3")).toBe(true);
  expect(periods.parentElement?.contains(within(header).getByRole("button", { name: "Mais do Caixa" }))).toBe(true);
  expect(within(screen.getByRole("region", { name: "Caixa do dia" })).queryByText(/Lúcia/)).toBeNull();
  fireEvent.click(within(periods).getByRole("button", { name: "Turno atual" }));
  expect(within(header).getByText("Turno com Lúcia")).toBeTruthy();
  expect(screen.getByRole("region", { name: "Caixa do turno" })).toBeTruthy();

  ownShift = true;
  current.rerender(page("matriz", "caixa", true, undefined, "008"));
  expect(within(header).queryByText("Turno com Lúcia")).toBeNull();
  expect(header.querySelector("time")).toBeTruthy();
});
it("DEC672 abre o fechamento pela faixa mantendo a tela do Caixa e o filtro", () => {
  transport.read.mockImplementation((name: string) => name.endsWith(":workspace") ? {
    shift: { _id: "shift-663", status: "open", owner: { name: "Ruth" }, opened: { at: 1 } },
    ledger: { balanceCents: 28500, expectedCents: 28500, custodyCents: 0, rows: [] }, canClose: true,
  } : name.endsWith(":dayLedger") ? { rows: [], limited: false } : undefined);
  render(page());
  const filter = screen.getByLabelText("Forma de pagamento");
  fireEvent.change(filter, { target: { value: "pix" } });
  const cash = within(screen.getByRole("region", { name: "Caixa do dia" }));
  fireEvent.click(cash.getByRole("button", { name: "Fechamento de caixa" }));
  expect(screen.getByRole("heading", { name: "Caixa" })).toBeTruthy();
  expect(cash.getByRole("heading", { name: "Lançamentos" })).toBeTruthy();
  expect(cash.getByRole("heading", { name: "Conferir dinheiro" })).toBeTruthy();
  expect((cash.getByLabelText("Forma de pagamento") as HTMLSelectElement).value).toBe("pix");
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC682 concentra a tela no aceite e restaura período, filtros e atalhos ao voltar", () => {
  transport.read.mockImplementation((name: string) => name.endsWith(":workspace") ? {
    shift: {
      _id: "shift-682", status: "closing", owner: { name: "Lúcia · Caixa Teste 603" },
      counted: { cents: 10000 },
      transfers: [{ destination: "handoff", amountCents: 10000, recipient: { operatorId: "marcos-id" } }],
    },
    otherShiftOwner: "Lúcia", viewerId: "marcos-id",
  } : name.endsWith(":dayLedger") ? { rows: [], limited: false } : undefined);
  render(page("matriz", "caixa", true, undefined, "965"));
  fireEvent.click(screen.getByRole("button", { name: "Turno atual" }));
  fireEvent.change(screen.getByLabelText("Forma de pagamento"), { target: { value: "pix" } });
  fireEvent.click(screen.getByRole("button", { name: "Receber turno" }));
  expect(screen.getByRole("heading", { name: "Caixa" })).toBeTruthy();
  expect(screen.getByText("Marcos")).toBeTruthy();
  expect(screen.getByRole("region", { name: "Receber turno" })).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Período dos lançamentos" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Mais do Caixa" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Extrato" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Voltar aos lançamentos" }));
  expect(screen.getByRole("button", { name: "Turno atual" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByLabelText<HTMLSelectElement>("Forma de pagamento").value).toBe("pix");
  expect(screen.getByRole("button", { name: "Receber turno" })).toBe(document.activeElement);
  expect(screen.getByRole("button", { name: "Extrato" })).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});
it.each([
  { operatorId: "008", role: "caixa", manager: false, queueScope: { homeModule: "Caixa", view: "mine" } },
  { operatorId: "001", role: "proprietaria", manager: true, queueScope: { sector: "Caixa", view: "sector" } },
])("DEC672 mantém a fila do Caixa de $role com Urgente dentro de Pendências", ({ operatorId, role, manager, queueScope }) => {
  render(
    <OperationalRequestsProvider scope={{
      credential: "a".repeat(64), units: ["matriz"], sector: "Caixa", manager,
      disabled: false, onOpen: vi.fn(),
    }}>
      {page("matriz", role, true, undefined, operatorId)}
    </OperationalRequestsProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Mais do Caixa" }));
  const menu = within(screen.getByRole("dialog", { name: "Mais do Caixa" }));
  for (const title of ["Caixa do dia", "Extrato", "Novo lançamento", "Fechamento", "Urgente"])
    expect(menu.queryByRole("button", { name: title })).toBeNull();
  expect(menu.getByRole("button", { name: "Conferência de pagamentos" })).toBeTruthy();
  expect(menu.getByRole("button", { name: "Devoluções" })).toBeTruthy();
  const management = menu.getByRole("button", { name: "Gestão financeira" });
  expect(management.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(management);
  for (const title of ["Relatórios de vendas", "Plano de contas", "Contas financeiras"])
    expect(menu.getByRole("button", { name: title })).toBeTruthy();
  fireEvent.click(menu.getByRole("button", { name: /^Pendências/ }));
  expect(screen.queryByRole("dialog", { name: "Mais do Caixa" })).toBeNull();
  const queue = within(screen.getByRole("dialog", { name: "Pendências" }));
  fireEvent.click(queue.getByRole("button", { name: "Urgente" }));
  expect(queue.getByRole("button", { name: "Urgente" }).getAttribute("aria-pressed")).toBe("true");
  expect(transport.queueQueries).toHaveBeenLastCalledWith(expect.objectContaining({
    list: expect.objectContaining({
      args: expect.objectContaining({ ...queueScope, urgent: true }),
    }),
  }));
  expect(transport.write).not.toHaveBeenCalled();
});
function openClients() {
  fireEvent.click(screen.getByRole("button", { name: "Mais do Caixa" }));
  fireEvent.click(screen.getByRole("button", { name: "Rotinas relacionadas" }));
  fireEvent.click(within(screen.getByRole("region", { name: "Rotinas relacionadas" })).getByRole("button", { name: "Clientes" }));
}
describe("DEC-279 — acesso das comandas no Caixa", () => {
  it("DEC545 abre contas dos clientes por período com a unidade e o acesso reais do Caixa", () => {
    render(page());
    openClients();
    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Filas de Clientes" })).getByRole(
        "button",
        { name: "Contas dos clientes" },
      ),
    );
    expect(
      screen.getByRole("region", { name: "Contas dos clientes por período" })
        .textContent,
    ).toBe("matriz | caixa");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC561 separa clientes e expedição e mantém as rotinas no menu do Caixa", () => {
    render(page());
    openClients();
    const clients = screen.getByRole("navigation", { name: "Filas de Clientes" });
    expect(within(clients).getByRole("button", { name: "A receber" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("heading", { name: "A receber" })).toBeNull();
    fireEvent.click(within(clients).getByRole("button", { name: "Comandas" }));
    const assertFinanceQueue = (view: string) => {
      expect(
        transport.read.mock.calls
          .filter(([name]) => name === "operations/finance:queue")
          .at(-1)?.[1],
      ).toMatchObject({
        view,
        mode: "caixa",
        unit: "matriz",
        credential: "a".repeat(64),
      });
    };
    assertFinanceQueue("comandas");
    fireEvent.click(screen.getByRole("button", { name: "Expedição" }));
    expect(screen.queryByRole("button", { name: "Comandas" })).toBeNull();
    expect(screen.getByRole("region", { name: "Antes da saída" })).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith("operations/dispatch:cashDepartureQueue", {
      unit: "matriz", credential: "a".repeat(64),
    });
    fireEvent.click(screen.getByRole("button", { name: "Prestar contas" }));
    expect(transport.read).toHaveBeenCalledWith("operations/finance:settlementOutings", {
      unit: "matriz",
      credential: "a".repeat(64),
      paginationOpts: { numItems: 5, cursor: null },
    });
    fireEvent.click(screen.getByRole("button", { name: "Mais do Caixa" }));
    fireEvent.click(screen.getByRole("button", { name: "Rotinas relacionadas" }));
    const routines = screen.getByRole("region", { name: "Rotinas relacionadas" });
    expect(within(screen.getByRole("dialog", { name: "Mais do Caixa" }))
      .getByRole("button", { name: "Equipamentos do turno" })).toBeTruthy();
    fireEvent.click(within(routines).getByRole("button", { name: "Pendências financeiras" }));
    assertFinanceQueue("completion");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("preserva Caixa legado da Filial e restringe a conferência por perfil", () => {
    const current = render(page("filial"));
    expect(screen.queryByRole("navigation", { name: "Caixa" })).toBeNull();
    expect(transport.read).toHaveBeenCalledWith(
      "caixa/vendas:listarPedidosParaPagamento",
      { unit: "filial", credential: "a".repeat(64) },
    );
    current.rerender(page("matriz", "atendente"));
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(screen.queryByRole("button", { name: "Comandas" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

const pendingOrder = {
  _id: "test-order",
  numero: "000111",
  modalidadeAtendimento: "retirada",
  canalOrigem: "balcao",
  dataAbertura: new Date().toISOString(),
  totalBruto: 50,
};
function legacyData() {
  transport.read.mockImplementation((name: string) =>
    name.endsWith(":listarPedidosParaPagamento")
      ? [pendingOrder]
      : name.endsWith(":listarVendasDoDia")
        ? [{ totalLiquido: 20 }]
        : undefined,
  );
}
function openPayment() {
  fireEvent.click(screen.getByRole("button", { name: "Fechar venda" }));
  fireEvent.click(screen.getByRole("button", { name: "PIX" }));
}
describe("DEC-282 — sessão do Caixa legado", () => {
  it("DEC-343 mostra impressão factual só ao abrir o histórico do pedido da unidade autorizada", () => {
    const printed = {
      _id: "print",
      action: "print",
      fact: {
        actor: { operatorId: "operator", name: "Caixa", role: "caixa" },
        at: Date.parse("2026-10-13T17:55:00Z"),
      },
    };
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":listarPedidosParaPagamento")
        ? [pendingOrder]
        : name.endsWith(":listarVendasDoDia")
          ? []
          : name === "operations/orderPrints:history"
            ? [printed]
            : undefined,
    );
    render(page("filial"));
    expect(
      screen.getByRole("button", {
        name: /^Pedido #000111(?: · \d+ itens?)?$/,
      }),
    ).toBeTruthy();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/orderPrints:history",
      ),
    ).toBe(false);
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico do pedido" }),
    );
    expect(screen.getByText("Ficha de produção emitida")).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith(
      "operations/orderPrints:history",
      {
        credential: "a".repeat(64),
        unit: "filial",
        order: { kind: "presencial", pedidoId: pendingOrder._id },
      },
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("Matriz/PDV envia sessão e unidade e não consulta colaborador pelo código público", () => {
    render(page());
    fireEvent.click(screen.getByRole("button", { name: "Mais do Caixa" }));
    fireEvent.click(screen.getByRole("button", { name: "Rotinas relacionadas" }));
    fireEvent.click(screen.getByRole("button", { name: "PDV / anteriores" }));
    for (const name of ["listarPedidosParaPagamento", "listarVendasDoDia"])
      expect(transport.read).toHaveBeenCalledWith(`caixa/vendas:${name}`, {
        credential: "a".repeat(64),
        unit: "matriz",
      });
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.includes("venda/operadores"),
      ),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("confirma somente após resposta do servidor, enviando contexto sem ID de ator", async () => {
    legacyData();
    let finish!: (value: { numero: string }) => void;
    transport.write.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(page("filial-1", "caixa"));
    openPayment();
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar Pagamento" }),
    );
    expect(transport.write).toHaveBeenCalledWith({
      credential: "a".repeat(64),
      unit: "filial-1",
      pedidoId: "test-order",
      formaPagamento: "pix",
      desconto: undefined,
      troco: undefined,
    });
    expect(
      screen
        .getByRole("button", { name: /Registrando/ })
        .hasAttribute("disabled"),
    ).toBe(true);
    expect(transport.success).not.toHaveBeenCalled();
    finish({ numero: "000222" });
    await waitFor(() =>
      expect(transport.success).toHaveBeenCalledWith(
        "Venda #000222 registrada com sucesso!",
      ),
    );
    expect(screen.queryByText("Fechar Venda")).toBeNull();
  });
  it("falha no fechamento mantém seleção para tentar novamente, sem mensagem de sucesso", async () => {
    legacyData();
    transport.write.mockRejectedValue(new ConvexError("client_forbidden"));
    render(page("filial-1"));
    openPayment();
    fireEvent.click(
      screen.getByRole("button", { name: "Confirmar Pagamento" }),
    );
    await waitFor(() =>
      expect(transport.error).toHaveBeenCalledWith("Erro ao registrar venda"),
    );
    expect(screen.getByText("Fechar Venda")).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Confirmar Pagamento" })
        .hasAttribute("disabled"),
    ).toBe(false);
    expect(transport.success).not.toHaveBeenCalled();
  });
  it.each(["credential", "unit"])(
    "troca de %s desmonta o modal e descarta resposta do contexto anterior",
    async (field) => {
      legacyData();
      let finish!: (value: { numero: string }) => void;
      transport.write.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = resolve;
          }),
      );
      const current = render(page("filial-1"));
      openPayment();
      fireEvent.click(
        screen.getByRole("button", { name: "Confirmar Pagamento" }),
      );
      const readsBeforeSwitch = transport.read.mock.calls.length;
      current.rerender(
        page(
          field === "unit" ? "filial-2" : "filial-1",
          "proprietaria",
          true,
          field === "credential" ? "b".repeat(64) : "a".repeat(64),
        ),
      );
      expect(screen.queryByText("Fechar Venda")).toBeNull();
      finish({ numero: "OLD-RESPONSE" });
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Fechar venda" }),
        ).toBeTruthy(),
      );
      expect(transport.success).not.toHaveBeenCalled();
      expect(transport.error).not.toHaveBeenCalled();
      expect(
        transport.read.mock.calls
          .filter(
            ([name]) => name === "caixa/vendas:listarPedidosParaPagamento",
          )
          .at(-1)?.[1],
      ).toEqual({
        credential: field === "credential" ? "b".repeat(64) : "a".repeat(64),
        unit: field === "unit" ? "filial-2" : "filial-1",
      });
      expect(
        transport.read.mock.calls
          .slice(readsBeforeSwitch)
          .every(
            ([, args]) =>
              args.credential ===
                (field === "credential" ? "b".repeat(64) : "a".repeat(64)) &&
              args.unit === (field === "unit" ? "filial-2" : "filial-1"),
          ),
      ).toBe(true);
    },
  );
  it("loading, logout e perfil não autorizado retiram dados e modal sem consultar a fila", () => {
    legacyData();
    const current = render(page("filial-1"));
    openPayment();
    for (const state of [
      page("filial-1", "proprietaria", false),
      page("filial-1", "proprietaria", true, null),
      page("filial-1", "atendente"),
    ]) {
      transport.read.mockClear();
      current.rerender(state);
      expect(screen.queryByText("Fechar Venda")).toBeNull();
      expect(screen.queryByText("#000111")).toBeNull();
      expect(transport.read).not.toHaveBeenCalled();
    }
  });
  it("consulta negada remove os dados anteriores e usa a mensagem canônica", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    legacyData();
    const current = render(page("filial-1"));
    openPayment();
    transport.read.mockImplementation(() => {
      throw new ConvexError("client_unauthenticated");
    });
    current.rerender(page("filial-1"));
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado. Faça login novamente.",
    );
    expect(screen.queryByText("#000111")).toBeNull();
    expect(screen.queryByText("Fechar Venda")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("ignora ID e unidade declarados na propriedade quando divergem do contexto validado", () => {
    const operator = {
      operatorId: "011",
      name: "Caixa fictício",
      role: "caixa",
      units: ["filial-1"],
    };
    const forged = {
      operatorId: "700",
      name: "Forged",
      role: "superadmin",
      units: ["*"],
    };
    render(
      <OperatorContext.Provider
        value={{
          operator,
          credential: "a".repeat(64),
          ready: true,
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <CaixaPage operator={forged} onBack={vi.fn()} />
      </OperatorContext.Provider>,
    );
    expect(transport.read).toHaveBeenCalledWith(
      "caixa/vendas:listarPedidosParaPagamento",
      {
        credential: "a".repeat(64),
        unit: "filial-1",
      },
    );
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.includes("venda/operadores"),
      ),
    ).toBe(false);
  });
});
