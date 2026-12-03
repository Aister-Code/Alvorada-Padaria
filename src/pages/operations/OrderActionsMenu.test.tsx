// @vitest-environment jsdom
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
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import type { ReactNode } from "react";
import type { ServiceSummary } from "@/convex/operations/dineInContracts";
import { defaultCreditPlans } from "@/convex/clients/creditModel";
import { OrderActionsMenu, type OrderActionScope } from "./OrderActionsMenu";
import {
  OrderSummaryCard,
  OperationalOrderHeading,
  useOrderCardControls,
} from "../catalog/_components/OrderSummaryCard";
import { InlineOrderSection } from "../catalog/_components/InlineOrderSection";
import { ReceivedQueueClock } from "../catalog/_components/OrderQueueWait";
import { ReceivedDeliveryScope } from "../catalog-reception/ReceivedDelivery";
import { OrderFulfillmentControl } from "./OrderFulfillmentControl";
import { DeliveryCardPaymentEditor } from "./OrderPaymentDetails";
import { orderPaymentDetailRef } from "./orderPaymentReferences";
import {
  TableQueuePresentation,
  ReceptionQueuePresentation,
} from "../catalog/_components/OrderQueueLayout";
import { OperatorContext } from "@/auth/sessionCredential";

const transport = vi.hoisted(() => ({
  read: vi.fn(),
  query: vi.fn(),
  write: vi.fn(),
  nonce: 0,
  mobile: false,
  ownCancellation: false,
  customers: [] as unknown[],
}));
vi.mock("../chat/ChatMedia", () => ({
  ChatMedia: ({ file }: { file: File }) => <p>Prévia: {file.name}</p>,
}));
vi.mock("convex/react", () => ({
  usePaginatedQuery: (_ref: unknown, args: unknown) => ({
    results: args === "skip" ? [] : transport.customers,
    status: "Exhausted",
    loadMore: vi.fn(),
  }),
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    if (args === "skip") return undefined;
    if (getFunctionName(ref) === "operations/cancellations:options")
      return {
        actorId: transport.ownCancellation ? "authorizer" : "requester",
        canConfigure: transport.ownCancellation,
        people: [
          { id: "authorizer", name: "Gerente autorizado", role: "gerente" },
        ],
        routing: {
          responsible: {
            operatorId: "authorizer",
            name: "Gerente autorizado",
            role: "gerente",
          },
        },
      };
    return transport.read(getFunctionName(ref), args);
  },
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => transport.mobile }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    query: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.query(getFunctionName(ref), args),
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
  clientErrorMessage: () => "Não foi possível vincular. Tente novamente.",
}));
vi.mock("../catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar painel" onClick={onClose}>
      ×
    </button>
  ),
}));
vi.mock("../dashboard/_components/OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: ReactNode }) =>
    children,
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    children,
    footer,
    onClose,
    busy,
    navigation,
  }: {
    open: boolean;
    title: string;
    children: ReactNode;
    footer?: ReactNode;
    onClose: () => void;
    busy?: boolean;
    navigation?: import("../dashboard/_components/OperationalDialog").OperationalDialogNavigation;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        <button
          aria-label={navigation?.backLabel ?? "Fechar painel"}
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
        {navigation && (
          <header>
            {navigation.identifier} {navigation.subtitle}
            {navigation.actions}
          </header>
        )}
        {children}
        {footer}
      </section>
    ) : null,
}));
vi.mock("../catalog/_components/OperationalProductPicker", () => ({
  OperationalProductPicker: () => <div>Produtos disponíveis</div>,
}));
vi.mock("./PaymentControl", () => ({
  PaymentControl: () => <div>Conferência financeira</div>,
}));
vi.mock("./OrderDraftResume", () => ({
  OrderDraftResume: () => <div>Retomada do rascunho</div>,
}));

const scope: OrderActionScope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "atendimento",
};
const order = { kind: "catalog" as const, requestId: "order" as never };

it.each(
  ["counter", "reception", "table", "commercial"].flatMap((kind) =>
    ["atendente", "producao"].map((role) => [kind, role]),
  ),
)(
  "DEC543 %s imprime pelo cabecalho nos dois estados somente com acesso %s",
  async (kind, role) => {
    transport.mobile = true;
    localStorage.setItem("alvorada_order_queue_view", "grid");
    const context = {
      fingerprint: "b".repeat(64),
      number: "#000543",
      companyReady: true,
      productionAvailable: true,
      productionFingerprint: "d".repeat(64),
      totalCents: 12300,
      receivedCents: 5000,
      balanceCents: 7300,
      paymentIssue: false,
      payments: [
        {
          key: "receipt",
          method: "cash",
          amountCents: 5000,
          at: 1,
          actor: "Ruth",
        },
      ],
      station: null,
    };
    transport.query.mockResolvedValue(context);
    const card = (
      <OrderSummaryCard
        operational
        compact
        queueLayout="grid"
        counterSheet={kind === "counter"}
        title="Pedido #000543"
        protocol="000543"
        heading={
          <OperationalOrderHeading
            name="Cliente"
            timestamp="2025-10-27T14:50:00Z"
          />
        }
        secondaryTools={<button type="button">Impressão existente</button>}
        actions={<OrderActionsMenu scope={scope} order={order} />}
        orderItems={<p>Pizza e bebida</p>}
      />
    );
    render(
      <OperatorContext.Provider
        value={{
          credential: scope.credential,
          ready: true,
          operator: {
            operatorId: "employee",
            name: "Ruth",
            role,
            units: ["matriz"],
          },
          login: () => {},
          logout: async () => {},
        }}
      >
        {kind === "reception" ? (
          <ReceptionQueuePresentation enabled>
            {card}
          </ReceptionQueuePresentation>
        ) : kind === "table" ? (
          <TableQueuePresentation enabled>{card}</TableQueuePresentation>
        ) : (
          card
        )}
      </OperatorContext.Provider>,
    );
    expect(transport.query).not.toHaveBeenCalled();
    for (const expanded of [false, true]) {
      if (expanded)
        fireEvent.click(
          screen.getByRole("button", { name: "Expandir pedido #000543" }),
        );
      const print = screen.queryByRole("button", {
        name: "Imprimir pedido 000543",
      });
      if (role === "producao") {
        expect(print).toBeNull();
        continue;
      }
      expect(print).toBeTruthy();
      fireEvent.click(print!);
      const dialog = await screen.findByRole("dialog", { name: "Imprimir" });
      expect(
        within(dialog).getByRole("button", { name: /Pedido para conferência/ }),
      ).toBeTruthy();
      expect(
        within(dialog).getByRole("button", { name: /Recibo de pagamento/ }),
      ).toBeTruthy();
      expect(transport.query.mock.calls.at(-1)).toEqual([
        "operations/attendancePrints:context",
        { credential: scope.credential, unit: "matriz", order },
      ]);
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Fechar painel" }),
      );
      await waitFor(() =>
        expect(screen.queryByRole("dialog", { name: "Imprimir" })).toBeNull(),
      );
    }
    if (role === "producao") expect(transport.query).not.toHaveBeenCalled();
  },
);

