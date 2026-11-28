// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { convexTest } from "convex-test";
import { writeFileSync } from "node:fs";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import type { BagInput } from "@/convex/catalog/bagContracts";
import { OperatorContext } from "@/auth/sessionCredential";
import { CustomerOrdersSheet } from "./CustomerOrdersSheet";
import { CatalogReceptionPanel } from "../../whatsapp/CatalogReceptionPanel";
import {
  OrderDetail,
  OrderHistoryPage,
  TrackingBoundary,
} from "./OrderTracking";

function readOrderCard(name: string) {
  return (
    screen.queryByRole("article", { name }) ??
    screen.getByRole("button", { name })
  );
}
function queryOrderCard(name: string) {
  return (
    screen.queryByRole("article", { name }) ??
    screen.queryByRole("button", { name })
  );
}
function allOrderCards(name: RegExp) {
  const cards = screen.queryAllByRole("article", { name });
  return cards.length ? cards : screen.getAllByRole("button", { name });
}
function orderPartControl(name: string) {
  const card = screen.queryByRole("article", { name });
  const expand = card
    ? within(card).queryByRole("button", { name: /^Expandir pedido/ })
    : null;
  if (expand) fireEvent.click(expand);
  return card
    ? within(card).getByRole("button", { name: /^Pedido(?:\s|$)/ })
    : screen.getByRole("button", { name });
}
const transport = vi.hoisted(() => ({ read: vi.fn(), accept: vi.fn() }));
// The shared control has its own permission, ACK and physical-window tests.
vi.mock("../../operations/ProductionPrintControl", () => ({
  ProductionPrintControl: ({
    unit,
    order,
    preliminary = false,
  }: {
    unit: string;
    order: { requestId: string };
    preliminary?: boolean;
  }) => (
    <button
      type="button"
      aria-label={preliminary ? "Imprimir pedido" : "Imprimir ficha da cozinha"}
      data-preliminary={preliminary}
      data-unit={unit}
      data-order={order.requestId}
    />
  ),
}));
// Contextual editors have their own permission and persistence suites.
vi.mock("../../operations/OrderPaymentDetails", () => ({
  OrderPaymentDetails: () => null,
}));
vi.mock("../../operations/OrderFulfillmentControl", () => ({
  OrderFulfillmentControl: () => null,
}));
// Native conversations are validated by their own transport/lifecycle suite.
vi.mock("@/pages/chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ openChat: vi.fn() }),
}));
vi.mock("./OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("@/pages/dashboard/_lib/useOperationalQueueNotices", () => ({
  useQueueRowsViewed: vi.fn(),
  useOperationalQueueNotices: () => ({ data: undefined }),
}));
// Staff navigation has its own permission tests; this suite scopes order reads.
vi.mock("@/pages/dashboard/_components/StaffActions", () => ({
  StaffActions: () => null,
}));
// This order-read suite exercises the mobile inline card; responsive hook has its own browser behavior.
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("convex/react", () => ({
  useMutation: () => transport.accept,
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(reference),
      result = transport.read(name, args);
    return name === "catalog/operationalOverview:selectedSummary" &&
      !(result && typeof result === "object" && "requestId" in result)
      ? undefined
      : result;
  },
}));
vi.mock("../../clientes/clientRequests", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../clientes/clientRequests")>();
  return {
    ...original,
    useClientRequests: () => ({
      mutation: (
        reference: Parameters<typeof getFunctionName>[0],
        args: unknown,
      ) => transport.accept(getFunctionName(reference), args),
    }),
  };
});
const modules = {
  "./_generated/api.js": () => import("@/convex/_generated/api.js"),
  "./_generated/server.js": () => import("@/convex/_generated/server.js"),
  "./auth/operators.ts": () => import("@/convex/auth/operators"),
  "./auth/sessions.ts": () => import("@/convex/auth/sessions"),
  "./catalog/customerContexts.ts": () =>
    import("@/convex/catalog/customerContexts"),
  "./catalog/bag.ts": () => import("@/convex/catalog/bag"),
  "./catalog/delivery.ts": () => import("@/convex/catalog/delivery"),
  "./catalog/requests.ts": () => import("@/convex/catalog/requests"),
  "./catalog/tracking.ts": () => import("@/convex/catalog/tracking"),
};
const customer = "a".repeat(64),
  other = "b".repeat(64);
const operatorCredential = "c".repeat(64),
  pinHash = "pin_4826";
