// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ConvexError } from "convex/values";
import { getFunctionName } from "convex/server";
import { convexTest } from "convex-test";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import { OperatorContext } from "@/auth/sessionCredential";
import { CatalogReceptionPanel } from "./CatalogReceptionPanel";
import { writeFileSync } from "node:fs";
import type {
  AttendanceReview,
  CatalogAcceptanceResult,
} from "@/convex/catalog/attendanceContracts";
import type { CatalogRequestReceipt } from "@/convex/catalog/requestContracts";
import { CatalogAcceptance } from "./CatalogAcceptance";
import { TrackingBoundary } from "../catalog/_components/OrderTracking";
import { CatalogReadingSurface } from "../catalog/page";
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("@/pages/dashboard/_lib/useOperationalQueueNotices", () => ({
  useQueueRowsViewed: vi.fn(),
  useOperationalQueueNotices: () => ({ data: undefined }),
}));

const transport = vi.hoisted(() => ({ accept: vi.fn(), read: vi.fn() }));
vi.mock("convex/react", () => ({
  useMutation: () => transport.accept,
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) =>
    args === "skip"
      ? undefined
      : getFunctionName(reference) === "operations/changes:detail"
        ? { changes: [], cancelled: false, items: [], canAuthorize: false }
        : transport.read(getFunctionName(reference), args),
}));
const credential = "b".repeat(64);
const requestId = "request248" as CatalogRequestReceipt["requestId"];
const review: AttendanceReview = {
  version: 1,
  canAccept: true,
  accepted: null,
  routes: [
    {
      itemKey: "pizza",
      name: "Pizza G - Calabresa / Moda Alvorada",
      quantity: 1,
      sector: "cozinha",
    },
    {
      itemKey: "refri",
      name: "Coca-Cola 2 L",
      quantity: 2,
      sector: "atendimento",
    },
  ],
};
const saved: CatalogAcceptanceResult = {
  orderId: "order248" as CatalogAcceptanceResult["orderId"],
  version: 1,
  sourceVersion: 1,
  state: "aceito",
  acceptedAt: 1791222000000,
  acceptedBy: {
    operatorId:
      "operator248" as CatalogAcceptanceResult["acceptedBy"]["operatorId"],
    name: "Atendente fictício",
    role: "atendente",
  },
  routes: review.routes,
};
const view = (next = review) => (
  <CatalogAcceptance
    credential={credential}
    requestId={requestId}
    review={next}
  />
);
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("DEC-CATALOGO-248: aceite simples com resposta confirmada", () => {
  it.each([false, true])(
    "DEC-341 confirma aceite em verde sem repetir encaminhamento, compact=%s",
    (compact) => {
      render(
        <CatalogAcceptance
          credential={credential}
          requestId={requestId}
          review={{ ...review, accepted: saved }}
          compact={compact}
        />,
      );
      const label = screen.getByText(compact ? "Aceito" : "Pedido aceito");
      expect(label.className).toContain("text-[#465b35]");
      expect(label.className).toContain("dark:text-[#bbd4a5]");
      if (!compact) {
        const metadata = screen.getByText(/Atendente fictício/);
        expect(metadata.className).toContain("catalog-text-sm");
        expect(metadata.querySelector("time")?.dateTime).toBe(
          new Date(saved.acceptedAt).toISOString(),
        );
      }
      expect(
        screen.queryByText(
          /Encaminhado para|Separação e conferência a assumir/,
        ),
      ).toBeNull();
      expect(transport.accept).not.toHaveBeenCalled();
    },
  );
  it("fila e detalhe reais conectam o aceite ao servidor isolado e retiram o pedido da conferência", async () => {
    const modules = {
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
        role: "atendente",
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
    const access = {
        credential,
        unit: "matriz" as const,
        mode: "atendimento" as const,
      },
      paginationOpts = { numItems: 20, cursor: null };
    let queue = await t.query(api.catalog.tracking.operatorQueue, {
      ...access,
      paginationOpts,
    });
    let detail = await t.query(api.catalog.tracking.operatorDetail, {
      ...access,
      requestId: sent.requestId,
    });
    const events = await t.query(api.catalog.tracking.operatorTimeline, {
      ...access,
      requestId: sent.requestId,
      paginationOpts,
    });
    transport.read.mockImplementation((name) =>
      name.endsWith(":operatorQueue")
        ? queue
        : name.endsWith(":operatorDetail")
          ? detail
          : name.endsWith(":operatorTimeline")
            ? events
            : name === "operations/dispatch:detail"
              ? { ready: false, dispatch: null }
              : name === "operations/dispatch:couriers"
                ? []
                : undefined,
    );
    transport.accept.mockImplementation(async (args) => {
      const result = await t.mutation(
        api.catalog.attendanceOrders.accept,
        args,
      );
      queue = await t.query(api.catalog.tracking.operatorQueue, {
        ...access,
        paginationOpts,
      });
      detail = await t.query(api.catalog.tracking.operatorDetail, {
        ...access,
        requestId: sent.requestId,
      });
      return result;
    });
    const reception = () => (
      <OperatorContext.Provider
        value={{
          credential,
          operator: {
            operatorId: "TEST-248",
            name: "Atendente fictício",
            role: "atendente",
            units: ["matriz"],
          },
          ready: true,
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <CatalogReceptionPanel />
      </OperatorContext.Provider>
    );
    const mounted = render(reception());
    const itemsLabel = new RegExp(
      `^Pedido ${sent.protocol}(?: · \\d+ itens?)?$`,
    );
    fireEvent.click(screen.getByRole("button", { name: itemsLabel }));
    expect(screen.getByText("Rua Um, 10")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Aceitar" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aceitar pedido" })).toBeNull();
    if (process.env.CATALOG_ACCEPTANCE_VISUAL_DIR)
      writeFileSync(
        `${process.env.CATALOG_ACCEPTANCE_VISUAL_DIR}/alvorada-acceptance248-detail-ready.html`,
        document.body.outerHTML,
      );
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Aceitar" })),
    );
    await waitFor(() =>
      expect(detail!.attendance.accepted?.state).toBe("aceito"),
    );
    mounted.rerender(reception());
    expect(
      screen
        .getAllByRole("status")
        .some((status) => status.textContent?.includes("Pedido aceito")),
    ).toBe(true);
    expect(detail!.receipt).toEqual(sent);
    expect(
      (await t.query(api.catalog.tracking.customerHistory, {
        credential: customer,
        paginationOpts,
      }))!.page[0].stage,
      // DEC531 starts preparation when the order is sent.
    ).toBe("preparing");
    expect(
      await t.run((ctx) => ctx.db.query("catalogOperationalOrders").collect()),
    ).toHaveLength(1);
    if (process.env.CATALOG_ACCEPTANCE_VISUAL_DIR)
      writeFileSync(
        `${process.env.CATALOG_ACCEPTANCE_VISUAL_DIR}/alvorada-acceptance248-detail-accepted.html`,
        document.body.outerHTML,
      );
    fireEvent.click(screen.getByRole("button", { name: itemsLabel }));
    expect(screen.getByText("Nenhum pedido em andamento")).toBeTruthy();
    expect(screen.queryByRole("button", { name: itemsLabel })).toBeNull();
  });
  it("DEC-340 mantém o aceite canônico sem repetir os setores e seus itens", () => {
    render(<CatalogReadingSurface>{view()}</CatalogReadingSurface>);
    expect(screen.queryByRole("heading", { name: "Cozinha" })).toBeNull();
    expect(
      screen.queryByText("1 × Pizza G - Calabresa / Moda Alvorada"),
    ).toBeNull();
    expect(screen.queryByText("2 × Coca-Cola 2 L")).toBeNull();
    expect(
      screen.queryByRole("heading", { name: "Atendimento / separação" }),
    ).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Aceitar pedido" })
        .getAttribute("data-slot"),
    ).toBe("button");
    expect(transport.accept).not.toHaveBeenCalled();
    if (process.env.CATALOG_ACCEPTANCE_VISUAL_DIR)
      writeFileSync(
        `${process.env.CATALOG_ACCEPTANCE_VISUAL_DIR}/alvorada-acceptance248-ready.html`,
        document.body.outerHTML,
      );
  });
  it("bloqueia dois cliques, envia versão/credencial reais e só confirma após resposta", async () => {
    let resolve!: (value: CatalogAcceptanceResult) => void;
    transport.accept.mockImplementation(
      () =>
        new Promise<CatalogAcceptanceResult>((done) => {
          resolve = done;
        }),
    );
    render(view());
    const button = screen.getByRole("button", { name: "Aceitar pedido" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(transport.accept).toHaveBeenCalledOnce();
    expect(transport.accept).toHaveBeenCalledWith({
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId,
      expectedVersion: 1,
    });
    expect((button as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByText("Pedido aceito")).toBeNull();
    await act(async () => resolve(saved));
    expect(screen.getByRole("status").textContent).toContain("Pedido aceito");
    expect(screen.getByRole("status").textContent).toContain(
      "Atendente fictício",
    );
    expect(screen.queryByRole("button", { name: "Aceitar pedido" })).toBeNull();
    expect(screen.queryByText(/Em preparo|Pago|Recebido/)).toBeNull();
    if (process.env.CATALOG_ACCEPTANCE_VISUAL_DIR)
      writeFileSync(
        `${process.env.CATALOG_ACCEPTANCE_VISUAL_DIR}/alvorada-acceptance248-accepted.html`,
        document.body.outerHTML,
      );
  });
  it("falha de conexão mantém a conferência e permite repetir o mesmo aceite", async () => {
    transport.accept
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(saved);
    render(view());
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Aceitar pedido" })),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Erro ao conectar. Tente novamente.",
    );
    expect(screen.queryByText("2 × Coca-Cola 2 L")).toBeNull();
    expect(screen.queryByText("Pedido aceito")).toBeNull();
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Aceitar pedido" })),
    );
    expect(transport.accept).toHaveBeenCalledTimes(2);
    expect(transport.accept.mock.calls[0]).toEqual(
      transport.accept.mock.calls[1],
    );
    expect(screen.getByText("Pedido aceito")).toBeTruthy();
  });
  it("mudança durante o clique bloqueia aceite e não troca valores ou itens", async () => {
    transport.accept.mockRejectedValueOnce(
      new ConvexError("attendance_review_required"),
    );
    render(view());
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Aceitar pedido" })),
    );
    expect(screen.getByRole("alert").textContent).toBe(
      "Pedido alterado. Revise antes de aceitar.",
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Aceitar pedido",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      screen.queryByText("1 × Pizza G - Calabresa / Moda Alvorada"),
    ).toBeNull();
  });
  it("pedido já divergente não permite clicar nem envia mutação", () => {
    render(view({ ...review, canAccept: false }));
    fireEvent.click(screen.getByRole("button", { name: "Aceitar pedido" }));
    expect(transport.accept).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain(
      "Revise antes de aceitar",
    );
  });
  it("reabertura recupera aceite e autoria do servidor sem nova confirmação", () => {
    render(view({ ...review, version: 2, canAccept: false, accepted: saved }));
    expect(screen.getByRole("status").textContent).toContain(
      "Atendente fictício",
    );
    expect(screen.queryByRole("button", { name: "Aceitar pedido" })).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(transport.accept).not.toHaveBeenCalled();
  });
  it("revogação durante o aceite remove a árvore privada", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    transport.accept.mockRejectedValueOnce(
      new ConvexError("client_unauthenticated"),
    );
    render(<TrackingBoundary audience="operator">{view()}</TrackingBoundary>);
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Aceitar pedido" })),
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(screen.queryByText("2 × Coca-Cola 2 L")).toBeNull();
  });
  it("resposta de tela fechada não reaparece em outro pedido", async () => {
    let resolve!: (value: CatalogAcceptanceResult) => void;
    transport.accept.mockImplementation(
      () =>
        new Promise<CatalogAcceptanceResult>((done) => {
          resolve = done;
        }),
    );
    const mounted = render(view());
    fireEvent.click(screen.getByRole("button", { name: "Aceitar pedido" }));
    mounted.unmount();
    render(
      <CatalogAcceptance
        key="other"
        credential={credential}
        requestId={"other" as typeof requestId}
        review={review}
      />,
    );
    await act(async () => resolve(saved));
    expect(screen.queryByText("Pedido aceito")).toBeNull();
    expect(screen.getByRole("button", { name: "Aceitar pedido" })).toBeTruthy();
  });
});

