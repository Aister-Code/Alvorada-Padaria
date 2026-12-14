// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { OperatorContext } from "@/auth/sessionCredential";
import {
  PaymentCashLink,
  CashPaymentHistoryArrival,
  PaymentCustomerHeading,
} from "./PaymentPageTools";
import { CashWorkspaceContext } from "./paymentCashVisit";
const state = vi.hoisted(() => ({
  read: vi.fn(),
  destination: vi.fn(),
  arrival: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (_ref: unknown, args: unknown) =>
    args === "skip" ? undefined : state.read(args),
}));
vi.mock("../catalog/_components/useOrderSearchArrival", () => ({
  useOrderSearchArrival: (...args: unknown[]) => {
    state.arrival(...args);
    return args[1];
  },
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalPageOverlay: ({
    title,
    children,
    onClose,
  }: {
    title: string;
    children: ReactNode;
    onClose: () => void;
  }) => (
    <section role="dialog" aria-label={title}>
      {children}
      <button onClick={onClose}>Fechar consulta</button>
    </section>
  ),
}));
vi.mock("../caixa/page", () => ({
  default: (props: {
    onBack: () => void;
    onBusyChange: (busy: boolean) => void;
  }) => {
    state.destination(props);
    return (
      <>
        <p>Fila existente do Caixa</p>
        <button onClick={() => props.onBusyChange(true)}>
          Iniciar conferência
        </button>
        <button onClick={() => props.onBusyChange(false)}>
          Concluir conferência
        </button>
        <button onClick={props.onBack}>Voltar ao pagamento</button>
      </>
    );
  },
}));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const order = { kind: "presencial" as const, pedidoId: "order" as never };
const data = {
  record: {
    state: "pending",
    receipt: { amountCents: 5000, method: "cash", fact: { at: 10 } },
  },
  completion: { completed: false },
};
beforeEach(() => {
  vi.clearAllMocks();
  state.read.mockReturnValue(data);
});
afterEach(cleanup);
function access(
  children: ReactNode,
  role = "caixa",
  units = ["matriz"],
  credential = scope.credential,
) {
  return (
    <OperatorContext.Provider
      value={{
        ready: true,
        credential,
        operator: { operatorId: "operator", name: "Ruth", role, units },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      {children}
    </OperatorContext.Provider>
  );
}
it("DEC516 uses the main-screen Banknote and visits the existing queue without unmounting unsent input", async () => {
  render(
    access(
      <>
        <input aria-label="Valor ainda não enviado" defaultValue="20,00" />
        <PaymentCashLink scope={scope} order={order} />
      </>,
    ),
  );
  expect(
    screen
      .getByRole("button", { name: "Ver lançamento no Caixa" })
      .querySelector(".lucide-banknote"),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Ver lançamento no Caixa" }),
  );
  await screen.findByText("Fila existente do Caixa");
  expect(
    state.destination.mock.lastCall?.[0].initialPaymentVisit,
  ).toMatchObject({
    order,
    unit: "matriz",
    view: "check",
    receipt: { at: 10, amountCents: 5000 },
  });
  fireEvent.click(screen.getByRole("button", { name: "Voltar ao pagamento" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    (screen.getByLabelText("Valor ainda não enviado") as HTMLInputElement)
      .value,
  ).toBe("20,00");
});
it.each(["atendente", "delivery", "producao"])(
  "DEC516 does not query the Cash ledger for unauthorized %s",
  (role) => {
    render(access(<PaymentCashLink scope={scope} order={order} />, role));
    expect(screen.queryByRole("button")).toBeNull();
    expect(state.read).not.toHaveBeenCalled();
  },
);
it("DEC516 gates unit, credential, existing receipt and recursive Cash visits", () => {
  const shown = render(
    access(<PaymentCashLink scope={scope} order={order} />, "caixa", [
      "filial-1",
    ]),
  );
  expect(screen.queryByRole("button")).toBeNull();
  expect(state.read).not.toHaveBeenCalled();
  shown.rerender(
    access(
      <PaymentCashLink scope={scope} order={order} />,
      "caixa",
      ["matriz"],
      "b".repeat(64),
    ),
  );
  expect(screen.queryByRole("button")).toBeNull();
  expect(state.read).not.toHaveBeenCalled();
  shown.rerender(
    access(
      <CashWorkspaceContext.Provider value>
        <PaymentCashLink scope={scope} order={order} />
      </CashWorkspaceContext.Provider>,
    ),
  );
  expect(screen.queryByRole("button")).toBeNull();
  expect(state.read).not.toHaveBeenCalled();
  state.read.mockReturnValue({
    record: null,
    completion: { completed: false },
  });
  shown.rerender(access(<PaymentCashLink scope={scope} order={order} />));
  expect(screen.queryByRole("button")).toBeNull();
});
it("DEC516 keeps the origin and visit while a Cash write is in flight", async () => {
  render(access(<PaymentCashLink scope={scope} order={order} />));
  fireEvent.click(
    screen.getByRole("button", { name: "Ver lançamento no Caixa" }),
  );
  await screen.findByText("Fila existente do Caixa");
  fireEvent.click(screen.getByRole("button", { name: "Iniciar conferência" }));
  expect(
    screen
      .getByRole("button", { name: "Voltar ao pagamento" })
      .closest("fieldset")?.disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Voltar ao pagamento" }));
  fireEvent.click(screen.getByRole("button", { name: "Fechar consulta" }));
  expect(screen.getByRole("dialog", { name: "Caixa" })).toBeTruthy();
  act(() => state.destination.mock.lastCall?.[0].onBusyChange(false));
  fireEvent.click(screen.getByRole("button", { name: "Voltar ao pagamento" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("DEC516 opens the history detail and gives the canonical arrival hook the whole linked event", async () => {
  const shown = render(
    <ol>
      <li data-history-record="finance:entry">
        <details>
          <summary>Pagamento recebido · R$ 50,00</summary>
          <CashPaymentHistoryArrival active identity="finance:entry">
            Dinheiro · Ruth
          </CashPaymentHistoryArrival>
        </details>
      </li>
    </ol>,
  );
  await waitFor(() =>
    expect(shown.container.querySelector("details")?.open).toBe(true),
  );
  expect(
    shown.container
      .querySelector("li")
      ?.getAttribute("data-order-search-arrival"),
  ).toBe("true");
  expect(document.activeElement).toBe(
    screen.getByText("Pagamento recebido · R$ 50,00"),
  );
  shown.rerender(
    <ol>
      <li data-history-record="finance:entry">
        <details open>
          <summary>Pagamento recebido · R$ 50,00</summary>
          <CashPaymentHistoryArrival active={false} identity="finance:entry">
            Dinheiro · Ruth
          </CashPaymentHistoryArrival>
        </details>
      </li>
    </ol>,
  );
  expect(
    shown.container
      .querySelector("li")
      ?.hasAttribute("data-order-search-arrival"),
  ).toBe(false);
});
it("DEC516 gives the name semibold hierarchy below the page title", () => {
  render(<PaymentCustomerHeading>Consumidor final</PaymentCustomerHeading>);
  expect(screen.getByText("Consumidor final").className).toContain(
    "font-semibold",
  );
  expect(screen.getByText("Consumidor final").className).toContain("*1.14");
});
