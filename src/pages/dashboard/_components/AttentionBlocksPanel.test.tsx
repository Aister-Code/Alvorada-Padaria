// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AttentionEntry } from "@/convex/administration/attentionBlocks";
import type { Id } from "@/convex/_generated/dataModel";
import { AttentionBlocksPanel } from "./AttentionBlocksPanel";

const mocked = vi.hoisted(() => ({ read: vi.fn(), mutate: vi.fn() }));
vi.mock("convex/react", () => ({ useQuery: mocked.read }));
vi.mock("@/auth/sessionCredential", () => ({ useOperatorAccess: () => ({ operator: undefined }) }));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: mocked.mutate }),
  clientRequestId: () => "a".repeat(64),
}));
vi.mock("./OperationalDialog", () => ({
  OperationalDialog: ({ title, children, onClose }: {
    title: string; children: React.ReactNode; onClose: () => void;
  }) => <section aria-label={title} role="dialog"><button onClick={onClose}>Fechar</button>{children}</section>,
}));
vi.mock("./PendingEntryCard", () => ({ PendingResolution: () => null }));
vi.mock("@/pages/catalog-reception/DeliveryPendencies", () => ({ DeliveryResolution: () => null }));
vi.mock("@/pages/operations/CourierAssignment", () => ({ CourierAssignment: () => null }));
vi.mock("@/pages/operations/DispatchPanel", () => ({ DispatchControl: () => null }));
vi.mock("@/pages/operations/ClientReceivables", () => ({ ClientReceivables: () => null }));
beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);
const task: AttentionEntry = {
  key: "agenda:123", taskId: "123", source: "agenda", kind: "task",
  title: "Conferir embalagens", note: "Agenda · 02/12/2026 19:00", area: "producao",
  date: "2026-12-02T19:00:00Z", status: "pendente", sender: "Equipe", senderId: "actor",
  recipient: true, sent: false, closed: false, priority: 1, version: 2,
  acknowledged: false, assumed: false, response: "", archived: false, recipients: [],
  fingerprint: "tarefa:2", canAct: true,
};
const scope = { credential: "test", unit: "matriz" };
const parent = { scope, units: ["matriz"], manager: true, onUnitChange: vi.fn(), onHistory: vi.fn(), onBusyChange: vi.fn() };

it("DEC-ERP-715 conclui tarefa no painel e atualiza o cartão somente após a consulta reativa", async () => {
  let open = true;
  mocked.read.mockImplementation((_ref, args) => {
    const count = open ? 1 : 0;
    return { total: count, filtered: count, offset: 0, hasMore: false,
      counts: { orders: 0, delivery: 0, cash: 0, team: count, catalog: 0 },
      page: args.group === "team" && open ? [task] : [] };
  });
  mocked.mutate.mockResolvedValue("123");
  const panel = render(<AttentionBlocksPanel {...parent} />);
  const group = screen.getByRole("button", { name: /Equipe e agenda/ });
  fireEvent.click(group);
  fireEvent.click(screen.getByRole("button", { name: "Ver tarefa" }));
  const drawer = within(screen.getByRole("dialog", { name: "Ver tarefa" }));
  expect(drawer.getByRole("button", { name: "Concluir tarefa" })).toHaveProperty("disabled", true);
  fireEvent.click(drawer.getByRole("checkbox", { name: "Confirmo que a tarefa foi realizada" }));
  fireEvent.click(drawer.getByRole("button", { name: "Concluir tarefa" }));
  await waitFor(() => expect(drawer.getByText("Ação registrada.")).toBeTruthy());
  expect(mocked.mutate.mock.calls[0][1]).toMatchObject({ taskId: "123", expectedVersion: 2, unit: "matriz" });
  expect(group.getAttribute("aria-expanded")).toBe("true");
  expect(within(group).getByLabelText("1 pendências")).toBeTruthy();
  open = false;
  panel.rerender(<AttentionBlocksPanel {...parent} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(group.getAttribute("aria-expanded")).toBe("true");
  expect(within(group).getByLabelText("0 pendências")).toBeTruthy();
});

it("DEC-ERP-715 troca de bloco e envia filtro e paginação ao servidor", () => {
  mocked.read.mockImplementation((_ref, args) => ({
    total: 203, filtered: 203, counts: { orders: 9, delivery: 11, cash: 6, team: 7, catalog: 170 },
    offset: args.offset, hasMore: args.group === "orders", page: args.group ? [task] : [],
  }));
  const openReviews = vi.fn();
  render(<AttentionBlocksPanel {...parent} onReview={openReviews} />);
  fireEvent.click(screen.getByRole("button", { name: /Revisões de cadastro/ }));
  expect(openReviews).toHaveBeenCalledOnce();
  expect(screen.queryByText("170")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Equipe e agenda/ }));
  fireEvent.click(screen.getByRole("button", { name: /Pedidos e conferência/ }));
  expect(screen.getByRole("button", { name: /Equipe e agenda/ }).getAttribute("aria-expanded")).toBe("false");
  fireEvent.change(screen.getByLabelText("Exibir"), { target: { value: "urgent" } });
  fireEvent.click(screen.getByRole("button", { name: "Ver mais deste bloco" }));
  expect(mocked.read.mock.lastCall?.[1]).toMatchObject({ group: "orders", filter: "urgent", offset: 10, shiftOnly: true });
});

