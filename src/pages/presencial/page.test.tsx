// @vitest-environment jsdom
// Conversation transport has its own contract suite; queue fixtures remain scoped.
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../operations/OrderDraftResume", () => ({
  OrderDraftResume: ({
    pedidoId,
    onClose,
  }: {
    pedidoId: string;
    onClose: () => void;
  }) => (
    <section aria-label="Retomada original">
      <span>{pedidoId}</span>
      <button onClick={onClose}>Voltar ao Histórico</button>
    </section>
  ),
}));
vi.mock("./BalcaoOrderConfirmation", () => ({
  BalcaoOrderConfirmation: () => null,
}));
vi.mock("../operations/CounterOrderReadyAction", () => ({
  CounterOrderReadyAction: ({
    onServiceConfirmed,
  }: {
    onServiceConfirmed?: () => void;
  }) => (
    <button
      onClick={() => {
        transport.pickup();
        onServiceConfirmed?.();
      }}
    >
      Confirmar retirada
    </button>
  ),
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
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));
import type { ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import PresencialPage from "./page";
import { tableQueueViewStorageKey } from "../catalog/_components/OrderQueueLayout";

const transport = vi.hoisted(() => ({
  read: vi.fn(),
  mutate: vi.fn(),
  pickup: vi.fn(),
  changeDetail: undefined as unknown,
}));
const queueNotices = vi.hoisted(() => ({
  read: vi.fn(() => ({ data: undefined as unknown })),
  viewed: vi.fn(),
}));
vi.mock("../dashboard/_lib/useOperationalQueueNotices", () => ({
  useOperationalQueueNotices: queueNotices.read,
  useQueueRowsViewed: queueNotices.viewed,
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("convex/react", () => ({
  usePaginatedQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: Record<string, unknown> | "skip",
  ) => ({
    results:
      args === "skip"
        ? []
        : (transport.read(getFunctionName(reference), {
            ...args,
            paginationOpts: { numItems: 20, cursor: null },
          })?.page ?? []),
    status: "Exhausted",
    loadMore: vi.fn(),
  }),
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(reference);
    if (name === "operations/changes:detail")
      return (
        transport.changeDetail ?? {
          changes: [],
          cancelled: false,
          items: [],
          canAuthorize: false,
        }
      );
    const result = transport.read(name, args);
    return name === "venda/presencial:selectedSummary" &&
      !(result && typeof result === "object" && "id" in result)
      ? undefined
      : result;
  },
  useMutation: () => transport.mutate,
}));
vi.mock("../catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button aria-label="Fechar painel" onClick={onClose}>
      Fechar
    </button>
  ),
  CatalogReadingSurface: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
}));
const summary = {
  id: "order",
  numero: "0002",
  unit: "matriz",
  status: "aberto",
  modalidade: "consumo_local",
  cliente: "Cliente fictício",
  total: 18,
  abertura: "2026-10-05T12:00:00.000Z",
  cardSummary: {
    itemSummary: "2 × Misto Quente",
    itemCount: 2,
    basketNumbers: [],
  },
};
const paginated = (page: unknown[], isDone = true, continueCursor = "") => ({
  page,
  isDone,
  continueCursor,
});

