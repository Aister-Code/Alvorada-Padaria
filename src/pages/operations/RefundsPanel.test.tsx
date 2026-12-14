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
import { RefundsPanel } from "./RefundsPanel";
const state = vi.hoisted(() => ({
  target: undefined as unknown,
  result: undefined as unknown,
  read: vi.fn(),
  write: vi.fn(),
  queue: vi.fn(),
  detail: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    state.read(name, args);
    return name === "operations/refunds:detail"
      ? state.target
      : name === "operations/refunds:resultDetail"
        ? state.result
        : {
            number: "#000001",
            customer: "Cliente",
            totalCents: 0,
            refundStatus: { stage: "refund", amountCents: 5300 },
          };
  },
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
}));
vi.mock("./FinanceQueue", () => ({
  FinanceQueue: (props: unknown) => {
    state.queue(props);
    return <p>Fila de devoluções</p>;
  },
  FinancialDetail: (props: unknown) => {
    state.detail(props);
    return <p>Controle financeiro existente</p>;
  },
  FinancialHistory: () => <p>Histórico financeiro existente</p>,
}));
vi.mock("../catalog/_components/OrderTracking", () => ({
  TrackingBoundary: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("./OrderActionsMenu", () => ({ OrderActionsMenu: () => null }));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const fact = {
  actor: { name: "Caixa", operatorId: "cashier", role: "caixa" },
  at: 1791998400000,
};
const response = {
  eventId: "event",
  recordId: "record",
  changeId: "change",
  number: "#000001",
  customer: "Cliente",
  amountCents: 5300,
  checked: fact,
  refunds: [
    { method: "credit", amountCents: 5300, reference: "REF-353", fact },
  ],
  canRead: true,
  unread: true,
};
beforeEach(() => {
  vi.clearAllMocks();
  state.target = undefined;
  state.result = undefined;
  state.write.mockResolvedValue({ read: true });
  window.matchMedia = vi.fn().mockReturnValue({
    matches: true,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
});
afterEach(cleanup);
describe("DEC354 abertura e leitura de devoluções", () => {
  it("reutiliza fila financeira autorizada com filtro específico", () => {
    render(<RefundsPanel {...scope} />);
    expect(state.queue).toHaveBeenCalledWith(
      expect.objectContaining({
        scope: { ...scope, mode: "caixa" },
        view: "check",
        refundsOnly: true,
      }),
    );
  });
  it("abre o pedido exato e mantém os mesmos controles de pagamento", () => {
    const order = { kind: "catalog", requestId: "outside-first-page" };
    state.target = { order };
    render(<RefundsPanel {...scope} recordId={"record" as never} />);
    expect(state.read).toHaveBeenCalledWith("operations/refunds:detail", {
      ...scope,
      recordId: "record",
    });
    expect(state.detail).toHaveBeenCalledWith(
      expect.objectContaining({ order, scope: { ...scope, mode: "caixa" } }),
    );
    expect(screen.getByText("R$ 53,00")).toBeTruthy();
    expect(state.write).not.toHaveBeenCalled();
  });
  it.each([false, true])(
    "resultado mostra fatos e apenas confirma leitura, noite=%s",
    async (dark) => {
      state.result = response;
      render(
        <div className={dark ? "dark" : undefined}>
          <RefundsPanel {...scope} changeId={"change" as never} />
        </div>,
      );
      expect(screen.getByText(/REF-353/)).toBeTruthy();
      expect(
        screen.queryByRole("button", {
          name: /Registrar devolução|Confirmar recebimento/,
        }),
      ).toBeNull();
      await waitFor(() =>
        expect(state.write).toHaveBeenCalledWith(
          "operations/refunds:readResult",
          { ...scope, changeId: "change", eventId: "event" },
        ),
      );
    },
  );
  it("falha de leitura oferece retentativa e confirmação recebida limpa o erro", async () => {
    state.result = response;
    state.write.mockRejectedValueOnce(new Error("connection"));
    const { rerender } = render(
      <RefundsPanel {...scope} changeId={"change" as never} />,
    );
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(state.write).toHaveBeenCalledTimes(2));
    state.result = { ...response, unread: false };
    rerender(<RefundsPanel {...scope} changeId={"change" as never} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("terceiro autorizado a ver financeiro não marca leitura de outra pessoa", () => {
    state.result = { ...response, canRead: false, unread: false };
    render(<RefundsPanel {...scope} changeId={"change" as never} />);
    expect(state.write).not.toHaveBeenCalled();
  });
  it("dados ausentes exibem recuperação sem consultar outro pedido", () => {
    state.target = null;
    render(<RefundsPanel {...scope} recordId={"missing" as never} />);
    expect(screen.getByRole("alert").textContent).toBe(
      "Devolução indisponível.",
    );
    expect(state.detail).not.toHaveBeenCalled();
  });
});