const access = {
  credential: operatorCredential,
  unit: "matriz" as const,
  mode: "atendimento" as const,
};
const operatorView = (
  credential = operatorCredential,
  role = "atendente",
  units = ["matriz"],
) => (
  <OperatorContext.Provider
    value={{
      credential,
      operator: {
        operatorId: "test-operator",
        name: "Colaborador fictício",
        role,
        units,
      },
      ready: true,
      login: vi.fn(),
      logout: vi.fn(),
    }}
  >
    <CatalogReceptionPanel />
  </OperatorContext.Provider>
);
const nonce = (n: number) => n.toString(16).padStart(64, "0");
const initialData = {
  contact: { name: "Cliente fictício", phone: "69999990000" },
  addresses: [
    {
      id: "address",
      logradouro: "Rua Um",
      numero: "10",
      bairro: "Centro",
      complemento: "",
      referencia: "",
    },
  ],
  selectedAddressId: "address",
};
type Db = ReturnType<typeof convexTest>;
async function fixture(role = "atendente", units = ["matriz"]) {
  const t = convexTest(schema, modules);
  const { operatorId, productId } = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      operatorId: "test-operator",
      name: "Colaborador fictício",
      role,
      units,
      pinHash,
      active: true,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Misto Quente",
      description: "Pão, presunto e queijo.",
      documentKey: "tracking-misto",
      price: 9,
      basePrice: 9,
      priceStatus: "confirmado",
      active: true,
      featured: false,
    });
    return { operatorId, productId };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "test-operator",
    pinHash,
    credential: operatorCredential,
  });
  await t.mutation(api.catalog.customerContexts.open, {
    credential: customer,
    initialData,
  });
  await t.mutation(api.catalog.customerContexts.open, {
    credential: other,
    initialData: {
      ...initialData,
      contact: { ...initialData.contact, name: "Outra pessoa" },
    },
  });
  return { t, operatorId, productId };
}
async function submit(t: Db, n = 1, token = customer, pickup = false) {
  const context = (await t.query(api.catalog.customerContexts.read, {
    credential: token,
  }))!;
  const item: BagInput = {
    itemKey: "misto",
    productKey: "tracking-misto",
    quantity: 2,
    optionKey: null,
    legacySizeIndex: null,
    complements: [],
    upgradeKey: null,
    note: "Bem tostado",
    expectedUnitCents: 900,
    pizza: null,
  };
  const projected = (await t.query(api.catalog.bag.preview, {
    credential: token,
    items: [item],
  }))!;
  const bag = await t.mutation(api.catalog.bag.quote, {
    credential: token,
    requestId: nonce(n * 10),
    expectedContextVersion: context.version,
    items: [item],
    confirm: true,
    expectedConditionsHash: projected.conditionsHash,
  });
  const fulfillment = pickup ? ("pickup" as const) : ("delivery" as const);
  const addressId = pickup ? null : context.selectedAddressId;
  const destination = (await t.query(api.catalog.delivery.preview, {
    credential: token,
    fulfillment,
    addressId,
  }))!;
  const delivery = await t.mutation(api.catalog.delivery.quote, {
    credential: token,
    requestId: nonce(n * 10 + 1),
    expectedContextVersion: context.version,
    fulfillment,
    addressId,
    confirm: true,
    expectedRatesVersion: destination.ratesVersion,
    expectedAmountCents: destination.amountCents,
  });
  return t.mutation(api.catalog.requests.submit, {
    credential: token,
    operationId: nonce(n * 10 + 2),
    expectedContextVersion: context.version,
    bagQuoteId: bag.quoteId,
    deliveryQuoteId: delivery.quoteId,
    expectedTotalCents: bag.subtotalCents! + delivery.amountCents,
    payment: { method: "credit", cashChange: null, cashTenderCents: null },
  });
}

type Receipt = Awaited<ReturnType<typeof submit>>;
let first: Receipt, second: Receipt;
let customerPage: unknown,
  customerMore: unknown,
  operatorPage: unknown,
  operatorMore: unknown;
const events = new Map<string, unknown>();
const progress = new Map<string, unknown>();
let denied = false,
  revoked = false,
  empty = false,
  loading = false;
