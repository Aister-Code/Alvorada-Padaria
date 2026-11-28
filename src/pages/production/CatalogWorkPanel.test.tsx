// @vitest-environment jsdom
// Conversation transport has its own contract suite; queue fixtures remain scoped.
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));
vi.mock("../chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ openChat: vi.fn() }),
}));
vi.mock("../operations/ProductionPrintControl", () => ({
  ProductionPrintControl: () => <button>Imprimir ficha da cozinha</button>,
}));
import {
  act,
  cleanup,
  fireEvent,
  render,
  within,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConvexError } from "convex/values";
import { getFunctionName } from "convex/server";
import { convexTest } from "convex-test";
import { writeFileSync } from "node:fs";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import { OperatorContext } from "@/auth/sessionCredential";
import type {
  PreparationDetail,
  PreparationEvent,
} from "@/convex/catalog/preparationContracts";
import { CatalogWorkPanel } from "./CatalogWorkPanel";
import { CatalogReceptionPanel } from "../whatsapp/CatalogReceptionPanel";
import { CustomerOrdersSheet } from "../catalog/_components/CustomerOrdersSheet";
import { getModulesForRole } from "../dashboard/_lib/modules";
const transport = vi.hoisted(() => ({ read: vi.fn(), advance: vi.fn() }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("@/pages/dashboard/_lib/useOperationalQueueNotices", () => ({
  useQueueRowsViewed: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) =>
    args === "skip"
      ? undefined
      : getFunctionName(reference) === "venda/presencialPreparation:queue"
        ? { page: [], isDone: true, continueCursor: "" }
        : getFunctionName(reference) === "operations/changes:detail"
          ? { changes: [], cancelled: false }
          : getFunctionName(reference) === "operations/returns:availability"
            ? {
                canApply: false,
                targets: [],
                fingerprint: "fixture",
                stage: "Em preparo",
              }
            : transport.read(getFunctionName(reference), args),
  useMutation: () => transport.advance,
}));
const credential = "b".repeat(64);
beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
async function realFixture() {
  const modules = {
    "./catalog/preparation.ts": () => import("@/convex/catalog/preparation"),
    "./_generated/api.js": () => import("@/convex/_generated/api.js"),
    "./_generated/server.js": () => import("@/convex/_generated/server.js"),
    "./auth/operators.ts": () => import("@/convex/auth/operators"),
    "./catalog/customerContexts.ts": () =>
      import("@/convex/catalog/customerContexts"),
    "./catalog/bag.ts": () => import("@/convex/catalog/bag"),
    "./catalog/delivery.ts": () => import("@/convex/catalog/delivery"),
    "./catalog/requests.ts": () => import("@/convex/catalog/requests"),
    "./catalog/tracking.ts": () => import("@/convex/catalog/tracking"),
    "./catalog/attendanceOrders.ts": () =>
      import("@/convex/catalog/attendanceOrders"),
  };
  const t = convexTest(schema, modules),
    customer = "a".repeat(64);
  await t.run(async (ctx) => {
    await ctx.db.insert("operators", {
      operatorId: "TEST-248",
      name: "Atendente fictício",
      role: "gerente",
      units: ["matriz"],
      pinHash: "pin_4826",
      active: true,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    await ctx.db.insert("products", {
      categoryId,
      documentKey: "misto",
      name: "Misto Quente",
      description: "Pão, presunto e queijo.",
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "TEST-248",
    pinHash: "pin_4826",
    credential,
  });
  const context = await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData: {
      contact: { name: "Cliente fictício", phone: "69999990000" },
      addresses: [
        {
          id: "home",
          logradouro: "Rua Um",
          numero: "10",
          bairro: "Centro",
          complemento: "",
          referencia: "",
        },
      ],
      selectedAddressId: "home",
    },
  });
  const items = [
    {
      itemKey: "misto",
      productKey: "misto",
      quantity: 2,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Bem tostado",
      expectedUnitCents: 900,
      pizza: null,
    },
  ];
  const projection = (await t.query(api.catalog.bag.preview, {
    credential: customer,
    items,
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: customer,
    requestId: "1".repeat(64),
    expectedContextVersion: context.version,
    items,
    confirm: true,
    expectedConditionsHash: projection.conditionsHash,
  });
  const destination = {
    credential: customer,
    fulfillment: "delivery" as const,
    addressId: "home",
  };
  const deliveryProjection = (await t.query(
    api.catalog.delivery.preview,
    destination,
  ))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    ...destination,
    requestId: "2".repeat(64),
    expectedContextVersion: context.version,
    confirm: true,
    expectedRatesVersion: deliveryProjection.ratesVersion,
    expectedAmountCents: deliveryProjection.amountCents,
  });
  const sent = await t.mutation(api.catalog.requests.submit, {
    credential: customer,
    operationId: "3".repeat(64),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
  const accepted = await t.mutation(api.catalog.attendanceOrders.accept, {
    credential,
    unit: "matriz",
    mode: "atendimento",
    requestId: sent.requestId,
    expectedVersion: 1,
  });
  return { t, customer, sent, accepted };
}

const orderId = "order249" as PreparationDetail["orderId"];
const detail: PreparationDetail = {
  orderId,
  protocol: "#000001",
  fulfillment: "delivery",
  acceptedAt: 1791222000000,
  sector: "cozinha",
  workVersion: 0,
  items: [
    {
      product: {
        itemKey: "pizza",
        productKey: "CATALOG-ALVORADA:PRODUCT:PIZ-S-004",
        name: "Pizza Calabresa / Moda Alvorada",
        quantity: 1,
        description: "",
        note: "Cortar em oito",
        size: "Grande",
        sizeLabel: "Tamanho",
        border: "Catupiry",
        compositions: [],
        sections: [
          {
            label: "1ª metade · Calabresa",
            description: "Muçarela, calabresa e cebola.",
            additions: ["Bacon"],
            removals: ["Sem cebola"],
          },
          {
            label: "2ª metade · Moda Alvorada",
            description: "Muçarela, presunto e tomate.",
            additions: ["2x Bacon"],
            removals: [],
          },
        ],
      },
      progress: { itemKey: "pizza", version: 0, state: "pending" },
    },
  ],
};
const queue = {
  page: [
    {
      orderId,
      protocol: "#000001",
      quantity: 1,
      acceptedAt: detail.acceptedAt,
      fulfillment: "delivery",
    },
  ],
  isDone: true,
  continueCursor: "",
};
const actor: PreparationEvent["actor"] = {
  operatorId: "operator249" as PreparationEvent["actor"]["operatorId"],
  name: "Colaborador fictício",
  role: "producao",
};
const started: PreparationEvent = {
  orderId,
  requestId: "request249" as PreparationEvent["requestId"],
  itemKey: "pizza",
  unit: "matriz",
  origin: "catalog",
  mode: "producao",
  sector: "cozinha",
  action: "start",
  previousState: "pending",
  nextState: "in_progress",
  version: 1,
  sourceVersion: 0,
  workVersion: 1,
  actor,
  timestamp: detail.acceptedAt + 1000,
};
const context = (
  role = "producao",
  units = ["matriz"],
  token = credential,
) => ({
  credential: token,
  operator: {
    operatorId: "TEST-249",
    name: "Colaborador fictício",
    role,
    units,
  },
  ready: true,
  login: vi.fn(),
  logout: vi.fn(),
});
const view = (
  role = "producao",
  sector: "cozinha" | "atendimento" = "cozinha",
  units = ["matriz"],
  token = credential,
) => (
  <OperatorContext.Provider value={context(role, units, token)}>
    <CatalogWorkPanel sector={sector} onExit={vi.fn()} />
  </OperatorContext.Provider>
);
function mockRead(value = detail) {
  transport.read.mockImplementation((name) =>
    name.endsWith(":queue")
      ? queue
      : name.endsWith(":detail")
        ? value
        : undefined,
  );
}
function openItem() {
  fireEvent.click(screen.getByRole("button", { name: /^Pedido(?:\s|$)/ }));
}
function snapshot(name: string) {
  if (process.env.CATALOG_PREPARATION_VISUAL_DIR)
    writeFileSync(
      `${process.env.CATALOG_PREPARATION_VISUAL_DIR}/alvorada-preparation249-${name}.html`,
      document.body.outerHTML,
    );
}

describe("DEC-CATALOGO-249: fila e comandos canônicos por item", () => {
  it("DEC-340: histórico único não oculta receita nem aciona preparo ao ser aberto", () => {
    mockRead();
    render(view());
    expect(screen.queryByLabelText("Resumo das etapas do pedido")).toBeNull();
    openItem();
    expect(screen.getByLabelText("Resumo das etapas do pedido")).toBeTruthy();
    expect(screen.getByText("Cortar em oito")).toBeTruthy();
    const start = screen.getByRole("button", { name: /^Iniciar preparo/ });
    expect(screen.queryByRole("list", { name: "Etapas do pedido" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(
      screen.getByRole("list", { name: "Histórico do pedido" }),
    ).toBeTruthy();
    expect(
      within(screen.getByRole("list", { name: "Histórico do pedido" }))
        .getAllByRole("listitem")
        .filter((item) => item.dataset.progressState === "pending"),
    ).toHaveLength(1);
    expect(screen.getByRole("button", { name: /^Iniciar preparo/ })).toBe(
      start,
    );
    expect(transport.advance).not.toHaveBeenCalled();
  });
  it("fluxo real conecta fila, ações, eventos públicos e remoção da fila sem alterar o recibo", async () => {
    const { t, accepted, sent, customer } = await realFixture();
    const scope = {
      credential,
      unit: "matriz" as const,
      mode: "producao" as const,
      sector: "cozinha" as const,
    };
    let queue = await t.query(api.catalog.preparation.queue, {
      ...scope,
      paginationOpts: { numItems: 20, cursor: null },
    });
    let detail = await t.query(api.catalog.preparation.detail, {
      ...scope,
      orderId: accepted.orderId,
    });
    transport.read.mockImplementation((name) =>
      name.endsWith(":queue")
        ? queue
        : name.endsWith(":detail")
          ? detail
          : undefined,
    );
    transport.advance.mockImplementation(async (args) => {
      const result = await t.mutation(api.catalog.preparation.advance, args);
      detail = await t.query(api.catalog.preparation.detail, {
        ...scope,
        orderId: accepted.orderId,
      });
      queue = await t.query(api.catalog.preparation.queue, {
        ...scope,
        paginationOpts: { numItems: 20, cursor: null },
      });
      return result;
    });
    const mounted = render(view("gerente"));
    fireEvent.click(screen.getByRole("button", { name: /^Pedido(?:\s|$)/ }));
    expect(screen.getByText("Bem tostado")).toBeTruthy();
    expect(screen.queryByText("Rua Um, 10")).toBeNull();
    expect(screen.getByText("Cliente fictício")).toBeTruthy();
    expect(detail!.items[0].progress.state).toBe("in_progress");
    expect(screen.queryByRole("button", { name: "Iniciar preparo · Misto Quente" })).toBeNull();
    expect(transport.advance).not.toHaveBeenCalled();
    mounted.rerender(view("gerente"));
    expect(
      screen
        .getAllByRole("status")
        .some((node) => node.textContent === "Em preparo"),
    ).toBe(true);
    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", {
          name: "Concluir preparo · Misto Quente",
        }),
      ),
    );
    await waitFor(() =>
      expect(detail!.items[0].progress.state).toBe("complete"),
    );
    mounted.rerender(view("gerente"));
    expect(
      screen
        .getAllByRole("status")
        .some((node) => node.textContent === "Pronto"),
    ).toBe(true);
    expect(
      await t.query(api.catalog.requests.read, {
        credential: customer,
        requestId: sent.requestId,
      }),
    ).toEqual(sent);
    const events = (await t.query(api.catalog.tracking.customerEvents, {
      credential: customer,
      requestId: sent.requestId,
      paginationOpts: { numItems: 20, cursor: null },
    }))!;
    expect(events.page.map((e) => e.kind)).toEqual([
      "submitted",
      "accepted",
      "preparing",
    ]);
    fireEvent.click(screen.getByRole("button", { name: /^Pedido(?:\s|$)/ }));
    expect(screen.getByText("Nenhum pedido em andamento")).toBeTruthy();
    cleanup();
    const history = await t.query(api.catalog.tracking.customerHistory, {
      credential: customer,
      paginationOpts: { numItems: 20, cursor: null },
    });
    const progress = await t.query(api.catalog.tracking.customerProgress, {
      credential: customer,
      requestId: sent.requestId,
    });
    transport.read.mockImplementation((name) =>
      name.endsWith(":customerHistory")
        ? history
        : name.endsWith(":customerEvents")
          ? events
          : name.endsWith(":customerProgress")
            ? progress
            : name.endsWith(":read")
              ? sent
              : undefined,
    );
    render(<CustomerOrdersSheet credential={customer} onClose={vi.fn()} />);
    expect(history?.page[0].stage).toBe("separating");
    expect(
      screen.getByText(/Em separação e conferência · 02 itens/),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: `Pedido ${sent.protocol}` }),
    );
    expect(
      screen.getAllByText("Separação e conferência").length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByText("Detalhes do pedido"));
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(screen.queryByText("Colaborador fictício")).toBeNull();
    snapshot("customer-ready");
  });
  it("reutiliza composição por metade e só confirma após resposta, bloqueando dois cliques", async () => {
    mockRead();
    let resolve!: (value: PreparationEvent) => void;
    transport.advance.mockImplementation(
      () =>
        new Promise<PreparationEvent>((done) => {
          resolve = done;
        }),
    );
    render(view());
    openItem();
    expect(
      screen.getByRole("heading", {
        level: 5,
        name: /^1ª\s+metade\s*·\s*Calabresa$/,
      }),
    ).toBeTruthy();
    expect(screen.getByText("Sem cebola")).toBeTruthy();
    expect(screen.getByText("2x Bacon")).toBeTruthy();
    expect(document.body.textContent).not.toContain("R$");
    snapshot("kitchen-pending");
    const button = screen.getByRole("button", {
      name: "Iniciar preparo · Pizza Calabresa / Moda Alvorada",
    });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(transport.advance).toHaveBeenCalledOnce();
    expect(transport.advance).toHaveBeenCalledWith({
      credential,
      unit: "matriz",
      mode: "producao",
      sector: "cozinha",
      orderId,
      itemKey: "pizza",
      action: "start",
      expectedVersion: 0,
    });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen
        .getAllByRole("status")
        .some((node) => node.textContent === "Em preparo"),
    ).toBe(false);
    await act(async () => resolve(started));
    expect(
      screen
        .getAllByRole("status")
        .some((node) => node.textContent === "Em preparo"),
    ).toBe(true);
    expect(
      screen.getByRole("button", {
        name: "Concluir preparo · Pizza Calabresa / Moda Alvorada",
      }),
    ).toBeTruthy();
    snapshot("kitchen-started");
    transport.advance.mockResolvedValue({
      ...started,
      action: "complete",
      previousState: "in_progress",
      nextState: "complete",
      sourceVersion: 1,
      version: 2,
      workVersion: 2,
      timestamp: started.timestamp + 30000,
    });
    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", {
          name: "Concluir preparo · Pizza Calabresa / Moda Alvorada",
        }),
      ),
    );
    expect(
      screen
        .getAllByRole("status")
        .some((node) => node.textContent === "Pronto"),
    ).toBe(true);
    mockRead({
      ...detail,
      items: [
        {
          ...detail.items[0],
          progress: {
            itemKey: "pizza",
            state: "complete",
            version: 2,
            startedAt: started.timestamp,
            startedBy: actor,
            completedAt: started.timestamp + 30000,
            completedBy: actor,
          },
        },
      ],
    });
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(screen.getByText(/Em preparo · Colaborador fictício/)).toBeTruthy();
    expect(screen.getByText(/Pronto · Colaborador fictício/)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Concluir preparo/ }),
    ).toBeNull();
    snapshot("kitchen-complete");
  });
  it("falha mantém ação pendente e retry conserva os argumentos", async () => {
    mockRead();
    transport.advance
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(started);
    render(view());
    openItem();
    const label = "Iniciar preparo · Pizza Calabresa / Moda Alvorada";
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: label })),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Erro ao conectar. Tente novamente.",
    );
    expect(
      screen
        .getAllByRole("status")
        .some((node) => node.textContent === "Pedido aceito"),
    ).toBe(true);
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: label })),
    );
    expect(transport.advance.mock.calls[0]).toEqual(
      transport.advance.mock.calls[1],
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("Separação dentro de Pedidos opera somente o modo Atendimento", async () => {
    const separationDetail = {
      ...detail,
      sector: "atendimento" as const,
      items: [
        {
          product: {
            itemKey: "pao",
            productKey: "pao",
            name: "Pão francês",
            quantity: 4,
            description: "Pão assado.",
            note: "",
            size: null,
            sizeLabel: "Tamanho",
            border: null,
            compositions: [{ label: null, description: "Pão assado." }],
            sections: [],
          },
          progress: { itemKey: "pao", state: "pending" as const, version: 0 },
        },
      ],
    };
    transport.read.mockImplementation((name) =>
      name.endsWith(":operatorQueue")
        ? { page: [], isDone: true, continueCursor: "" }
        : name.endsWith(":queue")
          ? queue
          : name.endsWith(":detail")
            ? separationDetail
            : undefined,
    );
    transport.advance.mockResolvedValue({
      ...started,
      itemKey: "pao",
      mode: "atendimento",
      sector: "atendimento",
      actor: { ...actor, role: "atendente" },
    });
    render(
      <OperatorContext.Provider value={context("atendente")}>
        <CatalogReceptionPanel />
      </OperatorContext.Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Separação" }));
    openItem();
    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", { name: /Iniciar separação/ }),
      ),
    );
    expect(transport.advance).toHaveBeenCalledWith(
      expect.objectContaining({ mode: "atendimento", sector: "atendimento" }),
    );
    expect(
      screen.getByRole("button", { name: /Concluir separação/ }),
    ).toBeTruthy();
    snapshot("separation-started");
  });
  it.each(["atendente", "caixa", "delivery", "cozinha"])(
    "perfil %s não consulta cozinha",
    (role) => {
      render(view(role));
      expect(screen.getByRole("alert").textContent).toContain(
        "Acesso não autorizado",
      );
      expect(transport.read).not.toHaveBeenCalled();
    },
  );
  it("trocar credencial remove seleção e resultados privados anteriores", () => {
    mockRead();
    const mounted = render(view());
    openItem();
    expect(screen.getByText("Sem cebola")).toBeTruthy();
    transport.read.mockImplementation(() => undefined);
    mounted.rerender(view("producao", "cozinha", ["matriz"], "c".repeat(64)));
    expect(screen.queryByText("Sem cebola")).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Iniciar preparo/ }),
    ).toBeNull();
  });
  it("revogação na ação remove todos os dados privados", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mockRead();
    transport.advance.mockRejectedValue(
      new ConvexError("client_unauthenticated"),
    );
    render(view());
    openItem();
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: /Iniciar preparo/ })),
    );
    expect(screen.queryByText("Sem cebola")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
  });
  it("null na consulta elimina dados antigos e permite tentar novamente", () => {
    mockRead();
    const mounted = render(view());
    openItem();
    vi.spyOn(console, "error").mockImplementation(() => {});
    transport.read.mockImplementation(() => null);
    mounted.rerender(view());
    expect(screen.queryByText("Sem cebola")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Tentar novamente" }),
    ).toBeTruthy();
  });
  it("menu disponibiliza Produção somente a Produção e gerente", () => {
    for (const role of ["producao", "gerente"])
      expect(getModulesForRole(role).some((m) => m.id === "producao")).toBe(
        true,
      );
    for (const role of ["atendente", "caixa", "delivery", "superadmin"])
      expect(getModulesForRole(role).some((m) => m.id === "producao")).toBe(
        false,
      );
  });
  it.each([false, true])(
    "DEC-342: fatos permanentes e apenas Pedido/Histórico lazy na produção, noite=%s",
    (night) => {
      const scopedQueue = {
        ...queue,
        page: [
          {
            ...queue.page[0],
            order: { kind: "catalog", requestId: "request249" },
            cardSummary: {
              customerName: "Ana",
              submittedAt: detail.acceptedAt,
              itemSummary: "Texto reservado ao Pedido",
              itemCount: 1,
              totalCents: 5300,
              basketNumbers: [],
              phone: "69999991000",
              payment: {
                method: "credit",
                cashChange: null,
                cashTenderCents: null,
                changeCents: null,
                collectionAt: "delivery",
              },
            },
          },
        ],
      };
      transport.read.mockImplementation((name: string) =>
        name.endsWith(":queue")
          ? scopedQueue
          : name.endsWith(":detail")
            ? detail
            : undefined,
      );
      render(<div className={night ? "dark" : undefined}>{view()}</div>);
      expect(screen.getByText("Ana")).toBeTruthy();
      expect(
        screen
          .getByText("69999991000")
          .closest("[data-order-card-header-phone]"),
      ).toBeTruthy();
      expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Pedido #000001" }),
      ).toBeNull();
      expect(screen.queryByRole("button", { name: /^Entrega/ })).toBeNull();
      const paymentRead = screen.queryByRole("button", { name: /^Pagamento/ });
      if (paymentRead) fireEvent.click(paymentRead);
      expect(
        screen.queryByRole("button", { name: "Salvar pagamento" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Confirmar recebimento" }),
      ).toBeNull();
      expect(screen.queryByText("Cortar em oito")).toBeNull();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "catalog/preparation:detail",
        ),
      ).toBe(false);
      const history = screen.getByRole("button", { name: "Histórico" });
      fireEvent.click(history);
      expect(
        screen.getByRole("list", { name: "Histórico do pedido" }),
      ).toBeTruthy();
      expect(screen.queryByText("Cortar em oito")).toBeNull();
      expect(transport.read).toHaveBeenCalledWith(
        "catalog/preparation:detail",
        {
          credential,
          unit: "matriz",
          mode: "producao",
          sector: "cozinha",
          orderId,
        },
      );
      openItem();
      expect(screen.getByText("Cortar em oito")).toBeTruthy();
      fireEvent.click(history);
      expect(screen.getByText("Cortar em oito")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: /^Iniciar preparo/ }),
      ).toBeTruthy();
      openItem();
      expect(screen.queryByText("Cortar em oito")).toBeNull();
      expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
      expect(transport.advance).not.toHaveBeenCalled();
    },
  );
});

it("DEC480 preparo do cardápio conserva a expansão com total atual após sair da fila", () => {
  let moved = false;
  transport.read.mockImplementation((name: string) =>
    name === "catalog/preparation:queue"
      ? { ...queue, page: moved ? [] : queue.page }
      : name === "catalog/preparation:detail"
        ? {
            ...detail,
            summary: {
              ...queue.page[0],
              cardSummary: {
                basketNumbers: [],
                itemSummary: "Pizza",
                itemCount: 2,
                totalCents: moved ? 6900 : 6000,
              },
            },
          }
        : undefined,
  );
  const ui = render(view());
  openItem();
  const note = screen.getByText("Cortar em oito");
  moved = true;
  ui.rerender(view());
  expect(screen.getByText("Cortar em oito")).toBe(note);
  expect(screen.getAllByText(/69,00/).length).toBeGreaterThan(0);
  expect(
    screen
      .getByRole("button", { name: /^Pedido(?:\s|$)/ })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  expect(transport.advance).not.toHaveBeenCalled();
});
