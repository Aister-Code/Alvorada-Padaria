// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState } from "react";
import {
  OrderQueueTransitionBoundary,
  queueTransitionDestination,
  useOrderQueueCard,
  useOrderQueueTransition,
} from "./OrderQueueTransition";
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({ node: null, show: () => 1 }),
}));
afterEach(cleanup);
const queues = (count: number | undefined, allowed = true) => [
  { value: "preparing", count, available: true },
  { value: "ready", count: 4, available: allowed },
];
it("uses the whole authorized queue, never a filtered or paginated empty result", () => {
  expect(
    queueTransitionDestination(queues(19), "preparing", "ready"),
  ).toBeNull();
  expect(
    queueTransitionDestination(queues(undefined), "preparing", "ready"),
  ).toBeNull();
  expect(queueTransitionDestination(queues(0), "preparing", "ready")).toBe(
    "ready",
  );
  expect(
    queueTransitionDestination(queues(0, false), "preparing", "ready"),
  ).toBeNull();
});
let finish:
  ((result: { orderKey: string; destination: string }) => void) | undefined;
function Card({ factualStage }: { factualStage?: string }) {
  const begin = useOrderQueueTransition();
  const card = useOrderQueueCard("presencial:order", factualStage);
  return (
    <>
      <button
        onClick={(event) => {
          finish = begin(event.currentTarget);
        }}
      >
        Enviar
      </button>
      {!card.departed && (
        <p>Pedido original</p>
      )}
    </>
  );
}
function Example({
  count,
  credential = "first",
  allowed = true,
  selectedStage,
  factualStage,
}: {
  count?: number;
  credential?: string;
  allowed?: boolean;
  selectedStage?: string;
  factualStage?: string;
}) {
  const [stage, setStage] = useState("preparing");
  return (
    <OrderQueueTransitionBoundary
      credential={credential}
      unit="matriz"
      stage={selectedStage ?? stage}
      queues={queues(count, allowed)}
      onNavigate={setStage}
    >
      <p>Fila: {selectedStage ?? stage}</p>
      <Card factualStage={factualStage} />
    </OrderQueueTransitionBoundary>
  );
}
const completed = { orderKey: "pdv:order", destination: "ready" };
it("removes the retained selected card only after success and opens the real destination after its last order", () => {
  const view = render(<Example count={1} />);
  fireEvent.click(screen.getByText("Enviar"));
  expect(screen.queryByText("Pedido original")).not.toBeNull();
  act(() => finish!(completed));
  expect(screen.queryByText("Pedido original")).toBeNull();
  expect(screen.queryByText("Fila: preparing")).not.toBeNull();
  view.rerender(<Example count={0} />);
  expect(screen.queryByText("Fila: ready")).not.toBeNull();
  expect(screen.getAllByText("Pedido original")).toHaveLength(1);
  expect(screen.getByRole("dialog", { name: "Enviado para Prontos" })).toBeTruthy();
});
it("keeps the source if another order remains and does not invent permission", () => {
  const view = render(<Example count={2} allowed={false} />);
  fireEvent.click(screen.getByText("Enviar"));
  act(() => finish!(completed));
  view.rerender(<Example count={1} allowed={false} />);
  expect(screen.queryByText("Fila: preparing")).not.toBeNull();
  expect(screen.queryByText("Pedido original")).toBeNull();
  view.rerender(<Example count={0} allowed={false} />);
  expect(screen.queryByText("Fila: ready")).toBeNull();
});
it.each(["credential", "queue"])(
  "ignores delayed success after changing %s",
  (change) => {
    const view = render(<Example count={1} />);
    fireEvent.click(screen.getByText("Enviar"));
    const completeOldAction = finish!;
    view.rerender(
      <Example
        count={0}
        credential={change === "credential" ? "other" : "first"}
        selectedStage={change === "queue" ? "history" : undefined}
      />,
    );
    act(() => completeOldAction(completed));
    expect(screen.queryByText("Pedido original")).not.toBeNull();
    expect(screen.queryByText("Fila: ready")).toBeNull();
  },
);
it("does not remove a card for a mutation that did not change its stage", () => {
  render(<Example count={1} />);
  fireEvent.click(screen.getByText("Enviar"));
  act(() => finish!({ ...completed, destination: "preparing" }));
  expect(screen.queryByText("Pedido original")).not.toBeNull();
});
it("an order returned for correction reappears from fresh facts instead of staying hidden by an ID cache", () => {
  const view = render(<Example count={2} factualStage="preparing" />);
  fireEvent.click(screen.getByText("Enviar"));
  act(() => finish!(completed));
  view.rerender(<Example count={1} factualStage="ready" />);
  expect(screen.queryByText("Pedido original")).toBeNull();
  view.rerender(<Example count={2} factualStage="preparing" />);
  expect(screen.queryByText("Pedido original")).not.toBeNull();
});
it.each(["mesa", "active"])(
  "keeps the open account or aggregate %s screen after sending one order",
  (selectedStage) => {
    render(<Example count={1} selectedStage={selectedStage} />);
    fireEvent.click(screen.getByText("Enviar"));
    act(() => finish!(completed));
    expect(screen.queryByText("Pedido original")).not.toBeNull();
    expect(screen.queryByText("Fila: ready")).toBeNull();
  },
);

it("does not navigate a search that the operator changed while the send was pending", () => {
  render(
    <main>
      <input type="search" aria-label="Buscar pedido" defaultValue="Ana" />
      <Example count={0} />
    </main>,
  );
  fireEvent.click(screen.getByText("Enviar"));
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "Ruth" },
  });
  act(() => finish!(completed));
  expect(screen.queryByText("Pedido original")).not.toBeNull();
  expect(screen.queryByText("Fila: ready")).toBeNull();
});
