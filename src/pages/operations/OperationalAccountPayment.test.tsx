// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalAccountPayment } from "./OperationalAccountPayment";
import { OrderSummaryCard } from "../catalog/_components/OrderSummaryCard";
const source = vi.hoisted(() => ({
  read: vi.fn(),
  data: { canReceive: false, receivedCents: 0, totalCents: 3300 },
}));
vi.mock("convex/react", () => ({
  useQuery: (_ref: unknown, args: unknown) => {
    source.read(args);
    return source.data;
  },
}));
vi.mock("./OrderPaymentDetails", () => ({
  OrderPaymentDetails: ({
    onBusyChange,
  }: {
    onBusyChange: (busy: boolean) => void;
  }) => (
    <button onClick={() => onBusyChange(true)}>Recebimento canônico</button>
  ),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    title,
    busy,
    onClose,
    children,
  }: {
    title: string;
    busy: boolean;
    onClose: () => void;
    children: ReactNode;
  }) => (
    <section role="dialog" aria-label={title}>
      {children}
      <button disabled={busy} onClick={onClose}>
        Fechar
      </button>
    </section>
  ),
}));
const scope = { credential: "test-credential", unit: "matriz" },
  order = { kind: "presencial" as const, pedidoId: "order" as never };
function view(role = "gerente") {
  return (
    <OperatorContext.Provider
      value={{
        credential: scope.credential,
        ready: true,
        operator: {
          operatorId: "001",
          name: "Operador",
          role,
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <OperationalAccountPayment scope={scope} order={order} />
    </OperatorContext.Provider>
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  source.data = { canReceive: false, receivedCents: 0, totalCents: 3300 };
});
afterEach(cleanup);
it("DEC509 usa o resumo expandido da comanda sem duplicar Já pago e Falta", () => {
  source.data.receivedCents = 1000;
  source.data.canReceive = true;
  const { container } = render(
    <OrderSummaryCard
      operational
      accountOpen
      title="Comanda"
      totalCents={3300}
      itemCount={2}
      facts={{
        itemSummary: "Pizza",
        basketNumbers: [],
        payment: {
          method: "pix",
          cashChange: null,
          cashTenderCents: null,
          changeCents: null,
          receivedCents: 1000,
          balanceCents: 2300,
        },
      }}
      accountActions={view()}
    />,
  );
  expect(screen.getAllByText("Parcial")).toHaveLength(1);
  expect(screen.getAllByText("Saldo a pagar")).toHaveLength(1);
  expect(screen.queryByText(/Já pago|^Falta$/)).toBeNull();
  expect(screen.queryByText("02 itens")).toBeNull();
  expect(
    container.querySelector("[data-order-card-financial-expanded]")
      ?.textContent,
  ).toMatch(/33,00.*Parcial.*10,00.*Saldo a pagar.*23,00/);
  expect(screen.getByRole("button", { name: "Receber" })).toBeTruthy();
});
describe("DEC452 acesso contextual ao recebimento existente", () => {
  it.each(["gerente", "caixa", "atendente"])(
    "%s respeita elegibilidade negativa do servidor",
    (role) => {
      render(view(role));
      expect(screen.queryByRole("button", { name: "Receber" })).toBeNull();
      expect(source.read).toHaveBeenCalledWith({
        ...scope,
        order,
        mode: role === "atendente" ? "atendimento" : "caixa",
      });
    },
  );
  it("abrir Receber delega ao componente existente e bloqueia fechamento durante gravação", () => {
    source.data.canReceive = true;
    render(view());
    fireEvent.click(screen.getByRole("button", { name: "Receber" }));
    expect(screen.getByRole("dialog", { name: "Receber" })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Recebimento canônico" }),
    );
    expect(
      (screen.getByRole("button", { name: "Fechar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
  it("mostra pagamento parcial e saldo sem conceder recebimento", () => {
    source.data.receivedCents = 1000;
    render(view("atendente"));
    expect(screen.getByText(/10,00/)).toBeTruthy();
    expect(screen.getByText(/23,00/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Receber" })).toBeNull();
  });
});
