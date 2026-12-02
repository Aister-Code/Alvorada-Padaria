// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { ComponentProps, ReactNode } from "react";
import { ConferenceConfirmation } from "./OrderConferenceBoard";
import { ReadyDeliveryScope } from "../catalog-reception/DeliveryPendencies";

const state = vi.hoisted(() => ({
  write: vi.fn(),
  finish: vi.fn(),
  begin: vi.fn(),
  show: vi.fn(),
  clear: vi.fn(),
  cash: null as { blocked: boolean } | null,
}));
vi.mock("convex/react", () => ({
  useQuery: (_ref: unknown, args: unknown) =>
    args === "skip" ? undefined : state.cash,
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      state.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "a".repeat(64),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    show: state.show,
    clear: state.clear,
    node: null,
  }),
}));
vi.mock("./OrderQueueTransition", () => ({
  useOrderQueueTransition: () => state.begin,
  useOrderTransferNotice: () => vi.fn(),
}));
vi.mock("./useReasonMedia", () => ({
  useReasonMedia: () => ({
    reset: vi.fn(),
    committed: vi.fn(),
    drafts: [],
    recording: false,
  }),
}));
vi.mock("./DispatchPanel", () => ({ DeliveryIssueAction: () => null }));
vi.mock("./CashChangeHandoff", () => ({ CashChangeHandoff: () => null }));
vi.mock("./CourierAssignment", () => ({ CourierAssignment: () => null }));
vi.mock("./PaperPreparationChecklist", () => ({
  PaperPreparationChecklist: () => null,
}));
vi.mock("./OrderCorrectionQueue", () => ({ OrderCorrectionQueue: () => null }));
vi.mock("./OrderCorrectionActions", () => ({
  OrderCorrectionActions: () => null,
}));
vi.mock("./ProductionPrintControl", () => ({
  ProductionPrintControl: () => null,
}));
vi.mock("./ProductionPrintHistory", () => ({
  ProductionPrintHistory: () => null,
}));
vi.mock("./OperationalTimelines", () => ({ ConferenceTimeline: () => null }));
vi.mock("./OrderHistoryPrelude", () => ({ OrderHistoryPrelude: () => null }));
vi.mock("./OrderActionsMenu", () => ({ OrderActionsMenu: () => null }));
vi.mock("../catalog/_components/OrderSummaryCard", () => ({
  useOrderCardControls: () => null,
  OrderSummaryCard: () => null,
  OperationalOrderHeading: () => null,
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({ open, title, children, footer }: { open?: boolean; title?: string; children?: ReactNode; footer?: ReactNode }) =>
    open && title === "Pendência" ? <div role="dialog" aria-label={title}>{children}{footer}</div> : null,
}));

type Row = ComponentProps<typeof ConferenceConfirmation>["row"];
function row(overrides: Partial<Row> = {}): Row {
  return {
    order: { kind: "catalog", requestId: "order" },
    version: 7,
    reviewFingerprint: "current-recipe",
    canAct: true,
    canServe: false,
    state: "pending",
    changed: false,
    cancelled: false,
    destination: "delivery",
    courierRequired: true,
    courier: { assigned: true, valid: true, name: "Entregador 02", version: 5 },
    items: [{ key: "burger", name: "Hambúrguer", quantity: 1, prepared: true }],
    confirmed: { actor: { name: "Ruth" }, at: 1793581020389 },
    corrections: [],
    correctionsPending: false,
    problemRoutingRequired: false,
    ...overrides,
  } as Row;
}
beforeEach(() => {
  vi.clearAllMocks();
  state.begin.mockReturnValue(state.finish);
  state.write.mockResolvedValue({ version: 8 });
  state.cash = null;
});
afterEach(cleanup);

it("DEC-ERP-725 confere sachês antes de habilitar a liberação", async () => {
  const packaging = {
    rows: [{ productId: "ketchup", name: "Sachê de ketchup", quantity: 2 }],
    fingerprint: "receita-da-saida",
    confirmed: false,
  } as NonNullable<Row["packaging"]>;
  const view = (snapshot: Row) => <ReadyDeliveryScope.Provider value><ConferenceConfirmation row={snapshot} credential="credential" unit="matriz" /></ReadyDeliveryScope.Provider>;
  const { rerender } = render(view(row({ packaging })));
  const release = () => screen.getByRole("button", { name: "Liberar para entrega" });
  expect(screen.getByText("2 un.")).toBeInTheDocument();
  expect(release()).toHaveAttribute("aria-disabled", "true");
  await act(async () => fireEvent.click(screen.getByRole("button", { name: "Confirmar sachês e embalagens" })));
  expect(state.write).toHaveBeenCalledExactlyOnceWith("operations/fulfillment:confirmStockPackaging", {
    credential: "credential", unit: "matriz", order: row().order, fingerprint: packaging.fingerprint,
  });
  rerender(view(row({ packaging: { ...packaging, confirmed: true } })));
  expect(release()).not.toHaveAttribute("aria-disabled");
});

