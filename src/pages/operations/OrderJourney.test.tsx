// @vitest-environment jsdom
import { createPortal } from "react-dom";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { BasketOrder } from "@/convex/operations/basketContracts";
import type {
  JourneyStep,
  OrderJourneyData,
} from "@/convex/operations/orderJourneyContracts";
import { OrderJourneyDialog } from "./OrderJourney";

const transport = vi.hoisted(() => ({
  data: null as OrderJourneyData | null,
  mutate: vi.fn(),
}));
vi.mock("convex/react", () => ({ useQuery: () => transport.data }));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.mutate }),
}));
vi.mock("../dashboard/_components/OperationalDialog", () => ({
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
  vi.useRealTimers();
  transport.mutate.mockReset();
});
const start = Date.UTC(2026, 11, 2, 9);
const scope = {
  credential: "session",
  unit: "matriz",
  order: { kind: "catalog", requestId: "request" } as BasketOrder,
};
const step = (
  part: Pick<JourneyStep, "key" | "title" | "state"> & Partial<JourneyStep>,
): JourneyStep => ({
  startAt: null,
  endAt: null,
  dueAt: null,
  targetMinutes: null,
  actor: null,
  rule: "Consulte os itens.",
  facts: [],
  pending: [],
  review: {
    label: "Etapa revisada",
    checked: false,
    version: 0,
    at: null,
    actor: null,
  },
  ...part,
});
function useOrder(canReview = true) {
  transport.data = {
    channel: "delivery",
    origin: "Cardápio",
    number: "000008",
    customer: "Aister",
    table: null,
    financial: "Pago online",
    state: "active",
    entryAt: start,
    endAt: null,
    now: start + 9_000,
    canReview,
    estimate: { earliestAt: start + 60_000, latestAt: start + 120_000 },
    itemNames: ["Pizza"],
    steps: [
      step({
        key: "entry",
        title: "Entrada",
        state: "done",
        startAt: start,
        endAt: start + 1_000,
        actor: "Ruth",
        facts: [{ label: "Pedido aceito", actor: "Ruth", at: start + 1_000 }],
      }),
      step({
        key: "preparation",
        title: "Preparo",
        state: "current",
        startAt: start + 1_000,
        dueAt: start + 8_000,
        targetMinutes: 12,
        facts: [{ label: "Em preparo", at: start + 1_000, actor: "Ruth" }],
        pending: ["Conclusão do preparo"],
      }),
      step({
        key: "conference",
        title: "Conferência",
        state: "future",
        targetMinutes: 5,
      }),
    ],
  };
}

it("DEC-ERP-722 abre a etapa ativa e permite consultar histórico e etapas futuras com contraste reduzido", () => {
  useOrder();
  const quickAction = vi.fn();
  render(
    <OrderJourneyDialog
      scope={scope}
      onClose={() => {}}
      actions={(key) =>
        key === "preparation" && (
          <button onClick={quickAction}>Avançar preparo</button>
        )
      }
      checks={(key, _data, host) =>
        key === "preparation" &&
        host &&
        createPortal(<button type="button">Concluir preparo</button>, host)
      }
    />,
  );
  const summary = screen.getByRole("region", { name: "Resumo do pedido" });
  expect(summary.children).toHaveLength(3);
  expect(
    within(summary).getByRole("heading", { name: /Pedido #000008 ·/ }),
  ).toBeTruthy();
  expect(screen.getByText("Pago online")).toBeTruthy();
  expect(screen.getByText(/Acima do prazo/)).toBeTruthy();
  expect(screen.getByText(/Previsão de entrega/)).toBeTruthy();
  expect(screen.getByText("1/2 concluídos")).toBeTruthy();
  expect(
    screen
      .getByRole("button", { name: /Preparo.*Etapa atual/ })
      .getAttribute("aria-expanded"),
  ).toBe("true");
  expect(screen.queryByRole("button", { name: "Avançar preparo" })).toBeNull();
  expect(screen.getByRole("button", { name: "Concluir preparo" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
  fireEvent.click(screen.getByRole("button", { name: "Avançar preparo" }));
  expect(quickAction).toHaveBeenCalledOnce();
  const future = screen.getByRole("button", {
    name: /Conferência.*Etapa prevista/,
  });
  expect(
    future.closest("li")?.classList.contains("text-muted-foreground"),
  ).toBe(true);
  fireEvent.click(future);
  expect(screen.getByText("Prazo previsto · 5 min")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Entrada.*Ruth/ }));
  expect(screen.getByText("Pedido aceito")).toBeTruthy();
});

it("DEC-ERP-722 integra o checklist e só oferece revisão gerencial a quem recebeu permissão do servidor", async () => {
  useOrder();
  const props = {
    scope,
    onClose: () => {},
  };
  const view = render(<OrderJourneyDialog {...props} />);
  const dialog = within(screen.getByRole("dialog", { name: "Jornada 360º" }));
  expect(
    dialog.getByRole("region", { name: "Checklist da etapa" }),
  ).toBeTruthy();
  expect(dialog.queryByRole("button", { name: "Checklists" })).toBeNull();
  expect(dialog.queryByRole("button", { name: "Jornada" })).toBeNull();
  transport.mutate.mockResolvedValue(null);
  fireEvent.click(dialog.getByRole("button", { name: "Mais ações" }));
  fireEvent.click(dialog.getByRole("checkbox", { name: "Etapa revisada" }));
  await waitFor(() =>
    expect(transport.mutate).toHaveBeenCalledWith(expect.anything(), {
      ...scope,
      step: "preparation",
      cycle: start + 1_000,
      checked: true,
      expectedVersion: 0,
    }),
  );
  useOrder(false);
  view.rerender(<OrderJourneyDialog {...props} />);
  expect(dialog.queryByRole("checkbox")).toBeNull();
});

it("DEC-ERP-722 atualiza o cronômetro sem reconsultar o pedido", () => {
  vi.useFakeTimers();
  useOrder();
  render(<OrderJourneyDialog scope={scope} onClose={() => {}} />);
  expect(screen.getByLabelText("Tempo na etapa").textContent).toBe("00:08");
  act(() => vi.advanceTimersByTime(3_000));
  expect(screen.getByLabelText("Tempo na etapa").textContent).toBe("00:11");
});
