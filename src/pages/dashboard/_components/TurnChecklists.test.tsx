// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import type { Value } from "convex/values";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { TurnChecklistsData } from "@/convex/operations/orderJourneyContracts";
import { TurnChecklistsDialog } from "./TurnChecklists";

const state = vi.hoisted(() => ({
  data: undefined as TurnChecklistsData | Error | undefined,
  mutate: vi.fn(),
  read: vi.fn(),
}));
const listeners = new Set<() => void>();
const client = {
  watchQuery: (_reference: unknown, args: Record<string, Value>) => {
    state.read(args);
    return {
      localQueryResult: () => {
        if (state.data instanceof Error) throw state.data;
        return state.data;
      },
      onUpdate: (callback: () => void) => {
        listeners.add(callback);
        return () => listeners.delete(callback);
      },
    };
  },
} as unknown as ConvexReactClient;

const scope = { credential: "session", unit: "matriz" };
function panel() {
  return (
    <ConvexProvider client={client}>
      <TurnChecklistsDialog scope={scope} onClose={vi.fn()} />
    </ConvexProvider>
  );
}
vi.mock("../../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: state.mutate }),
}));
vi.mock("../../operations/OrderJourney", () => ({
  OrderJourneyDialog: ({
    scope,
    onBack,
  }: {
    scope: { order: BasketOrder };
    onBack: () => void;
  }) => (
    <div role="dialog" aria-label="Jornada 360º">
      <p>{scope.order.kind === "catalog" && scope.order.requestId}</p>
      <button onClick={onBack}>Voltar</button>
    </div>
  ),
}));
vi.mock("./OperationalPageGuide", () => ({ OperationalPageGuide: () => null }));
vi.mock("./OperationalDialog", () => ({
  OperationalDialog: ({
    title,
    children,
  }: {
    title: string;
    children: ReactNode;
  }) => (
    <div role="dialog" aria-label={title}>
      {children}
    </div>
  ),
}));
afterEach(() => {
  cleanup();
  state.mutate.mockReset();
  state.read.mockReset();
  listeners.clear();
});

it("DEC-ERP-723 abre a Jornada correta e usa a revisão canônica com versão e etapa", async () => {
  const order = { kind: "catalog", requestId: "pedido-000008" } as BasketOrder;
  state.data = {
    now: 20,
    limited: false,
    rows: [
      {
        order,
        channel: "delivery",
        number: "000008",
        customer: "Cliente fictício",
        table: null,
        entryAt: 1,
        canReview: true,
        step: {
          key: "preparation",
          title: "Preparo",
          startAt: 10,
          dueAt: 15,
          pending: ["Conclusão do preparo"],
          review: {
            label: "Itens e observações revisados",
            checked: false,
            version: 2,
            at: null,
            actor: null,
          },
        },
      },
    ],
  };
  render(panel());
  expect(screen.getByText("Prazo vencido")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Itens e observações revisados" }),
  );
  await waitFor(() =>
    expect(state.mutate).toHaveBeenCalledWith(expect.anything(), {
      ...scope,
      order,
      step: "preparation",
      cycle: 10,
      expectedVersion: 2,
      checked: true,
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Abrir Jornada 360º" }));
  expect(
    screen.getByRole("dialog", { name: "Jornada 360º" }).textContent,
  ).toContain("pedido-000008");
  fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
  state.data.rows[0].canReview = false;
  act(() => listeners.forEach((notify) => notify()));
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Abrir Jornada 360º" }),
  ).toBeTruthy();
});

it("DEC-ERP-723 recupera a consulta em aberto ou força uma nova tentativa", () => {
  state.data = new Error("Consulta temporariamente indisponível");
  render(panel());
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(state.read.mock.lastCall?.[0].retry).toBeUndefined();

  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(state.read).toHaveBeenLastCalledWith(
    expect.objectContaining({ ...scope, retry: expect.any(Number) }),
  );
  const firstRetry = state.read.mock.lastCall?.[0].retry;
  fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
  expect(state.read.mock.lastCall?.[0].retry).toBeGreaterThan(firstRetry);

  state.data = { rows: [], limited: false, now: 20 };
  act(() => listeners.forEach((notify) => notify()));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(
    screen.getByText("Nenhum checklist pendente neste período."),
  ).toBeTruthy();
});