it("DEC634 mantém a conferência legada do Delivery bloqueada e explica somente no toque", async () => {
  const view = (snapshot: Row) => <ReadyDeliveryScope.Provider value><ConferenceConfirmation row={snapshot} credential="credential" unit="matriz" /></ReadyDeliveryScope.Provider>;
  const mounted = render(view(row({ confirmed: null, correctionsPending: true })));
  const release = () => screen.getByRole("button", { name: "Liberar para entrega" });
  expect(screen.queryByRole("alert")).toBeNull();
  expect(release()).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(release());
  expect(screen.getByRole("alert")).toHaveTextContent("Corrija o item para liberar.");
  expect(state.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  mounted.rerender(view(row({ confirmed: null, version: 8 })));
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(release());
  expect(screen.getByRole("alert")).toHaveTextContent("Confira os itens para liberar.");
  expect(state.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  mounted.rerender(view(row({ version: 9 })));
  expect(release()).not.toHaveAttribute("aria-disabled");
  await act(async () => fireEvent.click(release()));
  expect(state.write).toHaveBeenCalledExactlyOnceWith("operations/fulfillment:change", expect.objectContaining({ action: "release", expectedVersion: 9 }));
});

it("DEC540 only moves the legacy release after its canonical mutation succeeds, retaining courier and review validation", async () => {
  let complete!: (value: { version: number }) => void;
  state.write.mockReturnValue(
    new Promise((resolve) => {
      complete = resolve;
    }),
  );
  render(
    <ConferenceConfirmation
      row={row()}
      credential="credential"
      unit="matriz"
    />,
  );
  const button = screen.getByRole("button", { name: "Liberar para entrega" });
  fireEvent.click(button);
  expect(state.begin).toHaveBeenCalledWith(button);
  expect(state.finish).not.toHaveBeenCalled();
  expect(state.write).toHaveBeenCalledExactlyOnceWith(
    "operations/fulfillment:change",
    {
      credential: "credential",
      unit: "matriz",
      order: { kind: "catalog", requestId: "order" },
      action: "release",
      expectedVersion: 7,
      expectedFingerprint: "current-recipe",
      expectedCourierVersion: 5,
      operationId: "a".repeat(64),
    },
  );
  await act(async () => complete({ version: 8 }));
  expect(state.finish).toHaveBeenCalledExactlyOnceWith({
    orderKey: "catalog:order",
    destination: "delivery",
  });
});

it("does not remove the card or navigate on a failed release", async () => {
  state.write.mockRejectedValue(new Error("conference_conflict"));
  render(
    <ConferenceConfirmation
      row={row()}
      credential="credential"
      unit="matriz"
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Liberar para entrega" }));
  await screen.findByRole("alert");
  expect(state.finish).not.toHaveBeenCalled();
  expect(
    screen.getByRole("button", { name: "Liberar para entrega" }),
  ).toBeEnabled();
});

it.each(["table", "counter"] as const)(
  "does not advance a %s order just because it was released for service",
  async (destination) => {
    render(
      <ConferenceConfirmation
        row={row({ destination, courierRequired: false })}
        credential="credential"
        unit="matriz"
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name:
          destination === "table"
            ? "Liberar para servir"
            : "Liberar para retirada",
      }),
    );
    await waitFor(() => expect(state.write).toHaveBeenCalledOnce());
    await waitFor(() => expect(state.clear).toHaveBeenCalled());
    expect(state.finish).not.toHaveBeenCalled();
  },
);

it.each([
  ["table", "served"],
  ["counter", "delivered"],
] as const)(
  "reports actual %s service, preserving the physical handoff step",
  async (destination, next) => {
    render(
      <ConferenceConfirmation
        row={row({
          destination,
          courierRequired: false,
          state: "released",
          canServe: true,
        })}
        credential="credential"
        unit="matriz"
      />,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name:
          destination === "table"
            ? "Confirmar que foi servido"
            : "Confirmar retirada",
      }),
    );
    await waitFor(() =>
      expect(state.finish).toHaveBeenCalledExactlyOnceWith({
        orderKey: "catalog:order",
        destination: next,
      }),
    );
    expect(state.write).toHaveBeenCalledWith(
      "operations/fulfillment:change",
      expect.objectContaining({ action: "service", expectedVersion: 7 }),
    );
  },
);

it("keeps the cash handoff gate and never moves an order waiting for change", () => {
  state.cash = { blocked: true };
  render(
    <ConferenceConfirmation
      row={row()}
      credential="credential"
      unit="matriz"
    />,
  );
  expect(
    screen.getByRole("button", { name: "Liberar para entrega" }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Liberar para entrega" }));
  expect(state.write).not.toHaveBeenCalled();
  expect(state.finish).not.toHaveBeenCalled();
});