it("DEC468 identifica o pedido vazio como Rascunho no Histórico sem imprimir consumo inexistente", () => {
  const previous = transport.read.getMockImplementation()!;
  transport.read.mockImplementation((name: string, args: { view?: string }) =>
    name === "venda/presencial:list" && args.view === "history"
      ? paginated([
          {
            ...summary,
            draft: true,
            total: 0,
            cardSummary: {
              ...summary.cardSummary,
              itemCount: 0,
              itemSummary: "Nenhum item",
            },
          },
        ])
      : previous(name, args),
  );
  render(view({ initialView: "history" }));
  expect(screen.getAllByText("Rascunho").length).toBeGreaterThan(0);
  const card = screen.getByRole("article", { name: "Pedido #0002" });
  expect(card.getAttribute("data-order-card-draft")).toBe("true");
  expect(within(card).getAllByText("Rascunho")).toHaveLength(1);
  expect(
    card.querySelector("[data-order-card-summary]")?.textContent,
  ).toContain("Rascunho");
  expect(card.querySelector("[data-order-card-meta-divider]")).toBeTruthy();
  expect(within(card).queryByText("0 itens")).toBeNull();
  expect(
    within(card).queryByRole("button", { name: /Expandir|Cancelar/ }),
  ).toBeNull();
  expect(screen.getByText("Cliente fictício")).toBeTruthy();
  fireEvent.click(
    within(card).getByRole("button", { name: "Retomar pedido #0002" }),
  );
  expect(
    screen.getByRole("region", { name: "Retomada original" }).textContent,
  ).toContain("order");
  expect(
    screen.queryByRole("button", { name: "Imprimir ficha da cozinha" }),
  ).toBeNull();
  expect(transport.mutate).not.toHaveBeenCalled();
});
it("DEC471 histórico de rascunho encerrado não consulta pagamento inexistente", () => {
  const previous = transport.read.getMockImplementation()!;
  transport.read.mockImplementation((name: string, args: { view?: string }) =>
    name === "venda/presencial:list" && args.view === "history"
      ? paginated([
          {
            ...summary,
            status: "cancelado",
            draft: false,
            paymentAvailable: false,
            total: 0,
            cardSummary: {
              ...summary.cardSummary,
              itemCount: 0,
              itemSummary: "Nenhum item",
            },
          },
        ])
      : previous(name, args),
  );
  render(view({ initialView: "history" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Expandir pedido #0002" }),
  );
  expect(screen.getByText(/Cancelado/)).toBeTruthy();
  expect(
    transport.read.mock.calls.some(
      ([name]) => name === "operations/orderPayment:detail",
    ),
  ).toBe(false);
  expect(transport.mutate).not.toHaveBeenCalled();
});
beforeEach(() => {
  vi.clearAllMocks();
  transport.changeDetail = undefined;
  localStorage.removeItem(tableQueueViewStorageKey);
  queueNotices.read.mockReturnValue({ data: undefined });
  transport.read.mockImplementation((name: string, args: { view?: string }) => {
    if (name === "operations/fulfillment:detail") return undefined;
    if (name === "venda/mesas:detail")
      return {
        id: "table-account",
        pedidoId: "table",
        numero: "0003",
        cliente: "Cliente fictício",
        tableKey: "salao:07",
        version: 1,
        state: "aberta",
        orderStatus: "entregue",
        total: 18,
        currentRound: 2,
        paymentReceived: false,
        emptyCloseEligible: false,
        released: null,
        rounds: [
          { id: "round1", number: 1, registeredAt: 100 },
          { id: "round2", number: 2 },
        ],
        items: [
          {
            id: "item",
            nome: "Misto Quente",
            quantidade: 2,
            preco: 9,
            subtotal: 18,
            status: "ativo",
            roundId: "round1",
            observacao: "Bem tostado",
          },
        ],
      };
    if (name === "venda/mesas:tables")
      return {
        version: 1,
        activeKeys: ["salao:07", "salao:08", "calcada:07"],
        tableKeys: ["salao:07", "salao:08", "calcada:07"],
        groups: [],
        comandas: [
          {
            id: "table-account",
            pedidoId: "table",
            tableKey: "salao:07",
            numero: "0003",
            cliente: "Cliente fictício",
            state: "aberta",
            total: 18,
            cardSummary: summary.cardSummary,
          },
        ],
      };
    if (name.endsWith(":list"))
      return paginated(
        args.view === "balcao"
          ? [summary]
          : args.view === "mesa" || args.view === "served"
            ? [
                {
                  ...summary,
                  id: "table",
                  numero: "0003",
                  modalidade: "mesa",
                  mesaNumero: 7,
                },
              ]
            : [],
      );
    if (name.endsWith(":detail"))
      return {
        ...summary,
        observacoes: "Cliente no balcão",
        itens: [
          {
            id: "item",
            nome: "Misto Quente",
            quantidade: 2,
            preco: 9,
            subtotal: 18,
            status: "pronto",
            observacao: "Bem tostado",
            adicionais: [{ nomeSnapshot: "Queijo", quantidade: 1 }],
          },
        ],
      };
    if (name === "operations/finance:events") return paginated([]);
    if (name === "venda/presencial:events")
      return paginated([
        {
          id: "event",
          tipo: "pedido_criado",
          colaborador: "Colaborador fictício",
          horario: "2026-10-05T12:00:00.000Z",
        },
      ]);
    return undefined;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.classList.remove("dark");
});
function view({
  role = "gerente",
  units = ["matriz"],
  credential = "a".repeat(64),
  initialView = "balcao",
  initialStage,
  initialSection,
  onBack = vi.fn(),
  onStartSale = vi.fn(),
}: {
  role?: string;
  units?: string[];
  credential?: string;
  initialView?: "balcao" | "mesa" | "history";
  initialStage?: "open" | "preparing" | "ready" | "served" | "delivered";
  initialSection?: "balcao" | "mesa";
  onBack?: () => void;
  onStartSale?: () => void;
} = {}) {
  return (
    <OperatorContext.Provider
      value={{
        credential,
        ready: true,
        operator: {
          operatorId: "TEST",
          name: "Colaborador fictício",
          role,
          units,
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <PresencialPage
        onBack={onBack}
        onStartSale={onStartSale}
        initialView={initialView}
        initialStage={initialStage}
        initialSection={initialSection}
      />
    </OperatorContext.Provider>
  );
}
const pedido = (title: string) => {
  const article = screen.getByRole("article", { name: title });
  const card = within(article);
  const expand = card.queryByRole("button", { name: /^Expandir pedido/ });
  if (
    article.hasAttribute("data-table-order-card") ||
    article.hasAttribute("data-counter-order-card")
  )
    return expand ?? card.getByRole("button", { name: /^Recolher pedido/ });
  if (expand) fireEvent.click(expand);
  return card.getByRole("button", { name: /^Pedido(?: |$)/ });
};

describe("DEC472 — ficha do Balcão com ações únicas", () => {
  it.each(["consumo_local", "retirada", "delivery"])(
    "DEC513 %s mantém Entrega somente nas modalidades aplicáveis mesmo com transferência liberada",
    (modalidade) => {
      const previous = transport.read.getMockImplementation()!;
      transport.read.mockImplementation((name, args) =>
        name === "venda/presencial:list"
          ? paginated([{ ...summary, modalidade }])
          : previous(name, args),
      );
      transport.changeDetail = {
        changes: [],
        cancelled: false,
        items: [],
        canAuthorize: false,
        canChangeFulfillment: true,
        fulfillmentOptions: { eligible: true },
      };
      render(view());
      fireEvent.click(pedido("Pedido #0002"));
      const card = screen.getByRole("article", { name: "Pedido #0002" });
      const delivery = within(card).queryByRole("button", {
        name: "Alterar entrega",
      });
      if (modalidade === "consumo_local") {
        expect(delivery).toBeNull();
        expect(within(card).queryByText("Entrega")).toBeNull();
      } else {
        expect(delivery).toBeTruthy();
        expect(within(card).getByText("Entrega")).toBeTruthy();
      }
      expect(transport.mutate).not.toHaveBeenCalled();
    },
  );
  it.each(["delivered", "completed"])(
    "DEC474 texto de %s usa o fato físico em vez do status legado pronto",
    (journeyStage) => {
      const previous = transport.read.getMockImplementation()!;
      transport.read.mockImplementation((name, args) =>
        name === "venda/presencial:list"
          ? paginated([{ ...summary, status: "pronto", journeyStage }])
          : previous(name, args),
      );
      render(view());
      expect(screen.getByText("Entregue")).toBeTruthy();
      expect(screen.queryByText("Consumo no local · Entregue")).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Confirmar retirada" }),
      ).toBeNull();
    },
  );
  it("DEC474 retirada concluída libera snapshot selecionado da fila Prontos", () => {
    let pickedUp = false;
    transport.pickup.mockImplementation(() => {
      pickedUp = true;
    });
    const previous = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) =>
      name === "venda/presencial:list"
        ? paginated(
            pickedUp
              ? []
              : [{ ...summary, status: "pronto", journeyStage: "ready" }],
          )
        : previous(name, args),
    );
    render(view({ initialStage: "ready", initialSection: "balcao" }));
    const card = screen.getByRole("article", { name: "Pedido #0002" });
    fireEvent.click(pedido("Pedido #0002"));
    fireEvent.click(
      within(card).getByRole("button", { name: "Confirmar retirada" }),
    );
    expect(screen.queryByRole("article", { name: "Pedido #0002" })).toBeNull();
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it.each([true, false, undefined])(
    "mantém impressão no cabeçalho com produção %j e itens imediatos sem antecipar histórico",
    (productionForwarded) => {
      const original = transport.read.getMockImplementation();
      transport.read.mockImplementation((name, args) =>
        name === "venda/presencial:list"
          ? paginated([
              {
                ...summary,
                cardSummary: {
                  ...summary.cardSummary,
                  productionForwarded,
                  phone: "69999990000",
                  payment: {
                    method: "credit",
                    collectionAt: "counter",
                    cashChange: null,
                    cashTenderCents: null,
                    changeCents: null,
                  },
                },
              },
            ])
          : original!(name, args),
      );
      render(view());
      const card = screen.getByRole("article", { name: "Pedido #0002" });
      expect(within(card).queryByText("69999990000")).toBeNull();
      fireEvent.click(pedido("Pedido #0002"));
      expect(
        within(card).getByRole("button", { name: "Editar Misto Quente" }),
      ).toBeTruthy();
      expect(within(card).getByText("69999990000")).toBeTruthy();
      // DEC473: the saved method remains in the dedicated payment screen.
      expect(within(card).queryByText("Crédito · no balcão")).toBeNull();
      expect(
        within(card).queryByRole("button", {
          name: "Alterar forma de pagamento",
        }),
      ).toBeNull();
      expect(
        within(card).queryByRole("button", {
          name: "Imprimir ficha da cozinha",
        }),
      ).toBeNull();
      expect(within(card).getAllByRole("button", { name: /^Imprimir pedido.*0002$/ })).toHaveLength(1);
      fireEvent.click(
        within(card).getByRole("button", { name: "Ações do pedido" }),
      );
      const orderActions = within(screen.getByRole("dialog", { name: "Ações do pedido" }));
      fireEvent.click(orderActions.getByRole("button", { name: "Outras ações" }));
      expect(
        orderActions.queryByRole("button", { name: /Imprimir/ }),
      ).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
      expect(
        within(card).getAllByRole("button", { name: "Adicionar itens" }),
      ).toHaveLength(1);
      expect(
        within(card).getAllByRole("button", { name: "Ações do pedido" }),
      ).toHaveLength(1);
      expect(
        within(card).queryByRole("button", { name: /^Pedido/ }),
      ).toBeNull();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "venda/presencial:events",
        ),
      ).toBe(false);
      fireEvent.click(within(card).getByRole("button", { name: "Histórico" }));
      expect(screen.getByText("Pedido aberto")).toBeTruthy();
      expect(screen.queryByText("Pago")).toBeNull();
      expect(transport.mutate).not.toHaveBeenCalled();
    },
  );
});
function choosePresencialQueue(label: string) {
  fireEvent.click(screen.getByRole("button", { name: /^Escolher fila de / }));
  fireEvent.click(
    screen.getByRole("button", {
      name:
        label === "Mesas"
          ? "Mapa de mesas"
          : label === "Balcão"
            ? "Todos do balcão"
            : label,
    }),
  );
}
describe("DEC-CATALOGO-253: consulta Presencial com DNA do Cardápio", () => {
  it("DEC443 histórico apresenta fechamento vazio com colaborador e mantém cancelamentos anteriores", () => {
    const original = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "venda/presencial:events"
        ? paginated([
            {
              id: "old",
              tipo: "pedido_cancelado",
              colaborador: "Colaborador anterior",
              horario: "2026-10-05T12:00:00.000Z",
            },
            {
              id: "empty",
              tipo: "comanda_fechada_sem_consumo",
              colaborador: "Ana da mesa",
              horario: "2026-10-23T12:30:00.000Z",
            },
          ])
        : original(name, args),
    );
    render(view());
    fireEvent.click(pedido("Pedido #0002"));
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    const event = screen.getByText("Fechada sem consumo").parentElement!;
    expect(event.textContent).toContain("Ana da mesa");
    expect(event.querySelector("time")?.getAttribute("dateTime")).toBe(
      "2026-10-23T12:30:00.000Z",
    );
    expect(screen.getByText("Pedido cancelado")).toBeTruthy();
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it("DEC-340: expande histórico presencial com a mesma unidade e sem antecipar serviço", () => {
    const original = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "operations/fulfillment:detail"
        ? {
            state: "forwarded",
            cancelled: false,
            changed: false,
            items: [
              {
                key: "item",
                name: "Misto Quente",
                quantity: 2,
                prepared: true,
                details: [],
              },
            ],
            checkedKeys: [],
            numbers: [],
            basketIssue: "",
            impediment: "",
            sender: { actor: { name: "Colaborador fictício" }, at: 100 },
            owner: null,
            released: null,
            service: null,
            destination: "counter",
            events: [],
            canAct: false,
            canServe: false,
          }
        : original(name, args),
    );
    render(view());
    expect(screen.queryByLabelText("Resumo das etapas do pedido")).toBeNull();
    fireEvent.click(pedido("Pedido #0002"));
    expect(screen.queryByRole("list", { name: "Etapas do pedido" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Confirmar retirada" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(
      within(
        screen.getByRole("list", { name: "Histórico do pedido" }),
      ).getByRole("listitem", { name: "Encaminhado: Concluído" }),
    ).toBeTruthy();
    expect(
      within(
        screen.getByRole("list", { name: "Histórico do pedido" }),
      ).getByRole("listitem", { name: "Pronto: Concluído" }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole("list", { name: "Histórico do pedido" }))
        .getAllByRole("listitem")
        .filter((item) => item.dataset.progressState === "pending"),
    ).toHaveLength(1);
    expect(transport.read).toHaveBeenCalledWith(
      "operations/fulfillment:detail",
      {
        credential: "a".repeat(64),
        unit: "matriz",
        order: { kind: "presencial", pedidoId: "order" },
      },
    );
    expect(transport.mutate).not.toHaveBeenCalled();
  }, 20000);
  it("DEC472 mantém dados reais, inclusão contextual, histórico e navegação sem gravar", () => {
    const onBack = vi.fn(),
      onStartSale = vi.fn();
    render(view({ onBack, onStartSale }));
    expect(screen.getByRole("heading", { name: "Balcão" })).toBeTruthy();
    expect(screen.queryByText(/Bem tostado/)).toBeNull();
    fireEvent.click(pedido("Pedido #0002"));
    expect(pedido("Pedido #0002").getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Cliente no balcão")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Editar Misto Quente" }),
    ).toBeTruthy();
    expect(screen.getByText(/Bem tostado/)).toBeTruthy();
    expect(screen.getByText(/01 un. Queijo/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(screen.getByText("Pedido aberto")).toBeTruthy();
    expect(screen.getByText(/Colaborador fictício/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(pedido("Pedido #0002"));
    expect(
      screen.queryByRole("button", { name: "Editar Misto Quente" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Novo atendimento no PDV" }),
    );
    expect(onStartSale).toHaveBeenCalledOnce();
    expect(transport.mutate).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(onBack).toHaveBeenCalledOnce();
  });
  it("DEC440 abre somente o mapa por atalho e retorna da mesa sem escrever", () => {
    render(view({ initialView: "mesa" }));
    expect(
      screen.getByRole("button", { name: /^Escolher fila de / }).textContent,
    ).toContain("Mapa de mesas");
    expect(screen.getByRole("region", { name: "Mapa de mesas" })).toBeTruthy();
    expect(screen.queryByRole("article", { name: "Pedido #0003" })).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Navegar entre etapas" }),
    ).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "venda/presencial:list",
      ),
    ).toBe(false);
    fireEvent.click(
      screen.getByRole("button", { name: /^Mesa 07 · Salão, ocupada/ }),
    );
    expect(screen.getByRole("heading", { name: "Mesa 7" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar para Mesas" }));
    expect(screen.getByRole("region", { name: "Mapa de mesas" })).toBeTruthy();
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it("DEC441 nova entrada geral descarta Servidos e permite escolher a fila novamente", () => {
    const { rerender } = render(
      view({ initialStage: "served", initialSection: "mesa" }),
    );
    expect(
      screen.getByRole("button", { name: /^Escolher fila de / }).textContent,
    ).toContain("Servidos");
    expect(screen.queryByRole("region", { name: "Mapa de mesas" })).toBeNull();
    rerender(view({ initialView: "mesa" }));
    expect(screen.getByRole("region", { name: "Mapa de mesas" })).toBeTruthy();
    expect(
      screen.queryByRole("navigation", { name: "Navegar entre etapas" }),
    ).toBeNull();
    choosePresencialQueue("Servidos");
    expect(screen.queryByRole("region", { name: "Mapa de mesas" })).toBeNull();
    expect(
      screen.getByRole("button", { name: /^Escolher fila de / }).textContent,
    ).toContain("Servidos");
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it.each([
    ["filial-1", "Filial"],
    ["*", "Matriz"],
  ])("%s envia unidade concreta e credencial às consultas", (unit, label) => {
    render(view({ units: [unit] }));
    expect(screen.getByText(`Unidade: ${label}`)).toBeTruthy();
    expect(screen.queryByRole("img", { name: `Unidade: ${label}` })).toBeNull();
    expect(transport.read).toHaveBeenCalledWith(
      "venda/presencial:list",
      expect.objectContaining({
        credential: "a".repeat(64),
        unit: unit === "*" ? "matriz" : unit,
      }),
    );
  });
  it("troca de credencial descarta o detalhe e a aba privada anterior", () => {
    const { rerender } = render(view());
    choosePresencialQueue("Servidos");
    fireEvent.click(pedido("Pedido #0003"));
    rerender(view({ credential: "b".repeat(64) }));
    expect(
      screen.queryByRole("button", { name: "Editar Misto Quente" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: /^Escolher fila de / }).textContent,
    ).toContain("Todos do balcão");
  });
  it("nega Produção antes de consultar dados privados", () => {
    render(view({ role: "producao" }));
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("página intermediária vazia permite avançar e trocar aba reinicia o cursor", () => {
    transport.read.mockImplementation(
      (
        name: string,
        args: { view: string; paginationOpts: { cursor: string | null } },
      ) =>
        name.endsWith(":list")
          ? args.view === "balcao" && args.paginationOpts.cursor === null
            ? paginated([], false, "next")
            : paginated([summary])
          : undefined,
    );
    render(view());
    expect(screen.queryByText("Nenhum pedido em andamento")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(pedido("Pedido #0002")).toBeTruthy();
    choosePresencialQueue("Histórico");
    expect(
      transport.read.mock.calls
        .filter(([name]) => name === "venda/presencial:list")
        .at(-1),
    ).toEqual([
      "venda/presencial:list",
      expect.objectContaining({
        view: "history",
        paginationOpts: { cursor: null, numItems: 20 },
      }),
    ]);
  });
  it("DEC-CATALOGO-333: conserva página carregada e uma única expansão quando pedido muda de página", () => {
    const defaultRead = transport.read.getMockImplementation()!;
    const second = { ...summary, id: "second", numero: "0004" };
    let moved = false;
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts?: { cursor: string | null } }) => {
        if (name === "venda/presencial:list")
          return args.paginationOpts?.cursor
            ? paginated(moved ? [] : [second])
            : paginated(moved ? [summary, second] : [summary], moved, "next");
        return defaultRead(name, args);
      },
    );
    const { rerender } = render(view());
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "venda/presencial:detail",
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    fireEvent.click(pedido("Pedido #0004"));
    expect(
      screen.getByRole("button", { name: "Editar Misto Quente" }),
    ).toBeTruthy();
    moved = true;
    rerender(view());
    expect(
      screen.getAllByRole("article", { name: "Pedido #0004" }),
    ).toHaveLength(1);
    expect(pedido("Pedido #0004").getAttribute("aria-expanded")).toBe("true");
    expect(
      screen.getByRole("button", { name: "Editar Misto Quente" }),
    ).toBeTruthy();
    expect(document.querySelectorAll("button button")).toHaveLength(0);
    fireEvent.click(pedido("Pedido #0002"));
    expect(pedido("Pedido #0002").getAttribute("aria-expanded")).toBe("true");
    expect(pedido("Pedido #0004").getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #0002" }),
    );
    expect(
      screen.queryByRole("button", { name: "Editar Misto Quente" }),
    ).toBeNull();
    expect(pedido("Pedido #0002").getAttribute("aria-expanded")).toBe("false");
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it("revogação no servidor remove também páginas carregadas anteriormente", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    let forbidden = false;
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts: { cursor: string | null } }) => {
        if (!name.endsWith(":list")) return undefined;
        if (forbidden) throw new ConvexError("client_forbidden");
        return args.paginationOpts.cursor
          ? paginated([])
          : paginated([summary], false, "next");
      },
    );
    const { rerender } = render(view());
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    forbidden = true;
    rerender(view());
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(screen.queryByRole("article", { name: "Pedido #0002" })).toBeNull();
    forbidden = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(pedido("Pedido #0002")).toBeTruthy();
  });
  it("paginação de eventos mantém autoria e horário sem inventar estados futuros", () => {
    const defaultRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts: { cursor: string | null } }) =>
        name === "venda/presencial:events"
          ? args.paginationOpts.cursor
            ? paginated([
                {
                  id: "end",
                  tipo: "venda_fechada",
                  colaborador: "Caixa fictício",
                  horario: "2026-10-05T13:00:00.000Z",
                },
              ])
            : paginated(
                [
                  {
                    id: "start",
                    tipo: "pedido_criado",
                    colaborador: "Atendente fictício",
                    horario: "2026-10-05T12:00:00.000Z",
                  },
                ],
                false,
                "events-next",
              )
          : defaultRead(name, args),
    );
    render(view());
    fireEvent.click(pedido("Pedido #0002"));
    const historyToggle = screen.getByRole("button", {
      name: "Histórico",
    });
    fireEvent.click(historyToggle);
    const timeline = screen.getByRole("dialog", {
      name: "Histórico do pedido",
    });
    fireEvent.click(
      within(timeline).getByRole("button", { name: "Carregar mais" }),
    );
    expect(within(timeline).getByText("Pedido aberto")).toBeTruthy();
    expect(within(timeline).getByText("Venda fechada")).toBeTruthy();
    expect(within(timeline).getByText(/Caixa fictício/)).toBeTruthy();
    expect(
      timeline.querySelectorAll("[data-history-content] time"),
    ).toHaveLength(2);
    expect(
      timeline.querySelectorAll("[data-history-record] > div > time"),
    ).toHaveLength(2);
  });
});

describe("DEC-CATALOGO-263: atalhos de situação presencial", () => {
  it("DEC442 Servidos tem ficha limpa e volta ao mapa sem sair do setor", () => {
    const back = vi.fn();
    render(
      view({ initialStage: "served", initialSection: "mesa", onBack: back }),
    );
    expect(
      document
        .querySelector("[data-order-queue-layout]")
        ?.getAttribute("data-order-queue-layout"),
    ).toBe("list");
    expect(document.querySelector("[data-table-order-card]")).toBeTruthy();
    expect(
      screen.queryByRole("navigation", { name: "Navegar entre etapas" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar para Mesas" }));
    expect(screen.getByRole("region", { name: "Mapa de mesas" })).toBeTruthy();
    expect(back).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const menu = within(
      screen.getByRole("dialog", { name: "Menu de operações" }),
    );
    expect(menu.getByRole("button", { name: "Mapa de mesas" })).toBeTruthy();
    fireEvent.click(menu.getByRole("button", { name: "Servidos" }));
    expect(screen.queryByRole("region", { name: "Mapa de mesas" })).toBeNull();
    expect(
      screen.getByRole("button", { name: /^Escolher fila de/ }).textContent,
    ).toContain("Servidos");
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it.each([
    ["served", "mesa"],
    ["delivered", "balcao"],
  ] as const)(
    "DEC373: entrada direta em %s mantém o canal ao consultar Concluídos",
    (initialStage, section) => {
      render(view({ initialStage }));
      if (initialStage === "served") choosePresencialQueue("Concluídos");
      else
        fireEvent.click(
          screen.getByRole("button", { name: "Ir para Concluídos" }),
        );
      expect(transport.read).toHaveBeenCalledWith(
        "venda/presencial:list",
        expect.objectContaining({ view: "completed", section }),
      );
      expect(transport.mutate).not.toHaveBeenCalled();
    },
  );
  it.each(["balcao", "mesa"] as const)(
    "DEC373: rodapé conserva %s, filtros e navegação sem gravar",
    (initialSection) => {
      render(view({ initialStage: "ready", initialSection }));
      const footer = within(
        screen.getByRole("navigation", { name: "Navegar entre etapas" }),
      );
      const destination = initialSection === "mesa" ? "Servidos" : "Entregues";
      expect(
        footer.getByRole("button", { name: `Ir para ${destination}` }),
      ).toBeTruthy();
      expect(
        footer.queryByRole("button", {
          name: `Ir para ${initialSection === "mesa" ? "Entregues" : "Servidos"}`,
        }),
      ).toBeNull();
      fireEvent.click(
        footer.getByRole("button", { name: "Ir para Em preparo" }),
      );
      expect(transport.read).toHaveBeenCalledWith(
        "venda/presencial:list",
        expect.objectContaining({ section: initialSection, view: "preparing" }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Ir para Prontos" }));
      fireEvent.click(
        screen.getByRole("button", { name: `Ir para ${destination}` }),
      );
      expect(transport.read).toHaveBeenCalledWith(
        "venda/presencial:list",
        expect.objectContaining({
          section: initialSection,
          view: initialSection === "mesa" ? "served" : "delivered",
        }),
      );
      if (initialSection === "mesa") {
        expect(
          screen.queryByRole("navigation", { name: "Navegar entre etapas" }),
        ).toBeNull();
        choosePresencialQueue("Concluídos");
        expect(transport.read).toHaveBeenCalledWith(
          "venda/presencial:list",
          expect.objectContaining({ view: "completed", section: "mesa" }),
        );
      } else
        expect(
          screen.getByRole("button", { name: "Ir para Concluídos" }),
        ).toBeTruthy();
      expect(transport.mutate).not.toHaveBeenCalled();
    },
  );
  it("DEC373: consulta conjunta não transforma Entregues e Servidos em etapas sucessivas", () => {
    render(view({ initialStage: "ready" }));
    const footer = within(
      screen.getByRole("navigation", { name: "Navegar entre etapas" }),
    );
    expect(
      footer.getByRole("button", { name: "Ir para Em preparo" }),
    ).toBeTruthy();
    expect(
      footer.queryByRole("button", { name: "Ir para Entregues" }),
    ).toBeNull();
    expect(
      footer.queryByRole("button", { name: "Ir para Servidos" }),
    ).toBeNull();
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it.each([
    ["balcao", "Balcão", "open", "Abertos"],
    ["balcao", "Balcão", "preparing", "Em preparo"],
    ["balcao", "Balcão", "ready", "Prontos"],
    ["mesa", "Mesas", "open", "Abertos"],
    ["mesa", "Mesas", "preparing", "Em preparo"],
    ["mesa", "Mesas", "ready", "Prontos"],
  ] as const)(
    "DEC-CATALOGO-267: %s mantém a origem em %s (%s)",
    (initialSection, label, initialStage, stageLabel) => {
      render(view({ initialSection, initialStage }));
      expect(screen.getByRole("heading", { name: label })).toBeTruthy();
      expect(
        screen.getByRole("button", { name: /^Escolher fila de / }).textContent,
      ).toContain(stageLabel);
      expect(
        transport.read.mock.calls.some(
          ([name, args]) =>
            name === "venda/presencial:list" &&
            args.view === initialStage &&
            args.section === initialSection,
        ),
      ).toBe(true);
      choosePresencialQueue(initialSection === "mesa" ? "Mesas" : "Balcão");
      if (initialSection === "mesa") {
        expect(
          screen.getByRole("region", { name: "Mapa de mesas" }),
        ).toBeTruthy();
        expect(transport.read).toHaveBeenCalledWith(
          "venda/mesas:tables",
          expect.objectContaining({
            unit: "matriz",
            credential: "a".repeat(64),
          }),
        );
      } else
        expect(
          transport.read.mock.calls.some(
            ([name, args]) =>
              name === "venda/presencial:list" &&
              args.view === initialSection &&
              args.section === undefined,
          ),
        ).toBe(true);
      expect(transport.mutate).not.toHaveBeenCalled();
    },
  );
  it("DEC-CATALOGO-267: preserva o grupo Mesas na próxima página e no retorno do detalhe", () => {
    const defaultRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts?: { cursor?: string | null } }) => {
        if (name === "venda/presencial:list")
          return args.paginationOpts?.cursor
            ? paginated([{ ...summary, modalidade: "mesa" }])
            : paginated([], false, "next-table-page");
        return defaultRead(name, args);
      },
    );
    render(view({ initialSection: "mesa", initialStage: "ready" }));
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name === "venda/presencial:list" &&
          args.section === "mesa" &&
          args.view === "ready" &&
          args.paginationOpts.cursor === "next-table-page",
      ),
    ).toBe(true);
    fireEvent.click(pedido("Pedido #0002"));
    fireEvent.click(pedido("Pedido #0002"));
    expect(
      screen.getByRole("button", { name: /^Escolher fila de / }).textContent,
    ).toContain("Prontos");
    expect(
      transport.read.mock.calls
        .filter(([name]) => name === "venda/presencial:list")
        .every(([, args]) => args.section === "mesa" && args.view === "ready"),
    ).toBe(true);
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it("consulta a situação exata e permite limpar o filtro sem gravar", () => {
    render(view({ initialStage: "preparing" }));
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name === "venda/presencial:list" && args.view === "preparing",
      ),
    ).toBe(true);
    expect(screen.getByRole("heading", { name: "Presencial" })).toBeTruthy();
    choosePresencialQueue("Balcão");
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name === "venda/presencial:list" && args.view === "balcao",
      ),
    ).toBe(true);
    expect(transport.mutate).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-331: título seletor presencial", () => {
  it("reúne apenas os três destinos aprovados e mantém contagem e atualização separadas", () => {
    queueNotices.read.mockReturnValue({
      data: {
        queues: [
          { value: "balcao", count: 4, unread: true, available: true },
          { value: "mesa", count: 2, unread: false, available: true },
          { value: "history", count: null, unread: false, available: true },
        ],
      },
    });
    render(view());
    expect(
      screen.queryByRole("navigation", { name: "Consulta presencial" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Escolher fila de / }));
    const dialog = screen.getByRole("dialog", { name: /^Etapas de / });
    expect(
      within(dialog).getByRole("button", { name: "Todos do balcão" })
        .textContent,
    ).toContain("Novo");
    expect(
      within(dialog).getByRole("button", { name: "Todos do balcão" })
        .textContent,
    ).toContain("4");
    expect(
      within(dialog).getByRole("button", { name: "Mapa de mesas" }).textContent,
    ).toBe("Mapa de mesas");
    expect(
      within(dialog).getByRole("button", { name: "Histórico" }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("button", { name: "Em preparo" }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("button", { name: "Entregues" }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("button", { name: "Servidos" }),
    ).toBeTruthy();
    expect(
      within(dialog).getByRole("button", { name: "Concluídos" }),
    ).toBeTruthy();
    expect(transport.mutate).not.toHaveBeenCalled();
  });

  it("reconhece apenas as páginas efetivamente consultadas e mantém a seção do filtro", () => {
    const first = { key: "presencial:order", revision: "one" };
    const next = { key: "presencial:next", revision: "two" };
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts?: { cursor: string | null } }) =>
        name === "venda/presencial:list"
          ? args.paginationOpts?.cursor
            ? paginated([
                { ...summary, id: "next", numero: "0004", noticeToken: next },
              ])
            : paginated(
                [{ ...summary, noticeToken: first }],
                false,
                "next-page",
              )
          : undefined,
    );
    render(view({ initialStage: "ready", initialSection: "balcao" }));
    expect(queueNotices.viewed).toHaveBeenCalledWith(
      expect.objectContaining({
        context: "presencial",
        section: "balcao",
        unit: "matriz",
      }),
      "ready",
      [first],
    );
    expect(
      queueNotices.viewed.mock.calls.some(([, , tokens]) =>
        tokens?.includes(next),
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(queueNotices.viewed).toHaveBeenCalledWith(
      expect.objectContaining({ context: "presencial", section: "balcao" }),
      "ready",
      [next],
    );
    expect(transport.mutate).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-335 — consulta presencial", () => {
  it.each(
    [false, true].flatMap((night) =>
      (["balcao", "mesa"] as const).map((section) => [night, section] as const),
    ),
  )(
    "DEC489 %s pesquisa com dois toques preserva campo e retorna à lupa; seção=%s",
    (night, section) => {
      document.documentElement.classList.toggle("dark", night);
      render(
        view({
          initialView: section,
          initialSection: section,
          initialStage: section === "mesa" ? "served" : "open",
        }),
      );
      const trigger = screen.getByRole("button", {
        name: "Pesquisar nome ou pedido",
      });
      fireEvent.click(trigger);
      const input = screen.getByRole("searchbox");
      fireEvent.change(input, { target: { value: "Ana" } });
      fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
      expect(screen.getByRole("searchbox")).toBe(input);
      expect((input as HTMLInputElement).value).toBe("");
      expect(document.activeElement).toBe(input);
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
      expect(screen.queryByRole("searchbox")).toBeNull();
      expect(document.activeElement).toBe(trigger);
      expect(trigger.getAttribute("aria-expanded")).toBe("false");
      expect(transport.mutate).not.toHaveBeenCalled();
    },
  );
  it("DEC439 abre a busca com foco e Escape limpa o filtro e retorna à lupa", () => {
    render(view());
    expect(screen.queryByRole("searchbox")).toBeNull();
    const trigger = screen.getByRole("button", {
      name: "Pesquisar nome ou pedido",
    });
    expect(trigger.closest("header")).toBeTruthy();
    fireEvent.click(trigger);
    const search = screen.getByRole("searchbox", {
      name: "Nome, celular ou pedido",
    });
    expect(document.activeElement).toBe(search);
    fireEvent.change(search, { target: { value: "Ana" } });
    fireEvent.keyDown(search, { key: "Escape" });
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    const latest = transport.read.mock.calls
      .filter(([name]) => name === "venda/presencial:list")
      .at(-1)?.[1];
    expect(latest).toMatchObject({
      view: "balcao",
      paginationOpts: { numItems: 20, cursor: null },
    });
    expect(latest).not.toHaveProperty("search");
    expect(transport.mutate).not.toHaveBeenCalled();
  });

  it("DEC490 consulta entre etapas no servidor, preservando a ficha anterior ao fechar a busca", () => {
    transport.read.mockImplementation(
      (name: string, args: { search?: string }) =>
        name === "venda/presencial:list"
          ? paginated(args.search ? [] : [summary])
          : undefined,
    );
    render(view());
    fireEvent.click(pedido("Pedido #0002"));
    fireEvent.click(
      screen.getByRole("button", { name: "Pesquisar nome ou pedido" }),
    );
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Nome, celular ou pedido" }),
      { target: { value: "Ana" } },
    );
    expect(transport.read).toHaveBeenCalledWith(
      "operations/orderSearch:search",
      expect.objectContaining({
        search: "Ana",
        paginationOpts: { numItems: 20, cursor: null },
        context: "balcao",
        unit: "matriz",
      }),
    );
    expect(screen.queryByRole("article", { name: "Pedido #0002" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
    expect(screen.getByRole("article", { name: "Pedido #0002" })).toBeTruthy();
    expect(transport.mutate).not.toHaveBeenCalled();
  });
});

it.each(["mesa", "balcao"] as const)(
  "DEC439 %s integra etapa e menu único com formato e PDV sem gravar",
  (section) => {
    const start = vi.fn();
    render(
      view({
        initialSection: section,
        initialStage: section === "mesa" ? "served" : "delivered",
        onStartSale: start,
      }),
    );
    const title = section === "mesa" ? "Mesas" : "Balcão";
    const heading = screen.getByRole("heading", { name: title });
    expect(heading.className).toContain("22px");
    expect(screen.queryByRole("button", { name: "PDV" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Limpar filtro" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Aparência e zoom" }),
    ).toBeNull();
    expect(screen.getByRole("button", { name: "Menu" })).toBeTruthy();
    expect(
      screen.queryByRole("group", { name: "Formato dos pedidos" }),
    ).toBeNull();
    expect(
      heading
        .closest("header")
        ?.contains(
          screen.getByRole("button", { name: `Escolher fila de ${title}` }),
        ),
    ).toBe(true);
    expect(
      screen.queryByRole("button", { name: `Opções de ${title}` }),
    ).toBeNull();
    expect(screen.queryByRole("searchbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const menu = screen.getByRole("dialog", { name: "Menu de operações" });
    expect(
      within(menu).getByRole("group", { name: "Formato dos pedidos" }),
    ).toBeTruthy();
    expect(within(menu).getByText("Nesta tela")).toBeTruthy();
    expect(within(menu).getByText("Geral")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Novo atendimento no PDV" }),
    );
    expect(start).toHaveBeenCalledOnce();
    expect(transport.mutate).not.toHaveBeenCalled();
  },
);

it("DEC438 compartilha Cardápio e central autorizados e conserva conversas da etapa", () => {
  const original = transport.read.getMockImplementation()!,
    openHistory = vi.fn();
  transport.read.mockImplementation((name: string, args: unknown) =>
    name === "operations/manualChannels:read"
      ? { share: true, catalogUrl: "https://example.test/cardapio" }
      : name === "operations/stageConversations:available"
        ? true
        : original(name, args),
  );
  render(
    <OperationalNavigationContext.Provider
      value={{ page: "presencial", navigate: vi.fn(), openHistory }}
    >
      {view({ initialSection: "mesa", initialStage: "served" })}
    </OperationalNavigationContext.Provider>,
  );
  expect(
    screen.getByRole("button", { name: "Compartilhar cardápio" }),
  ).toBeTruthy();
  const header = screen
    .getByRole("heading", { name: "Mesas" })
    .closest("header")!;
  const shortcuts = header.querySelector(
    "[data-operational-header-shortcuts]",
  )!;
  expect(
    [...shortcuts.querySelectorAll("button")].map((button) =>
      button.getAttribute("aria-label"),
    ),
  ).toEqual([
    "Busca geral",
    "Conversas de Servidos",
    "Compartilhar cardápio",
    "Pesquisar nome ou pedido",
    "Menu",
  ]);
  expect(
    header.contains(
      screen.getByRole("button", { name: "Conversas de Servidos" }),
    ),
  ).toBe(true);
  expect(screen.queryByText("Mensagens")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Conversas de Servidos" }),
  );
  expect(transport.read).toHaveBeenCalledWith(
    "operations/stageConversations:page",
    expect.objectContaining({
      selection: { kind: "presencial", view: "served", section: "mesa" },
      unit: "matriz",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Fechar conversas" }));
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  expect(screen.getByRole("button", { name: "Saúde do sistema" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Ajuda" })).toBeTruthy();
  expect(screen.queryByText("Aparência e zoom")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Histórico e central" }));
  expect(openHistory).toHaveBeenCalledOnce();
  expect(transport.mutate).not.toHaveBeenCalled();
});

it("DEC480 Balcão renova total e etapa sem recolher a ficha que saiu da fila", () => {
  const previous = transport.read.getMockImplementation()!;
  let moved = false;
  let current = {
    ...summary,
    total: 69,
    status: "em_producao",
    cardSummary: {
      ...summary.cardSummary,
      totalCents: 6900,
      productionForwarded: true,
    },
  };
  transport.read.mockImplementation((name: string, args: unknown) =>
    name === "venda/presencial:selectedSummary"
      ? current
      : name === "venda/presencial:list"
        ? paginated(moved ? [] : [summary])
        : previous(name, args),
  );
  const ui = render(view());
  expect(
    transport.read.mock.calls.some(
      ([name]) => name === "venda/presencial:selectedSummary",
    ),
  ).toBe(false);
  fireEvent.click(pedido("Pedido #0002"));
  const card = screen.getByRole("article", { name: "Pedido #0002" });
  moved = true;
  ui.rerender(view());
  expect(screen.getByRole("article", { name: "Pedido #0002" })).toBe(card);
  expect(
    within(card)
      .getByRole("button", { name: "Recolher pedido #0002" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  expect(card.textContent).toMatch(/69,00/);
  expect(card.textContent).toContain("Em produção");
  current = {
    ...current,
    total: 78,
    cardSummary: { ...current.cardSummary, totalCents: 7800 },
  };
  ui.rerender(view());
  expect(card.textContent).toMatch(/78,00/);
  expect(transport.mutate).not.toHaveBeenCalled();
});

it.each([false, true])(
  "DEC481 Abertos omite repetição, conserva quantidade e revela diferença de etapa, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const previous = transport.read.getMockImplementation()!;
    let status = "aberto";
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "venda/presencial:list"
        ? paginated([{ ...summary, status }])
        : previous(name, args),
    );
    const ui = render(view({ initialStage: "open", initialSection: "balcao" }));
    const card = screen.getByRole("article", { name: "Pedido #0002" });
    expect(within(card).queryByText("Aberto")).toBeNull();
    expect(card.textContent).toContain("02 itens");
    expect(
      card.querySelector("[data-order-card-status-line]")?.textContent,
    ).not.toMatch(/^\s*·/);
    status = "em_producao";
    ui.rerender(view({ initialStage: "open", initialSection: "balcao" }));
    expect(within(card).getByText("Em produção")).toBeTruthy();
    expect(transport.mutate).not.toHaveBeenCalled();
    document.documentElement.classList.remove("dark");
  },
);

it("DEC481 Mesas omite apenas Aberto e conserva a identificação da mesa sem separador órfão", () => {
  const previous = transport.read.getMockImplementation()!;
  transport.read.mockImplementation((name: string, args: unknown) =>
    name === "venda/presencial:list"
      ? paginated([
          { ...summary, modalidade: "mesa", mesaNumero: 7, mesaArea: "salao" },
        ])
      : previous(name, args),
  );
  render(view({ initialStage: "open", initialSection: "mesa" }));
  const card = screen.getByRole("article", { name: "Pedido #0002" });
  expect(within(card).getByText("Mesa 07")).toBeTruthy();
  fireEvent.click(pedido("Pedido #0002"));
  expect(within(card).getByText("Salão 07")).toBeTruthy();
  expect(within(card).queryByText(/Aberto/)).toBeNull();
  expect(card.textContent).not.toContain("Salão 07 ·");
  expect(transport.mutate).not.toHaveBeenCalled();
});

it("DEC481 Todos do balcão conserva o status pois a lista mistura etapas", () => {
  render(view());
  expect(
    within(screen.getByRole("article", { name: "Pedido #0002" })).getByText(
      "Aberto",
    ),
  ).toBeTruthy();
  expect(transport.mutate).not.toHaveBeenCalled();
});

it.each(["balcao", "mesa"] as const)(
  "DEC539 %s mantém o expansor no eixo direito sem alterar itens ou fluxo",
  (initialSection) => {
    const previous = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "venda/presencial:list"
        ? paginated([
            {
              ...summary,
              ...(initialSection === "mesa"
                ? { modalidade: "mesa", mesaNumero: 7, mesaArea: "salao" }
                : {}),
            },
          ])
        : previous(name, args),
    );
    const ui = render(view({ initialStage: "open", initialSection }));
    const card = screen.getByRole("article", { name: "Pedido #0002" });
    const expand = within(card).getByRole("button", {
      name: /Expandir pedido/,
    });
    expand.focus();
    fireEvent.click(expand);
    const collapse = within(card).getByRole("button", {
      name: /Recolher pedido/,
    });
    expect(
      card.querySelector("[data-order-card-status-row]")?.contains(collapse),
    ).toBe(true);
    expect(document.activeElement).toBe(collapse);
    expect(ui.container.querySelector("button button")).toBeNull();
    expect(transport.mutate).not.toHaveBeenCalled();
  },
);
