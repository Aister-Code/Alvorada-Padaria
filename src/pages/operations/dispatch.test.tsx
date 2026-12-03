// @vitest-environment jsdom
// Conversation transport has its own contract suite; queue fixtures remain scoped.
const stageConversations = vi.hoisted(() => ({
  actual: undefined as
    | typeof import("../catalog/_components/OperationalStageConversations").OperationalStageConversations
    | undefined,
}));
vi.mock(
  "../catalog/_components/OperationalStageConversations",
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import("../catalog/_components/OperationalStageConversations")
      >();
    stageConversations.actual = actual.OperationalStageConversations;
    return { OperationalStageConversations: vi.fn(() => null) };
  },
);
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../chat/ChatMedia", () => ({
  ChatMedia: ({ file }: { file: File }) => <p>Prévia: {file.name}</p>,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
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
import { ConvexError } from "convex/values";
import { getFunctionName, type FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { buildDeliveryPayment } from "@/convex/operations/orderDeliveryModel";
import type { Id } from "@/convex/_generated/dataModel";
import type { attendancePrintHistoryRef } from "./attendancePrintReferences";
import type { ReactNode } from "react";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { ROLE_OPTIONS } from "../dashboard/usuarios/_components/roleOptions";
import {
  DeliveryChecklistShortcut,
  DeliveryIssueAction,
  DispatchControl,
  DispatchPanel,
  DispatchRows,
} from "./DispatchPanel";
import {
  OrderSummaryCard,
  DeliveryStageCardScope,
  DeliveryOrderFooterScope,
  useOrderCardControls,
} from "../catalog/_components/OrderSummaryCard";
import {
  ReceptionQueuePresentation,
  TableQueuePresentation,
} from "../catalog/_components/OrderQueueLayout";
import { createPortal } from "react-dom";
import { DispatchPage } from "./DispatchPage";
import { CourierRoutePreview } from "./DeliveryRouteControl";
import { OrderSearchVisitContext } from "./OrderSearchContext";
import { OrderHistoryPage } from "../catalog/_components/OrderTracking";
import { OperationalStageConversations } from "../catalog/_components/OperationalStageConversations";
import { OrderDeliveryPayment } from "../catalog/_components/OrderDeliveryPayment";
import { OrderTransferNoticeBoundary } from "./OrderQueueTransition";

it.each([
  ["pending", 0, 12300, "Saldo a pagar", "R$ 123,00"],
  ["partial", 10000, 2300, "Saldo a pagar", "R$ 23,00"],
  ["paid", 12300, 0, "Pago", "R$ 123,00"],
] as const)(
  "DEC567 prioriza o valor principal na entrega com pagamento %s",
  (status, receivedCents, balanceCents, label, amount) => {
    const { container } = render(
      <OrderDeliveryPayment placement="deliveryFocus" payment={{
        totalCents: 12300, receivedCents, balanceCents,
        received: receivedCents ? [{ method: "pix", amountCents: receivedCents }] : [],
        remaining: balanceCents ? [{ method: "credit", amountCents: balanceCents }] : [],
        status, tenderCents: null, changeCents: null, exactCash: false,
      }} />,
    );
    const balance = container.querySelector<HTMLElement>("[data-order-card-balance]")!;
    const partial = container.querySelector<HTMLElement>("[data-order-card-partial-received]");
    expect(within(balance).getByText(label)).toBeTruthy();
    expect(within(balance).getByText(amount)).toBeTruthy();
    expect(screen.getByText("Total do pedido")).toBeTruthy();
    if (status === "partial") {
      expect(balance.nextElementSibling).toBe(partial);
      expect(within(partial!).getByText("Pago parcialmente")).toBeTruthy();
      expect(within(partial!).getByText("R$ 100,00")).toBeTruthy();
    } else {
      expect(partial).toBeNull();
    }
    cleanup();
  },
);
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  nonce: 0,
}));
const queueNotices = vi.hoisted(() => ({
  read: vi.fn(() => ({ data: undefined as unknown })),
  viewed: vi.fn(),
}));
const handoffFixture = vi.hoisted(() => ({ data: null as unknown }));
type CourierRoute = FunctionReturnType<typeof api.operations.dispatch.courierRoute>;
const emptyCourierRoute: CourierRoute = {
  stops: [],
  outings: [],
  limited: false,
  returnsLimited: false,
};
const courierRoute = vi.hoisted(() => vi.fn<() => CourierRoute>());
const emptyAttendancePrintHistory: FunctionReturnType<typeof attendancePrintHistoryRef> = [];
vi.mock("../dashboard/_lib/useOperationalQueueNotices", () => ({
  useOperationalQueueNotices: queueNotices.read,
  useQueueRowsViewed: queueNotices.viewed,
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "operations/cashHandoff:detail"
        ? handoffFixture.data
        : getFunctionName(ref) === "operations/changes:detail"
          ? { changes: [], cancelled: false, items: [], canAuthorize: false }
          : getFunctionName(ref) === "operations/dispatch:courierRoute"
            ? courierRoute()
            : getFunctionName(ref) === "operations/attendancePrints:history"
              ? emptyAttendancePrintHistory
              : transport.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
}));
vi.mock("../catalog/page", () => ({
  CatalogReadingSurface: ({ children }: { children: ReactNode }) => (
    <div>{children}</div>
  ),
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" aria-label="Fechar painel" onClick={onClose}>
      Fechar
    </button>
  ),
}));
vi.mock("./PaymentControl", () => ({
  PaymentControl: () => null,
  PaymentHistory: () => null,
}));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const order = { kind: "presencial" as const, pedidoId: "original" as never };
const fact = {
  actor: { operatorId: "actor", name: "Colaborador fictício", role: "gerente" },
  at: 1791316800000,
};
const dispatch = {
  id: "dispatch",
  state: "assigned",
  version: 1,
  assignedTo: "courier",
  assignedName: "Entregador fictício",
  assigned: fact,
  departed: null,
  delivered: null,
  issue: null,
};
const detail = {
  ready: true,
  number: "#001",
  customer: "Cliente fictício",
  phone: "69999999999",
  destination: {
    logradouro: "Rua exemplo",
    numero: "01",
    bairro: "Centro",
    complemento: "",
    referencia: "",
  },
  totalCents: 2400,
  payment: { method: "cash", cashTenderCents: 5000, changeCents: 2600 },
  items: [{ name: "Lanche fictício", quantity: 1 }],
  origin: "pdv",
  dispatch: null as null | typeof dispatch,
  handoff: {
    checked: fact,
    fingerprint: "f".repeat(64),
    confirmed: fact as typeof fact | null,
    numbers: ["311"],
  },
};

it.each([
  ["received", false, null, "Aceite e preparo", true],
  ["preparing", false, null, "Aceite e preparo", true],
  ["ready", true, null, "Conferência", true],
  ["ready", true, dispatch, "Antes de sair", false],
  ["delivery", true, { ...dispatch, state: "en_route", departed: fact }, "Entrega e recebimento", true],
  ["settlement", true, { ...dispatch, state: "delivered", departed: fact, storeReturn: fact }, "Retorno e acerto", false],
] as const)("DEC-ERP-721 abre a etapa %s no checklist direto com os dados do pedido", (journey, ready, assignment, group, pending) => {
  transport.read.mockImplementation(name => name === "operations/dispatch:detail" ? {
    ...detail, ready, dispatch: assignment, departureCashBlocked: false, departureBalance: { cents: 0, orders: 0 },
    paymentProgress: { balanceCents: 0, confirmed: true, checkedAt: journey === "settlement" ? fact.at : null },
  } : undefined);
  render(<DeliveryChecklistShortcut scope={{ ...scope, mode: "atendimento" }} order={order} journey={journey} />);
  const shortcut = screen.getByRole("button", { name: "Checklists da ficha" });
  expect(document.getElementById(shortcut.getAttribute("aria-describedby") ?? "")?.textContent)
    .toBe(pending ? "Pendências nesta etapa" : "");
  expect(Boolean(shortcut.querySelector("[data-checklist-pending]"))).toBe(pending);
  fireEvent.click(shortcut);
  const dialog = within(screen.getByRole("dialog", { name: "Checklists da ficha" }));
  const expanded = dialog.getByRole("button", { name: group, expanded: true });
  expect(dialog.getAllByRole("button", { expanded: true })).toEqual([expanded]);
  expect(expanded.closest("section")?.classList.contains("bg-card")).toBe(true);
  expect(expanded.closest("section")?.classList.contains("border-muted-foreground/40")).toBe(true);
  expect(transport.write).not.toHaveBeenCalled();
});
function deliveryCashSummary() {
  return {
    customerName: detail.customer,
    itemCount: 1,
    itemSummary: "Lanche fictício",
    basketNumbers: [],
    deliveryPayment: buildDeliveryPayment(detail.totalCents, {
      method: "cash",
      cashChange: "change",
      cashTenderCents: detail.payment.cashTenderCents,
    }, null),
  };
}
const page = (rows: unknown[], isDone = true, continueCursor = "") => ({
  page: rows,
  isDone,
  continueCursor,
});

