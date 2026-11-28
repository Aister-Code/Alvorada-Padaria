// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EncomendaForm } from "./EncomendaForm";
const state = vi.hoisted(() => ({
  mutation: vi.fn(),
  query: vi.fn(),
  feedback: vi.fn(),
}));
vi.mock("convex/react", () => ({ useQuery: () => ({ addresses: [] }) }));
vi.mock("../clientes/clientRequests", () => ({
  clientRequestId: () => "a".repeat(64),
  useClientRequests: () => ({ mutation: state.mutation, query: state.query }),
}));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    show: state.feedback,
    clear: vi.fn(),
    node: null,
  }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    children,
    footer,
  }: {
    children: React.ReactNode;
    footer: React.ReactNode;
  }) => (
    <div>
      {children}
      {footer}
    </div>
  ),
}));
vi.mock("../clientes/CustomerPicker", () => ({
  default: ({ onChange }: { onChange: (client: unknown) => void }) => (
    <button onClick={() => onChange({ _id: "client", name: "Ana" })}>
      Selecionar Ana
    </button>
  ),
}));
vi.mock("../catalog/_components/OperationalCatalogLayer", () => ({
  OperationalCatalogLayer: ({
    children,
  }: {
    children: (help: null) => React.ReactNode;
  }) => <div>{children(null)}</div>,
}));
vi.mock("../catalog/_components/OperationalItemCard", () => ({
  OperationalItemCard: ({ item }: { item: { name: string } }) => (
    <p>{item.name}</p>
  ),
}));
vi.mock("../catalog/_components/OperationalProductPicker", () => ({
  OperationalProductPicker: ({
    onInclude,
  }: {
    onInclude: (items: unknown[]) => Promise<void>;
  }) => (
    <button
      onClick={() =>
        void onInclude([
          {
            itemKey: "draft",
            productKey: "cake",
            expectedUnitCents: 5000,
            quantity: 1,
            note: "",
            complements: [],
            upgradeKey: null,
            optionKey: null,
            legacySizeIndex: null,
            pizza: null,
          },
        ])
      }
    >
      Escolher bolo
    </button>
  ),
}));
beforeEach(() => {
  vi.clearAllMocks();
  state.query.mockResolvedValue([
    { itemKey: "item", name: "Bolo de chocolate" },
  ]);
  state.mutation.mockResolvedValue({ pedidoId: "order" });
});
afterEach(cleanup);
it("salva cliente, escolhas e prazo de Rondônia, sem inventar sinal pago", async () => {
  const onSaved = vi.fn();
  render(
    <EncomendaForm
      scope={{ credential: "fixture", unit: "matriz" }}
      onClose={vi.fn()}
      onSaved={onSaved}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Selecionar Ana" }));
  fireEvent.change(screen.getByLabelText("Data e hora da encomenda"), {
    target: { value: "2027-01-01T10:00" },
  });
  fireEvent.change(screen.getByLabelText("Decoração"), {
    target: { value: "Flores" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Adicionar produto" }));
  fireEvent.click(screen.getByRole("button", { name: "Escolher bolo" }));
  await screen.findByText("Bolo de chocolate");
  fireEvent.click(screen.getByRole("button", { name: "Salvar encomenda" }));
  await waitFor(() =>
    expect(onSaved).toHaveBeenCalledWith(
      "order",
      Date.parse("2027-01-01T14:00:00Z"),
    ),
  );
  expect(state.mutation.mock.calls[0][1]).toMatchObject({
    clientId: "client",
    details: { decoration: "Flores" },
    fulfillment: "pickup",
    items: [{ productKey: "cake" }],
  });
  expect(state.mutation.mock.calls[0][1]).not.toHaveProperty("receivedCents");
  expect(state.feedback).toHaveBeenCalledWith({
    kind: "success",
    message: "Encomenda salva.",
  });
});
