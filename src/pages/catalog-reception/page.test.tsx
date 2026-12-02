// @vitest-environment jsdom
// Stage conversations have independent permission and transport coverage.
vi.mock("@/pages/catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: ({
    label,
    triggerLabel,
    pending,
    disabled,
    whatsapp,
  }: {
    label: string;
    triggerLabel?: string;
    pending?: boolean;
    disabled?: boolean;
    whatsapp?: { onConfigure?: () => void };
  }) => (
    <button
      type="button"
      aria-label={triggerLabel ?? `Conversas de ${label}`}
      data-stage-pending={pending || undefined}
      data-whatsapp-panel={whatsapp ? "true" : undefined}
      data-whatsapp-setup={whatsapp?.onConfigure ? "true" : undefined}
      disabled={disabled}
      onClick={whatsapp?.onConfigure}
    >{triggerLabel}</button>
  ),
}));
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getFunctionName,
  makeFunctionReference,
  type ApiFromModules,
  type FunctionArgs,
  type FunctionReturnType,
} from "convex/server";
import { ConvexError } from "convex/values";
import { ConvexHttpClient } from "convex/browser";
import { toast } from "@/components/providers/operationToast";
import { convexTest } from "convex-test";
import { Blob as NodeBlob } from "node:buffer";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { OperationalRequestNavigation } from "@/pages/dashboard/_components/OperationalRequestNavigation";
import { HomeMenuTargetContext, HomeSectorCardsContext } from "@/pages/dashboard/_components/OperationalHome";
import { OperationalSectorContext } from "@/pages/dashboard/_components/OperationalSectorSwitcher";
import { formatCheckoutMoney } from "@/pages/catalog/_components/checkoutPayment";
import { buildDeliveryPayment } from "@/convex/operations/orderDeliveryModel";
import type { OrderCardSummary } from "@/convex/operations/orderCardContracts";
import type * as OrderJourneyApi from "@/convex/operations/orderJourney";
import CatalogReceptionPage from "./page";
import type { OrderSearchEntry } from "@/convex/operations/orderSearchContracts";
import { canReceiveCatalog } from "./access";
import { ReadyDeliveryCorrection } from "./ReadyDeliveryCorrection";
import { AttentionOtherSectorPendencies } from "./DeliveryPendencies";
import type { CentralEntry } from "@/convex/administration/contracts";
import { operationalSectors } from "@/convex/catalog/operationalOverviewModel";
type OverviewApi = ApiFromModules<{
  overview: typeof import("@/convex/catalog/operationalOverview");
}>["overview"];
type ReturnsApi = ApiFromModules<{
  returns: typeof import("@/convex/operations/returns");
}>["returns"];
type ReceivedApi = ApiFromModules<{ received: typeof import("@/convex/operations/receivedDelivery") }>["received"];
const receivedDetail = makeFunctionReference<"query", FunctionArgs<ReceivedApi["detail"]>, FunctionReturnType<ReceivedApi["detail"]>>("operations/receivedDelivery:detail");
const receivedOverview = makeFunctionReference<"query", FunctionArgs<ReceivedApi["overview"]>, FunctionReturnType<ReceivedApi["overview"]>>("operations/receivedDelivery:overview");
const receivedReport = makeFunctionReference<"mutation", FunctionArgs<ReceivedApi["report"]>, FunctionReturnType<ReceivedApi["report"]>>("operations/receivedDelivery:report");
const receivedChange = makeFunctionReference<"mutation", FunctionArgs<ReceivedApi["change"]>, FunctionReturnType<ReceivedApi["change"]>>("operations/receivedDelivery:change");
const receivedMediaHttp = import.meta.glob("../../../convex/http.ts")["../../../convex/http.ts"];
type JourneyDetail = ApiFromModules<{ orderJourney: typeof OrderJourneyApi }>["orderJourney"]["detail"];
const journeyDetail = makeFunctionReference<
  "query", FunctionArgs<JourneyDetail>, FunctionReturnType<JourneyDetail>
>("operations/orderJourney:detail");
const returnAvailabilityRef = makeFunctionReference<
  "query",
  FunctionArgs<ReturnsApi["availability"]>,
  FunctionReturnType<ReturnsApi["availability"]>
>("operations/returns:availability");
const groupedCountsRef = makeFunctionReference<
  "query",
  FunctionArgs<OverviewApi["counts"]>,
  FunctionReturnType<OverviewApi["counts"]>
>("catalog/operationalOverview:counts");
const groupedPageRef = makeFunctionReference<
  "query",
  FunctionArgs<OverviewApi["page"]>,
  FunctionReturnType<OverviewApi["page"]>