function AddItems542() {
  const card = useOrderCardControls();
  return card?.addItemsHost
    ? createPortal(<button>Adicionar itens</button>, card.addItemsHost)
    : null;
}
it.each(
  ["counter", "reception", "table", "commercial"].flatMap((kind) =>
    [false, true].flatMap((night) =>
      [false, true].map((partial) => [kind, night, partial] as const),
    ),
  ),
)(
  "DEC542 %s troco fora do CTA e financeiro único, noite=%s parcial=%s",
  async (kind, night, partial) => {
    document.documentElement.classList.toggle("dark", night);
    const balance = partial ? 7300 : 12300;
    handoffFixture.data = {
      version: 2,
      fingerprint: "b".repeat(64),
      totalCents: 12300,
      receivedCents: partial ? 5000 : 0,
      balanceCents: balance,
      parts: [{ method: "cash", amountCents: balance }],
      cashCents: balance,
      tenderCents: balance + 3000,
      changeCents: 3000,
      fundCents: 0,
      required: true,
      acknowledged: false,
      invalid: false,
      blocked: true,
      courier: { name: "Entregador fictício" },
      canDeliver: true,
      canReceive: false,
      delivered: null,
      received: null,
    };
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? {
            ...detail,
            totalCents: 12300,
            dispatch,
            handoff: { ...detail.handoff, checked: null, confirmed: null },
          }
        : undefined,
    );
    const card = (
      <OrderSummaryCard
        operational
        compact
        queueLayout="grid"
        counterSheet={kind === "counter"}
        revealDetails
        title="Pedido #542"
        protocol="542"
        totalCents={12300}
        itemCount={2}
        heading={<p>Cliente</p>}
        facts={{
          itemSummary: "Pizza",
          basketNumbers: [],
          charges: {
            subtotalCents: 12000,
            deliveryCents: 300,
            discountCents: 0,
            totalCents: 12300,
            delivery: true,
            deliveryKnown: true,
            consistent: true,
          },
          payment: {
            method: "cash",
            receivedCents: partial ? 5000 : 0,
            balanceCents: balance,
            cashChange: "change",
            cashTenderCents: balance + 3000,
            changeCents: 3000,
          },
        }}
        orderItems={<p>02 un. Pizza</p>}
        sections={<AddItems542 />}
        footerAction={
          <DispatchControl
            {...scope}
            order={order}
            receiptOnly
            hideNameWhenExpanded
            showChanges={false}
            showPayment={false}
            showHistory={false}
            showProgress={false}
          />
        }
      />
    );
    const ui = render(
      view(
        kind === "reception" ? (
          <ReceptionQueuePresentation enabled>
            {card}
          </ReceptionQueuePresentation>
        ) : kind === "table" ? (
          <TableQueuePresentation enabled>{card}</TableQueuePresentation>
        ) : (
          card
        ),
      ),
    );
    const change = screen.getByRole("checkbox", { name: /Recebi o troco/ });
    const support = screen.getByRole("group", { name: /^Antes de sair/ });
    expect(support.contains(change)).toBe(true);
    const confirm = screen.getByRole("button", {
      name: "Confirmar conferência",
    });
    expect(confirm.contains(change)).toBe(false);
    const row = confirm.closest("[data-order-card-action-row]")!;
    expect(
      within(row as HTMLElement).getByRole("button", {
        name: "Adicionar itens",
      }),
    ).toBeTruthy();
    expect(row.textContent).not.toMatch(
      /Subtotal|Crédito|Troco|receber na entrega/,
    );
    expect(screen.getAllByText("Subtotal", { exact: true })).toHaveLength(1);
    expect(screen.getAllByText("Total", { exact: true })).toHaveLength(1);
    expect(support.textContent).not.toContain("A receber na entrega");
    if (partial) {
      const partialLabel = screen.getByText("Parcial", { exact: true });
      expect(
        partialLabel.closest("[data-order-card-partial]")?.textContent,
      ).toMatch(/50,00/);
      expect(
        screen
          .getByText("Saldo a pagar", { exact: true })
          .closest("[data-order-card-balance]")?.textContent,
      ).toMatch(/73,00/);
    }
    fireEvent.click(screen.getByRole("button", { name: /Entregar troco/ }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
    expect(transport.write.mock.calls[0]).toEqual([
      "operations/cashHandoff:change",
      expect.objectContaining({
        order,
        action: "deliver",
        expectedVersion: 2,
        fingerprint: "b".repeat(64),
      }),
    ]);
    expect(transport.write.mock.calls[0][1].operationId).toMatch(
      /^[a-f0-9]{64}$/,
    );
    ui.unmount();
    document.documentElement.classList.remove("dark");
  },
);

it.each([false, true])(
  "DEC369: histórico começa no recebimento e conferência fica fora dos itens, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const historyPrelude = {
      initial: [
        {
          key: "received",
          label: "Pedido recebido",
          icon: "received",
          at: 1000,
          actor: null,
          note: null,
        },
        {
          key: "accepted",
          label: "Pedido aceito",
          icon: "accepted",
          at: 2000,
          actor: "Ruth",
          note: null,
        },
      ],
      conference: [],
      dispatch: [],
    };
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:list"
        ? page([{ ...detail, order, dispatch }])
        : name === "operations/dispatch:detail"
          ? {
              ...detail,
              dispatch,
              handoff: { ...detail.handoff, confirmed: null },
              historyPrelude,
            }
          : name === "operations/orderPrints:history"
            ? []
            : page([]),
    );
    render(view(<DispatchPanel {...scope} />, "delivery"));
    pedido("Pedido #001");
    const card = within(screen.getByRole("article", { name: "Pedido #001" }));
    expect(
      card.queryByRole("button", { name: /^Conferência do pedido/ }),
    ).toBeNull();
    const receive = pendingReceipt(card);
    expect(receive.closest("fieldset")?.querySelector("legend")?.textContent).toContain("Antes de sair");
    expect(within(receive.closest("fieldset")!).queryByText("Lanche fictício")).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Histórico" }));
    const history = within(screen.getByRole("dialog", { name: "Histórico do pedido" }));
    expect(history.getByText("Pedido recebido")).toBeTruthy();
    expect(history.getByText("Pedido aceito")).toBeTruthy();
    fireEvent.click(history.getByRole("button", { name: "Fechar painel" }));
    expect(pendingReceipt(card)).toBe(receive);
    expect(
      card.queryByRole("button", { name: "Sair para entrega" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
    document.documentElement.classList.remove("dark");
  },
);
function view(
  children: ReactNode,
  role = "gerente",
  credential = scope.credential,
  units = [scope.unit],
) {
  return (
    <OperatorContext.Provider
      value={{
        credential,
        ready: true,
        operator: {
          operatorId: "010",
          name: "Colaborador fictício",
          role,
          units,
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      {children}
    </OperatorContext.Provider>
  );
}
function control(role = "gerente") {
  return view(<DispatchControl {...scope} order={order} />, role);
}
function receiptActions(surface: Pick<typeof screen, "queryAllByRole"> = screen) {
  return [
    ...surface.queryAllByRole<HTMLButtonElement>("checkbox", { name: "Recebi o pedido", checked: false }),
    ...surface.queryAllByRole<HTMLButtonElement>("button", { name: "Confirmar recebimento" }),
  ];
}
function pendingReceipt(surface: Pick<typeof screen, "queryAllByRole"> = screen) {
  const actions = receiptActions(surface);
  expect(actions).toHaveLength(1);
  return actions[0];
}
function chooseDispatchQueue(label: string) {
  const picker =
    screen.queryByRole("button", { name: "Escolher fila de Delivery" }) ??
    screen.getByRole("button", { name: "Escolher fila de Entregas" });
  fireEvent.click(picker);
  fireEvent.click(screen.getByRole("button", { name: label }));
}
beforeEach(() => {
  vi.clearAllMocks();
  handoffFixture.data = null;
  courierRoute.mockReturnValue(emptyCourierRoute);
  vi.mocked(OperationalStageConversations)
    .mockReset()
    .mockImplementation(() => null);
  queueNotices.read.mockReturnValue({ data: undefined });
  transport.nonce = 0;
  transport.read.mockImplementation((name: string) =>
    name === "operations/terminals:list"
      ? { manager: false, cashier: false, rows: [] }
      : name === "operations/courierPeriods:available"
        ? {
            configured: false,
            version: 0,
            people: [{ id: "courier", name: "Entregador fictício" }],
          }
        : name.endsWith(":detail")
          ? detail
          : name.endsWith(":couriers")
            ? [{ id: "courier", code: "003", name: "Entregador fictício" }]
            : page([]),
  );
  transport.write.mockResolvedValue({ version: 1 });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it.each(["gerente", "delivery"])(
  "DEC613 mostra as duas fichas de Entrega após páginas vazias para %s sem toque",
  (role) => {
    const read = transport.read.getMockImplementation();
    const rows = [
      { ...detail, order },
      { ...detail, order: { ...order, pedidoId: "second" }, number: "#002" },
    ].map((row) => ({ ...row, dispatch: { ...dispatch, state: "en_route" } }));
    transport.read.mockImplementation((name: string, args: { paginationOpts?: { cursor: string | null } }) => {
      if (name === "operations/finance:counts")
        return { assigned: 0, en_route: 2, delivered: 0, settlement: 0, finalized: 0 };
      if (name !== "operations/dispatch:list") return read?.(name, args);
      switch (args.paginationOpts?.cursor) {
        case null: return page([], false, "second-page");
        case "second-page": return page([], false, "third-page");
        case "third-page": return page(rows);
        default: throw new Error("Cursor inesperado");
      }
    });
    render(view(<DispatchPanel {...scope} queue="en_route" courierHome={role === "delivery"} />, role));
    expect(screen.getByRole("article", { name: "Pedido #001" })).toBeTruthy();
    expect(screen.getByRole("article", { name: "Pedido #002" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Carregar mais" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  },
);

it("DEC613 confirma fila vazia quando o último cursor também não contém fichas", () => {
  const read = transport.read.getMockImplementation();
  transport.read.mockImplementation((name: string, args: { paginationOpts?: { cursor: string | null } }) =>
    name === "operations/dispatch:list"
      ? args.paginationOpts?.cursor === "last-page"
        ? page([])
        : page([], false, "last-page")
      : read?.(name, args),
  );
  render(view(<DispatchPanel {...scope} queue="en_route" />));
  expect(screen.getByText("Nenhum pedido na fila de entrega")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Carregar mais" })).toBeNull();
});

it("DEC608/699 abre Minhas entregas em rota e mantém os totais de Entregues e Acerto ao paginar", () => {
  const read = transport.read.getMockImplementation();
  const returned = [1, 2, 3].map((number) => ({
    ...detail,
    number: `#00${number}`,
    order: { ...order, pedidoId: `lote-0-${number}` },
    currentDelivery: true,
    dispatch: {
      ...dispatch,
      state: "delivered",
      departed: fact,
      delivered: fact,
      outingKey: `saida-${number}`,
    },
  }));
  transport.read.mockImplementation((
    name: string,
    args: { order?: { pedidoId?: string }; state?: string; paginationOpts?: { cursor: string | null } },
  ) => {
    if (name === "operations/finance:counts")
      return { assigned: 2, en_route: 1, delivered: 3, settlement: 4, finalized: 5 };
    if (name === "operations/dispatch:list" && args.state === "delivered")
      return args.paginationOpts?.cursor === "retornos-pagina-2"
        ? page(returned.slice(1))
        : page(returned.slice(0, 1), false, "retornos-pagina-2");
    if (name === "operations/finance:courierHomeSettlement") {
      const row = returned.find((entry) => entry.order.pedidoId === args.order?.pedidoId);
      return row ? {
        courier: row.dispatch.assignedName,
        returned: false,
        equipmentNames: [],
        orders: [{
          order: row.order, number: row.number, customer: row.customer, payments: [],
          balanceCents: 0, cashCents: 0, fundCents: 0, needsAction: false,
        }],
      } : null;
    }
    return read?.(name, args);
  });
  const agenda = vi.fn();
  render(view(<DispatchPage courierHome mode="delivery" onBack={vi.fn()} onOpenAgenda={agenda} />, "delivery"));
  expect(screen.getByRole("heading", { name: "Minhas entregas" })).toBeTruthy();
  const stages = within(screen.getByRole("navigation", { name: "Etapas da entrega" }));
  expect(stages.getByRole("button", { name: /^Em rota/ }).getAttribute("aria-pressed")).toBe("true");
  const delivered = stages.getByRole("button", { name: /^Entregues/ });
  const settlement = stages.getByRole("button", { name: /^Acerto/ });
  expect(delivered.textContent).toMatch(/^Entregues\s*3$/);
  expect(settlement.textContent).toMatch(/^Acerto\s*7$/);
  expect(transport.read).toHaveBeenCalledWith(
    "operations/finance:counts",
    expect.objectContaining({ ...scope, mode: "delivery", filters: {} }),
  );
  fireEvent.click(delivered);
  expect(delivered.getAttribute("aria-pressed")).toBe("true");
  expect(transport.read.mock.calls.some(([name, args]) =>
    name === "operations/dispatch:list" && (args as { state: string }).state === "delivered")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
  expect(transport.read).toHaveBeenCalledWith(
    "operations/dispatch:list",
    expect.objectContaining({
      ...scope, mode: "delivery", state: "delivered", filters: {},
      paginationOpts: expect.objectContaining({ cursor: "retornos-pagina-2" }),
    }),
  );
  expect(delivered.textContent).toMatch(/^Entregues\s*3$/);
  expect(settlement.textContent).toMatch(/^Acerto\s*7$/);
  fireEvent.click(settlement);
  expect(settlement.getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("Aguardando volta à loja")).toBeTruthy();
  const shortcuts = within(screen.getByRole("navigation", { name: "Atalhos do rodapé" }));
  expect(shortcuts.getAllByRole("button").map((button) => button.textContent)).toEqual(["Pedidos", "Agenda"]);
  fireEvent.click(shortcuts.getByRole("button", { name: "Agenda" }));
  expect(agenda).toHaveBeenCalledOnce();
});

it.each(["grid", "list"] as const)(
  "DEC607 mantém o cliente na ficha %s fechada e põe o destino e a ação antes dos itens em rota",
  (layout) => {
    localStorage.setItem("alvorada_order_queue_view", layout);
    const row = {
      ...detail,
      order,
      currentDelivery: true,
      paymentProgress: { balanceCents: 0, confirmed: true, receivedAt: fact.at },
      dispatch: { ...dispatch, state: "en_route", departed: fact },
    };
    const read = transport.read.getMockImplementation();
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "operations/dispatch:detail" ? row : read?.(name, args));
    const cardView = (opened: boolean) => view(
      <DispatchRows rows={[row] as never} scope={{ ...scope, mode: "delivery" }}
        source="route" detail={row as never}
        selected={opened ? { row, source: "route", position: 0 } as never : null}
        onSelect={vi.fn()} />,
      "delivery",
    );
    try {
      const { rerender } = render(cardView(false));
      const card = screen.getByRole("article", { name: "Pedido #001" });
      expect(within(card).getByText("Cliente fictício")).toBeTruthy();
      expect(card.querySelector("[data-delivery-expanded-destination]")).toBeNull();
      rerender(cardView(true));
      const destination = card.querySelector("[data-delivery-expanded-destination]")!;
      const footer = card.querySelector("[data-order-card-footer]")!;
      const items = card.querySelector("[data-order-card-details]")!;
      expect(destination.textContent).toContain("Rua exemplo");
      expect(destination.compareDocumentPosition(footer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(footer.compareDocumentPosition(items) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(within(card).getByText("Cliente fictício")).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
    } finally {
      localStorage.removeItem("alvorada_order_queue_view");
    }
  },
);

it.each(["catalog", "presencial"] as const)(
  "DEC563 abre a rota no cabeçalho com o cartão %s recolhido e expandido",
  (kind) => {
    const row = {
      ...detail,
      order: kind === "catalog" ? { kind, requestId: "original" } : order,
      dispatch,
      currentDelivery: true,
      terminalRequired: true,
      terminalBlocked: true,
    };
    const read = transport.read.getMockImplementation();
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "operations/dispatch:detail"
        ? row
        : name === "operations/deliveryCorrections:detail"
          ? { approved: { point: { latitude: -11.66, longitude: -61.19 } } }
          : read?.(name, args),
    );
    const cardView = (opened: boolean) => view(
      <DispatchRows
        rows={[row] as never}
        scope={{ ...scope, mode: "delivery" }}
        selected={opened ? { row, source: "assigned", position: 0 } as never : null}
        source="assigned"
        onSelect={vi.fn()}
        journey="delivery"
      />,
      "delivery",
    );
    const { rerender } = render(cardView(false));
    const article = screen.getByRole("article", { name: "Pedido #001" });
    const card = within(article);
    const routeHeading = within(article.querySelector("[data-delivery-departure-heading]")!);
    expect(routeHeading.getByText("Aguardando saída")).toBeTruthy();
    expect(routeHeading.getByText("Maquineta pendente · Saída bloqueada")).toBeTruthy();
    const route = routeHeading.getByRole("link", { name: "Abrir rota" });
    expect(new URL(route.getAttribute("href")!).searchParams.get("destination")).toBe("-11.66,-61.19");
    expect(card.getByRole("button", { name: "Expandir pedido #001" }).getAttribute("aria-expanded")).toBe("false");
    rerender(cardView(true));
    expect(card.getAllByRole("link", { name: "Abrir rota" })).toEqual([route]);
    const identity = screen.getByText("Entregador fictício").closest("[data-delivery-courier-footer]");
    const actions = card.getByRole("button", { name: "Sair para entrega" }).closest("[data-order-card-action-row]");
    expect(identity?.compareDocumentPosition(actions!)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(card.getByRole("button", { name: "Sair para entrega" }).getAttribute("aria-disabled")).toBe("true");
    expect(transport.write).not.toHaveBeenCalled();
  },
);

it("DEC563 coloca a rota ao lado do status da parada antes da saída", () => {
  courierRoute.mockReturnValue({
    ...emptyCourierRoute,
    stops: [
      {
        id: dispatch.id as Id<"orderDispatches">,
        order,
        customer: "Cliente",
        protocol: "#001",
        state: "assigned",
        point: null,
        address: detail.destination,
      },
      {
        id: "another-dispatch" as Id<"orderDispatches">,
        order,
        customer: "Outro cliente",
        protocol: "#002",
        state: "en_route",
        point: null,
        address: detail.destination,
      },
    ],
    outings: [],
  });
  render(view(<CourierRoutePreview {...scope} renderOrder={() => null} />, "delivery"));
  fireEvent.click(screen.getByRole("button", { name: /Rota de hoje/ }));
  const beforeDeparture = screen.getByText("Aguardando saída").parentElement!;
  expect(within(beforeDeparture).getByRole("link", { name: "Abrir rota" })).toBeTruthy();
  const enRoute = screen.getByText("A caminho").parentElement!;
  expect(within(enRoute).queryByRole("link", { name: "Abrir rota" })).toBeNull();
  expect(within(enRoute.closest("li")!).getByRole("link", { name: "Abrir rota" })).toBeTruthy();
});

it("DEC560 marca a maquineta somente após retirada registrada no Caixa", async () => {
  let terminalBlocked = true;
  transport.read.mockImplementation((name: string) =>
    name === "operations/dispatch:detail"
      ? { ...detail, dispatch, terminalRequired: true, terminalBlocked, equipment: terminalBlocked ? [] : [{ id: "t1", name: "Sipag 02" }] }
      : undefined,
  );
  const component = () => view(<DispatchControl {...scope} order={order} receiptOnly />, "delivery");
  const ui = render(component());
  const depart = screen.getByRole<HTMLButtonElement>("button", { name: "Sair para entrega" });
  expect(depart.getAttribute("aria-disabled")).toBe("true");
  expect(document.getElementById(depart.getAttribute("aria-describedby")!)?.textContent)
    .toContain("Aguardando registro do Caixa");
  const terminal = screen.getByRole<HTMLButtonElement>("checkbox", { name: /Maquineta/ });
  expect(terminal.disabled).toBe(true);
  expect(terminal.getAttribute("aria-checked")).toBe("false");
  expect(screen.getByText("1/2 conferidos")).toBeTruthy();
  fireEvent.click(depart);
  expect(transport.write).not.toHaveBeenCalled();
  const notice = within(screen.getByRole("dialog", { name: "Pendência" }));
  expect(notice.getByText("Responsável · Caixa")).toBeTruthy();
  fireEvent.click(notice.getByRole("button", { name: "OK" }));
  terminalBlocked = false;
  ui.rerender(component());
  expect(depart.disabled).toBe(false);
  expect(screen.getByRole("checkbox", { name: "Maquineta", description: "Sipag 02 · Registrada pelo Caixa" }).getAttribute("aria-checked")).toBe("true");
  expect(screen.getByText("2/2 conferidos")).toBeTruthy();
  await act(async () => fireEvent.click(depart));
  expect(transport.write).toHaveBeenCalledWith("operations/dispatch:change", expect.objectContaining({ action: "depart" }));
});

it("DEC560 confirma pedido e troco pelas ações existentes e omite os itens dispensados", async () => {
  let confirmed = false;
  transport.read.mockImplementation((name: string) => name === "operations/dispatch:detail"
    ? { ...detail, dispatch, handoff: { ...detail.handoff, confirmed: confirmed ? fact : null } }
    : undefined);
  const component = () => view(<DispatchControl {...scope} order={order} receiptOnly />, "delivery");
  const ui = render(component());
  expect(screen.queryByRole("button", { name: "Sair para entrega" })).toBeNull();
  expect(screen.queryByRole("checkbox", { name: /Maquineta|Recebi o troco/ })).toBeNull();
  await act(async () => fireEvent.click(screen.getByRole("checkbox", { name: "Recebi o pedido" })));
  expect(transport.write).toHaveBeenCalledWith("operations/dispatch:confirmReceipt", expect.objectContaining({ order }));
  confirmed = true;
  ui.rerender(component());
  const depart = screen.getByRole<HTMLButtonElement>("button", { name: "Sair para entrega" });
  expect(depart.disabled).toBe(false);

  const cash = { version: 1, fingerprint: "f".repeat(64), required: true, blocked: true, changeCents: 2700, fundCents: 0 };
  handoffFixture.data = cash;
  ui.rerender(component());
  expect(depart.getAttribute("aria-disabled")).toBe("true");
  expect(screen.getByRole<HTMLButtonElement>("checkbox", { name: /Recebi o troco/, description: "Aguardando o Caixa entregar" }).disabled).toBe(true);
  handoffFixture.data = { ...cash, fundCents: 2700, canReceive: true };
  ui.rerender(component());
  await act(async () => fireEvent.click(screen.getByRole("checkbox", { name: /Recebi o troco/ })));
  expect(transport.write).toHaveBeenCalledWith("operations/cashHandoff:change", expect.objectContaining({ action: "receive", order }));
  expect(depart.getAttribute("aria-disabled")).toBe("true");
  handoffFixture.data = { ...cash, fundCents: 2700, blocked: false, acknowledged: true };
  ui.rerender(component());
  expect(depart.disabled).toBe(false);
  expect(screen.getByText("2/2 conferidos")).toBeTruthy();
});

it("DEC590 mostra Expedição apenas na pendência e permite trocar nos três pontos", async () => {
  const oldTerminal = {
    id: "sipag",
    name: "Sipag 02",
    brand: "Sipag",
    active: true,
    version: 2,
    holderId: dispatch.assignedTo,
    holderName: dispatch.assignedName,
  };
  const replacement = {
    id: "cielo",
    name: "Cielo 01",
    brand: "Cielo",
    active: true,
    version: 3,
  };
  const row = { ...detail, dispatch, order, currentDelivery: true };
  let terminalBlocked = true;
  const read = transport.read.getMockImplementation()!;
  transport.read.mockImplementation((name: string, args: unknown) => {
    if (name === "operations/dispatch:detail")
      return { ...row, terminalRequired: true, terminalBlocked, equipment: terminalBlocked ? [] : [oldTerminal] };
    if (name === "operations/terminals:list")
      return {
        cashier: true,
        rows: terminalBlocked ? [replacement] : [oldTerminal, replacement],
        people: [{ id: dispatch.assignedTo, name: dispatch.assignedName }],
      };
    if (name === "operations/terminals:activeShifts") return [];
    return read(name, args);
  });
  const cardView = (role = "gerente") => view(
    <DispatchRows
      rows={[row] as never}
      scope={{ ...scope, mode: "atendimento" }}
      selected={{ row, source: "assigned", position: 0 } as never}
      source="assigned"
      journey="delivery"
      onSelect={vi.fn()}
    />,
    role,
  );
  const ui = render(cardView());
  const card = within(screen.getByRole("article", { name: "Pedido #001" }));
  const shortcut = "Ver maquinetas na Expedição";
  fireEvent.click(card.getByRole("button", { name: shortcut }));
  const expedition = screen.getByRole("dialog", { name: "Expedição · Maquinetas" });
  expect(within(expedition).getByRole("button", { name: "Registrar retirada" })).toBeTruthy();
  fireEvent.click(within(expedition).getByRole("button", { name: "Fechar painel" }));

  terminalBlocked = false;
  ui.rerender(cardView());
  expect(card.queryByRole("button", { name: shortcut })).toBeNull();
  expect(card.getByText("Sipag 02 · Registrada pelo Caixa")).toBeTruthy();

  function openActions() {
    fireEvent.click(card.getByRole("button", { name: "Ações do pedido" }));
    const menu = within(screen.getByRole("dialog", { name: "Detalhes do pedido" }));
    fireEvent.click(menu.getByRole("button", { name: "Ações do pedido" }));
    fireEvent.click(menu.getByRole("button", { name: "Outras ações" }));
    return menu;
  }
  fireEvent.click(openActions().getByRole("button", { name: "Trocar maquineta" }));
  const exchange = within(screen.getByRole("dialog", { name: "Trocar maquineta" }));
  fireEvent.click(exchange.getByRole("button", { name: "Registrar retirada de outra maquineta" }));
  const issue = within(screen.getByRole("dialog", { name: "Registrar retirada" }));
  fireEvent.change(issue.getByLabelText("Maquineta disponível *"), { target: { value: replacement.id } });
  await act(async () => fireEvent.click(issue.getByRole("button", { name: "Registrar retirada" })));
  expect(transport.write).toHaveBeenCalledWith("operations/terminals:change", expect.objectContaining({
    action: "issue", terminalId: replacement.id, courierId: dispatch.assignedTo, expectedVersion: replacement.version,
  }));

  expect(exchange.queryByRole("button", { name: /devolução/ })).toBeNull();
  expect(exchange.getByText(/A devolução da anterior é acompanhada em Maquinetas/)).toBeTruthy();

  fireEvent.click(exchange.getByRole("button", { name: "Fechar painel" }));
  ui.rerender(cardView("delivery"));
  expect(openActions().queryByRole("button", { name: "Trocar maquineta" })).toBeNull();
});

it("DEC591 oferece pagamento e entrega em rota e apenas confirmar entrega quando pago", () => {
  let balanceCents = 2400;
  transport.read.mockImplementation((name: string) =>
    name === "operations/dispatch:detail"
      ? { ...detail, dispatch: { ...dispatch, state: "en_route", version: 2 }, paymentProgress: { balanceCents } }
      : name === "operations/finance:detail"
        ? { balanceCents, completion: { completed: false } }
        : undefined,
  );
  const cardView = () => view(<DispatchControl {...scope} order={order} receiptOnly />, "delivery");
  const ui = render(cardView());
  expect(screen.getByRole("button", { name: "Registrar pagamento e entrega" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Confirmar entrega" })).toBeNull();
  balanceCents = 0;
  ui.rerender(cardView());
  expect(screen.getByRole("button", { name: "Confirmar entrega" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Registrar pagamento e entrega" })).toBeNull();
});

it("DEC559 deixa confirmar a volta física com saldo pendente quando toda a saída terminou", () => {
  let returnBlocked = true;
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/dispatch:detail") return {
      ...detail, returnBlocked, dispatch: { ...dispatch, state: "delivered", version: 3, outingKey: "outing" },
      paymentProgress: { balanceCents: 2300 }, completion: { completed: false },
    };
    if (name === "operations/finance:detail") return { completion: { completed: false }, balanceCents: 2300 };
    return undefined;
  });
  const component = () => view(<DispatchControl {...scope} order={order} receiptOnly />, "delivery");
  const ui = render(component());
  expect(screen.getByRole("button", { name: "Receber pagamento" })).toBeTruthy();
  const store = screen.getByRole<HTMLButtonElement>("button", { name: "Voltei à loja" });
  expect(store.disabled).toBe(true);
  expect(screen.getByText(/entrega ou devolução pendente/)).toBeTruthy();
  returnBlocked = false;
  ui.rerender(component());
  expect(store.disabled).toBe(false);
  fireEvent.click(store);
  expect(transport.write).toHaveBeenCalledTimes(1);
  expect(transport.write).toHaveBeenCalledWith("operations/dispatch:change", expect.objectContaining({ action: "return_store" }));
});

it.each([false, true])(
  "DEC537 Recebidos preserva endereço e WhatsApp mesmo sem resumo completo, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const originalRead = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name: string, ...args: unknown[]) =>
      name === "venda/cart:detail"
        ? {
            pedido: { modalidadeAtendimento: "delivery", status: "aberto" },
            itens: [],
          }
        : originalRead(name, ...args),
    );
    const row = { ...detail, order };
    const renderRows = (cardSummary?: {
      itemSummary: string;
      basketNumbers: string[];
      phone?: string;
      deliveryAddress?: typeof detail.destination;
    }) =>
      view(
        <ReceptionQueuePresentation enabled>
          <DispatchRows
            rows={[{ ...row, cardSummary }] as never}
            scope={{ ...scope, mode: "atendimento" }}
            selected={null}
            source="received"
            journey="received"
            onSelect={vi.fn()}
          />
        </ReceptionQueuePresentation>,
      );
    const ui = render(renderRows());
    const assertContact = (street: string, phone: string) => {
      expect(
        ui.container.querySelector("[data-order-card-header-address]")
          ?.textContent,
      ).toContain(street);
      expect(
        screen
          .getByRole("link", { name: "Abrir WhatsApp do cliente" })
          .getAttribute("href"),
      ).toBe(phone);
      expect(
        screen.queryByRole("button", { name: "Recolher pedido #001" }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    };
    assertContact("Rua exemplo, 01", "https://wa.me/5569999999999");
    ui.rerender(renderRows({ itemSummary: "Lanche", basketNumbers: [] }));
    assertContact("Rua exemplo, 01", "https://wa.me/5569999999999");
    ui.rerender(
      renderRows({
        itemSummary: "Lanche",
        basketNumbers: [],
        phone: "69988888888",
        deliveryAddress: { ...detail.destination, logradouro: "Rua do resumo" },
      }),
    );
    assertContact("Rua do resumo, 01", "https://wa.me/5569988888888");
    document.documentElement.classList.remove("dark");
  },
);
describe("DEC-CATALOGO-333: entrega expansível na fila", () => {
  it.each([
    { paper: false, origin: "catalog" },
    { paper: true, origin: "catalog" },
    { paper: false, origin: "presencial" },
    { paper: true, origin: "presencial" },
  ])(
    "DEC534 uma única identidade do entregador fora do menu, papel=$paper, origem=$origin",
    async ({ paper, origin }) => {
      const orderRef =
        origin === "presencial"
          ? { kind: "presencial" as const, pedidoId: "pedido" as never }
          : order;
      const row = { ...detail, order: orderRef, dispatch, ready: false };
      const conference = {
        id: "conference",
        number: "#001",
        label: detail.customer,
        order: orderRef,
        destination: "delivery",
        version: 1,
        state: "pending",
        changed: false,
        cancelled: false,
        canAct: true,
        canServe: false,
        canAssignCourier: true,
        courierRequired: true,
        courier: {
          name: dispatch.assignedName,
          assigned: true,
          valid: true,
          version: 1,
        },
        confirmed: fact,
        released: null,
        reviewFingerprint: "f".repeat(64),
        paperPreparation: paper ? { submitted: true } : null,
        items: [
          {
            key: "food",
            name: "Lanche fictício",
            quantity: 1,
            prepared: true,
            details: [],
          },
        ],
      };
      transport.read.mockImplementation((name: string) =>
        name === "operations/fulfillment:detail"
          ? conference
          : name === "operations/paperPreparation:detail"
            ? paper
              ? {
                  phase: "handoff",
                  version: 1,
                  signature: "signature",
                  destination: "delivery",
                  complete: true,
                  received: true,
                  canReceive: true,
                  canPrepare: true,
                  canAssignCourier: true,
                  courier: dispatch.assignedName,
                  courierVersion: 1,
                  receiver: { mine: true, id: "001", name: "Ruth" },
                  receiverEligible: true,
                  items: [
                    {
                      key: "food",
                      name: "Lanche fictício",
                      quantity: 1,
                      prepared: true,
                      checked: true,
                      handoffChecked: true,
                      details: [],
                      sector: "cozinha",
                      producerOptions: [],
                    },
                  ],
                }
              : null
            : name === "operations/dispatch:detail"
              ? row
              : name === "operations/courierPeriods:available"
                ? {
                    configured: false,
                    version: 1,
                    people: [{ id: "courier", name: dispatch.assignedName }],
                  }
                : name === "operations/orderPrints:history"
                  ? []
                  : page([]),
      );
      const mounted = render(
        view(
          <DispatchRows
            rows={[row] as never}
            scope={{ ...scope, mode: "atendimento" }}
            source="queue"
            selected={{ row, source: "queue", position: 0 } as never}
            detail={row as never}
            journey="ready"
            onSelect={vi.fn()}
          />,
        ),
      );
      await screen.findByRole("button", { name: "Liberar para entrega" });
      expect(
        mounted.container.querySelectorAll("[data-order-courier-identity]"),
      ).toHaveLength(1);
      expect(
        screen.getAllByText(dispatch.assignedName, { exact: true }),
      ).toHaveLength(1);
      expect(
        screen.queryByRole("button", { name: /^Entregador Entregador/ }),
      ).toBeNull();
      expect(
        screen.getAllByRole("button", {
          name: `Alterar entregador · ${dispatch.assignedName}`,
        }),
      ).toHaveLength(1);
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each([false, true])(
    "DEC533 abre solução diretamente sem reatribuir nem repetir conferência, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      transport.read.mockImplementation((name: string) =>
        name.endsWith(":detail")
          ? {
              ...detail,
              dispatch: { ...dispatch, issue: "Maquineta sem conexão" },
            }
          : page([]),
      );
      render(view(<DeliveryIssueAction {...scope} order={order} />));
      fireEvent.click(
        screen.getByRole("button", { name: "Resolver pendência" }),
      );
      expect(screen.getByRole("textbox", { name: "Solução" })).toBeTruthy();
      expect(screen.getByText("Problema · Maquineta sem conexão")).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Registrar solução" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Escolher entregador" }),
      ).toBeNull();
      fireEvent.change(screen.getByRole("textbox", { name: "Solução" }), {
        target: { value: "Equipamento substituído" },
      });
      fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(transport.write).toHaveBeenCalledTimes(1);
      expect(transport.write).toHaveBeenCalledWith(
        "operations/dispatch:change",
        expect.objectContaining({
          action: "resolve_issue",
          order,
          expectedVersion: 1,
          note: "Equipamento substituído",
          mode: "atendimento",
        }),
      );
      document.documentElement.classList.remove("dark");
    },
  );
  it("DEC533 mantém a solução bloqueada para entregador sem permissão de atendimento", () => {
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":detail")
        ? {
            ...detail,
            dispatch: { ...dispatch, issue: "Maquineta sem conexão" },
          }
        : page([]),
    );
    render(
      view(<DispatchControl {...scope} order={order} issueOnly />, "delivery"),
    );
    expect(
      screen.getByText("Aguardando solução pelo responsável autorizado."),
    ).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Solução" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC490 abre o resultado expandido mesmo com detalhe em cache e recolhe ao trocar efetivamente de fila", async () => {
    localStorage.setItem("alvorada_order_queue_view", "grid");
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? { ...detail, dispatch }
        : name === "operations/dispatch:list"
          ? page([{ ...detail, order, dispatch }])
          : page([]),
    );
    const native = (queue: "assigned" | "en_route") =>
      view(
        <OrderSearchVisitContext.Provider value={{ order, onBack: vi.fn() }}>
          <DispatchPanel {...scope} mode="delivery" queue={queue} />
        </OrderSearchVisitContext.Provider>,
        "delivery",
      );
    const rendered = render(native("assigned"));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Recolher pedido #001" }),
      ).toBeTruthy(),
    );
    expect(
      screen.getAllByRole("article", { name: "Pedido #001" }),
    ).toHaveLength(1);
    rendered.rerender(native("en_route"));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Expandir pedido #001" }),
      ).toBeTruthy(),
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "DEC392 mantém saída no card e expõe eventos somente no Histórico do pedido, noite=%s",
    (dark) => {
      document.documentElement.classList.toggle("dark", dark);
      transport.read.mockImplementation((name: string) =>
        name === "operations/dispatch:detail"
          ? { ...detail, dispatch }
          : name === "operations/orderPrints:history"
            ? []
            : page([]),
      );
      const rendered = render(control("delivery"));
      expect(
        screen.queryByRole("list", { name: "Etapas do pedido" }),
      ).toBeNull();
      const action = screen.getByRole("button", { name: "Sair para entrega" });
      const history = screen.getByRole("button", {
        name: "Histórico do pedido",
      });
      fireEvent.click(history);
      expect(history.getAttribute("aria-expanded")).toBe("true");
      const timeline = within(history.closest("section")!).getByRole("list", {
        name: "Histórico do pedido",
      });
      expect(
        within(timeline)
          .getAllByRole("listitem")
          .map((item) => item.getAttribute("aria-label")),
      ).toEqual([
        "Entregador designado: Concluído",
        "Conferido pelo entregador: Concluído",
        "Recebido pelo entregador: Concluído",
        "Saída para entrega: Em andamento",
        "Entrega ao cliente: A seguir",
      ]);
      expect(screen.getByText("Entrega ao cliente")).toBeTruthy();
      expect(rendered.container.querySelectorAll("details")).toHaveLength(0);
      expect(screen.getByRole("button", { name: "Sair para entrega" })).toBe(
        action,
      );
      expect(transport.write).not.toHaveBeenCalled();
      document.documentElement.classList.remove("dark");
    },
  );
  it("mantém um pedido aberto, endereço e cobrança no card sem escrita ao expandir", () => {
    const cardSummary = deliveryCashSummary();
    const secondOrder = { kind: "presencial", pedidoId: "second" };
    transport.read.mockImplementation(
      (name: string, args: { order?: { pedidoId?: string } }) =>
        name === "operations/dispatch:list"
          ? page([
              { ...detail, order, dispatch, cardSummary },
              { ...detail, number: "#002", order: secondOrder, dispatch, cardSummary },
            ])
          : name === "operations/dispatch:detail"
            ? {
                ...detail,
                number: args.order?.pedidoId === "second" ? "#002" : "#001",
                cardSummary,
                dispatch,
              }
            : page([]),
    );
    render(view(<DispatchPanel {...scope} />, "delivery"));
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/dispatch:detail",
      ),
    ).toBe(true);
    const first = within(screen.getByRole("article", { name: "Pedido #001" }));
    const second = within(screen.getByRole("article", { name: "Pedido #002" }));
    fireEvent.click(first.getByRole("button", { name: "Expandir pedido #001" }));
    expect(first.getByRole("button", { name: "Recolher pedido #001" }).getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Rua exemplo, 01")).toBeTruthy();
    expect(
      within(screen.getByRole("article", { name: "Pedido #001" })).getByText(
        /Troco para/,
      ),
    ).toBeTruthy();
    fireEvent.click(second.getByRole("button", { name: "Expandir pedido #002" }));
    expect(first.getByRole("button", { name: "Expandir pedido #001" }).getAttribute("aria-expanded")).toBe("false");
    expect(second.getByRole("button", { name: "Recolher pedido #002" }).getAttribute("aria-expanded")).toBe("true");
    expect(
      within(screen.getByRole("article", { name: "Pedido #002" })).getAllByRole(
        "button",
        { name: "Sair para entrega" },
      ),
    ).toHaveLength(1);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("mantém o controle montado quando o pedido muda de fase na consulta da fila", () => {
    let present = true;
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:list"
        ? page(present ? [{ ...detail, order, dispatch }] : [])
        : name === "operations/dispatch:detail"
          ? { ...detail, dispatch }
          : page([]),
    );
    const current = render(view(<DispatchPanel {...scope} />, "delivery"));
    fireEvent.click(pedido("Pedido #001"));
    const action = screen.getByRole("button", { name: "Sair para entrega" });
    present = false;
    current.rerender(view(<DispatchPanel {...scope} />, "delivery"));
    expect(screen.getByRole("button", { name: "Sair para entrega" })).toBe(
      action,
    );
    expect(screen.queryByText("Nenhum pedido na fila de entrega")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #001" }),
    );
    expect(screen.queryByRole("article", { name: "Pedido #001" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});
describe("DEC-CATALOGO-270: atribuição, saída, entrega e problema", () => {
  it.each([
    ["en_route", "A caminho"],
    ["delivered", "Entregue"],
  ])(
    "Meus pedidos mostra %s com o termo aprovado e preserva a abertura do original",
    (stage, label) => {
      transport.read.mockImplementation(() =>
        page([
          {
            requestId: "original",
            protocol: "#000001",
            submittedAt: fact.at,
            fulfillment: "delivery",
            totalCents: 2400,
            quantity: 1,
            stage,
          },
        ]),
      );
      const select = vi.fn();
      render(
        <OrderHistoryPage
          scope={{ audience: "customer", credential: scope.credential }}
          onSelect={select}
        />,
      );
      expect(screen.getByText(new RegExp(`${label} · 01 item`))).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: /Pedido #000001/ }));
      expect(select).toHaveBeenCalledWith("original");
      expect(
        screen.queryByText(/Problema|Colaborador fictício|Entregador fictício/),
      ).toBeNull();
    },
  );
  it("cadastro oferece Entregador sem transformar um perfil existente", () => {
    expect(
      ROLE_OPTIONS.find((option) => option.value === "delivery")?.label,
    ).toBe("Entregador");
    expect(
      ROLE_OPTIONS.find((option) => option.value === "caixa")?.label,
    ).toBeTruthy();
  });
  it("consulta não atribui nem chama um pedido em preparo de pronto", () => {
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":detail") ? { ...detail, ready: false } : page([]),
    );
    render(control());
    expect(screen.queryByRole("region", { name: "Entrega" })).toBeNull();
    expect(screen.queryByText(/Delivery · Pronto/)).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each(["gerente", "atendente"])(
    "DEC413: %s altera o responsável existente usando revisão e unidade reais",
    async (role) => {
      const read = transport.read.getMockImplementation()!;
      transport.read.mockImplementation((name: string, args: unknown) =>
        name === "operations/dispatch:detail"
          ? { ...detail, dispatch }
          : name === "operations/courierPeriods:available"
            ? {
                configured: false,
                version: 0,
                people: [{ id: "replacement", name: "Entregador substituto" }],
              }
            : read(name, args),
      );
      render(control(role));
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole("button", {
          name: "Alterar entregador · Entregador fictício",
        }),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Entregador substituto" }),
      );
      await waitFor(() =>
        expect(screen.getByText("Entregador escolhido.")).toBeTruthy(),
      );
      expect(
        screen.getByText("Entregador escolhido.").closest('[role="status"]')
          ?.className,
      ).toContain("bg-emerald-50");
      expect(transport.write).toHaveBeenCalledWith(
        "operations/dispatch:change",
        expect.objectContaining({
          ...scope,
          mode: "atendimento",
          order,
          action: "assign",
          courierId: "replacement",
          expectedVersion: dispatch.version,
          operationId: "1".padStart(64, "0"),
        }),
      );
    },
  );
  it("entregador não consulta lista de colegas nem recebe ações de atribuir/solucionar", () => {
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":detail") ? { ...detail, dispatch } : page([]),
    );
    render(control("delivery"));
    expect(
      screen.getByRole("button", { name: "Sair para entrega" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Salvar/ })).toBeNull();
    expect(
      transport.read.mock.calls.some(([name]) => name.endsWith(":couriers")),
    ).toBe(false);
    expect(transport.read.mock.calls[0][1]).toEqual({
      ...scope,
      mode: "delivery",
      order,
    });
  });
  it("saída usa contexto Delivery e não exibe confirmação antes da resposta", async () => {
    let finish!: () => void;
    transport.write.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":detail") ? { ...detail, dispatch } : page([]),
    );
    render(control("delivery"));
    fireEvent.click(screen.getByRole("button", { name: "Sair para entrega" }));
    expect(screen.queryByText("A caminho")).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Sair para entrega" }).disabled).toBe(true);
    finish();
    await waitFor(() => expect(screen.getByText("A caminho")).toBeTruthy());
    expect(transport.write).toHaveBeenCalledWith(
      "operations/dispatch:change",
      expect.objectContaining({
        mode: "delivery",
        action: "depart",
        expectedVersion: 1,
        order,
      }),
    );
  });
  it("entrega física não oferece recebimento de pagamento ou conclusão integral", async () => {
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":detail")
        ? {
            ...detail,
            dispatch: { ...dispatch, state: "en_route", version: 2 },
          }
        : page([]),
    );
    render(control("delivery"));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar entrega" }));
    await waitFor(() => expect(screen.getByText("Entregue")).toBeTruthy());
    expect(transport.write).toHaveBeenCalledWith(
      "operations/dispatch:change",
      expect.objectContaining({
        action: "deliver",
        expectedVersion: 2,
        mode: "delivery",
      }),
    );
    expect(
      screen.queryByRole("button", {
        name: /Receber pagamento|Finalizar|Receber cestinha/,
      }),
    ).toBeNull();
  });
  it("resposta perdida conserva operação e revisão originais mesmo após atualização reativa", async () => {
    let version = 1;
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":detail")
        ? { ...detail, dispatch: { ...dispatch, version } }
        : page([]),
    );
    transport.write.mockRejectedValueOnce(new Error("offline"));
    const current = render(control("delivery"));
    fireEvent.click(screen.getByRole("button", { name: "Sair para entrega" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Não foi possível salvar",
      ),
    );
    const previous = transport.write.mock.calls[0][1];
    version = 2;
    current.rerender(control("delivery"));
    fireEvent.click(screen.getByRole("button", { name: "Sair para entrega" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toEqual(previous);
  });
  it("ocorrência exige descrição, impede saída e respeita redução de movimento; gerente registra solução", async () => {
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":detail")
        ? {
            ...detail,
            dispatch: { ...dispatch, issue: "Maquineta sem conexão" },
          }
        : name.endsWith(":couriers")
          ? []
          : page([]),
    );
    const current = render(control("delivery"));
    const warning = screen.getByRole("alert");
    expect(warning.textContent).toContain("Maquineta sem conexão");
    expect(warning.className).not.toMatch(/(?:^|\s)animate-pulse(?:\s|$)/);
    expect(screen.getByRole("button", { name: "Sair para entrega" }).getAttribute("aria-disabled")).toBe("true");
    expect(
      screen.queryByRole("button", { name: "Registrar solução" }),
    ).toBeNull();
    current.rerender(control("gerente"));
    fireEvent.click(screen.getByRole("button", { name: "Registrar solução" }));
    const saves = screen.getAllByRole("button", { name: /^Salvar/ });
    expect((saves.at(-1) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByRole("textbox", { name: "Solução" }), {
      target: { value: "Equipamento substituído" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: /^Salvar/ }).at(-1)!);
    await waitFor(() =>
      expect(screen.getByText("Problema resolvido")).toBeTruthy(),
    );
    expect(transport.write).toHaveBeenCalledWith(
      "operations/dispatch:change",
      expect.objectContaining({
        action: "resolve_issue",
        note: "Equipamento substituído",
        mode: "atendimento",
      }),
    );
  });
  it("revogação durante ação remove os controles privados em vez de permitir tentativa financeira", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":detail") ? { ...detail, dispatch } : page([]),
    );
    transport.write.mockRejectedValueOnce(new ConvexError("client_forbidden"));
    render(control("delivery"));
    fireEvent.click(screen.getByRole("button", { name: "Sair para entrega" }));
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Acesso não autorizado",
      ),
    );
    expect(
      screen.queryByRole("button", { name: "Sair para entrega" }),
    ).toBeNull();
  });
  it("fila filtra fases, segue cursor vazio e expande/recolhe o pedido no mesmo card", () => {
    const cardSummary = deliveryCashSummary();
    transport.read.mockImplementation(
      (
        name: string,
        args: {
          state?: string;
          origin?: string;
          paginationOpts?: { cursor: string | null };
        },
      ) =>
        name === "operations/dispatch:detail"
          ? { ...detail, cardSummary }
          : name.endsWith(":couriers")
            ? []
            : name.endsWith(":ready") && args.origin === "pdv"
              ? args.paginationOpts?.cursor === "next"
                ? page([{ ...detail, order, cardSummary }])
                : page([], false, "next")
              : page([]),
    );
    render(view(<DispatchPanel {...scope} />));
    expect(screen.queryByText("Nenhum pedido na fila de entrega")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    fireEvent.click(pedido(/Pedido #001/));
    const phone = screen.getByRole("link", { name: "Abrir WhatsApp do cliente: 69999999999" });
    expect(new URL(phone.getAttribute("href")!).hostname).toBe("wa.me");
    expect(new URL(phone.getAttribute("href")!).pathname).toMatch(/69999999999$/);
    expect(screen.getByText("Rua exemplo, 01")).toBeTruthy();
    expect(screen.getByText(/Troco para/)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Voltar para Pedidos" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Recolher pedido #001" }));
    expect(screen.getByRole("button", { name: "Expandir pedido #001" })).toBeTruthy();
    chooseDispatchQueue("A caminho");
    expect(
      transport.read.mock.calls.some(
        ([name, args]) => name.endsWith(":list") && args.state === "en_route",
      ),
    ).toBe(true);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("falha de consulta não é apresentada como fila vazia", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    transport.read.mockImplementation(() => {
      throw new ConvexError("client_forbidden");
    });
    render(view(<DispatchPanel {...scope} />, "delivery"));
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(screen.queryByText("Nenhum pedido na fila de entrega")).toBeNull();
  });
  it("nova sessão não herda seleção nem consulta fila geral como entregador", () => {
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":list")
        ? page([{ ...detail, order, dispatch }])
        : name.endsWith(":detail")
          ? { ...detail, dispatch }
          : page([]),
    );
    const current = render(view(<DispatchPanel {...scope} />, "delivery"));
    fireEvent.click(pedido(/Pedido #001/));
    expect(
      screen.getByRole("button", { name: "Sair para entrega" }),
    ).toBeTruthy();
    const credential = "b".repeat(64);
    current.rerender(
      view(
        <DispatchPanel unit="matriz" credential={credential} />,
        "delivery",
        credential,
      ),
    );
    expect(
      screen
        .getByRole("button", { name: "Expandir pedido #001" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(screen.queryByRole("button", { name: /^Entregador/ })).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name.endsWith(":ready") || name.endsWith(":couriers"),
      ),
    ).toBe(false);
    expect(transport.read.mock.calls.at(-1)?.[1]).toEqual(
      expect.objectContaining({ credential, mode: "delivery", unit: "matriz" }),
    );
  });
  it("página usa unidade do perfil; perfil sem permissão não consulta entregas", () => {
    const current = render(
      view(<DispatchPage onBack={vi.fn()} />, "delivery", scope.credential, [
        "filial-1",
      ]),
    );
    expect(transport.read).toHaveBeenCalledWith(
      "operations/finance:counts",
      expect.objectContaining({ unit: "filial-1", mode: "delivery" }),
    );
    current.rerender(view(<DispatchPage onBack={vi.fn()} />, "caixa"));
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(
      screen.queryByRole("navigation", { name: "Etapas da entrega" }),
    ).toBeNull();
  });
});

describe("DEC-278 filtros mobile das entregas", () => {
  it("aplica período e entregador em listas/contadores, mantém a seleção entre fases e reinicia o cursor", () => {
    transport.read.mockImplementation((name: string, args: { paginationOpts?: { cursor: string | null } }) =>
      name.endsWith(":couriers")
        ? [{ id: "courier", code: "003", name: "Entregador fictício" }]
        : name.endsWith(":counts")
          ? {
              assigned: 2,
              en_route: 1,
              delivered: 0,
              settlement: 0,
              finalized: 0,
            }
          : name.endsWith(":list") && args.paginationOpts?.cursor === null
            ? page([], false, "next")
            : page([]),
    );
    render(view(<DispatchPanel {...scope} />));
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name.endsWith(":list") && args.paginationOpts.cursor === "next",
      ),
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: /Período.*Filtrar/ }));
    const dialog = screen.getByRole("dialog", { name: "Filtrar entregas" });
    fireEvent.change(within(dialog).getByLabelText("Data inicial"), {
      target: { value: "2026-10-06" },
    });
    expect(
      (
        within(dialog).getByRole("button", {
          name: "Aplicar",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.change(within(dialog).getByLabelText("Data final"), {
      target: { value: "2026-10-05" },
    });
    expect(
      (
        within(dialog).getByRole("button", {
          name: "Aplicar",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    fireEvent.change(within(dialog).getByLabelText("Data final"), {
      target: { value: "2026-10-06" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "003 · Entregador fictício" }),
    );
    const before = transport.read.mock.calls.length;
    fireEvent.click(within(dialog).getByRole("button", { name: "Aplicar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Entregador fictício")).toBeTruthy();
    const filters = {
      from: "2026-10-06",
      through: "2026-10-06",
      courierId: "courier",
    };
    const fresh = transport.read.mock.calls.slice(before);
    for (const [, args] of fresh.filter(([name]) =>
      [":counts", ":list", ":ready"].some((s) => name.endsWith(s)),
    ))
      expect(args.filters).toEqual(filters);
    expect(
      fresh.some(
        ([name, args]) =>
          name.endsWith(":list") && args.paginationOpts.cursor !== null,
      ),
    ).toBe(false);
    const beforeRoute = transport.read.mock.calls.length;
    chooseDispatchQueue("A caminho");
    const routePages = transport.read.mock.calls
      .slice(beforeRoute)
      .filter(([name]) => name.endsWith(":list"))
      .map(([, args]) => args);
    expect(routePages[0]).toMatchObject({
      state: "en_route",
      filters,
      paginationOpts: { cursor: null },
    });
    expect(routePages).toContainEqual(expect.objectContaining({
      state: "en_route",
      filters,
      paginationOpts: expect.objectContaining({ cursor: "next" }),
    }));
    chooseDispatchQueue("Acerto");
    expect(
      transport.read.mock.calls
        .filter(([name]) => name === "operations/finance:settlementOutings")
        .at(-1)?.[1],
    ).toMatchObject({ credential: scope.credential, unit: scope.unit, filters });
    chooseDispatchQueue("Concluídos");
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":queue"))
        .at(-1)?.[1],
    ).toMatchObject({ view: "finalized", filters });
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("cancelar conserva filtros anteriores e limpar exige aplicar; entregador não recebe seletor de colegas", () => {
    const current = render(view(<DispatchPanel {...scope} />));
    fireEvent.click(screen.getByRole("button", { name: /Período.*Filtrar/ }));
    let dialog = screen.getByRole("dialog", { name: "Filtrar entregas" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "003 · Entregador fictício" }),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancelar" }));
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":counts"))
        .at(-1)?.[1].filters,
    ).toEqual({});
    fireEvent.click(screen.getByRole("button", { name: /Período.*Filtrar/ }));
    dialog = screen.getByRole("dialog", { name: "Filtrar entregas" });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "003 · Entregador fictício" }),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Aplicar" }));
    fireEvent.click(screen.getByRole("button", { name: /Período.*Filtrar/ }));
    dialog = screen.getByRole("dialog", { name: "Filtrar entregas" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Limpar" }));
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":counts"))
        .at(-1)?.[1].filters,
    ).toEqual({ courierId: "courier" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Aplicar" }));
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":counts"))
        .at(-1)?.[1].filters,
    ).toEqual({});
    transport.read.mockClear();
    current.rerender(view(<DispatchPanel {...scope} />, "delivery"));
    expect(
      screen.queryByRole("button", { name: /Período.*Filtrar/ }),
    ).toBeNull();
    expect(
      transport.read.mock.calls.some(([name]) => name.endsWith(":couriers")),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-331: seletor e consulta das entregas", () => {
  it("DEC599 mantém as quatro filas gerais com contadores e novidades", () => {
    queueNotices.read.mockReturnValue({
      data: {
        queues: [
          { value: "en_route", count: 1, unread: true, available: true },
        ],
      },
    });
    const original = transport.read.getMockImplementation()!;
    transport.read.mockImplementation((name: string, args: unknown) =>
      name === "operations/finance:counts"
        ? {
            assigned: 2,
            en_route: 1,
            delivered: 3,
            settlement: 4,
            finalized: 5,
          }
        : original(name, args),
    );
    render(view(<DispatchPage onBack={vi.fn()} />, "delivery"));
    expect(
      screen.getAllByRole("button", { name: "Escolher fila de Entregas" }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole("navigation", { name: "Etapas da entrega" }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Escolher fila de Entregas" }),
    );
    const dialog = screen.getByRole("dialog", { name: "Etapas de Entregas" });
    for (const [label, count] of [
      ["Prontos", 2],
      ["A caminho", 1],
      ["Acerto", 7],
      ["Concluídos", 5],
    ] as const) {
      expect(
        within(dialog).getByRole("button", { name: label }).textContent,
      ).toContain(`${count}`);
    }
    expect(
      within(dialog).getByRole("button", { name: "A caminho" }).textContent,
    ).toContain("Novo");
    fireEvent.click(within(dialog).getByRole("button", { name: "A caminho" }));
    expect(transport.read).toHaveBeenCalledWith(
      "operations/dispatch:list",
      expect.objectContaining({ state: "en_route", mode: "delivery" }),
    );
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("consulta somente as revisões das páginas apresentadas e também reconhece o contexto Delivery pai", () => {
    const first = { key: "presencial:original", revision: "rev-1" };
    const next = { key: "presencial:next", revision: "rev-2" };
    const parent = {
      ...scope,
      mode: "atendimento" as const,
      context: "delivery" as const,
    };
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts?: { cursor: string | null } }) =>
        name === "operations/dispatch:list"
          ? args.paginationOpts?.cursor
            ? page([
                {
                  ...detail,
                  order: { ...order, pedidoId: "next" },
                  noticeToken: next,
                },
              ])
            : page(
                [{ ...detail, order, noticeToken: first }],
                false,
                "next-page",
              )
          : page([]),
    );
    render(view(<DispatchPanel {...scope} noticeScope={parent} />, "delivery"));
    expect(queueNotices.viewed).toHaveBeenCalledWith(
      expect.objectContaining({ context: "dispatch", mode: "delivery" }),
      "assigned",
      [first],
    );
    expect(queueNotices.viewed).toHaveBeenCalledWith(parent, "delivery", [
      first,
    ]);
    expect(
      queueNotices.viewed.mock.calls.some(([, , tokens]) =>
        tokens?.includes(next),
      ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(queueNotices.viewed).toHaveBeenCalledWith(parent, "delivery", [
      next,
    ]);
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("DEC344 mantém só conversa da fila no cabeçalho e preserva caixa geral na navegação", () => {
    vi.mocked(OperationalStageConversations).mockImplementation(
      stageConversations.actual!,
    );
    transport.read.mockImplementation(
      (name: string, args: { state?: string }) =>
        name === "chat/native:context"
          ? { available: true, unreadCount: 0, arrivals: [], orders: [] }
          : name === "operations/stageConversations:available"
            ? true
            : name === "operations/finance:counts"
              ? {
                  assigned: 1,
                  en_route: 0,
                  delivered: 0,
                  settlement: 0,
                  finalized: 0,
                }
              : name === "operations/orderPrints:history"
                ? []
                : name === "operations/dispatch:list"
                  ? page(
                      args.state === "en_route"
                        ? []
                        : [{ ...detail, order, dispatch }],
                    )
                  : name === "operations/dispatch:detail"
                    ? { ...detail, dispatch }
                    : name === "operations/dispatch:couriers"
                      ? []
                      : page([]),
    );
    const navigate = vi.fn();
    render(
      view(
        <OperationalNavigationContext.Provider
          value={{ page: "entregas", navigate }}
        >
          <DispatchPage onBack={vi.fn()} />
        </OperationalNavigationContext.Provider>,
        "atendente",
      ),
    );
    fireEvent.click(pedido(/Pedido #001/));
    const access = within(screen.getByRole("banner")).getAllByRole("button", {
      name: /^Conversas de /,
    });
    expect(access).toHaveLength(1);
    expect(navigate).not.toHaveBeenCalled();
    expect(
      within(screen.getByRole("banner")).queryByRole("button", {
        name: "Abrir conversas",
      }),
    ).toBeNull();
    expect(
      screen.queryByRole("link", { name: "Conversar com cliente no WhatsApp" }),
    ).toBeNull();
    expect(transport.read).toHaveBeenCalledWith(
      "operations/stageConversations:available",
      scope,
    );
    chooseDispatchQueue("A caminho");
    expect(
      within(screen.getByRole("banner")).getAllByRole("button", {
        name: /^Conversas de /,
      }),
    ).toHaveLength(1);
    expect(transport.read).toHaveBeenCalledWith("operations/manualChannels:read", scope);
    expect(transport.write).not.toHaveBeenCalled();
  });
});

function pedido(name: string | RegExp) {
  const card = within(screen.getByRole("article", { name }));
  const expand = card.queryByRole("button", { name: /^Expandir pedido/ });
  if (expand) fireEvent.click(expand);
  return card.queryByRole("button", { name: /^(?:Pedido|Itens do pedido)(?:\s|$)/ })
    ?? card.getByRole("heading", { name: "Itens do pedido" });
}

describe("DEC413: primeira escolha em Prontos e responsável atual na Entrega", () => {
  afterEach(() => {
    localStorage.removeItem("alvorada_order_queue_view");
    document.documentElement.classList.remove("dark");
  });
  it.each(
    ["gerente", "atendente", "delivery"].flatMap((role) =>
      [false, true].flatMap((receiptOnly) =>
        [false, true].map((night) => [role, receiptOnly, night] as const),
      ),
    ),
  )(
    "%s sem responsável não escolhe na Entrega, resumo=%s, noite=%s",
    (role, receiptOnly, night) => {
      document.documentElement.classList.toggle("dark", night);
      render(
        view(
          <DispatchControl
            {...scope}
            order={order}
            receiptOnly={receiptOnly}
          />,
          role,
        ),
      );
      expect(screen.getByText("Aguardando entregador")).toBeTruthy();
      expect(
        screen.queryByRole("button", { name: "Escolher entregador" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: /^Alterar entregador/ }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Confirmar recebimento" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Sair para entrega" }),
      ).toBeNull();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "operations/courierPeriods:available",
        ),
      ).toBe(false);
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each(
    (["grid", "list"] as const).flatMap((layout) =>
      [false, true].map((night) => [layout, night] as const),
    ),
  )(
    "lista sem responsável usa detalhe atual em %s, noite=%s",
    (layout, night) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      document.documentElement.classList.toggle("dark", night);
      const read = transport.read.getMockImplementation()!;
      transport.read.mockImplementation((name: string, args: unknown) =>
        name === "operations/dispatch:list"
          ? page([{ ...detail, order, handoff: { ...detail.handoff, confirmed: null } }])
          : name === "operations/dispatch:detail"
            ? {
                ...detail,
                dispatch,
                handoff: { ...detail.handoff, confirmed: null },
              }
            : name === "operations/orderPrints:history"
              ? []
              : read(name, args),
      );
      render(view(<DispatchPanel {...scope} mode="delivery" />, "gerente"));
      const article = screen.getByRole("article", { name: "Pedido #001" });
      const card = within(article);
      expect(
        card.getByText("Entregador fictício", { exact: true }),
      ).toBeTruthy();
      const items = pedido("Pedido #001");
      const receive = pendingReceipt(card);
      expect(
        items.compareDocumentPosition(receive) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        card.getByRole("button", {
          name: "Alterar entregador · Entregador fictício",
        }),
      ).toBeTruthy();
      expect(
        card.queryByRole("button", { name: "Escolher entregador" }),
      ).toBeNull();
      expect(
        receiptActions(card),
      ).toHaveLength(1);
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each(
    ["en_route", "delivered", "cancelled"].flatMap((state) =>
      [false, true].map((night) => [state, night] as const),
    ),
  )("não permite troca em %s, noite=%s", (state, night) => {
    document.documentElement.classList.toggle("dark", night);
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? {
            ...detail,
            dispatch: {
              ...dispatch,
              state: state === "cancelled" ? "assigned" : state,
            },
            cancelled: state === "cancelled",
          }
        : page([]),
    );
    render(control("gerente"));
    expect(
      screen.queryByRole("button", { name: /^Alterar entregador/ }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Escolher entregador" }),
    ).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/courierPeriods:available",
      ),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC412: Pedido e recebimento antes dos dados de apoio", () => {
  afterEach(() => {
    localStorage.removeItem("alvorada_order_queue_view");
    document.documentElement.classList.remove("dark");
  });
  it.each(
    (["grid", "list"] as const).flatMap((layout) =>
      [false, true].map((night) => [layout, night] as const),
    ),
  )(
    "DEC412 ordena a entrega em %s, noite=%s sem repetir recebimento",
    (layout, night) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      document.documentElement.classList.toggle("dark", night);
      const row = {
        ...detail,
        order,
        dispatch,
        currentDelivery: true,
        handoff: { ...detail.handoff, confirmed: null },
      };
      transport.read.mockImplementation((name: string) =>
        name === "operations/dispatch:list"
          ? page([row])
          : name === "operations/dispatch:detail"
            ? row
            : name === "operations/orderPrints:history"
              ? []
              : page([]),
      );
      render(view(<DispatchPanel {...scope} mode="delivery" />, "delivery"));
      const card = within(screen.getByRole("article", { name: "Pedido #001" }));
      const expand = card.getByRole("button", { name: "Expandir pedido #001" });
      fireEvent.click(expand);
      const receiptOptions = { name: "Recebi o pedido", checked: false };
      const action = card.getByRole<HTMLButtonElement>("checkbox", receiptOptions);
      expect(action.disabled).toBe(false);
      const items = card.getByRole("heading", { name: "Itens do pedido" });
      expect(
        items.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(card.getByText("Cliente fictício")).toBeTruthy();
      expect(card.getByText("Entregador fictício")).toBeTruthy();
      expect(card.getByRole("link", { name: "Abrir rota" })).toBeTruthy();
      expect(card.getAllByRole("checkbox", receiptOptions)).toEqual([action]);
      fireEvent.click(card.getByRole("button", { name: "Recolher pedido #001" }));
      fireEvent.click(card.getByRole("button", { name: "Expandir pedido #001" }));
      expect(card.getAllByRole("checkbox", receiptOptions)).toHaveLength(1);
      expect(
        card.queryByRole("button", { name: "Sair para entrega" }),
      ).toBeNull();

      fireEvent.click(card.getByRole("button", { name: "Ações do pedido" }));
      const menu = within(screen.getByRole("dialog", { name: "Detalhes do pedido" }));
      fireEvent.click(menu.getByRole("button", { name: "Informações do pedido" }));
      expect(menu.getByRole("link", {
        name: "Abrir WhatsApp do cliente: (69) 99999-9999",
      })).toBeTruthy();
      expect(menu.getByRole("button", {
        name: "Histórico do pedido",
      }).getAttribute("aria-expanded")).toBe("false");
      expect(menu.queryByRole("checkbox", receiptOptions)).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
});

it("DEC-ERP-724 abre os itens só ao tocar e resume o Pix pago na ficha mobile de Entrega", () => {
  const payment = { totalCents: 2400, receivedCents: 2400, balanceCents: 0, received: [{ method: "pix", amountCents: 2400 }],
    remaining: [], status: "paid", tenderCents: null, changeCents: null, exactCash: false };
  const row = {
    ...detail, order, dispatch, currentDelivery: true, handoff: { ...detail.handoff, confirmed: null },
    cardSummary: { number: detail.number, itemCount: 1, deliveryPayment: payment,
      conference: { kind: "handoff", actor: { id: "001", name: "Ruth Oliveira" } },
      attendant: { id: "002", name: "Gerente de Atendimento" },
      payment: { method: "pix", onlinePaidAt: fact.at, cashChange: null, cashTenderCents: null, changeCents: null } },
    selectedPayment: { method: "credit" },
    paymentProgress: payment,
  };
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/dispatch:list") return page([row]);
    if (name === "operations/dispatch:detail") return row;
    if (name === "operations/orderPrints:history") return [];
    if (name === "venda/presencial:detail") return { itens: [] };
    return undefined;
  });
  render(view(<DeliveryStageCardScope.Provider value>
    <DeliveryOrderFooterScope.Provider value>
      <DispatchRows rows={[row] as never} scope={{ ...scope, mode: "atendimento" }} journey="delivery"
        selected={{ row, source: "delivery", position: 0 } as never} source="delivery" onSelect={vi.fn()} />
    </DeliveryOrderFooterScope.Provider>
  </DeliveryStageCardScope.Provider>, "delivery"));
  const element = screen.getByRole("article", { name: "Pedido #001" });
  const card = within(element);
  const toggle = card.getByRole("button", { name: /^Itens do pedido/ });
  expect(toggle.textContent).toContain("Itens do pedido · 01 item");
  const audit = element.querySelector("[data-order-details-audit]")!;
  expect(audit.textContent).toContain("Conferido · 001 | Ruth Oliveira");
  expect(audit.textContent).toContain("Atendimento · 002 | Gerente de Atendimento");
  expect(audit.textContent).not.toContain("01 item");
  expect(audit.querySelector("[data-order-attendant-name]")?.classList.contains("truncate")).toBe(false);
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  expect(element.querySelector("[data-delivery-stage-items-body]")).toBeNull();
  fireEvent.click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  expect(element.querySelector("[data-delivery-stage-items-body]")).toBeTruthy();
  fireEvent.click(toggle);
  expect(element.querySelector("[data-delivery-stage-items-body]")).toBeNull();
  const finance = element.querySelector("[data-order-card-delivery-finance]")!;
  expect(finance.textContent).toMatch(/^Pago · Pix Online · R\$\s*24,00$/);
  expect(card.queryByText("Forma escolhida")).toBeNull();
  expect(card.queryByText("Ver recebimento")).toBeNull();
  expect(card.queryByText("Confirme o recebimento do pedido para sair.")).toBeNull();
  expect(card.getByRole("checkbox", { name: "Recebi e conferi o pedido" })).toBeTruthy();
  expect(card.getByRole("button", { name: "Sair para entrega" }).getAttribute("aria-disabled")).toBe("true");
});

it.each([true, false])("DEC-ERP-724 exibe só os meios do saldo de Entrega, ficha móvel=%s", (mobile) => {
  const payment = {
    ...deliveryCashSummary().deliveryPayment,
    receivedCents: 500, balanceCents: detail.totalCents - 500, status: "partial",
    received: [{ method: "pix", amountCents: 500 }],
    remaining: [{ method: "credit", amountCents: 900 }, { method: "debit", amountCents: 500 },
      { method: "cash", amountCents: 500 }],
  };
  const row = { ...detail, order, dispatch, currentDelivery: true,
    cardSummary: { ...deliveryCashSummary(), deliveryPayment: payment,
      attendant: { id: "002", name: "Gerente de Atendimento" } }, paymentProgress: payment };
  transport.read.mockImplementation(name => name === "operations/dispatch:detail" ? row : undefined);
  const deliveryView = (expanded: boolean) => view(<DeliveryStageCardScope.Provider value={mobile}>
    <DeliveryOrderFooterScope.Provider value>
      <DispatchRows rows={[row] as never} scope={{ ...scope, mode: "atendimento" }} journey="delivery"
        selected={expanded ? { row, source: "delivery", position: 0 } as never : null} source="delivery" onSelect={vi.fn()} />
    </DeliveryOrderFooterScope.Provider>
  </DeliveryStageCardScope.Provider>, "delivery");
  const { rerender } = render(deliveryView(false));
  const card = screen.getByRole("article", { name: "Pedido #001" });
  const expectSingleFinanceLine = () => {
    const finance = card.querySelectorAll("[data-order-card-delivery-finance]");
    expect(finance).toHaveLength(1);
    expect(finance[0].querySelector("[data-order-card-balance] p")?.textContent)
      .toMatch(/^A receber · Maquineta \/ Dinheiro · R\$\s*19,00$/);
  };
  expectSingleFinanceLine();
  expect(card.querySelector("[data-order-details-audit]")).toBeNull();
  rerender(deliveryView(true));
  expectSingleFinanceLine();
  expect(card.querySelector("[data-order-details-audit]")?.textContent).toBe("Atendimento · 002 | Gerente de Atendimento");
  expect(within(card).getByText("Itens do pedido · 01 item")).toBeTruthy();
});

it("DEC-ERP-726 mantém cabeçalho e faixa de Acerto limpos com os detalhes recolhidos", () => {
  const payment = { totalCents: 2400, receivedCents: 2400, balanceCents: 0, received: [{ method: "credit", amountCents: 2400 }],
    remaining: [], status: "paid", tenderCents: null, changeCents: null, exactCash: false };
  const row = {
    ...detail, number: "##001", order, currentDelivery: true, dispatch: { ...dispatch, state: "delivered", storeReturn: fact },
    cardSummary: { number: detail.number, itemCount: 1, deliveryPayment: payment,
      conference: { kind: "handoff", actor: { id: "001", name: "Ruth" } },
      attendant: { id: "002", name: "Atendente fictício" } },
    selectedPayment: { method: "credit" }, paymentProgress: payment,
  };
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/dispatch:detail") return row;
    if (name === "operations/finance:detail") return {
      balanceCents: 0, storeReturn: fact, completion: { completed: false },
      settlementRequired: true, record: { presented: { fact } },
    };
    if (name === "operations/terminals:settlement") return null;
    if (name === "operations/orderPrints:history") return [];
    return undefined;
  });
  const open = vi.fn();
  const cardView = (expanded: boolean, key = "settlement") => view(<DispatchRows key={key} rows={[row] as never} scope={{ ...scope, mode: "atendimento" }}
    journey="settlement" source="settlement" selected={expanded ? { row, source: "settlement", position: 0 } as never : null}
    onSelect={open} />);
  const { rerender } = render(cardView(false));
  const card = within(screen.getByRole("article", { name: /Pedido #?001/ }));
  const heading = card.getByRole("heading", { name: "Pedido #001 · Cliente fictício" });
  expect(heading.classList.contains("truncate")).toBe(true);
  const controls = heading.parentElement!.querySelector("[data-order-card-tools]")!;
  expect(controls.classList.contains("shrink-0")).toBe(true);
  expect(within(controls as HTMLElement).getByRole("button", { name: "Checklists da ficha" })).toBeTruthy();
  expect(within(controls as HTMLElement).getByRole("button", { name: "Ações do pedido" })).toBeTruthy();
  expect(card.getByText("Entregador fictício").parentElement?.textContent).toContain("Acerto pendente");
  expect(card.queryByText(/Conferido/)).toBeNull();
  expect(card.queryByText("Atendente fictício")).toBeNull();
  expect(card.queryByText(/01 item/)).toBeNull();
  const finance = () => heading.closest("article")?.querySelector("[data-order-card-settlement-finance] p")?.textContent;
  expect(finance()).toMatch(/^Pago · Maquineta · R\$\s*24,00$/);
  expect(card.queryByText("Forma escolhida")).toBeNull();
  expect(card.queryByRole("region", { name: "Maquinetas da saída" })).toBeNull();
  const details = card.getByRole("button", { name: /^Detalhes do pedido/ });
  expect(details.getAttribute("aria-expanded")).toBe("false");
  expect(details.closest("[data-order-card-settlement-finance]")?.textContent).toContain("Pago");
  expect(card.getByRole("button", { name: "Concluir acerto" }).closest("[data-order-card-primary-action]")).toBeTruthy();
  fireEvent.click(details);
  expect(open).toHaveBeenCalledTimes(1);
  rerender(cardView(true));
  expect(card.getByRole("button", { name: /^Detalhes do pedido/ }).getAttribute("aria-expanded")).toBe("true");
  expect(finance()).toMatch(/^Pago · Maquineta · R\$\s*24,00$/);
  const audit = card.getByText(/Conferido/).closest("[data-order-details-audit]")!;
  expect(audit.textContent).toContain("Conferido · 001 | Ruth");
  expect(audit.textContent).toContain("Atendimento · 002 | Atendente fictício");
  expect(audit.textContent).not.toContain("01 item");
  expect(audit.querySelector("[data-order-attendant-name]")?.classList.contains("truncate")).toBe(false);
  expect(card.getByRole("heading", { name: "Itens do pedido · 01 item" })).toBeTruthy();
  expect(audit.closest("[data-order-card-details]")?.textContent).toContain("Rua exemplo");
  fireEvent.click(card.getByRole("button", { name: "Concluir acerto" }));
  expect(screen.getByRole("dialog", { name: "Concluir acerto" })).toBeTruthy();
  rerender(cardView(false, "back-to-settlement"));
  const reopened = within(screen.getByRole("article", { name: "Pedido #001" }));
  expect(reopened.getByRole("button", { name: /^Detalhes do pedido/ }).getAttribute("aria-expanded")).toBe("false");
  expect(reopened.queryByText(/Conferido/)).toBeNull();
});

it("DEC-ERP-726 isola a abertura, a falha e a recuperação do Histórico no Acerto", () => {
  const row = { ...detail, order, currentDelivery: true, phone: "69992720689",
    dispatch: { ...dispatch, state: "delivered", delivered: fact, storeReturn: fact },
    cardSummary: deliveryCashSummary() };
  let printingUnavailable = true;
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/dispatch:detail") return row;
    if (name === "operations/dispatch:events") return page([{
      id: "return-event", action: "return_store", note: "Volta registrada no turno", actorName: "Ruth",
      timestamp: fact.at,
    }]);
    if (name === "operations/orderPrints:history") {
      if (printingUnavailable) throw new ConvexError("client_forbidden");
      return [];
    }
    if (name === "operations/finance:events") return page([]);
    if (name === "venda/presencial:detail") return { itens: [] };
    return undefined;
  });
  const reactError = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    render(view(<DispatchRows rows={[row] as never} scope={{ ...scope, mode: "atendimento" }}
      journey="settlement" source="settlement" selected={null} onSelect={vi.fn()} />));
    const card = within(screen.getByRole("article", { name: "Pedido #001" }));
    const details = card.getByRole("button", { name: "Detalhes do pedido #001" });
    fireEvent.click(card.getByRole("button", { name: "Ações do pedido" }));
    const menu = within(screen.getByRole("dialog", { name: "Detalhes do pedido" }));
    for (const name of ["Informações do pedido", "Valores e pagamento", "Histórico do pedido", "Ações do pedido"])
      expect(menu.getByRole("button", { name }).getAttribute("aria-expanded")).toBe("false");
    expect(transport.read.mock.calls.some(([name]) => name === "operations/dispatch:events")).toBe(false);

    const history = menu.getByRole("button", { name: "Histórico do pedido" });
    fireEvent.click(history);
    expect(history.getAttribute("aria-expanded")).toBe("true");
    expect(details.getAttribute("aria-expanded")).toBe("false");
    expect(menu.getByText("Volta registrada no turno")).toBeTruthy();
    expect(menu.getByRole("alert").textContent).toBe("Não foi possível carregar as impressões do pedido.");

    printingUnavailable = false;
    fireEvent.click(menu.getByRole("button", { name: "Tentar novamente" }));
    expect(menu.queryByRole("alert")).toBeNull();
    expect(menu.getByText("Volta registrada no turno")).toBeTruthy();
    fireEvent.click(history);
    expect(history.getAttribute("aria-expanded")).toBe("false");
    expect(menu.queryByText("Volta registrada no turno")).toBeNull();
    fireEvent.click(history);
    expect(menu.getByText("Volta registrada no turno")).toBeTruthy();

    fireEvent.click(menu.getByRole("button", { name: "Informações do pedido" }));
    const phone = menu.getByRole("link", { name: "Abrir WhatsApp do cliente: (69) 99272-0689" });
    expect(phone.getAttribute("href")).toBe("https://wa.me/5569992720689");
    expect(details.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(menu.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(card.getByRole("button", { name: "Ações do pedido" }));
    const reopened = within(screen.getByRole("dialog", { name: "Detalhes do pedido" }));
    expect(reopened.getByRole("button", { name: "Histórico do pedido", expanded: false })).toBeTruthy();
    expect(reopened.getByRole("button", { name: "Informações do pedido", expanded: false })).toBeTruthy();
  } finally {
    reactError.mockRestore();
  }
});

it("DEC-ERP-726 registra a volta direto no cartão fechado, conforme a permissão", async () => {
  const row = { ...detail, order, currentDelivery: true,
    dispatch: { ...dispatch, state: "delivered", version: 7, storeReturn: null },
    cardSummary: deliveryCashSummary() };
  transport.read.mockImplementation(name => name === "operations/dispatch:detail" ? row : undefined);
  const cardView = (role: string) => view(<DispatchRows rows={[row] as never} scope={{ ...scope, mode: "atendimento" }}
    journey="returning" source="returning" selected={null} onSelect={vi.fn()} />, role);
  const { rerender } = render(cardView("atendente"));
  expect(screen.queryByRole("button", { name: "Registrar volta à loja" })).toBeNull();
  expect(screen.getByText("Retorno a registrar por Entregador fictício.")).toBeTruthy();
  rerender(cardView("gerente"));
  const card = within(screen.getByRole("article", { name: "Pedido #001" }));
  const finance = card.getByRole("button", { name: "Detalhes do pedido #001" }).closest("[data-order-card-settlement-finance]");
  expect(finance?.querySelector("p")?.textContent).toMatch(/^A receber · Dinheiro · R\$\s*24,00$/);
  expect(card.getByRole("button", { name: "Detalhes do pedido #001" }).getAttribute("aria-expanded")).toBe("false");
  fireEvent.click(card.getByRole("button", { name: "Registrar volta à loja" }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledExactlyOnceWith(
    "operations/dispatch:change",
    expect.objectContaining({ action: "return_store", order, mode: "delivery", expectedVersion: 7, operationId: expect.stringMatching(/^[0-9a-f]{64}$/) }),
  ));
});

it.each([false, true])(
  "DEC358 entregador confirma antes da saída, sem duplicar envio, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    let confirmed = false;
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? {
            ...detail,
            dispatch,
            handoff: {
              checked: fact,
              fingerprint: "f".repeat(64),
              confirmed: confirmed ? fact : null,
              numbers: ["311"],
            },
          }
        : page([]),
    );
    transport.write.mockImplementation(async () => {
      confirmed = true;
      return fact;
    });
    render(control("delivery"));
    expect(screen.getByRole("button", { name: "Sair para entrega" }).getAttribute("aria-disabled")).toBe("true");
    expect(
      screen.queryByRole("button", { name: "Recebimento para entrega" }),
    ).toBeNull();
    const confirm = pendingReceipt();
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write).toHaveBeenCalledWith(
      "operations/dispatch:confirmReceipt",
      expect.objectContaining({
        mode: "delivery",
        order,
        expectedFingerprint: "f".repeat(64),
      }),
    );
    await waitFor(() =>
      expect(
        screen
          .getByRole("button", { name: "Sair para entrega" })
          .hasAttribute("aria-disabled"),
      ).toBe(false),
    );
    document.documentElement.classList.remove("dark");
  },
);

describe("DEC372 e DEC607: recebimento na ficha de entrega", () => {
  beforeEach(() => localStorage.removeItem("alvorada_order_queue_view"));
  afterEach(() => {
    localStorage.removeItem("alvorada_order_queue_view");
    document.documentElement.classList.remove("dark");
  });
  it.each([
    ["grid", false],
    ["grid", true],
    ["list", false],
    ["list", true],
  ] as const)(
    "confirma somente após gravar, sem duplo envio, e oferece saída única em %s, noite=%s",
    async (layout, night) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      document.documentElement.classList.toggle("dark", night);
      let confirmed = false;
      let finish!: () => void;
      transport.read.mockImplementation((name: string) =>
        name === "operations/dispatch:list"
          ? page([{ ...detail, order, dispatch, handoff: { ...detail.handoff, confirmed: confirmed ? fact : null } }])
          : name === "operations/dispatch:detail"
            ? {
                ...detail,
                dispatch,
                handoff: {
                  ...detail.handoff,
                  confirmed: confirmed ? fact : null,
                },
              }
            : name === "operations/orderPrints:history"
              ? []
              : page([]),
      );
      transport.write.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = () => {
              confirmed = true;
              resolve(fact);
            };
          }),
      );
      render(view(<DispatchPanel {...scope} mode="delivery" />, "delivery"));
      const card = within(screen.getByRole("article", { name: "Pedido #001" }));
      expect(receiptActions(card)).toHaveLength(0);
      fireEvent.click(card.getByRole("button", { name: "Expandir pedido #001" }));
      const receive = pendingReceipt(card);
      expect(
        card.getAllByText("Entregador fictício", { exact: true }),
      ).toHaveLength(1);
      expect(
        card.queryByRole("button", { name: "Sair para entrega" }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
      fireEvent.click(receive);
      fireEvent.click(receive);
      expect(transport.write).toHaveBeenCalledTimes(1);
      expect(
        card.queryByText("Recebido", { exact: true, selector: "p" }),
      ).toBeNull();
      expect(screen.queryByText("Recebido.")).toBeNull();
      await act(async () => finish());
      expect(
        card.queryByText("Recebido", { exact: true, selector: "p" }),
      ).toBeNull();
      expect(screen.getByText("Recebido.")).toBeTruthy();
      expect(
        card
          .getByRole("button", { name: "Sair para entrega" })
          .hasAttribute("disabled"),
      ).toBe(false);
      expect(
        card.getAllByText("Entregador fictício", { exact: true }),
      ).toHaveLength(1);
      expect(
        card
          .getByText("Entregador fictício", { exact: true })
          .closest("[data-order-courier-identity]"),
      ).toBeTruthy();
      expect(
        card.getAllByRole("button", { name: "Sair para entrega" }),
      ).toHaveLength(1);
      expect(transport.write).toHaveBeenCalledWith(
        "operations/dispatch:confirmReceipt",
        expect.objectContaining({
          order,
          mode: "delivery",
          expectedVersion: 1,
          expectedFingerprint: "f".repeat(64),
        }),
      );
    },
  );
  it("mantém recebimento disponível após falha, sem confirmar ou liberar saída", async () => {
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? {
            ...detail,
            dispatch,
            handoff: { ...detail.handoff, confirmed: null },
          }
        : page([]),
    );
    transport.write.mockRejectedValue(new ConvexError("dispatch_conflict"));
    render(
      view(
        <DispatchControl {...scope} order={order} receiptOnly />,
        "delivery",
      ),
    );
    fireEvent.click(
      pendingReceipt(),
    );
    await screen.findByText("Pedido alterado. Revise antes de confirmar.");
    expect(
      screen.queryByText("Recebido", { exact: true, selector: "p" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Sair para entrega" }),
    ).toBeNull();
    expect(
      pendingReceipt().disabled,
    ).toBe(false);
  });
  it.each(["atendente", "caixa"])(
    "não concede recebimento ou saída ao perfil %s",
    (role) => {
      transport.read.mockReturnValue({
        ...detail,
        dispatch,
        handoff: { ...detail.handoff, confirmed: null },
      });
      render(
        view(<DispatchControl {...scope} order={order} receiptOnly />, role),
      );
      expect(
        screen.queryByRole("button", { name: "Confirmar recebimento" }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Sair para entrega" }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each([
    { ready: false },
    { dispatch: { ...dispatch, issue: "Conferir embalagem" } },
  ])(
    "não permite confirmar pedido indisponível ou com impedimento",
    (override) => {
      transport.read.mockReturnValue({
        ...detail,
        dispatch,
        handoff: { ...detail.handoff, confirmed: null },
        ...override,
      });
      render(
        view(
          <DispatchControl {...scope} order={order} receiptOnly />,
          "delivery",
        ),
      );
      const receive = pendingReceipt();
      expect(receive.hasAttribute("disabled")).toBe(true);
      fireEvent.click(receive);
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
});

describe("DEC381 próxima ação no resumo", () => {
  it.each([
    ["grid", false],
    ["grid", true],
    ["list", false],
    ["list", true],
  ] as const)(
    "DEC699 confirma volta na ficha após resposta perdida, com bloqueio de duplo envio em %s noite=%s",
    async (layout, night) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      document.documentElement.classList.toggle("dark", night);
      const returnedDispatch = {
        ...dispatch,
        version: 3,
        state: "delivered",
        departed: fact,
        delivered: fact,
        outingKey: "outing",
      };
      transport.read.mockImplementation((name: string) =>
        name === "operations/dispatch:list"
          ? page([{ ...detail, order, currentDelivery: true, dispatch: returnedDispatch }])
          : name === "operations/dispatch:detail"
            ? {
                ...detail,
                currentDelivery: true,
                dispatch: returnedDispatch,
                completion: { completed: false },
                paymentProgress: { balanceCents: 0 },
              }
            : page([]),
      );
      let finish!: (error?: Error) => void;
      transport.write.mockImplementation(
        () =>
          new Promise((resolve, reject) => {
            finish = (error) => {
              if (error) reject(error);
              else resolve({ version: 4 });
            };
          }),
      );
      render(view(
        <OrderTransferNoticeBoundary>
          <DispatchPanel {...scope} queue="delivered" />
        </OrderTransferNoticeBoundary>,
        "delivery",
      ));
      fireEvent.click(screen.getByRole("button", { name: "Expandir pedido #001" }));
      const button = screen.getByRole("button", {
        name: "Voltei à loja",
        description: "Toque no botão quando chegar à loja.",
      });
      expect(button.className).toContain("#74528c");
      expect(button.className).toContain("dark:!bg-[#c3a5dd]");
      fireEvent.click(button);
      fireEvent.click(button);
      expect(transport.write).toHaveBeenCalledTimes(1);
      expect(transport.write).toHaveBeenCalledWith(
        "operations/dispatch:change",
        expect.objectContaining({
          mode: "delivery",
          action: "return_store",
          order,
          expectedVersion: 3,
        }),
      );
      const confirmation = () => screen.queryByRole("dialog", { name: "Retorno registrado" });
      expect(confirmation()).toBeNull();
      const originalRequest = transport.write.mock.calls[0][1];
      await act(async () => finish(new Error("resposta perdida")));
      expect(await screen.findByText("Não foi possível salvar. Tente novamente.")).toBeTruthy();
      expect(confirmation()).toBeNull();
      const retry = screen.getByRole("button", { name: "Voltei à loja" });
      fireEvent.click(retry);
      fireEvent.click(retry);
      expect(transport.write).toHaveBeenCalledTimes(2);
      expect(transport.write.mock.calls[1][1]).toEqual(originalRequest);
      expect(confirmation()).toBeNull();
      await act(async () => finish());
      const notice = await screen.findByRole("dialog", { name: "Retorno registrado" });
      expect(notice.querySelector("[data-order-transfer-notice]")?.textContent).toBe("Pedido 001");
      const ok = within(notice).getByRole("button", { name: "OK" });
      const close = within(notice).getByRole("button", { name: "Fechar painel" });
      fireEvent.click(layout === "grid" ? ok : close);
      await waitFor(() => expect(confirmation()).toBeNull());
      expect(transport.write).toHaveBeenCalledTimes(2);
      localStorage.removeItem("alvorada_order_queue_view");
      document.documentElement.classList.remove("dark");
    },
  );
  it("em rota mostra apenas confirmação de entrega, com cor própria", () => {
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? {
            ...detail,
            dispatch: { ...dispatch, state: "en_route", departed: fact },
          }
        : page([]),
    );
    render(
      view(
        <DispatchControl {...scope} order={order} receiptOnly />,
        "delivery",
      ),
    );
    expect(
      screen.getByRole("button", { name: "Confirmar entrega" }).className,
    ).toContain("#176967");
    expect(
      screen.queryByRole("button", { name: "Sair para entrega" }),
    ).toBeNull();
  });
});

it("DEC382 função de entregador já autorizada confirma no card sem consultar colegas", () => {
  transport.read.mockImplementation((name: string) =>
    name === "operations/dispatch:detail"
      ? { ...detail, dispatch, handoff: { ...detail.handoff, confirmed: null } }
      : undefined,
  );
  render(
    <OperatorContext.Provider
      value={{
        ready: true,
        credential: scope.credential,
        operator: {
          operatorId: "courier",
          name: "Entregador",
          role: "producao",
          units: ["matriz"],
          functionsByUnit: [
            {
              unit: "matriz",
              functions: ["delivery"],
              shareCatalog: false,
              whatsappAttendance: false,
            },
          ],
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <DispatchControl {...scope} order={order} receiptOnly />
    </OperatorContext.Provider>,
  );
  expect(pendingReceipt().disabled).toBe(false);
  expect(transport.read.mock.calls[0][1]).toMatchObject({ mode: "delivery" });
  expect(
    transport.read.mock.calls.some(
      ([name]) => name === "operations/courierPeriods:available",
    ),
  ).toBe(false);
});

describe("DEC392: Entregador enxuto e eventos no histórico", () => {
  it.each([
    [false, "catalog"],
    [true, "catalog"],
    [false, "presencial"],
    [true, "presencial"],
  ] as const)(
    "nome atual sem repetição e eventos sob demanda, noite=%s, origem=%s",
    (night, kind) => {
      document.documentElement.classList.toggle("dark", night);
      const targetOrder =
        kind === "catalog"
          ? { kind, requestId: "request-392" }
          : { kind, pedidoId: "pedido-392" };
      const event = {
        id: "event-392",
        action: "assign",
        assignedName: "Nome atualizado",
        note: "Registro histórico de teste",
        actorName: "Operador do registro",
        timestamp: fact.at,
      };
      transport.read.mockImplementation(
        (
          name: string,
          args?: { paginationOpts?: { cursor: string | null } },
        ) => {
          if (name === "operations/dispatch:list")
            return page([
              {
                ...detail,
                order: targetOrder,
                dispatch: { ...dispatch, assignedName: "Nome anterior" },
              },
            ]);
          if (name === "operations/dispatch:detail")
            return {
              ...detail,
              dispatch: { ...dispatch, assignedName: "Nome atualizado" },
              conference: fact,
            };
          if (name === "operations/dispatch:events")
            return args?.paginationOpts?.cursor
              ? page([
                  {
                    ...event,
                    id: "event-older",
                    note: "Evento anterior preservado",
                  },
                ])
              : page([event], false, "older-392");
          if (name === "operations/courierPeriods:available")
            return {
              configured: true,
              version: 2,
              people: [{ id: "courier", name: "Nome atualizado" }],
            };
          if (name === "operations/orderPrints:history") return [];
          if (name === "venda/presencial:detail") return { itens: [] };
          return page([]);
        },
      );
      render(view(<DispatchPanel {...scope} mode="delivery" />, "gerente"));
      pedido("Pedido #001");
      const card = within(screen.getByRole("article", { name: "Pedido #001" }));
      const identity = card.getByRole("button", { name: "Alterar entregador · Nome atualizado" });
      const courier = within(identity.closest("[data-order-courier-identity]")!);
      expect(
        courier.getAllByText("Nome atualizado", { exact: true }),
      ).toHaveLength(1);
      expect(courier.queryByText("Nome anterior", { exact: true })).toBeNull();
      expect(courier.queryByText("Aguardando saída")).toBeNull();
      expect(
        courier.getByRole("button", {
          name: "Alterar entregador · Nome atualizado",
        }),
      ).toBeTruthy();
      expect(courier.queryByRole("list")).toBeNull();
      expect(courier.queryByRole("heading", { name: /Delivery/ })).toBeNull();
      expect(
        courier.queryByText(/Conferido por|Operador do registro/),
      ).toBeNull();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "operations/dispatch:events",
        ),
      ).toBe(false);
      expect(
        card.getAllByRole("button", { name: "Sair para entrega" }),
      ).toHaveLength(1);
      fireEvent.click(card.getByRole("button", { name: "Histórico" }));
      const history = within(screen.getByRole("dialog", { name: "Histórico do pedido" }));
      expect(history.getByText("Registro histórico de teste")).toBeTruthy();
      expect(history.getByText(/Operador do registro/)).toBeTruthy();
      fireEvent.click(history.getByRole("button", { name: "Carregar mais" }));
      expect(history.getByText("Evento anterior preservado")).toBeTruthy();
      expect(transport.read).toHaveBeenCalledWith(
        "operations/dispatch:events",
        expect.objectContaining({
          ...scope,
          mode: "delivery",
          order: targetOrder,
          paginationOpts: { numItems: 20, cursor: "older-392" },
        }),
      );
      expect(transport.write).not.toHaveBeenCalled();
      document.documentElement.classList.remove("dark");
    },
  );

  it("recebimento, saída e entrega atualizam apenas o resumo factual", () => {
    let received = false,
      state = "assigned";
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? {
            ...detail,
            dispatch: { ...dispatch, state },
            handoff: { ...detail.handoff, confirmed: received ? fact : null },
            conference: fact,
          }
        : page([]),
    );
    const mounted = render(control("delivery"));
    expect(screen.queryByText("Aguardando recebimento")).toBeNull();
    expect(
      pendingReceipt(),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sair para entrega" }).getAttribute("aria-disabled")).toBe("true");
    received = true;
    mounted.rerender(control("delivery"));
    expect(screen.queryByText("Aguardando saída")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Sair para entrega" }),
    ).toBeTruthy();
    state = "en_route";
    mounted.rerender(control("delivery"));
    expect(screen.getByText("A caminho", { exact: true })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Confirmar entrega" }),
    ).toBeTruthy();
    state = "delivered";
    mounted.rerender(control("delivery"));
    expect(screen.getByText("Volta à loja", { exact: true })).toBeTruthy();
    expect(screen.queryByRole("list")).toBeNull();
    expect(screen.queryByText(/Conferido por/)).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC393: entregador somente na seção e acima da ação", () => {
  it.each(
    (["grid", "list"] as const).flatMap((layout) =>
      [false, true].map((night) => [layout, night] as const),
    ),
  )(
    "DEC395: cancelado identifica somente uma vez em %s, noite=%s",
    (layout, night) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      document.documentElement.classList.toggle("dark", night);
      transport.read.mockImplementation((name: string) =>
        name === "operations/dispatch:list"
          ? page([{ ...detail, order, dispatch, cancelled: true }])
          : name === "operations/dispatch:detail"
            ? { ...detail, dispatch, cancelled: true }
            : name === "operations/orderPrints:history"
              ? []
              : page([]),
      );
      render(view(<DispatchPanel {...scope} mode="delivery" />, "delivery"));
      const card = within(screen.getByRole("article", { name: "Pedido #001" }));
      expect(
        card.getAllByText("Entregador fictício", { exact: true }),
      ).toHaveLength(1);
      const expand = card.queryByRole("button", {
        name: "Expandir pedido #001",
      });
      if (expand) fireEvent.click(expand);
      expect(
        card.getAllByText("Entregador fictício", { exact: true }),
      ).toHaveLength(1);
      expect(
        card
          .getByText("Entregador fictício", { exact: true })
          .closest("[data-order-courier-identity]"),
      ).toBeTruthy();
      expect(
        card.queryByRole("button", { name: "Confirmar recebimento" }),
      ).toBeNull();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  afterEach(() => {
    localStorage.removeItem("alvorada_order_queue_view");
    document.documentElement.classList.remove("dark");
  });
  it.each([
    [false, "en_route", "Confirmar entrega"],
    [true, "en_route", "Confirmar entrega"],
    [false, "delivered", "Voltei à loja"],
    [true, "delivered", "Voltei à loja"],
  ] as const)(
    "grade mantém nome no rodapé em noite=%s, fase=%s",
    (night, state, label) => {
      localStorage.setItem("alvorada_order_queue_view", "grid");
      document.documentElement.classList.toggle("dark", night);
      transport.read.mockImplementation((name: string) =>
        name === "operations/dispatch:list"
          ? page([{ ...detail, order, dispatch: { ...dispatch, state } }])
          : name === "operations/dispatch:detail"
            ? { ...detail, dispatch: { ...dispatch, state } }
            : name === "operations/orderPrints:history"
              ? []
              : page([]),
      );
      render(view(<DispatchPanel {...scope} mode="delivery" />, "delivery"));
      const article = screen.getByRole("article", { name: "Pedido #001" });
      const card = within(article);
      const name = card.getByText("Entregador fictício", { exact: true });
      expect(name.closest("[data-order-card-footer]")).toBeTruthy();
      expect(card.queryByRole("button", { name: label })).toBeNull();
      expect(
        card.getAllByText("Entregador fictício", { exact: true }),
      ).toHaveLength(1);
      fireEvent.click(
        card.getByRole("button", { name: "Expandir pedido #001" }),
      );
      expect(
        card.getAllByText("Entregador fictício", { exact: true }),
      ).toHaveLength(1);
      expect(
        card
          .getByText("Entregador fictício", { exact: true })
          .closest("[data-order-courier-identity]"),
      ).toBeTruthy();
      const identity = card.getByText("Entregador fictício", { exact: true });
      const action = card.getByRole("button", { name: label });
      expect(identity.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
});

describe("DEC407: CTA e estado por perfil e disponibilidade", () => {
  afterEach(() => document.documentElement.classList.remove("dark"));
  it.each([false, true])(
    "omite pendência somente com ação correspondente e mantém fechar junto ao título, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      transport.read.mockImplementation((name: string) =>
        name === "operations/dispatch:detail"
          ? {
              ...detail,
              dispatch,
              handoff: { ...detail.handoff, confirmed: null },
            }
          : page([]),
      );
      render(control("delivery"));
      expect(screen.queryByText("Aguardando recebimento")).toBeNull();
      expect(
        pendingReceipt(),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Registrar problema" }),
      );
      expect(
        screen.queryByRole("button", { name: "Registrar problema" }),
      ).toBeNull();
      const close = screen.getByRole("button", { name: "Fechar problema" });
      expect(
        screen
          .getByText("Problema", { selector: "label" })
          .parentElement?.contains(close),
      ).toBe(true);
      expect(
        screen.queryByText(
          "Texto ou áudio obrigatório. Foto e vídeo opcionais.",
        ),
      ).toBeNull();
      fireEvent.click(close);
      expect(screen.queryByLabelText("Problema")).toBeNull();
      expect(
        screen.getByRole("button", { name: "Registrar problema" }),
      ).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it.each([
    ["atendente", true, null],
    ["delivery", false, null],
    ["delivery", true, "Problema pendente"],
  ] as const)(
    "conserva estado de recebimento pendente quando papel=%s pronto=%s problema=%s",
    (role, ready, issue) => {
      transport.read.mockImplementation((name: string) =>
        name === "operations/dispatch:detail"
          ? {
              ...detail,
              ready,
              dispatch: { ...dispatch, issue },
              handoff: { ...detail.handoff, confirmed: null },
            }
          : page([]),
      );
      render(
        view(
          <DispatchControl
            {...scope}
            order={order}
          />,
          role,
        ),
      );
      expect(screen.getByText("Aguardando recebimento")).toBeTruthy();
      const receipt = screen.queryByRole<HTMLButtonElement>("checkbox", { name: "Recebi o pedido" })
        ?? screen.queryByRole<HTMLButtonElement>("button", { name: "Confirmar recebimento" });
      expect(receipt?.disabled ?? true).toBe(true);
      expect(transport.write).not.toHaveBeenCalled();
    },
  );

  it("mantém uma única indicação de recebimento confirmado sem repetir a ação", () => {
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? { ...detail, dispatch, handoff: { ...detail.handoff, confirmed: fact } }
        : page([]),
    );
    render(control("delivery"));
    const receipt = screen.getByRole<HTMLButtonElement>("checkbox", {
      name: "Recebi o pedido",
      checked: true,
    });
    expect(receipt.disabled).toBe(true);
    expect(screen.queryByRole("button", { name: "Confirmar recebimento" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC405: mídia no formulário compartilhado do Entregador", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.classList.remove("dark");
  });
  function setup(issue: string | null = null) {
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? { ...detail, dispatch: { ...dispatch, issue } }
        : name === "operations/courierPeriods:available"
          ? { configured: false, version: 0, people: [] }
          : page([]),
    );
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ attachmentId: "evidence" }),
    });
    vi.stubGlobal("fetch", fetch);
    let mediaNumber = 0;
    transport.write.mockImplementation(async (name: string) =>
      name.endsWith(":prepareUpload")
        ? {
            attachmentId:
              ++mediaNumber === 1 ? "evidence" : `evidence-${mediaNumber}`,
          }
        : {},
    );
    return fetch;
  }
  function attach(name: string, type: string) {
    fireEvent.change(screen.getByLabelText("Arquivo do motivo"), {
      target: { files: [new File(["conteudo"], name, { type })] },
    });
  }
  it.each(
    ([false, true] as const).flatMap((night) =>
      ([false, true] as const).flatMap((solution) =>
        (["image/png", "video/mp4"] as const).map(
          (type) => [night, solution, type] as const,
        ),
      ),
    ),
  )(
    "DEC408: alerta sem upload, conserva mídia e corrige motivo, noite=%s solução=%s formato=%s",
    async (night, solution, type) => {
      document.documentElement.classList.toggle("dark", night);
      const fetch = setup(solution ? "Problema pendente" : null);
      render(control(solution ? "gerente" : "delivery"));
      const label = solution ? "Solução" : "Problema";
      fireEvent.click(
        screen.getByRole("button", {
          name: `Registrar ${label.toLowerCase()}`,
        }),
      );
      expect(
        screen.queryByText(
          "Texto ou áudio obrigatório. Foto e vídeo opcionais.",
        ),
      ).toBeNull();
      const submit = screen.getByRole("button", {
        name: "Salvar",
      }) as HTMLButtonElement;
      expect(submit.disabled).toBe(true);
      attach(
        type.startsWith("image") ? "evidencia.png" : "evidencia.mp4",
        type,
      );
      const preview = screen.getByText(/^Prévia:/).textContent;
      expect(submit.disabled).toBe(false);
      expect(screen.queryByText(/^Descreva (o problema|a solução)/)).toBeNull();
      fireEvent.click(submit);
      const message = `Descreva ${solution ? "a solução" : "o problema"} por texto ou grave um áudio.`;
      expect(screen.getByText(message).getAttribute("role")).toBe("alert");
      const field = screen.getByLabelText(label);
      expect(field.getAttribute("aria-invalid")).toBe("true");
      expect(
        document.getElementById(field.getAttribute("aria-describedby")!)
          ?.textContent,
      ).toBe(message);
      expect(document.activeElement).toBe(field);
      expect(screen.getByText(/^Prévia:/).textContent).toBe(preview);
      expect(transport.write).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      if (type.startsWith("image"))
        fireEvent.change(field, { target: { value: "Ocorrência descrita" } });
      else attach("motivo.ogg", "audio/ogg");
      expect(screen.queryByText(message)).toBeNull();
      expect(field.getAttribute("aria-invalid")).toBeNull();
      expect(
        screen.getAllByText(/^Prévia:/).map((node) => node.textContent),
      ).toContain(preview);
      fireEvent.click(submit);
      await screen.findByText(
        solution ? "Problema resolvido" : "Problema registrado",
      );
      expect(transport.write).toHaveBeenCalledWith(
        "operations/dispatch:change",
        expect.objectContaining({
          action: solution ? "resolve_issue" : "report_issue",
          note: type.startsWith("image") ? "Ocorrência descrita" : "",
          attachmentIds: type.startsWith("image")
            ? ["evidence"]
            : ["evidence", "evidence-2"],
        }),
      );
    },
  );
  it("DEC408: mantém texto curto inválido e limpa alerta e rascunhos ao fechar", () => {
    setup();
    render(control("delivery"));
    fireEvent.click(screen.getByRole("button", { name: "Registrar problema" }));
    attach("evidencia.png", "image/png");
    fireEvent.change(screen.getByLabelText("Problema"), {
      target: { value: "a" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    expect(
      screen.getByText("Descreva o problema por texto ou grave um áudio."),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Fechar problema" }));
    fireEvent.click(screen.getByRole("button", { name: "Registrar problema" }));
    expect(
      screen.queryByText("Descreva o problema por texto ou grave um áudio."),
    ).toBeNull();
    expect(screen.queryByText(/^Prévia:/)).toBeNull();
    expect(
      (
        screen.getByRole("button", {
          name: "Salvar",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
  it.each([false, true])(
    "exibe quatro ações de mídia e aceita áudio sem digitar, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      setup();
      render(control("delivery"));
      fireEvent.click(
        screen.getByRole("button", { name: "Registrar problema" }),
      );
      for (const label of [
        "Tirar foto",
        "Gravar vídeo",
        "Anexar mídia",
        "Gravar áudio",
      ])
        expect(screen.getByRole("button", { name: label })).toBeTruthy();
      attach("foto.png", "image/png");
      expect(
        (screen.getByRole("button", { name: /^Salvar/ }) as HTMLButtonElement)
          .disabled,
      ).toBe(false);
      attach("motivo.ogg", "audio/ogg");
      expect(
        screen.getByLabelText("Problema").closest("[data-return-reason]")
          ?.className,
      ).not.toContain("border-primary");
      expect(
        (screen.getByRole("button", { name: /^Salvar/ }) as HTMLButtonElement)
          .disabled,
      ).toBe(false);
      fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
      await screen.findByText("Problema registrado");
      expect(transport.write).toHaveBeenCalledWith(
        "operations/reasonMedia:prepareUpload",
        expect.objectContaining({
          scope: expect.objectContaining({
            purpose: "dispatch_issue",
            mode: "delivery",
            order,
          }),
          fileName: expect.stringMatching(
            /^pedido-001_cliente-ficticio_problema-entrega_(foto|audio)_/,
          ),
        }),
      );
      expect(transport.write).toHaveBeenCalledWith(
        "operations/dispatch:change",
        expect.objectContaining({
          action: "report_issue",
          note: "",
          attachmentIds: ["evidence", "evidence-2"],
          mode: "delivery",
        }),
      );
    },
  );
  it.each([false, true])(
    "solução usa a finalidade privada correta em atendimento, noite=%s",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      setup("Problema pendente");
      render(control("gerente"));
      fireEvent.click(
        screen.getByRole("button", { name: "Registrar solução" }),
      );
      attach("solucao.ogg", "audio/ogg");
      fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
      await screen.findByText("Problema resolvido");
      expect(transport.write).toHaveBeenCalledWith(
        "operations/reasonMedia:prepareUpload",
        expect.objectContaining({
          scope: expect.objectContaining({
            purpose: "dispatch_solution",
            mode: "atendimento",
          }),
          fileName: expect.stringMatching(
            /^pedido-001_cliente-ficticio_solucao-entrega_audio_/,
          ),
        }),
      );
      expect(transport.write).toHaveBeenCalledWith(
        "operations/dispatch:change",
        expect.objectContaining({
          action: "resolve_issue",
          note: "",
          attachmentIds: ["evidence"],
        }),
      );
    },
  );
  it("falha de upload conserva o áudio para tentar novamente e cancelar limpa a reserva", async () => {
    const fetch = setup();
    fetch.mockResolvedValueOnce({ ok: false });
    render(control("delivery"));
    fireEvent.click(screen.getByRole("button", { name: "Registrar problema" }));
    attach("motivo.ogg", "audio/ogg");
    fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
    await screen.findByText("Não foi possível salvar. Tente novamente.");
    expect(
      transport.write.mock.calls.some(
        ([name]) => name === "operations/dispatch:change",
      ),
    ).toBe(false);
    expect(
      screen.getByText(
        /^Prévia: pedido-001_cliente-ficticio_problema-entrega_audio_/,
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar problema" }));
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "operations/reasonMedia:cancelUpload",
        expect.objectContaining({ attachmentId: "evidence" }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Registrar problema" }));
    expect(screen.queryByText("motivo.ogg")).toBeNull();
  });
  it("resposta perdida não troca problema por solução e reutiliza mídia operação e revisão", async () => {
    const fetch = setup();
    let issue: string | null = null,
      version = 1;
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? { ...detail, dispatch: { ...dispatch, issue, version } }
        : page([]),
    );
    let first = true;
    transport.write.mockImplementation(async (name: string) => {
      if (name.endsWith(":prepareUpload")) return { attachmentId: "evidence" };
      if (name === "operations/dispatch:change" && first) {
        first = false;
        issue = "Motivo em áudio";
        version = 2;
        throw Error("response lost");
      }
      return {};
    });
    const mounted = render(control("gerente"));
    fireEvent.click(screen.getByRole("button", { name: "Registrar problema" }));
    attach("motivo.ogg", "audio/ogg");
    fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
    await screen.findByText("Não foi possível salvar. Tente novamente.");
    const firstInput = transport.write.mock.calls.find(
      ([name]) => name === "operations/dispatch:change",
    )![1];
    mounted.rerender(control("gerente"));
    fireEvent.click(screen.getByRole("button", { name: /^Salvar/ }));
    await screen.findByText("Problema registrado");
    const attempts = transport.write.mock.calls.filter(
      ([name]) => name === "operations/dispatch:change",
    );
    expect(attempts).toHaveLength(2);
    expect(attempts[1][1]).toEqual(firstInput);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe("DEC409: conclusão do motivo no cartão sem avançar etapa", () => {
  afterEach(() => {
    localStorage.removeItem("alvorada_order_queue_view");
    document.documentElement.classList.remove("dark");
  });
  it.each(
    (["grid", "list"] as const).flatMap((layout) =>
      [false, true].flatMap((night) =>
        [false, true].map((solution) => [layout, night, solution] as const),
      ),
    ),
  )(
    "confirma e recolhe somente após resposta: %s noite=%s solução=%s",
    async (layout, night, solution) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      document.documentElement.classList.toggle("dark", night);
      let issue: string | null = solution ? "Ocorrência anterior" : null;
      let finish!: () => void;
      const read = (name: string) =>
        name === "operations/dispatch:list"
          ? page([{ ...detail, order, dispatch: { ...dispatch, issue } }])
          : name === "operations/dispatch:detail"
            ? { ...detail, dispatch: { ...dispatch, issue } }
            : name === "operations/orderPrints:history"
              ? []
              : page([]);
      transport.read.mockImplementation(read);
      transport.write.mockImplementation(
        () =>
          new Promise((resolve) => {
            finish = () => {
              resolve({ version: 2 });
            };
          }),
      );
      const element = () =>
        view(
          <CatalogOperationFeedbackProvider>
            <DispatchPanel {...scope} mode="delivery" />
          </CatalogOperationFeedbackProvider>,
          "gerente",
        );
      const rendered = render(element());
      const cardElement = screen.getByRole("article", { name: "Pedido #001" });
      const card = within(cardElement);
      if (layout === "grid")
        fireEvent.click(
          card.getByRole("button", { name: "Expandir pedido #001" }),
        );
      const openCourierActions = () => {
        fireEvent.click(card.getByRole("button", { name: "Ações do pedido" }));
        const menu = within(screen.getByRole("dialog", { name: "Ações do pedido" }));
        fireEvent.click(menu.getByRole("button", { name: "Outras ações" }));
        fireEvent.click(menu.getByRole("button", { name: "Entregador" }));
        return within(screen.getByRole("dialog", { name: "Entregador" }));
      };
      const actions = openCourierActions();
      fireEvent.click(
        actions.getByRole("button", {
          name: solution ? "Registrar solução" : "Registrar problema",
        }),
      );
      fireEvent.change(
        screen.getByLabelText(solution ? "Solução" : "Problema"),
        { target: { value: "Ocorrência registrada" } },
      );
      fireEvent.click(
        screen.getByRole("button", {
          name: "Salvar",
        }),
      );
      await screen.findByText("Salvando…");
      expect(
        screen.getByLabelText(solution ? "Solução" : "Problema"),
      ).toBeTruthy();
      expect(transport.write).toHaveBeenCalledTimes(1);
      // Subscription can refresh the card before the HTTP confirmation returns.
      issue = solution ? null : "Ocorrência registrada";
      rendered.rerender(element());
      await act(async () => finish());
      await screen.findByText(
        solution ? "Problema resolvido" : "Problema registrado",
      );
      expect(
        screen.queryByLabelText(solution ? "Solução" : "Problema"),
      ).toBeNull();
      expect(screen.queryByRole("dialog", { name: "Entregador" })).toBeNull();
      expect(cardElement.hasAttribute("data-order-card-expanded")).toBe(false);
      expect(transport.write).toHaveBeenCalledWith(
        "operations/dispatch:change",
        expect.objectContaining({
          action: solution ? "resolve_issue" : "report_issue",
          expectedVersion: 1,
        }),
      );
      expect(
        transport.write.mock.calls.some(
          ([name, args]) =>
            name === "operations/dispatch:change" &&
            ["depart", "deliver", "return_store"].includes(args.action),
        ),
      ).toBe(false);
      if (layout === "grid")
        fireEvent.click(
          card.getByRole("button", { name: "Expandir pedido #001" }),
        );
      const updated = openCourierActions();
      expect(
        updated.getByRole("button", {
          name: solution ? "Registrar problema" : "Registrar solução",
        }),
      ).toBeTruthy();
      if (!solution)
        expect(updated.getByText("Problema · Ocorrência registrada")).toBeTruthy();
    },
  );
  it("falha mantém edição e permite repetir com a mesma operação", async () => {
    transport.read.mockImplementation((name) =>
      name === "operations/dispatch:detail"
        ? { ...detail, dispatch }
        : page([]),
    );
    transport.write
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ version: 2 });
    render(
      <CatalogOperationFeedbackProvider>
        {control("delivery")}
      </CatalogOperationFeedbackProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Registrar problema" }));
    fireEvent.change(screen.getByLabelText("Problema"), {
      target: { value: "Ocorrência registrada" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByText("Não foi possível salvar. Tente novamente.");
    await waitFor(() => expect(screen.queryByText("Salvando…")).toBeNull());
    expect(
      (screen.getByLabelText("Problema") as HTMLTextAreaElement).value,
    ).toBe("Ocorrência registrada");
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByText("Problema registrado");
    expect(transport.write.mock.calls[0][1].operationId).toBe(
      transport.write.mock.calls[1][1].operationId,
    );
  });
});

it("DEC588 e DEC589 mostram a entrega pré-paga em Concluídos sem Acerto pendente no mobile", () => {
  const row = {
    ...detail,
    order,
    number: "#000002",
    currentDelivery: true,
    dispatch: { ...dispatch, state: "delivered" as const, storeReturn: fact },
    completion: { completed: true, at: fact.at },
    prepaidClosedAt: fact.at,
  };
  render(
    view(
      <DispatchRows
        rows={[row] as never}
        scope={{ ...scope, mode: "atendimento" }}
        selected={{ row, source: "assigned", position: 0 } as never}
        source="assigned"
        journey="completed"
        detail={row as never}
        onSelect={vi.fn()}
      />,
    ),
  );

  const card = within(screen.getByRole("article", { name: "Pedido #000002" }));
  expect(card.getByText("Entregue")).toBeTruthy();
  expect(card.getByText("Pago antes da saída")).toBeTruthy();
  expect(card.queryByText("Acerto pendente")).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
});

it("DEC617 muda a ficha fechada de Prontos de A conferir para Aguardando entregador após a confirmação", () => {
  const row = { ...detail, order, currentDelivery: true, ready: false, dispatch: null };
  const conference = {
    id: "conference",
    order,
    destination: "delivery",
    state: "pending",
    version: 1,
    reviewFingerprint: "v1",
    items: [],
    canAct: false,
    changed: false,
    cancelled: false,
    confirmed: null as typeof fact | null,
  };
  const read = transport.read.getMockImplementation();
  transport.read.mockImplementation((name: string, args: unknown) =>
    name === "operations/fulfillment:detail" ? conference : read?.(name, args),
  );
  const cardView = () => view(
    <DispatchRows rows={[row] as never} scope={{ ...scope, mode: "atendimento" }}
      selected={null} source="ready" journey="ready" onSelect={vi.fn()} />,
  );
  const { rerender } = render(cardView());
  const card = within(screen.getByRole("article", { name: "Pedido #001" }));
  expect(card.getByText("A conferir")).toBeTruthy();
  expect(card.queryByText("Aguardando entregador")).toBeNull();
  conference.confirmed = fact;
  rerender(cardView());
  expect(card.getByText("Aguardando entregador")).toBeTruthy();
  expect(card.queryByText("A conferir")).toBeNull();
  conference.changed = true;
  rerender(cardView());
  expect(card.getByText("A conferir")).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});

it("DEC480 Entregas usa detalhe atual na ficha retida, sem perder a expansão", () => {
  const original = {
    ...detail,
    order,
    dispatch,
    cardSummary: {
      basketNumbers: [],
      itemSummary: "Lanche",
      itemCount: 1,
      totalCents: 2400,
    },
  };
  const selected = { row: original, source: "assigned", position: 0 };
  const current = {
    ...original,
    totalCents: 6900,
    cardSummary: { ...original.cardSummary, totalCents: 6900, itemCount: 2 },
  };
  const ui = render(
    view(
      <DispatchRows
        rows={[original] as never}
        scope={{ ...scope, mode: "atendimento" }}
        selected={selected as never}
        source="assigned"
        onSelect={vi.fn()}
        detail={original as never}
      />,
    ),
  );
  const card = screen.getByRole("article", { name: "Pedido #001" });
  ui.rerender(
    view(
      <DispatchRows
        rows={[]}
        scope={{ ...scope, mode: "atendimento" }}
        selected={selected as never}
        source="assigned"
        onSelect={vi.fn()}
        detail={current as never}
      />,
    ),
  );
  expect(screen.getByRole("article", { name: "Pedido #001" })).toBe(card);
  expect(card.textContent).toMatch(/69,00/);
  expect(
    screen
      .getByRole("button", { name: "Recolher pedido #001" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  expect(transport.write).not.toHaveBeenCalled();
});

it("DEC539 Delivery mantém o expansor na coluna direita sem executar a entrega", () => {
  const original = {
    ...detail,
    order,
    dispatch,
    cardSummary: {
      itemSummary: "Lanche",
      itemCount: 1,
      basketNumbers: [],
      totalCents: 2400,
      submittedAt: fact.at,
    },
  };
  const selected = { row: original, source: "assigned", position: 0 };
  const { container } = render(
    view(
      <DispatchRows
        rows={[original] as never}
        scope={{ ...scope, mode: "atendimento" }}
        selected={selected as never}
        source="assigned"
        onSelect={vi.fn()}
        detail={original as never}
      />,
    ),
  );
  const collapse = screen.getByRole("button", { name: "Recolher pedido #001" });
  expect(
    container.querySelector("[data-order-card-status-row]")?.contains(collapse),
  ).toBe(true);
  expect(
    screen.getAllByRole("button", { name: "Recolher pedido #001" }),
  ).toHaveLength(1);
  expect(transport.write).not.toHaveBeenCalled();
});

it.each([false, true])(
  "DEC481 Entrega oculta A caminho na fila correspondente e preserva a nova etapa, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    let delivered = false;
    transport.read.mockImplementation((name: string) =>
      name === "operations/dispatch:detail"
        ? {
            ...detail,
            dispatch: {
              ...dispatch,
              state: delivered ? "delivered" : "en_route",
              departed: fact,
              delivered: delivered ? fact : null,
            },
            paymentProgress: { balanceCents: 0, confirmed: true },
          }
        : name === "operations/orderPrints:history"
          ? []
          : page([]),
    );
    const renderCard = () =>
      view(
        <OrderSummaryCard
          operational
          title="Pedido #001"
          queueStatus="A caminho"
        >
          <DispatchControl
            {...scope}
            order={order}
            inlineHandoff
            showHistory={false}
            showPayment={false}
            showChanges={false}
            showProgress={false}
          />
        </OrderSummaryCard>,
        "delivery",
      );
    const ui = render(renderCard());
    expect(screen.queryByText("A caminho", { exact: true })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Confirmar entrega" }),
    ).toBeTruthy();
    delivered = true;
    ui.rerender(renderCard());
    expect(screen.getByText("Volta à loja", { exact: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Voltei à loja" })).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
    document.documentElement.classList.remove("dark");
  },
);
