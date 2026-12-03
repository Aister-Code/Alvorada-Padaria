// @vitest-environment jsdom
// Conversation transport has its own contract suite; queue fixtures remain scoped.
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../operations/ProductionPrintControl", () => ({
  ProductionPrintControl: ({
    preliminary = false,
  }: {
    preliminary?: boolean;
  }) => (
    <button data-preliminary={preliminary}>Imprimir ficha da cozinha</button>
  ),
}));
vi.mock("../operations/AttendancePrintControl", async (importOriginal) => ({
  ...await importOriginal<typeof import("../operations/AttendancePrintControl")>(),
  AttendancePrintControl: ({ protocol }: { protocol?: string }) =>
    <button aria-label="Imprimir pedido">{protocol}</button>,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));
import { useState } from "react";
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
import { TablesPanel } from "./TablesPanel";
import { tableBack, type TableScreen } from "./tableNavigation";
import { OperatorContext } from "@/auth/sessionCredential";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn(), drafts: new Map<string, { id: string; value: unknown }>() }));
vi.mock("@/lib/localDrafts", () => ({
  readLocalDraft: async (scope: unknown) => transport.drafts.get(JSON.stringify(scope)),
  writeLocalDraft: async (scope: unknown, record: { id: string; value: unknown }) => { transport.drafts.set(JSON.stringify(scope), structuredClone(record)); },
  removeLocalDraft: async (scope: unknown, id: string) => transport.drafts.get(JSON.stringify(scope))?.id === id && transport.drafts.delete(JSON.stringify(scope)),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "operations/changes:detail"
        ? { changes: [], cancelled: false, items: [], canAuthorize: false }
        : transport.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../clientes/clientRequests")>();
  return {
    ...actual,
    useClientRequests: () => ({
      mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
        transport.write(getFunctionName(ref), args),
    }),
    clientRequestId: () => "c".repeat(64),
  };
});
vi.mock("../clientes/CustomerPicker", () => ({
  default: ({ onChange }: { onChange: (value: unknown) => void }) => (
    <button
      onClick={() =>
        onChange({
          _id: "general",
          kind: "general",
          name: "Consumidor final",
          code: 1,
        })
      }
    >
      0001 Consumidor final
    </button>
  ),
}));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const keys = [
  ...Array.from(
    { length: 20 },
    (_, i) => `salao:${String(i + 1).padStart(2, "0")}`,
  ),
  ...Array.from(
    { length: 50 },
    (_, i) => `calcada:${String(i + 1).padStart(2, "0")}`,
  ),
];
const base = {
  version: 1,
  tableKeys: keys,
  activeKeys: ["salao:01", "salao:02", "calcada:01"],
  groups: [] as string[][],
  comandas: [] as unknown[],
};
const detailBase = {
  id: "comanda",
  version: 4,
  pedidoId: "order",
  numero: "000002",
  cliente: "Consumidor final",
  tableKey: "salao:01",
  currentRound: 2,
  state: "aberta",
  orderStatus: "em_producao",
  paymentReceived: false,
  paymentClosed: false,
  emptyCloseEligible: false,
  released: null as null | { actor: { name: string }; at: number },
  total: 24,
  rounds: [
    { id: "round1", number: 1, registeredAt: 100 },
    { id: "round2", number: 2 },
  ],
  items: [
    {
      id: "item1",
      nome: "Misto",
      quantidade: 1,
      preco: 12,
      subtotal: 12,
      status: "ativo",
      roundId: "round1",
    },
    {
      id: "item2",
      nome: "Misto",
      quantidade: 1,
      preco: 12,
      subtotal: 12,
      status: "ativo",
      roundId: "round2",
    },
  ],
};
let data: typeof base, detail: typeof detailBase;
beforeEach(() => {
  vi.clearAllMocks();
  data = {
    ...base,
    activeKeys: [...base.activeKeys],
    groups: [],
    comandas: [],
  };
  detail = structuredClone(detailBase);
  transport.read.mockImplementation((name: string) =>
    name === "venda/mesas:tables"
      ? data
      : name === "venda/mesas:detail"
        ? detail
        : name === "venda/mesas:settingsAudit"
          ? { page: [], isDone: true, continueCursor: "" }
          : name === "catalog/list:listProducts"
            ? [
                {
                  _id: "product",
                  name: "Misto",
                  active: true,
                  price: 12,
                  sellable: true,
                  hasOptions: false,
                  options: [],
                },
              ]
            : undefined,
  );
  transport.write.mockResolvedValue({ version: 2, comandaId: "comanda" });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  transport.drafts.clear();
});

it("DEC503 primeiro consumo retorna à conta aberta após a inclusão confirmada", async () => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  Object.defineProperty(HTMLElement.prototype, "scrollTo", {
    value: vi.fn(),
    configurable: true,
  });
  detail = {
    ...detail,
    items: [],
    rounds: [{ id: "round2", number: 2 }],
    total: 0,
    emptyCloseEligible: true,
    orderStatus: "aberto",
  };
  const original = transport.read.getMockImplementation()!;
  transport.read.mockImplementation((name: string, args: unknown) =>
    name === "catalog/list:listProducts"
      ? [
          {
            _id: "product",
            categoryId: "lanches",
            name: "Misto",
            active: true,
            price: 12,
            sellable: true,
            hasOptions: false,
            hasSizes: true,
            sizes: [{ label: "Único", price: 12 }],
            options: [],
          },
        ]
      : name === "catalog/customizations:getProductConfiguration"
        ? { complementGroups: [], upgrades: [], pizzaConfiguration: null }
        : original(name, args),
  );
  let finish!: (result: unknown) => void;
  transport.write.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const rendered = render(
    <Harness
      initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Adicionar consumo" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "Misto" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Misto/ }));
  await screen.findByPlaceholderText("Algum detalhe para este item?");
  fireEvent.click(screen.getByRole("button", { name: /^Incluir ·/ }));
  expect(transport.write).toHaveBeenCalledOnce();
  detail = {
    ...detail,
    version: 5,
    emptyCloseEligible: false,
    total: 12,
    items: [{ ...detailBase.items[1] }],
  };
  rendered.rerender(
    <Harness
      initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
    />,
  );
  finish({ version: 5 });
  await waitFor(() =>
    expect(
      screen.queryByRole("textbox", { name: "Buscar produto" }),
    ).toBeNull(),
  );
  expect(screen.getByRole("button", { name: "Adicionar itens" })).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: /^Adicionar(?: ·|$)/ }),
  ).toBeNull();
  expect(transport.write.mock.calls[0][1]).toMatchObject({
    comandaId: "comanda",
    expectedVersion: 4,
    items: [expect.objectContaining({ quantity: 1 })],
  });
});
function Harness({
  manager = true,
  initial = { kind: "home" },
  search = "",
}: {
  manager?: boolean;
  initial?: TableScreen;
  search?: string;
}) {
  const [view, navigate] = useState(initial);
  return (
    <CatalogOperationFeedbackProvider>
      <OperatorContext.Provider
        value={{
          credential: scope.credential,
          ready: true,
          operator: {
            operatorId: "001",
            name: "Gerente",
            role: "gerente",
            units: ["matriz"],
          },
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <button onClick={() => navigate(tableBack(view))}>
          Voltar interno
        </button>
        <TablesPanel
          scope={scope}
          manager={manager}
          screen={view}
          navigate={navigate}
          renderEvents={() => <p>Evento auditado</p>}
          search={search}
        />
      </OperatorContext.Provider>
    </CatalogOperationFeedbackProvider>
  );
}
describe("DEC-CATALOGO-254 — DNA e operação das mesas", () => {
  it("DEC471 Voltar na confirmação preserva a comanda sem gravar", () => {
    detail = {
      ...detail,
      total: 0,
      items: [],
      orderStatus: "aberto",
      emptyCloseEligible: true,
    };
    render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Encerrar rascunho" }));
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      within(
        screen.getByRole("dialog", { name: "Encerrar este rascunho?" }),
      ).getByRole("button", { name: "Voltar" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(
      screen.getByRole("region", { name: "Comanda sem consumo" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "DEC443 comanda vazia fecha sem motivo e mantém a outra conta, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      detail = {
        ...detail,
        total: 0,
        items: [],
        emptyCloseEligible: true,
        orderStatus: "aberto",
      };
      data.comandas = [
        {
          id: "comanda",
          pedidoId: "order",
          numero: "000002",
          tableKey: "salao:01",
          state: "aberta",
          cliente: "Consumidor final",
          total: 0,
          cardSummary: { itemCount: 0, itemSummary: "", basketNumbers: [] },
        },
        {
          id: "other",
          pedidoId: "other-order",
          numero: "000003",
          tableKey: "salao:01",
          state: "aberta",
          cliente: "Outra pessoa",
          total: 24,
          cardSummary: {
            itemCount: 2,
            itemSummary: "Misto",
            basketNumbers: [],
          },
        },
      ];
      const other = data.comandas[1];
      transport.write.mockImplementation(async () => {
        data.comandas = [other];
        return { version: 5, comandaId: "comanda" };
      });
      render(
        <CatalogOperationFeedbackProvider>
          <Harness
            initial={{
              kind: "comanda",
              key: "salao:01",
              id: "comanda" as never,
            }}
          />
        </CatalogOperationFeedbackProvider>,
      );
      expect(
        screen.getByRole("region", { name: "Comanda sem consumo" }),
      ).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Adicionar consumo" }),
      ).toBeTruthy();
      expect(screen.queryByRole("article")).toBeNull();
      expect(screen.queryByText(/Total/)).toBeNull();
      expect(screen.queryByRole("textbox")).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Encerrar rascunho" }),
      );
      expect(transport.write).not.toHaveBeenCalled();
      const confirmation = screen.getByRole("dialog", {
        name: "Encerrar este rascunho?",
      });
      fireEvent.click(
        within(confirmation).getByRole("button", { name: "Encerrar rascunho" }),
      );
      await waitFor(() =>
        expect(
          screen.getByRole("region", { name: "Mapa de mesas" }),
        ).toBeTruthy(),
      );
      expect(await screen.findByText("Comanda fechada.")).toBeTruthy();
      expect(transport.write).toHaveBeenCalledOnce();
      expect(transport.write).toHaveBeenCalledWith("venda/mesas:changeState", {
        ...scope,
        comandaId: "comanda",
        expectedVersion: 4,
        state: "cancelada",
        requestId: "c".repeat(64),
      });
      expect(
        screen.getByRole("button", {
          name: /^Mesa 01 · Salão, ocupada, 1 conta/,
        }),
      ).toBeTruthy();
      expect(data.comandas).toEqual([other]);
      document.documentElement.classList.remove("dark");
    },
  );
  it("DEC443 abre diretamente a única comanda vazia da mesa após validar os detalhes", () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    detail = { ...detail, total: 0, items: [], emptyCloseEligible: true };
    data.comandas = [
      {
        id: "comanda",
        pedidoId: "order",
        numero: "000002",
        tableKey: "salao:01",
        state: "aberta",
        total: 0,
        cardSummary: { itemCount: 0, itemSummary: "", basketNumbers: [] },
      },
    ];
    render(<Harness initial={{ kind: "table", key: "salao:01" }} />);
    expect(
      screen.getByRole("region", { name: "Comanda sem consumo" }),
    ).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith("venda/mesas:detail", {
      ...scope,
      comandaId: "comanda",
    });
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Adicionar consumo" }));
    expect(
      screen.getByRole("textbox", { name: "Buscar produto" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC443 conflito permanece na comanda sem publicar fechamento", async () => {
    detail = { ...detail, total: 0, items: [], emptyCloseEligible: true };
    transport.write.mockRejectedValueOnce(new ConvexError("mesas_conflict"));
    render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Fechar comanda" }));
    expect(
      await screen.findByText(
        "Mesas ou comanda atualizadas em outra aba. Revise antes de salvar.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fechar comanda" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Mapa de mesas" })).toBeNull();
    expect(screen.queryByText("Comanda fechada.")).toBeNull();
  });
  it("DEC443 clique repetido durante o envio não fecha duas vezes", async () => {
    detail = { ...detail, total: 0, items: [], emptyCloseEligible: true };
    let finish!: (value: { version: number; comandaId: string }) => void;
    transport.write.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    const close = screen.getByRole("button", { name: "Fechar comanda" });
    fireEvent.click(close);
    fireEvent.click(close);
    expect(transport.write).toHaveBeenCalledOnce();
    expect(close.hasAttribute("disabled")).toBe(true);
    finish({ version: 5, comandaId: "comanda" });
    await waitFor(() =>
      expect(
        screen.getByRole("region", { name: "Mapa de mesas" }),
      ).toBeTruthy(),
    );
  });
  it.each(["item", "pagamento"])(
    "DEC443 não oferece fechar sem consumo quando inelegível por %s",
    (kind) => {
      detail = {
        ...detail,
        total: 0,
        emptyCloseEligible: false,
        paymentReceived: kind === "pagamento",
        items: kind === "item" ? detail.items : [],
      };
      render(
        <Harness
          initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
        />,
      );
      expect(
        screen.queryByRole("region", { name: "Comanda sem consumo" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Fechar comanda" }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC440 filtra livres e ocupadas sem escrever nem confundir áreas", () => {
    data.comandas = [
      { id: "one", tableKey: "salao:01", state: "aberta", total: 12 },
    ];
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Ocupadas" }));
    expect(
      screen.getByRole("button", { name: /^Mesa 01 · Salão, ocupada/ }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /^Mesa 02 · Salão,/ }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Livres" }));
    expect(
      screen.getByRole("button", { name: /^Mesa 02 · Salão, livre/ }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /^Mesa 01 · Salão,/ }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Calçada" }));
    expect(
      screen.getByRole("button", { name: /^Mesa 01 · Calçada, livre/ }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC440 localiza mesa livre pelo número mesmo sem comanda correspondente", () => {
    render(<Harness search="Mesa 02" />);
    expect(
      screen.getByRole("button", { name: /^Mesa 02 · Salão, livre/ }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /^Mesa 01 · Salão,/ }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC440 busca por cliente mantém a ocupação completa e todas as contas do grupo", () => {
    data.groups = [["salao:01", "salao:02"]];
    data.comandas = [
      { id: "a", tableKey: "salao:01", cliente: "Ana" },
      { id: "b", tableKey: "salao:02", cliente: "Bruno" },
    ];
    const read = transport.read.getMockImplementation()!;
    transport.read.mockImplementation(
      (name: string, args: { search?: string }) =>
        name === "venda/mesas:tables" && args.search
          ? { ...data, comandas: [data.comandas[0]] }
          : read(name, args),
    );
    render(<Harness search="Ana" />);
    expect(
      screen.getByRole("button", {
        name: /^Mesa 01 · Salão \+ Mesa 02 · Salão, ocupada, 2 contas/,
      }),
    ).toBeTruthy();
    expect(screen.queryByText("Livre")).toBeNull();
    expect(transport.read).toHaveBeenCalledWith("venda/mesas:tables", scope);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-ERP-717 recupera quantidade e observação e inclui na comanda e rodada existentes", async () => {
    vi.stubGlobal("indexedDB", {});
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const original = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "catalog/list:listProducts"
        ? [
            {
              _id: "product",
              categoryId: "lanches",
              name: "Misto",
              active: true,
              price: 12,
              sellable: true,
              hasOptions: false,
              hasSizes: true,
              sizes: [{ label: "Único", price: 12 }],
              options: [],
            },
          ]
        : name === "catalog/list:listCategories"
          ? [{ _id: "lanches", name: "Lanches", order: 1 }]
          : name === "catalog/customizations:getProductConfiguration"
            ? {
                complementGroups: [],
                upgrades: [],
                pizzaConfiguration: null,
                pizzaFlavors: [],
              }
            : original(name, args),
    );
    render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    const addItems = screen.getByRole("button", { name: "Adicionar itens" });
    expect(addItems.closest("[data-order-card-action-row]")).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Adicionar itens" }),
    ).toHaveLength(1);
    fireEvent.click(addItems);
    fireEvent.click(await screen.findByRole("textbox", { name: "Buscar produto" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
      target: { value: "Misto" },
    });
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
      target: { value: "Misto" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Misto/ }));
    await screen.findByPlaceholderText("Algum detalhe para este item?");
    fireEvent.change(
      screen.getByPlaceholderText("Algum detalhe para este item?"),
      { target: { value: "Sem manteiga" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Aumentar quantidade de Misto" }),
    );
    expect(transport.write).not.toHaveBeenCalled();
    await screen.findByText("Salvo neste aparelho");
    cleanup();
    render(<Harness initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }} />);
    expect(await screen.findByPlaceholderText("Algum detalhe para este item?")).toHaveProperty("value", "Sem manteiga");
    fireEvent.click(screen.getByRole("button", { name: /Incluir ·/ }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0][0]).toBe(
      "venda/mesas:addConfiguredItems",
    );
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      ...scope,
      comandaId: "comanda",
      expectedVersion: detail.version,
      requestId: "c".repeat(64),
      items: [
        {
          productKey: "product",
          quantity: 2,
          note: "Sem manteiga",
          expectedUnitCents: 1200,
          optionKey: null,
          pizza: null,
        },
      ],
    });
    expect(detail.items).toEqual(detailBase.items);
    expect(detail.rounds).toEqual(detailBase.rounds);
    await waitFor(() =>
      expect(
        screen.queryByRole("textbox", { name: "Buscar produto" }),
      ).toBeNull(),
    );
    expect(
      screen.getByRole("button", { name: "Adicionar itens" }),
    ).toBeTruthy();
    expect(
      transport.write.mock.calls.some(([name]) =>
        ["registerRound", "openComanda", "criarPedido"].some((action) =>
          String(name).endsWith(action),
        ),
      ),
    ).toBe(false);
    expect(await screen.findByText("Item adicionado.")).toBeTruthy();
    expect(await screen.findByText("Confirmado no servidor")).toBeTruthy();
    expect(transport.drafts.size).toBe(0);
    expect(screen.getAllByText("Item adicionado.")).toHaveLength(1);
    expect(
      screen.queryByRole("textbox", { name: "Buscar produto" }),
    ).toBeNull();
  });
  it("DEC-347: falha de inclusão conserva erro original e repete a mesma operação na comanda", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const original = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "catalog/list:listProducts"
        ? [
            {
              _id: "product",
              categoryId: "lanches",
              name: "Misto",
              active: true,
              price: 12,
              sellable: true,
              hasOptions: false,
              hasSizes: true,
              sizes: [{ label: "Único", price: 12 }],
              options: [],
            },
          ]
        : name === "catalog/list:listCategories"
          ? [{ _id: "lanches", name: "Lanches", order: 1 }]
          : name === "catalog/customizations:getProductConfiguration"
            ? {
                complementGroups: [],
                upgrades: [],
                pizzaConfiguration: null,
                pizzaFlavors: [],
              }
            : original(name, args),
    );
    transport.write.mockRejectedValueOnce(new ConvexError("mesas_conflict"));
    const rendered = render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Adicionar itens" }));
    fireEvent.click(screen.getByRole("textbox", { name: "Buscar produto" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
      target: { value: "Misto" },
    });
    fireEvent.click(screen.getByRole("button", { name: /^Misto/ }));
    await screen.findByPlaceholderText("Algum detalhe para este item?");
    const note = screen.getByPlaceholderText(
      "Algum detalhe para este item?",
    ) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "Preservar montagem" } });
    const include = screen.getByRole("button", { name: /Incluir ·/ });
    fireEvent.click(include);
    const alert = await screen.findByRole("alert");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(alert.textContent).toContain(
      "Pedido alterado. Revise antes de salvar.",
    );
    expect(screen.queryByText("Item adicionado.")).toBeNull();
    expect(note.value).toBe("Preservar montagem");
    const first = transport.write.mock.calls[0];
    detail = { ...detail, version: 5 };
    rendered.rerender(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    fireEvent.click(include);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1]).toEqual(first);
    expect(transport.write.mock.calls[1][0]).toBe(
      "venda/mesas:addConfiguredItems",
    );
    expect(transport.write.mock.calls[1][1]).toMatchObject({
      ...scope,
      comandaId: "comanda",
      expectedVersion: 4,
      requestId: "c".repeat(64),
      items: [{ note: "Preservar montagem", quantity: 1 }],
    });
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(screen.getAllByText("Item adicionado.")).toHaveLength(1);
  });
  it("DEC335 consulta cliente no servidor sem apresentar mesas não encontradas como livres", () => {
    data.comandas = [
      {
        id: "matching",
        tableKey: "salao:01",
        numero: "000003",
        cliente: "Ana",
        state: "aberta",
        total: 12,
      },
    ];
    render(<Harness search="Ana" />);
    expect(transport.read).toHaveBeenCalledWith("venda/mesas:tables", {
      ...scope,
      search: "Ana",
    });
    expect(
      screen.getByRole("button", { name: /^Mesa 01 · Salão,/ }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /^Mesa 02 · Salão,/ }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /^Mesa 01 · Calçada,/ }),
    ).toBeNull();
    expect(screen.queryByText("Livre")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC335 mantém a ocupação completa para configurar mesas durante uma consulta", () => {
    render(<Harness initial={{ kind: "settings" }} search="Ana" />);
    expect(transport.read).toHaveBeenCalledWith("venda/mesas:tables", scope);
    expect(transport.read).not.toHaveBeenCalledWith(
      "venda/mesas:tables",
      expect.objectContaining({ search: "Ana" }),
    );
    expect(screen.getAllByRole("button", { name: /^Ativar / })).toHaveLength(
      70,
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("consulta sem escrita, separa as áreas e preserva a volta ao grupo", () => {
    render(<Harness />);
    expect(
      screen.getByRole("button", { name: /^Mesa 01 · Salão,/ }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Calçada" }));
    expect(
      screen.getByRole("button", { name: /^Mesa 01 · Calçada,/ }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Salão" }));
    fireEvent.click(screen.getByRole("button", { name: /^Mesa 01 · Salão,/ }));
    expect(screen.getByRole("heading", { name: "Nova ficha" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar interno" }));
    expect(
      screen.getByRole("button", { name: /^Mesa 01 · Salão,/ }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("lista comandas separadas mesmo para Consumidor final em mesas agrupadas", () => {
    data.groups = [["salao:01", "salao:02"]];
    data.comandas = [1, 2].map((value) => ({
      id: `comanda${value}`,
      tableKey: `salao:0${value}`,
      numero: `00000${value}`,
      cliente: "Consumidor final",
      state: "aberta",
      total: 12,
    }));
    render(<Harness />);
    fireEvent.click(
      screen.getByRole("button", {
        name: /^Mesa 01 · Salão \+ Mesa 02 · Salão,/,
      }),
    );
    expect(
      screen.getByRole("button", { name: /Consumidor final.*Pedido #000001/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Consumidor final.*Pedido #000002/ }),
    ).toBeTruthy();
    expect(screen.getAllByText("Consumidor final")).toHaveLength(2);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("gerente vê 70 seleções canônicas e pode ativar sem variante de radio", async () => {
    render(<Harness initial={{ kind: "settings" }} />);
    expect(screen.getAllByRole("button", { name: /^Ativar / })).toHaveLength(
      70,
    );
    expect(screen.queryByRole("radio")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ativar Calçada 50" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "venda/mesas:saveSettings",
        expect.objectContaining({
          activeKeys: expect.arrayContaining(["calcada:50"]),
          credential: scope.credential,
          unit: "matriz",
        }),
      ),
    );
    expect(await screen.findByText("Mesas salvas.")).toBeTruthy();
    expect(
      screen.getByText("Mesas salvas.").closest('[role="status"]')?.className,
    ).toContain("bg-emerald-50");
  });
  it("atendente/Caixa agrupam mesas ativas sem controlar ativação", async () => {
    render(<Harness manager={false} initial={{ kind: "settings" }} />);
    for (const button of screen.getAllByRole("button", { name: /^Ativar / }))
      expect(button.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Agrupar Salão 01" }));
    fireEvent.click(screen.getByRole("button", { name: "Agrupar Salão 02" }));
    fireEvent.click(screen.getByRole("button", { name: "Agrupar" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "venda/mesas:saveSettings",
        expect.objectContaining({
          activeKeys: base.activeKeys,
          groups: [["salao:01", "salao:02"]],
        }),
      ),
    );
  });
  it("falha mantém edição e repete a mesma operação sem novo requestId", async () => {
    transport.write.mockRejectedValueOnce(new Error("offline"));
    render(<Harness initial={{ kind: "settings" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Ativar Calçada 50" }));
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(
      await screen.findByText("Não foi possível salvar. Tente novamente."),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Ativar Calçada 50" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    const args = transport.write.mock.calls[0][1];
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toEqual(args);
  });
  it("outra aba não sobrescreve configuração local sem revisão explícita", () => {
    const view = render(<Harness initial={{ kind: "settings" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Ativar Calçada 50" }));
    data = { ...data, version: 2, activeKeys: ["salao:01"] };
    view.rerender(<Harness initial={{ kind: "settings" }} />);
    expect(
      screen.getByText(
        "Mesas atualizadas em outra aba. Revise antes de salvar.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Salvar" }).hasAttribute("disabled"),
    ).toBe(true);
    expect(
      screen
        .getByRole("button", { name: "Ativar Calçada 50" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(
      screen.getByRole("button", { name: "Recarregar configuração" }),
    );
    expect(
      screen
        .getByRole("button", { name: "Ativar Calçada 50" })
        .getAttribute("aria-pressed"),
    ).toBe("false");
  });
  it("seleção opcional exige ação explícita e cria comanda da mesa correta", async () => {
    render(<Harness initial={{ kind: "open", key: "calcada:01" }} />);
    const open = screen.getByRole("button", { name: "Abrir ficha" });
    expect(open.hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar cliente" }));
    fireEvent.click(
      screen.getByRole("button", { name: "0001 Consumidor final" }),
    );
    fireEvent.click(open);
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "venda/mesas:openComanda",
        expect.objectContaining({
          tableKey: "calcada:01",
          clientId: "general",
          expectedVersion: 1,
        }),
      ),
    );
  });
  it("DEC507 permite enviar a rodada após parcial e solicitar fechamento posteriormente", async () => {
    detail = { ...detail, paymentReceived: true };
    const view = render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    expect(
      screen
        .getAllByRole("button", { name: "Editar Misto" })
        .every((button) => (button as HTMLButtonElement).disabled),
    ).toBe(true);
    const send = screen.getByRole("button", { name: "Enviar rodada 2" });
    fireEvent.click(send);
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "venda/mesas:registerRound",
        expect.objectContaining({ comandaId: "comanda", expectedVersion: 4 }),
      ),
    );
    detail = {
      ...detail,
      version: 5,
      currentRound: 3,
      rounds: [
        { id: "round1", number: 1, registeredAt: 1 },
        { id: "round2", number: 2, registeredAt: 2 },
        { id: "round3", number: 3 },
      ],
    };
    view.rerender(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar fechamento" }),
    );
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "venda/mesas:changeState",
        expect.objectContaining({ state: "fechamento", expectedVersion: 5 }),
      ),
    );
  });
  it("edição por linha respeita a rodada e o envio inclui apenas a atual", async () => {
    render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    expect(
      screen.getAllByRole("button", { name: "Editar Misto" }),
    ).toHaveLength(2);
    expect(screen.queryByText("Evento auditado")).toBeNull();
    expect(screen.queryByRole("list", { name: "Etapas do pedido" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    fireEvent.click(screen.getByRole("button", { name: "Outras ações" }));
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(screen.getByText("Evento auditado")).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith(
      "operations/fulfillment:detail",
      {
        ...scope,
        order: { kind: "presencial", pedidoId: "order" },
      },
    );
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar rodada 2" }));
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "venda/mesas:registerRound",
        expect.objectContaining({ comandaId: "comanda", expectedVersion: 4 }),
      ),
    );
    expect(
      screen.queryByRole("button", { name: "Solicitar fechamento" }),
    ).toBeNull();
  });
  it("fechamento mantém consumo, permite retomar e não confirma pagamento", async () => {
    detail = { ...detail, state: "fechamento" };
    render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    expect(
      screen.queryByRole("button", { name: /Adicionar consumo/ }),
    ).toBeNull();
    expect(screen.getAllByText("Misto")).toHaveLength(2);
    expect(
      screen
        .getAllByRole("button", { name: "Editar Misto" })
        .every((button) => (button as HTMLButtonElement).disabled),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Retomar comanda" }));
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "venda/mesas:changeState",
        expect.objectContaining({ state: "aberta" }),
      ),
    );
    expect(
      transport.write.mock.calls.every(
        ([name]) => !String(name).includes("caixa"),
      ),
    ).toBe(true);
  });
  it("mensagem de conflito é curta e preserva comanda", async () => {
    transport.write.mockRejectedValueOnce(new ConvexError("mesas_conflict"));
    render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Enviar rodada 2" }));
    expect(
      await screen.findByText(
        "Mesas ou comanda atualizadas em outra aba. Revise antes de salvar.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Enviar rodada 2" }),
    ).toBeTruthy();
  });
  it("DEC-279: fechamento consulta o mesmo pedido no Caixa; pagamento bloqueia retomada", () => {
    detail = { ...detail, state: "fechamento", paymentReceived: true };
    render(
      <Harness
        initial={{ kind: "comanda", key: "salao:01", id: "comanda" as never }}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Retomar comanda" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Adicionar consumo/ }),
    ).toBeNull();
    expect(transport.read).toHaveBeenCalledWith(
      "operations/orderPayment:detail",
      expect.objectContaining({
        ...scope,
        mode: "caixa",
        order: { kind: "presencial", pedidoId: "order" },
      }),
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC452 conta direta com ferramentas sob demanda", () => {
  it.each([true, false, undefined])(
    "preserva fatos de encaminhamento %j no menu, sem blocos permanentes",
    (productionForwarded) => {
      data.comandas = [
        {
          id: "comanda",
          pedidoId: "order",
          numero: "000002",
          cliente: "Ana",
          tableKey: "salao:01",
          state: "aberta",
          total: 24,
          cardSummary: {
            customerName: "Ana",
            itemCount: 2,
            basketNumbers: [],
            phone: "69999990000",
            productionForwarded,
            payment: {
              method: "pix",
              cashChange: null,
              cashTenderCents: null,
              changeCents: null,
            },
          },
        },
      ];
      render(<Harness initial={{ kind: "table", key: "salao:01" }} />);
      const card = screen.getByRole("article", {
        name: "Comanda · Pedido #000002",
      });
      expect(card.hasAttribute("data-open-account")).toBe(true);
      expect(
        within(card).getAllByRole("button", { name: "Editar Misto" }),
      ).toHaveLength(2);
      expect(
        within(card).queryByRole("button", { name: /^Expandir pedido/ }),
      ).toBeNull();
      expect(screen.queryByText("69999990000")).toBeNull();
      expect(screen.queryByText("Pix")).toBeNull();
      expect(screen.queryByText("Evento auditado")).toBeNull();
      expect(within(card).getByRole("button", { name: "Imprimir pedido" }).textContent).toBe("000002");
      fireEvent.click(
        within(card).getByRole("button", { name: "Ações do pedido" }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Outras ações" }));
      expect(screen.queryByRole("button", { name: "Imprimir ficha da cozinha" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Acompanhamento" }));
      expect(screen.getByText("69999990000")).toBeTruthy();
      expect(screen.getByText("Pix")).toBeTruthy();
      expect(screen.queryByText("Pago")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
      fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
      fireEvent.click(screen.getByRole("button", { name: "Outras ações" }));
      fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
      expect(screen.getByText("Evento auditado")).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each([false, true])(
    "usa consumidor final existente por padrão sem abrir ficha automaticamente, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      const original = transport.read.getMockImplementation()!;
      transport.read.mockImplementation((name, args) =>
        name === "clients/manage:registryState"
          ? {
              general: {
                _id: "general",
                kind: "general",
                name: "Consumidor final",
                code: 1,
              },
            }
          : original(name, args),
      );
      render(<Harness initial={{ kind: "open", key: "calcada:01" }} />);
      expect(
        screen.getByRole("button", { name: "Consumidor final" }),
      ).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Abrir ficha" }));
      await waitFor(() =>
        expect(transport.write).toHaveBeenCalledWith(
          "venda/mesas:openComanda",
          expect.objectContaining({
            ...scope,
            tableKey: "calcada:01",
            clientId: "general",
            expectedVersion: 1,
          }),
        ),
      );
    },
  );
  it("o mapa soma saldos reais de todas as fichas e não mistura a busca com ocupação", () => {
    data.comandas = [
      {
        id: "a",
        tableKey: "salao:01",
        numero: "1",
        total: 33,
        cardSummary: { payment: { balanceCents: 2300 } },
      },
      {
        id: "b",
        tableKey: "salao:01",
        numero: "2",
        total: 9,
        cardSummary: { payment: { balanceCents: 900 } },
      },
    ];
    render(<Harness />);
    expect(
      screen.getByRole("button", {
        name: /^Mesa 01 · Salão, ocupada, 2 contas/,
      }).textContent,
    ).toContain("32,00");
    expect(transport.write).not.toHaveBeenCalled();
  });
});
