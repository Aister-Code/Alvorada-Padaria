// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import EncomendasPage, { EncomendaCard } from "./page";
const state = vi.hoisted(() => ({
  mutation: vi.fn(),
  feedback: vi.fn(),
  role: "gerente",
  rows: [] as unknown[],
  read: vi.fn(),
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : state.read(getFunctionName(ref), args),
  usePaginatedQuery: () => ({
    results: state.rows,
    status: "Exhausted",
    loadMore: vi.fn(),
  }),
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => ({
    credential: "a".repeat(64),
    ready: true,
    operator: { role: state.role, units: ["matriz"] },
  }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("@/components/providers/catalogOperationFeedback", () => ({
  useCatalogOperationFeedback: () => ({
    show: state.feedback,
    clear: vi.fn(),
    node: null,
  }),
}));
vi.mock("../clientes/clientRequests", () => ({
  clientRequestId: () => "b".repeat(64),
  useClientRequests: () => ({ mutation: state.mutation }),
}));
vi.mock("../catalog/page", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button aria-label="Fechar menu" onClick={onClose} />
  ),
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("../catalog/_components/OrderTracking", () => ({
  TrackingBoundary: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));
vi.mock("../catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: () => null,
}));
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../operations/ProductionPrintControl", () => ({
  ProductionPrintControl: () => null,
}));
vi.mock("../operations/OrderActionsMenu", () => ({
  OrderActionsMenu: () => null,
}));
vi.mock("../operations/OrderSectionActions", () => ({
  OrderSectionActions: () => null,
}));
vi.mock("../catalog/_components/OrderItemsPreview", () => ({
  ChangesOrderItemsSection: () => <p>Itens configurados</p>,
}));
vi.mock("../operations/OrderPaymentDetails", () => ({
  OrderPaymentDetails: () => <p>Pagamento privado</p>,
}));
vi.mock("../operations/OrderPreparationControl", () => ({
  OrderPreparationControl: () => <button>Preparo concluído autorizado</button>,
}));
vi.mock("../operations/OrderConferenceBoard", () => ({
  OrderConferencePrimary: () => <button>Conferência autorizada</button>,
}));
vi.mock("./EncomendaDetails", () => ({
  EncomendaDetails: () => <p>Especificações e referências</p>,
}));
vi.mock("./EncomendaForm", () => ({
  EncomendaForm: () => <p>Cadastro de encomenda</p>,
}));
const scope = { credential: "a".repeat(64), unit: "matriz" };
const row = {
  id: "pedido" as never,
  number: "000379",
  name: "Ana",
  phone: "69999990000",
  dueAt: Date.now() + 86400000,
  version: 1,
  stage: "confirm" as const,
  fulfillment: "pickup" as const,
  totalCents: 10000,
  receivedCents: 3000,
  remainingCents: 7000,
  product: "1 × Bolo de chocolate",
  itemCount: 1,
};
beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  state.role = "gerente";
  state.rows = [];
  state.mutation.mockResolvedValue({ version: 2 });
  state.read.mockReturnValue(undefined);
});
afterEach(cleanup);
it.each(["grid", "list"])(
  "mostra prazo, produto e sinal real em %s, e expande sem gravar",
  (view) => {
    localStorage.setItem("alvorada_order_queue_view", view);
    render(<EncomendaCard scope={scope} row={row} />);
    expect(screen.getByText("Ana")).toBeTruthy();
    expect(screen.getByText("1 × Bolo de chocolate")).toBeTruthy();
    expect(screen.getByText(/Sinal · R\$.*30,00/)).toBeTruthy();
    expect(screen.getByText(/Saldo · R\$.*70,00/)).toBeTruthy();
    if (view === "grid") {
      expect(screen.queryByText("Especificações e referências")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: /Expandir pedido/ }));
    }
    expect(screen.getByText("Especificações e referências")).toBeTruthy();
    expect(state.mutation).not.toHaveBeenCalled();
  },
);

it("DEC539 Encomendas recolhe pelo expansor da coluna direita sem executar etapa ou pagamento", () => {
  localStorage.setItem("alvorada_order_queue_view", "grid");
  const { container } = render(<EncomendaCard scope={scope} row={row} />);
  const expand = screen.getByRole("button", { name: /Expandir pedido/ });
  expand.focus();
  fireEvent.click(expand);
  const collapse = screen.getByRole("button", { name: /Recolher pedido/ });
  expect(
    container.querySelector("[data-order-card-status-row]")?.contains(collapse),
  ).toBe(true);
  expect(document.activeElement).toBe(collapse);
  expect(screen.getByText("Especificações e referências")).toBeTruthy();
  expect(screen.getByText(/Sinal ·/)).toBeTruthy();
  fireEvent.click(collapse);
  expect(screen.queryByText("Especificações e referências")).toBeNull();
  expect(state.mutation).not.toHaveBeenCalled();
});
it("não confirma cedo, evita clique duplo e só informa sucesso após resposta", async () => {
  let finish!: () => void;
  state.mutation.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ version: 2 });
      }),
  );
  render(<EncomendaCard scope={scope} row={row} />);
  const button = screen.getByRole("button", { name: "Confirmar encomenda" });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(state.mutation).toHaveBeenCalledTimes(1);
  expect(state.feedback).not.toHaveBeenCalled();
  finish();
  await waitFor(() =>
    expect(state.feedback).toHaveBeenCalledWith({
      kind: "success",
      message: "Encomenda confirmada.",
    }),
  );
});
it("mantém a encomenda após falha, mostra erro e reutiliza a operação ao tentar de novo", async () => {
  state.mutation.mockRejectedValueOnce(new Error("offline"));
  render(<EncomendaCard scope={scope} row={row} />);
  fireEvent.click(screen.getByRole("button", { name: "Confirmar encomenda" }));
  await waitFor(() =>
    expect(state.feedback).toHaveBeenCalledWith(
      expect.objectContaining({ kind: "error" }),
    ),
  );
  expect(screen.getByText("Ana")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar encomenda" }));
  await waitFor(() => expect(state.mutation).toHaveBeenCalledTimes(2));
  expect(state.mutation.mock.calls[0][1]).toEqual(
    state.mutation.mock.calls[1][1],
  );
});
it.each(["delivery", "producao", "superadmin"])(
  "não apresenta criação ou dados para %s",
  (role) => {
    state.role = role;
    render(<EncomendasPage onBack={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Nova" })).toBeNull();
    expect(state.read).not.toHaveBeenCalled();
  },
);
it("filtra por prazo e permite a criação sem mudar o modo de apresentação", () => {
  render(<EncomendasPage onBack={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "Amanhã" }));
  expect(
    screen.getByRole("button", { name: "Amanhã" }).getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Nova" }));
  expect(screen.getByText("Cadastro de encomenda")).toBeTruthy();
});