let trackingFixtureInitialized = false;
async function initializeTrackingFixture() {
  if (trackingFixtureInitialized) return;
  const { t } = await fixture();
  first = await submit(t, 1);
  second = await submit(t, 2, customer, true);
  const own = await t.query(api.catalog.tracking.customerHistory, {
    credential: customer,
    paginationOpts: { numItems: 1, cursor: null },
  });
  customerPage = own;
  customerMore = await t.query(api.catalog.tracking.customerHistory, {
    credential: customer,
    paginationOpts: { numItems: 20, cursor: own!.continueCursor },
  });
  const queue = await t.query(api.catalog.tracking.operatorQueue, {
    ...access,
    paginationOpts: { numItems: 1, cursor: null },
  });
  operatorPage = queue;
  operatorMore = await t.query(api.catalog.tracking.operatorQueue, {
    ...access,
    paginationOpts: { numItems: 20, cursor: queue.continueCursor },
  });
  for (const receipt of [first, second]) {
    events.set(
      receipt.requestId,
      await t.query(api.catalog.tracking.customerEvents, {
        credential: customer,
        requestId: receipt.requestId,
        paginationOpts: { numItems: 20, cursor: null },
      }),
    );
    progress.set(
      receipt.requestId,
      await t.query(api.catalog.tracking.customerProgress, {
        credential: customer,
        requestId: receipt.requestId,
      }),
    );
  }
  trackingFixtureInitialized = true;
}
beforeEach(() => {
  denied = revoked = empty = loading = false;
  vi.clearAllMocks();
  window.localStorage.clear();
  transport.read.mockImplementation(
    (
      name: string,
      args: {
        credential: string;
        requestId?: string;
        paginationOpts?: { cursor: string | null };
      },
    ) => {
      if (denied) throw new ConvexError("client_unauthenticated");
      if (loading) return undefined;
      if (revoked || args.credential === other) return null;
      if (name === "operations/dineIn:clock") return Date.now();
      if (name.endsWith(":customerHistory"))
        return empty
          ? { page: [], isDone: true, continueCursor: "" }
          : args.paginationOpts?.cursor
            ? customerMore
            : customerPage;
      if (name.endsWith(":operatorQueue"))
        return empty
          ? { page: [], isDone: true, continueCursor: "" }
          : args.paginationOpts?.cursor
            ? operatorMore
            : operatorPage;
      if (name === "catalog/operationalOverview:selectedSummary")
        return undefined;
      const receipt = [first, second].find(
        (r) => r.requestId === args.requestId,
      );
      if (name.endsWith(":read")) return receipt ?? null;
      if (name.endsWith(":operatorDetail"))
        return receipt ? { receipt, registrationId: null } : null;
      if (name.endsWith(":operatorTimeline"))
        return {
          page: [
            {
              key: "received",
              kind: "received",
              timestamp: first.submittedAt,
              actorName: null,
              sector: null,
              itemName: null,
            },
          ],
          isDone: true,
          continueCursor: "",
        };
      if (name.endsWith("Events")) return events.get(args.requestId!) ?? null;
      if (
        name.endsWith(":customerProgress") ||
        name.endsWith(":operatorProgress")
      )
        return progress.get(args.requestId!) ?? null;
      if (name.endsWith(":customerAdjustment")) return null;
      if (name === "operations/changes:detail")
        return {
          changes: [],
          cancelled: false,
          items: [],
          canAuthorize: false,
        };
      if (name === "operations/returns:availability")
        return { canApply: false, targets: [] };
      if (name === "operations/cancellations:options")
        return {
          actorId: "fixture",
          canConfigure: false,
          people: [],
          routing: null,
        };
      if (name === "operations/returns:history")
        return { page: [], isDone: true, continueCursor: "" };
      if (name === "clients/orderCustomer:context" || name === "operations/paperPreparation:detail") return null;
      throw new Error(`Unexpected query ${name}`);
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("DEC-CATALOGO-247: telas privadas e leitura de eventos reais", () => {
  beforeAll(initializeTrackingFixture);
  it("pagina histórico próprio e abre pedido anterior sem alterar cache ou sacola", () => {
    const saved = '{"version":1,"attempt":{"operationId":"unchanged"}}';
    localStorage.setItem("alvorada_catalog_submission", saved);
    render(<CustomerOrdersSheet credential={customer} onClose={vi.fn()} />);
    expect(readOrderCard(`Pedido ${second.protocol}`)).toBeTruthy();
    expect(queryOrderCard(`Pedido ${first.protocol}`)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    fireEvent.click(orderPartControl(`Pedido ${first.protocol}`));
    expect(screen.getByRole("dialog", { name: "Seu pedido" })).toBeTruthy();
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(screen.getByText("Bem tostado")).toBeTruthy();
    expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Editar|Enviar pedido|Excluir/ }),
    ).toBeNull();
    expect(localStorage.getItem("alvorada_catalog_submission")).toBe(saved);
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name.endsWith(":customerHistory") &&
          args.paginationOpts.cursor !== null,
      ),
    ).toBe(true);
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para Meus pedidos" }),
    );
    expect(screen.getByRole("dialog", { name: "Meus pedidos" })).toBeTruthy();
  });
  it("mostra etapas futuras neutras e somente os horários gravados", () => {
    render(
      <TrackingBoundary audience="customer">
        <OrderDetail
          scope={{ credential: customer, audience: "customer" }}
          requestId={first.requestId}
        />
      </TrackingBoundary>,
    );
    const timeline = screen.getByRole("region", { name: "Acompanhamento" });
    expect(
      within(timeline).getByRole("listitem", {
        name: "Pedido enviado: Concluído",
      }),
    ).toBeTruthy();
    expect(timeline.querySelector("time")?.getAttribute("datetime")).toBe(
      new Date(first.submittedAt).toISOString(),
    );
    expect(
      within(timeline)
        .getByRole("listitem", { name: "Em preparo: A seguir" })
        .querySelector("time"),
    ).toBeNull();
    expect(
      within(timeline).getByRole("listitem", { name: "Entregue: A seguir" })
        .dataset.progressState,
    ).toBe("pending");
    expect(screen.queryByText("Pago")).toBeNull();
  });
  it("ausência de evento não fabrica progresso ou horário", () => {
    const previous = progress.get(first.requestId);
    progress.set(first.requestId, {
      stage: "submitted",
      cancelledAt: null,
      steps: [{ kind: "submitted", startedAt: null, completedAt: null }],
    });
    render(
      <TrackingBoundary audience="customer">
        <OrderDetail
          scope={{ credential: customer, audience: "customer" }}
          requestId={first.requestId}
        />
      </TrackingBoundary>,
    );
    expect(
      screen
        .getByRole("region", { name: "Acompanhamento" })
        .querySelector("time"),
    ).toBeNull();
    progress.set(first.requestId, previous);
  });
  it("seleção de retirada usa snapshot e entrega zero", () => {
    render(<CustomerOrdersSheet credential={customer} onClose={vi.fn()} />);
    fireEvent.click(orderPartControl(`Pedido ${second.protocol}`));
    expect(screen.getAllByText("Retirada no balcão").length).toBeGreaterThan(0);
    expect(screen.getByText("Crédito · no balcão")).toBeTruthy();
    expect(
      screen.getByText("Entrega").nextElementSibling?.textContent,
    ).toContain("0,00");
  });
  it("revogação remove todo o conteúdo privado já aberto", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = render(
      <CustomerOrdersSheet credential={customer} onClose={vi.fn()} />,
    );
    fireEvent.click(orderPartControl(`Pedido ${second.protocol}`));
    expect(screen.getByText(first.contact.name)).toBeTruthy();
    revoked = true;
    view.rerender(
      <CustomerOrdersSheet credential={customer} onClose={vi.fn()} />,
    );
    expect(screen.queryByText(first.contact.name)).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe(
      "Erro ao conectar. Tente novamente.",
    );
  });
  it("troca de contexto desmonta seleção e páginas anteriores", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = render(
      <CustomerOrdersSheet
        key={customer}
        credential={customer}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(orderPartControl(`Pedido ${second.protocol}`));
    view.rerender(
      <CustomerOrdersSheet key={other} credential={other} onClose={vi.fn()} />,
    );
    expect(screen.queryByText(first.contact.phone)).toBeNull();
    expect(screen.getByRole("dialog", { name: "Meus pedidos" })).toBeTruthy();
  });
  it("erro não conserva snapshot e permite nova consulta", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    denied = true;
    render(<CustomerOrdersSheet credential={customer} onClose={vi.fn()} />);
    expect(screen.queryByText(first.contact.name)).toBeNull();
    denied = false;
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    expect(readOrderCard(`Pedido ${second.protocol}`)).toBeTruthy();
  });
  it("vazio e carregamento não aparecem como pedido confirmado", () => {
    empty = true;
    const view = render(
      <CustomerOrdersSheet credential={customer} onClose={vi.fn()} />,
    );
    expect(screen.getByText("Nenhum pedido em andamento")).toBeTruthy();
    loading = true;
    view.rerender(
      <CustomerOrdersSheet credential={customer} onClose={vi.fn()} />,
    );
    expect(screen.getByRole("status").textContent).toBe("Carregando...");
    expect(screen.queryByText("Nenhum pedido em andamento")).toBeNull();
  });
  it("recepção consulta Matriz com credencial real e fila em ordem de chegada", () => {
    render(operatorView());
    if (process.env.CATALOG_TRACKING_VISUAL_DIR)
      writeFileSync(
        `${process.env.CATALOG_TRACKING_VISUAL_DIR}/alvorada-tracking247-operator.html`,
        document.body.outerHTML,
      );
    expect(readOrderCard(`Pedido ${first.protocol}`)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(
      allOrderCards(/^Pedido #/).map((button) =>
        button.getAttribute("aria-label"),
      ),
    ).toEqual([
      expect.stringContaining(first.protocol),
      expect.stringContaining(second.protocol),
    ]);
    fireEvent.click(orderPartControl(`Pedido ${first.protocol}`));
    const firstCard = within(readOrderCard(`Pedido ${first.protocol}`));
    // DEC529: registered destination is visible in the expanded header.
    expect(firstCard.queryByRole("button", { name: /^Entrega/ })).toBeNull();
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(firstCard.getByText("Histórico do pedido")).toBeTruthy();
    fireEvent.click(
      firstCard.getByRole("button", { name: "Histórico do pedido" }),
    );
    for (const [name, args] of transport.read.mock.calls) {
      if (!name.startsWith("catalog/tracking:operator")) continue;
      expect(args).toMatchObject({
        credential: operatorCredential,
        unit: "matriz",
        mode: "atendimento",
      });
    }
    expect(screen.getAllByRole("button", { name: "Aceitar" })).toHaveLength(2);
    expect(transport.accept).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", {
        name: /Preparar|Receber|Enviar mensagem/,
      }),
    ).toBeNull();
  });
  it("Filial e perfis não autorizados não consultam a fila", () => {
    const view = render(
      operatorView(operatorCredential, "atendente", ["filial"]),
    );
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(transport.read).not.toHaveBeenCalled();
    view.rerender(operatorView(operatorCredential, "caixa"));
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("sessão operacional revogada retira detalhe privado", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = render(operatorView());
    fireEvent.click(orderPartControl(`Pedido ${first.protocol}`));
    denied = true;
    view.rerender(operatorView());
    expect(screen.queryByText("Rua Um, 10")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
  });
  it("teclado volta para a lista e fecha pelo Escape sem modificar pedido", () => {
    const close = vi.fn();
    render(<CustomerOrdersSheet credential={customer} onClose={close} />);
    fireEvent.click(orderPartControl(`Pedido ${second.protocol}`));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(screen.getByRole("dialog", { name: "Meus pedidos" })).toBeTruthy();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(close).toHaveBeenCalledOnce();
  });
});

