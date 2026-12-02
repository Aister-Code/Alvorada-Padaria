// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type { TurnChecklistsData } from "@/convex/operations/orderJourneyContracts";
import { TurnChecklistsDialog } from "./TurnChecklists";

const state = vi.hoisted(() => ({
  data: undefined as TurnChecklistsData | undefined,
  mutate: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: () => state.data,
  useQueries: () => ({}),
}));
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
  const scope = { credential: "session", unit: "matriz" };
  const view = render(<TurnChecklistsDialog scope={scope} onClose={vi.fn()} />);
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
  view.rerender(<TurnChecklistsDialog scope={scope} onClose={vi.fn()} />);
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Abrir Jornada 360º" }),
  ).toBeTruthy();
});
