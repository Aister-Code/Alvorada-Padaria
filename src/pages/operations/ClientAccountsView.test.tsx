// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ReactNode } from "react";
import { ClientReceivables } from "./ClientReceivables";
import { ClientReceivablesPrint } from "./ClientReceivablesPrint";
import { ReceivableClientsPanel } from "./ReceivableClientsPanel";
const state = vi.hoisted(() => ({
  data: {} as Record<string, unknown>,
  write: vi.fn(),
  page: { results: [] as unknown[], status: "Exhausted", loadMore: vi.fn() },
  periods: [] as unknown[],
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : state.data[getFunctionName(ref)],
  usePaginatedQuery: (_ref: unknown, args: unknown) => {
    state.periods.push(args);
    return state.page;
  },
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (_ref: unknown, args: unknown) => state.write(args),
  }),
  clientRequestId: () => "a".repeat(64),
}));
vi.mock("./FinanceQueue", () => ({
  FinancialHistory: () => <p>Histórico original mais recente primeiro</p>,
}));
vi.mock("@/components/providers/operationToast", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    title,
    navigation,
    footer,
    onClose,
  }: {
    children: ReactNode;
    title: string;
    navigation?: { backLabel: string };
    footer?: ReactNode;
    onClose: () => void;
  }) => (
    <div role="dialog" aria-label={title}>
      <button onClick={onClose}>{navigation?.backLabel ?? "Voltar"}</button>
      {children}
      {footer}
    </div>
  ),
}));
const scope = {
  credential: "a".repeat(64),
  unit: "matriz",
  mode: "caixa" as const,
};
const clientId = "client" as never;
const at = Date.parse("2026-10-01T12:00:00-04:00");
const account = {
  key: "pdv:1/1",
  orderKey: "pdv:1",
  order: { kind: "presencial", pedidoId: "1" },
  number: "000022",
  installment: 1,
  purchasedAt: at,
  dueAt: at + 86400000,
  amountCents: 6000,
  appliedCents: 1000,
  balanceCents: 5000,
  seller: { id: "001", name: "Ruth" },
  blocked: false,
  awaitingInvoice: false,
  lines: [],
};
const items = [
  {
    key: "pizza",
    name: "Pizza G",
    quantity: 2,
    saleUnit: "unidade",
    subtotalCents: 12000,
    details: [{ label: "Retiradas", text: "Sem cebola" }],
  },
];
beforeEach(() => {
  vi.clearAllMocks();
  state.periods = [];
  state.page = {
    results: [
      {
        clientId,
        name: "Aister",
        code: "0012",
        accounts: [account],
        balanceCents: 5000,
        overdueCents: 5000,
      },
    ],
    status: "Exhausted",
    loadMore: vi.fn(),
  };
  state.write.mockResolvedValue({ station: { online: false, ready: false } });
  state.data = {
    "clients/receivables:list": {
      name: "Aister",
      code: "0012",
      accounts: [account],
      balanceCents: 5000,
      overdueCents: 5000,
      serverNow: at + 3 * 86400000,
      addresses: [],
      history: [],
    },
    "clients/receivables:detail": {
      account,
      client: { name: "Aister", code: "0012" },
      items,
      payments: [
        {
          key: "p1",
          method: "cash",
          amountCents: 1000,
          at,
          actor: { id: "008", name: "Caixa 01" },
        },
      ],
      seller: account.seller,
      modality: "Delivery",
      nativeStatus: "entregue",
      orderTotals: {
        subtotalCents: 12000,
        deliveryCents: 0,
        discountCents: 0,
        interestCents: 0,
        totalCents: 12000,
        receivedCents: 1000,
        balanceCents: 11000,
      },
    },
    "clients/receivablePrints:preview": {
      fingerprint: "b".repeat(64),
      companyReady: true,
      station: { online: false, ready: false },
      document: {
        kind: "conference",
        number: "Prévia",
        issuedAt: at,
        company: null,
        paperWidthMm: 80,
        printableWidthMm: 72,
        customer: "Aister",
        issuedBy: { id: "008", name: "Caixa 01" },
        totalCents: 6000,
        receivedCents: 1000,
        balanceCents: 5000,
        receivables: {
          clientCode: "0012",
          format: "detailed",
          overdueCents: 5000,
          accounts: [{ ...account, modality: "Delivery", items }],
        },
      },
    },
  };
});
afterEach(cleanup);
describe("DEC545 customer debt consultation", () => {
  it("opens the consultation before the payment form and separates seller from payment recipient", () => {
    render(
      <ClientReceivables scope={scope} clientId={clientId} onClose={vi.fn()} />,
    );
    expect(screen.queryByLabelText("Valor a receber (R$)")).toBeNull();
    expect(screen.getByText("Compra: 01/10/2026")).toBeTruthy();
    expect(screen.getByText("Vencimento: 02/10/2026")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Ver itens e vendedor" }),
    );
    expect(screen.getByText("001 | Ruth")).toBeTruthy();
    expect(screen.getByText("Pizza G")).toBeTruthy();
    expect(screen.getByText("Sem cebola")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /Pagamentos da venda/ }),
    );
    expect(screen.getByText(/Recebeu: 008/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir pedido de origem" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Pedido de origem" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar à conta" }));
    expect(
      screen.getByRole("dialog", { name: "Detalhe da conta" }),
    ).toBeTruthy();
    expect(state.write).not.toHaveBeenCalled();
  });
  it("requires an account selection and allows preview without enqueueing", () => {
    render(
      <ClientReceivables scope={scope} clientId={clientId} onClose={vi.fn()} />,
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar todas para o extrato" }),
    );
    expect(
      (screen.getByRole("button", { name: "Extrato" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Selecionar todas para o extrato" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Extrato" }));
    fireEvent.click(screen.getByRole("button", { name: "Ver prévia" }));
    expect(
      screen.getByLabelText("Extrato térmico para assinatura"),
    ).toBeTruthy();
    expect(screen.getByText("Não é recibo de pagamento.")).toBeTruthy();
    expect(screen.getByText(/Assinatura:/)).toBeTruthy();
    expect(state.write).not.toHaveBeenCalled();
  });
  it("only queues on an explicit print request and blocks a double click after success", async () => {
    render(
      <ClientReceivablesPrint
        scope={scope}
        clientId={clientId}
        keys={[account.key]}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver prévia" }));
    fireEvent.click(screen.getByRole("button", { name: "Imprimir no Caixa" }));
    await waitFor(() => expect(state.write).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: "Extrato enviado à fila",
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(true),
    );
    expect(state.write.mock.calls[0][0]).toMatchObject({
      clientId,
      keys: [account.key],
      fingerprint: "b".repeat(64),
    });
  });
  it("filters the general client list explicitly by purchase or due and validates date order", () => {
    render(<ReceivableClientsPanel scope={scope} />);
    expect(screen.getByText("Aister")).toBeTruthy();
    expect(screen.getByText("Compra: 01/10/2026")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Período por"), {
      target: { value: "purchase" },
    });
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-10-01" },
    });
    fireEvent.change(screen.getByLabelText("Até"), {
      target: { value: "2026-10-31" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar período" }));
    expect(state.periods.at(-1)).toMatchObject({
      basis: "purchase",
      from: "2026-10-01",
      through: "2026-10-31",
    });
    fireEvent.change(screen.getByLabelText("De"), {
      target: { value: "2026-11-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aplicar período" }));
    expect(screen.getByRole("alert").textContent).toContain("Confira as datas");
    expect(state.periods.at(-1)).toMatchObject({ from: "2026-10-01" });
    fireEvent.click(screen.getByRole("button", { name: "Todos os períodos" }));
    expect(state.periods.at(-1)).toMatchObject({ basis: "due" });
    expect(state.periods.at(-1)).not.toHaveProperty("from");
  });
});