describe("DEC-CATALOGO-341 — ficha no card das filas de Delivery", () => {
  const printerReceipt = {
    requestId: "qa-341-request" as Receipt["requestId"],
    protocol: "#000002",
    submittedAt: Date.UTC(2026, 9, 12, 12),
  };
  const summary = (workState: string, stage = "accepted") => ({
    requestId: printerReceipt.requestId,
    protocol: printerReceipt.protocol,
    submittedAt: printerReceipt.submittedAt,
    fulfillment: "delivery",
    totalCents: 5300,
    quantity: 1,
    contactName: "Cliente fictício",
    stage,
    workState,
    sectors: [],
    cardSummary: { itemCount: 1, itemSummary: "1 × Pizza", basketNumbers: [] },
  });
  const operatorProps = {
    scope: {
      credential: operatorCredential,
      audience: "operator" as const,
      view: "accepted" as const,
    },
    onSelect: vi.fn(),
    renderExpanded: () => <p>Detalhes</p>,
  };
  it.each(["accepted", "preparing", "ready"])(
    "mantém impressão no topo %s recolhido e expandido sem consulta de impressão",
    (workState) => {
      const stablePage = {
        page: [summary(workState)],
        isDone: true,
        continueCursor: "",
      };
      transport.read.mockImplementation((name) =>
        name.endsWith(":operatorQueue") || name.endsWith(":operatorOverview")
          ? stablePage
          : undefined,
      );
      const view = render(<OrderHistoryPage {...operatorProps} />);
      const card = screen.getByRole("article", {
        name: `Pedido ${printerReceipt.protocol}`,
      });
      const printer = within(card).getByRole("button", {
        name: "Imprimir ficha da cozinha",
      });
      expect(printer.dataset.order).toBe(printerReceipt.requestId);
      expect(printer.dataset.unit).toBe("matriz");
      orderPartControl(`Pedido ${printerReceipt.protocol}`);
      const items = within(card).getByRole("button", {
        name: /^Pedido(?: #[^\s]+ ·)? 01 item$/,
      });
      expect(items.getAttribute("aria-expanded")).toBe("false");
      expect(
        printer.compareDocumentPosition(items) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      fireEvent.click(items);
      view.rerender(
        <OrderHistoryPage
          {...operatorProps}
          expandedId={printerReceipt.requestId}
        />,
      );
      expect(items.getAttribute("aria-expanded")).toBe("true");
      expect(
        within(card).getAllByRole("button", {
          name: "Imprimir ficha da cozinha",
        }),
      ).toHaveLength(1);
      expect(transport.accept).not.toHaveBeenCalled();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "operations/fulfillment:productionPrintContext",
        ),
      ).toBe(false);
    },
  );
  it.each([
    ["received", "submitted", "operator"],
    ["cancelled", "cancelled", "operator"],
    ["accepted", "accepted", "customer"],
  ] as const)(
    "DEC344 mantém prévia nos recebidos e bloqueia impressão cancelada/pública em %s/%s ao %s",
    (workState, stage, audience) => {
      const stablePage = {
        page: [summary(workState, stage)],
        isDone: true,
        continueCursor: "",
      };
      transport.read.mockReturnValue(stablePage);
      render(
        <OrderHistoryPage
          {...operatorProps}
          scope={{
            credential: audience === "operator" ? operatorCredential : customer,
            audience,
          }}
        />,
      );
      if (workState === "received" && audience === "operator") {
        const printer = screen.getByRole("button", { name: "Imprimir pedido" });
        expect(printer.dataset.preliminary).toBe("true");
        expect(printer.dataset.order).toBe(printerReceipt.requestId);
        expect(printer.dataset.unit).toBe("matriz");
        orderPartControl(`Pedido ${printerReceipt.protocol}`);
        expect(
          screen.getByRole("button", { name: "Adicionar produto" }),
        ).toBeTruthy();
        expect(
          screen.getByRole("button", { name: "Editar pedido" }),
        ).toBeTruthy();
      } else {
        expect(screen.queryByRole("button", { name: /Imprimir/ })).toBeNull();
      }
      expect(transport.accept).not.toHaveBeenCalled();
    },
  );
});

