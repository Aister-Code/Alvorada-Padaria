// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import { CourierHomeOutingCard } from "./FinanceQueue";
import { DispatchRows, type DispatchRow } from "./DispatchPanel";

const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref)),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write }),
  clientRequestId: () => "operation-630",
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));

const scope = { credential: "test-courier", unit: "matriz", mode: "delivery" } as const;
const order = { kind: "catalog", requestId: "catalog-630" } as const;
const time = Date.UTC(2026, 10, 19, 17, 20);
const fact = { at: time, actor: { operatorId: "courier", name: "Entregador 01" } };
const deliveryPayment = {
  totalCents: 2800, receivedCents: 1000, balanceCents: 1800,
  received: [{ method: "credit", amountCents: 1000 }],
  remaining: [{ method: "cash", amountCents: 1800 }],
  status: "partial", tenderCents: 5000, changeCents: 3200, exactCash: false,
};
const row = {
  order, ready: true, cancelled: false, currentDelivery: true, number: "SIM-007",
  customer: "Marina Lima", totalCents: 2800,
  items: [{ name: "Alvorada Burguer", quantity: 1 }],
  dispatch: {
    id: "dispatch", assignedTo: "courier", assignedName: "Entregador 01",
    issue: null, assigned: fact, departed: fact, delivered: null, state: "en_route", version: 2,
  },
  cardSummary: {
    basketNumbers: [], itemSummary: "", itemCount: 1, deliveryPayment,
    deliveryAddress: {
      logradouro: "Rua das Flores", numero: "42", bairro: "Centro",
      complemento: "Casa 2", referencia: "Portão verde",
    },
  },
} as unknown as DispatchRow;

function rows(courierHomeStage?: "assigned" | "en_route", overrides = row) {
  return <OperatorContext.Provider value={{
    ready: true, credential: scope.credential,
    operator: { operatorId: "courier", name: "Entregador 01", role: "delivery", units: ["matriz"] },
    login: vi.fn(), logout: vi.fn(),
  }}>
    <DispatchRows scope={scope} rows={[overrides]} selected={null} source="assigned:en_route:first"
      onSelect={vi.fn()} courierHomeStage={courierHomeStage} />
  </OperatorContext.Provider>;
}

beforeEach(() => {
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/dispatch:detail") return {
      ...row, paymentProgress: { balanceCents: 1800 }, completion: { completed: false },
    };
    if (name === "operations/finance:detail") return {
      balanceCents: 1800, completion: { completed: false },
    };
    return undefined;
  });
});
afterEach(() => { cleanup(); vi.resetAllMocks(); });

it("mostra destino, saldo, troco e ação de entrega antes de expandir Minhas entregas", () => {
  const { rerender } = render(rows("en_route"));
  const card = screen.getByRole("article", { name: "Marina Lima" });
  expect(within(card).getByText("Saiu às 13:20")).toBeTruthy();
  expect(within(card).getByText("Rua das Flores, 42 · Centro")).toBeTruthy();
  expect(within(card).getByRole("link", { name: "Abrir rota" })).toBeTruthy();
  expect(within(card).getByText("A receber · Dinheiro")).toBeTruthy();
  expect(within(card).getByText("Troco para R$ 50,00")).toBeTruthy();
  expect(within(card).getByRole("button", { name: "Registrar pagamento e entrega" })).toBeTruthy();
  expect(within(card).getByRole("button", { name: "Ver mais" }).getAttribute("aria-expanded")).toBe("false");
  const menu = card.querySelector("details")!;
  expect(menu.open).toBe(false);
  expect(menu.contains(within(card).getByText("Problema no pagamento"))).toBe(true);
  menu.open = true;
  fireEvent.click(within(card).getByRole("button", { name: "Problema no pagamento" }));
  expect(within(card).getByRole("textbox", { name: "O que aconteceu com o pagamento?" })).toBeTruthy();
  expect(within(card).getByRole<HTMLButtonElement>("button", {
    name: "Registrar falha e concluir entrega",
  }).disabled).toBe(true);
  rerender(rows());
  expect(screen.queryByRole("article", { name: "Marina Lima" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Abrir rota" })).toBeNull();
});

it("separa o dinheiro recebido do troco da loja no acerto da mesma saída", () => {
  transport.read.mockReturnValue({
    courier: "Entregador 01", returned: false, equipmentNames: [], orders: [
      { order, number: "SIM-007", customer: "Marina Lima", payments: [],
        cashCents: 5000, fundCents: 3200, needsAction: true, presented: false },
      { order: { ...order, requestId: "catalog-631" }, number: "SIM-008", customer: "João",
        payments: [], cashCents: 0, fundCents: 0, needsAction: false, presented: false },
    ],
  });
  render(<CourierHomeOutingCard scope={scope} order={row.order} expanded onToggle={vi.fn()}
    returnControl={<button type="button">Voltei à loja</button>} />);
  expect(screen.getByText("2 pedidos")).toBeTruthy();
  expect(screen.getByText("Vendas em dinheiro").nextElementSibling?.textContent).toMatch(/18,00/);
  expect(screen.getByText("Fundo de troco da saída").nextElementSibling?.textContent).toMatch(/32,00/);
  expect(screen.getByText("Dinheiro esperado na volta").nextElementSibling?.textContent).toMatch(/50,00/);
  expect(screen.getByText("SIM-008 · João")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Voltei à loja" })).toBeTruthy();
});

it("mantém a saída bloqueada até o recebimento registrado do pedido e do troco", () => {
  const assigned = { ...row, dispatch: { ...row.dispatch!, state: "assigned" as const } };
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/dispatch:detail") return {
      ...assigned, handoff: { checked: fact, confirmed: null },
      paymentProgress: { balanceCents: 1800 },
    };
    if (name === "operations/cashHandoff:detail") return {
      required: true, blocked: true, acknowledged: false,
      changeCents: 3200, fundCents: 3200, canReceive: true,
    };
    return undefined;
  });
  render(rows("assigned", assigned));
  expect(screen.getByText("0 de 2 conferidos")).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: "Recebi o pedido físico" })).toBeTruthy();
  expect(screen.getByRole("checkbox", { name: /Recebi R\$\s+32,00 de troco/ })).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Sair para entrega" }).disabled).toBe(true);
  expect(transport.write).not.toHaveBeenCalled();
});