>("catalog/operationalOverview:page");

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
function orderPartControl(name: string) {
  const card = screen.queryByRole("article", { name });
  if (card) {
    if (card.hasAttribute("data-reception-order-card"))
      return within(card).getByRole("button", {
        name: /^(?:(?:Expandir|Recolher) pedido|Ver (?:mais|menos) do pedido)/,
      });
    const expand = within(card).queryByRole("button", {
      name: /^Expandir pedido/,
    });
    if (expand) fireEvent.click(expand);
    return within(card).getByRole("button", { name: /^Pedido(?:\s|$)/ });
  }
  return screen.getByRole("button", { name });
}
const transport = vi.hoisted(() => ({ read: vi.fn(), accept: vi.fn() }));
const mobile = vi.hoisted(() => ({ active: false }));
// The canonical print control validates authorization and ACK in its own suite.
vi.mock("../operations/ProductionPrintControl", () => ({
  ProductionPrintControl: ({
    unit,
    order,
  }: {
    unit: string;
    order: { requestId: string };
  }) => (
    <button
      type="button"
      aria-label="Imprimir ficha da cozinha"
      data-unit={unit}
      data-order={order.requestId}
    />
  ),
}));
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => undefined,
}));
const notices = vi.hoisted(() => ({
  data: { queues: [{ value: "separacao", available: true, unread: false }] } as {
    queues: { value: string; available: boolean; unread: boolean; count?: number }[];
  },
  viewed: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) =>
    args === "skip"
      ? undefined
      : transport.read(getFunctionName(reference), args),
  useMutation: () => transport.accept,
  usePaginatedQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) => {
    const name = getFunctionName(reference);
    const rows = args !== "skip" ? transport.read(name, args) : undefined;
    return { results: name === "operations/orderSearch:search" && Array.isArray(rows) ? rows : [], status: "Exhausted", loadMore: vi.fn() };
  },
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => mobile.active }));
vi.mock("@/pages/dashboard/_lib/useOperationalQueueNotices", () => ({
  useOperationalQueueNotices: () => ({ data: notices.data }),
  useQueueRowsViewed: (...args: unknown[]) => notices.viewed(...args),
}));
vi.mock("@/pages/dashboard/_components/WhatsAppAuthorizedAction", () => ({
  WhatsAppAuthorizedAction: ({ phone }: { phone?: string | null }) => (
    <button
      type="button"
      aria-label="WhatsApp autorizado"
      data-phone={phone ?? ""}
    />
  ),
}));
vi.mock("../operations/PaymentControl", () => ({ PaymentControl: () => null }));
const credential = "b".repeat(64);
beforeEach(() => {
  vi.clearAllMocks();
  mobile.active = false;
  notices.data = {
    queues: [{ value: "separacao", available: true, unread: false }],
  };
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
async function fixture(separationOnly = false) {
  const modules = {
    "./operations/orderJourney.ts": () => import("@/convex/operations/orderJourney"),
    "./operations/changes.ts": () => import("@/convex/operations/changes"),
    "./operations/preparationReturns.ts": () =>
      import("@/convex/operations/preparationReturns"),
    "./operations/orderPayment.ts": () =>
      import("@/convex/operations/orderPayment"),
    "./operations/returns.ts": () => import("@/convex/operations/returns"),
    "./operations/baskets.ts": () => import("@/convex/operations/baskets"),
    "./operations/fulfillment.ts": () =>
      import("@/convex/operations/fulfillment"),
    "./operations/dispatch.ts": () => import("@/convex/operations/dispatch"),
    "./operations/receivedDelivery.ts": () => import("@/convex/operations/receivedDelivery"),
    "./operations/reasonMedia.ts": () => import("@/convex/operations/reasonMedia"),
    "./http.ts": receivedMediaHttp,
    "./catalog/preparation.ts": () => import("@/convex/catalog/preparation"),
    "./venda/presencialPreparation.ts": () =>
      import("@/convex/venda/presencialPreparation"),
    "./_generated/api.js": () => import("@/convex/_generated/api.js"),
    "./_generated/server.js": () => import("@/convex/_generated/server.js"),
    "./auth/operators.ts": () => import("@/convex/auth/operators"),
    "./catalog/customerContexts.ts": () =>
      import("@/convex/catalog/customerContexts"),
    "./catalog/bag.ts": () => import("@/convex/catalog/bag"),
    "./catalog/delivery.ts": () => import("@/convex/catalog/delivery"),
    "./catalog/requests.ts": () => import("@/convex/catalog/requests"),
    "./catalog/tracking.ts": () => import("@/convex/catalog/tracking"),
    "./catalog/operationalOverview.ts": () =>
      import("@/convex/catalog/operationalOverview"),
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
      name: separationOnly ? "Padaria" : "Lanches",
      slug: separationOnly ? "padaria" : "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    await ctx.db.insert("products", {
      categoryId,
      documentKey: "misto",
      name: separationOnly ? "Pão francês" : "Misto Quente",
      description: separationOnly ? "Pão assado." : "Pão, presunto e queijo.",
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
  return { t, customer, sent };
}

function view(
  role = "gerente",
  units = ["matriz"],
  onBack = vi.fn(),
  token = credential,
  ready = true,
  initialStage?: "received" | "accepted" | "preparing" | "ready" | "delivery",
) {
  return (
    <OperatorContext.Provider
      value={{
        credential: token,
        operator: {
          operatorId: "TEST-248",
          name: "Atendente fictício",
          role,
          units,
        },
        ready,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <CatalogReceptionPage onBack={onBack}
        initialStage={initialStage === "delivery" ? undefined : initialStage}
        initialQueue={initialStage === "delivery" ? "delivery" : undefined} />
    </OperatorContext.Provider>
  );
}

it.each(["gerente", "atendente"])("DEC616 mantém um balão no Delivery e limita o atalho de configuração para %s", (role) => {
  const openReceivingSettings = vi.fn();
  render(
    <OperationalNavigationContext.Provider value={{ page: "delivery", navigate: vi.fn(), openReceivingSettings }}>
      {view(role)}
    </OperationalNavigationContext.Provider>,
  );
  const header = within(screen.getByRole("heading", { name: "Delivery" }).closest("header")!);
  const chats = header.getAllByRole("button", { name: "Conversas de Recebidos" });
  expect(chats).toHaveLength(1);
  expect(chats[0].getAttribute("data-whatsapp-panel")).toBe("true");
  expect(chats[0].hasAttribute("disabled")).toBe(false);
  fireEvent.click(chats[0]);
  if (role === "gerente") expect(openReceivingSettings).toHaveBeenCalledExactlyOnceWith("matriz", "whatsapp");
  else expect(openReceivingSettings).not.toHaveBeenCalled();
});

async function configure(f: Awaited<ReturnType<typeof fixture>>) {
  const access = {
    credential,
    unit: "matriz" as const,
    mode: "atendimento" as const,
  };
  const queue = await f.t.query(api.catalog.tracking.operatorQueue, {
    ...access,
    paginationOpts: { numItems: 20, cursor: null },
  });
  const detail = await f.t.query(api.catalog.tracking.operatorDetail, {
    ...access,
    requestId: f.sent.requestId,
  });
  const events = await f.t.query(api.catalog.tracking.operatorTimeline, {
    ...access,
    requestId: f.sent.requestId,
    paginationOpts: { numItems: 20, cursor: null },
  });
  const separation = await f.t.query(api.catalog.preparation.queue, {
    ...access,
    sector: "atendimento",
    paginationOpts: { numItems: 20, cursor: null },
  });
  const dashboard = await f.t.query(
    api.catalog.tracking.operatorDashboard,
    access,
  );
  const count = await f.t.query(api.catalog.preparation.pendingCount, {
    ...access,
    sector: "atendimento",
  });
  const order = { kind: "catalog" as const, requestId: f.sent.requestId };
  const received = await f.t.query(receivedDetail, { credential, unit: access.unit, order });
  const returnAvailability = await f.t.query(returnAvailabilityRef, {
    ...access,
    order,
  });
  const changes = await f.t.query(api.operations.changes.detail, {
    ...access,
    order,
  });
  const baskets = await f.t.query(api.operations.baskets.status, {
    credential,
    unit: access.unit,
    order,
  });
  const basketQueue = await f.t.query(api.operations.baskets.list, {
    credential,
    unit: access.unit,
    view: "pending",
    paginationOpts: { numItems: 20, cursor: null },
  });
  const fulfillment = await f.t.query(api.operations.fulfillment.detail, {
    credential,
    unit: access.unit,
    order,
  });
  const dispatch = detail?.attendance.accepted
    ? await f.t.query(api.operations.dispatch.detail, { ...access, order })
    : null;
  const physicalQueue = await f.t.query(api.venda.presencialPreparation.queue, {
    credential,
    unit: access.unit,
    sector: "atendimento",
    paginationOpts: { numItems: 20, cursor: null },
  });
  const progress = await f.t.query(api.catalog.tracking.operatorProgress, {
    ...access,
    requestId: f.sent.requestId,
  });
  const overview = Object.fromEntries(
    await Promise.all(
      (
        [
          "all",
          "preparing",
          "accepted",
          "started",
          "ready",
          "delivery",
          "history",
        ] as const
      ).map(async (view) => [
        view,
        await f.t.query(api.catalog.tracking.operatorOverview, {
          ...access,
          view,
          paginationOpts: { numItems: 20, cursor: null },
        }),
      ]),
    ),
  );
  const journeys = Object.fromEntries(
    await Promise.all(
      (
        ["received", "preparing", "ready", "delivery", "returning", "settlement", "completed"] as const
      ).flatMap((stage) =>
        (["catalog", "pdv"] as const).map(async (origin) => [
          `${stage}:${origin}`,
          await f.t.query(api.operations.dispatch.journey, {
            ...access,
            stage,
            origin,
            paginationOpts: { numItems: 20, cursor: null },
          }),
        ]),
      ),
    ),
  );
  const earlyJourneys = Object.fromEntries(await Promise.all(
    (["received", "preparing"] as const).flatMap(stage =>
      (["arrival", "number"] as const).map(async orderBy => [
        `${stage}:${orderBy}`,
        await f.t.query(api.catalog.tracking.orderedEarlyJourney, {
          ...access, stage, orderBy, paginationOpts: { numItems: 20, cursor: null },
        }),
      ])),
  ));
  const groupedCounts = await f.t.query(groupedCountsRef, access);
  const groupedPages = Object.fromEntries(
    await Promise.all(
      operationalSectors.map(async (sector) => [
        sector,
        await f.t.query(groupedPageRef, {
          ...access,
          sector,
          paginationOpts: { numItems: 20, cursor: null },
        }),
      ]),
    ),
  );
  if (
    process.env.RECEPTION333_FIXTURE &&
    detail &&
    !detail.attendance.accepted
  ) {
    writeFileSync(
      process.env.RECEPTION333_FIXTURE,
      JSON.stringify(
        {
          "catalog/tracking:operatorQueue": queue,
          "catalog/tracking:operatorDetail": detail,
          "catalog/tracking:operatorTimeline": events,
          "catalog/tracking:operatorProgress": progress,
          "catalog/operationalOverview:counts": groupedCounts,
          "catalog/operationalOverview:pages": groupedPages,
          "operations/changes:detail": changes,
          "operations/returns:availability": returnAvailability,
          "operations/fulfillment:detail": fulfillment,
        },
        null,
        2,
      ),
    );
  }
  const itemPreparation = await f.t.query(
    makeFunctionReference<"query">(
      "operations/preparationReturns:availability",
    ),
    { ...access, order },
  );
  const payment = await f.t.query(
    makeFunctionReference<"query">("operations/orderPayment:detail"),
    { ...access, mode: "caixa", order },
  );
  const selectedSummary = await f.t.query(
    makeFunctionReference<"query">(
      "catalog/operationalOverview:selectedSummary",
    ),
    { ...access, requestId: f.sent.requestId },
  );
  transport.read.mockImplementation((name, args) => {
    if (name === "operations/receivedDelivery:overview") return { count: 0, orders: [] };
    if (name === "operations/preparingDelivery:overview") return [];
    if (name === "operations/receivedDelivery:detail") return received;
    if (name === "operations/manualChannels:read")
      return { share: true, attend: true, catalogUrl: "" };
    if (name === "production/stations:access")
      return { manager: true, stations: ["separacao"] };
    if (name === "chat/native:context") return { available: false };
    if (name === "catalog/operationalOverview:selectedSummary")
      return selectedSummary;
    if (name === "operations/dineIn:clock") return Date.now();
    if (name === "operations/dineIn:detail") return null;
    if (name === "operations/dineIn:history") return [];
    if (name === "operations/attendancePrints:history" || name === "clients/receivables:orderHistory") return [];
    if (name === "operations/deliveryRefunds:detail") return null;
    if (name === "operations/finance:events")
      return { page: [], isDone: true, continueCursor: "" };
    if (name === "operations/preparationReturns:availability")
      return itemPreparation;
    if (name === "operations/orderPayment:detail") return payment;
    if (name === "catalog/tracking:operatorQueue") return queue;
    if (name === "catalog/tracking:operatorOverview")
      return overview[args.view];
    if (name === "catalog/operationalOverview:counts") return groupedCounts;
    if (name === "catalog/operationalOverview:page")
      return groupedPages[args.sector];
    if (name === "catalog/tracking:operatorDetail") return detail;
    if (name === "catalog/tracking:operatorTimeline") return events;
    if (name === "catalog/tracking:operatorDashboard") return dashboard;
    if (name === "catalog/tracking:operatorProgress") return progress;
    if (name === "catalog/preparation:pendingCount") return count;
    if (name === "catalog/preparation:queue") return separation;
    if (name === "operations/cardPreparation:action") return null;
    if (name === "operations/changes:detail") return changes;
    if (name === "operations/returns:availability") return returnAvailability;
    if (name === "operations/baskets:status") return baskets;
    if (name === "operations/baskets:list") return basketQueue;
    if (name === "operations/fulfillment:detail") return fulfillment;
    if (name === "operations/fulfillment:responsibility")
      return {
        manager: true,
        version: 0,
        operatorId: null,
        name: null,
        candidates: [],
      };
    if (name === "operations/orderPrints:history")
      return (
        fulfillment?.events.filter((event) => event.action === "print") ?? []
      );
    if (name === "operations/dispatch:detail") return dispatch;
    if (name === "catalog/tracking:orderedEarlyJourney")
      return earlyJourneys[`${args.stage}:${args.orderBy}`];
    if (name === "operations/dispatch:queueOrderOptions") return { distance: false };
    if (name === "operations/dispatch:journey")
      return journeys[`${args.stage}:${args.origin}`];
    if (name === "operations/dispatch:orderedJourney")
      return { page: [
        ...(journeys[`${args.stage}:catalog`]?.page ?? []),
        ...(journeys[`${args.stage}:pdv`]?.page ?? []),
      ], isDone: true, continueCursor: "" };
    if (name === "venda/presencialPreparation:queue") return physicalQueue;
    if (
      name === "operations/dispatch:list" ||
      name === "operations/dispatch:ready"
    )
      return { page: [], isDone: true, continueCursor: "" };
    if (name === "operations/dispatch:couriers") return [];
    if (name === "operations/terminals:list") return undefined;
    if (name === "operations/finance:counts")
      return {
        assigned: 0,
        en_route: 0,
        delivered: 0,
        settlement: 0,
        finalized: 0,
      };
    if (name === "operations/cancellations:options")
      return {
        actorId: "fixture",
        canConfigure: false,
        people: [],
        routing: null,
      };
    if (name === "operations/returns:history")
      return { page: [], isDone: true, continueCursor: "" };
    if (name === "administration/central:deliveryPendencies")
      return { actorId: "fixture", byStage: [], other: [] };
    if (name === "clients/orderCustomer:context" || name === "operations/paperPreparation:detail") return null;
    throw Error("Unexpected reception query " + name);
  });
  transport.accept.mockImplementation(async (args) => {
    const result = await f.t.mutation(
      api.catalog.attendanceOrders.accept,
      args,
    );
    await configure(f);
    return result;
  });
}
it("DEC690 ordena por chegada ou número e usa a mesma ordem entre páginas", async () => {
  const f = await fixture();
  await f.t.mutation(api.catalog.attendanceOrders.accept, {
    credential, unit: "matriz", mode: "atendimento", requestId: f.sent.requestId, expectedVersion: 1,
  });
  await f.t.run(async ({ db }) => {
    const request = (await db.get(f.sent.requestId))!;
    const work = (await db.get(request.acceptedOrderId!))!;
    const { _id: requestId, _creationTime: requestCreated, ...receipt } = request;
    const { _id: workId, _creationTime: workCreated, ...operational } = work;
    void requestCreated;
    void workCreated;
    await db.patch(requestId, { protocolNumber: 7 });
    const earlier = await db.insert("catalogOrderRequests", {
      ...receipt, protocolNumber: 14, submittedAt: receipt.submittedAt - 60_000,
    });
    const earlierWork = await db.insert("catalogOperationalOrders", {
      ...operational, requestId: earlier, acceptedAt: operational.acceptedAt - 60_000,
    });
    await db.patch(earlier, { acceptedOrderId: earlierWork });
    expect(workId).not.toBe(earlierWork);
  });
  const queryArgs = { credential, unit: "matriz", mode: "atendimento", stage: "preparing" } as const;
  const first = await f.t.query(api.operations.dispatch.orderedJourney, {
    ...queryArgs, orderBy: "arrival", paginationOpts: { numItems: 1, cursor: null },
  });
  expect(first.page.map(row => row.number)).toEqual(["#000014"]);
  expect(first.isDone).toBe(false);
  const next = await f.t.query(api.operations.dispatch.orderedJourney, {
    ...queryArgs, orderBy: "arrival", paginationOpts: { numItems: 1, cursor: first.continueCursor },
  });
  expect(next.page.map(row => row.number)).toEqual(["#000007"]);
  expect(next.isDone).toBe(true);
  const byNumber = await f.t.query(api.operations.dispatch.orderedJourney, {
    ...queryArgs, orderBy: "number", paginationOpts: { numItems: 2, cursor: null },
  });
  expect(byNumber.page.map(row => row.number)).toEqual(["#000007", "#000014"]);
  const preparation = await f.t.query(api.catalog.tracking.orderedEarlyJourney, {
    ...queryArgs, orderBy: "number", paginationOpts: { numItems: 2, cursor: null },
  });
  expect(preparation.page.map(row => row.kind === "catalog" ? row.card.protocol : row.card.number))
    .toEqual(["#000007", "#000014"]);
});

it("DEC690 aplica o mesmo menu de ordenação por etapa a gerente e atendente", async () => {
  mobile.active = true;
  const f = await fixture();
  await configure(f);
  const read = transport.read.getMockImplementation()!;
  transport.read.mockImplementation((name, args) => name === "operations/dispatch:queueOrderOptions"
    ? { distance: true } : read(name, args));

  for (const role of ["gerente", "atendente"]) {
    const { unmount } = render(view(role));
    const openSortMenu = () => {
      fireEvent.click(screen.getByRole("button", { name: "Menu" }));
      fireEvent.click(screen.getByRole("button", { name: "Ordenar fichas" }));
    };
    openSortMenu();
    expect(screen.getByRole("button", { name: "Ordem de chegada", pressed: true })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mais perto da loja" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Número do pedido" }));
    expect(transport.read).toHaveBeenCalledWith("catalog/tracking:orderedEarlyJourney",
      expect.objectContaining({ stage: "received", orderBy: "number" }));
    const stages = within(screen.getByRole("navigation", { name: "Etapas do Delivery" }));
    fireEvent.click(stages.getByRole("button", { name: /^Entrega/ }));
    openSortMenu();
    fireEvent.click(screen.getByRole("button", { name: "Mais perto da loja" }));
    expect(transport.read).toHaveBeenCalledWith("operations/dispatch:orderedJourney",
      expect.objectContaining({ stage: "delivery", orderBy: "distance" }));
    unmount();
  }
});

it("DEC690 ordena a Entrega pela Matriz e deixa os destinos sem ponto no fim", async () => {
  const f = await fixture();
  const scope = { credential, unit: "matriz", mode: "atendimento" } as const;
  await f.t.mutation(api.catalog.attendanceOrders.accept, {
    ...scope, requestId: f.sent.requestId, expectedVersion: 1,
  });
  const point = { latitude: -11.3481578, longitude: -62.2877409 };
  await f.t.run(async ({ db }) => {
    const row = (await db.get(f.sent.requestId))!;
    const work = (await db.get(row.acceptedOrderId!))!;
    const { _id: requestId, _creationTime: requestCreated, ...receipt } = row;
    const { _id: workId, _creationTime: workCreated, ...operational } = work;
    void requestCreated;
    void workCreated;
    await db.patch(requestId, { protocolNumber: 7 });
    await db.patch(workId, { preparationReadyAt: row.submittedAt, conferenceRequired: false });
    const address = row.delivery.destination!;
    const addressKey = JSON.stringify([address.logradouro, address.numero, address.bairro,
      address.complemento ?? "", address.referencia ?? "", "", ""]);
    const actor = (await db.query("operators").first())!;
    for (const [number, offset] of [[14, 0.02], [23, 0.002]]) {
      const id = await db.insert("catalogOrderRequests", {
        ...receipt, protocolNumber: number, submittedAt: row.submittedAt + number,
      });
      const acceptedOrderId = await db.insert("catalogOperationalOrders", {
        ...operational, requestId: id, preparationReadyAt: row.submittedAt, conferenceRequired: false,
      });
      await db.patch(id, { acceptedOrderId });
      await db.insert("orderDeliveryLocations", {
        unit: "matriz", order: { kind: "catalog", requestId: id }, orderKey: `catalog:${id}`,
        addressKey, version: 1,
        suggestion: {
          origin: "test", reference: "Destino fictício", state: "approved",
          point: { latitude: point.latitude + offset, longitude: point.longitude },
          submitted: { at: row.submittedAt, actor: { operatorId: actor._id, name: actor.name, role: actor.role } },
        },
      });
    }
  });
  vi.stubEnv("ORDER_QUEUE_STORE_POINTS", JSON.stringify({ matriz: point }));
  try {
    expect(await f.t.query(api.operations.dispatch.queueOrderOptions, scope)).toEqual({ distance: true });
    const args = { ...scope, stage: "delivery", orderBy: "distance" } as const;
    const first = await f.t.query(api.operations.dispatch.orderedJourney, {
      ...args, paginationOpts: { numItems: 1, cursor: null },
    });
    expect(first.page.map(row => row.number)).toEqual(["#000023"]);
    const remaining = await f.t.query(api.operations.dispatch.orderedJourney, {
      ...args, paginationOpts: { numItems: 2, cursor: first.continueCursor },
    });
    expect(remaining.page.map(row => row.number)).toEqual(["#000014", "#000007"]);
    expect(remaining.isDone).toBe(true);
  } finally {
    vi.unstubAllEnvs();
  }
});

function openQueues() {
  const existing = screen.queryByRole("dialog", {
    name: "Etapas de Delivery",
  });
  if (existing) return existing;
  fireEvent.click(
    screen.getByRole("button", { name: "Escolher fila de Delivery" }),
  );
  return screen.getByRole("dialog", { name: "Etapas de Delivery" });
}
function chooseQueue(name: string) {
  fireEvent.click(within(openQueues()).getByRole("button", { name }));
}
function snapshot(name: string) {
  if (process.env.RECEPTION250_SNAPSHOTS)
    writeFileSync(
      path.join(
        process.env.RECEPTION250_SNAPSHOTS,
        `alvorada-reception250-${name}.html`,
      ),
      document.body.innerHTML,
    );
}

it("DEC613 abre as fichas em Delivery → Entrega no mobile da gerência sem tocar em Carregar mais", async () => {
  mobile.active = true;
  const f = await fixture();
  const scope = { credential, unit: "matriz", mode: "atendimento" } as const;
  await f.t.mutation(api.catalog.attendanceOrders.accept, {
    ...scope,
    requestId: f.sent.requestId,
    expectedVersion: 1,
  });
  await configure(f);
  const order = { kind: "catalog" as const, requestId: f.sent.requestId };
  const detail = await f.t.query(api.operations.dispatch.detail, { ...scope, order });
  const catalogRow = {
    ...detail,
    order,
    ready: true,
    cardSummary: { ...detail.cardSummary, journeyStage: "delivery" },
    noticeToken: { key: `catalog:${order.requestId}`, revision: "1" },
  };
  const pdvRow = {
    ...catalogRow,
    order: { kind: "presencial", pedidoId: "delivery-test-pdv" },
    number: "#PDV01",
    noticeToken: { key: "presencial:delivery-test-pdv", revision: "1" },
  };
  const read = transport.read.getMockImplementation();
  transport.read.mockImplementation((name, args) => {
    if (name === "operations/orderTransfer:detail" || name === "operations/changes:exchangeContext" ||
      name === "operations/cashHandoff:detail")
      return null;
    if (name !== "operations/dispatch:orderedJourney" || args.stage !== "delivery")
      return read?.(name, args);
    return args.paginationOpts.cursor === null
      ? { page: [], isDone: false, continueCursor: "second" }
      : { page: [catalogRow, pdvRow], isDone: true, continueCursor: "" };
  });
  const deliveryNotice = { value: "delivery", count: 2, available: true, unread: false };
  notices.data = { queues: [deliveryNotice] };
  render(view());
  const stages = within(screen.getByRole("navigation", { name: "Etapas do Delivery" }));
  fireEvent.click(stages.getByRole("button", { name: "Entrega 2" }));

  expect(transport.read).toHaveBeenCalledWith("operations/dispatch:orderedJourney", expect.objectContaining({
      stage: "delivery",
      orderBy: "arrival",
      paginationOpts: { numItems: 20, cursor: "second" },
  }));
  for (const label of [`Pedido ${f.sent.protocol}`, "Pedido #PDV01"]) {
    const card = readOrderCard(label);
    expect(card.hasAttribute("data-delivery-stage-card")).toBe(true);
    expect(within(card).getByText("Aguardando entregador")).toBeTruthy();
    expect(within(card).queryByRole("link", { name: "Abrir rota" })).toBeNull();
  }
  expect(screen.queryByRole("button", { name: "Carregar mais" })).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  expect(transport.accept).not.toHaveBeenCalled();
});

it.each(["assigned", "en_route"] as const)("DEC645 agrupa itens de leitura e preserva as ações de Entrega em %s", async state => {
  mobile.active = true;
  const f = await fixture();
  const scope = { credential, unit: "matriz", mode: "atendimento" } as const;
  await f.t.mutation(api.catalog.attendanceOrders.accept, { ...scope, requestId: f.sent.requestId, expectedVersion: 1 });
  await configure(f);
  const order = { kind: "catalog" as const, requestId: f.sent.requestId };
  const original = transport.read.getMockImplementation()!;
  const originalDetail = original("operations/dispatch:detail", { ...scope, order });
  const cash = { method: "cash", cashChange: "exact", cashTenderCents: null } as const;
  const address = { ...originalDetail.cardSummary.deliveryAddress, cidade: "Porto Velho", uf: "RO" };
  let received = state === "en_route";
  let changeKnown = false;
  const row = {
    ...originalDetail, order, ready: true, currentDelivery: true, destination: address,
    dispatch: { state, version: 4, assignedTo: "delivery-642", assignedName: "Entregador Teste 642", equipment: [] },
    noticeToken: { key: `catalog:${order.requestId}`, revision: "1" },
    cardSummary: {
      ...originalDetail.cardSummary, journeyStage: "delivery", deliveryAddress: address, payment: cash,
      deliveryPayment: buildDeliveryPayment(f.sent.totalCents, cash, null),
      charges: { ...originalDetail.cardSummary.charges, deliveryKnown: false },
    },
  };
  transport.read.mockImplementation((name, args) => {
    if (name === "operations/dispatch:orderedJourney" && args.stage === "delivery")
      return { page: [row], isDone: true, continueCursor: "" };
    if (name === "operations/dispatch:detail") return {
      ...row, selectedPayment: cash, terminalBlocked: false, terminalRequired: true,
      departureSettlementBlocked: true, equipment: [{ name: "Sipag Teste 642" }],
      handoff: { checked: received, confirmed: received, fingerprint: "receipt-642" },
    };
    if (name === "operations/cashHandoff:detail") return changeKnown
      ? { required: true, invalid: false, blocked: true, changeCents: 3000, fundCents: 0, canReceive: false }
      : { required: false, invalid: true, blocked: true };
    if (name === "operations/finance:detail") return null;
    if (name === "operations/orderPayment:detail") return { ...original(name, args), preference: cash, record: null };
    if (["operations/orderTransfer:detail", "operations/changes:exchangeContext", "operations/deliveryCorrections:detail"].includes(name)) return null;
    return original(name, args);
  });
  notices.data = { queues: [{ value: "delivery", count: 1, available: true, unread: false }] };
  const tree = () => view("gerente", ["matriz"], vi.fn(), credential, true, "delivery");
  const mounted = render(tree());
  const root = readOrderCard(`Pedido ${f.sent.protocol}`);
  const card = within(root);
  const finance = () => root.querySelector<HTMLElement>("[data-order-card-delivery-finance]")!;
  expect(root.hasAttribute("data-delivery-stage-card")).toBe(true);
  expect(within(finance()).getByText("Dinheiro")).toBeTruthy();
  expect(within(finance()).getByText("Saldo a pagar")).toBeTruthy();
  expect(card.getByText("Porto Velho - RO").hasAttribute("data-delivery-stage-city")).toBe(true);
  const itemsToggle = card.getByRole("button", { name: /^Itens do pedido/ });
  const conference = itemsToggle.querySelector("[data-delivery-stage-conference]")!;
  expect(conference.getAttribute("data-conference-complete")).toBe("true");
  expect(within(conference as HTMLElement).getByRole("status").textContent).toMatch(/\d+ de \d+ conferido/);
  expect(conference.querySelector("svg")).toBeNull();
  expect(root.querySelectorAll("[data-delivery-courier-heading]")).toHaveLength(1);
  expect(card.queryByRole("group", { name: /Antes de sair/ })).toBeNull();
  if (state === "assigned") {
    const status = card.getByText("Aguardando saída");
    expect(status.closest("[data-delivery-stage-courier-row]")?.querySelector("[data-delivery-courier-heading]")).toBeTruthy();
    expect(card.getByRole("button", { name: "Alterar entregador · Entregador Teste 642" }).hasAttribute("data-delivery-courier-compact")).toBe(true);
    expect(card.getByRole("link", { name: "Abrir rota" }).closest("[data-delivery-order-footer]")).toBeTruthy();
  } else expect(card.getByText("A caminho")).toBeTruthy();
  const expectSeparatePaymentRows = () => {
    const method = within(finance()).getByText("Dinheiro").closest("[data-delivery-stage-method]");
    const amount = within(finance()).getByText("Saldo a pagar").closest("dl");
    expect(method?.nextElementSibling).toBe(amount);
  };
  expectSeparatePaymentRows();
  expect(root.querySelector("[data-delivery-stage-items-body]")).toBeNull();
  snapshot(`645-${state}-recolhida`);
  fireEvent.click(card.getByRole("button", { name: /Ver mais do pedido/ }));
  expect(root.querySelectorAll("[data-order-card-delivery-finance]")).toHaveLength(1);
  expect(within(finance()).getByText("A confirmar")).toBeTruthy();
  expect(within(finance()).getByText("Total do pedido")).toBeTruthy();
  expect(within(finance()).getByText("Subtotal", { exact: true })).toBeTruthy();
  expect(within(finance()).queryByText(/Subtotal \|/)).toBeNull();
  expectSeparatePaymentRows();
  expect(itemsToggle.getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(itemsToggle);
  expect(itemsToggle.getAttribute("aria-expanded")).toBe("true");
  const items = root.querySelector<HTMLElement>("[data-order-sale-reading]")!;
  expect(items.closest("[data-delivery-stage-items]")).toBe(conference.closest("[data-delivery-stage-items]"));
  expect(within(items).getAllByRole("listitem").length).toBeGreaterThan(0);
  expect(items.querySelector("button, [role='button'], .lucide-chevron-right")).toBeNull();
  fireEvent.click(within(items).getAllByRole("listitem")[0]);
  expect(card.queryByRole("dialog")).toBeNull();
  expect(card.queryByText("Sem troco")).toBeNull();
  expect(root.querySelectorAll("[data-delivery-courier-heading]")).toHaveLength(1);
  snapshot(`645-${state}-expandida`);
  if (state === "en_route") {
    expect(card.queryByText("Antes de sair")).toBeNull();
    return;
  }
  const blocked = card.getByRole("button", { name: "Sair para entrega" });
  const checklist = card.getByRole("group", { name: "Antes de sair" });
  expect(within(checklist).getByText("1 de 3 conferidos").closest("[data-delivery-stage-checklist-heading]")).toBeTruthy();
  expect(within(checklist).getByRole("checkbox", { name: "Recebi e conferi o pedido" })).toBeTruthy();
  expect(blocked.getAttribute("aria-disabled")).toBe("true");
  expect(card.getByRole("link", { name: "Abrir rota" }).closest("[data-delivery-stage-departure-actions]"))
    .toBe(blocked.closest("[data-delivery-stage-departure-actions]"));
  const reason = root.querySelector("[data-delivery-stage-blocker]");
  expect(reason?.textContent).toBe("Aguardando o Caixa liberar o acerto da saída anterior.");
  expect(blocked.getAttribute("aria-describedby")).toBe(reason?.id);
  expect(card.getByText("1 de 3 conferidos")).toBeTruthy();
  expect(card.getByText("Valor a confirmar")).toBeTruthy();
  expect(card.getByRole("checkbox", { name: "Troco" }).hasAttribute("disabled")).toBe(true);
  expect(card.queryByRole("button", { name: "Confirmar conferência" })).toBeNull();
  const write = vi.spyOn(ConvexHttpClient.prototype, "mutation").mockResolvedValue({});
  fireEvent.click(card.getByRole("checkbox", { name: "Recebi e conferi o pedido" }));
  await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
  expect(getFunctionName(write.mock.calls[0][0])).toBe("operations/dispatch:checkAndConfirmReceipt");
  received = true;
  changeKnown = true;
  mounted.rerender(tree());
  expect(card.getByText("2 de 3 conferidos")).toBeTruthy();
  expect(card.getByRole("checkbox", { name: /Troco · R\$\s*30,00/ }).hasAttribute("disabled")).toBe(true);
  expect(card.getByRole("button", { name: "Sair para entrega" }).getAttribute("aria-disabled")).toBe("true");
  write.mockRestore();
});

it("DEC692/696 separa o atalho de pendências do menu flutuante do Delivery", () => {
  mobile.active = true;
  const entry = (key: string, title: string, version = 1): CentralEntry => ({
    key, title, version, fingerprint: `v${version}`, source: "message", kind: "request",
    area: "pedidos", note: "Cliente pediu revisão", date: "2026-11-19T12:00:00Z",
    sender: "Balcão", senderId: "balcao", recipient: true, sent: false, closed: false,
    priority: 1, orderSectorLabel: "Balcão", status: "open", acknowledged: false,
    assumed: false, response: "", archived: false, recipients: [],
  });
  const old = entry("request:old", "Revisar pedido do balcão");
  const next = entry("request:new", "Conferir outra solicitação");
  let other = [old];
  transport.read.mockImplementation((name) => {
    if (name === "administration/central:deliveryPendencies") return {
      actorId: "dec692-mobile", byStage: [{ entry: { ...old, order: { kind: "catalog", requestId: "fixture" } }, stage: "ready" }], other,
    };
    if (name === "catalog/tracking:operatorDashboard") return { ready: 3 };
  });
  localStorage.removeItem("alvorada:delivery:pendent-seen:matriz:dec692-mobile");
  const openQueue = vi.fn();
  const tree = () => (
    <OperationalRequestNavigation.Provider value={{
      activeQueue: null,
      credential,
      unit: "matriz",
      disabled: false,
      regularNew: 0,
      urgentCount: 2,
      urgentNew: true,
      openOrder: vi.fn(),
      openQueue,
    }}>
      {view()}
    </OperationalRequestNavigation.Provider>
  );
  const { rerender } = render(tree());
  const header = within(screen.getByRole("heading", { name: "Delivery" }).closest("header")!);
  const stages = within(header.getByRole("navigation", { name: "Etapas do Delivery" }));
  const controls = stages.getAllByRole("button");
  expect(controls).toHaveLength(8);
  const pendencies = stages.getByRole("button", { name: "Pendências de outros setores, 1" });
  expect(controls[3]).toBe(pendencies);
  expect(controls[7]).toBe(stages.getByRole("button", { name: "Pesquisar nome ou pedido" }));
  expect(controls.flatMap((control) => Array.from(control.querySelectorAll("[data-delivery-stage-count].text-2xl")))).toHaveLength(6);
  const ready = stages.getByRole("button", { name: /^Prontos 3/ });
  const secondary = ready.querySelector("[data-delivery-stage-pendencies]");
  expect(secondary?.firstElementChild?.textContent).toBe("1");
  expect(secondary?.firstElementChild?.nextElementSibling?.classList.contains("lucide-bell")).toBe(true);
  expect(within(ready).getByText("1 pendência")).toBeTruthy();
  const menu = header.getByRole("button", { name: "Menu" });
  expect(menu.querySelector("[data-delivery-menu-bell]")).toBeNull();
  expect(pendencies.hasAttribute("data-unseen")).toBe(false);
  const panel = () => screen.queryByRole("dialog", { name: "Pendências de outros setores" });
  expect(panel()).toBeNull();

  other = [entry(old.key, old.title, 2)];
  rerender(tree());
  expect(pendencies.hasAttribute("data-unseen")).toBe(false);
  other = [old, next];
  rerender(tree());
  expect(pendencies.hasAttribute("data-unseen")).toBe(true);
  fireEvent.click(menu);
  const floatingMenu = screen.getByRole("dialog", { name: "Menu de operações" });
  expect(floatingMenu.closest("[data-radix-popper-content-wrapper]")?.parentElement).toBe(document.body);
  expect(floatingMenu.classList.contains("overflow-y-auto")).toBe(true);
  expect(within(floatingMenu).getByRole("heading", { name: "Menu · Delivery" })).toBeTruthy();
  expect(within(floatingMenu).getByRole("button", { name: "Outras filas" })).toBeTruthy();
  expect(within(floatingMenu).queryByRole("button", { name: /Revisar pedido do balcão/ })).toBeNull();
  expect(pendencies.hasAttribute("data-unseen")).toBe(true);
  fireEvent.click(within(floatingMenu).getByRole("button", { name: "Fechar painel" }));
  expect(screen.queryByRole("dialog", { name: "Menu de operações" })).toBeNull();
  fireEvent.click(pendencies);
  expect(within(panel()!).getByRole("button", { name: /Revisar pedido do balcão/ })).toBeTruthy();
  expect(pendencies.hasAttribute("data-unseen")).toBe(false);
  fireEvent.click(within(panel()!).getByRole("button", { name: "Fechar painel" }));
  expect(panel()).toBeNull();
  other = [old, next, entry("request:newer", "Revisar cadastro")];
  rerender(tree());
  expect(pendencies.hasAttribute("data-unseen")).toBe(true);
  other = [];
  rerender(tree());
  expect(stages.getByRole("button", { name: "Pendências de outros setores, 0" })).toBe(pendencies);
  fireEvent.click(pendencies);
  expect(within(panel()!).getByText("Nenhuma pendência de outros setores.")).toBeTruthy();
  fireEvent.keyDown(panel()!, { key: "Escape" });
  expect(panel()).toBeNull();
  expect(openQueue).not.toHaveBeenCalled();
});

it.each(["gerente", "atendente"])("DEC-ERP-700 mantém as pendências em um único acesso no Delivery móvel para %s", (role) => {
  mobile.active = true;
  const stageCounts = [["delivery", 1], ["settlement", 3]] as const;
  const snapshot = {
    actorId: "fixture",
    byStage: stageCounts.flatMap(([stage, count]) => Array.from({ length: count }, (_, index) => ({
      stage,
      entry: { key: `${stage}:${index}`, order: { kind: "catalog", requestId: `${stage}-${index}` } },
    }))),
    other: [{ key: "registro:1", title: "Água Mineral", area: "catalogo" }],
  };
  transport.read.mockImplementation((name) => name === "administration/central:deliveryPendencies"
    ? snapshot : undefined);
  const menuTarget = document.createElement("div");
  document.body.append(menuTarget);
  try {
    render(<HomeSectorCardsContext.Provider value={true}>
      <HomeMenuTargetContext.Provider value={{ node: menuTarget, close: vi.fn() }}>
        <OperationalSectorContext.Provider value={{ active: "delivery", sectors: [], disabled: false, embedded: true, select: vi.fn() }}>
          {view(role)}
        </OperationalSectorContext.Provider>
      </HomeMenuTargetContext.Provider>
    </HomeSectorCardsContext.Provider>);

    const stages = within(screen.getByRole("navigation", { name: "Etapas do Delivery" }));
    expect(stages.getAllByRole("button")).toHaveLength(6);
    expect(stages.queryByRole("button", { name: /Pendências de outros setores/ })).toBeNull();
    for (const [label, count] of [["Entrega", "1"], ["Acerto", "3"]]) {
      const badge = stages.getByRole("button", { name: label }).querySelector("[data-delivery-stage-pendencies]")!;
      expect(badge.parentElement?.classList.contains("gap-x-[8px]!")).toBe(true);
      expect(badge.parentElement?.classList.contains("flex-nowrap!")).toBe(true);
      expect(badge.classList.contains("border-l")).toBe(true);
      expect(badge.firstElementChild?.textContent).toBe(count);
      expect(badge.firstElementChild?.nextElementSibling?.classList.contains("lucide-bell")).toBe(true);
    }
    const menu = within(menuTarget);
    expect(menu.queryByRole("heading", { name: "Delivery" })).toBeNull();
    expect(menu.getByRole("button", { name: "Outras filas" })).toBeTruthy();
    const action = menu.queryByRole("button", { name: /Pendências de outros setores/ });
    if (role === "gerente") {
      expect(action).toBeNull();
      return;
    }
    fireEvent.click(action!);
    const list = within(screen.getByRole("dialog", { name: "Pendências de outros setores" }));
    expect(list.getByRole("button", { name: /Água Mineral/ })).toBeTruthy();
  } finally {
    menuTarget.remove();
  }
});

it("DEC-CATALOGO-711 mantém o menu mobile e as etapas abertos quando a leitura de maquinetas falha", () => {
  mobile.active = true;
  transport.read.mockImplementation((name) => {
    if (name === "operations/terminals:list") throw new Error("Leitura de maquinetas indisponível");
    return undefined;
  });
  const menuTarget = document.createElement("div");
  const close = vi.fn();
  document.body.append(menuTarget);
  try {
    render(<HomeSectorCardsContext.Provider value={true}>
      <HomeMenuTargetContext.Provider value={{ node: menuTarget, close }}>
        <OperationalSectorContext.Provider value={{ active: "delivery", sectors: [], disabled: false, embedded: true, select: vi.fn() }}>
          {view("gerente")}
        </OperationalSectorContext.Provider>
      </HomeMenuTargetContext.Provider>
    </HomeSectorCardsContext.Provider>);
    const stages = screen.getByRole("navigation", { name: "Etapas do Delivery" });
    const menu = within(menuTarget);
    expect(menu.getByRole("button", { name: "Conversas e WhatsApp" })).toBeTruthy();
    expect(menu.getByRole("button", { name: "Outras filas" })).toBeTruthy();
    expect(menu.getByRole("button", { name: "Turnos e horas dos entregadores" })).toBeTruthy();
    fireEvent.click(menu.getByRole("button", { name: "Maquinetas" }));
    expect(close).toHaveBeenCalledOnce();
    const terminals = within(screen.getByRole("dialog", { name: "Maquinetas" }));
    expect(terminals.getByRole("alert").textContent).toContain("Não foi possível consultar as maquinetas.");
    fireEvent.click(terminals.getByRole("button", { name: "Fechar painel" }));
    expect(screen.getByRole("navigation", { name: "Etapas do Delivery" })).toBe(stages);
  } finally {
    menuTarget.remove();
  }
});

it("DEC-ERP-700 reaproveita a lista e o total de outros setores no acesso da Central", () => {
  const snapshot = { actorId: "fixture", byStage: [], other: [{ key: "registro:1", title: "Água Mineral", area: "catalogo" }] };
  transport.read.mockImplementation((name) => name === "administration/central:deliveryPendencies"
    ? snapshot : undefined);
  render(<AttentionOtherSectorPendencies scope={{ credential, unit: "matriz" }} />);
  fireEvent.click(screen.getByRole("button", { name: "Pendências de outros setores, 1 pendência" }));
  const list = within(screen.getByRole("dialog", { name: "Pendências de outros setores" }));
  expect(list.getByRole("button", { name: /Água Mineral/ })).toBeTruthy();
});

it("DEC620 abre Busca geral por Suporte no menu e preserva a lupa de pedidos", () => {
  mobile.active = true;
  transport.read.mockReturnValue(undefined);
  render(
    <OperationalNavigationContext.Provider value={{ page: "delivery", navigate: vi.fn() }}>
      {view()}
    </OperationalNavigationContext.Provider>,
  );
  const header = within(screen.getByRole("heading", { name: "Delivery" }).closest("header")!);
  expect(header.queryByRole("button", { name: "Busca geral" })).toBeNull();
  expect(header.getByRole("button", { name: "Pesquisar nome ou pedido" })).toBeTruthy();
  fireEvent.click(header.getByRole("button", { name: "Menu" }));
  const support = within(screen.getByRole("region", { name: "Suporte" }));
  fireEvent.click(support.getByRole("button", { name: "Busca geral" }));
  const search = within(screen.getByRole("dialog", { name: "Busca geral" })).getByRole("searchbox");
  expect(document.activeElement).toBe(search);
  fireEvent.change(search, { target: { value: "a maquininha não aparece" } });
  fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
  expect(screen.getByRole("button", { name: "Abrir Vincular maquineta ao entregador" })).toBeTruthy();
});

it("DEC693 mantém o mesmo campo focado ao digitar e limpar a busca mobile do Delivery", () => {
  mobile.active = true;
  transport.read.mockReturnValue(undefined);
  render(view("gerente", ["matriz"], vi.fn(), credential, true, "ready"));

  const header = screen.getByRole("heading", { name: "Delivery" }).closest("header")!;
  const shortcut = within(header).getByRole("button", {
    name: "Pesquisar nome ou pedido",
  });
  const ready = within(header).getByRole("button", { name: /^Prontos/ });
  expect(screen.queryByRole("searchbox")).toBeNull();
  fireEvent.click(shortcut);

  const input = screen.getByRole<HTMLInputElement>("searchbox");
  const field = within(input.parentElement!);
  expect(document.activeElement).toBe(input);
  expect(transport.read).not.toHaveBeenCalledWith(
    "operations/orderSearch:search",
    expect.anything(),
  );

  const blur = vi.fn();
  input.addEventListener("blur", blur);
  fireEvent.compositionStart(input);
  for (const value of ["A", "An", "Ana"]) {
    fireEvent.input(input, { target: { value }, isComposing: true });
    expect(screen.getByRole("searchbox")).toBe(input);
    expect(document.activeElement).toBe(input);
    expect(input.value).toBe(value);
  }
  fireEvent.compositionEnd(input, { data: "Ana" });
  expect(transport.read).toHaveBeenCalledWith(
    "operations/orderSearch:search",
    expect.objectContaining({ context: "deliveryQueue", search: "Ana" }),
  );

  fireEvent.click(field.getByRole("button", { name: "Limpar pesquisa" }));
  expect(screen.getByRole("searchbox")).toBe(input);
  expect(input.value).toBe("");
  expect(document.activeElement).toBe(input);
  expect(blur).not.toHaveBeenCalled();
  expect(screen.queryByText("Nenhum pedido encontrado.")).toBeNull();

  fireEvent.click(field.getByRole("button", { name: "Fechar pesquisa" }));
  expect(screen.queryByRole("searchbox")).toBeNull();
  expect(document.activeElement).toBe(shortcut);
  expect(within(header).getByRole("button", { name: /^Prontos/ })).toBe(ready);
});

it("DEC693 preserva a fila vazia de pesquisa e abre resultados na aba atual do pedido", async () => {
  const f = await fixture();
  await configure(f);
  mobile.active = true;
  const read = transport.read.getMockImplementation()!;
  const row: OrderSearchEntry = {
    key: `catalog:${f.sent.requestId}`,
    order: { kind: "catalog", requestId: f.sent.requestId },
    protocol: "#000007",
    name: "Pedido de teste",
    summary: { totalCents: 2700, itemSummary: "Alvorada Burguer", basketNumbers: [] },
    target: { kind: "catalog", stage: "received" },
    stageLabel: "Recebidos",
    rank: 1, active: true, sortAt: 2,
    matchedField: "product", matchedProduct: "Alvorada Burguer",
  };
  const pickupId = "outro-pedido" as typeof f.sent.requestId;
  const delivery: OrderSearchEntry = {
    ...row, key: `catalog:${pickupId}`, order: { kind: "catalog", requestId: pickupId },
    protocol: "#000042", name: "Outro pedido de teste", target: { kind: "catalog", stage: "ready" },
    stageLabel: "Prontos", sortAt: 1,
  };
  transport.read.mockImplementation((name, args) => {
    if (name === "operations/orderSearch:search")
      return args.source === "catalog" && args.match === "direct" && args.search === "alvorada" ? [row, delivery] : [];
    if (name === "operations/orderSearch:resolve") {
      return args.order.requestId === pickupId
        ? { ...delivery, target: { kind: "catalog", stage: "delivery" }, stageLabel: "Entrega" }
        : row;
    }
    return read(name, args);
  });

  render(view());
  const original = readOrderCard(`Pedido ${f.sent.protocol}`);
  fireEvent.click(screen.getByRole("button", { name: "Pesquisar nome ou pedido" }));
  const input = screen.getByRole("searchbox");
  expect(readOrderCard(`Pedido ${f.sent.protocol}`)).toBe(original);
  fireEvent.change(input, { target: { value: "alvorada" } });
  expect(original.closest("[hidden]")).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Nesta aba · Recebidos" })).toBeTruthy();
  expect(screen.getAllByText("Produto · Alvorada Burguer")).toHaveLength(2);
  const other = within(screen.getByRole("region", { name: "Delivery · Prontos" }));
  fireEvent.click(other.getByRole("button", { name: /Pedido 000042/ }));
  const notice = within(await screen.findByRole("dialog", { name: "Mudança de aba" }, { timeout: 15_000 }));
  expect(notice.getByText("Você está em Delivery · Entrega. Pedido 000042 aberto.")).toBeTruthy();
  fireEvent.click(notice.getByRole("button", { name: "OK" }));
  expect(screen.queryByRole("dialog", { name: "Mudança de aba" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Voltar à pesquisa" }));
  expect(screen.getByRole("searchbox")).toBe(input);
  expect((input as HTMLInputElement).value).toBe("alvorada");
  fireEvent.click(screen.getByRole("button", { name: "Limpar pesquisa" }));
  expect(readOrderCard(`Pedido ${f.sent.protocol}`)).toBe(original);
  expect(transport.accept).not.toHaveBeenCalled();
});

it("DEC686 mostra o motivo escrito ou o acesso direto ao anexo antes da marcação", () => {
  const scope = { credential, unit: "matriz" };
  const order = { kind: "catalog", requestId: "pedido-teste" } as Parameters<typeof ReadyDeliveryCorrection>[0]["order"];
  const item = { key: "burger", name: "Alvorada Burguer", quantity: 1 };
  const legacy = {
    id: "legacy-media",
    itemKey: item.key,
    itemName: item.name,
    reason: "Preparar novamente",
    attachmentIds: ["anexo-legado"],
    label: "Separação/embalo",
    canCorrect: true,
    canAuthorize: false,
    visible: true,
    ready: true,
  };
  const structured = {
    ...legacy,
    id: "structured",
    reason: "Preparo incorreto · O pão saiu queimado.",
    attachmentIds: ["foto-estruturada"],
    readyProblem: { code: "prep", detail: "O pão saiu queimado.", quantity: 1 },
  };
  const removal = {
    ...structured,
    id: "removal",
    reason: "Retirada não respeitada · Pedido sem cheddar",
    attachmentIds: [],
    readyProblem: { code: "removal", detail: "Pedido sem cheddar", quantity: 1 },
  };
  const taskEntry: CentralEntry = {
    key: "correction:task-media", fingerprint: "task-v1", source: "correction", kind: "task", area: "pedidos",
    title: "Correção de preparo", note: "", date: "2026-11-27T10:00:00.000Z", sender: "Conferência", senderId: "reviewer",
    recipient: true, sent: false, closed: false, priority: 0, version: 1, order, status: "correction_check",
    acknowledged: false, assumed: false, response: "", archived: false, recipients: [],
  };
  transport.read.withImplementation((name) => {
    if (name === "operations/fulfillment:detail") return {
      id: "conference", version: 1, reviewFingerprint: "proof", canAct: true,
      items: [item], corrections: [structured, removal, legacy],
    };
    if (name === "operations/fulfillment:correctionTaskList") return {
      page: [{ _id: "task-media", version: 1, fingerprint: "task-proof", reason: "", canReceive: true,
        itemName: "Outro item", quantity: 1, attachmentIds: ["audio-da-tarefa"] }],
    };
    return undefined;
  }, () => {
    render(<ReadyDeliveryCorrection scope={scope} order={order} orderNumber="000001" entry={taskEntry} onClose={vi.fn()} />);
    const review = within(screen.getByRole("dialog", { name: "Conferir correções" }));
    const inspect = (label: RegExp, reason: string) => {
      const checkbox = review.getByRole("checkbox", { name: label });
      const row = within(checkbox.closest("section")!);
      const message = row.getByText(reason);
      expect(row.getByText("Motivo registrado")).toBeTruthy();
      expect(message.compareDocumentPosition(checkbox) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(document.getElementById(checkbox.getAttribute("aria-describedby")!)?.contains(message)).toBe(true);
      expect(checkbox.getAttribute("aria-checked")).toBe("false");
      return row;
    };
    const text = inspect(/^Preparo corrigido/, "O pão saiu queimado.");
    expect(text.getByText("Anexos do motivo · 1")).toBeTruthy();
    expect(text.queryByRole("button", { name: "Abrir anexo do motivo" })).toBeNull();
    inspect(/^Pedido sem cheddar · conferido/, "Pedido sem cheddar");
    for (const itemName of ["Alvorada Burguer", "Outro item"]) {
      const media = inspect(new RegExp(`^Correção do problema conferida · ${itemName}`), "Motivo em texto indisponível.");
      expect(media.getByRole("button", { name: "Abrir anexo do motivo" }).getAttribute("aria-expanded")).toBe("false");
    }
  });
});

it.each(["conference", "courier", "departure", "terminal", "change", "unclaimed", "legacy", "longtimer", "correction", "desktop-correction"] as const)("DEC625/626 mantém o padrão de Prontos sem duplicidades em %s", async (situation) => {
  mobile.active = situation !== "desktop-correction";
  const f = await fixture();
  const scope = { credential, unit: "matriz", mode: "atendimento" } as const;
  await f.t.mutation(api.catalog.attendanceOrders.accept, { ...scope, requestId: f.sent.requestId, expectedVersion: 1 });
  await configure(f);
  const order = { kind: "catalog" as const, requestId: f.sent.requestId };
  const original = transport.read.getMockImplementation()!;
  const detail = original("operations/dispatch:detail", scope);
  const now = Date.now();
  let hasCorrection = situation === "correction" || situation === "desktop-correction";
  let correctionVersion = 2;
  const issue = { id: "issue-fixture", itemKey: "misto", canCorrect: true, canAuthorize: false,
    label: "Cozinha · Artesanais", reason: "Foi encontrado cheddar na conferência." };
  const entry: CentralEntry = { key: `correction:conference-fixture:${issue.id}`, fingerprint: "issue-v1", source: "correction", kind: "task", area: "pedidos",
    title: "Correção de preparo", note: issue.reason, date: new Date(now).toISOString(), sender: "Conferência", senderId: "reviewer", recipient: true,
    sent: false, closed: false, priority: 0, version: 2, order, orderNumber: f.sent.protocol, orderSectorLabel: "Delivery", responsibleSectorLabel: issue.label,
    status: "correction_working", acknowledged: false, assumed: false, response: "", archived: false, recipients: [] };
  const packaging = { id: "issue-packaging", itemKey: "misto", canCorrect: false, canAuthorize: false, ready: true,
    label: "Separação/embalo", reason: "Embalagem danificada", readyProblem: { code: "package", quantity: 1 } };
  const packagingEntry = { ...entry, key: `correction:conference-fixture:${packaging.id}`, note: packaging.reason,
    status: "correction_check", responsibleSectorLabel: packaging.label };
  const released = situation === "courier" || situation === "departure" || situation === "terminal";
  const assigned = situation !== "courier";
  const dispatch = assigned ? { state: "assigned", version: 2, assignedTo: "courier-1", assignedName: "Entregador 01", equipment: [] } : null;
  const checklist = {
    version: 1, signature: "fixture", phase: "handoff", destination: "delivery",
    canPrepare: true, canAssignCourier: true, courier: assigned ? "Entregador 01" : null, courierVersion: 2,
    receiver: situation === "unclaimed" || situation === "legacy" ? null : { id: "001", name: "Ruth", mine: true }, receiverEligible: true,
    delegated: false, complete: true, received: false, finalConfirmed: false, correctionBlocked: hasCorrection,
    items: [{ key: "misto", name: "Misto Quente", quantity: 2, sector: "cozinha", prepared: true, checked: true, handoffChecked: false,
      details: ["Bem tostado"], producerOptions: [], producer: { id: "producer", code: "003", name: "Operador 01" } }],
  };
  const summary = { ...detail.cardSummary, journeyStage: "ready", conference: undefined,
    attendant: { id: "001", name: "Ruth" },
    service: { pending: 0, ready: 2, served: 0, newRequests: 0, warningMinutes: 3, serverNow: now,
      timers: [{ key: "misto", stage: "ready", quantity: 2, startedAt: now - (situation === "longtimer" ? 18 * 60 + 37 : 6) * 60_000, dueAt: null }] },
  };
  const cashPreference = { method: "cash" as const, cashChange: "change" as const, cashTenderCents: 5000, changeCents: 5000 - f.sent.totalCents };
  const pixPreference = { method: "pix" as const, cashChange: null, cashTenderCents: null };
  const pixRecord = { version: 2, receipt: { method: "pix" as const, amountCents: f.sent.totalCents } };
  if (situation === "longtimer") {
    summary.payment = { ...pixPreference, changeCents: null, receivedCents: f.sent.totalCents, balanceCents: 0 };
    summary.deliveryPayment = buildDeliveryPayment(f.sent.totalCents, pixPreference, pixRecord);
  }
  if (situation === "change") {
    summary.payment = cashPreference;
    summary.deliveryPayment = buildDeliveryPayment(f.sent.totalCents, cashPreference, null);
  }
  const row = { ...detail, order, ready: released, dispatch, cardSummary: summary,
    noticeToken: { key: `catalog:${order.requestId}`, revision: "1" } };
  const fulfillment = { ...original("operations/fulfillment:detail", scope), confirmed: false,
    canAssignCourier: true, paperPreparation: { submitted: situation !== "legacy" }, courier: assigned ? { name: "Entregador 01", version: 2 } : null };
  transport.read.mockImplementation((name, args) => {
      if (name === "operations/cashHandoff:detail" && "readyHandoff" in args)
        throw new Error("cashHandoff:detail rejeita readyHandoff");
    if (name === "operations/paperPreparation:detail") return released ? {
      ...checklist, phase: "released", received: true,
      items: checklist.items.map(item => ({ ...item, handoffChecked: true })),
    } : checklist;
    if (situation === "longtimer" && name === "operations/orderPayment:detail") return {
      ...original(name, args), preference: pixPreference, record: pixRecord, receivedCents: f.sent.totalCents,
    };
    if (situation === "longtimer" && name === "operations/finance:detail") return {
      record: pixRecord, totalCents: f.sent.totalCents, balanceCents: 0,
    };
    if (name === "operations/changes:detail") return { ...original(name, args), deliveryRevisionWindow: released ? null : "convenience" };
    if (name === "operations/orderPayment:detail" && situation === "change") return {
      ...original(name, args), preference: cashPreference, record: null,
    };
    if (name === "operations/dispatch:orderedJourney" && args.stage === "ready") return { page: [row], isDone: true, continueCursor: "" };
    if (name === "operations/dispatch:detail") return { ...row, terminalBlocked: situation === "terminal", handoff: { confirmed: false } };
    if (name === "operations/fulfillment:detail") return hasCorrection || situation === "conference"
      ? { ...fulfillment, corrections: hasCorrection ? [issue, packaging] : [], items: checklist.items,
          id: "conference-fixture", canAct: true, version: correctionVersion, reviewFingerprint: "correction-proof" }
      : fulfillment;
    if (name === "administration/central:deliveryPendencies" && hasCorrection)
      return { actorId: "fixture", other: [], byStage: [entry, packagingEntry].map(entry => ({ stage: "ready", entry })) };
    if (name === "operations/courierPeriods:available") return { configured: true, version: 1, people: [{ id: "courier-1", name: "Entregador 01" }] };
    if (name === "operations/cashHandoff:detail" && situation === "change") return {
      version: 1, fingerprint: "cash", totalCents: f.sent.totalCents, receivedCents: 0, balanceCents: f.sent.totalCents,
      parts: [{ method: "cash", amountCents: f.sent.totalCents }], cashCents: f.sent.totalCents,
      tenderCents: 5000, changeCents: 5000 - f.sent.totalCents, fundCents: 0, required: true, acknowledged: false,
      invalid: false, blocked: true, courier: { name: "Entregador 01" }, canDeliver: false, canReceive: false, delivered: null, received: null,
    };
    if (["operations/cashHandoff:detail", "operations/orderTransfer:detail", "operations/changes:exchangeContext", "operations/deliveryCorrections:detail"].includes(name)) return null;
    return original(name, args);
  });
  notices.data = { queues: [{ value: "ready", available: true, unread: false, count: 1 }] };
  const current = render(view("gerente", ["matriz"], vi.fn(), credential, true, "ready"));
  const root = readOrderCard(`Pedido ${f.sent.protocol}`), card = within(root);
  const alignedCorrection = () => {
    const fix = card.getByRole("button", { name: /Corrigir pedido/ });
    const release = card.getByRole("button", { name: "Liberar para entrega" });
    const actions = fix.closest("[data-order-card-action-row]");
    expect(fix.hasAttribute("data-ready-correction-pulse")).toBe(true);
    const add = card.getByRole("button", { name: "Adicionar itens" });
    expect(actions?.contains(add)).toBe(true);
    expect(actions?.contains(release)).toBe(true);
    expect([...add.querySelectorAll("[data-ready-cta-label] > span")].map((label) => label.textContent)).toEqual(["Adicionar", "itens"]);
    expect([...release.querySelectorAll("[data-ready-cta-label] > span")].map((label) => label.textContent)).toEqual(["Liberar para", "entrega"]);
    expect(root.querySelector("[data-delivery-order-footer]")?.contains(fix)).toBe(false);
    expect(card.queryByText("Corrija o item para liberar.")).toBeNull();
    expect(release.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(release);
    const warning = within(screen.getByRole("dialog", { name: "Pendência" }));
    expect(warning.getByRole("alert").textContent).toBe("Corrija o item para liberar.");
    return warning;
  };
  if (situation === "desktop-correction") {
    fireEvent.click(card.getByRole("button", { name: /Ver mais do pedido/ }));
    const warning = alignedCorrection();
    fireEvent.click(warning.getByRole("button", { name: /Fechar/ }));
    await screen.findByRole("dialog", { name: "Conferir correções" });
    return;
  }
  const status = released
    ? situation === "courier" ? "Aguardando entregador" : "Aguardando saída"
    : "Conferido";
  const verify = () => {
    expect(root.getAttribute("data-ready-order-card")).toBe("true");
      const statusRow = root.querySelector<HTMLElement>("[data-ready-conference-host]")!;
    const collapsed = root.getAttribute("data-preparing-expanded") === "false";
    expect(within(statusRow).getByText(collapsed && !released ? "Conferência" : status)).toBeTruthy();
      expect(statusRow.textContent).not.toContain("Ruth");
      expect(root.querySelector("[data-ready-status-row]")).toBeNull();
      expect(root.style.getPropertyValue("--catalog-reading-text")).toBe("calc(12px * var(--catalog-text-scale,1))");
      expect(root.style.getPropertyValue("--catalog-reading-leading")).toBe("calc(16px * var(--catalog-text-scale,1))");
      expect(root.style.fontFamily).not.toContain("DM Sans");
    expect(statusRow.querySelector("[data-order-card-status-compact]")).toBeTruthy();
    expect(statusRow.querySelector("[data-order-card-status-compact] svg")).toBeNull();
    expect(card.queryByText("Ruth", { exact: true })).toBeNull();
    expect(root.querySelector("[data-order-card-attendant]")).toBeNull();
    expect(card.getAllByRole("link", { name: /Abrir WhatsApp do cliente/ })).toHaveLength(1);
    const timer = card.getByRole("button", { name: /Ver andamento do pedido: .* · pronto/ });
    expect(timer.textContent).not.toContain("pronto");
    expect(timer.textContent).toContain(situation === "longtimer" ? "18 h 37 min" : "6 min");
    expect(within(statusRow).getByText(released ? "1 de 1" : "0 de 1")).toBeTruthy();
    expect(root.querySelectorAll("[data-ready-departure-notice]")).toHaveLength(situation === "terminal" || situation === "change" ? 1 : 0);
    if (situation === "terminal") expect(card.getByText("Maquineta pendente")).toBeTruthy();
    if (situation === "change") expect(card.getByText("Dinheiro", { exact: true })).toBeTruthy();
    const amounts = within(root.querySelector<HTMLElement>("[data-preparing-order-amounts]")!);
    for (const label of ["Subtotal dos itens", "Entrega", "Total"]) expect(amounts.getByText(label)).toBeTruthy();
    if (collapsed) {
      expect(statusRow.closest("[data-preparing-order-brief]")).toBeTruthy();
      expect(root.querySelector("[data-preparing-payment-row]")?.nextElementSibling).toBe(statusRow.closest("[data-preparing-order-brief]"));
    }
  };
  verify(); snapshot(`625-${situation}-recolhida`);
  if (hasCorrection) snapshot("635-prontos-recolhida");
  if (situation === "conference") expect(card.queryByRole("button", { name: /Corrigir pedido/ })).toBeNull();
  const menuTrigger = card.getByRole("button", { name: "Ações do pedido" });
  fireEvent.click(menuTrigger);
  const operator = screen.getByText("Operador do pedido").closest<HTMLElement>("[data-order-menu-operator]")!;
  expect(within(operator).getByText("Ruth", { exact: true })).toBeTruthy();
  expect(within(operator).getByLabelText("Operador: 001 | Ruth")).toBeTruthy();
  const orderMenu = screen.getByRole("dialog", { name: "Ações do pedido" });
  expect(within(orderMenu).getByRole("button", { name: /Ver andamento do pedido.*Entrada/ })).toBeTruthy();
  if (situation === "conference") {
    const register = within(orderMenu).getByRole("button", { name: "Registrar problema" });
    const otherActions = within(orderMenu).getByRole("button", { name: "Outras ações" });
    expect(register.querySelector(".lucide-flag")).toBeTruthy();
    expect(document.getElementById(otherActions.getAttribute("aria-controls") ?? "")?.contains(register)).toBe(true);
    snapshot("638-menu-primeiro-problema");
    fireEvent.click(register);
    const report = await screen.findByRole("dialog", { name: "Registrar problema" });
    expect(within(report).getByText(`Pedido ${f.sent.protocol}`)).toBeTruthy();
    expect(within(report).getByRole("option", { name: "Embalagem danificada" })).toBeTruthy();
    for (const name of ["Tirar foto", "Gravar vídeo", "Anexar mídia", "Gravar áudio"])
      expect(within(report).getByRole("button", { name }).hasAttribute("disabled")).toBe(false);
    snapshot("639-registro-com-midia");
    const writes = vi.spyOn(ConvexHttpClient.prototype, "mutation").mockResolvedValueOnce({ version: 3 });
    const success = vi.spyOn(toast, "success").mockReturnValue("teste-638");
    fireEvent.click(within(report).getByRole("button", { name: "Registrar problema" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Registrar problema" })).toBeNull());
    expect(getFunctionName(writes.mock.calls[0][0])).toBe("operations/fulfillment:reportReadyDeliveryProblem");
    expect(writes.mock.calls[0][1]).toMatchObject({ order, itemKey: "misto", code: "package", quantity: 1 });
    expect(writes.mock.calls[0][1]).not.toHaveProperty("mode");
    expect(success).toHaveBeenCalledWith("Problema registrado.");
    expect(readOrderCard(`Pedido ${f.sent.protocol}`)).toBe(root);
    expect(root.getAttribute("data-preparing-expanded")).toBe("false");
    writes.mockRestore();
    success.mockRestore();
  } else {
    fireEvent.keyDown(orderMenu, { key: "Escape", code: "Escape", keyCode: 27 });
  }
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Ações do pedido" })).toBeNull());
  fireEvent.click(card.getByRole("button", { name: /Ver mais do pedido/ }));
  verify();
  if (situation === "conference") {
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const floatingMenu = screen.getByRole("dialog", { name: "Menu de operações" });
    expect(within(floatingMenu).getByText("Prontos", { exact: true })).toBeTruthy();
    expect(readOrderCard(`Pedido ${f.sent.protocol}`)).toBe(root);
    expect(root.getAttribute("data-preparing-expanded")).toBe("true");
    fireEvent.keyDown(floatingMenu, { key: "Escape", code: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Menu de operações" })).toBeNull();
    expect(readOrderCard(`Pedido ${f.sent.protocol}`)).toBe(root);
    expect(root.getAttribute("data-preparing-expanded")).toBe("true");
  }
  if (hasCorrection) {
    snapshot("635-prontos-aberta");
    const warning = alignedCorrection();
    fireEvent.click(warning.getByRole("button", { name: "OK" }));
    const modal = await screen.findByRole("dialog", { name: "Conferir correções" });
    const review = within(modal);
    const body = modal.querySelector("[data-operational-dialog-body]")!;
    const count = () => modal.querySelector("[data-ready-correction-count]")!.textContent;
    const reportButton = review.getByRole("button", { name: "Registrar problema" });
    expect(body.contains(reportButton)).toBe(false);
    expect(body.querySelector("[data-ready-correction-count]")).toBeNull();
    expect(reportButton.querySelector(".lucide-flag")).toBeTruthy();
    expect(review.getAllByRole("heading", { level: 3 }).every(heading => heading.querySelector(".lucide-triangle-alert"))).toBe(true);
    expect(review.getByText(issue.reason)).toBeTruthy();
    expect(review.getByText(/Cozinha/)).toBeTruthy();
    const returnCheddar = review.getByRole("button", { name: /Devolver Foi encontrado cheddar/ });
    const returnPackaging = review.getByRole("button", { name: /Devolver Embalagem danificada/ });
    const checkPackaging = review.getByRole("checkbox", { name: /Embalagem substituída e íntegra · Misto Quente/ });
    expect(count()).toContain("0 de 2 marcadas");
    const blockedConfirm = review.getByRole("button", { name: "Confirmar correções (0)" });
    expect(blockedConfirm.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(blockedConfirm);
    const itemNotice = within(screen.getByRole("dialog", { name: "Pendência" }));
    expect(itemNotice.getByRole("alert").textContent).toBe("Confira o item e marque a correção.");
    fireEvent.click(itemNotice.getByRole("button", { name: "OK" }));
    await waitFor(() => expect(document.activeElement?.getAttribute("role")).toBe("checkbox"));
    snapshot("637-conferir-correcoes-vazia");
    fireEvent.click(checkPackaging);
    expect(count()).toContain("1 de 2 marcadas");
    expect(returnPackaging).toHaveProperty("disabled", true);
    expect(returnCheddar).toHaveProperty("disabled", false);
    fireEvent.click(checkPackaging);
    expect(returnPackaging).toHaveProperty("disabled", false);
    fireEvent.click(checkPackaging);
    fireEvent.click(reportButton);
    expect(screen.getByRole("dialog", { name: "Registrar problema" })).toBe(modal);
    expect(review.getByRole("option", { name: "Pedido inteiro · sacola de entrega" })).toBeTruthy();
    fireEvent.click(review.getByRole("button", { name: "Voltar" }));

    const writes = vi.spyOn(ConvexHttpClient.prototype, "mutation")
      .mockResolvedValueOnce({ version: 3 })
      .mockResolvedValueOnce({ count: 1 });
    const success = vi.spyOn(toast, "success").mockReturnValue("teste-638");
    fireEvent.click(review.getByRole("button", { name: /Devolver Foi encontrado cheddar/ }));
    expect(await review.findByText("Devolvida para Cozinha · Artesanais")).toBeTruthy();
    expect(writes.mock.calls[0][1]).toMatchObject({ decision: "return", correction: { id: issue.id } });
    expect(count()).toContain("1 de 1 marcadas");
    expect(review.getByRole("checkbox", { name: /Embalagem substituída e íntegra · Misto Quente/ }).getAttribute("aria-checked")).toBe("true");
    correctionVersion = 3;
    current.rerender(view("gerente", ["matriz"], vi.fn(), credential, true, "ready"));
    expect(count()).toContain("1 de 1 marcadas");
    snapshot("637-conferir-correcoes-devolvida");
    fireEvent.click(review.getByRole("button", { name: "Confirmar correções (1)" }));
    await waitFor(() => expect(writes).toHaveBeenCalledTimes(2));
    expect(writes.mock.calls[1][1]).toMatchObject({
      marked: [{ correction: { id: packaging.id }, expectedVersion: 3 }],
    });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Conferir correções" })).toBeNull());
    expect(success).toHaveBeenCalledWith("Correção confirmada com sucesso.");
    expect(readOrderCard(`Pedido ${f.sent.protocol}`)).toBe(root);
    expect(root.getAttribute("data-preparing-expanded")).toBe("true");
    expect(card.getByRole("button", { name: /Corrigir pedido/ })).toBeTruthy();
    expect(card.getByRole("button", { name: "Liberar para entrega" }).getAttribute("aria-disabled")).toBe("true");
    writes.mockRestore();
    success.mockRestore();
    expect(card.queryByText("Corrija o item para liberar.")).toBeNull();
    hasCorrection = false;
    checklist.correctionBlocked = false;
    current.rerender(view("gerente", ["matriz"], vi.fn(), credential, true, "ready"));
  }
  const selector = card.getByRole("button", { name: assigned ? "Alterar entregador · Entregador 01" : "Escolher entregador" });
  expect(selector.querySelector(".lucide-motorbike")).toBeTruthy();
  expect(root.querySelectorAll("[data-order-courier-identity]")).toHaveLength(1);
  expect(root.querySelector("[data-preparing-items-header]")?.contains(selector)).toBe(true);
  expect(root.querySelector("[data-preparing-items-header] [data-ready-conference-field]")).toBeTruthy();
  expect(card.queryByText("Itens do pedido")).toBeNull();
  if (assigned) expect(card.getAllByText("Entregador 01", { exact: true })).toHaveLength(1);
  expect(card.queryByText("Conferência para entrega")).toBeNull();
  expect(card.queryByRole("button", { name: "Receber para conferir" })).toBeNull();
  expect(card.queryByRole("button", { name: "Conferir para entrega" })).toBeNull();
  const support = root.querySelector("[data-ready-support-row]")!;
  for (const label of ["Avisar cliente", "Entrega", "Histórico"]) expect(within(support as HTMLElement).getByRole("button", { name: label })).toBeTruthy();
  expect(card.queryByText("Itens recebidos e conferidos.")).toBeNull();
  expect(card.queryByRole("button", { name: "Adicionar conveniência" })).toBeNull();
  expect(card.queryAllByRole("button", { name: "Adicionar itens" })).toHaveLength(released ? 0 : 1);
  if (released) {
    expect(card.getByText("1 de 1").closest("[data-ready-conference-field]")).toBeTruthy();
    expect(card.getByRole("checkbox", { name: "Conferir recebimento de Misto Quente" }).hasAttribute("disabled")).toBe(true);
  }
  if (!released) {
    expect(card.getByRole("checkbox", { name: "Conferir recebimento de Misto Quente" }).hasAttribute("disabled")).toBe(false);
    expect(card.getByText("0 de 1").closest("[data-ready-conference-field]")).toBeTruthy();
    expect(card.getByRole("button", { name: "Liberar para entrega" }).getAttribute("aria-disabled")).toBe("true");
    snapshot(`626-${situation}-expandida-inicial`);
    checklist.received = true;
    checklist.receiver = { id: "001", name: "Ruth", mine: true };
    checklist.items[0].handoffChecked = true;
    current.rerender(view("gerente", ["matriz"], vi.fn(), credential, true, "ready"));
    expect(card.getByText("1 de 1")).toBeTruthy();
    expect(within(root.querySelector<HTMLElement>("[data-ready-conference-field]")!).getByText("Conferido")).toBeTruthy();
    expect(card.getByRole("button", { name: "Liberar para entrega" }).hasAttribute("aria-disabled")).toBe(false);
    expect(card.queryByRole("button", { name: "Confirmar conferência final" })).toBeNull();
    expect(card.getByRole("button", { name: "Liberar para entrega" }).hasAttribute("disabled")).toBe(situation === "change");
    expect(card.queryByText("Itens recebidos e conferidos.")).toBeNull();
    if (situation === "conference") {
      fireEvent.click(card.getByRole("button", { name: /Ver menos do pedido/ }));
      const compact = within(root.querySelector<HTMLElement>("[data-ready-release-compact-host]")!);
      expect(compact.getByRole("button", { name: "Liberar para entrega" }).hasAttribute("disabled")).toBe(false);
      expect(card.queryByRole("button", { name: /Conferir pedido/ })).toBeNull();
      expect(within(root.querySelector<HTMLElement>("[data-ready-conference-host]")!).getByText("Conferido")).toBeTruthy();
      snapshot("639-liberacao-recolhida");
      fireEvent.click(card.getByRole("button", { name: /Ver mais do pedido/ }));
    }
  }
  snapshot(`625-${situation}-expandida`);
});

it.each(["pending", "paid", "partial"] as const)("DEC624/641 apresenta pagamento %s e preserva os dados financeiros e operacionais do preparo", async (paymentState) => {
  const paidPix = paymentState === "paid";
  const hasReceipt = paymentState !== "pending";
  const legacy = paidPix;
  const snapshotPrefix = paymentState === "partial" ? "624-parcial" : legacy ? "624-legado" : "624";
  mobile.active = true;
  const f = await fixture();
  const scope = { credential, unit: "matriz", mode: "atendimento" } as const;
  await f.t.mutation(api.catalog.attendanceOrders.accept, {
    ...scope, requestId: f.sent.requestId, expectedVersion: 1,
  });
  await configure(f);
  const read = transport.read.getMockImplementation()!;
  const now = Date.now();
  const checklist = {
    version: 1, signature: "fixture", phase: "preparing", destination: "delivery",
    canPrepare: true, delegated: false, complete: false,
    items: [{
      key: "misto", name: "Misto Quente", quantity: 2, sector: "cozinha",
      prepared: false, checked: false, details: ["Bem tostado"],
      producer: { id: "producer", code: "003", name: "Operador 01" },
      producerOptions: [{ id: "producer", code: "003", name: "Operador 01" }],
    }],
  };
  const service = {
    pending: 2, ready: 0, served: 0, newRequests: 0, warningMinutes: 3, serverNow: now,
    timers: [{
      key: "misto", stage: "preparing", quantity: 2,
      startedAt: now - (legacy ? (41 * 24 + 21) * 60 : 18) * 60_000,
      dueAt: legacy ? null : now - 3 * 60_000 + 5_000,
    }],
  };
  const overview = read("catalog/tracking:operatorOverview", { view: "preparing" });
  const preference = { method: "pix" as const, cashChange: null, cashTenderCents: null };
  const receivedCents = paymentState === "partial" ? 1000 : f.sent.totalCents;
  const balanceCents = f.sent.totalCents - receivedCents;
  const record = { version: 2, receipt: { method: "pix" as const, amountCents: receivedCents } };
  const payment = {
    ...read("operations/orderPayment:detail", { ...scope, mode: "caixa" }),
    preference,
    record,
    receivedCents,
  };
  const finance = { record, totalCents: f.sent.totalCents, balanceCents };
  const withService = (cardSummary: OrderCardSummary) => ({
    ...cardSummary,
    service,
    ...(hasReceipt ? {
      payment: { ...preference, changeCents: null, receivedCents, balanceCents },
      deliveryPayment: buildDeliveryPayment(f.sent.totalCents, preference, record),
    } : {}),
  });
  const preparing = {
    ...overview,
    page: overview.page.map((row: { cardSummary: OrderCardSummary }) => ({
      ...row,
      cardSummary: withService(row.cardSummary),
    })),
  };
  const selected = read("catalog/operationalOverview:selectedSummary", { requestId: f.sent.requestId });
  const selectedPreparing = { ...selected, cardSummary: withService(selected.cardSummary) };
  transport.read.mockImplementation((name, args) => {
    if (name === "operations/dineIn:clock") return now;
    if (name === "operations/paperPreparation:detail") return checklist;
    if (name === "catalog/tracking:orderedEarlyJourney" && args.stage === "preparing") {
      const result = read(name, args);
      return { ...result, page: result.page.map((row: { kind: string; card: { requestId?: string } }) =>
        row.kind === "catalog"
          ? { ...row, card: preparing.page.find((card: { requestId: string }) => card.requestId === row.card.requestId) ?? row.card }
          : row) };
    }
    if (name === "catalog/operationalOverview:selectedSummary") return selectedPreparing;
    if (name === "administration/central:requestTrackingCard") return null;
    if (hasReceipt && name === "operations/orderPayment:detail") return payment;
    if (hasReceipt && name === "operations/finance:detail") return finance;
    return read(name, args);
  });
  render(
    <OperationalRequestNavigation.Provider value={{
      activeQueue: null,
      credential,
      unit: "matriz",
      disabled: false,
      regularNew: 0,
      urgentCount: 0,
      urgentNew: false,
      openOrder: vi.fn(),
      openQueue: vi.fn(),
    }}>
      {view("gerente", ["matriz"], vi.fn(), credential, true, "preparing")}
    </OperationalRequestNavigation.Provider>,
  );
  const root = readOrderCard(`Pedido ${f.sent.protocol}`);
  const card = within(root);
  const verifyContact = () => {
    const contacts = card.getAllByRole("link", { name: /Abrir WhatsApp do cliente/ });
    expect(contacts).toHaveLength(1);
    const identity = contacts[0].closest("[data-preparing-customer-line]")!;
    const name = identity.querySelector("[data-order-customer-name]");
    expect(name?.nextElementSibling?.nextElementSibling).toBe(contacts[0]);
    expect(root.querySelector("[data-order-card-header-phone]")).toBeNull();
  };
  verifyContact();
  expect(root.getAttribute("data-preparing-order-card")).toBe("true");
  expect(root.getAttribute("data-preparing-delivery-card")).toBe("true");
  const paymentSummary = root.querySelector<HTMLElement>("[data-preparing-payment-row]")!;
  expect(within(paymentSummary).getByText(paidPix ? "Pix recebido" : hasReceipt ? "Pix" : "Cartão de crédito")).toBeTruthy();
  expect(within(paymentSummary as HTMLElement).getByText({ paid: "Pago", pending: "A receber na entrega", partial: "Parcial" }[paymentState])).toBeTruthy();
  if (paymentState === "partial") {
    expect(paymentSummary.textContent).toContain(`Pix · ${formatCheckoutMoney(receivedCents)} recebido`);
    expect(paymentSummary.textContent).toContain(`Pix · ${formatCheckoutMoney(balanceCents)} a receber`);
    expect(root.querySelector("[data-preparing-order-amounts] [data-order-card-partial]")).toBeNull();
  }
  expect(root.hasAttribute("data-order-card-frame")).toBe(false);
  expect(root.hasAttribute("data-order-card-surfaces")).toBe(false);
  const values = () => root.querySelector<HTMLElement>("[data-preparing-order-amounts]")!;
  const verifyAmounts = () => {
    const breakdown = within(values());
    for (const [label, cents] of [
      ["Subtotal dos itens", f.sent.subtotalCents], ["Entrega", f.sent.deliveryCents], ["Total", f.sent.totalCents],
    ] as const) {
      const amount = breakdown.getByText(label).parentElement?.lastElementChild;
      expect(amount?.textContent).toBe(formatCheckoutMoney(cents));
    }
  };
  verifyAmounts();
  expect(card.queryByText("Conferir itens prontos")).toBeNull();
  const timerName = legacy ? /Ver andamento.*41 d 21 h.*Prazo não configurado/ : /Ver andamento do pedido: 18 min em preparo.*3 min de atraso/;
  const timer = card.getByRole("button", { name: timerName });
  expect(timer.dataset.serviceTone).toBe(legacy ? "neutral" : "red");
  if (legacy) expect(within(timer).getByText("Sem prazo")).toBeTruthy();
  expect(timer.closest("[data-preparing-order-timing]")?.querySelector("[data-order-card-timestamp]")).toBeTruthy();
  expect(card.getByText("Conferidos")).toBeTruthy();
  expect(card.getByText("0 de 1")).toBeTruthy();
  snapshot(`${snapshotPrefix}-recolhida`);
  fireEvent.click(card.getByRole("button", { name: /Ver mais do pedido/ }));
  verifyContact();
  const paymentRow = within(root.querySelector<HTMLElement>("[data-preparing-payment-row]")!);
  if (paidPix) {
    const pix = paymentRow.getByText("Pix recebido");
    expect(pix.parentElement?.querySelector("[data-financial-tone=paid]")?.textContent).toBe("Pago");
    expect(root.querySelector("[data-order-card-header-payment]")).toBeNull();
  } else {
    expect(paymentRow.queryByText("Pix recebido")).toBeNull();
  }
  expect(card.queryByText("Conferir itens prontos")).toBeNull();
  const progress = card.getByText("0 de 1");
  expect(within(progress.closest<HTMLElement>("[data-preparing-items-header]")!).getByText("Conferidos")).toBeTruthy();
  expect(card.getByRole("button", { name: timerName }).dataset.serviceTone).toBe(legacy ? "neutral" : "red");
  const check = card.getByRole("checkbox", { name: "Conferir pronto Misto Quente" });
  const producer = card.getByRole("button", { name: "Alterar preparador de Misto Quente" });
  expect(progress.closest("[data-preparing-items-header]")?.contains(producer)).toBe(true);
  expect(progress.compareDocumentPosition(check) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(producer.compareDocumentPosition(check) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const support = root.querySelector<HTMLElement>("[data-ready-support-row]")!;
  const shortcuts = within(support).getAllByRole("button");
  expect(shortcuts.map(button => button.textContent?.trim())).toEqual(["Avisar cliente", "Entrega", "Histórico"]);
  expect(shortcuts.every(button => button.classList.contains("min-h-11") && !button.querySelector("svg"))).toBe(true);
  expect(values().compareDocumentPosition(support) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  const collapse = card.getByRole("button", { name: /Ver menos do pedido/ });
  expect(support.compareDocumentPosition(collapse) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(within(support).getByRole("button", { name: "Entrega" }));
  const destination = within(screen.getByRole("dialog", { name: "Entrega" }));
  expect(destination.getByText(/Rua/)).toBeTruthy();
  fireEvent.click(destination.getByRole("button", { name: /Fechar/ }));
  expect(check.compareDocumentPosition(values()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(card.getByText("Bem tostado")).toBeTruthy();
  const send = card.getByRole("button", { name: "Enviar para Prontos" });
  expect(send.getAttribute("aria-disabled")).toBe("true");
  expect(card.getByRole("button", { name: "Adicionar itens" }).closest("[data-order-card-action-row]")).toBe(send.closest("[data-order-card-action-row]"));
  expect(card.queryByRole("button", { name: "Adicionar conveniência" })).toBeNull();
  expect(root.querySelectorAll("[data-preparing-order-amounts]")).toHaveLength(1);
  verifyAmounts();
  snapshot(`${snapshotPrefix}-expandida`);
  checklist.version += 1;
  checklist.complete = true;
  checklist.items[0].checked = true;
  fireEvent.click(card.getByRole("button", { name: /Ver menos do pedido/ }));
  const compactSend = card.getByRole("button", { name: "Enviar para Prontos" });
  expect(compactSend.closest("[data-delivery-order-footer]")).toBeTruthy();
  expect(compactSend.classList.contains("bg-clip-content")).toBe(false);
  expect(compactSend.hasAttribute("data-operational-guide-ambient")).toBe(true);
  fireEvent.click(card.getByRole("button", { name: /Ver mais do pedido/ }));
  expect(card.getByText("1 de 1").closest("[data-preparing-items-label]")).toBeTruthy();
  expect(card.getByRole("checkbox", { name: "Conferir pronto Misto Quente" }).getAttribute("aria-checked")).toBe("true");
  expect(card.getByRole("button", { name: "Enviar para Prontos" }).hasAttribute("disabled")).toBe(false);
  expect(card.queryByText("Itens prontos e separados.")).toBeNull();
  expect(card.queryByText("Preparo conferido. Separação atribuída ao entregador.")).toBeNull();
  verifyContact();
  verifyAmounts();
  snapshot(`${snapshotPrefix}-conferida`);
});

it.each(["recolhida", "aberta"] as const)("DEC618 envia de Recebidos para Em preparo com a ficha %s", async (presentation) => {
  mobile.active = true;
  const f = await fixture();
  await configure(f);
  notices.data = {
    queues: [
      { value: "returning", count: 1, available: true, unread: false },
      { value: "settlement", count: 2, available: true, unread: false },
      { value: "delivery", count: 0, available: true, unread: false },
    ],
  };
  const mounted = render(view());

  const header = within(screen.getByRole("heading", { name: "Delivery" }).closest("header")!);
  const stages = within(header.getByRole("navigation", { name: "Etapas do Delivery" }));
  expect(stages.getAllByRole("button").filter((button) => button.hasAttribute("aria-pressed")).map((button) => button.firstElementChild?.textContent)).toEqual([
    "Recebidos", "Em preparo", "Prontos", "Entrega", "Acerto", "Concluídos",
  ]);
  expect(stages.getByRole("button", { name: "Recebidos 1", pressed: true })).toBeTruthy();
  expect(stages.getByRole("button", { name: "Acerto 3" })).toBeTruthy();
  expect(screen.queryByRole("navigation", { name: "Navegar entre etapas" })).toBeNull();

  fireEvent.click(header.getByRole("button", { name: "Menu" }));
  fireEvent.click(screen.getByRole("button", { name: "Outras filas" }));
  const queues = within(screen.getByRole("dialog", { name: "Etapas de Delivery" }));
  expect(queues.getByRole("button", { name: "Histórico" })).toBeTruthy();
  fireEvent.click(queues.getByRole("button", { name: "Fechar filas" }));

  const card = within(readOrderCard(`Pedido ${f.sent.protocol}`));
  expect(card.getByText("Cliente fictício")).toBeTruthy();
  expect(card.getByText(/Rua Um/)).toBeTruthy();
  expect(card.getByText("Cartão de crédito")).toBeTruthy();
  expect(card.getByText("A receber na entrega")).toBeTruthy();
  expect(card.getByText("Total")).toBeTruthy();
  expect(card.getByText("Ver mais")).toBeTruthy();
  if (presentation === "aberta") {
    fireEvent.click(card.getByRole("button", { name: /Ver mais do pedido/ }));
    expect(card.getByText("Ver menos")).toBeTruthy();
    expect(card.getAllByText(/Bem tostado/).length).toBeGreaterThan(0);
  }

  await act(async () => {
    fireEvent.click(card.getByRole("button", { name: "Enviar para preparo" }));
    await transport.accept.mock.results[0].value;
  });
  expect(transport.accept).toHaveBeenCalledOnce();
  // The transport fixture replaces the query snapshot without a Convex subscription.
  mounted.rerender(view());
  const transfer = screen.getByRole("dialog", { name: "Enviado para Em preparo" });
  fireEvent.click(within(transfer).getByRole("button", { name: "OK" }));
  expect(stages.getByRole("button", { name: "Em preparo 1", pressed: true })).toBeTruthy();
  expect(stages.getByRole("button", { name: "Entrega 0", pressed: false })).toBeTruthy();
  expect(stages.getByRole("button", { name: "Recebidos 0", pressed: false })).toBeTruthy();
  const progress = await f.t.query(api.catalog.tracking.operatorProgress, {
    credential, unit: "matriz", mode: "atendimento", requestId: f.sent.requestId,
  });
  expect(progress?.stage).toBe("preparing");
});

it("DEC640 avisa quando o envio falha e mantém a ficha em Recebidos para nova tentativa", async () => {
  mobile.active = true;
  const f = await fixture();
  await configure(f);
  transport.accept.mockRejectedValueOnce(new Error("Falha de conexão"));
  const mounted = render(view());
  const stages = within(screen.getByRole("navigation", { name: "Etapas do Delivery" }));
  const card = within(readOrderCard("Pedido " + f.sent.protocol));
  fireEvent.click(card.getByRole("button", { name: "Enviar para preparo" }));
  expect((await card.findByRole("alert")).textContent).toBe("Erro ao conectar. Tente novamente.");
  expect(stages.getByRole("button", { name: "Recebidos 1", pressed: true })).toBeTruthy();
  await act(async () => {
    fireEvent.click(card.getByRole("button", { name: "Enviar para preparo" }));
    await transport.accept.mock.results[1].value;
  });
  mounted.rerender(view());
  fireEvent.click(within(screen.getByRole("dialog", { name: "Enviado para Em preparo" })).getByRole("button", { name: "OK" }));
  expect(stages.getByRole("button", { name: "Em preparo 1", pressed: true })).toBeTruthy();
});

it("DEC640 aplica o padrão às duas fichas e resolve ocorrências antes do aceite", async () => {
  mobile.active = true;
  const f = await fixture();
  await configure(f);
  const scope = { credential, unit: "matriz" as const };
  const order = { kind: "catalog" as const, requestId: f.sent.requestId };
  const args = { ...scope, order };
  const accept = { ...scope, requestId: order.requestId, mode: "atendimento" as const, expectedVersion: 1 };
  const op = (n: number) => n.toString(16).padStart(64, "0");
  let detail = await f.t.query(receivedDetail, args);
  let overview = await f.t.query(receivedOverview, scope);
  const journeyRead = await f.t.query(journeyDetail, args);
  const original = transport.read.getMockImplementation()!;
  transport.read.mockImplementation((name, input) => {
    if (name === "operations/receivedDelivery:detail") return detail;
    if (name === "operations/receivedDelivery:overview") return overview;
    if (name === "operations/orderJourney:detail") return journeyRead;
    return original(name, input);
  });
  const tree = () => view("gerente", ["matriz"], vi.fn(), credential, true, "received");
  const mounted = render(tree());
  const root = readOrderCard("Pedido " + f.sent.protocol);
  const card = within(root);
  const send = () => card.getByRole("button", { name: "Enviar para preparo" });
  expect(root.hasAttribute("data-received-delivery-card")).toBe(true);
  expect(send().closest("[data-delivery-order-footer]")).toBeTruthy();
  expect(root.querySelectorAll("[data-preparing-order-amounts]")).toHaveLength(1);
  expect(card.queryByRole("button", { name: /Corrigir/ })).toBeNull();
  expect(card.getByText("Aguardando aceite")).toBeTruthy();
  snapshot("640-recebidos-recolhida");
  const actions = card.getByRole("button", { name: /Ações do pedido/ });
  const checklist = card.getByRole("button", { name: /^Checklists da ficha/ });
  expect(checklist.nextElementSibling).toBe(actions);
  fireEvent.click(checklist);
  const journey = within(screen.getByRole("dialog", { name: "Jornada 360º" }));
  expect(await journey.findByRole("region", { name: "Checklist da etapa" })).toBeTruthy();
  expect(journey.queryByRole("button", { name: "Checklists" })).toBeNull();
  fireEvent.click(journey.getByRole("button", { name: /Fechar/ }));
  fireEvent.click(actions);
  const menu = within(screen.getByRole("dialog", { name: "Ações do pedido" }));
  expect(menu.queryByRole("button", { name: /^Checklists da ficha/ })).toBeNull();
  expect(menu.getByText("Origem · Cardápio")).toBeTruthy();
  expect(menu.getByRole("button", { name: /Ver andamento do pedido.*Entrada \d{2}:\d{2} · há/ })).toBeTruthy();
  expect(menu.queryByRole("button", { name: "Retornar etapa" })).toBeNull();
  fireEvent.click(menu.getByRole("button", { name: "Registrar problema" }));
  const report = within(await screen.findByRole("dialog", { name: "Registrar problema" }));
  for (const name of ["Tirar foto", "Gravar vídeo", "Anexar mídia", "Gravar áudio"])
    expect(report.getByRole("button", { name })).toBeTruthy();
  fireEvent.click(report.getByRole("button", { name: /Fechar/ }));
  fireEvent.click(card.getByRole("button", { name: /Ver mais do pedido/ }));
  expect(root.querySelectorAll("[data-preparing-order-amounts]")).toHaveLength(1);
  expect(card.getByText("Observação:")).toBeTruthy();
  snapshot("640-recebidos-aberta");

  const mediaScope = { ...args, mode: "atendimento", purpose: "received_problem" } as const;
  type MediaApi = ApiFromModules<{ media: typeof import("@/convex/operations/reasonMedia") }>["media"];
  const prepareMedia = makeFunctionReference<"mutation", FunctionArgs<MediaApi["prepareUpload"]>, FunctionReturnType<MediaApi["prepareUpload"]>>("operations/reasonMedia:prepareUpload");
  const files = [
    ["image", new NodeBlob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])], { type: "image/png" })],
    ["video", new NodeBlob([new Uint8Array(4), "ftypconteudo"], { type: "video/mp4" })],
    ["audio", new NodeBlob(["OggSconteudo"], { type: "audio/ogg" })],
  ] as const;
  const attachmentIds = [];
  for (const [index, [kind, file]] of files.entries()) {
    const ticket = await f.t.mutation(prepareMedia, { scope: mediaScope, kind,
      fileName: "Teste", size: file.size, contentType: file.type });
    const bytes = new TextEncoder().encode(JSON.stringify({
      scope: mediaScope, attachmentId: ticket.attachmentId, operationId: op(20 + index), contentType: file.type,
    }));
    const length = new ArrayBuffer(4);
    new DataView(length).setUint32(0, bytes.length, false);
    const response = await f.t.fetch("/operations/reason-media", {
      method: "POST", headers: { "Content-Type": "application/x-alvorada-chat-upload" },
      body: await new NodeBlob([length, bytes, file]).arrayBuffer(),
    });
    expect(response.status).toBe(200);
    attachmentIds.push(ticket.attachmentId);
  }
  const request = { ...args, reason: "quantity" as const, itemKey: "misto", detail: "Conferir quantidade", operationId: op(1), attachmentIds };
  const first = await f.t.mutation(receivedReport, request);
  expect(await f.t.mutation(receivedReport, request)).toBe(first);
  for (const attachmentId of attachmentIds) {
    const response = await f.t.fetch("/operations/reason-media", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: mediaScope, attachmentId }),
    });
    expect(response.status).toBe(200);
  }
  const second = await f.t.mutation(receivedReport, { ...args, reason: "address", detail: "", operationId: op(2) });
  await expect(f.t.mutation(api.catalog.attendanceOrders.accept, accept)).rejects.toThrow("received_delivery_pending");
  for (const [index, id] of [first, second].entries())
    await f.t.mutation(receivedChange, { ...args, action: "adjust", selection: [{ id, version: 1 }], operationId: op(3 + index) });
  detail = await f.t.query(receivedDetail, args);
  overview = await f.t.query(receivedOverview, scope);
  expect(overview.count).toBe(2);
  mounted.rerender(tree());
  expect(screen.getByRole("button", { name: /^Recebidos 1/ }).querySelector("[data-delivery-stage-pendencies]")).toBeTruthy();
  expect(card.queryByText("Resolva a pendência para enviar ao preparo.")).toBeNull();
  expect(send().getAttribute("aria-disabled")).toBe("true");
  const fix = card.getByRole("button", { name: /Corrigir pedido/ });
  expect(fix.closest("[data-order-card-action-row]")?.contains(send())).toBeTruthy();
  fireEvent.click(send());
  const warning = within(screen.getByRole("dialog", { name: "Pendência" }));
  expect(warning.getByRole("alert").textContent).toBe("Resolva a pendência para enviar ao preparo.");
  expect(transport.accept).not.toHaveBeenCalled();
  snapshot("640-recebidos-pendencia");
  fireEvent.click(warning.getByRole("button", { name: "OK" }));
  const correction = within(await screen.findByRole("dialog", { name: "Conferir correções" }));
  const writes = vi.spyOn(ConvexHttpClient.prototype, "mutation").mockResolvedValue({ count: 1 });
  fireEvent.click(correction.getByRole("checkbox", { name: "Quantidade solicitada confirmada" }));
  expect(correction.getByRole("button", { name: "Devolver Quantidade a revisar" })).toHaveProperty("disabled", true);
  fireEvent.click(correction.getByRole("button", { name: "Devolver Endereço incompleto" }));
  await waitFor(() => expect(correction.getByText("Devolvida para Atendimento")).toBeTruthy());
  expect(correction.getByRole("checkbox", { name: "Quantidade solicitada confirmada" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(correction.getByRole("button", { name: "Confirmar correções (1)" }));
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Conferir correções" })).toBeNull());
  expect(writes).toHaveBeenCalledTimes(2);

  await f.t.mutation(receivedChange, { ...args, action: "return", selection: [{ id: second, version: 2 }], operationId: op(5) });
  await expect(f.t.mutation(receivedChange, { ...args, action: "confirm",
    selection: [{ id: first, version: 2 }, { id: second, version: 2 }], operationId: op(6) })).rejects.toThrow("received_problem_conflict");
  expect((await f.t.query(receivedOverview, scope)).count).toBe(2);
  await f.t.mutation(receivedChange, { ...args, action: "confirm", selection: [{ id: first, version: 2 }], operationId: op(7) });
  await expect(f.t.mutation(api.catalog.attendanceOrders.accept, accept)).rejects.toThrow("received_delivery_pending");
  await f.t.mutation(receivedChange, { ...args, action: "adjust", selection: [{ id: second, version: 3 }], operationId: op(8) });
  await f.t.mutation(receivedChange, { ...args, action: "confirm", selection: [{ id: second, version: 4 }], operationId: op(9) });
  await expect(f.t.mutation(api.catalog.attendanceOrders.accept, accept)).resolves.toMatchObject({ state: "aceito" });
  await expect(f.t.mutation(receivedReport, { ...request, operationId: op(10) })).rejects.toThrow("received_problem_unavailable");
  expect((await f.t.query(receivedOverview, scope)).count).toBe(0);
});

it.each([false, true])(
  "DEC599: rodapé navega de Entrega a Acerto e Concluídos sem mutação, noite=%s",
  async (night) => {
    const f = await fixture();
    await configure(f);
    render(
      <div className={night ? "dark" : undefined}>
        {view("gerente", ["matriz"], vi.fn(), credential, true, "preparing")}
      </div>,
    );
    const nav = within(
      screen.getByRole("navigation", { name: "Navegar entre etapas" }),
    );
    expect(nav.getByRole("button", { name: "Ir para Recebidos" })).toBeTruthy();
    fireEvent.click(nav.getByRole("button", { name: "Ir para Prontos" }));
    expect(
      screen.getByRole("button", { name: "Ir para Entrega" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ir para Entrega" }));
    const picker = () => screen.getByRole("button", { name: "Escolher fila de Delivery" });
    expect(screen.queryByRole("button", { name: "Ir para Volta à loja" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Ir para Acerto" }));
    expect(picker().textContent).toContain("Acerto");
    fireEvent.click(screen.getByRole("button", { name: "Ir para Concluídos" }));
    expect(picker().textContent).toContain("Concluídos");
    expect(transport.read).toHaveBeenCalledWith(
      "operations/dispatch:orderedJourney",
      expect.objectContaining({
        credential,
        unit: "matriz",
        stage: "delivery",
        mode: "atendimento",
      }),
    );
    expect(transport.read).toHaveBeenCalledWith("operations/dispatch:list", expect.objectContaining({
      state: "delivered", unit: "matriz", credential, mode: "atendimento",
    }));
    expect(transport.read).toHaveBeenCalledWith("operations/dispatch:journey", expect.objectContaining({ stage: "settlement", credential, unit: "matriz" }));
    expect(transport.read).toHaveBeenCalledWith("operations/dispatch:orderedJourney", expect.objectContaining({ stage: "completed", credential, unit: "matriz" }));
    expect(transport.accept).not.toHaveBeenCalled();
  },
);
describe("DEC-CATALOGO-250: área própria de recebimento", () => {
  it("DEC-341 Delivery Aceitos oferece a ficha no topo recolhido e expandido sem imprimir ou alterar o pedido", async () => {
    const f = await fixture(true);
    await f.t.mutation(api.catalog.attendanceOrders.accept, {
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: f.sent.requestId,
      expectedVersion: 1,
    });
    await configure(f);
    const before = await f.t.run(async (ctx) => ({
      conferences: await ctx.db.query("orderConferences").collect(),
      operations: await ctx.db.query("orderConferenceOperations").collect(),
    }));
    render(view("gerente", ["matriz"], vi.fn(), credential, true, "accepted"));
    const card = screen.getByRole("article", {
      name: `Pedido ${f.sent.protocol}`,
    });
    const printer = within(card).getByRole("button", {
      name: `Imprimir pedido ${f.sent.protocol.replace(/^#/, "")}`,
    });
    expect(printer.closest("[data-order-card-print-host]")).toBeTruthy();
    fireEvent.click(
      within(card).getByRole("button", { name: /Ações do pedido/ }),
    );
    expect(within(screen.getByRole("dialog", { name: "Ações do pedido" }))
      .queryByRole("button", { name: /Imprimir/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    const items = orderPartControl(`Pedido ${f.sent.protocol}`);
    expect(items.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(items);
    expect(
      orderPartControl(`Pedido ${f.sent.protocol}`).getAttribute(
        "aria-expanded",
      ),
    ).toBe("true");
    expect(
      within(card).getAllByRole("button", { name: /Ações do pedido/ }),
    ).toHaveLength(1);
    expect(transport.accept).not.toHaveBeenCalled();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/fulfillment:productionPrintContext",
      ),
    ).toBe(false);
    expect(
      await f.t.run(async (ctx) => ({
        conferences: await ctx.db.query("orderConferences").collect(),
        operations: await ctx.db.query("orderConferenceOperations").collect(),
      })),
    ).toEqual(before);
  });
  it("as etapas ordenadas usam a mesma solicitação e troca de aba desmonta o detalhe anterior", async () => {
    const f = await fixture(true);
    await f.t.mutation(api.catalog.attendanceOrders.accept, {
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: f.sent.requestId,
      expectedVersion: 1,
    });
    await configure(f);
    render(view());
    expect(screen.queryByText("Cliente fictício")).toBeNull();
    chooseQueue("Em preparo");
    expect(screen.queryByText(/Pedido aceito — aguardando início/)).toBeNull();
    chooseQueue("Em preparo");
    expect(screen.queryByText("2 × Pão francês")).toBeNull();
    expect(orderPartControl(`Pedido ${f.sent.protocol}`)).toBeTruthy();
    expect(screen.queryByLabelText("Pedido aceito: Concluído")).toBeNull();
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(
      screen.getByRole("dialog", { name: "Histórico do pedido" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aceitar" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    chooseQueue("Prontos");
    expect(screen.queryByText("Cliente fictício")).toBeNull();
    chooseQueue("Entrega");
    expect(screen.queryByText("Cliente fictício")).toBeNull();
    chooseQueue("Histórico");
    expect(readOrderCard(`Pedido ${f.sent.protocol}`)).toBeTruthy();
    expect(transport.accept).not.toHaveBeenCalled();
    expect(
      transport.read.mock.calls
        .filter(([name]) => name === "catalog/tracking:operatorOverview")
        .map(([, args]) => args.view),
    ).toContain("history");
    expect(transport.read).toHaveBeenCalledWith("catalog/tracking:orderedEarlyJourney",
      expect.objectContaining({ stage: "preparing" }));
    expect(
      transport.read.mock.calls
        .filter(([name]) => name === "operations/dispatch:orderedJourney")
        .map(([, args]) => args.stage),
    ).toEqual(expect.arrayContaining(["ready", "delivery"]));
    if (process.env.DELIVERY251_SNAPSHOTS)
      writeFileSync(
        path.join(
          process.env.DELIVERY251_SNAPSHOTS,
          "alvorada-delivery251-history.html",
        ),
        document.body.innerHTML,
      );
  });
  it("abre a fila real com um único título seletor e ações locais explícitas", async () => {
    const f = await fixture();
    await configure(f);
    render(view());
    expect(screen.getByRole("heading", { name: "Delivery" })).toBeTruthy();
    const picker = screen.getByRole("button", {
      name: "Escolher fila de Delivery",
    });
    expect(picker.textContent).toContain("Recebidos");
    expect(screen.queryByRole("heading", { name: "Recebidos" })).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Atendimento" }),
    ).toBeNull();
    expect(
      screen.queryByRole("navigation", { name: "Consultas e setores" }),
    ).toBeNull();
    expect(screen.getByText("Cliente fictício")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "WhatsApp autorizado" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Conversas de Recebidos" }),
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Ver cardápio" })).toBeNull();
    expect(
      screen.queryByText(/WhatsApp|Conversas|Todas|Agenda|Bloqueados/),
    ).toBeNull();
    expect(transport.accept).not.toHaveBeenCalled();
    expect(
      transport.read.mock.calls.map(([name]) => name).filter(
        name =>
          !name.startsWith("catalog/") &&
          ![
            "operations/returns:availability",
            "operations/changes:detail",
            "operations/cancellations:options",
            "operations/preparationReturns:availability",
            "operations/orderPayment:detail",
            "operations/dineIn:clock",
            "operations/dispatch:journey",
            "operations/dispatch:orderedJourney",
            "operations/cardPreparation:action",
            "operations/manualChannels:read",
            "operations/paperPreparation:detail",
            "production/stations:access",
            "clients/orderCustomer:context",
            "administration/central:deliveryPendencies",
            "operations/receivedDelivery:overview",
            "operations/preparingDelivery:overview",
          ].includes(name),
      ),
    ).toEqual([]);
    snapshot("queue");
  });
  it("conferência e aceite preservam o snapshot e registram a autoria real", async () => {
    const f = await fixture();
    await configure(f);
    const mounted = render(view("atendente"));
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    expect(screen.getByText("Misto Quente")).toBeTruthy();
    expect(screen.getAllByText(/Bem tostado/).length).toBeGreaterThan(0);
    expect(screen.queryByText("Cozinha")).toBeNull();
    snapshot("detail");
    await act(async () =>
      fireEvent.click(
        screen.getByRole("button", { name: "Enviar para preparo" }),
      ),
    );
    await configure(f);
    mounted.rerender(view("atendente"));
    if (screen.getByRole("button", { name: "Escolher fila de Delivery" }).textContent?.includes("Recebidos")) {
      chooseQueue("Em preparo");
    }
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Histórico" })),
    );
    await waitFor(() =>
      expect(
        within(
          screen.getByRole("dialog", { name: "Histórico do pedido" }),
        ).getAllByText(/Atendente fictício/),
      ).toBeTruthy(),
    );
    expect(
      within(
        screen.getByRole("dialog", { name: "Histórico do pedido" }),
      ).getAllByText("Pedido aceito").length,
    ).toBeGreaterThan(0);
    expect(transport.accept).toHaveBeenCalledTimes(1);
    expect(
      (
        await f.t.query(api.catalog.tracking.operatorDetail, {
          credential,
          unit: "matriz",
          mode: "atendimento",
          requestId: f.sent.requestId,
        })
      )?.receipt,
    ).toEqual(f.sent);
    snapshot("accepted");
  });
  it("divergência real bloqueia Aceitar pedido e mantém o pedido enviado", async () => {
    const f = await fixture();
    await f.t.run(async (ctx) => {
      const p = await ctx.db.query("products").first();
      await ctx.db.patch(p!._id, { basePrice: 10 });
    });
    await configure(f);
    render(view());
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    const button = screen.getByRole("button", {
      name: "Revisar",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(screen.getByText("Revise o pedido atualizado.")).toBeTruthy();
    fireEvent.click(button);
    expect(transport.accept).not.toHaveBeenCalled();
  });
  it("Separação usa a fila existente sem repetir cabeçalho e retorna pelo seletor", async () => {
    const f = await fixture(true);
    await f.t.mutation(api.catalog.attendanceOrders.accept, {
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: f.sent.requestId,
      expectedVersion: 1,
    });
    await configure(f);
    render(view());
    chooseQueue("Separação");
    expect(screen.queryByRole("heading", { name: "Separação" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Escolher fila de Delivery" })
        .textContent,
    ).toContain("Separação");
    expect(readOrderCard(`Pedido ${f.sent.protocol}`)).toBeTruthy();
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name === "catalog/preparation:queue" &&
          args.mode === "atendimento" &&
          args.sector === "atendimento",
      ),
    ).toBe(true);
    snapshot("separation");
    chooseQueue("Recebidos");
    expect(
      within(openQueues())
        .getByRole("button", { name: "Recebidos" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
  it("fila vazia reutiliza a mensagem canônica sem criar pedidos demonstrativos", () => {
    transport.read.mockImplementation((name) =>
      name === "catalog/tracking:orderedEarlyJourney" || name === "operations/dispatch:orderedJourney" || name === "operations/dispatch:journey"
        ? { page: [], isDone: true, continueCursor: "" }
        : name === "catalog/tracking:operatorQueue"
          ? { page: [], isDone: true, continueCursor: "" }
          : undefined,
    );
    render(view());
    expect(screen.getByText("Nenhum pedido nesta etapa.")).toBeTruthy();
    expect(transport.accept).not.toHaveBeenCalled();
    snapshot("empty");
  });
  it("voltar usa a navegação do ERP", () => {
    transport.read.mockImplementation((name) => {
      if (name === "administration/central:deliveryPendencies") return { actorId: "fixture", byStage: [], other: [] };
      if (name === "operations/receivedDelivery:overview") return { count: 0, orders: [] };
      if (name === "operations/preparingDelivery:overview") return [];
      return { page: [], isDone: true, continueCursor: "" };
    });
    const back = vi.fn();
    render(view("gerente", ["matriz"], back));
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(back).toHaveBeenCalledTimes(1);
  });
  it.each([
    "caixa",
    "producao",
    "estoque",
    "financeiro",
    "delivery",
    "superadmin",
  ])("perfil %s não monta dados privados", (role) => {
    render(view(role));
    expect(screen.getByRole("alert").textContent).toBe(
      "Acesso não autorizado. Faça login novamente.",
    );
    expect(transport.read).not.toHaveBeenCalled();
    expect(screen.queryByRole("link")).toBeNull();
  });
  it("Filial e sessão em carregamento não montam a fila", () => {
    const { rerender } = render(view("gerente", ["filial-1"]));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(transport.read).not.toHaveBeenCalled();
    rerender(view("gerente", ["matriz"], vi.fn(), credential, false));
    expect(screen.getByRole("status").textContent).toBe("Carregando...");
    expect(transport.read).not.toHaveBeenCalled();
    expect(canReceiveCatalog({ role: "gerente", units: ["*"] })).toBe(true);
    expect(canReceiveCatalog(null)).toBe(false);
  });
  it("troca de sessão limpa a aba e o detalhe selecionados", async () => {
    const f = await fixture();
    await configure(f);
    const { rerender } = render(view());
    chooseQueue("Separação");
    rerender(view("atendente", ["matriz"], vi.fn(), "c".repeat(64)));
    expect(
      within(openQueues())
        .getByRole("button", { name: "Recebidos" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      orderPartControl(`Pedido ${f.sent.protocol}`).getAttribute(
        "aria-expanded",
      ),
    ).toBe("false");
    expect(screen.queryByLabelText("Conferência do pedido")).toBeNull();
  });
  it("revogação na consulta remove o conteúdo privado e usa o aviso existente", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    transport.read.mockImplementation(() => {
      throw new ConvexError("client_unauthenticated");
    });
    render(view());
    expect(screen.getByRole("alert").textContent).toBe(
      "Acesso não autorizado. Faça login novamente.",
    );
    expect(screen.queryByText("Cliente fictício")).toBeNull();
  });
});

describe("DEC-CATALOGO-331: filas reais e novidades sem trocar a seleção", () => {
  it("mostra contagem e Novo separados; a chegada de atualização mantém fila e foco", async () => {
    const f = await fixture();
    await configure(f);
    const { rerender } = render(view());
    const received = within(openQueues()).getByRole("button", {
      name: "Recebidos",
    });
    expect(within(received).getByText("1 pedido")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Em preparo" }));
    const button = screen.getByRole("button", {
      name: "Escolher fila de Delivery",
    });
    button.focus();
    await f.t.mutation(api.catalog.attendanceOrders.accept, {
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: f.sent.requestId,
      expectedVersion: 1,
    });
    await configure(f);
    notices.data = {
      queues: [
        { value: "separacao", available: true, unread: false },
        { value: "preparing", available: true, unread: true },
      ],
    };
    rerender(view());
    expect(button.textContent).toContain("Em preparo");
    await waitFor(() => expect(document.activeElement).toBe(button));
    expect(screen.getByText("Há atualizações não consultadas")).toBeTruthy();
    expect(queryOrderCard("Pedido " + f.sent.protocol)).toBeTruthy();
    const picker = within(openQueues());
    expect(
      picker
        .getByRole("button", { name: "Em preparo" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    const accepted = picker.getByRole("button", { name: "Em preparo" });
    expect(within(accepted).getByText("Novo")).toBeTruthy();
    expect(
      within(accepted).getByText(/^1 pedido\. Atualizações não consultadas$/),
    ).toBeTruthy();
    expect(transport.accept).not.toHaveBeenCalled();
    fireEvent.click(accepted);
    fireEvent.click(orderPartControl("Pedido " + f.sent.protocol));
    expect(screen.getByRole("button", { name: "Histórico" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aceitar" })).toBeNull();
  });
  it("carregamento e falha não mostram contagem zero nem pedidos privados", () => {
    transport.read.mockReturnValue(undefined);
    const { rerender } = render(view());
    const button = within(openQueues()).getByRole("button", {
      name: "Recebidos",
    });
    expect(button.textContent).toContain("—");
    expect(within(button).getByText("Contagem carregando").textContent).toBe(
      "Contagem carregando",
    );
    vi.spyOn(console, "error").mockImplementation(() => {});
    transport.read.mockImplementation(() => {
      throw new Error("offline");
    });
    rerender(view());
    expect(screen.getByRole("alert").textContent).toBe(
      "Erro ao conectar. Tente novamente.",
    );
    expect(
      screen.queryByRole("button", { name: "Escolher fila de Delivery" }),
    ).toBeNull();
  });
});

describe("DEC-CATALOGO-263: atalho para a situação exata no Delivery", () => {
  it("atalho antigo de Aceitos abre Em preparo sem repetir aceite nem fabricar início", async () => {
    const f = await fixture();
    await f.t.mutation(api.catalog.attendanceOrders.accept, {
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: f.sent.requestId,
      expectedVersion: 1,
    });
    await configure(f);
    render(view("gerente", ["matriz"], vi.fn(), credential, true, "accepted"));
    expect(
      screen.getByRole("button", { name: "Escolher fila de Delivery" })
        .textContent,
    ).toContain("Em preparo");
    expect(screen.queryByRole("heading", { name: "Aceitos" })).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name === "catalog/tracking:orderedEarlyJourney" &&
          args.stage === "preparing",
      ),
    ).toBe(true);
    chooseQueue("Em preparo");
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name === "catalog/tracking:orderedEarlyJourney" &&
          args.stage === "preparing",
      ),
    ).toBe(true);
    expect(queryOrderCard(`Pedido ${f.sent.protocol}`)).toBeTruthy();
    expect(transport.accept).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-330/331: cabeçalho compacto e aceite existente", () => {
  async function configuredView() {
    const f = await fixture();
    await configure(f);
    const progress = await f.t.query(api.catalog.tracking.operatorProgress, {
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: f.sent.requestId,
    });
    const readOrder = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) => {
      if (name === "operations/manualChannels:read")
        return { share: true, attend: true, catalogUrl: "" };
      if (name === "production/stations:access")
        return { manager: true, stations: ["separacao"] };
      if (name === "catalog/tracking:operatorProgress") return progress;
      return readOrder(name, args);
    });
    render(view());
    return f;
  }
  it("DEC617 atualiza o tempo da ficha fechada em Recebidos e reúne Maquinetas no menu", async () => {
    const f = await fixture();
    await configure(f);
    const read = transport.read.getMockImplementation()!;
    const terminalData = () => ({ rows: [{ holderId: "ana" }, { holderId: "rui" }, {}] });
    transport.read.mockImplementation((name, args) =>
      name === "operations/terminals:list" ? terminalData() : read(name, args),
    );
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    try {
      vi.setSystemTime(f.sent.submittedAt + 6 * 60_000);
      mobile.active = true;
      render(view());
      const card = within(readOrderCard(`Pedido ${f.sent.protocol}`));
      expect(card.getByLabelText("6 min na fila")).toBeTruthy();
      expect(card.getByRole("button", { name: "Enviar para preparo" })).toBeTruthy();
      act(() => { vi.advanceTimersByTime(60_000); });
      expect(card.getByLabelText("7 min na fila")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Maquinetas" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Menu" }));
      expect(screen.getByRole("button", { name: "Conversas e WhatsApp" }).textContent)
        .toBe("Conversas e WhatsApp");
      expect(screen.queryByRole("button", { name: "Grade de duas colunas" })).toBeNull();
      transport.read.mockImplementation((name, args) =>
        name === "operations/terminals:list" ? undefined : read(name, args),
      );
      fireEvent.click(screen.getByRole("button", { name: /Maquinetas.*2 em uso/ }));
      const terminals = within(screen.getByRole("dialog", { name: "Maquinetas" }));
      expect(terminals.getByText("Carregando maquinetas...")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Maquinetas" })).toBeNull();
    } finally {
      cleanup();
      vi.useRealTimers();
    }
  });
  it("DEC534 preserva o setor e os atalhos na estrutura do Balcão, sem repetir a caixa global", () => {
    transport.read.mockImplementation((name: string) =>
      name === "operations/manualChannels:read"
        ? { share: true, attend: true, catalogUrl: "" }
        : undefined,
    );
    render(view());
    const heading = screen.getByRole("heading", { name: "Delivery" });
    const header = within(heading.closest("header")!);
    expect(
      header.getByRole("button", { name: "Compartilhar cardápio" }),
    ).toBeTruthy();
    expect(
      header.queryByRole("button", { name: "Funções disponíveis" }),
    ).toBeNull();
    expect(
      header.getAllByRole("button", { name: "Escolher fila de Delivery" }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole("button", { name: "WhatsApp autorizado" }),
    ).toBeNull();
    expect(
      header.getAllByRole("button", { name: "Conversas de Recebidos" }),
    ).toHaveLength(1);
    const selectedChat = header.getByRole("button", {
      name: "Conversas de Recebidos",
    });
    const queues = header.getByRole("button", {
      name: "Escolher fila de Delivery",
    });
    expect(
      header.getByRole("button", { name: "Pesquisar nome ou pedido" }),
    ).toBeTruthy();
    expect(header.getByRole("button", { name: "Menu" })).toBeTruthy();
    expect(
      header.queryByRole("group", { name: "Formato dos pedidos" }),
    ).toBeNull();
    expect(
      selectedChat.compareDocumentPosition(queues) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Ver cardápio" })).toBeNull();
    expect(transport.accept).not.toHaveBeenCalled();
    snapshot("queue330");
  });
  it("DEC344 conserva a consulta ao cliente e a mudança de fila sem reintroduzir o chat global", async () => {
    const f = await configuredView();
    expect(
      screen.queryByRole("button", { name: "WhatsApp autorizado" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Conversas de Recebidos" }),
    ).toBeTruthy();
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    expect(screen.getByText("Cliente fictício")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "WhatsApp autorizado" }),
    ).toBeNull();
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    expect(
      orderPartControl(`Pedido ${f.sent.protocol}`).getAttribute(
        "aria-expanded",
      ),
    ).toBe("false");
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    chooseQueue("Em preparo");
    expect(
      screen.queryByRole("button", { name: "WhatsApp autorizado" }),
    ).toBeNull();
    expect(
      screen.getByRole("button", { name: "Conversas de Em preparo" }),
    ).toBeTruthy();
    expect(transport.accept).not.toHaveBeenCalled();
  });
  it("mantém o botão de aceite depois da conferência, sem aceitar na inspeção", async () => {
    const f = await configuredView();
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    const button = screen.getByRole("button", { name: "Enviar para preparo" });
    expect((button as HTMLButtonElement).disabled).toBe(false);
    expect(screen.queryByText("Cozinha")).toBeNull();
    expect(transport.accept).not.toHaveBeenCalled();
    snapshot("detail330");
  });
});

describe("DEC-CATALOGO-332: Todos por setor na recepção real", () => {
  it("troca a consulta plana por setores sem duplicar cards ou aceitar pedidos", async () => {
    const f = await fixture();
    await configure(f);
    const result = render(view());
    chooseQueue("Todos");
    expect(
      screen.getByRole("heading", { name: "Atendimento · 1 pedido" }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("article", { name: `Pedido ${f.sent.protocol}` }),
    ).toHaveLength(1);
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "catalog/operationalOverview:counts",
      ),
    ).toBe(true);
    expect(transport.accept).not.toHaveBeenCalled();
    await f.t.mutation(api.catalog.attendanceOrders.accept, {
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId: f.sent.requestId,
      expectedVersion: 1,
    });
    await configure(f);
    result.rerender(view());
    expect(
      screen.queryByRole("heading", { name: "Atendimento · 1 pedido" }),
    ).toBeNull();
    expect(
      screen.getByRole("heading", { name: "Preparo · 1 pedido" }),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("article", { name: `Pedido ${f.sent.protocol}` }),
    ).toHaveLength(1);
    fireEvent.click(orderPartControl(`Pedido ${f.sent.protocol}`));
    expect(screen.getByRole("button", { name: "Histórico" })).toBeTruthy();
    expect(
      orderPartControl(`Pedido ${f.sent.protocol}`).getAttribute(
        "aria-expanded",
      ),
    ).toBe("true");
    expect(transport.accept).not.toHaveBeenCalled();
  });
});