describe("DEC-CATALOGO-335: resumo e consultas operacionais", () => {
  beforeAll(initializeTrackingFixture);
  it("preserva o público e mostra um resumo operacional sem repetir o estado da fila", () => {
    const basic = {
      requestId: first.requestId,
      protocol: first.protocol,
      submittedAt: first.submittedAt,
      fulfillment: "delivery" as const,
      totalCents: 5300,
      quantity: 1,
      stage: "submitted" as const,
    };
    transport.read.mockImplementation((name) => ({
      page: [
        {
          ...basic,
          ...(name.endsWith(":operatorQueue")
            ? {
                contactName: "Ana Silva",
                workState: "received",
                sectors: [],
                cardSummary: {
                  itemSummary: "1 × Pizza M — Calabresa",
                  basketNumbers: [],
                },
                acceptance: { version: 1, canAccept: true },
              }
            : {}),
        },
      ],
      isDone: true,
      continueCursor: "",
    }));
    const props = {
      scope: { credential: operatorCredential, audience: "operator" as const },
      onSelect: vi.fn(),
      renderExpanded: () => <p>Detalhes</p>,
      renderFooterAction: () => <button type="button">Aceitar</button>,
    };
    const view = render(<OrderHistoryPage {...props} />);
    expect(screen.getByText("Ana Silva")).toBeTruthy();
    expect(screen.queryByText("1 × Pizza M — Calabresa")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Expandir pedido #000001" }),
    ).toBeTruthy();
    const card = screen.getByRole("article", { name: `Pedido ${first.protocol}` });
    expect(card.querySelector("[data-order-feedback-number]")?.textContent).toContain(first.protocol.slice(1));
    expect(screen.queryByText(/Próximo ·|Pedido recebido/)).toBeNull();
    expect(screen.queryByText(/Cestinha/)).toBeNull();
    expect(screen.getByRole("button", { name: "Aceitar" })).toBeTruthy();
    view.rerender(
      <OrderHistoryPage
        scope={{ credential: customer, audience: "customer" }}
        onSelect={vi.fn()}
        search="69999990000"
      />,
    );
    expect(screen.getByText(`Pedido ${first.protocol}`)).toBeTruthy();
    expect(screen.getByText("Pedido enviado · 01 item")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aceitar" })).toBeNull();
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/tracking:customerHistory",
      { credential: customer, paginationOpts: { numItems: 20, cursor: null } },
    );
  });
  it("pesquisa no servidor, conserva a consulta ao paginar e remove páginas antigas ao mudar a busca", () => {
    transport.read.mockImplementation((_name, args) => ({
      page: [
        {
          requestId:
            args.search === "69999990000"
              ? second.requestId
              : args.paginationOpts.cursor
                ? second.requestId
                : first.requestId,
          protocol:
            args.search === "69999990000" || args.paginationOpts.cursor
              ? second.protocol
              : first.protocol,
          submittedAt: first.submittedAt,
          fulfillment: "delivery",
          totalCents: 5300,
          quantity: 1,
          stage: "submitted",
          contactName: "Cliente fictício",
          workState: "received",
          sectors: [],
          cardSummary: { itemSummary: "1 × Pizza", basketNumbers: [] },
        },
      ],
      isDone:
        Boolean(args.paginationOpts.cursor) || args.search === "69999990000",
      continueCursor: "second-page",
    }));
    const props = {
      scope: { credential: operatorCredential, audience: "operator" as const },
      onSelect: vi.fn(),
      renderExpanded: () => <p>Detalhes</p>,
    };
    const view = render(<OrderHistoryPage {...props} search="Cliente" />);
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(allOrderCards(/^Pedido #/)).toHaveLength(2);
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/tracking:operatorQueue",
      expect.objectContaining({
        search: "Cliente",
        paginationOpts: { numItems: 20, cursor: "second-page" },
      }),
    );
    view.rerender(<OrderHistoryPage {...props} search="69999990000" />);
    expect(queryOrderCard(`Pedido ${first.protocol}`)).toBeNull();
    expect(allOrderCards(/^Pedido #/)).toHaveLength(1);
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/tracking:operatorQueue",
      expect.objectContaining({
        search: "69999990000",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    );
  });
});

describe("DEC-349: alteração integrada ao seu evento factual", () => {
  beforeAll(initializeTrackingFixture);
  function change(
    id: string,
    state: "approved" | "pending" | "rejected" = "approved",
  ) {
    return {
      _id: id,
      version: 2,
      state,
      reason: `Motivo ${id}`,
      requested: {
        actor: {
          name: `Solicitante ${id}`,
          role: "atendente",
          operatorId: "requester",
        },
        at: first.submittedAt + 1000,
      },
      decided:
        state === "pending"
          ? undefined
          : {
              actor: {
                name: `Responsável ${id}`,
                role: "gerente",
                operatorId: "manager",
              },
              at: first.submittedAt + 2000,
            },
      decisionNote: state === "pending" ? "" : `Decisão ${id}`,
      previousTotalCents: 2100,
      totalCents: 3000,
      cancelAll: false,
      items: [
        {
          key: "misto",
          name: "Misto quente",
          quantity: 3,
          unitCents: 900,
          note: `Observação ${id}`,
        },
      ],
    };
  }
  function timelineEvent(
    record: ReturnType<typeof change>,
    kind: "changed" | "cancelled" = "changed",
  ) {
    return {
      key: record._id,
      kind,
      timestamp: record.decided!.at,
      actorName: record.decided!.actor.name,
      sector: null,
      itemName: null,
    };
  }
  function install(
    records: ReturnType<typeof change>[],
    pages: Record<string, unknown>,
    canAuthorize = false,
  ) {
    const previousRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts?: { cursor: string | null } }) => {
        if (name === "operations/changes:detail")
          return {
            changes: records,
            canAuthorize,
            cancelled: false,
            items: [],
          };
        if (name.endsWith(":operatorTimeline"))
          return pages[args.paginationOpts?.cursor ?? "first"];
        return previousRead(name, args);
      },
    );
  }
  const operatorScope = {
    credential: operatorCredential,
    audience: "operator" as const,
  };
  it.each(["section", "inline"] as const)(
    "uma alteração tem uma única entrada com autor/hora reais e detalhes só no seu chevron: %s",
    (presentation) => {
      const recorded = change("applied-change");
      install([recorded], {
        first: {
          page: [timelineEvent(recorded)],
          isDone: true,
          continueCursor: "",
        },
      });
      render(
        <OrderDetail
          scope={operatorScope}
          requestId={first.requestId}
          inline
          section={presentation === "section" ? "history" : undefined}
        />,
      );
      if (presentation === "inline")
        fireEvent.click(
          screen.getByRole("button", { name: "Histórico do pedido" }),
        );
      expect(screen.getAllByText("Pedido atualizado")).toHaveLength(1);
      expect(screen.queryByText("Ver alteração")).toBeNull();
      expect(screen.queryByText("Alteração aplicada")).toBeNull();
      const chevron = screen.getByRole("button", { name: "Pedido atualizado" });
      const record = chevron.closest("article")!;
      const entry = within(record);
      expect(entry.getByText(recorded.decided!.actor.name)).toBeTruthy();
      expect(record.querySelector("time")?.dateTime).toBe(
        new Date(recorded.decided!.at).toISOString(),
      );
      expect(record.querySelector("time")?.textContent).toBe(
        new Intl.DateTimeFormat("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(recorded.decided!.at),
      );
      expect(
        entry.queryByText(`Observação ${recorded._id}`, { exact: false }),
      ).toBeNull();
      expect(
        entry.queryByText(`Solicitante ${recorded._id}`, { exact: false }),
      ).toBeNull();
      expect(entry.queryByText(/R\$ 21,00 → R\$ 30,00/)).toBeNull();
      expect(chevron.getAttribute("aria-expanded")).toBe("false");
      fireEvent.click(chevron);
      expect(
        entry.getByText(/03 un\. Misto quente.*Observação applied-change/),
      ).toBeTruthy();
      expect(entry.getByText(/Solicitante applied-change ·/)).toBeTruthy();
      expect(
        entry.getByText(/Responsável applied-change ·.*Decisão applied-change/),
      ).toBeTruthy();
      expect(entry.getByText("Motivo: Motivo applied-change")).toBeTruthy();
      expect(entry.getByText("R$ 21,00 → R$ 30,00")).toBeTruthy();
      expect(chevron.closest("section")!.className).toContain(
        "dark:bg-[var(--surface-expanded)]",
      );
      expect(
        transport.read.mock.calls.filter(
          ([name]) => name === "operations/changes:detail",
        ),
      ).toHaveLength(1);
      expect(transport.read).toHaveBeenCalledWith("operations/changes:detail", {
        ...access,
        order: { kind: "catalog", requestId: first.requestId },
      });
      expect(transport.accept).not.toHaveBeenCalled();
    },
  );
  it("preserva paginação terminal e registros pendentes/recusados sem duplicar consulta ou esconder autorização", () => {
    const applied = change("terminal-change");
    const pending = change("pending-change", "pending");
    const rejected = change("rejected-change", "rejected");
    const legacy = { ...change("legacy-approved"), decided: undefined };
    install(
      [applied, pending, rejected, legacy],
      {
        first: {
          page: [
            {
              key: "preparation",
              kind: "start",
              timestamp: first.submittedAt + 500,
              actorName: "Cozinheiro registrado",
              sector: "cozinha",
              itemName: "Receita registrada",
            },
          ],
          isDone: false,
          continueCursor: "next",
        },
        next: {
          page: [timelineEvent(applied)],
          isDone: true,
          continueCursor: "",
        },
      },
      true,
    );
    render(
      <OrderDetail
        scope={operatorScope}
        requestId={first.requestId}
        section="history"
      />,
    );
    expect(screen.getByText("Cozinheiro registrado")).toBeTruthy();
    expect(screen.getByText("Autorização pendente")).toBeTruthy();
    expect(screen.getByText("Alteração recusada")).toBeTruthy();
    expect(screen.getByText(legacy.requested.actor.name)).toBeTruthy();
    expect(screen.queryByText(applied.decided!.actor.name)).toBeNull();
    const authorize = screen.getByRole("button", {
      name: "Autorizar alteração",
    });
    expect(
      authorize.closest("section")?.getAttribute("data-order-section-open"),
    ).not.toBe("true");
    expect(
      screen.getAllByRole("button", { name: "Recusar alteração" }),
    ).toHaveLength(1);
    expect(
      screen
        .getByRole("button", { name: "Autorização pendente" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(screen.getByText(applied.decided!.actor.name)).toBeTruthy();
    expect(screen.getAllByText("Pedido atualizado")).toHaveLength(2);
    expect(screen.getByText(legacy.requested.actor.name)).toBeTruthy();
    expect(screen.getByText("Cozinheiro registrado")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Carregar mais" })).toBeNull();
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/tracking:operatorTimeline",
      {
        ...access,
        requestId: first.requestId,
        paginationOpts: { numItems: 20, cursor: "next" },
      },
    );
    expect(
      transport.read.mock.calls.filter(
        ([name]) => name === "operations/changes:detail",
      ),
    ).toHaveLength(1);
    expect(transport.accept).not.toHaveBeenCalled();
  });
  it("preserva evento fora dos últimos cem e nunca associa por autor ou horário", () => {
    const oldest = change("oldest-event");
    const records = Array.from({ length: 100 }, (_, index) => ({
      ...change(`latest-${index}`),
      decided: oldest.decided,
    }));
    install(records, {
      first: {
        page: [timelineEvent(oldest)],
        isDone: true,
        continueCursor: "",
      },
    });
    render(
      <OrderDetail
        scope={operatorScope}
        requestId={first.requestId}
        section="history"
      />,
    );
    expect(screen.getAllByText("Pedido atualizado")).toHaveLength(1);
    expect(screen.getByText(oldest.decided!.actor.name)).toBeTruthy();
    const event = screen.getByText("Pedido atualizado").closest("p")!;
    expect(event.querySelector("time")?.dateTime).toBe(
      new Date(oldest.decided!.at).toISOString(),
    );
    expect(
      screen.queryByRole("button", { name: "Pedido atualizado" }),
    ).toBeNull();
    expect(screen.queryByText(/Observação latest-/)).toBeNull();
    expect(screen.queryByText("Nenhuma alteração registrada.")).toBeNull();
    expect(transport.accept).not.toHaveBeenCalled();
  });
  it("dados de edição carregando não removem o evento factual nem fabricam detalhes", () => {
    const recorded = change("loading-change");
    const previousRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) =>
      name === "operations/changes:detail"
        ? undefined
        : name.endsWith(":operatorTimeline")
          ? {
              page: [timelineEvent(recorded)],
              isDone: true,
              continueCursor: "",
            }
          : previousRead(name, args),
    );
    render(
      <OrderDetail
        scope={operatorScope}
        requestId={first.requestId}
        section="history"
      />,
    );
    expect(screen.getByText("Pedido atualizado")).toBeTruthy();
    expect(screen.getByText(recorded.decided!.actor.name)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Pedido atualizado" }),
    ).toBeNull();
    expect(screen.getByText("Carregando alterações...")).toBeTruthy();
    expect(transport.accept).not.toHaveBeenCalled();
  });
  it("acompanhamento público não lê alterações privadas nem troca seu resumo financeiro", () => {
    render(
      <OrderDetail
        scope={{ credential: customer, audience: "customer" }}
        requestId={first.requestId}
        section="history"
      />,
    );
    expect(screen.getByRole("region", { name: "Acompanhamento" })).toBeTruthy();
    expect(screen.getByLabelText("Total do pedido").textContent).toContain(
      "R$",
    );
    expect(
      screen.queryByRole("button", { name: "Pedido atualizado" }),
    ).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/changes:detail",
      ),
    ).toBe(false);
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.endsWith(":operatorTimeline"),
      ),
    ).toBe(false);
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.endsWith(":customerAdjustment"),
      ),
    ).toBe(true);
    expect(transport.accept).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-337: detalhe interno por partes", () => {
  beforeAll(initializeTrackingFixture);
  it.each([false, true])(
    "DEC-340 representa recebimento uma vez no Histórico e conserva a data, inline=%s",
    (inline) => {
      render(
        <OrderDetail
          scope={{ credential: operatorCredential, audience: "operator" }}
          requestId={first.requestId}
          inline={inline}
        />,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Histórico do pedido" }),
      );
      expect(screen.getAllByText("Pedido recebido")).toHaveLength(1);
      const time = screen
        .getByRole("listitem", { name: "Pedido recebido: Concluído" })
        .querySelector<HTMLTimeElement>("[data-history-content] time")!;
      expect(time.textContent).toBe(
        new Intl.DateTimeFormat("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(first.submittedAt),
      );
      expect(time.dateTime).toBe(new Date(first.submittedAt).toISOString());
      expect(transport.accept).not.toHaveBeenCalled();
    },
  );
  it.each([
    { actorName: "Responsável original" },
    { sector: "cozinha" },
    { itemName: "Receita original" },
    { timestamp: 1 },
    { extraMetadata: "Fato adicional" },
  ])(
    "DEC-340 conserva recebimento com dado não representado: %j",
    (metadata) => {
      const previousRead = transport.read.getMockImplementation()!;
      transport.read.mockImplementation((name, args) =>
        name.endsWith(":operatorTimeline")
          ? {
              page: [
                {
                  key: "received-with-facts",
                  kind: "received",
                  timestamp: first.submittedAt,
                  actorName: null,
                  sector: null,
                  itemName: null,
                  ...metadata,
                },
                {
                  key: "accepted-with-actor",
                  kind: "accepted",
                  timestamp: first.submittedAt + 1000,
                  actorName: "Pessoa que aceitou",
                  sector: null,
                  itemName: null,
                },
                {
                  key: "change-audit",
                  kind: "changed",
                  timestamp: first.submittedAt + 2000,
                  actorName: "Gerente",
                  sector: null,
                  itemName: null,
                },
              ],
              isDone: true,
              continueCursor: "",
            }
          : previousRead(name, args),
      );
      render(
        <OrderDetail
          scope={{ credential: operatorCredential, audience: "operator" }}
          requestId={first.requestId}
          inline
        />,
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Histórico do pedido" }),
      );
      expect(screen.getAllByText("Pedido recebido")).toHaveLength(2);
      expect(screen.getByText("Pessoa que aceitou")).toBeTruthy();
      expect(screen.getByText("Pedido atualizado")).toBeTruthy();
      expect(screen.getByText("Gerente")).toBeTruthy();
      expect(transport.accept).not.toHaveBeenCalled();
    },
  );
  it.each([false, true])(
    "DEC-340 mostra etapas só ao abrir Histórico, sem chevron de jornada e sem escrita, noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      const view = render(operatorView());
      const card = screen.getByRole("article", {
        name: `Pedido ${first.protocol}`,
      });
      expect(
        within(card).queryByRole("list", {
          name: "Resumo das etapas do pedido",
        }),
      ).toBeNull();
      expect(
        within(card).queryByRole("list", { name: "Etapas do pedido" }),
      ).toBeNull();
      orderPartControl(`Pedido ${first.protocol}`);
      const history = within(card).getByRole("button", {
        name: "Histórico do pedido",
      });
      fireEvent.click(history);
      const rows = within(
        within(card).getByRole("list", { name: "Histórico do pedido" }),
      ).getAllByRole("listitem");
      expect(rows.map((row) => row.getAttribute("aria-label"))).toEqual([
        "Pedido recebido: Concluído",
        "Pedido aceito: A seguir",
      ]);
      expect(rows[0].querySelector("time")?.dateTime).toBe(
        new Date(first.submittedAt).toISOString(),
      );
      expect(rows[1].querySelector("time")).toBeNull();
      expect(within(card).queryByLabelText("Expandir atendimento")).toBeNull();
      expect(within(card).queryByText("Preparo iniciado")).toBeNull();
      expect(history.getAttribute("aria-expanded")).toBe("true");
      expect(view.container.querySelector("button button")).toBeNull();
      expect(transport.accept).not.toHaveBeenCalled();
      document.documentElement.classList.remove("dark");
    },
  );
  it("Pedido expande apenas especificações e observações sem cabeçalho clicável nem notas duplicadas", () => {
    render(operatorView());
    const article = screen.getByRole("article", {
      name: `Pedido ${first.protocol}`,
    });
    expect(
      within(article).queryByRole("button", {
        name: `Pedido ${first.protocol}`,
      }),
    ).toBeNull();
    orderPartControl(`Pedido ${first.protocol}`);
    const items = within(article).getByRole("button", {
      name: /^Pedido(?: #[^\s]+ ·)? 02 itens$/,
    });
    expect(items.getAttribute("aria-expanded")).toBe("false");
    expect(within(article).queryByText("Bem tostado")).toBeNull();
    fireEvent.click(items);
    expect(items.getAttribute("aria-expanded")).toBe("true");
    expect(within(article).getByText("Bem tostado")).toBeTruthy();
    expect(
      within(article).getAllByRole("button", {
        name: /^Pedido(?: #[^\s]+ ·)? 02 itens$/,
      }),
    ).toHaveLength(1);
    expect(within(article).getAllByText("Bem tostado")).toHaveLength(1);
    fireEvent.click(items);
    expect(within(article).queryByText("Bem tostado")).toBeNull();
    expect(within(article).getByText("Cliente fictício")).toBeTruthy();
    expect(transport.accept).not.toHaveBeenCalled();
  });
  it("revela observações apenas em Pedido e mantém ações e partes independentes", () => {
    const previousRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) =>
      name.endsWith(":operatorDetail")
        ? { ...previousRead(name, args), attendance: { accepted: null } }
        : previousRead(name, args),
    );
    const action = vi.fn();
    const view = render(
      <TrackingBoundary audience="operator">
        <OrderDetail
          scope={{ credential: operatorCredential, audience: "operator" }}
          requestId={first.requestId}
          inline
          renderOperatorActions={() => (
            <button type="button" onClick={action}>
              Aceitar pedido de teste
            </button>
          )}
        />
      </TrackingBoundary>,
    );
    expect(screen.queryByText("Bem tostado")).toBeNull();
    expect(screen.queryByText("Rua Um, 10")).toBeNull();
    expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.endsWith(":operatorTimeline"),
      ),
    ).toBe(false);
    const accept = screen.getByRole("button", {
      name: "Aceitar pedido de teste",
    });
    expect(accept.parentElement?.closest("button")).toBeNull();
    fireEvent.click(accept);
    expect(action).toHaveBeenCalledOnce();
    const delivery = screen.getByRole("button", { name: /^Entrega / });
    expect(screen.queryByRole("button", { name: /^Pagamento / })).toBeNull();
    const order = screen.getByRole("button", {
      name: /^Pedido(?: #[^\s]+ ·)? 02 itens$/,
    });
    fireEvent.click(delivery);
    expect(delivery.getAttribute("aria-expanded")).toBe("true");
    expect(order.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(order);
    expect(screen.getByText("Bem tostado")).toBeTruthy();
    fireEvent.click(order);
    expect(screen.queryByText("Bem tostado")).toBeNull();
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
    fireEvent.click(delivery);
    expect(screen.queryByText("Rua Um, 10")).toBeNull();
    expect(screen.getByText("Crédito · na entrega")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico do pedido" }),
    );
    expect(
      transport.read.mock.calls.some(([name]) =>
        name.endsWith(":operatorTimeline"),
      ),
    ).toBe(true);
    expect(view.container.querySelector("button button")).toBeNull();
  });
  it("o opt-in interno não altera acompanhamento público nem inventa horários nas etapas futuras", () => {
    render(
      <TrackingBoundary audience="customer">
        <OrderDetail
          scope={{ credential: customer, audience: "customer" }}
          requestId={first.requestId}
          inline
        />
      </TrackingBoundary>,
    );
    expect(
      screen.queryByRole("button", {
        name: /^Pedido(?: #[^\s]+ ·)? 02 itens$/,
      }),
    ).toBeNull();
    const timeline = screen.getByRole("region", { name: "Acompanhamento" });
    expect(
      within(timeline)
        .getByRole("listitem", { name: "Em preparo: A seguir" })
        .querySelector("time"),
    ).toBeNull();
    expect(screen.getByText("Detalhes do pedido")).toBeTruthy();
  });
});

