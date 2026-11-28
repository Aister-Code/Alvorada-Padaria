// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import { OrderSummaryCard } from "../catalog/_components/OrderSummaryCard";
import { CounterOrderReadyAction } from "./CounterOrderReadyAction";
const native = vi.hoisted(() => ({
  read: vi.fn(),
  conference: vi.fn(),
  payment: vi.fn(),
}));
type Props = {
  onServiceConfirmed?: () => void;
  onBusyChange?: (busy: boolean) => void;
};
vi.mock("convex/react", () => ({ useQuery: () => native.read() }));
vi.mock("./OrderConferenceBoard", () => ({
  OrderConferencePrimary: (props: Props) => {
    native.conference(props);
    return (
      <button onClick={props.onServiceConfirmed}>Conferência canônica</button>
    );
  },
}));
vi.mock("./PaymentControl", () => ({
  PaymentControl: (props: Props) => {
    native.payment(props);
    return (
      <button onClick={() => props.onBusyChange?.(true)}>
        Retirada canônica
      </button>
    );
  },
}));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const order = { kind: "presencial" as const, pedidoId: "pedido" as never };
beforeEach(() => {
  vi.clearAllMocks();
  native.read.mockReturnValue(null);
  window.matchMedia = vi
    .fn()
    .mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
});
afterEach(cleanup);
function show(role = "gerente", confirmed = vi.fn()) {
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
        counterSheet
        revealDetails
        title="Pedido #24"
        footerAction={
          <CounterOrderReadyAction
            scope={scope}
            order={order}
            onServiceConfirmed={confirmed}
          />
        }
      />
    </OperatorContext.Provider>,
  );
}
it("DEC474 aguarda a consulta de conferência sem antecipar retirada", () => {
  native.read.mockReturnValue(undefined);
  show();
  expect(native.payment).not.toHaveBeenCalled();
  expect(native.conference).not.toHaveBeenCalled();
});
it("DEC474 mantém a conferência como fonte e não monta o caminho legado simultâneo", () => {
  native.read.mockReturnValue({ id: "conference" });
  const confirmed = vi.fn();
  show("atendente", confirmed);
  expect(native.conference.mock.lastCall?.[0]).toMatchObject({
    ...scope,
    order,
    includeService: true,
    pickupLabel: "Confirmar retirada",
  });
  expect(native.payment).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Conferência canônica"));
  expect(confirmed).toHaveBeenCalledTimes(1);
});
it.each(["gerente", "caixa", "atendente"])(
  "DEC474 preserva o escopo financeiro autorizado para %s no legado",
  (role) => {
    show(role);
    expect(native.payment.mock.lastCall?.[0]).toMatchObject({
      scope: { ...scope, mode: role === "atendente" ? "atendimento" : "caixa" },
      order,
      serviceOnly: true,
    });
  },
);
it("DEC474 bloqueia os demais controles da ficha durante retirada", () => {
  const { container } = show();
  fireEvent.click(screen.getByText("Retirada canônica"));
  expect(container.querySelector("article")?.hasAttribute("inert")).toBe(true);
});
it("DEC474 não fecha uma seleção nova depois que a origem foi desmontada", () => {
  const confirmed = vi.fn(),
    mounted = show("gerente", confirmed);
  const callback = native.payment.mock.lastCall?.[0].onServiceConfirmed;
  mounted.unmount();
  callback();
  expect(confirmed).not.toHaveBeenCalled();
});
