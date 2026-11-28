// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { CashChangeHandoff } from "./CashChangeHandoff";
const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({ useQuery: () => transport.read() }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write }),
  clientRequestId: () => "a".repeat(64),
}));
const order = { kind: "presencial" as const, pedidoId: "order" as never };
const initial = {
  version: 2,
  fingerprint: "b".repeat(64),
  totalCents: 12000,
  receivedCents: 5000,
  balanceCents: 7000,
  parts: [{ method: "cash", amountCents: 7000 }],
  cashCents: 7000,
  tenderCents: 10000,
  changeCents: 3000,
  fundCents: 0,
  required: true,
  acknowledged: false,
  invalid: false,
  blocked: true,
  courier: { name: "João fictício" },
  canDeliver: true,
  canReceive: false,
  delivered: null,
  received: null,
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.read.mockReturnValue(initial);
  transport.write.mockResolvedValue({ version: 3 });
});
afterEach(cleanup);
describe("DEC528 comunicação e custódia", () => {
  it.each([false, true])(
    "dia/noite=%s mostra saldo e permite ao caixa registrar somente o troco previsto",
    async (night) => {
      document.documentElement.classList.toggle("dark", night);
      render(
        <CashChangeHandoff credential="token" unit="matriz" order={order} />,
      );
      expect(screen.getByText("A receber na entrega")).toBeTruthy();
      expect(screen.queryByRole("checkbox")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: /Entregar troco/ }));
      await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
      expect(transport.write.mock.calls[0][1]).toMatchObject({
        action: "deliver",
        expectedVersion: 2,
        fingerprint: "b".repeat(64),
      });
    },
  );
  it("entregador recebe opção quadrada somente depois da entrega física; trava duplo clique", async () => {
    transport.read.mockReturnValue({
      ...initial,
      fundCents: 3000,
      canDeliver: false,
      canReceive: true,
    });
    let finish: ((value: { version: number }) => void) | undefined;
    transport.write.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(
      <CashChangeHandoff credential="token" unit="matriz" order={order} />,
    );
    const check = screen.getByRole("checkbox", {
      name: /Recebi R\$.*30,00 de troco/,
    });
    fireEvent.click(check);
    fireEvent.click(check);
    expect(transport.write).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: /Entregar troco/ })).toBeNull();
    finish?.({ version: 3 });
    await waitFor(() => expect(check.getAttribute("disabled")).toBeNull());
  });
  it("Pix não recebe quadrado de troco e recebimento confirmado é comunicado", () => {
    transport.read.mockReturnValue({
      ...initial,
      required: false,
      cashCents: 0,
      canDeliver: false,
      parts: [{ method: "pix", amountCents: 7000 }],
      tenderCents: null,
    });
    const view = render(
      <CashChangeHandoff credential="token" unit="matriz" order={order} />,
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
    transport.read.mockReturnValue({
      ...initial,
      fundCents: 3000,
      acknowledged: true,
      canDeliver: false,
      blocked: false,
    });
    view.rerender(
      <CashChangeHandoff credential="token" unit="matriz" order={order} />,
    );
    expect(screen.getByText("Troco recebido pelo entregador")).toBeTruthy();
  });
});
