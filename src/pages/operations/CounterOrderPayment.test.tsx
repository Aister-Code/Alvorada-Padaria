// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import {
  OrderSummaryCard,
  useOrderCardControls,
} from "../catalog/_components/OrderSummaryCard";
import { CounterOrderPayment } from "./CounterOrderPayment";
const state = vi.hoisted(() => ({
  read: vi.fn(),
  preference: vi.fn(),
  receive: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : state.read(getFunctionName(ref), args),
}));
vi.mock("../catalog/_components/OperationalCatalogLayer", () => ({
  OperationalCatalogLayer: ({
    children,
  }: {
    children: (help: ReactNode) => ReactNode;
  }) => (
    <section role="dialog" aria-label="Pagamento">
      {children(null)}
    </section>
  ),
}));
vi.mock("./OrderPaymentDetails", () => ({
  OrderPaymentPreference: (props: unknown) => {
    state.preference(props);
    return <p>Formulário canônico de preferência</p>;
  },
}));
vi.mock("./PaymentControl", () => ({
  PaymentHistory: () => <p>Histórico financeiro factual</p>,
  PaymentControl: (props: { onBusyChange: (busy: boolean) => void }) => {
    state.receive(props);
    return (
      <>
        <p>Recebimento canônico</p>
        <button onClick={() => props.onBusyChange(true)}>
          Iniciar gravação
        </button>
        <button onClick={() => props.onBusyChange(false)}>
          Concluir gravação
        </button>
      </>
    );
  },
}));
vi.mock("./OperationalTimelines", () => ({
  FinanceTimeline: () => <p>Histórico financeiro factual</p>,
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "atendimento" as const,
};
const order = { kind: "presencial" as const, pedidoId: "pedido" as never };
const base = () => ({
  number: "#000024",
  customer: "Consumidor final",
  totalCents: 6000,
  totalBrutoCents: 6000,
  discountCents: 0,
  receivedCents: 0,
  cancelled: false,
  closed: false,
  canEdit: true,
  canReceive: false,
  collectionAt: "counter",
  fulfillment: "pickup",
  fingerprint: "v0",
  record: null as null | {
    version: number;
    adjustmentVersion?: number;
    receipt?: { amountCents: number };
    supplements?: { amountCents: number }[];
    issue?: string;
  },
  preference: { method: "credit", cashChange: null, cashTenderCents: null },
});
let data = base();
let finance:
  | { record: typeof data.record; totalCents: number; balanceCents: number }
  | undefined;
beforeEach(() => {
  vi.clearAllMocks();
  data = base();
  finance = undefined;
  state.read.mockImplementation((name: string) =>
    name === "operations/orderPayment:detail" ? data : finance,
  );
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
function Entry() {
  const card = useOrderCardControls();
  return (
    <button onClick={() => card?.setCounterPaymentOpen(true)}>
      Abrir pagamento
    </button>
  );
}
function show({
  accountStatus,
  role = "gerente",
  mode = "atendimento",
  counter = true,
}: {
  accountStatus?: string;
  role?: string;
  mode?: "atendimento" | "delivery";
  counter?: boolean;
} = {}) {
  return render(
    <OperatorContext.Provider
      value={{
        credential: scope.credential,
        ready: true,
        operator: {
          operatorId: "01",
          name: "Operador",
          role,
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <OrderSummaryCard
        operational
        counterSheet={counter}
        title="Pedido #000024"
        totalCents={data.totalCents}
        compact
        itemCount={1}
        accountStatus={accountStatus}
        actions={<Entry />}
        paymentControl={(onBusyChange) => (
          <CounterOrderPayment
            scope={{ ...scope, mode }}
            order={order}
            onBusyChange={onBusyChange}
          />
        )}
      >
        Consumo no local · Aberto
      </OrderSummaryCard>
    </OperatorContext.Provider>,
  );
}
function ledger(received: number, balance: number, issue?: string) {
  data = {
    ...data,
    canEdit: false,
    canReceive: true,
    receivedCents: received,
    record: {
      version: 1,
      receipt: { amountCents: received },
      ...(issue ? { issue } : {}),
    },
  };
  finance = {
    record: data.record,
    totalCents: data.totalCents,
    balanceCents: balance,
  };
}
it("DEC507 identifica número abaixo do título e não repete Pedido no corpo", () => {
  data.canReceive = true;
  show();
  fireEvent.click(screen.getByText("Abrir pagamento"));
  const title = screen.getByRole("heading", { name: "Pagamento" });
  const subtitle = title.parentElement?.querySelector("p");
  expect(subtitle?.textContent).toBe("#000024");
  const dialog = within(screen.getByRole("dialog", { name: "Pagamento" }));
  expect(dialog.getAllByText("#000024")).toHaveLength(1);
  expect(dialog.queryByText("Pedido #000024")).toBeNull();
  expect(screen.getByText("Consumidor final")).toBeTruthy();
  expect(state.receive).toHaveBeenCalled();
  expect(state.preference).not.toHaveBeenCalled();
});
it.each([false, true])(
  "DEC506 parcial permanece, quitação espera badge coerente e retorna à ficha, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    ledger(5000, 1000);
    show();
    fireEvent.click(screen.getByText("Abrir pagamento"));
    act(() =>
      state.receive.mock.lastCall?.[0].onPaymentRegistered({
        balanceCents: 1000,
        version: 1,
      }),
    );
    expect(screen.getByRole("dialog", { name: "Pagamento" })).toBeTruthy();
    expect(screen.getByText("Parcial")).toBeTruthy();
    data = {
      ...data,
      receivedCents: 6000,
      record: { version: 2, receipt: { amountCents: 6000 } },
    };
    act(() =>
      state.receive.mock.lastCall?.[0].onPaymentRegistered({
        balanceCents: 0,
        version: 2,
      }),
    );
    expect(screen.getByRole("dialog", { name: "Pagamento" })).toBeTruthy();
    expect(screen.queryByText("Pago")).toBeNull();
    finance = { record: data.record, totalCents: 6000, balanceCents: 0 };
    act(() => state.receive.mock.lastCall?.[0].onBusyChange(true));
    act(() => state.receive.mock.lastCall?.[0].onBusyChange(false));
    expect(screen.queryByRole("dialog", { name: "Pagamento" })).toBeNull();
    expect(screen.getByText("Pago")).toBeTruthy();
    expect(screen.getByText("Consumo no local · Aberto")).toBeTruthy();
  },
);
it.each([false, true])(
  "DEC473 separa preferência de recebimento e volta à mesma ficha, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    show();
    expect(screen.queryByText("Pago")).toBeNull();
    expect(screen.queryByText(/Saldo pendente/)).toBeNull();
    fireEvent.click(screen.getByText("Abrir pagamento"));
    expect(screen.getByRole("dialog", { name: "Pagamento" })).toBeTruthy();
    expect(screen.getByText("Formulário canônico de preferência")).toBeTruthy();
    expect(state.receive).not.toHaveBeenCalled();
    expect(state.preference.mock.lastCall?.[0].scope.mode).toBe("caixa");
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar para o pedido" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Consumo no local · Aberto")).toBeTruthy();
  },
);
it.each(["gerente", "caixa", "atendente"])(
  "DEC473 mantém o escopo autorizado para %s",
  (role) => {
    show({ role });
    fireEvent.click(screen.getByText("Abrir pagamento"));
    expect(state.preference.mock.lastCall?.[0].scope.mode).toBe(
      role === "atendente" ? "atendimento" : "caixa",
    );
  },
);
it("DEC473 recebe apenas quando elegível e bloqueia retorno durante gravação", () => {
  data.canReceive = true;
  show();
  fireEvent.click(screen.getByText("Abrir pagamento"));
  expect(state.receive.mock.lastCall?.[0]).toMatchObject({
    embedded: true,
    showProgress: false,
    showService: false,
    order,
  });
  expect(state.preference).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Iniciar gravação"));
  const back = screen.getByRole("button", {
    name: "Voltar para o pedido",
  }) as HTMLButtonElement;
  expect(back.closest("fieldset")?.disabled).toBe(true);
  fireEvent.click(back);
  expect(screen.getByRole("dialog")).toBeTruthy();
  fireEvent.click(screen.getByText("Concluir gravação"));
  fireEvent.click(back);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it.each([0, 6000])(
  "DEC473 não infere Pago sem recebimento, total=%s",
  (total) => {
    data.totalCents = total;
    show();
    expect(screen.queryByText("Pago")).toBeNull();
  },
);
it("DEC473 exibe saldo parcial factual sem alterar a etapa operacional", () => {
  ledger(2000, 4000);
  show();
  expect(screen.getByText("Parcial")).toBeTruthy();
  expect(screen.getByText("A pagar")).toBeTruthy();
  expect(screen.getByText(/R\$\s*40,00/)).toBeTruthy();
  expect(screen.queryByText(/Saldo pendente/)).toBeNull();
  expect(screen.getByText("Consumo no local · Aberto")).toBeTruthy();
  expect(screen.queryByText("Pago")).toBeNull();
});
it("DEC508 Parcial usa o agregado factual de vários recebimentos", () => {
  ledger(5000, 1000);
  data.record!.receipt = { amountCents: 2000 };
  data.record!.supplements = [{ amountCents: 3000 }];
  const { container } = show();
  const summary = container.querySelector("[data-order-card-partial]")!;
  expect(summary.textContent).toMatch(/Parcial.*50,00.*A pagar.*10,00/);
  expect(
    container.querySelector("[data-order-card-item-total]")?.textContent,
  ).toMatch(/60,00/);
  expect(summary.textContent).not.toContain("20,00");
  expect(screen.queryByText("Pago")).toBeNull();
});
it("DEC509 comunica parcial ao expandir sem repetir contagem ou saldo", () => {
  ledger(2000, 4000);
  const { container } = show();
  fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
  expect(screen.queryByText("01 item")).toBeNull();
  expect(screen.getAllByText("Parcial")).toHaveLength(1);
  expect(screen.getAllByText("Saldo a pagar")).toHaveLength(1);
  expect(
    container.querySelector("[data-order-card-financial-expanded]")
      ?.textContent,
  ).toMatch(/Total.*60,00.*Parcial.*20,00.*Saldo a pagar.*40,00/);
  fireEvent.click(screen.getByRole("button", { name: /Recolher pedido/ }));
  expect(screen.getByText("01 item")).toBeTruthy();
  expect(screen.getByText("A pagar")).toBeTruthy();
  expect(screen.queryByText("Saldo a pagar")).toBeNull();
});
it("DEC473 recebimento completo exibe Pago uma única vez", () => {
  ledger(6000, 0);
  show();
  expect(screen.getAllByText("Pago")).toHaveLength(1);
  expect(
    screen
      .getByText("Pago")
      .closest("[data-financial-tone]")
      ?.getAttribute("data-financial-tone"),
  ).toBe("paid");
  expect(
    screen.getByText("Pago").closest("[data-order-card-status-line]"),
  ).toBeTruthy();
});
it.each(["Pago", "Cancelado"])(
  "DEC473 histórico %s é apenas consulta, sem novas ações financeiras",
  (status) => {
    ledger(6000, status === "Cancelado" ? -6000 : 0);
    data.closed = true;
    data.cancelled = status === "Cancelado";
    if (data.cancelled) data.record!.adjustmentVersion = 1;
    show({ accountStatus: status });
    fireEvent.click(screen.getByText("Abrir pagamento"));
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico" }),
    );
    expect(screen.getByText("Histórico financeiro factual")).toBeTruthy();
    expect(state.receive).not.toHaveBeenCalled();
    expect(state.preference).not.toHaveBeenCalled();
    expect(screen.getAllByText(status)).toHaveLength(1);
  },
);
it("DEC473 não inventa dívida para um histórico legado sem comprovante", () => {
  data.closed = true;
  data.canEdit = false;
  show({ accountStatus: "Pago" });
  fireEvent.click(screen.getByText("Abrir pagamento"));
  expect(screen.queryByText("Falta pagar")).toBeNull();
  expect(screen.queryByText(/Saldo pendente/)).toBeNull();
  expect(state.receive).not.toHaveBeenCalled();
});
it("DEC473 problema e devolução prevalecem sobre indicador Pago", () => {
  ledger(6000, 0, "Conferir recebimento");
  show();
  expect(screen.getByText("Problema no pagamento")).toBeTruthy();
  expect(screen.queryByText("Pago")).toBeNull();
});
it("DEC473 usa saldo canônico da devolução após cancelamento", () => {
  ledger(6000, -6000);
  data.cancelled = true;
  data.record!.adjustmentVersion = 1;
  show({ accountStatus: "Cancelado" });
  expect(screen.getByText(/Devolução pendente · R\$.*60,00/)).toBeTruthy();
});
it("DEC473 aguarda coerência das duas consultas antes de declarar Pago", () => {
  ledger(6000, 0);
  finance!.record = { ...data.record!, version: 0 };
  show();
  expect(screen.queryByText("Pago")).toBeNull();
});
it("DEC473 consulta cancelamento legado sem pedir uma fonte de ajuste inexistente", () => {
  ledger(6000, 0);
  data.cancelled = true;
  show({ accountStatus: "Cancelado" });
  fireEvent.click(screen.getByText("Abrir pagamento"));
  expect(
    state.read.mock.calls.every(
      ([name]) => name !== "operations/finance:detail",
    ),
  ).toBe(true);
  expect(screen.queryByText(/Devolução pendente/)).toBeNull();
  expect(screen.getByText("Recebido")).toBeTruthy();
});
it("DEC473 mantém recebimento nativo de um ajuste ativo autorizado pela origem", () => {
  ledger(2000, 4000);
  data.closed = true;
  show();
  fireEvent.click(screen.getByText("Abrir pagamento"));
  expect(state.receive).toHaveBeenCalled();
  expect(state.preference).not.toHaveBeenCalled();
});
it("DEC473 fechamento sem comprovante ou status histórico não infere quitação", () => {
  data.closed = true;
  data.canEdit = false;
  show();
  fireEvent.click(screen.getByText("Abrir pagamento"));
  expect(screen.queryByText("Pago")).toBeNull();
  expect(screen.queryByText("Falta pagar")).toBeNull();
});
