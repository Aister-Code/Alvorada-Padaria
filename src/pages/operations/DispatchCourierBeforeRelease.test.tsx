// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { afterEach, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import { DispatchRows, type DispatchRow } from "./DispatchPanel";

const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref)),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write }),
  clientRequestId: () => "a".repeat(64),
}));
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));

const scope = { credential: "b".repeat(64), unit: "matriz", mode: "atendimento" } as const;
const order = { kind: "catalog" as const, requestId: "order-2" as never };
const items = [{ key: "pizza", name: "Pizza M", quantity: 1, prepared: true, details: [] }];
const confirmation = { actor: { operatorId: "manager", name: "Ruth", role: "gerente" }, at: 1793580967898 };
const dispatch = {
  id: "dispatch-2", state: "assigned", version: 2,
  assignedTo: "old-courier", assignedName: "Entregador fictício 02", assigned: confirmation,
  departed: null, delivered: null, issue: null,
};
const row = {
  order, dispatch, currentDelivery: true, ready: false, cancelled: false,
  number: "000002", customer: "Cliente", totalCents: 5300, items,
};
const conference = {
  id: "conference-2", order, items, version: 1, reviewFingerprint: "c".repeat(64),
  number: "000002", destination: "delivery", state: "pending", canAct: true,
  canAssignCourier: true, courierRequired: true,
  confirmed: confirmation, changed: false, released: null,
  courier: { name: dispatch.assignedName, version: dispatch.version, assigned: false },
};

function card(role: string) {
  const selected = { row: row as unknown as DispatchRow, source: "ready", position: 0 };
  return (
    <OperatorContext.Provider value={{
      credential: scope.credential,
      ready: true,
      operator: { operatorId: "010", name: "Ruth", role, units: [scope.unit] },
      login: vi.fn(), logout: vi.fn(),
    }}>
      <DispatchRows
        rows={[selected.row]}
        scope={scope}
        selected={selected}
        source={selected.source}
        journey="ready"
        onSelect={vi.fn()}
      />
    </OperatorContext.Provider>
  );
}

function mockDetails(currentConference: typeof conference) {
  transport.read.mockImplementation((name: string) => {
    if (name === "operations/fulfillment:detail") return currentConference;
    if (name === "operations/dispatch:detail") return { ...row, handoff: { checked: null, confirmed: null, numbers: [] } };
    if (name === "operations/courierPeriods:available") return {
      configured: true, version: 5, people: [{ id: "new-courier", name: "Entregador 01" }],
    };
    return undefined;
  });
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

it("DEC564 e DEC567 abrem a troca no cartão conferido antes da liberação", () => {
  mockDetails(conference);
  render(card("gerente"));

  fireEvent.click(screen.getByRole("button", { name: "Alterar entregador · Entregador fictício 02" }));
  const picker = within(screen.getByRole("dialog", { name: "Escolher entregador" }));
  expect(picker.getByRole("button", { name: "Entregador 01" })).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});

it("DEC564 oferece Trocar entregador no diálogo antes da liberação", () => {
  mockDetails(conference);
  render(card("gerente"));

  fireEvent.click(screen.getByRole("button", { name: "Ações do pedido" }));
  const details = within(screen.getByRole("dialog", { name: "Detalhes do pedido" }));
  fireEvent.click(details.getByRole("button", { name: "Ações do pedido" }));
  fireEvent.click(details.getByRole("button", { name: "Outras ações" }));
  fireEvent.click(details.getByRole("button", { name: "Entregador" }));
  const courier = within(screen.getByRole("dialog", { name: "Entregador" }));
  fireEvent.click(courier.getByRole("button", { name: "Trocar entregador" }));

  expect(screen.getByRole("button", { name: "Entregador 01" })).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});

it("DEC533 mantém a troca bloqueada se a conferência perdeu a validade", () => {
  mockDetails({ ...conference, changed: true });
  render(card("gerente"));

  expect(screen.queryByRole("button", { name: /^Alterar entregador/ })).toBeNull();
  expect(transport.write).not.toHaveBeenCalled();
});