it("DEC-ERP-715 alinha título e Exibir na primeira linha e usa o badge compacto nos cartões urgentes", () => {
  mocked.read.mockImplementation((_ref, args) => ({
    total: 1, filtered: 1, counts: { orders: 0, delivery: 0, cash: 0, team: 1, catalog: 0 },
    offset: 0, hasMore: false, page: args.group ? [{ ...task, priority: 0 }] : [],
  }));
  render(<AttentionBlocksPanel {...parent} units={["matriz", "filial-1"]} />);
  const heading = screen.getByRole("heading", { name: "Pendências do turno" });
  const header = heading.parentElement!;
  expect(header.classList.contains("items-baseline")).toBe(true);
  expect(header.children[1]).toBe(screen.getByText("Exibir"));
  expect(header.nextElementSibling?.contains(screen.getByLabelText("Unidade"))).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Equipe e agenda/ }));
  const badge = within(screen.getByRole("article")).getByText("Prioridade alta");
  expect(badge.hasAttribute("data-operational-queue-badge")).toBe(true);
  expect(badge.classList.contains("whitespace-nowrap")).toBe(true);
  expect(badge.classList.contains("rounded-full")).toBe(true);
});

it("DEC-ERP-715 mantém a pendência de entrega até o aceite do novo responsável", () => {
  let pending = true;
  const entry: AttentionEntry = {
    ...task, key: "delivery-receipt:dispatch", title: "Aguardando recebimento do entregador",
    taskId: undefined, source: "delivery_pending", status: "delivery_receipt_pending",
    waiting: true, action: { kind: "courier", id: "courier1" as Id<"operators">, version: 1 },
  };
  mocked.read.mockImplementation((_ref, args) => {
    const count = pending ? 1 : 0;
    return {
      total: count, filtered: count, offset: 0, hasMore: false,
      counts: { orders: 0, delivery: count, cash: 0, team: 0, catalog: 0 },
      page: args.group === "delivery" && pending ? [{ ...entry }] : [],
    };
  });
  const panel = render(<AttentionBlocksPanel {...parent} />);
  const group = screen.getByRole("button", { name: /Entregas e acerto/ });
  fireEvent.click(group);
  fireEvent.click(screen.getByRole("button", { name: "Ver recebimento" }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  entry.action = { kind: "courier", id: "courier2" as Id<"operators">, version: 2 };
  panel.rerender(<AttentionBlocksPanel {...parent} />);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByText("Novo entregador definido. Aguardando recebimento.")).toBeTruthy();
  expect(within(group).getByLabelText("1 pendências")).toBeTruthy();
  pending = false;
  panel.rerender(<AttentionBlocksPanel {...parent} />);
  expect(within(group).getByLabelText("0 pendências")).toBeTruthy();
  expect(group.getAttribute("aria-expanded")).toBe("true");
});