it.each([false, true])(
  "DEC534 mantém controles do entregador no menu único sob demanda, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const delivery = vi.fn((close: () => void) => (
      <>
        <p>Conferência da entrega</p>
        <button onClick={close}>Voltar ao pedido</button>
      </>
    ));
    render(
      <OrderSummaryCard
        compact
        operational
        counterSheet
        title="Pedido #001"
        protocol="#001"
        totalCents={1000}
        revealDetails
        heading={<OperationalOrderHeading name="Cliente" />}
        orderItems={<p>Itens do pedido</p>}
        actions={
          <OrderActionsMenu
            scope={scope}
            order={order}
            deliveryControl={delivery}
          />
        }
      />,
    );
    expect(delivery).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    fireEvent.click(screen.getByRole("button", { name: /^Entregador$/ }));
    const dialog = screen.getByRole("dialog", { name: "Entregador" });
    expect(within(dialog).getByText("Conferência da entrega")).toBeTruthy();
    expect(delivery).toHaveBeenCalled();
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Voltar ao pedido" }),
    );
    expect(screen.queryByRole("dialog", { name: "Entregador" })).toBeNull();
    expect(
      screen.getByRole("button", { name: /^Recolher pedido/ }),
    ).toBeTruthy();
    document.documentElement.classList.remove("dark");
  },
);
const changesBase = {
  number: "#000001",
  customer: "Cliente",
  totalCents: 2300,
  deliveryCents: 300,
  discountCents: 0,
  fingerprint: "changes-original",
  cancelled: false,
  canAuthorize: false,
  canSaveDirect: false,
  canResumeDraft: false,
  financeAvailable: false,
  fulfillmentOptions: null as { current: "delivery" | "pickup" } | null,
  changes: [],
  items: [
    {
      key: "pizza",
      name: "Pizza",
      quantity: 1,
      unitCents: 1500,
      note: "Sem cebola",
    },
    { key: "bebida", name: "Bebida", quantity: 1, unitCents: 500, note: "" },
  ],
};
const availabilityBase = {
  isDelivery: false,
  canManageReturns: true,
  blockedCode: null as string | null,
  returnStages: [] as Array<{ value: "preparing" | "ready"; label: string; suggested: boolean }>,
  preparationOnly: false,
  items: undefined as
    | undefined
    | Array<{
        key: string;
        name: string;
        sector: "cozinha" | "atendimento";
        canReturn: boolean;
        returnTargets?: Array<{
          value: "cozinha" | "atendimento" | "separacao";
          label: string;
        }>;
        targets: Array<{
          value: "cozinha" | "atendimento" | "separacao";
          label: string;
          requiresStation: boolean;
        }>;
      }>,
  stage: "Pronto para expedição",
  canApply: true,
  fingerprint: "return-original",
  targets: [
    { value: "cozinha", label: "Preparo na cozinha" },
    { value: "separacao", label: "Separação e conferência" },
  ],
};
const fact = {
  at: 1791324000000,
  actor: { name: "Gerente teste", role: "gerente", operatorId: "001" },
};
function event(id: string, reason: string) {
  return {
    id,
    sourceStage: "Expedição",
    label: "Preparo na cozinha",
    reason,
    fact,
  };
}
let availability: typeof availabilityBase & {
  commercialOrder?: typeof order | null;
} = availabilityBase;
let changes = changesBase;
it("DEC469 encaminha Adicionar de um rascunho ao carrinho, sem editor comercial", () => {
  changes = { ...changesBase, canResumeDraft: true, items: [] };
  render(
    <OrderActionsMenu
      scope={scope}
      order={{ kind: "presencial", pedidoId: "draft" as never }}
      placement="primary"
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Adicionar itens" }));
  expect(screen.getByText("Retomada do rascunho")).toBeTruthy();
  expect(screen.queryByText("Produtos disponíveis")).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
});

it.each(["atendimento", "caixa", "delivery"] as const)(
  "DEC501 menu %s oferece seleção de item ativo após Editar pedido",
  (mode) => {
    changes = {
      ...changesBase,
      canRemoveItems: true,
      canCancelDirect: true,
    } as typeof changes;
    render(<OrderActionsMenu scope={{ ...scope, mode }} order={order} />);
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    const edit = screen.getByRole("button", { name: "Editar pedido" });
    const remove = screen.getByRole("button", { name: "Remover item" });
    expect(
      edit.compareDocumentPosition(remove) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(remove.querySelector("svg")).toBeTruthy();
    fireEvent.click(remove);
    expect(screen.getByRole("dialog", { name: "Remover item" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Selecionar Pizza para remoção" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  },
);

it.each([
  "permission",
  "draft",
  "cancelled",
  "empty",
  "readonly",
  "lastWithoutCancellation",
])("DEC501 não oferece atalho indisponível: %s", (kind) => {
  changes = {
    ...changesBase,
    canRemoveItems: kind !== "permission",
    canCancelDirect: kind !== "lastWithoutCancellation",
    canResumeDraft: kind === "draft",
    cancelled: kind === "cancelled",
    items:
      kind === "empty"
        ? []
        : kind === "lastWithoutCancellation"
          ? [changesBase.items[0]]
          : changesBase.items,
  } as typeof changes;
  render(
    <OrderActionsMenu
      scope={scope}
      order={order}
      readOnly={kind === "readonly"}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
  expandMenuActionGroups();
  expect(screen.queryByRole("button", { name: "Remover item" })).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC469 não escolhe o editor antes de carregar a classificação do pedido", () => {
  transport.read.mockReturnValue(undefined);
  render(
    <OrderActionsMenu
      scope={scope}
      order={{ kind: "presencial", pedidoId: "draft" as never }}
      placement="section"
    />,
  );
  const add = screen.getByRole("button", { name: "Adicionar produto" });
  expect(add.hasAttribute("disabled")).toBe(false);
  expect(transport.read).not.toHaveBeenCalled();
  fireEvent.click(add);
  expect(transport.read).toHaveBeenCalledWith(
    "operations/changes:detail",
    expect.objectContaining({
      order: { kind: "presencial", pedidoId: "draft" },
    }),
  );
  expect(screen.getByText("Carregando...")).toBeTruthy();
  expect(screen.queryByText("Retomada do rascunho")).toBeNull();
  expect(screen.queryByText("Produtos disponíveis")).toBeNull();
});
let historyPages: Record<string, unknown>;
let printData: unknown = [];
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.mobile = false;
  transport.ownCancellation = false;
  transport.customers = [];
  availability = {
    ...availabilityBase,
    targets: [...availabilityBase.targets],
  };
  changes = { ...changesBase, items: [...changesBase.items] };
  historyPages = { first: { page: [], isDone: true, continueCursor: "" } };
  printData = [];
  transport.read.mockImplementation(
    (name: string, args: { paginationOpts?: { cursor: string | null } }) => {
      if (name === "operations/returns:availability") return availability;
      if (name === "operations/preparationReturns:availability")
        return { canApply: false, items: [], fingerprint: "none" };
      if (name === "operations/changes:detail") return changes;
      if (name === "operations/returns:history")
        return historyPages[args.paginationOpts?.cursor ?? "first"];
      if (name === "catalog/list:listProducts") return [];
      if (name === "operations/orderPrints:history") return printData;
      return undefined;
    },
  );
  transport.write.mockResolvedValue({
    id: "return-event",
    version: 1,
    state: "pending",
  });
});
afterEach(() => {
  cleanup();
  localStorage.removeItem("alvorada_order_queue_view");
  document.documentElement.classList.remove("dark");
});
it.each([true, false])(
  "DEC529 Alterar entrega no menu preserva permissão: %s",
  (authorized) => {
    changes = {
      ...changesBase,
      canChangeFulfillment: authorized,
      fulfillmentOptions: {
        current: "delivery",
        eligible: true,
        addressId: null,
        addresses: [],
        contextVersion: 1,
      },
    } as typeof changes;
    render(
      <OrderSummaryCard
        title="Cliente"
        operational
        compact
        queueLayout="grid"
        protocol="000529"
        heading={<OperationalOrderHeading name="Cliente" />}
        facts={{
          itemSummary: "Pizza",
          basketNumbers: [],
          deliveryAddress: {
            logradouro: "Rua teste",
            numero: "10",
            bairro: "Centro",
          },
        }}
        actions={<OrderActionsMenu scope={scope} order={order} />}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    const action = screen.queryByRole("button", { name: "Alterar entrega" });
    if (!authorized) {
      expect(action).toBeNull();
      return;
    }
    expect(action).toBeTruthy();
    fireEvent.click(action!);
    expect(
      screen.getByRole("dialog", { name: "Alterar entrega" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  },
);

const serviceNow526 = 1000000;
const serviceSummary526 = {
  serverNow: serviceNow526,
  pending: 2,
  ready: 0,
  served: 0,
  newRequests: 0,
  warningMinutes: 2,
  timers: [
    {
      key: "pizza",
      stage: "preparing" as const,
      quantity: 2,
      startedAt: 400000,
      dueAt: serviceNow526 - 90000,
    },
  ],
};
function serviceReads526(summary: ServiceSummary = serviceSummary526, estimate = true) {
  const previous = transport.read.getMockImplementation()!;
  transport.read.mockImplementation((name: string, args: unknown) => {
    if (name === "operations/dineIn:clock") return serviceNow526;
    if (name === "operations/dineIn:summary") return summary;
    if (name === "operations/orderJourney:detail")
      return {
        channel: "delivery", origin: "Cardápio", number: "#000018", customer: "Consumidor final",
        table: null, financial: "A receber", state: "active", entryAt: serviceNow526 - 240_000,
        endAt: null, now: serviceNow526, canReview: false,
        estimate: estimate ? { earliestAt: serviceNow526 + 60_000, latestAt: serviceNow526 + 660_000 } : null,
        itemNames: ["Pizza M – Tradicional / Moda Alvorada"], steps: [],
      };
    if (name === "operations/dineIn:detail")
      return {
        number: "#000018",
        customer: "Consumidor final",
        entryAt: serviceNow526 - 240_000,
        estimate: estimate ? { earliestAt: serviceNow526 + 60_000, latestAt: serviceNow526 + 660_000 } : null,
        summary,
        pending: [],
        items: [
          {
            key: "pizza",
            name: "Pizza M – Tradicional / Moda Alvorada",
            quantity: 2,
            stage: "preparing",
            saleUnit: "unidade",
            consumption: null,
            servedQuantity: 0,
            startedAt: 400000,
            dueAt: serviceNow526 - 90000,
          },
        ],
      };
    return previous(name, args);
  });
}
it("DEC526 confia na ausência de andamento da ficha e não abre uma segunda consulta", () => {
  render(
    <OrderSummaryCard
      operational
      compact
      orderIdentity="catalog:order"
      title="Pedido #000018"
      heading={<span>Consumidor final</span>}
      actions={<OrderActionsMenu scope={scope} order={order} />}
    />,
  );
  expect(
    transport.read.mock.calls.some(([name]) =>
      name.startsWith("operations/dineIn:"),
    ),
  ).toBe(false);
  expect(transport.write).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Ações do pedido" })).toBeTruthy();
});

it.each([false, true])(
  "DEC-ERP-720 abre Andamento pela Entrada com Pedido aberto ou recolhido; mobile=%s",
  (mobile) => {
    transport.mobile = mobile;
    serviceReads526();
    render(<OrderActionsMenu scope={scope} order={order} />);
    const initial = openActions(false);
    expect(within(initial).getByRole("button", { name: "Pedido e atendimento", expanded: false })).toBeTruthy();
    expect(within(initial).getByRole("button", { name: "Outras ações", expanded: false })).toBeTruthy();
    expandMenuActionGroups(initial);
    const menu = () => within(screen.getByRole("dialog", { name: "Ações do pedido" }));
    const toggle = () => menu().getByRole("button", { name: "Pedido e atendimento" });
    const entry = () => menu().getByRole("button", { name: /^Ver andamento do pedido.*Entrada \d{2}:\d{2} · há 4 min/ });
    for (const expanded of [true, false]) {
      expect(toggle().getAttribute("aria-expanded")).toBe(String(expanded));
      expect(within(entry()).getByText(/Previsão de entrega/)).toBeTruthy();
      expect(toggle().contains(entry())).toBe(false);
      fireEvent.click(entry());
      expect(screen.queryByRole("dialog", { name: "Ações do pedido" })).toBeNull();
      const detail = within(screen.getByRole("dialog", { name: "Jornada 360º" }));
      expect(detail.getByText(/^Entrada \d{2}:\d{2}/)).toBeTruthy();
      expect(detail.getByText(/^Total/)).toBeTruthy();
      expect(detail.getByText(/Previsão de entrega/)).toBeTruthy();
      expect(detail.getByText("Pizza M – Tradicional / Moda Alvorada")).toBeTruthy();
      fireEvent.click(detail.getByRole("button", { name: "Voltar às ações do pedido" }));
      expect(toggle().getAttribute("aria-expanded")).toBe(String(expanded));
      expect(screen.queryByRole("dialog", { name: "Jornada 360º" })).toBeNull();
      if (expanded) fireEvent.click(toggle());
      expect(toggle().getAttribute("aria-expanded")).toBe("false");
      expect(screen.queryByRole("dialog", { name: "Jornada 360º" })).toBeNull();
    }
    expect(transport.write).not.toHaveBeenCalled();
  },
);
it("DEC-CATALOGO-710 mostra entrada em Recebidos sem prazo e omite o retorno sem destino", () => {
  transport.mobile = true;
  availability = { ...availability, isDelivery: true, stage: "Recebidos", canApply: false, returnStages: [] };
  const submittedAt = serviceNow526 - 240_000;
  const summary = {
    ...serviceSummary526,
    timers: [{ ...serviceSummary526.timers[0], stage: "requested" as const, startedAt: submittedAt, dueAt: null }],
  };
  serviceReads526(summary, false);
  render(
    <ReceivedQueueClock active mobileSummary>
      <ReceptionQueuePresentation enabled>
        <ReceivedDeliveryScope.Provider value={{ scope, byOrder: new Map() }}>
          <OrderSummaryCard
            operational
            counterSheet
            compact
            protocol="000008"
            orderIdentity="catalog:order"
            title="Pedido #000008"
            heading={<OperationalOrderHeading name="Cliente" />}
            footerAction={<button>Enviar para preparo</button>}
            facts={{ submittedAt, itemSummary: "Pizza", basketNumbers: [],
              deliveryAddress: { logradouro: "Rua teste", numero: "1", bairro: "Centro" } }}
            serviceSummary={summary}
            actions={<OrderActionsMenu scope={scope} order={order} />}
          />
        </ReceivedDeliveryScope.Provider>
      </ReceptionQueuePresentation>
    </ReceivedQueueClock>,
  );
  const menu = within(openActions());
  expect(menu.getByText("Origem · Cardápio").classList.contains("rounded-full")).toBe(true);
  expect(menu.getByText(/Entrada \d{2}:\d{2} · há 4 min/)).toBeTruthy();
  expect(menu.queryByText("Prazo não configurado")).toBeNull();
  expect(menu.queryByText(/Previsão de entrega/)).toBeNull();
  expect(menu.queryByRole("button", { name: "Retornar etapa" })).toBeNull();
});

it("DEC-ERP-720 mantém o relógio da ficha e a linha Entrada como acessos ao mesmo Andamento", () => {
  serviceReads526();
  render(
    <OrderSummaryCard
      operational protocol="000008" orderIdentity="catalog:order" title="Pedido #000008"
      heading={<OperationalOrderHeading name="Cliente" />}
      facts={{ submittedAt: serviceNow526 - 240_000, itemSummary: "Pizza", basketNumbers: [] }}
      serviceSummary={serviceSummary526}
      actions={<OrderActionsMenu scope={scope} order={order} />}
    />,
  );
  const timing = screen.getByRole("button", { name: /^Ver andamento do pedido:/ });
  expect(timing.closest("[data-order-card-timing-host]")).toBeTruthy();
  fireEvent.click(timing);
  const detail = within(screen.getByRole("dialog", { name: "Jornada 360º" }));
  expect(detail.queryByRole("button", { name: "Voltar às ações do pedido" })).toBeNull();
  fireEvent.click(detail.getByRole("button", { name: /Fechar/ }));
  transport.read.mockClear();
  const menu = within(openActions());
  expect(menu.getAllByRole("button", { name: /^Ver andamento do pedido.*Entrada/ })).toHaveLength(1);
  expect(transport.read.mock.calls.some(([name]) => name === "operations/dineIn:detail")).toBe(false);
});

it.each(["hidden", "enabled", "disabled", "can-receive"] as const)(
  "DEC-CATALOGO-710 só oculta ações duplicadas e disponíveis na ficha (%s)",
  (state) => {
    const financeScope = { ...scope, mode: "atendimento" as const };
    changes = {
      ...changesBase,
      deliveryRevisionWindow: "received",
      canChangeFulfillment: true,
      fulfillmentOptions: { current: "delivery", eligible: true, addressId: null, addresses: [], contextVersion: 1 },
    } as typeof changes;
    const previous = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) =>
      name === getFunctionName(orderPaymentDetailRef)
        ? { canEdit: state !== "disabled", canReceive: state === "can-receive" }
        : previous(name, args),
    );
    render(
      <OrderSummaryCard
        operational counterSheet compact revealDetails protocol="000008" title="Pedido #000008"
        facts={{ itemSummary: "Pizza", basketNumbers: [],
          deliveryPayment: { totalCents: 1500, receivedCents: 0, balanceCents: 1500, status: "pending",
            received: [], remaining: [], tenderCents: null, changeCents: null, exactCash: false } }}
        paymentControl={<span>Controle de pagamento</span>}
        orderItems={state === "hidden" ? null : <>
          <OrderActionsMenu scope={scope} order={order} placement="primary" deliveryRevision disabled={state === "disabled"} />
          <DeliveryCardPaymentEditor scope={financeScope} order={order} number="000008" />
          <OrderFulfillmentControl scope={financeScope} order={order} />
        </>}
        actions={<OrderActionsMenu scope={scope} order={order} hideEditAction />}
      />,
    );
    if (state === "enabled") {
      expect(screen.getByRole("button", { name: "Editar pedido" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Editar pagamento" })).toBeTruthy();
      expect(screen.getByRole("button", { name: "Alterar entrega" })).toBeTruthy();
    }
    const menu = within(openActions());
    expect(Boolean(menu.queryByRole("button", { name: "Editar pedido" }))).toBe(state === "hidden" || state === "disabled");
    expect(Boolean(menu.queryByRole("button", { name: "Pagamento" }))).toBe(state !== "enabled");
    expect(Boolean(menu.queryByRole("button", { name: "Alterar entrega" }))).toBe(state === "hidden");
    expect(transport.write).not.toHaveBeenCalled();
  },
);
it("DEC526 ficha recolhida e expandida usa só o menu, sem indicador separado nem novo resumo duplicado", () => {
  serviceReads526();
  const ui = render(
    <OrderSummaryCard
      operational
      counterSheet
      compact
      protocol="000018"
      orderIdentity="catalog:order"
      title="Pedido #000018"
      attendant={{ id: "001", name: "Ruth" }}
      serviceSummary={serviceSummary526}
      heading={
        <OperationalOrderHeading
          name="Consumidor final"
          timestamp={new Date().toISOString()}
        />
      }
      orderItems={<p>Item preservado</p>}
      actions={<OrderActionsMenu scope={scope} order={order} />}
    />,
  );
  expect(screen.queryByRole("button", { name: /^Ver andamento:/ })).toBeNull();
  expect(
    ui.container.querySelectorAll("[data-service-menu-control]"),
  ).toHaveLength(1);
  expect(
    transport.read.mock.calls.some(
      ([name]) => name === "operations/dineIn:summary",
    ),
  ).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
  expect(screen.getByText("Item preservado")).toBeTruthy();
  expect(
    ui.container.querySelectorAll("[data-service-menu-control]"),
  ).toHaveLength(1);
  expect(transport.write).not.toHaveBeenCalled();
});

it.each([false, true])(
  "DEC486 Histórico preserva versões de pedido cancelado sem ações comerciais; noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const previousRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) =>
      name === "venda/presencial:detail"
        ? {
            itens: [
              {
                id: "previous",
                nome: "Misto Quente",
                quantidade: 1,
                preco: 9,
                subtotal: 9,
                status: "cancelado",
                observacao: "Versão anterior preservada",
              },
            ],
          }
        : previousRead(name, args),
    );
    render(
      <OperatorContext.Provider
        value={{
          credential: scope.credential,
          ready: true,
          operator: {
            operatorId: "owner",
            name: "Gerente",
            role: "gerente",
            units: ["matriz"],
          },
          login: () => {},
          logout: async () => {},
        }}
      >
        <OrderSummaryCard
          operational
          counterSheet
          revealDetails
          title="Pedido cancelado"
          actions={
            <OrderActionsMenu
              scope={scope}
              order={{ kind: "presencial", pedidoId: "order" as never }}
              readOnly
              commercialActions={false}
            />
          }
        />
      </OperatorContext.Provider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    const dialog = screen.getByRole("dialog", { name: "Histórico do pedido" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Itens cancelados" }),
    );
    expect(within(dialog).getByText("Versão anterior preservada")).toBeTruthy();
    expect(
      (
        within(dialog).getByRole("button", {
          name: "Editar Misto Quente",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  },
);

it("DEC483 não consulta retorno nem monta menu integrado fora da unidade elegível", () => {
  render(
    <OperatorContext.Provider
      value={{ operator: { role: "gerente" } } as never}
    >
      <OrderSummaryCard
        operational
        title="Pedido da filial"
        actions={
          <OrderActionsMenu
            scope={{ ...scope, unit: "filial" }}
            order={order}
          />
        }
      />
    </OperatorContext.Provider>,
  );
  expect(transport.read).not.toHaveBeenCalled();
  expect(screen.queryByRole("button", { name: "Ações do pedido" })).toBeNull();
});
it.each([false, true])(
  "DEC473 oferece pagamento no menu único, somente consulta nos encerrados=%s",
  (readOnly) => {
    function PaymentProbe() {
      const card = useOrderCardControls();
      return card?.counterPaymentOpen ? (
        <p>Tela financeira contextual</p>
      ) : null;
    }
    render(
      <OrderSummaryCard
        operational
        counterSheet
        revealDetails
        title="Pedido #24"
        paymentControl={<PaymentProbe />}
        actions={
          <OrderActionsMenu
            scope={scope}
            order={order}
            readOnly={readOnly}
            commercialActions={!readOnly}
          />
        }
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    expect(screen.getAllByRole("button", { name: "Pagamento" })).toHaveLength(
      1,
    );
    if (readOnly) {
      expect(
        screen.queryByRole("button", { name: "Editar pedido" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Solicitar cancelamento" }),
      ).toBeNull();
    }
    fireEvent.click(screen.getByRole("button", { name: "Pagamento" }));
    expect(screen.getByText("Tela financeira contextual")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  },
);
it("DEC472 usa menu único, inclusão contextual e histórico único no Balcão", () => {
  render(
    <OrderSummaryCard
      operational
      counterSheet
      revealDetails
      title="Pedido #000024"
      protocol="000024"
      totalCents={2300}
      accountHistory={<p>Histórico factual do pedido</p>}
      orderItems={<p>Itens já visíveis</p>}
      actions={<OrderActionsMenu scope={scope} order={order} />}
    />,
  );
  expect(screen.getByText("Itens já visíveis")).toBeTruthy();
  expect(
    screen.getAllByRole("button", { name: "Adicionar itens" }),
  ).toHaveLength(1);
  expect(screen.getAllByRole("button", { name: "Histórico" })).toHaveLength(1);
  const history = screen.getByRole("button", { name: "Histórico" });
  expect(history.closest("[data-order-history-divider]")).toBeTruthy();
  expect(history.className).not.toContain("border-t");
  expect(
    screen.queryByRole("button", { name: "Correções e trocas" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
  expandMenuActionGroups();
  expect(screen.getByRole("button", { name: "Editar pedido" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Pedir correção" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Ver histórico" })).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Solicitar cancelamento" }),
  );
  expect(screen.getByLabelText("Motivo do cancelamento")).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});

it.each(["counter", "table", "reception", "commercial"])(
  "DEC502 %s oferece uma inclusão na linha principal, sem duplicar no menu",
  (kind) => {
    const card = (
      <OrderSummaryCard
        operational
        counterSheet={kind === "counter"}
        revealDetails
        title="Pedido #502"
        totalCents={2300}
        footerAction={<button>Confirmar pedido</button>}
        actions={<OrderActionsMenu scope={scope} order={order} />}
      />
    );
    render(
      kind === "table" ? (
        <TableQueuePresentation enabled>{card}</TableQueuePresentation>
      ) : kind === "reception" ? (
        <ReceptionQueuePresentation enabled>{card}</ReceptionQueuePresentation>
      ) : (
        card
      ),
    );
    const add = screen.getByRole("button", { name: "Adicionar itens" });
    expect(add.closest("[data-order-card-action-row]")).toBe(
      screen
        .getByRole("button", { name: "Confirmar pedido" })
        .closest("[data-order-card-action-row]"),
    );
    expect(
      screen.getAllByRole("button", { name: "Adicionar itens" }),
    ).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    expect(
      screen.queryByRole("button", { name: "Adicionar produto" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  },
);
it("DEC472 tocar um item abre somente seus campos preenchidos sem alterar os demais", () => {
  function ItemEntry() {
    const card = useOrderCardControls();
    return (
      <button onClick={() => card?.editItem("bebida")}>
        Editar bebida da ficha
      </button>
    );
  }
  render(
    <OrderSummaryCard
      operational
      counterSheet
      revealDetails
      title="Pedido #24"
      orderItems={<ItemEntry />}
      actions={<OrderActionsMenu scope={scope} order={order} />}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Editar bebida da ficha" }),
  );
  expect(screen.getByRole("dialog", { name: "Bebida" })).toBeTruthy();
  expect(screen.queryByRole("dialog", { name: "Pizza" })).toBeNull();
  expect(
    screen.getAllByRole("button", { name: "Adicionar itens" }),
  ).toHaveLength(1);
  expect(screen.getAllByRole("button", { name: "Histórico" })).toHaveLength(1);
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC475 preserva impressão histórica no menu único sem novas edições", () => {
  render(
    <OrderSummaryCard
      operational
      counterSheet
      revealDetails
      title="Pedido histórico"
      secondaryTools={<button>Imprimir pedido histórico</button>}
      actions={
        <OrderActionsMenu
          scope={scope}
          order={order}
          readOnly
          commercialActions={false}
        />
      }
    />,
  );
  expect(
    screen.queryByRole("button", { name: "Imprimir pedido histórico" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
  expandMenuActionGroups();
  expect(
    screen.getAllByRole("button", { name: "Imprimir pedido histórico" }),
  ).toHaveLength(1);
  expect(screen.queryByRole("button", { name: "Editar pedido" })).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC472 ficha encerrada conserva o histórico sem menu vazio nem novas edições", () => {
  render(
    <OrderSummaryCard
      operational
      counterSheet
      revealDetails
      title="Pedido encerrado"
      orderItems={<p>Itens históricos</p>}
      accountHistory={<p>Autoria preservada</p>}
      actions={
        <OrderActionsMenu
          scope={scope}
          order={order}
          readOnly
          commercialActions={false}
        />
      }
    />,
  );
  expect(screen.queryByRole("button", { name: "Ações do pedido" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Adicionar itens" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
  expect(screen.getByText("Autoria preservada")).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});

function card() {
  transport.mobile = true;
  return render(
    <OrderSummaryCard
      compact
      operational
      title="Pedido #000001"
      protocol="000001"
      heading={<OperationalOrderHeading name="Cliente" />}
      actions={<OrderActionsMenu scope={scope} order={order} hideEditAction />}
      sections={
        <InlineOrderSection title="Histórico do pedido">
          <p>Histórico existente</p>
        </InlineOrderSection>
      }
    />,
  );
}
it("DEC442 menu vertical de Servidos conserva impressão histórico e solicitação autorizada", () => {
  transport.mobile = true;
  render(
    <TableQueuePresentation enabled>
      <OrderSummaryCard
        compact
        operational
        title="Pedido #000001"
        protocol="000001"
        secondaryTools={<button>Imprimir ficha da cozinha</button>}
        actions={
          <OrderActionsMenu scope={scope} order={order} hideEditAction />
        }
      />
    </TableQueuePresentation>,
  );
  expect(
    screen.queryByRole("button", { name: "Imprimir ficha da cozinha" }),
  ).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Solicitar cancelamento" }),
  ).toBeNull();
  const trigger = screen.getByRole("button", { name: "Ações do pedido" });
  expect(trigger.querySelector(".lucide-ellipsis-vertical")).toBeTruthy();
  fireEvent.click(trigger);
  expandMenuActionGroups();
  expect(
    screen.getByRole("button", { name: "Imprimir ficha da cozinha" }),
  ).toBeTruthy();
  expect(screen.getByRole("button", { name: "Ver histórico" })).toBeTruthy();
  expect(
    screen.getByRole("button", { name: "Solicitar cancelamento" }),
  ).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Cancelar pedido" })).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
});

describe("DEC394: destinos sem prioridade silenciosa", () => {
  it.each([false, true])(
    "mantém item em preparo e itens prontos separados, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      const previousRead = transport.read.getMockImplementation()!;
      transport.read.mockImplementation((name, args) =>
        name === "operations/preparationReturns:availability"
          ? {
              canApply: true,
              fingerprint: "preparation-current",
              items: [
                {
                  key: "pizza",
                  name: "Pizza",
                  sector: "cozinha",
                  state: "in_progress",
                  version: 1,
                },
              ],
            }
          : previousRead(name, args),
      );
      render(
        <OperatorContext.Provider
          value={{ operator: { role: "gerente" } } as never}
        >
          <OrderSummaryCard
            compact
            operational
            title="Pedido"
            actions={<OrderActionsMenu scope={scope} order={order} />}
          />
        </OperatorContext.Provider>,
      );
      openReturn();
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      expect(screen.getByRole("button", { name: "Pizza" })).toBeTruthy();
      expect(
        screen.getByRole("button", { name: "Retornar itens prontos" }),
      ).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Pizza" }));
      expect(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Manter" }));
      expect(transport.write).not.toHaveBeenCalled();
      openReturn();
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Retornar itens prontos" }),
      );
      expect(
        screen
          .getByRole("button", { name: "Preparo na cozinha" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      expect(
        (
          screen.getByRole("button", {
            name: "Retornar",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      fireEvent.change(screen.getByLabelText("Motivo"), {
        target: { value: "Conferir temperatura" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
      await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
      expect(transport.write).toHaveBeenCalledWith(
        "operations/returns:apply",
        expect.objectContaining({
          target: "cozinha",
          reason: "Conferir temperatura",
          expectedFingerprint: "return-original",
        }),
      );
    },
  );
  it("retira opções revogadas com seletor aberto, sem executar retorno", () => {
    let authorized = true;
    const previousRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) =>
      name === "operations/preparationReturns:availability"
        ? {
            canApply: authorized,
            fingerprint: "current",
            items: [
              {
                key: "pizza",
                name: "Pizza",
                sector: "cozinha",
                state: "in_progress",
                version: 1,
              },
            ],
          }
        : previousRead(name, args),
    );
    const element = () => (
      <OperatorContext.Provider
        value={{ operator: { role: "gerente" } } as never}
      >
        <OrderSummaryCard
          compact
          operational
          title="Pedido"
          actions={<OrderActionsMenu scope={scope} order={order} />}
        />
      </OperatorContext.Provider>
    );
    const mounted = render(element());
    openReturn();
    expect(
      screen.getByRole("button", { name: "Preparo na cozinha" }),
    ).toBeTruthy();
    authorized = false;
    availability = { ...availability, canApply: false, targets: [] };
    mounted.rerender(element());
    expect(
      (
        screen.getByRole("button", {
          name: "Preparo na cozinha",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole("button", { name: "Conferência" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-375 — retorno compacto com confirmação", () => {
  it.each(["grid", "list"] as const)(
    "DEC483: retorno acessível pelo menu em %s sem abrir os detalhes",
    (layout) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      transport.mobile = true;
      availability = { ...availability, canApply: false, targets: [] };
      const previousRead = transport.read.getMockImplementation()!;
      transport.read.mockImplementation((name, args) =>
        name === "operations/preparationReturns:availability"
          ? {
              canApply: true,
              fingerprint: "current",
              items: [
                {
                  key: "pizza",
                  name: "Pizza",
                  sector: "cozinha",
                  state: "in_progress",
                  version: 1,
                },
              ],
            }
          : previousRead(name, args),
      );
      const shown = render(
        <OperatorContext.Provider
          value={{ operator: { role: "gerente" } } as never}
        >
          <OrderSummaryCard
            compact
            operational
            title="Pedido"
            actions={<OrderActionsMenu scope={scope} order={order} />}
          />
        </OperatorContext.Provider>,
      );
      expect(
        screen.queryByRole("button", { name: "Retornar etapa" }),
      ).toBeNull();
      expect(
        shown.container.querySelectorAll("[data-order-card-navigation] button")
          .length,
      ).toBe(layout === "grid" ? 1 : 0);
      if (layout === "grid")
        expect(
          screen
            .getByRole("button", { name: /Expandir pedido/ })
            .getAttribute("aria-expanded"),
        ).toBe("false");
      openReturn();
      expect(
        screen.getByRole("dialog", { name: "Retornar o preparo de Pizza?" }),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      expect(
        screen.getByRole("dialog", { name: "Retornar o preparo de Pizza?" }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Manter" }));
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC394: preparo em andamento não oculta o retorno para Conferência", () => {
    const previousRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) =>
      name === "operations/preparationReturns:availability"
        ? {
            canApply: true,
            fingerprint: "current",
            items: [
              {
                key: "pizza",
                name: "Pizza",
                sector: "cozinha",
                state: "in_progress",
                version: 1,
              },
            ],
          }
        : previousRead(name, args),
    );
    render(
      <OperatorContext.Provider
        value={{ operator: { role: "gerente" } } as never}
      >
        <OrderSummaryCard
          compact
          operational
          title="Pedido"
          actions={<OrderActionsMenu scope={scope} order={order} />}
        />
      </OperatorContext.Provider>,
    );
    expect(screen.queryByRole("button", { name: "Retornar etapa" })).toBeNull();
    openReturn();
    expect(
      screen.getByRole("dialog", { name: "Setor de destino" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Preparo na cozinha" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Conferência" }));
    expect(
      screen.getByRole("dialog", { name: "Retornar #000001?" }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("button", { name: "Conferência" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each(
    (["grid", "list"] as const).flatMap((layout) =>
      [false, true].flatMap((night) =>
        [false, true].map((fullWidth) => [layout, night, fullWidth] as const),
      ),
    ),
  )(
    "DEC483 menu único e confirmação factual em %s, noite=%s, CTA inteiro=%s",
    (layout, night, fullWidth) => {
      transport.mobile = true;
      document.documentElement.classList.toggle("dark", night);
      localStorage.setItem("alvorada_order_queue_view", layout);
      render(
        <OrderSummaryCard
          compact
          operational
          protocol="000001"
          title="Pedido #000001"
          heading={<OperationalOrderHeading name="Cliente" />}
          footerActionFullWidth={fullWidth}
          footerAction={<button>Continuar teste</button>}
          actions={
            <OrderActionsMenu scope={scope} order={order} hideEditAction />
          }
        />,
      );
      expect(
        screen.queryByRole("button", { name: "Retornar etapa" }),
      ).toBeNull();
      expect(
        screen.getAllByRole("button", { name: /^Ações do pedido/ }),
      ).toHaveLength(1);
      if (layout === "grid")
        fireEvent.click(
          screen.getByRole("button", { name: /Expandir pedido/ }),
        );
      expect(
        document.querySelectorAll(
          "[data-order-card-navigation] .lucide-undo-2",
        ),
      ).toHaveLength(0);
      openReturn();
      expect(
        screen.getByRole("dialog", { name: "Retornar #000001?" }),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      expect(
        screen.getByRole("dialog", {
          name: "Retornar #000001?",
        }),
      ).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Manter" }));
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each(["grid", "list"] as const)(
    "DEC483 revogação retira a entrada do menu e não cria retorno em %s",
    (layout) => {
      transport.mobile = true;
      localStorage.setItem("alvorada_order_queue_view", layout);
      const element = () => (
        <OrderSummaryCard
          compact
          operational
          protocol="000001"
          title="Pedido"
          actions={
            <OrderActionsMenu scope={scope} order={order} hideEditAction />
          }
        />
      );
      const view = render(element());
      openActions();
      expect(
        screen.getByRole("button", { name: /^Retornar para/ }),
      ).toBeTruthy();
      availability = { ...availability, canApply: false };
      view.rerender(element());
      expect(
        screen.queryByRole("button", { name: /^Retornar para/ }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each([false, true])(
    "só confirma retorno em verde após gravar uma vez, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      let resolve!: (value: unknown) => void;
      transport.write.mockImplementationOnce(
        () =>
          new Promise((done) => {
            resolve = done;
          }),
      );
      card();
      openReturn();
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      fireEvent.change(screen.getByLabelText("Motivo"), {
        target: { value: "Revisar temperatura" },
      });
      const submit = screen.getByRole("button", { name: "Retornar" });
      fireEvent.click(submit);
      fireEvent.click(submit);
      expect(transport.write).toHaveBeenCalledTimes(1);
      expect(
        screen.queryByText("Pedido retornado para Preparo na cozinha."),
      ).toBeNull();
      await act(async () => resolve({ id: "return", version: 1 }));
      const notice = await screen.findByText(
        "Pedido retornado para Preparo na cozinha.",
      );
      expect(notice.closest('[role="status"]')?.className).toContain(
        "bg-emerald-50",
      );
      expect(notice.closest('[role="status"]')?.className).toContain(
        "dark:bg-emerald-950",
      );
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(transport.write.mock.calls[0][1]).toMatchObject({
        order,
        target: "cozinha",
        reason: "Revisar temperatura",
        expectedFingerprint: "return-original",
      });
    },
  );
});
describe("DEC-360 — cancelamento e funções integradas ao card", () => {
  it.each([false, true])(
    "cancelamento direto mantém confirmação e não executa ao tocar, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      card();
      expect(
        screen.getByRole("button", { name: "Ações do pedido" }),
      ).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Ver histórico" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: /Retornar para/ }),
      ).toBeNull();
      openActions();
      const cancellation = screen.getByRole("button", {
        name: "Solicitar cancelamento",
      });
      expect(cancellation.querySelector(".lucide-circle-x")).toBeTruthy();
      expect(cancellation.querySelector(".lucide-receipt")).toBeNull();
      expect(cancellation.querySelector(".lucide-ban")).toBeNull();
      fireEvent.click(cancellation);
      expect(
        screen.getByRole("dialog", { name: "Solicitar cancelamento" }),
      ).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "Fechar painel",
        }),
      );
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(
        screen.getByRole("button", { name: /Expandir pedido/ }),
      ).toBeTruthy();
    },
  );
  it("usa Cancelar pedido para o próprio responsável autorizado", () => {
    transport.ownCancellation = true;
    card();
    openActions();
    expect(
      screen.getByRole("button", { name: "Cancelar pedido" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Solicitar cancelamento" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("move retorno e seu histórico ao expansor existente sem consultas históricas antecipadas", () => {
    historyPages.first = {
      page: [event("return-360", "Voltou à conferência")],
      isDone: true,
      continueCursor: "",
    };
    card();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/returns:history",
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    openReturn();
    expect(screen.getByRole("dialog", { name: /Retornar/ })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Fechar painel",
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico do pedido" }),
    );
    expect(screen.getByText("Histórico existente")).toBeTruthy();
    expect(screen.getByText("Voltou à conferência")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Recolher pedido/ }));
    expect(screen.queryByText("Voltou à conferência")).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver histórico" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("mantém sinal de autorização pendente com resumo recolhido", () => {
    changes = { ...changesBase, changes: [{ state: "pending" } as never] };
    card();
    expect(
      screen.getByRole("button", {
        name: /Ações do pedido.*Autorização pendente/,
      }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    fireEvent.click(screen.getByRole("button", { name: /Recolher pedido/ }));
    expect(
      screen.getByRole("button", { name: /Autorização pendente/ }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
});
describe("DEC-342 — menu permanente com leituras lazy", () => {
  it("DEC-344 remove só edição repetida quando atalhos existem, mantendo cancelamento/histórico/retorno", () => {
    transport.mobile = true;
    render(<OrderActionsMenu scope={scope} order={order} hideEditAction />);
    expect([
      ...new Set(transport.read.mock.calls.map(([name]) => name)),
    ]).toEqual(["operations/dineIn:summary"]);
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    expect(screen.queryByRole("button", { name: "Editar pedido" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Solicitar cancelamento" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Ver histórico" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Retornar para outro setor" }),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-344 não retira edição do menu quando a função não monta atalhos comerciais", () => {
    transport.mobile = true;
    availability = { ...availabilityBase, commercialOrder: order };
    render(
      <OrderActionsMenu
        scope={{ ...scope, mode: "producao" }}
        order={order}
        hideEditAction
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    expect(screen.getByRole("button", { name: "Editar pedido" })).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-343: Ver histórico lê impressão factual com autor/hora sem emitir outra ficha", () => {
    transport.mobile = true;
    printData = [{ _id: "print-event", action: "print", fact }];
    render(<OrderActionsMenu scope={scope} order={order} />);
    expect([
      ...new Set(transport.read.mock.calls.map(([name]) => name)),
    ]).toEqual(["operations/dineIn:summary"]);
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/orderPrints:history",
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Ver histórico" }));
    expect(screen.getByText("Ficha de produção emitida")).toBeTruthy();
    expect(screen.getByText(/Gerente teste ·/)).toBeTruthy();
    expect(
      screen.getByText(
        new Intl.DateTimeFormat("pt-BR", {
          timeZone: "America/Porto_Velho",
          dateStyle: "short",
          timeStyle: "short",
        }).format(fact.at),
      ),
    ).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith(
      "operations/orderPrints:history",
      { credential: scope.credential, unit: scope.unit, order },
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-348: histórico do menu recolhe a edição sem esconder autoria, impressão ou retorno", () => {
    transport.mobile = true;
    printData = [{ _id: "print-event", action: "print", fact }];
    historyPages = {
      first: {
        page: [event("return-event", "Conferência registrada")],
        isDone: true,
        continueCursor: "",
      },
    };
    changes = {
      ...changes,
      changes: [
        {
          _id: "recorded-edit",
          version: 2,
          state: "approved",
          requested: fact,
          decided: {
            ...fact,
            at: fact.at + 60_000,
            actor: { ...fact.actor, name: "Autorizador registrado" },
          },
          decisionNote: "Conferido pelo autorizador",
          reason: "Motivo registrado na edição",
          previousTotalCents: 2300,
          totalCents: 2800,
          cancelAll: false,
          items: [
            { ...changes.items[0], note: "Observação da edição registrada" },
          ],
        },
      ] as never[],
    };
    mount();
    const actions = openActions();
    fireEvent.click(
      within(actions).getByRole("button", { name: "Ver histórico" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Histórico do pedido" });
    const history = within(dialog);
    const recordedEdit = within(
      history.getByText("Pedido atualizado").closest("article")!,
    );
    expect(recordedEdit.getByText("Autorizador registrado")).toBeTruthy();
    expect(history.getByText("Ficha de produção emitida")).toBeTruthy();
    expect(history.getByText("Conferência registrada")).toBeTruthy();
    expect(history.queryByText(/Observação da edição registrada/)).toBeNull();
    expect(history.queryByText(/Conferido pelo autorizador/)).toBeNull();
    const expand = history.getByRole("button", { name: "Pedido atualizado" });
    expect(recordedEdit.queryByText("Ver alteração")).toBeNull();
    expect(expand.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(expand);
    expect(
      history.getByText(/01 un\. Pizza.*Observação da edição registrada/),
    ).toBeTruthy();
    expect(
      history.getByText("Motivo: Motivo registrado na edição"),
    ).toBeTruthy();
    expect(
      history.getByText(/Autorizador registrado ·.*Conferido pelo autorizador/),
    ).toBeTruthy();
    expect(history.getByText("Ficha de produção emitida")).toBeTruthy();
    expect(history.getByText("Conferência registrada")).toBeTruthy();
    fireEvent.click(expand);
    expect(history.queryByText(/Observação da edição registrada/)).toBeNull();
    expect(history.getByText("Pedido atualizado")).toBeTruthy();
    fireEvent.click(history.getByRole("button", { name: "Fechar painel" }));
    expect(
      screen.queryByRole("dialog", { name: "Histórico do pedido" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each(["producao", "separacao"] as const)(
    "DEC-343: impressão no histórico também está disponível a leitor autorizado %s",
    (mode) => {
      transport.mobile = true;
      printData = [{ _id: "print-event", action: "print", fact }];
      render(
        <OrderActionsMenu
          scope={{ ...scope, mode }}
          order={order}
          commercialActions={false}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
      expandMenuActionGroups();
      fireEvent.click(screen.getByRole("button", { name: "Ver histórico" }));
      expect(screen.getByText("Ficha de produção emitida")).toBeTruthy();
      expect(transport.read).toHaveBeenCalledWith(
        "operations/orderPrints:history",
        { credential: scope.credential, unit: scope.unit, order },
      );
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC-343: sem referência comercial resolvida não inventa pedido nem lê impressão", () => {
    transport.mobile = true;
    availability = { ...availability, commercialOrder: null };
    render(
      <OrderActionsMenu
        scope={{ ...scope, mode: "producao" }}
        order={{ kind: "catalogWork", orderId: "work" as never }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    fireEvent.click(screen.getByRole("button", { name: "Ver histórico" }));
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/orderPrints:history",
      ),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-343: edição reutiliza menu só para cancelamento sem abrir outro editor ou enviar", () => {
    transport.mobile = true;
    const cancel = vi.fn();
    render(
      <OrderActionsMenu
        scope={scope}
        order={order}
        editing
        onCancelOrder={cancel}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    expect(screen.queryByRole("button", { name: "Editar pedido" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ver histórico" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Retornar para outro setor" }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar cancelamento" }),
    );
    expect(cancel).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("dialog", { name: "Solicitar cancelamento" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-343: ações são bloqueadas enquanto a ficha salva", () => {
    transport.mobile = true;
    render(
      <OrderActionsMenu
        scope={scope}
        order={order}
        editing
        disabled
        onCancelOrder={vi.fn()}
      />,
    );
    const menu = screen.getByRole("button", { name: "Ações do pedido" });
    expect((menu as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(menu);
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("não consulta detalhes no resumo e mantém a leitura depois de escolher edição", () => {
    transport.mobile = true;
    const ui = mount();
    expect(
      screen.getByRole("button", { name: "Ações do pedido" }),
    ).toBeTruthy();
    expect([
      ...new Set(transport.read.mock.calls.map(([name]) => name)),
    ]).toEqual(["operations/dineIn:summary"]);
    fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
    expandMenuActionGroups();
    expect(transport.read).toHaveBeenCalledWith(
      "operations/returns:availability",
      expect.objectContaining({
        credential: scope.credential,
        unit: "matriz",
        order,
      }),
    );
    expect(transport.read).toHaveBeenCalledWith(
      "operations/changes:detail",
      expect.objectContaining({
        credential: scope.credential,
        unit: "matriz",
        order,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
    expect(screen.getByRole("dialog", { name: "Editar pedido" })).toBeTruthy();
    transport.read.mockClear();
    changes = { ...changes, fingerprint: "changes-newer" };
    ui.rerender(<OrderActionsMenu scope={scope} order={order} />);
    expect(transport.read).toHaveBeenCalledWith(
      "operations/changes:detail",
      expect.objectContaining({ credential: scope.credential, order }),
    );
  });
});
function mount(
  override: Partial<OrderActionScope> = {},
  commercialActions = true,
) {
  return render(
    <OrderActionsMenu
      scope={{ ...scope, ...override }}
      order={order}
      commercialActions={commercialActions}
    />,
  );
}
describe("DEC-CATALOGO-627 retorno ao preparo de pedido pago", () => {
  it.each(["authorization", "http"])("retorno pago com foto aguarda envio, explica falha %s e permite tentar novamente", async failure => {
    const target = { value: "cozinha" as const, label: "Preparo na cozinha", requiresStation: false };
    availability = { ...availability, isDelivery: true, preparationOnly: true, targets: [target],
      returnStages: [{ value: "preparing", label: "Em preparo", suggested: true }],
      items: [{ key: "misto", name: "Misto", sector: "cozinha", canReturn: true, returnTargets: [target], targets: [target] }] };
    let failed = false;
    transport.write.mockImplementation(async name => {
      if (name === "operations/reasonMedia:prepareUpload") {
        if (failure === "authorization" && !failed) { failed = true; throw new ConvexError("reason_media_unavailable"); }
        return { attachmentId: "foto-paga" };
      }
      return { version: 2 };
    });
    const fetch = vi.fn(async () => {
      if (failure === "http" && !failed) { failed = true; return { ok: false }; }
      return { ok: true, json: async () => ({ attachmentId: "foto-paga" }) };
    });
    vi.stubGlobal("fetch", fetch);
    try {
      mount();
      fireEvent.click(within(openActions()).getByRole("button", { name: "Retornar etapa" }));
      fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: "Teste de sistema" } });
      fireEvent.change(screen.getByLabelText("Arquivo do motivo"), { target: { files: [
        new File([new Uint8Array([137,80,78,71,13,10,26,10])], "evidencia.png", { type: "image/png" }),
      ] } });
      fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
      await screen.findByText("Não foi possível enviar o anexo. Confira o arquivo, a conexão e tente novamente.");
      expect(transport.write.mock.calls.some(([name]) => name === "operations/returns:apply")).toBe(false);
      expect((screen.getByLabelText("Motivo") as HTMLTextAreaElement).value).toBe("Teste de sistema");
      expect(screen.getByText("Prévia: evidencia.png")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
      await waitFor(() => expect(transport.write).toHaveBeenCalledWith("operations/returns:apply", expect.objectContaining({
        itemKey: "misto", returnStage: "preparing", requiresReturn: true, reason: "Teste de sistema", attachmentIds: ["foto-paga"],
      })));
      expect(transport.write.mock.calls.filter(([name]) => name === "operations/returns:apply")).toHaveLength(1);
      expect(transport.write.mock.calls.filter(([name]) => name === "operations/reasonMedia:prepareUpload")).toHaveLength(failure === "http" ? 1 : 2);
    } finally { vi.unstubAllGlobals(); }
  });
  it.each(["delivery_recorded", "financial_recorded", "order_closed", "no_previous_work"])("oculta Retornar etapa quando não existe destino válido (%s)", code => {
    availability = { ...availability, isDelivery: true, canApply: false, blockedCode: code, returnStages: [] };
    card();
    const menu = openActions();
    expect(within(menu).queryByRole("button", { name: "Retornar etapa" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("não oferece o retorno a um perfil sem autorização de gerência", () => {
    availability = { ...availability, isDelivery: true, canManageReturns: false, canApply: false };
    mount();
    expect(within(openActions()).queryByRole("button", { name: "Retornar etapa" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each(["ready", "preparing"] as const)("sugere Prontos antes da saída e permite selecionar %s", async selected => {
    const kitchen = { value: "cozinha" as const, label: "Preparo na cozinha", requiresStation: false };
    const conference = { value: "separacao" as const, label: "Conferência", requiresStation: false };
    availability = { ...availability, isDelivery: true, preparationOnly: true, stage: "Entrega", targets: [conference, kitchen],
      returnStages: [{ value: "ready", label: "Prontos", suggested: true }, { value: "preparing", label: "Em preparo", suggested: false }],
      items: [{ key: "misto", name: "Misto", sector: "cozinha", canReturn: true, returnTargets: [kitchen, conference], targets: [kitchen, conference] }] };
    mount();
    fireEvent.click(within(openActions()).getByRole("button", { name: "Retornar etapa" }));
    const select = screen.getByLabelText("Etapa de destino") as HTMLSelectElement;
    expect(select.value).toBe("ready");
    expect(select.options[0].text).toBe("Prontos · Etapa anterior");
    if (selected !== "ready") fireEvent.change(select, { target: { value: selected } });
    fireEvent.change(screen.getByLabelText("Motivo"), { target: { value: "Revisão antes da saída" } });
    fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write).toHaveBeenCalledWith("operations/returns:apply", expect.objectContaining({
      returnStage: selected, target: selected === "ready" ? "separacao" : "cozinha",
      returnTarget: selected === "ready" ? "separacao" : "cozinha", itemKey: "misto", requiresReturn: true,
    }));
  });
  it.each([1, 2])("usa o menu canônico com %s itens e exige motivo, sem alterar pagamento", async count => {
    const target = { value: "cozinha" as const, label: "Preparo na cozinha", requiresStation: false };
    availability = { ...availability, isDelivery: true, preparationOnly: true, targets: [target],
      returnStages: [{ value: "preparing", label: "Em preparo", suggested: true }],
      items: Array.from({ length: count }, (_, index) => ({ key: `item-${index}`, name: `Item ${index}`, sector: "cozinha" as const,
        canReturn: true, returnTargets: [target], targets: [target] })) };
    mount();
    openActions();
    fireEvent.click(screen.getByRole("button", { name: "Retornar etapa" }));
    const dialog = screen.getByRole("dialog", { name: "Retornar #000001?" });
    expect(within(dialog).queryByLabelText("Retornar para")).toBeNull();
    expect(within(dialog).queryByLabelText("Retornar etapa de preparo?")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
    if (count > 1) fireEvent.change(within(dialog).getByLabelText("Item com problema"), { target: { value: "item-1" } });
    expect((within(dialog).getByLabelText("Etapa de destino") as HTMLSelectElement).value).toBe("preparing");
    expect(within(dialog).getByRole("option", { name: "Em preparo · Etapa anterior" })).toBeTruthy();
    expect((within(dialog).getByRole("button", { name: "Retornar" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText("Motivo"), { target: { value: "Refazer item antes da saída" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Retornar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write).toHaveBeenCalledWith("operations/returns:apply", expect.objectContaining({
      order, itemKey: count > 1 ? "item-1" : "item-0", target: "cozinha", returnStage: "preparing", requiresReturn: true,
      reason: "Refazer item antes da saída", expectedFingerprint: "return-original",
    }));
  });
});

describe("DEC-CATALOGO-377: confirmação enxuta com destino factual", () => {
  it.each(
    (["delivery", "pickup", null] as const).flatMap((fulfillment) =>
      [false, true].map((night) => [fulfillment, night] as const),
    ),
  )(
    "estado de %s e escolha explícita da conferência, noite=%s",
    async (fulfillment, night) => {
      document.documentElement.classList.toggle("dark", night);
      availability = { ...availability, stage: "Liberado" };
      changes = {
        ...changes,
        fulfillmentOptions: fulfillment ? { current: fulfillment } : null,
      };
      card();
      openReturn();
      const dialog = screen.getByRole("dialog", { name: "Retornar #000001?" });
      expect(
        within(dialog).getByText(
          fulfillment === "delivery" ? "Aguardando saída" : "Liberado",
        ),
      ).toBeTruthy();
      if (fulfillment !== "delivery")
        expect(within(dialog).queryByText("Aguardando saída")).toBeNull();
      const choices = within(dialog)
        .getAllByRole("button")
        .filter(
          (button) =>
            button.hasAttribute("aria-pressed") &&
            !(button as HTMLButtonElement).disabled,
        );
      expect(choices.map((button) => button.textContent)).toEqual([
        "Conferência",
        "Preparo na cozinha",
      ]);
      expect(
        choices.every(
          (button) => button.getAttribute("aria-pressed") === "false",
        ),
      ).toBe(true);
      fireEvent.change(within(dialog).getByLabelText("Motivo"), {
        target: { value: "Revisar embalagem" },
      });
      const confirm = within(dialog).getByRole("button", { name: "Retornar" });
      expect((confirm as HTMLButtonElement).disabled).toBe(true);
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(choices[0]);
      fireEvent.click(confirm);
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
      expect(transport.write.mock.calls[0][1]).toMatchObject({
        target: "separacao",
        reason: "Revisar embalagem",
        expectedFingerprint: "return-original",
      });
    },
  );
});

it("DEC452 usa o histórico completo da conta sem duplicar consultas e controles", () => {
  render(
    <OrderSummaryCard
      accountOpen
      operational
      title="Consumidor final"
      protocol="000001"
      heading={<OperationalOrderHeading name="Consumidor final" />}
      actions={<OrderActionsMenu scope={scope} order={order} />}
      accountHistory={
        <section aria-label="Histórico completo da conta">
          <h3>Correções e trocas</h3>
          <button type="button">Pesquisar histórico</button>
          <p>Registro original preservado</p>
        </section>
      }
    />,
  );
  fireEvent.click(
    within(openActions()).getByRole("button", { name: "Histórico" }),
  );
  const dialog = within(
    screen.getByRole("dialog", { name: "Histórico do pedido" }),
  );
  expect(
    dialog.getAllByRole("heading", { name: "Correções e trocas" }),
  ).toHaveLength(1);
  expect(
    dialog.getAllByRole("button", { name: "Pesquisar histórico" }),
  ).toHaveLength(1);
  expect(dialog.getByText("Registro original preservado")).toBeTruthy();
  expect(
    transport.read.mock.calls.some(
      ([name]) => name === "operations/orderPrints:history",
    ),
  ).toBe(false);
  expect(transport.write).not.toHaveBeenCalled();
});

function expandMenuActionGroups(menu = screen.queryByRole("dialog", { name: "Ações do pedido" })) {
  if (!menu) return;
  for (const name of [/^Pedido(?: e atendimento)?$/, "Outras ações"]) {
    const group = within(menu).queryByRole("button", { name, expanded: false });
    if (group) fireEvent.click(group);
  }
}

function openActions(expandGroups = true) {
  fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
  const menu = screen.getByRole("dialog", { name: "Ações do pedido" });
  if (expandGroups) expandMenuActionGroups(menu);
  return menu;
}
describe("DEC-CATALOGO-710 abertura de Prazos e Venda a prazo", () => {
  function renderOrder(role: string) {
    transport.mobile = true;
    return render(
      <OperatorContext.Provider value={{
        operator: { operatorId: "owner", name: "Operador de teste", role, units: ["matriz"] },
        credential: scope.credential, ready: true, login: vi.fn(), logout: vi.fn(),
      }}>
        <OrderSummaryCard operational counterSheet title="Pedido #000008"
          actions={<OrderActionsMenu scope={scope} order={order} />} />
      </OperatorContext.Provider>,
    );
  }

  it.each(["proprietaria", "gerente"])("abre o formulário de prazos pela ficha com o perfil %s", role => {
    const original = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) => name === "operations/deliveryEstimates:settings"
      ? { version: 0, periods: [], categories: [], products: [], rules: { categories: [], products: [], minutesPerQueuedOrder: 2 } }
      : original(name, args));
    renderOrder(role);
    fireEvent.click(within(openActions()).getByRole("button", { name: "Prazos por etapa" }));
    const form = within(screen.getByRole("dialog", { name: "Prazos por etapa" }));
    expect(form.getByRole("button", { name: "Salvar prazos" })).toBeTruthy();
    expect(form.getByLabelText("Aceite / confirmação (min)")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Ações do pedido" })).toBeNull();
    expect(transport.read).toHaveBeenCalledWith("operations/deliveryEstimates:settings", {
      credential: scope.credential, unit: "matriz",
    });
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("abre e salva prazos quando o servidor ainda devolve somente as faixas anteriores", async () => {
    const original = transport.read.getMockImplementation()!;
    const period = {
      id: "day", startMinute: 480, endMinute: 1020, preparationMinutes: 15,
      conferenceMinutes: 5, travelMinMinutes: 10, travelMaxMinutes: 20,
    };
    transport.read.mockImplementation((name, args) => name === "operations/deliveryEstimates:settings"
      ? { version: 2, periods: [period] }
      : original(name, args));
    renderOrder("gerente");
    fireEvent.click(within(openActions()).getByRole("button", { name: "Prazos por etapa" }));
    const form = within(screen.getByRole("dialog", { name: "Prazos por etapa" }));
    expect(form.getByRole("status").textContent).toContain("configuração anterior");
    fireEvent.change(form.getByLabelText("Preparo (min)"), { target: { value: "18" } });
    fireEvent.click(form.getByRole("button", { name: "Salvar prazos" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledExactlyOnceWith(
      "operations/deliveryEstimates:save",
      { credential: scope.credential, unit: "matriz", expectedVersion: 2,
        periods: [{ ...period, preparationMinutes: 18 }] },
    ));
  });

  it("mantém a ficha utilizável quando a consulta dos prazos é recusada", () => {
    const original = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) => {
      if (name === "operations/deliveryEstimates:settings") throw new ConvexError({ code: "FORBIDDEN" });
      return original(name, args);
    });
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      renderOrder("gerente");
      fireEvent.click(within(openActions()).getByRole("button", { name: "Prazos por etapa" }));
      const form = within(screen.getByRole("dialog", { name: "Prazos por etapa" }));
      expect(form.getByRole("alert").textContent).toContain("Não foi possível carregar os prazos");
      fireEvent.click(form.getByRole("button", { name: "Fechar painel" }));
      expect(openActions()).toBeTruthy();
    } finally {
      error.mockRestore();
    }
  });

  it("abre as condições do cliente vinculado usando o acesso autorizado do Caixa", () => {
    mockCustomerReads("client");
    renderOrder("caixa");
    openCredit();
    expect(screen.getByRole("dialog", { name: "Venda a prazo" })).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith("clients/credit:order", {
      credential: scope.credential, unit: "matriz", mode: "caixa", order,
    });
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("oferece cadastro e seleção sem cliente e abre as condições só após vincular", async () => {
    mockCustomerReads(null);
    transport.customers = [{ _id: "client", code: 2, name: "Cliente de teste", phone: "92999999999",
      kind: "catalog", complete: true }];
    let finishLink: () => void = () => {};
    transport.write.mockImplementationOnce(() => new Promise<void>(resolve => { finishLink = resolve; }));
    renderOrder("atendente");
    openCredit();
    const picker = within(screen.getByRole("dialog", { name: "Vincular cliente para vender a prazo" }));
    expect(picker.getByRole("textbox", { name: "Buscar cliente" })).toBeTruthy();
    expect(picker.getByRole("button", { name: "Novo cliente" })).toBeTruthy();
    const client = picker.getByRole("button", { name: /Cliente de teste/ });
    fireEvent.click(client);
    fireEvent.click(client);
    expect(transport.write).toHaveBeenCalledExactlyOnceWith("clients/orderCustomer:link", {
      credential: scope.credential, unit: "matriz", order, clientId: "client",
      expectedId: null, expectedName: "Consumidor final", expectedPhone: "",
    });
    expect(screen.queryByRole("dialog", { name: "Venda a prazo" })).toBeNull();
    expect(transport.read.mock.calls.some(([name]) => name === "clients/credit:order")).toBe(false);
    await act(async () => { finishLink(); });
    expect(screen.getByRole("dialog", { name: "Venda a prazo" })).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith("clients/credit:order", expect.objectContaining({ mode: "atendimento" }));
    expect(transport.write).toHaveBeenCalledTimes(1);
  });

  it("cadastra e vincula o cliente novo antes de abrir a venda a prazo", async () => {
    mockCustomerReads(null);
    transport.write.mockResolvedValueOnce({
      _id: "client", code: 2, name: "Cliente de teste", phone: "92999999999", kind: "catalog", complete: false,
    }).mockResolvedValueOnce(undefined);
    renderOrder("atendente");
    openCredit();
    fireEvent.click(screen.getByRole("button", { name: "Novo cliente" }));
    const editor = within(screen.getByRole("dialog", { name: "Novo cliente" }));
    fireEvent.change(editor.getByRole("textbox", { name: "Nome" }), { target: { value: "Cliente de teste" } });
    fireEvent.change(editor.getByRole("textbox", { name: "Telefone" }), { target: { value: "92999999999" } });
    fireEvent.click(editor.getByRole("button", { name: "Cadastrar e selecionar" }));
    await screen.findByRole("dialog", { name: "Venda a prazo" });
    expect(transport.write.mock.calls.map(([name]) => name)).toEqual([
      "clients/manage:save", "clients/orderCustomer:link",
    ]);
  });

  function openCredit() {
    const actions = within(openActions());
    fireEvent.click(actions.getByRole("button", { name: "Cliente" }));
    fireEvent.click(actions.getByRole("button", { name: "Venda a prazo / convênio" }));
  }

  function mockCustomerReads(clientId: string | null) {
    const original = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name, args) => {
      if (name === "clients/orderCustomer:context") return {
        source: { id: clientId, name: "Consumidor final", phone: "" },
        clientId, complete: Boolean(clientId), canManage: true, canReceive: true,
      };
      if (name === "clients/credit:order") return {
        clientId: "client", name: "Cliente de teste", plans: defaultCreditPlans, contracts: [],
        baseTotalCents: 2700, totalCents: 2700, receivedCents: 0,
        canGrant: true, canConfigure: false,
      };
      return original(name, args);
    });
  }
});

function openReturn() {
  if (!screen.queryByRole("button", { name: /^Retornar (preparo|para )/ }))
    fireEvent.click(screen.getByRole("button", { name: /^Ações do pedido/ }));
  expandMenuActionGroups();
  fireEvent.click(
    screen.getByRole("button", { name: /^Retornar (preparo|para )/ }),
  );
  return (
    screen.queryByRole("dialog", { name: /^Retornar / }) ??
    screen.getByRole("dialog", { name: "Setor de destino" })
  );
}
function completeReturn() {
  openReturn();
  fireEvent.click(screen.getByRole("button", { name: "Preparo na cozinha" }));
  fireEvent.change(screen.getByLabelText("Motivo"), {
    target: { value: "  Conferir temperatura  " },
  });
  return screen.getByRole("button", { name: "Retornar" });
}

describe("DEC396: setor na própria confirmação", () => {
  it("DEC397 cartão com trabalho em andamento abre a própria confirmação de responsável", async () => {
    availability = {
      ...availability,
      items: [
        {
          key: "misto",
          name: "Misto",
          sector: "cozinha",
          canReturn: true,
          targets: [
            {
              value: "cozinha",
              label: "Preparo na cozinha",
              requiresStation: false,
            },
            {
              value: "atendimento",
              label: "Separação dos itens",
              requiresStation: false,
            },
            {
              value: "separacao",
              label: "Conferência",
              requiresStation: false,
            },
          ],
        },
      ],
    };
    card();
    openReturn();
    expect(
      screen.getByRole("dialog", { name: "Retornar #000001?" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("dialog", { name: "Setor de destino" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Preparo na cozinha" }));
    expect(
      (screen.getByLabelText("Retornar etapa de preparo?") as HTMLSelectElement)
        .value,
    ).toBe("yes");
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Reiniciar preparo do item" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write).toHaveBeenCalledWith(
      "operations/returns:apply",
      expect.objectContaining({
        itemKey: "misto",
        target: "cozinha",
        requiresReturn: true,
      }),
    );
  });
  it.each([false, true])(
    "DEC397 item, responsável, posto e retorno físico independentes, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      transport.mobile = true;
      const targets = [
        {
          value: "cozinha" as const,
          label: "Preparo na cozinha",
          requiresStation: false,
        },
        {
          value: "atendimento" as const,
          label: "Separação dos itens",
          requiresStation: false,
        },
        {
          value: "separacao" as const,
          label: "Conferência",
          requiresStation: false,
        },
      ];
      availability = {
        ...availability,
        targets,
        items: [
          {
            key: "misto",
            name: "Misto",
            sector: "cozinha",
            canReturn: true,
            targets,
          },
          {
            key: "pao",
            name: "Pão",
            sector: "atendimento",
            canReturn: true,
            targets: targets.map((option) => ({
              ...option,
              requiresStation: option.value === "cozinha",
            })),
          },
        ],
      };
      mount();
      openReturn();
      fireEvent.click(
        screen.getByRole("button", { name: "Preparo na cozinha" }),
      );
      fireEvent.change(screen.getByLabelText("Motivo"), {
        target: { value: "Ajustar no setor responsável" },
      });
      const confirm = screen.getByRole("button", { name: "Retornar" });
      expect((confirm as HTMLButtonElement).disabled).toBe(true);
      fireEvent.change(screen.getByLabelText("Item com problema"), {
        target: { value: "pao" },
      });
      expect((confirm as HTMLButtonElement).disabled).toBe(true);
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.change(screen.getByLabelText("Posto"), {
        target: { value: "pizzas" },
      });
      expect(
        (
          screen.getByLabelText(
            "Retornar etapa de preparo?",
          ) as HTMLSelectElement
        ).value,
      ).toBe("no");
      fireEvent.change(screen.getByLabelText("Retornar etapa de preparo?"), {
        target: { value: "yes" },
      });
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(confirm);
      await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
      expect(transport.write).toHaveBeenCalledWith(
        "operations/returns:apply",
        expect.objectContaining({
          itemKey: "pao",
          target: "cozinha",
          station: "pizzas",
          requiresReturn: true,
          reason: "Ajustar no setor responsável",
          expectedFingerprint: "return-original",
        }),
      );
    },
  );
  it.each(
    (
      ["atendimento", "caixa", "delivery", "producao", "separacao"] as const
    ).flatMap((mode) => [false, true].map((night) => [mode, night] as const)),
  )(
    "exige escolher o único destino e motivo em %s, noite=%s",
    async (mode, night) => {
      transport.mobile = true;
      document.documentElement.classList.toggle("dark", night);
      availability = {
        ...availability,
        targets: [availabilityBase.targets[0]],
      };
      mount({ mode }, false);
      const actions = openActions();
      fireEvent.click(
        within(actions).getByRole("button", {
          name: "Retornar para Preparo na cozinha",
        }),
      );
      const dialog = within(
        screen.getByRole("dialog", { name: "Retornar este pedido?" }),
      );
      const kitchen = dialog.getByRole("button", {
        name: "Preparo na cozinha",
      });
      const unavailable = dialog.getByRole("button", { name: "Conferência" });
      const confirm = dialog.getByRole("button", { name: "Retornar" });
      expect(kitchen.getAttribute("aria-pressed")).toBe("false");
      expect((unavailable as HTMLButtonElement).disabled).toBe(true);
      expect(
        within(unavailable).getByText("Nenhum item disponível para retornar."),
      ).toBeTruthy();
      expect(unavailable.getAttribute("aria-describedby")).toBeTruthy();
      fireEvent.change(dialog.getByLabelText("Motivo"), {
        target: { value: "Revisar temperatura" },
      });
      fireEvent.click(unavailable);
      fireEvent.click(confirm);
      expect((confirm as HTMLButtonElement).disabled).toBe(true);
      expect(kitchen.getAttribute("aria-pressed")).toBe("false");
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(kitchen);
      expect(kitchen.getAttribute("aria-pressed")).toBe("true");
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.change(dialog.getByLabelText("Motivo"), {
        target: { value: "ab" },
      });
      expect((confirm as HTMLButtonElement).disabled).toBe(true);
      fireEvent.change(dialog.getByLabelText("Motivo"), {
        target: { value: "  Revisar temperatura  " },
      });
      fireEvent.click(confirm);
      await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
      expect(transport.write).toHaveBeenCalledWith(
        "operations/returns:apply",
        expect.objectContaining({
          ...scope,
          mode,
          order,
          target: "cozinha",
          reason: "Revisar temperatura",
          expectedFingerprint: "return-original",
        }),
      );
    },
  );
  it.each([false, true])(
    "troca setor no mesmo modal e Manter não grava, noite=%s",
    async (night) => {
      transport.mobile = true;
      document.documentElement.classList.toggle("dark", night);
      mount();
      const dialog = within(openReturn());
      const kitchen = dialog.getByRole("button", {
        name: "Preparo na cozinha",
      });
      const conference = dialog.getByRole("button", { name: "Conferência" });
      fireEvent.click(kitchen);
      fireEvent.change(dialog.getByLabelText("Motivo"), {
        target: { value: "Revisar embalagem" },
      });
      fireEvent.click(conference);
      expect(kitchen.getAttribute("aria-pressed")).toBe("false");
      expect(conference.getAttribute("aria-pressed")).toBe("true");
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(dialog.getByRole("button", { name: "Manter" }));
      expect(screen.queryByRole("dialog", { name: /^Retornar / })).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
      const fresh = within(openReturn());
      expect(
        fresh
          .getByRole("button", { name: "Conferência" })
          .getAttribute("aria-pressed"),
      ).toBe("false");
      expect(
        (fresh.getByLabelText("Motivo") as HTMLTextAreaElement).value,
      ).toBe("");
    },
  );
});

describe("DEC-CATALOGO-332: ações explícitas do pedido", () => {
  it.each([false, true])(
    "fechar o menu preserva o pedido sem mutação (mobile=%s)",
    async (mobile) => {
      transport.mobile = mobile;
      mount();
      const actions = openActions();
      fireEvent.click(
        within(actions).getByRole("button", { name: "Fechar painel" }),
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(transport.write).not.toHaveBeenCalled();
      expect(
        screen
          .getByRole("button", { name: "Ações do pedido" })
          .getAttribute("aria-expanded"),
      ).toBe("false");
    },
  );
  it("só oferece retorno quando o servidor autoriza e bloqueia destinos indisponíveis", () => {
    availability = { ...availability, canApply: false };
    const view = mount();
    openActions();
    expect(screen.queryByRole("button", { name: /Retornar para/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    availability = {
      ...availability,
      canApply: true,
      targets: [availabilityBase.targets[1]],
    };
    view.rerender(<OrderActionsMenu scope={scope} order={order} />);
    openActions();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Retornar para Separação e conferência",
      }),
    );
    expect(
      screen.getByRole("dialog", {
        name: "Retornar #000001?",
      }),
    ).toBeTruthy();
    expect(
      (
        screen.getByRole("button", {
          name: "Preparo na cozinha",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "Caixa" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("retorno exige destino e motivo antes de registrar a revisão autorizada", async () => {
    mount();
    openReturn();
    const confirm = screen.getByRole("button", { name: "Retornar" });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Revisar embalagem" },
    });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Conferência" }));
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "ab" },
    });
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "  Revisar embalagem  " },
    });
    fireEvent.click(confirm);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/returns:apply",
      expect.objectContaining({
        ...scope,
        order,
        target: "separacao",
        reason: "Revisar embalagem",
        expectedFingerprint: "return-original",
        operationId: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    ]);
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /^Retornar / })).toBeNull(),
    );
  });
  it("uma revisão nova bloqueia retorno aberto sem trocar seu destino", () => {
    const view = mount();
    completeReturn();
    availability = { ...availability, fingerprint: "return-updated" };
    view.rerender(<OrderActionsMenu scope={scope} order={order} />);
    expect(screen.getByRole("alert").textContent).toContain(
      "Pedido atualizado",
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Retornar",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      screen
        .getByRole("button", { name: "Preparo na cozinha" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("revogação da autorização ou remoção do destino impede envio mesmo com motivo preenchido", () => {
    const view = mount();
    completeReturn();
    availability = {
      ...availability,
      canApply: false,
      targets: [availabilityBase.targets[1]],
    };
    view.rerender(<OrderActionsMenu scope={scope} order={order} />);
    expect(
      (
        screen.getByRole("button", {
          name: "Retornar",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(
      (
        screen.getByRole("button", {
          name: "Preparo na cozinha",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("envio em voo não duplica e a tentativa idêntica reaproveita operationId após falha", async () => {
    let reject!: (error: Error) => void;
    transport.write.mockImplementationOnce(
      () =>
        new Promise((_, rejectPromise) => {
          reject = rejectPromise;
        }),
    );
    mount();
    const confirm = completeReturn();
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(transport.write).toHaveBeenCalledTimes(1);
    expect(
      screen
        .getByRole("button", { name: "Registrando..." })
        .getAttribute("disabled"),
    ).not.toBeNull();
    reject(new Error("network"));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Não foi possível retornar",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[0][1]).toEqual(
      transport.write.mock.calls[1][1],
    );
  });
  it("motivo alterado após falha gera nova operação, sem reusar a solicitação antiga", async () => {
    transport.write.mockRejectedValue(new Error("network"));
    mount();
    fireEvent.click(completeReturn());
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    fireEvent.change(screen.getByLabelText("Motivo"), {
      target: { value: "Conferir embalagem" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1].operationId).not.toBe(
      transport.write.mock.calls[0][1].operationId,
    );
    expect(transport.write.mock.calls[1][1].reason).toBe("Conferir embalagem");
  });
  it("conflito do servidor mantém o diálogo com orientação e não repete automaticamente", async () => {
    transport.write.mockRejectedValue(
      new ConvexError("sector_return_conflict"),
    );
    mount();
    fireEvent.click(completeReturn());
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Pedido atualizado",
      ),
    );
    expect(screen.getByRole("dialog", { name: /^Retornar / })).toBeTruthy();
    expect(transport.write).toHaveBeenCalledTimes(1);
  });
  it("cancelamento segue a solicitação existente com itens zerados e motivo, sem cancelamento direto", async () => {
    mount();
    const actions = openActions();
    expect(
      within(actions)
        .getByRole("button", { name: "Solicitar cancelamento" })
        .querySelector(".lucide-circle-x"),
    ).toBeTruthy();
    fireEvent.click(
      within(actions).getByRole("button", { name: "Solicitar cancelamento" }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Solicitar cancelamento",
    });
    expect(
      within(dialog).getByText(
        (_, element) =>
          element?.tagName === "P" &&
          element.textContent?.replace(/\s/g, " ") ===
            "Total previsto: R$ 0,00",
      ),
    ).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Solicitar cancelamento" }),
    );
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText("Motivo do cancelamento"), {
      target: { value: "Cliente solicitou cancelar" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Solicitar cancelamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/changes:save",
      expect.objectContaining({
        ...scope,
        order,
        expectedFingerprint: "changes-original",
        reason: "Cliente solicitou cancelar",
        input: {
          lines: [
            { key: "pizza", quantity: 0, unitCents: 1500, note: "Sem cebola" },
            { key: "bebida", quantity: 0, unitCents: 500, note: "" },
          ],
          additions: [],
          additionPrices: [],
        },
      }),
    ]);
  });
  it.each(["producao", "separacao"] as const)(
    "não amplia ações comerciais para %s",
    (mode) => {
      mount({ mode });
      openActions();
      expect(
        screen.queryByRole("button", { name: "Editar pedido" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Solicitar cancelamento" }),
      ).toBeNull();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "operations/changes:detail",
        ),
      ).toBe(false);
      expect(
        screen.getByRole("button", { name: "Ver histórico" }),
      ).toBeTruthy();
    },
  );
  it.each([false, true])(
    "produção recebe ações comerciais somente com referência canônica autorizada pelo servidor (authorized=%s)",
    (authorized) => {
      const workOrder = {
        kind: "catalogWork" as const,
        orderId: "trabalho-ficticio" as never,
      };
      availability = {
        ...availability,
        canApply: authorized,
        commercialOrder: authorized ? order : null,
      };
      render(
        <OrderActionsMenu
          scope={{ ...scope, mode: "producao" }}
          order={workOrder}
        />,
      );
      openActions();
      if (authorized) {
        expect(
          screen.getByRole("button", { name: "Editar pedido" }),
        ).toBeTruthy();
        expect(
          screen.getByRole("button", { name: "Solicitar cancelamento" }),
        ).toBeTruthy();
        expect(transport.read).toHaveBeenCalledWith(
          "operations/changes:detail",
          {
            credential: scope.credential,
            unit: "matriz",
            mode: "atendimento",
            order,
          },
        );
      } else {
        expect(
          screen.queryByRole("button", { name: "Editar pedido" }),
        ).toBeNull();
        expect(
          screen.queryByRole("button", { name: "Solicitar cancelamento" }),
        ).toBeNull();
        expect(
          transport.read.mock.calls.some(
            ([name]) => name === "operations/changes:detail",
          ),
        ).toBe(false);
      }
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("não mostra ações comerciais quando desativadas ou o pedido já está cancelado", () => {
    const view = mount({}, false);
    openActions();
    expect(screen.queryByRole("button", { name: "Editar pedido" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    changes = { ...changes, cancelled: true };
    view.rerender(<OrderActionsMenu scope={scope} order={order} />);
    openActions();
    expect(
      screen.queryByRole("button", { name: "Solicitar cancelamento" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("histórico carrega páginas e mantém eventos anteriores sem duplicá-los", () => {
    historyPages = {
      first: {
        page: [event("e1", "Primeira conferência")],
        isDone: false,
        continueCursor: "next",
      },
      next: {
        page: [
          event("e1", "Primeira conferência"),
          event("e2", "Segunda conferência"),
        ],
        isDone: true,
        continueCursor: "",
      },
    };
    mount();
    const actions = openActions();
    fireEvent.click(
      within(actions).getByRole("button", { name: "Ver histórico" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Histórico do pedido" });
    expect(within(dialog).getByText("Primeira conferência")).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Carregar mais" }),
    );
    expect(within(dialog).getAllByRole("article")).toHaveLength(2);
    expect(within(dialog).getAllByText("Primeira conferência")).toHaveLength(1);
    expect(within(dialog).getByText("Segunda conferência")).toBeTruthy();
    expect(
      within(dialog).queryByRole("button", { name: "Carregar mais" }),
    ).toBeNull();
    expect(transport.read).toHaveBeenCalledWith(
      "operations/returns:history",
      expect.objectContaining({
        ...scope,
        order,
        paginationOpts: { numItems: 20, cursor: "next" },
      }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Fechar painel" }),
    );
    expect(
      screen.queryByRole("dialog", { name: "Histórico do pedido" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("histórico vazio informa ausência de retorno sem fabricar eventos", () => {
    mount();
    const actions = openActions();
    fireEvent.click(
      within(actions).getByRole("button", { name: "Ver histórico" }),
    );
    expect(screen.getByText("Nenhum retorno registrado.")).toBeTruthy();
    expect(screen.queryByRole("article")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("unidade fora do escopo não oferece o menu nem lê detalhes", () => {
    mount({ unit: "outra" });
    expect(
      screen.queryByRole("button", { name: "Ações do pedido" }),
    ).toBeNull();
    expect(transport.read).not.toHaveBeenCalled();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC402: etapa atual e destino físico explícito", () => {
  it.each([false, true])(
    "DEC403: retorno aceita áudio sem texto e aguarda upload, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      let finishUpload!: (value: unknown) => void;
      vi.stubGlobal(
        "fetch",
        vi.fn(
          () =>
            new Promise((resolve) => {
              finishUpload = resolve;
            }),
        ),
      );
      transport.write.mockImplementation(async (name) =>
        name === "operations/reasonMedia:prepareUpload"
          ? { attachmentId: "audio-one" }
          : { version: 2 },
      );
      try {
        mount();
        openReturn();
        fireEvent.click(screen.getByRole("button", { name: "Conferência" }));
        fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
          target: {
            files: [
              new File(["OggSmotivo"], "motivo.ogg", { type: "audio/ogg" }),
            ],
          },
        });
        fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
        await waitFor(() => expect(finishUpload).toBeTypeOf("function"));
        expect(
          transport.write.mock.calls.some(
            ([name]) => name === "operations/returns:apply",
          ),
        ).toBe(false);
        finishUpload({
          ok: true,
          json: async () => ({ attachmentId: "audio-one" }),
        });
        await waitFor(() =>
          expect(transport.write).toHaveBeenCalledWith(
            "operations/returns:apply",
            expect.objectContaining({
              reason: "",
              attachmentIds: ["audio-one"],
              target: "separacao",
            }),
          ),
        );
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
  it.each([false, true])(
    "reabre Conferência mantendo outro responsável, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      availability = {
        ...availability,
        stage: "Entrega",
        targets: [
          { value: "cozinha", label: "Preparo na cozinha" },
          { value: "atendimento", label: "Separação dos itens" },
          { value: "separacao", label: "Conferência" },
        ],
        items: [
          {
            key: "misto",
            name: "Misto",
            sector: "cozinha",
            canReturn: true,
            returnTargets: [
              { value: "cozinha", label: "Preparo na cozinha" },
              { value: "separacao", label: "Conferência" },
            ],
            targets: [
              {
                value: "cozinha",
                label: "Preparo na cozinha",
                requiresStation: false,
              },
              {
                value: "atendimento",
                label: "Separação dos itens",
                requiresStation: false,
              },
              {
                value: "separacao",
                label: "Conferência",
                requiresStation: false,
              },
            ],
          },
        ],
      };
      card();
      openReturn();
      expect(screen.getByText("Etapa atual:")).toBeTruthy();
      expect(screen.getByText("Entrega")).toBeTruthy();
      expect(screen.getByLabelText("Retornar para")).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Separação dos itens" }),
      );
      fireEvent.change(screen.getByLabelText("Retornar para"), {
        target: { value: "separacao" },
      });
      for (const label of [
        "Tirar foto",
        "Gravar áudio",
        "Gravar vídeo",
        "Anexar mídia",
      ])
        expect(screen.getByRole("button", { name: label })).toBeTruthy();
      expect(
        (screen.getByRole("button", { name: "Retornar" }) as HTMLButtonElement)
          .disabled,
      ).toBe(true);
      fireEvent.change(screen.getByLabelText("Motivo"), {
        target: { value: "Revisar embalagem antes da saída" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Retornar" }));
      await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
      expect(transport.write).toHaveBeenCalledWith(
        "operations/returns:apply",
        expect.objectContaining({
          target: "atendimento",
          returnTarget: "separacao",
          requiresReturn: true,
          itemKey: "misto",
        }),
      );
    },
  );
});