it.each([false, true])(
  "DEC434 — continua a fila nativa após o último cursor sem declarar catálogo vazio, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    transport.read.mockImplementation((_name, args) => ({
      page: [],
      isDone: args.paginationOpts.cursor === "next-434",
      continueCursor: "next-434",
    }));
    const continuation = vi.fn((found: boolean) => (
      <span>{found ? "Catálogo presente" : "Continuar com PDV"}</span>
    ));
    render(
      <OrderHistoryPage
        scope={{ audience: "operator", credential: operatorCredential }}
        onSelect={vi.fn()}
        renderAfter={continuation}
      />,
    );
    expect(continuation).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(continuation).toHaveBeenCalledWith(false);
    expect(screen.getByText("Continuar com PDV")).toBeTruthy();
    expect(screen.queryByText("Nenhum pedido em andamento")).toBeNull();
    document.documentElement.classList.remove("dark");
  },
);

it("DEC480 acompanhamento renova total e preserva a ficha após a linha sair da página", async () => {
  await initializeTrackingFixture();
  const previous = transport.read.getMockImplementation()!;
  const initial = {
    requestId: first.requestId,
    protocol: first.protocol,
    submittedAt: first.submittedAt,
    fulfillment: "delivery",
    totalCents: 6000,
    quantity: 1,
    stage: "accepted",
    workState: "accepted",
    sectors: [],
    contactName: "Cliente fictício",
  };
  let moved = false;
  transport.read.mockImplementation((name: string, args: unknown) =>
    name === "catalog/operationalOverview:selectedSummary"
      ? {
          ...initial,
          totalCents: 6900,
          quantity: 2,
          stage: "preparing",
          workState: "preparing",
        }
      : name === "catalog/tracking:operatorQueue"
        ? { page: moved ? [] : [initial], isDone: true, continueCursor: "" }
        : name === "operations/cardPreparation:action"
          ? undefined
          : previous(name, args),
  );
  const props = {
    scope: { credential: operatorCredential, audience: "operator" as const },
    onSelect: vi.fn(),
    renderExpanded: () => (
      <input aria-label="Consulta em curso" defaultValue="Preservada" />
    ),
  };
  const ui = render(<OrderHistoryPage {...props} />);
  fireEvent.click(orderPartControl(`Pedido ${first.protocol}`));
  ui.rerender(<OrderHistoryPage {...props} expandedId={first.requestId} />);
  const draft = screen.getByLabelText("Consulta em curso");
  moved = true;
  ui.rerender(<OrderHistoryPage {...props} expandedId={first.requestId} />);
  expect(screen.getByLabelText("Consulta em curso")).toBe(draft);
  expect(allOrderCards(new RegExp("Pedido " + first.protocol))).toHaveLength(1);
  expect(readOrderCard("Pedido " + first.protocol).textContent).toMatch(
    /69,00/,
  );
});
