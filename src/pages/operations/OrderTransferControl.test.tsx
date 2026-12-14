// @vitest-environment jsdom
import { useState, type ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import {
  OrderTransferDialog,
  OrderTransferBoundary,
  useOrderTransfer,
  TransferOriginBoundary,
  useTransferOriginRelease,
} from "./OrderTransferControl";
const transport = vi.hoisted(() => ({ write: vi.fn(), eligible: true }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0]) =>
    getFunctionName(ref) === "operations/orderTransfer:detail"
      ? {
          eligible: transport.eligible,
          protocol: "#000022",
          name: "Aister",
          current: "consumo_local",
          fingerprint: "snapshot",
          tableKeys: ["salao:02"],
        }
      : getFunctionName(ref) === "operations/changes:detail"
        ? { fulfillmentOptions: {} }
        : null,
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.write }),
  clientRequestId: () => "a".repeat(64),
}));
vi.mock("./OrderFulfillmentControl", () => ({
  FulfillmentForm: ({ target }: { target: string }) => (
    <p>Entrega canônica · {target}</p>
  ),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    onClose,
    busy,
  }: {
    children: ReactNode;
    onClose: () => void;
    busy: boolean;
  }) => (
    <section role="dialog">
      <button disabled={busy} onClick={onClose}>
        Voltar ao pedido
      </button>
      {children}
    </section>
  ),
}));
afterEach(() => {
  cleanup();
  transport.write.mockReset();
  transport.eligible = true;
});
const props = {
  scope: {
    credential: "test",
    unit: "matriz" as const,
    mode: "atendimento" as const,
  },
  pedidoId: "order" as Id<"pedidos">,
  onClose: vi.fn(),
};
it("requires explicit modality/table and submits once while preserving the original order ID", async () => {
  transport.write.mockReturnValue(new Promise(() => {}));
  render(<OrderTransferDialog {...props} />);
  expect(
    screen.queryByRole("button", { name: "Transferir atendimento" }),
  ).toBeNull();
  fireEvent.click(screen.getByRole("checkbox", { name: "Mesa" }));
  expect(
    (
      screen.getByRole("button", {
        name: "Transferir atendimento",
      }) as HTMLButtonElement
    ).disabled,
  ).toBe(true);
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "salao:02" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Transferir atendimento" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Transferindo..." }));
  await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
  expect(transport.write.mock.calls[0][1]).toMatchObject({
    pedidoId: "order",
    tableKey: "salao:02",
    expectedFingerprint: "snapshot",
  });
});
it("reuses delivery fields and keeps unavailable transfer blocked", () => {
  const view = render(<OrderTransferDialog {...props} />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Delivery" }));
  expect(screen.getByText("Entrega canônica · delivery")).toBeTruthy();
  transport.eligible = false;
  view.rerender(<OrderTransferDialog {...props} />);
  expect(screen.queryByRole("checkbox", { name: "Mesa" })).toBeNull();
  expect(screen.getByRole("alert").textContent).toContain(
    "não pode ser transferido",
  );
});
it("keeps the transfer session mounted when its source card leaves the queue", () => {
  function Card() {
    const open = useOrderTransfer();
    return (
      <button
        onClick={() => open?.({ scope: props.scope, pedidoId: props.pedidoId })}
      >
        Transferir da ficha
      </button>
    );
  }
  function Example() {
    const [card, setCard] = useState(true);
    return (
      <OrderTransferBoundary>
        {card && <Card />}
        <button onClick={() => setCard(false)}>Remover ficha da fila</button>
      </OrderTransferBoundary>
    );
  }
  render(<Example />);
  fireEvent.click(screen.getByRole("button", { name: "Transferir da ficha" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Remover ficha da fila" }),
  );
  expect(screen.getByRole("checkbox", { name: "Mesa" })).toBeTruthy();
});
it("releases the old selected readers before the mutation and keeps the confirmation mounted", async () => {
  function Card() {
    const open = useOrderTransfer(),
      releaseOrigin = useTransferOriginRelease();
    return (
      <button
        onClick={() =>
          open?.({
            scope: props.scope,
            pedidoId: props.pedidoId,
            releaseOrigin: releaseOrigin ?? undefined,
          })
        }
      >
        Ficha original
      </button>
    );
  }
  function Example() {
    const [card, setCard] = useState(true);
    return (
      <OrderTransferBoundary>
        <TransferOriginBoundary onRelease={() => setCard(false)}>
          {card && <Card />}
        </TransferOriginBoundary>
      </OrderTransferBoundary>
    );
  }
  transport.write.mockImplementation(() => {
    expect(screen.queryByRole("button", { name: "Ficha original" })).toBeNull();
    return new Promise(() => {});
  });
  render(<Example />);
  fireEvent.click(screen.getByRole("button", { name: "Ficha original" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Mesa" }));
  fireEvent.change(screen.getByRole("combobox"), {
    target: { value: "salao:02" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Transferir atendimento" }),
  );
  await waitFor(() => expect(transport.write).toHaveBeenCalledOnce());
  expect(screen.getByRole("button", { name: "Transferindo..." })).toBeTruthy();
});