describe("DEC-CATALOGO-335: aceite compacto mantém as guardas homologadas", () => {
  it("aceita no resumo com a versão atual e bloqueia toque repetido", async () => {
    let resolve!: (value: CatalogAcceptanceResult) => void;
    transport.accept.mockImplementation(
      () =>
        new Promise<CatalogAcceptanceResult>((done) => {
          resolve = done;
        }),
    );
    render(
      <CatalogAcceptance
        credential={credential}
        requestId={requestId}
        review={{ version: 7, canAccept: true }}
        compact
      />,
    );
    const button = screen.getByRole("button", { name: "Aceitar" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(transport.accept).toHaveBeenCalledExactlyOnceWith({
      credential,
      unit: "matriz",
      mode: "atendimento",
      requestId,
      expectedVersion: 7,
    });
    expect(
      screen
        .getByRole("button", { name: "Aceitando…" })
        .getAttribute("disabled"),
    ).not.toBeNull();
    expect(screen.queryByRole("heading", { name: "Cozinha" })).toBeNull();
    await act(async () => resolve(saved));
    expect(screen.getByRole("status").textContent).toBe("Aceito");
    expect(screen.queryByRole("button", { name: "Aceitar" })).toBeNull();
  });
  it("um pedido divergente abre a revisão e não manda o aceite", () => {
    const onReview = vi.fn();
    render(
      <CatalogAcceptance
        credential={credential}
        requestId={requestId}
        review={{ version: 2, canAccept: false }}
        compact
        onReview={onReview}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Revisar" }));
    expect(onReview).toHaveBeenCalledOnce();
    expect(transport.accept).not.toHaveBeenCalled();
  });
  it("mudança detectada pelo servidor transforma o CTA em Revisar", async () => {
    const onReview = vi.fn();
    transport.accept.mockRejectedValueOnce(
      new ConvexError("attendance_review_required"),
    );
    render(
      <CatalogAcceptance
        credential={credential}
        requestId={requestId}
        review={{ version: 2, canAccept: true }}
        compact
        onReview={onReview}
      />,
    );
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Aceitar" })),
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "pedido atualizado",
    );
    fireEvent.click(screen.getByRole("button", { name: "Revisar" }));
    expect(onReview).toHaveBeenCalledOnce();
    expect(transport.accept).toHaveBeenCalledOnce();
  });
  it("o detalhe não repete os destinos nem o CTA que está no rodapé", () => {
    render(
      <CatalogAcceptance
        credential={credential}
        requestId={requestId}
        review={review}
        showAction={false}
      />,
    );
    expect(screen.queryByText("2 × Coca-Cola 2 L")).toBeNull();
    expect(screen.queryByRole("button", { name: /Aceitar/ })).toBeNull();
    expect(transport.accept).not.toHaveBeenCalled();
  });
});
