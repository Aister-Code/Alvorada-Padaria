// @vitest-environment jsdom
// Conversation transport has its own contract suite; queue fixtures remain scoped.
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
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
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import { PaymentControl, type FinanceScope } from "./PaymentControl";
import { FinanceQueue, type FinanceView } from "./FinanceQueue";
import {
  CashWorkspaceContext,
  PaymentCashVisitContext,
} from "./paymentCashVisit";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  nonce: 0,
  items: [] as Array<{ key: string; name: string; quantity: number; unitCents: number }>,
}));
const queueNotices = vi.hoisted(() => ({ viewed: vi.fn() }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("../dashboard/_lib/useOperationalQueueNotices", () => ({
  useQueueRowsViewed: queueNotices.viewed,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "operations/cashHandoff:detail" ||
          getFunctionName(ref) === "operations/dineIn:summary"
        ? null
        : getFunctionName(ref) === "operations/changes:detail"
          ? { changes: [], items: transport.items, cancelled: false, canAuthorize: false }
          : getFunctionName(ref) === "operations/orderPayment:detail"
            ? {
                ...base,
                canReceive: true,
                canEdit: false,
                preference: {
                  method: "cash",
                  cashChange: "exact",
                  cashTenderCents: null,
                },
                receivedCents: 0,
              }
            : getFunctionName(ref) === "operations/deliveryRefunds:detail"
              ? (() => {
                  const data = transport.read(
                    "operations/finance:detail",
                    args,
                  );
                  return data?.balanceCents < 0
                    ? {
                        amountCents: -data.balanceCents,
                        recordId: "record",
                        version: data.record.version,
                        deliveryOnly: false,
                        canRefund: true,
                        canUseProducts: false,
                        originalMethod: data.record.receipt.method,
                        cards: [],
                        participants: [],
                      }
                    : null;
                })()
              : transport.read(getFunctionName(ref), args),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
}));
const scope: FinanceScope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "delivery",
};
const order = { kind: "presencial" as const, pedidoId: "order" as never };
const fact = {
  actor: { operatorId: "courier", name: "Entregador", role: "delivery" },
  at: Date.now(),
};
const base = {
  order,
  number: "#000001",
  customer: "Cliente",
  totalCents: 3000,
  preference: "cash",
  delivery: true,
  ready: true,
  record: null,
  expectedCashCents: 0,
  settlementRequired: false,
  assignedName: "Entregador",
  dispatchState: "en_route",
  physicalConfirmed: false,
  basketPending: false,
  dispatchIssue: null,
};
function view(children: ReactNode, role = "delivery") {
  return (
    <OperatorContext.Provider
      value={{
        credential: scope.credential,
        ready: true,
        operator: {
          name: "Colaborador",
          operatorId: "010",
          role,
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      {children}
    </OperatorContext.Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  transport.nonce = 0;
  transport.items = [];
  transport.read.mockReturnValue(base);
  transport.write.mockResolvedValue({ version: 1 });
});
afterEach(cleanup);
it("DEC516 does not pin a Cash visit into a different queue", () => {
  transport.read.mockImplementation(() => ({
    page: [],
    isDone: true,
    continueCursor: "",
  }));
  render(
    view(
      <PaymentCashVisitContext.Provider
        value={{
          unit: "matriz",
          order,
          view: "check",
          receipt: { at: fact.at, amountCents: 1000, method: "cash" },
        }}
      >
        <FinanceQueue scope={{ ...scope, mode: "caixa" }} view="receivable" />
      </PaymentCashVisitContext.Provider>,
      "caixa",
    ),
  );
  expect(screen.queryByRole("article")).toBeNull();
  expect(
    transport.read.mock.calls.some(
      ([name]) => name === "operations/finance:detail",
    ),
  ).toBe(false);
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC516 pins the authorized Cash order beyond the first cursor and opens its payment and history", () => {
  const row = {
    ...base,
    record: {
      version: 1,
      state: "pending",
      receipt: { amountCents: 1000, method: "cash", fact },
    },
    completion: { completed: false },
    balanceCents: 2000,
  };
  transport.read.mockImplementation((name: string) =>
    name === "operations/finance:detail"
      ? row
      : name === "operations/finance:queue" ||
          name === "operations/finance:events"
        ? { page: [], isDone: true, continueCursor: "" }
        : undefined,
  );
  render(
    view(
      <CashWorkspaceContext.Provider value>
        <PaymentCashVisitContext.Provider
          value={{
            unit: "matriz",
            order,
            view: "check",
            receipt: { at: fact.at, amountCents: 1000, method: "cash" },
          }}
        >
          <FinanceQueue scope={{ ...scope, mode: "caixa" }} view="check" />
        </PaymentCashVisitContext.Provider>
      </CashWorkspaceContext.Provider>,
      "caixa",
    ),
  );
  expect(screen.getByRole("article", { name: "Pedido #000001" })).toBeTruthy();
  expect(
    screen
      .getByRole("button", { name: "Histórico do pedido" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  expect(
    screen.getByRole("button", { name: "Registrar pagamento" }),
  ).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});

describe("DEC506 retorno somente após recebimento confirmado", () => {
  it("aguarda a leitura factual, prepara próximo parcial vazio e comunica quitação sem ação de etapa", async () => {
    const registered = vi.fn();
    let current: object = base;
    transport.read.mockImplementation(() => current);
    const props = (
      <PaymentControl
        scope={scope}
        order={order}
        onPaymentRegistered={registered}
      />
    );
    const shown = render(view(props));
    fireEvent.change(screen.getByRole("combobox", { name: "Forma recebida" }), {
      target: { value: "pix" },
    });
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "1000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(registered).not.toHaveBeenCalled();
    current = {
      ...base,
      balanceCents: 2000,
      record: {
        version: 1,
        state: "pending",
        receipt: { method: "pix", amountCents: 1000, fact },
      },
    };
    shown.rerender(
      view(
        <PaymentControl
          scope={scope}
          order={order}
          onPaymentRegistered={registered}
        />,
      ),
    );
    await waitFor(() =>
      expect(registered).toHaveBeenCalledWith({
        balanceCents: 2000,
        version: 1,
      }),
    );
    const input = screen.getByLabelText(
      "Valor a receber (R$)",
    ) as HTMLInputElement;
    expect(input.value).toBe("");
    expect(input.parentElement?.dataset.orderSearchArrival).toBe("true");
    expect(document.activeElement).not.toBe(input);
    fireEvent.change(screen.getByRole("combobox", { name: "Forma recebida" }), {
      target: { value: "pix" },
    });
    fireEvent.change(input, { target: { value: "2000" } });
    transport.write.mockResolvedValueOnce({ version: 2 });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    current = {
      ...base,
      balanceCents: 0,
      record: {
        version: 2,
        state: "pending",
        receipt: { method: "pix", amountCents: 1000, fact },
        supplements: [{ method: "pix", amountCents: 2000, fact }],
      },
    };
    shown.rerender(
      view(
        <PaymentControl
          scope={scope}
          order={order}
          onPaymentRegistered={registered}
        />,
      ),
    );
    await waitFor(() =>
      expect(registered).toHaveBeenLastCalledWith({
        balanceCents: 0,
        version: 2,
      }),
    );
    expect(transport.write.mock.calls.map(([, args]) => args.action)).toEqual([
      "receive",
      "receive_supplement",
    ]);
  });
  it("resposta perdida e versão reativa nova repetem a transação original, sem receber outra vez", async () => {
    transport.write.mockRejectedValueOnce(new Error("Resposta perdida"));
    const shown = render(view(<PaymentControl scope={scope} order={order} />));
    fireEvent.change(screen.getByRole("combobox", { name: "Forma recebida" }), {
      target: { value: "pix" },
    });
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "1000" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Tentar novamente" }),
      ).toBeTruthy(),
    );
    const original = transport.write.mock.calls[0][1];
    transport.read.mockReturnValue({
      ...base,
      balanceCents: 2000,
      record: {
        version: 1,
        state: "pending",
        receipt: { method: "pix", amountCents: 1000, fact },
      },
    });
    shown.rerender(view(<PaymentControl scope={scope} order={order} />));
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toEqual(original);
  });
});

describe("DEC412: financeiro prioriza pagamento", () => {
  afterEach(() => {
    localStorage.removeItem("alvorada_order_queue_view");
    document.documentElement.classList.remove("dark");
  });
  it.each(
    (["grid", "list"] as const).flatMap((layout) =>
      [false, true].map((night) => [layout, night] as const),
    ),
  )("exibe valores e ação antes do apoio em %s, noite=%s", (layout, night) => {
    localStorage.setItem("alvorada_order_queue_view", layout);
    document.documentElement.classList.toggle("dark", night);
    const row = {
      ...base,
      balanceCents: 3000,
      completion: { completed: false },
      returnRequired: false,
      storeReturn: null,
      cardSummary: {
        phone: "69999991000",
        itemSummary: "1 × Pão",
        itemCount: 1,
        basketNumbers: [],
        payment: {
          method: "cash",
          cashChange: "exact",
          cashTenderCents: null,
          changeCents: null,
        },
      },
    };
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:queue"
        ? { page: [row], isDone: true, continueCursor: "" }
        : name === "operations/finance:detail"
          ? row
          : undefined,
    );
    render(
      view(
        <FinanceQueue scope={{ ...scope, mode: "caixa" }} view="receivable" />,
        "caixa",
      ),
    );
    const card = within(
      screen.getByRole("article", { name: "Pedido #000001" }),
    );
    const expand = card.queryByRole("button", {
      name: "Expandir pedido #000001",
    });
    if (expand) fireEvent.click(expand);
    const payment = card.getByRole("region", { name: "Pagamento" });
    // DEC495: phone belongs to the heading; conversation access has its own contract suite.
    const contact = card.getByText("69999991000");
    const action = card.getByRole("button", { name: "Receber pagamento" });
    const items = card.getByRole("button", { name: /^Pedido #000001/ });
    expect(
      contact.compareDocumentPosition(payment) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      payment.compareDocumentPosition(action) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      action.compareDocumentPosition(items) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

it.each([false, true])(
  "DEC362 recebe valor parcial por participante com a mesma autorização, noite=%s",
  async (night) => {
    document.documentElement.classList.toggle("dark", night);
    const tableScope = { ...scope, mode: "caixa" as const };
    const data = {
      ...base,
      table: true,
      delivery: false,
      totalCents: 12000,
      balanceCents: 12000,
      record: {
        version: 1,
        state: "pending",
        tableSplit: {
          totalCents: 12000,
          participants: [
            { id: "person-1", name: "Ana", amountCents: 6000 },
            { id: "person-2", name: "Bruno", amountCents: 6000 },
          ],
          fact,
        },
      },
      splitProgress: {
        needsReview: false,
        participants: [
          {
            id: "person-1",
            name: "Ana",
            amountCents: 6000,
            receivedCents: 0,
            remainingCents: 6000,
          },
          {
            id: "person-2",
            name: "Bruno",
            amountCents: 6000,
            receivedCents: 0,
            remainingCents: 6000,
          },
        ],
      },
    };
    transport.read.mockReturnValue(data);
    render(
      view(
        <PaymentControl
          scope={tableScope}
          order={order}
          showProgress={false}
          showHistory={false}
        />,
        "caixa",
      ),
    );
    expect(
      screen
        .getByRole("button", { name: "Registrar pagamento" })
        .hasAttribute("disabled"),
    ).toBe(true);
    fireEvent.change(screen.getByLabelText("Participante"), {
      target: { value: "person-1" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Forma recebida" }), {
      target: { value: "pix" },
    });
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "2500" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalled());
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      ...tableScope,
      order,
      action: "receive",
      expectedVersion: 1,
      payment: { method: "pix", participantId: "person-1", amountCents: 2500 },
    });
    document.documentElement.classList.remove("dark");
  },
);

describe("DEC-CATALOGO-349: etapa financeira no próprio título", () => {
  it.each<[FinanceView, string]>([
    ["receivable", "A receber"],
    ["check", "Conferência"],
    ["settlement", "Prestar contas"],
    ["finalized", "Finalizados"],
    ["comandas", "Comandas"],
    ["completion", "Pendências"],
  ])(
    "conserva heading/etapa %s com uma cápsula e o leitor existente",
    (stage, label) => {
      transport.read.mockImplementation((name: string) =>
        name === "operations/finance:queue"
          ? { page: [], isDone: true, continueCursor: "" }
          : undefined,
      );
      const { container } = render(
        view(<FinanceQueue scope={scope} view={stage} />),
      );
      const title = screen.getByRole("heading", { name: label, level: 2 });
      const badges = container.querySelectorAll(
        "[data-operational-queue-badge]",
      );
      expect(badges).toHaveLength(1);
      expect(title.contains(badges[0])).toBe(true);
      expect(title.textContent).toBe(label);
      expect(screen.queryByRole("heading", { name: "Financeiro" })).toBeNull();
      expect(transport.read).toHaveBeenCalledWith(
        "operations/finance:queue",
        expect.objectContaining({ ...scope, view: stage }),
      );
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("fila embutida mantém seu cabeçalho oculto sem segunda cápsula no Caixa", () => {
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:queue"
        ? { page: [], isDone: true, continueCursor: "" }
        : undefined,
    );
    const parent = {
      ...scope,
      context: "dispatch" as const,
      mode: "delivery" as const,
    };
    const { container } = render(
      view(
        <>
          <h1>Caixa</h1>
          <FinanceQueue
            scope={scope}
            view="receivable"
            parentQueueScope={parent}
          />
        </>,
      ),
    );
    expect(
      screen.getByRole("heading", { name: "Caixa", level: 1 }),
    ).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "A receber" })).toBeNull();
    expect(
      container.querySelector("[data-operational-queue-badge]"),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

it.each([false, true])(
  "DEC342: identificação e forma escolhida permanecem visíveis sem abrir Pedido, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const row = {
      ...base,
      cardSummary: {
        customerName: "Cliente",
        phone: "69999887766",
        submittedAt: 1000,
        itemCount: 2,
        itemSummary: "",
        basketNumbers: [],
        productionForwarded: false,
        payment: {
          method: "credit",
          cashChange: null,
          cashTenderCents: null,
          changeCents: null,
        },
      },
    };
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:queue"
        ? { page: [row], isDone: true, continueCursor: "" }
        : name === "operations/finance:detail"
          ? base
          : undefined,
    );
    render(view(<FinanceQueue scope={scope} view="receivable" />));
    const card = within(
      screen.getByRole("article", { name: "Pedido #000001" }),
    );
    expect(card.queryByRole("link", { name: "69999887766" })).toBeNull();
    pedido("Pedido #000001");
    expect(card.getByText("69999887766")).toBeTruthy();
    expect(
      card.getByRole("region", { name: "Pagamento" }).textContent,
    ).toContain("Crédito");
    expect(card.queryByRole("button", { name: "Pedido #000001" })).toBeNull();
    expect(
      card
        .getByRole("button", { name: /^Pedido(?: #[^\s]+ ·)? 02 itens$/ })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(
      card.queryByRole("button", { name: "Imprimir ficha da cozinha" }),
    ).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/finance:detail",
      ),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
    document.documentElement.classList.remove("dark");
  },
);

it("DEC342: mantém recebimento autorizado em outra unidade sem consultar alterações da Matriz", () => {
  const filial = { ...scope, unit: "filial" };
  transport.read.mockImplementation((name: string) =>
    name === "operations/finance:queue"
      ? { page: [base], isDone: true, continueCursor: "" }
      : name === "operations/finance:detail"
        ? base
        : undefined,
  );
  render(view(<FinanceQueue scope={filial} view="receivable" />));
  fireEvent.click(pedido("Pedido #000001"));
  {
    const button = within(
      screen.getByRole("article", { name: "Pedido #000001" }),
    ).queryByRole("button", { name: "Pagamento" });
    if (button) fireEvent.click(button);
  }
  expect(
    screen.getByRole("button", { name: "Registrar pagamento" }),
  ).toBeTruthy();
  expect(transport.read).toHaveBeenCalledWith("operations/finance:detail", {
    ...filial,
    order,
  });
  expect(
    transport.read.mock.calls.some(
      ([name]) => name === "operations/changes:detail",
    ),
  ).toBe(false);
  expect(transport.write).not.toHaveBeenCalled();
});
describe("DEC-CATALOGO-333: caixa expansível na fila", () => {
  it("DEC510 mantém o recebimento fora do histórico e lista fatos financeiros somente ao abrir", () => {
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:queue"
        ? {
            page: [base],
            isDone: true,
            continueCursor: "",
          }
        : name === "operations/finance:detail"
          ? base
          : name === "operations/finance:events"
            ? {
                page: [
                  {
                    _id: "partial",
                    action: "receive",
                    at: fact.at,
                    version: 1,
                    actor: fact.actor,
                    after: JSON.stringify({
                      receipt: { amountCents: 1000, method: "pix" },
                    }),
                  },
                ],
                isDone: true,
                continueCursor: "",
              }
            : undefined,
    );
    render(view(<FinanceQueue scope={scope} view="receivable" />));
    fireEvent.click(pedido("Pedido #000001"));
    {
      const button = within(
        screen.getByRole("article", { name: "Pedido #000001" }),
      ).queryByRole("button", { name: "Pagamento" });
      if (button) fireEvent.click(button);
    }
    const receive = screen.getByRole("button", {
      name: "Registrar pagamento",
    });
    expect(
      screen.getAllByRole("button", { name: "Histórico do pedido" }),
    ).toHaveLength(1);
    expect(screen.queryByRole("list", { name: "Etapas do pedido" })).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/finance:events",
      ),
    ).toBe(false);
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico do pedido" }),
    );
    expect(
      screen.getByRole("list", { name: "Histórico do pedido" }),
    ).toBeTruthy();
    expect(
      screen.getByText(/Pagamento recebido/).textContent?.replace(/\s/g, " "),
    ).toContain("R$ 10,00");
    expect(screen.queryByRole("list", { name: "Etapas do pedido" })).toBeNull();
    expect(screen.getByRole("button", { name: "Registrar pagamento" })).toBe(
      receive,
    );
    expect(transport.read).toHaveBeenCalledWith("operations/finance:detail", {
      ...scope,
      order,
    });
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("abre somente um formulário por vez e mantém totais no resumo", () => {
    const secondOrder = { kind: "presencial", pedidoId: "second" };
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:queue"
        ? {
            page: [base, { ...base, number: "#000002", order: secondOrder }],
            isDone: true,
            continueCursor: "",
          }
        : name === "operations/finance:detail"
          ? base
          : undefined,
    );
    render(view(<FinanceQueue scope={scope} view="receivable" />));
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/finance:detail",
      ),
    ).toBe(false);
    expect(
      screen.getByRole("article", { name: "Pedido #000001" }).textContent,
    ).toMatch(/R\$\s30,00/);
    fireEvent.click(pedido("Pedido #000001"));
    {
      const button = within(
        screen.getByRole("article", { name: "Pedido #000001" }),
      ).queryByRole("button", { name: "Pagamento" });
      if (button) fireEvent.click(button);
    }
    fireEvent.click(pedido("Pedido #000002"));
    fireEvent.click(
      within(screen.getByRole("article", { name: "Pedido #000002" })).getByRole(
        "button",
        { name: "Pagamento" },
      ),
    );
    expect(pedido("Pedido #000001").getAttribute("aria-expanded")).toBe(
      "false",
    );
    expect(pedido("Pedido #000002").getAttribute("aria-expanded")).toBe(
      "false",
    );
    expect(
      within(screen.getByRole("article", { name: "Pedido #000002" }))
        .getByRole("button", { name: "Pagamento" })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(
      screen.getAllByRole("button", { name: "Registrar pagamento" }),
    ).toHaveLength(1);
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/finance:events",
      ),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("conserva o formulário da página carregada mesmo quando o pedido sai da fila", () => {
    let present = true;
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts?: { cursor: string | null } }) =>
        name === "operations/finance:queue"
          ? args.paginationOpts?.cursor === "next"
            ? { page: present ? [base] : [], isDone: true, continueCursor: "" }
            : { page: [], isDone: !present, continueCursor: "next" }
          : name === "operations/finance:detail"
            ? base
            : undefined,
    );
    const current = render(
      view(<FinanceQueue scope={scope} view="receivable" />),
    );
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    fireEvent.click(pedido("Pedido #000001"));
    {
      const button = within(
        screen.getByRole("article", { name: "Pedido #000001" }),
      ).queryByRole("button", { name: "Pagamento" });
      if (button) fireEvent.click(button);
    }
    const action = screen.getByRole("button", {
      name: "Registrar pagamento",
    });
    present = false;
    current.rerender(view(<FinanceQueue scope={scope} view="receivable" />));
    expect(screen.getByRole("button", { name: "Registrar pagamento" })).toBe(
      action,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Recolher pedido #000001" }),
    );
    expect(
      screen.queryByRole("article", { name: "Pedido #000001" }),
    ).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});
describe("DEC-274: recebimento prático e conferência explícita", () => {
  it("DEC-276: pagamento guarda aparelho escolhido e versão da seleção, sem aceitar atualização silenciosa", async () => {
    const equipment = {
      id: "device",
      name: "Cielo A",
      brand: "Cielo",
      terminalNumber: "T-123",
      version: 2,
    };
    transport.read.mockReturnValue({
      ...base,
      preference: "credit",
      equipment: { configured: true, rows: [equipment] },
    });
    transport.write.mockRejectedValue(
      new ConvexError("terminal_payment_unavailable"),
    );
    const rendered = render(
      view(<PaymentControl scope={scope} order={order} />),
    );
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "30,00" },
    });
    fireEvent.change(screen.getByLabelText("Maquineta"), {
      target: { value: "device" },
    });
    transport.read.mockReturnValue({
      ...base,
      preference: "credit",
      equipment: { configured: true, rows: [{ ...equipment, version: 3 }] },
    });
    rendered.rerender(view(<PaymentControl scope={scope} order={order} />));
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1].payment).toMatchObject({
      method: "credit",
      equipmentId: "device",
      equipmentVersion: 2,
      terminal: "Cielo",
    });
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Selecione uma maquineta disponível e revise antes de salvar.",
      ),
    );
    expect(
      (screen.getByLabelText("Maquineta") as HTMLSelectElement).value,
    ).toBe("device");
  });
  it("DEC-276: leitura usa identificação congelada; Pix na conta segue opção independente", () => {
    const frozen = {
      ...base,
      record: {
        version: 1,
        state: "pending",
        receipt: {
          method: "credit",
          amountCents: 3000,
          terminal: "Cielo",
          fact,
          equipment: {
            id: "device",
            name: "Nome na venda",
            brand: "Cielo",
            terminalNumber: "T-OLD",
            version: 2,
          },
        },
      },
      equipment: {
        configured: true,
        rows: [
          {
            id: "device",
            name: "Nome atual",
            brand: "Cielo",
            terminalNumber: "T-NEW",
            version: 3,
          },
        ],
      },
    };
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:events"
        ? {
            page: [
              {
                _id: "receipt",
                at: fact.at,
                version: 1,
                action: "receive",
                actor: fact.actor,
                after: JSON.stringify(frozen.record),
              },
            ],
            isDone: true,
            continueCursor: "",
          }
        : frozen,
    );
    render(view(<PaymentControl scope={scope} order={order} />));
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico" }),
    );
    fireEvent.click(
      screen.getByText(/Pagamento recebido/, { selector: "summary" }),
    );
    expect(
      screen.getByText("Nome na venda · Cielo · Terminal T-OLD"),
    ).toBeTruthy();
    expect(screen.queryByText("Nome atual")).toBeNull();
    cleanup();
    transport.read.mockReturnValue({
      ...base,
      preference: "pix",
      equipment: { configured: true, rows: [] },
    });
    render(view(<PaymentControl scope={scope} order={order} />));
    expect(screen.getByRole("option", { name: "Pix na conta" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    ).toBeTruthy();
  });
  it("Caixa confere dinheiro recebido no balcão pelo valor líquido, com campo próprio", async () => {
    transport.read.mockReturnValue({
      ...base,
      delivery: false,
      expectedCashCents: 3000,
      record: {
        version: 1,
        state: "pending",
        receipt: {
          method: "cash",
          amountCents: 3000,
          tenderCents: 5000,
          changeCents: 2000,
          fact,
        },
      },
    });
    render(
      view(
        <PaymentControl scope={{ ...scope, mode: "caixa" }} order={order} />,
        "caixa",
      ),
    );
    expect(
      (screen.getByLabelText("Dinheiro conferido no Caixa") as HTMLInputElement)
        .value,
    ).toBe("30,00");
    fireEvent.change(screen.getByLabelText("Dinheiro conferido no Caixa"), {
      target: { value: "29,00" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Conferir no Caixa" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      cashCents: 2900,
      mode: "caixa",
    });
    expect(
      screen.queryByRole("button", { name: "Apresentar acerto" }),
    ).toBeNull();
  });
  it("registra forma efetiva, valor real e revisão; controles têm área mínima de toque", async () => {
    render(view(<PaymentControl scope={scope} order={order} />));
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "30,00" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Sem troco" }));
    fireEvent.change(screen.getByLabelText("Dinheiro recebido"), {
      target: { value: "50,00" },
    });
    fireEvent.change(screen.getByLabelText("Troco devolvido"), {
      target: { value: "20,00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      mode: "delivery",
      expectedVersion: 0,
      payment: { method: "cash", tenderCents: 5000, changeCents: 2000 },
    });
    expect(
      screen.getByRole("button", { name: "Registrar pagamento" }).className,
    ).toContain("min-h-[52px]");
    expect(
      within(
        screen.getByRole("combobox", { name: "Forma recebida" }),
      ).getAllByRole("option"),
    ).toHaveLength(4);
  });
  it("falha preserva preenchimento e reenvio usa a mesma chave durável", async () => {
    transport.write.mockRejectedValueOnce(new Error("Offline"));
    render(view(<PaymentControl scope={scope} order={order} />));
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "30,00" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Forma recebida" }), {
      target: { value: "pix" },
    });
    fireEvent.change(
      screen.getByLabelText("Referência da transação (opcional)"),
      { target: { value: "CONF-1" } },
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Não foi possível confirmar o recebimento",
      ),
    );
    expect(
      (
        screen.getByLabelText(
          "Referência da transação (opcional)",
        ) as HTMLInputElement
      ).value,
    ).toBe("CONF-1");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[0][1].operationId).toBe(
      transport.write.mock.calls[1][1].operationId,
    );
  });
  it("entregador apresenta valores mas não confere o próprio Caixa", () => {
    transport.read.mockReturnValue({
      ...base,
      dispatchState: "delivered",
      settlementRequired: true,
      expectedCashCents: 3000,
      record: {
        version: 1,
        state: "pending",
        receipt: { method: "cash", amountCents: 3000, fact },
      },
    });
    render(view(<PaymentControl scope={scope} order={order} />));
    expect(
      screen.getByRole("button", { name: "Apresentar acerto" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Conferir acerto da entrega" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Editar recebimento" }),
    ).toBeNull();
  });
  it("Caixa vê diferença e bloqueia fechamento enquanto houver pendência", () => {
    transport.read.mockReturnValue({
      ...base,
      settlementRequired: true,
      record: {
        version: 2,
        state: "pending",
        receipt: { method: "pix", amountCents: 3000, fact },
        checked: { differenceCents: -500, note: "Conferir numerário" },
      },
    });
    render(
      view(
        <PaymentControl scope={{ ...scope, mode: "caixa" }} order={order} />,
        "caixa",
      ),
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "Diferença no acerto",
    );
    expect(
      (
        screen.getByRole("button", {
          name: "Conferir acerto da entrega",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });
  it("conclusão projetada de legado dispensa cestinhas sem inventar pagamento", () => {
    transport.read.mockReturnValue({
      ...base,
      physicalConfirmed: true,
      basketPending: false,
      completion: { completed: true, at: null },
      record: {
        version: 3,
        state: "settled",
        saleId: "sale",
        receipt: { method: "pix", amountCents: 3000, fact },
      },
    });
    render(
      view(
        <PaymentControl scope={{ ...scope, mode: "caixa" }} order={order} />,
        "proprietaria",
      ),
    );
    expect(
      screen.getByText("Pagamento conferido · venda registrada"),
    ).toBeTruthy();
    expect(screen.queryByText("Cestinha pendente no Embalo")).toBeNull();
    expect(screen.getByText("Atendimento finalizado")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Registrar pagamento" }),
    ).toBeNull();
  });
  it("acesso revogado é informado e não usa sucesso otimista", async () => {
    transport.write.mockRejectedValue(new ConvexError("client_forbidden"));
    render(view(<PaymentControl scope={scope} order={order} />));
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "30,00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Acesso não autorizado",
      ),
    );
    expect(screen.queryByText("Salvo.")).toBeNull();
  });
  it("fila vazia intermediária conserva cursor e só mostra pedidos retornados pelo servidor", () => {
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts?: { cursor: string } }) =>
        name.endsWith(":queue")
          ? args.paginationOpts?.cursor
            ? { page: [base], isDone: true, continueCursor: "" }
            : { page: [], isDone: false, continueCursor: "next" }
          : name === "operations/dispatch:detail"
            ? {
                ...base,
                dispatch: {
                  version: 1,
                  assignedName: base.assignedName,
                  state: base.dispatchState,
                },
              }
            : name === "operations/finance:courierSettlementSummary" ? null : base,
    );
    render(view(<FinanceQueue scope={scope} view="settlement" />));
    expect(screen.queryByText("Nenhum pedido nesta etapa.")).toBeNull();
    expect(screen.queryByRole("article")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    const card = within(screen.getByRole("article", { name: "Pedido #000001" }));
    expect(card.getByText("Cliente")).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    fireEvent.click(card.getByRole("button", { name: "Expandir pedido #000001" }));
    expect(card.getByText("Cliente")).toBeTruthy();
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC-278 FinanceQueue conserva filtros nas páginas ao expandir o pedido", () => {
  it("segue página intermediária vazia e reinicia ao mudar filtro sem modificar a consulta geral", () => {
    transport.read.mockImplementation(
      (name: string, args: { paginationOpts?: { cursor: string | null } }) =>
        name.endsWith(":queue")
          ? args.paginationOpts?.cursor
            ? { page: [base], isDone: true, continueCursor: "" }
            : { page: [], isDone: false, continueCursor: "next" }
          : name.endsWith(":detail")
            ? base
            : { page: [], isDone: true, continueCursor: "" },
    );
    const filters = {
      from: "2026-10-06",
      through: "2026-10-06",
      courierId: "courier" as never,
    };
    const current = render(
      view(<FinanceQueue scope={scope} view="finalized" filters={filters} />),
    );
    expect(screen.queryByText("Nenhum pedido nesta etapa.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":queue"))
        .at(-1)?.[1],
    ).toMatchObject({ filters, paginationOpts: { cursor: "next" } });
    fireEvent.click(pedido(/Pedido #000001/));
    expect(
      screen.queryByRole("button", { name: "Voltar para Pedidos" }),
    ).toBeNull();
    fireEvent.click(pedido(/Pedido #000001/));
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":queue"))
        .at(-1)?.[1].filters,
    ).toEqual(filters);
    const before = transport.read.mock.calls.length;
    current.rerender(
      view(<FinanceQueue scope={scope} view="finalized" filters={{}} />),
    );
    const calls = transport.read.mock.calls
      .slice(before)
      .filter(([name]) => name.endsWith(":queue"));
    expect(
      calls.every(
        ([, args]) =>
          args.paginationOpts.cursor === null &&
          JSON.stringify(args.filters) === "{}",
      ),
    ).toBe(true);
    current.rerender(view(<FinanceQueue scope={scope} view="finalized" />));
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":queue"))
        .at(-1)?.[1],
    ).not.toHaveProperty("filters");
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC-279 — saída da mesa independente da cestinha", () => {
  const table = {
    id: "comanda",
    tableKey: "salao:01",
    state: "fechamento",
    version: 8,
    released: null,
  };
  const paid = {
    version: 4,
    state: "settled",
    saleId: "sale",
    receipt: { method: "pix", amountCents: 3000, fact },
    checked: { differenceCents: 0, fact },
    served: fact,
  };
  const closed = {
    ...base,
    delivery: false,
    physicalConfirmed: true,
    basketPending: true,
    comanda: table,
    record: paid,
  };
  it("saída envia versões da comanda e pagamento e repete a mesma operação após falha", async () => {
    transport.read.mockReturnValue(closed);
    transport.write.mockRejectedValueOnce(new Error("offline"));
    render(
      view(
        <PaymentControl scope={{ ...scope, mode: "caixa" }} order={order} />,
        "proprietaria",
      ),
    );
    expect(screen.getByText("Saída do cliente pendente")).toBeTruthy();
    const release = screen.getByRole("button", {
      name: "Confirmar saída e liberar mesa",
    });
    expect(release.className).toContain("min-h-11");
    fireEvent.click(release);
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain(
        "Não foi possível salvar",
      ),
    );
    fireEvent.click(release);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    const args = transport.write.mock.calls[0][1];
    expect(args).toMatchObject({
      action: "release_table",
      expectedVersion: 4,
      expectedComandaVersion: 8,
      mode: "caixa",
      order,
    });
    expect(transport.write.mock.calls[1][1]).toEqual(args);
    expect(screen.queryByText("Mesa liberada")).toBeNull();
  });
  it("não libera antes do atendimento, preparo completo ou solução do problema", () => {
    for (const patch of [
      { record: { ...paid, served: undefined } },
      { ready: false },
      { record: { ...paid, issue: "Conferir recebimento" } },
    ]) {
      transport.read.mockReturnValue({ ...closed, ...patch });
      render(
        view(
          <PaymentControl scope={{ ...scope, mode: "caixa" }} order={order} />,
          "caixa",
        ),
      );
      expect(
        (
          screen.getByRole("button", {
            name: "Confirmar saída e liberar mesa",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true);
      cleanup();
    }
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("mesa já liberada conclui sem cestinhas, cobrança ou liberação repetida", () => {
    transport.read.mockReturnValue({
      ...closed,
      comanda: { ...table, released: fact },
      completion: { completed: true, at: null },
    });
    render(
      view(
        <PaymentControl
          scope={{ ...scope, mode: "atendimento" }}
          order={order}
        />,
        "atendente",
      ),
    );
    expect(screen.getByText("Mesa liberada")).toBeTruthy();
    expect(screen.queryByText("Cestinha pendente no Embalo")).toBeNull();
    for (const name of [
      "Confirmar saída e liberar mesa",
      "Confirmar atendimento",
      "Registrar pagamento",
      "Conferir no Caixa",
    ])
      expect(screen.queryByRole("button", { name })).toBeNull();
    expect(screen.getByText("Atendimento finalizado")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("Comandas e Pendências mantêm origem, mesa e consulta independente dos filtros Delivery", () => {
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":queue")
        ? { page: [closed], isDone: true, continueCursor: "" }
        : undefined,
    );
    const rendered = render(
      view(
        <FinanceQueue scope={{ ...scope, mode: "caixa" }} view="comandas" />,
        "caixa",
      ),
    );
    expect(screen.getByRole("heading", { name: "Comandas" })).toBeTruthy();
    pedido(/Pedido #/);
    expect(screen.getByText("Salão 01 · Comanda")).toBeTruthy();
    expect(
      screen.queryByLabelText("Conferência pelo caixa: Concluído"),
    ).toBeNull();
    expect(screen.queryByText(/Próximo · Confirmar saída da mesa/)).toBeNull();
    rendered.rerender(
      view(
        <FinanceQueue scope={{ ...scope, mode: "caixa" }} view="completion" />,
        "caixa",
      ),
    );
    expect(screen.getByRole("heading", { name: "Pendências" })).toBeTruthy();
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":queue"))
        .at(-1)?.[1],
    ).toMatchObject({ view: "completion", mode: "caixa", unit: "matriz" });
    expect(
      transport.read.mock.calls
        .filter(([name]) => name.endsWith(":queue"))
        .at(-1)?.[1],
    ).not.toHaveProperty("filters");
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC-280: complemento e devolução efetiva", () => {
  it("complemento usa o saldo, conserva o pagamento anterior e envia uma ação separada", async () => {
    transport.read.mockReturnValue({
      ...base,
      balanceCents: 500,
      totalCents: 3500,
      record: {
        version: 4,
        state: "pending",
        adjustmentVersion: 1,
        receipt: {
          method: "cash",
          amountCents: 3000,
          tenderCents: 3000,
          changeCents: 0,
          fact,
        },
      },
    });
    render(view(<PaymentControl scope={scope} order={order} />));
    expect(
      screen.getByRole("region", { name: "Resumo do pagamento" }).textContent,
    ).toContain("5,00");
    expect(
      (screen.getByLabelText("Valor a receber (R$)") as HTMLInputElement).value,
    ).toBe("");
    fireEvent.change(screen.getByLabelText("Valor a receber (R$)"), {
      target: { value: "5,00" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Registrar pagamento" }),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      action: "receive_supplement",
      expectedVersion: 4,
      payment: { method: "cash", tenderCents: 500, changeCents: 0 },
    });
  });
  it("devolução exige referência e confirmação e é registrada somente pelo Caixa", async () => {
    transport.read.mockReturnValue({
      ...base,
      balanceCents: -1000,
      totalCents: 2000,
      record: {
        version: 4,
        state: "pending",
        adjustmentVersion: 1,
        receipt: { method: "pix", amountCents: 3000, fact },
      },
    });
    const current = render(
      view(<PaymentControl scope={scope} order={order} />),
    );
    expect(screen.queryByRole("button", { name: "Devolver valor" })).toBeNull();
    current.rerender(
      view(
        <PaymentControl scope={{ ...scope, mode: "caixa" }} order={order} />,
        "proprietaria",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Devolver valor" }));
    const button = screen.getByRole("button", {
      name: "Confirmar devolução realizada",
    }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Referência da devolução"), {
      target: { value: "PIX-FICTICIO" },
    });
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Confirmo que o valor foi devolvido ao cliente",
      }),
    );
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
    expect(transport.write.mock.calls[0][1]).toMatchObject({
      action: "refund",
      expectedVersion: 4,
      payment: { method: "pix", reference: "PIX-FICTICIO" },
      note: "Devolução do excedente recebido realizada",
    });
  });
});

it("DEC602 expõe a conferência em lote e libera só após a revisão da divergência", async () => {
  const cashierScope = { ...scope, mode: "caixa" as const };
  const cashOrder = { kind: "presencial" as const, pedidoId: "cash-order" };
  const rows = [
    { order, number: "000001", received: [{ method: "credit", amountCents: 5000 }], cashCents: 0, cashFund: 0 },
    { order: cashOrder, number: "000003", received: [{ method: "cash", amountCents: 4000 }], cashCents: 5000, cashFund: 1000 },
  ];
  let stage = 0;
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/finance:settlementOutings") return {
      isDone: true, page: [{
        id: "saida", courier: "Entregador 01", label: "000001", equipmentPending: false,
        orders: rows.map((row, index) => ({
          ...row, customer: "Cliente", receivedInRoute: [], cashToCheck: row.cashCents, completed: index < stage,
        })),
      }],
    };
    if (name === "operations/finance:settlementOutingReview") return {
      courier: "Entregador 01", label: "000001", snapshot: String(stage), equipment: [],
      released: stage === 2, orders: rows.map((row, index) => ({
        ...row, completed: index < stage, differenceCents: stage === 1 && index === 1 ? -500 : 0,
        problem: stage === 1 && index === 1 ? "Diferença no acerto" : null,
      })),
    };
  });
  const component = () => view(<FinanceQueue scope={cashierScope} view="settlement" cashPage />, "caixa");
  const mounted = render(component());
  expect(screen.getAllByText("Recebido")).toHaveLength(2);
  expect(screen.queryByText("Sem registro na saída")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Conferir saída" }));
  const dialog = within(screen.getByRole("dialog", { name: "Conferir saída" }));
  fireEvent.change(dialog.getByLabelText("Dinheiro contado no Caixa"), { target: { value: "4500" } });
  expect(dialog.getByText(/Falta no dinheiro contado/)).toBeTruthy();
  await act(async () => fireEvent.click(dialog.getByRole("button", { name: "Confirmar 1 pedido apto" })));
  expect(transport.write).toHaveBeenCalledWith("operations/finance:checkSettlementOuting",
    expect.objectContaining({ order, snapshot: "0", cashCounted: 4500 }));

  stage = 1;
  mounted.rerender(component());
  expect(dialog.getByText("Conferido")).toBeTruthy();
  expect(dialog.getByText(/Falta no acerto.*5,00/)).toBeTruthy();
  expect(screen.queryByText("Entregador liberado")).toBeNull();
  fireEvent.click(dialog.getByRole("button", { name: "Revisar pedido" }));
  const review = within(screen.getByRole("dialog", { name: "Revisar pedido 000003" }));
  fireEvent.change(review.getByLabelText("Dinheiro conferido no Caixa"), { target: { value: "5000" } });
  fireEvent.change(review.getByLabelText("Motivo da correção"), { target: { value: "Diferença entregue" } });
  await act(async () => fireEvent.click(review.getByRole("button", { name: "Salvar conferência do pedido" })));
  expect(transport.write).toHaveBeenLastCalledWith("operations/finance:checkSettlementOuting",
    expect.objectContaining({ order, snapshot: "1", cashCounted: 5000, reviewOrder: cashOrder, note: "Diferença entregue" }));

  stage = 2;
  mounted.rerender(component());
  fireEvent.click(screen.getByRole("button", { name: "Ver 2 pedidos em Concluídos" }));
  const completed = within(screen.getByRole("dialog", { name: "Concluídos" }));
  expect(completed.getAllByText("Conferido")).toHaveLength(2);
});

it("DEC601 Caixa confere o crédito pelo menu e continua vendo o pedido conferido na saída", async () => {
  const cashierScope = { ...scope, mode: "caixa" as const };
  const received = {
    ...base,
    number: "000001",
    totalCents: 5000,
    balanceCents: 0,
    physicalConfirmed: true,
    dispatchState: "delivered",
    storeReturn: fact,
    completion: { completed: false },
    record: { version: 2, state: "pending", receipt: { method: "credit", amountCents: 5000, fact } },
  };
  let completed = false;
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/finance:detail") {
      return completed ? {
        ...received, completion: { completed: true }, record: {
          ...received.record, version: 3, state: "finalized", saleId: "sale",
        },
      } : received;
    }
    if (name === "operations/finance:settlementOutings") return {
      isDone: true,
      page: [{
        id: "saida", courier: "Entregador 01", label: received.number,
        departedAt: null, returnedAt: fact.at,
        orders: [{
          ...received, completed, receivedInRoute: [], cashToCheck: 0, cashFund: 0,
        }],
      }],
    };
  });
  const component = () => view(<FinanceQueue scope={cashierScope} view="settlement" cashPage />, "caixa");
  const mounted = render(component());
  expect(screen.getByText("Pendente")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ações do pedido 000001" }));
  fireEvent.click(screen.getByRole("button", { name: "Conferir acerto" }));
  const panel = within(screen.getByRole("dialog", { name: "Conferir acerto da entrega" }));
  expect(panel.getByText("Recebido via").parentElement?.textContent).toContain("Crédito");
  expect(panel.getByText("Falta pagar").parentElement?.textContent).toMatch(/R\$\s*0,00/);
  expect(panel.queryByRole("button", { name: "Apresentar acerto" })).toBeNull();
  await act(async () => fireEvent.click(panel.getByRole("button", { name: "Conferir acerto da entrega" })));
  expect(transport.write).toHaveBeenCalledWith("operations/finance:change", expect.objectContaining({
    action: "check", order, mode: "caixa", cashCents: 0,
  }));

  completed = true;
  mounted.rerender(component());
  expect(panel.getByText("Atendimento finalizado")).toBeTruthy();
  fireEvent.click(panel.getByRole("button", { name: "Fechar painel" }));
  expect(screen.getByText("Conferida").closest("article")?.querySelector("details")?.open).toBe(true);
  expect(screen.getByText("Conferido")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Ações do pedido 000001" }));
  expect(screen.getByRole("button", { name: "Ver pagamento" })).toBeTruthy();
});

it("DEC601 mostra o Acerto do Entregador recolhido e expandido no padrão do Delivery", () => {
  transport.items = [{ key: "lanche", name: "Lanche da saída", quantity: 1, unitCents: 2400 }];
  const secondOrder = { ...order, pedidoId: "other" };
  const returned = {
    ...base,
    number: "000001",
    dispatchState: "delivered",
    storeReturn: fact,
    physicalConfirmed: true,
    preference: "credit",
    settlementRequired: true,
    totalCents: 2700,
    balanceCents: 0,
    completion: { completed: false },
    record: { receipt: { method: "credit", amountCents: 2700, fact } },
    cardSummary: {
      itemCount: 1,
      itemSummary: "Pedido",
      basketNumbers: [],
      charges: {
        delivery: true, deliveryKnown: true, consistent: true,
        subtotalCents: 2400, deliveryCents: 300, discountCents: 0, totalCents: 2700,
      },
      deliveryPayment: {
        totalCents: 2700, receivedCents: 2700, balanceCents: 0, status: "paid",
        received: [{ method: "credit", amountCents: 2700 }], remaining: [],
        tenderCents: null, changeCents: null, exactCash: false,
      },
    },
  };
  const linked = { ...returned, number: "000002", order: secondOrder };
  transport.read.mockImplementation((name: string, args: { order?: typeof secondOrder }) => {
    if (name === "operations/finance:queue") return { page: [returned, linked], isDone: true };
    if (name === "operations/finance:detail") return args.order?.pedidoId === "other" ? linked : returned;
    if (name === "operations/terminals:settlement") return {
      courier: returned.assignedName,
      equipment: [{
        id: "sipag", name: "Sipag", version: 1, status: "ready",
        canChoose: true, canKeep: true, orders: [
          { key: "pdv:order", number: returned.number },
          { key: "pdv:other", number: linked.number },
        ],
      }],
    };
  });
  render(view(<FinanceQueue scope={scope} view="settlement" />));

  const article = screen.getByRole("article", { name: "Pedido 000001" });
  const card = within(article);
  expect(card.getAllByText("Pago", { exact: true })).toHaveLength(1);
  expect(card.getByText("01 item")).toBeTruthy();
  expect(card.queryByRole("region", { name: "Maquinetas da saída" })).toBeNull();
  fireEvent.click(card.getByRole("button", { name: /Expandir pedido/ }));

  const finance = card.getByText("Pago", { exact: true }).closest("[data-order-card-delivery-finance]")!;
  const equipment = card.getByRole("region", { name: "Maquinetas da saída" });
  const items = article.querySelector("[data-order-card-details]");
  expect(items?.textContent).toContain("Lanche da saída");
  expect(finance.compareDocumentPosition(items!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(finance.textContent).toMatch(
    /Pago.*27,00.*Forma escolhida.*Cartão de crédito.*Subtotal.*24,00.*Entrega.*3,00.*Total do pedido.*27,00/,
  );
  expect(finance.compareDocumentPosition(equipment) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(equipment.closest("[data-order-card-action-row]")).toBeNull();
  expect(within(equipment).getByText("2 pedidos")).toBeTruthy();
  expect(within(equipment).getByRole("button", { name: "Devolver Sipag" })).toBeTruthy();
  expect(within(equipment).getByRole("button", { name: "Manter Sipag" })).toBeTruthy();
  expect(card.queryByText(/Falta pagar|Adicionar itens|Com o entregador/)).toBeNull();

  fireEvent.click(card.getByRole("button", { name: "Ações do pedido" }));
  const menu = within(screen.getByRole("dialog", { name: "Detalhes do pedido" }));
  expect(menu.getByRole("button", { name: "Histórico da saída" })).toBeTruthy();
  expect(menu.queryByRole("button", { name: /Corrigir/ })).toBeNull();
  fireEvent.click(menu.getByRole("button", { name: "Fechar painel" }));
  fireEvent.click(within(equipment).getByRole("button", { name: "Ver pedido 000002" }));
  expect(card.queryByRole("region", { name: "Maquinetas da saída" })).toBeNull();
  const linkedCard = within(screen.getByRole("article", { name: "Pedido 000002" }));
  fireEvent.click(linkedCard.getByRole("button", { name: /Recolher pedido/ }));
  expect(linkedCard.getAllByText("Pago", { exact: true })).toHaveLength(1);
  expect(linkedCard.queryByRole("region", { name: "Maquinetas da saída" })).toBeNull();
});

describe("DEC-CATALOGO-331: consulta financeira integrada às entregas", () => {
  it("não reconhece revisão do detalhe financeiro que falhou ao ser apresentado", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const token = { key: "presencial:order", revision: "failed-detail" };
    const parent = {
      ...scope,
      context: "dispatch" as const,
      mode: "delivery" as const,
    };
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:queue"
        ? { page: [base], isDone: true, continueCursor: "" }
        : name === "operations/finance:detail"
          ? (() => {
              throw new ConvexError("client_forbidden");
            })()
          : undefined,
    );
    render(
      view(
        <FinanceQueue
          scope={scope}
          view="settlement"
          parentQueueScope={parent}
        />,
      ),
    );
    queueNotices.viewed.mockClear();
    fireEvent.click(pedido(/Pedido #000001/));
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    expect(
      queueNotices.viewed.mock.calls.some(([, , tokens]) =>
        tokens?.includes(token),
      ),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("reconhece a revisão exibida na lista e depois no detalhe sem duplicar o título da fila", () => {
    const noticeToken = { key: "presencial:order", revision: "finance-list" };
    const detailToken = { ...noticeToken, revision: "finance-detail" };
    const parent = {
      ...scope,
      context: "dispatch" as const,
      mode: "delivery" as const,
    };
    const outer = {
      ...scope,
      context: "delivery" as const,
      mode: "atendimento" as const,
    };
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:queue"
        ? { page: [{ ...base, noticeToken }], isDone: true, continueCursor: "" }
        : name === "operations/finance:detail"
          ? { ...base, noticeToken: detailToken }
          : undefined,
    );
    render(
      view(
        <FinanceQueue
          scope={scope}
          view="settlement"
          parentQueueScope={parent}
          outerQueueScope={outer}
        />,
      ),
    );
    expect(
      screen.queryByRole("heading", { name: "Prestar contas" }),
    ).toBeNull();
    expect(queueNotices.viewed).toHaveBeenCalledWith(parent, "settlement", [
      noticeToken,
    ]);
    expect(queueNotices.viewed).toHaveBeenCalledWith(
      outer,
      "delivery",
      [noticeToken],
      true,
    );
    fireEvent.click(pedido(/Pedido #000001/));
    expect(
      screen.getByRole("article", { name: "Pedido #000001" }),
    ).toBeTruthy();
    expect(queueNotices.viewed).toHaveBeenCalledWith(
      parent,
      "settlement",
      [detailToken],
      true,
    );
    expect(queueNotices.viewed).toHaveBeenCalledWith(
      outer,
      "delivery",
      [detailToken],
      true,
    );
    expect(transport.write).not.toHaveBeenCalled();
  });

  it("preserva o cabeçalho próprio do Caixa e não reconhece arquivo finalizado como novidade da fila Delivery", () => {
    const noticeToken = { key: "presencial:order", revision: "history" };
    const outer = {
      ...scope,
      context: "delivery" as const,
      mode: "atendimento" as const,
    };
    transport.read.mockImplementation((name: string) =>
      name.endsWith(":queue")
        ? { page: [{ ...base, noticeToken }], isDone: true, continueCursor: "" }
        : undefined,
    );
    render(
      view(
        <FinanceQueue scope={scope} view="finalized" outerQueueScope={outer} />,
      ),
    );
    expect(screen.getByRole("heading", { name: "Finalizados" })).toBeTruthy();
    expect(queueNotices.viewed).toHaveBeenCalledWith(
      outer,
      "delivery",
      [noticeToken],
      false,
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("DEC-CATALOGO-335 — consulta financeira", () => {
  it("busca no servidor e reinicia a página sem conservar pedido expandido fora da consulta", () => {
    transport.read.mockImplementation(
      (
        name: string,
        args: { search?: string; paginationOpts?: { cursor: string | null } },
      ) =>
        name === "operations/finance:queue"
          ? {
              page: args.search ? [] : [base],
              isDone: Boolean(args.search || args.paginationOpts?.cursor),
              continueCursor: "next",
            }
          : name === "operations/finance:detail"
            ? base
            : undefined,
    );
    render(view(<FinanceQueue scope={scope} view="receivable" />));
    fireEvent.click(pedido("Pedido #000001"));
    {
      const button = within(
        screen.getByRole("article", { name: "Pedido #000001" }),
      ).queryByRole("button", { name: "Pagamento" });
      if (button) fireEvent.click(button);
    }
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Nome, celular ou pedido" }),
      { target: { value: "(69) 99999-1111" } },
    );
    expect(transport.read).toHaveBeenLastCalledWith(
      "operations/finance:queue",
      expect.objectContaining({
        search: "(69) 99999-1111",
        paginationOpts: { numItems: 20, cursor: null },
        credential: scope.credential,
        unit: scope.unit,
        mode: scope.mode,
      }),
    );
    expect(screen.queryByRole("button", { name: "Pedido #000001" })).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
});

function pedido(name: string | RegExp) {
  const card = within(screen.getByRole("article", { name }));
  const expand = card.queryByRole("button", { name: /^Expandir pedido/ });
  if (expand) fireEvent.click(expand);
  return card.getByRole("button", { name: /^Pedido(?:\s|$)/ });
}

describe("DEC354 devoluções e operação financeira estável", () => {
  it.each([false, true])(
    "pedido expandido acompanha a conferência ao sair da fila, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      window.matchMedia = vi.fn().mockReturnValue({
        matches: true,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      });
      const initial = {
        ...base,
        totalCents: 2000,
        balanceCents: 0,
        refundStatus: { stage: "check" as const, amountCents: 1000 },
        record: {
          version: 5,
          state: "pending",
          adjustmentVersion: 1,
          receipt: { method: "pix", amountCents: 3000, fact },
          refunds: [
            { method: "pix", amountCents: 1000, reference: "REF-354", fact },
          ],
          refundNotice: { changes: [], refundOffset: 0 },
        },
      };
      const complete = {
        ...initial,
        refundStatus: null,
        record: {
          ...initial.record,
          version: 6,
          state: "checked",
          checked: { differenceCents: 0, cashCents: 0, fact },
        },
      };
      let completed = false;
      transport.read.mockImplementation((name: string) =>
        name === "operations/finance:queue"
          ? {
              page: completed ? [] : [initial],
              isDone: true,
              continueCursor: "",
            }
          : name === "operations/finance:detail"
            ? completed
              ? complete
              : initial
            : undefined,
      );
      const component = () =>
        view(
          <FinanceQueue
            scope={{ ...scope, mode: "caixa" }}
            view="check"
            refundsOnly
          />,
          "caixa",
        );
      const current = render(component());
      fireEvent.click(pedido("Pedido #000001"));
      {
        const button = within(
          screen.getByRole("article", { name: "Pedido #000001" }),
        ).queryByRole("button", { name: "Pagamento" });
        if (button) fireEvent.click(button);
      }
      expect(screen.getByText("A conferir")).toBeTruthy();
      completed = true;
      current.rerender(component());
      expect(
        screen.getByRole("article", { name: "Pedido #000001" }),
      ).toBeTruthy();
      expect(screen.getByText("Devolução conferida")).toBeTruthy();
      expect(screen.queryByText("A conferir")).toBeNull();
      expect(screen.getByText("R$ 10,00")).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
      document.documentElement.classList.remove("dark");
    },
  );
  it("fila específica usa o pagamento confirmado e valor devido, preservando consulta existente", () => {
    const row = {
      ...base,
      totalCents: 2000,
      refundStatus: { stage: "refund", amountCents: 1000 },
      cardSummary: {
        itemSummary: "1 item",
        itemCount: 1,
        basketNumbers: [],
        payment: {
          method: "cash",
          cashChange: "exact",
          cashTenderCents: 2000,
          changeCents: 0,
          collectionAt: "delivery",
        },
      },
      record: {
        version: 4,
        state: "pending",
        adjustmentVersion: 1,
        receipt: {
          method: "pix",
          amountCents: 3000,
          tenderCents: null,
          changeCents: null,
          fact,
        },
      },
    };
    transport.read.mockImplementation((name: string) =>
      name === "operations/finance:queue"
        ? { page: [row], isDone: true, continueCursor: "" }
        : undefined,
    );
    render(
      view(
        <FinanceQueue
          scope={{ ...scope, mode: "caixa" }}
          view="check"
          refundsOnly
        />,
        "caixa",
      ),
    );
    expect(transport.read).toHaveBeenCalledWith(
      "operations/finance:queue",
      expect.objectContaining({
        mode: "caixa",
        view: "check",
        refundsOnly: true,
      }),
    );
    expect(screen.getByText("Pix")).toBeTruthy();
    expect(screen.queryByText(/Dinheiro|na entrega/)).toBeNull();
    expect(screen.getByText("R$ 10,00")).toBeTruthy();
    expect(screen.getByText("Devolução pendente")).toBeTruthy();
  });
  it("nova versão durante envio conserva bloqueio e nonce e libera somente após resposta", async () => {
    window.matchMedia = vi.fn().mockReturnValue({
      matches: true,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    let resolve!: (value: unknown) => void;
    transport.write.mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    let data = {
      ...base,
      balanceCents: -1000,
      totalCents: 2000,
      refundStatus: { stage: "refund", amountCents: 1000 },
      record: {
        version: 4,
        state: "pending",
        adjustmentVersion: 1,
        receipt: { method: "pix", amountCents: 3000, fact },
        refunds: [] as {
          method: string;
          amountCents: number;
          reference: string;
          fact: typeof fact;
        }[],
      },
    };
    transport.read.mockImplementation(() => data);
    const busy = vi.fn();
    const component = () =>
      view(
        <PaymentControl
          scope={{ ...scope, mode: "caixa" }}
          order={order}
          onBusyChange={busy}
        />,
        "caixa",
      );
    const current = render(component());
    fireEvent.click(screen.getByRole("button", { name: "Devolver valor" }));
    fireEvent.change(screen.getByLabelText("Referência da devolução"), {
      target: { value: "REF-354" },
    });
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "Confirmo que o valor foi devolvido ao cliente",
      }),
    );
    const submit = screen.getByRole("button", {
      name: "Confirmar devolução realizada",
    });
    fireEvent.click(submit);
    fireEvent.click(submit);
    expect(transport.write).toHaveBeenCalledTimes(1);
    expect(busy).toHaveBeenLastCalledWith(true);
    data = {
      ...data,
      balanceCents: 0,
      refundStatus: { stage: "check", amountCents: 1000 },
      record: {
        ...data.record,
        version: 5,
        refunds: [
          { method: "pix", amountCents: 1000, reference: "REF-354", fact },
        ],
      },
    };
    current.rerender(component());
    const blockedCheck = screen
      .getByText("Conferir acerto da entrega", { exact: true })
      .closest("button") as HTMLButtonElement;
    expect(blockedCheck).toBeTruthy();
    expect(blockedCheck.disabled).toBe(true);
    expect(blockedCheck.getAttribute("aria-hidden")).toBe("true");
    expect(
      screen.queryByRole("button", { name: "Conferir acerto da entrega" }),
    ).toBeNull();
    await act(async () => {
      resolve({ version: 5 });
    });
    await waitFor(() => expect(busy).toHaveBeenLastCalledWith(false));
    expect(
      (
        screen.getByRole("button", {
          name: "Conferir acerto da entrega",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    expect(screen.getByText("Devolução registrada.")).toBeTruthy();
    expect(transport.write).toHaveBeenCalledTimes(1);
  });
});

describe("DEC393: nome no rodapé financeiro", () => {
  afterEach(() => {
    localStorage.removeItem("alvorada_order_queue_view");
    document.documentElement.classList.remove("dark");
  });
  it.each([
    ["grid", false, false],
    ["grid", true, false],
    ["list", false, false],
    ["list", true, false],
    ["grid", false, true],
    ["grid", true, true],
    ["list", false, true],
    ["list", true, true],
  ] as const)(
    "identifica sem duplicar nem criar CTA em %s, noite=%s, cancelado=%s",
    (layout, night, cancelled) => {
      localStorage.setItem("alvorada_order_queue_view", layout);
      document.documentElement.classList.toggle("dark", night);
      const row = {
        ...base,
        cancelled,
        assignedName: "Entregador teste",
        balanceCents: 3000,
        completion: { completed: false },
        returnRequired: false,
        storeReturn: null,
      };
      transport.read.mockImplementation((name: string) =>
        name === "operations/finance:queue"
          ? { page: [row], isDone: true, continueCursor: "" }
          : name === "operations/finance:detail"
            ? row
            : undefined,
      );
      render(
        view(
          <FinanceQueue
            scope={{ ...scope, mode: "caixa" }}
            view="receivable"
          />,
          "caixa",
        ),
      );
      const article = screen.getByRole("article", { name: "Pedido #000001" });
      const card = within(article);
      const name = card.getByText("Entregador teste", { exact: true });
      expect(name.closest("[data-order-card-footer]")).toBeTruthy();
      const expand = card.queryByRole("button", {
        name: "Expandir pedido #000001",
      });
      if (expand) fireEvent.click(expand);
      expect(
        card.getAllByText("Entregador teste", { exact: true }),
      ).toHaveLength(1);
      expect(
        article.querySelector("[data-order-card-details]")?.textContent ?? "",
      ).not.toContain("Entregador teste");
      if (cancelled)
        expect(
          card.queryByRole("button", { name: "Receber pagamento" }),
        ).toBeNull();
      else {
        const action = card.getByRole("button", { name: "Receber pagamento" });
        expect(
          name.compareDocumentPosition(action) &
            Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      }
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
});
