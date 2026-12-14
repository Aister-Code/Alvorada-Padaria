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
import { PendingEntryCard } from "./PendingEntryCard";
import type { Id } from "@/convex/_generated/dataModel";
import type { PendingEntry } from "@/convex/administration/pendingQueue";
import { CorrectionCompletionContext } from "@/pages/operations/CorrectionOrderDestination";
const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => "operation-629",
}));
vi.mock("@/pages/catalog/page", () => ({
  CatalogReadingSurface: ({
    children,
  }: {
    children: import("react").ReactNode;
  }) => <div>{children}</div>,
  HeaderSurfaceCloseButton: () => null,
}));
const order = {
  kind: "presencial" as const,
  pedidoId: "order" as Id<"pedidos">,
};
const row = {
  id: "conference",
  number: "629",
  order,
  version: 1,
  reviewFingerprint: "fingerprint-629",
  state: "pending",
  destination: "delivery",
  cancelled: false,
  items: [
    {
      key: "burger",
      name: "Hambúrguer",
      quantity: 1,
      details: [],
      prepared: true,
    },
  ],
  events: [],
  corrections: [
    {
      id: "issue",
      itemKey: "burger",
      itemName: "Hambúrguer",
      target: "cozinha",
      station: "artesanais",
      label: "Cozinha",
      reason: "Sem queijo",
      attachmentIds: [],
      reported: { actor: { name: "Ruth" }, at: 1 },
      requiresReturn: false,
      canAuthorize: false,
      canCorrect: true,
      status: "A corrigir",
      returnFingerprint: "return",
      ready: false,
      visible: true,
    },
  ],
};
const entry = {
  key: "correction:conference:issue",
  fingerprint: "1",
  source: "correction",
  kind: "task",
  area: "pedidos",
  title: "Correção de preparo",
  note: "Sem queijo",
  correctionReason: "Sem queijo",
  correctionItemName: "Hambúrguer",
  date: new Date().toISOString(),
  sender: "Ruth",
  senderId: "ruth",
  recipient: true,
  sent: false,
  closed: false,
  priority: 0,
  version: 1,
  status: "correction_working",
  acknowledged: false,
  assumed: false,
  response: "",
  archived: false,
  recipients: [],
  order,
  orderNumber: "629",
  customerName: "Marina Lima",
  responsibleName: "Jailson",
  responsibleSectorLabel: "Cozinha",
  canAct: true,
} as PendingEntry;
beforeEach(() => {
  vi.clearAllMocks();
  window.matchMedia = vi.fn().mockReturnValue({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  });
  transport.read.mockImplementation((name) =>
    name === "operations/fulfillment:detail" ? row : undefined,
  );
  transport.write.mockResolvedValue({ version: 2 });
});
afterEach(cleanup);
it("DEC629 histórico traduz os eventos da conferência e preserva todos os registros, autores e motivos em ordem cronológica inversa", () => {
  const actions = [
    "forwarded",
    "assign",
    "correction_reported",
    "returned",
    "correction_reported",
    "corrected",
    "corrected",
    "confirm",
    "release",
    "returned",
    "correction_reported",
    "legacy_event",
  ];
  transport.read.mockImplementation((name) =>
    name === "operations/fulfillment:detail"
      ? {
          ...row,
          events: actions.map((action, index) => ({
            _id: `event-${index}`,
            _creationTime: index,
            action,
            actorPublicId: "001",
            fact: {
              actor: { name: "Ruth" },
              at: Date.parse(
                index >= 9 ? "2026-11-18T17:23:02Z" : "2026-10-20T22:52:14Z",
              ),
            },
            note: index === 10 ? "Teste sistema" : "",
          })),
        }
      : undefined,
  );
  render(
    <PendingEntryCard
      entry={entry}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Detalhes da pendência" }),
  );
  const history = document.querySelector("[data-chronological-history]")!;
  const records = [...history.querySelectorAll("[data-history-record]")];
  expect(records).toHaveLength(actions.length);
  expect(
    records.map((record) => record.getAttribute("data-history-record")),
  ).toEqual(actions.map((_, index) => `conference:event-${index}`).reverse());
  expect(history.querySelectorAll("[data-history-day]")).toHaveLength(2);
  expect(history.querySelectorAll("time")).toHaveLength(actions.length);
  expect(history.textContent).toContain(
    "Responsável pela conferência designado",
  );
  expect(history.textContent).toContain("Encaminhado para conferência");
  expect(history.textContent).toContain("Problema encaminhado ao setor");
  expect(history.textContent).toContain("Correção concluída");
  expect(history.textContent).toContain("Pedido conferido e liberado");
  expect(history.textContent).toContain("Registro atualizado");
  expect(history.textContent).toContain("001 · Ruth");
  expect(history.textContent).toContain("Teste sistema");
  expect(history.textContent).not.toMatch(
    /correction_reported|forwarded|assign|legacy_event/,
  );
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC629 histórico administrativo preserva o motivo e o autor com a mesma composição canônica", () => {
  transport.read.mockImplementation((name) =>
    name === "administration/central:events"
      ? [
          {
            _id: "old",
            action: "Mensagem criada",
            actorName: "Ruth",
            date: "2026-11-17T17:00:00Z",
            reason: "Conferir atendimento",
          },
          {
            _id: "new",
            action: "Resposta registrada",
            actorName: "Jailson",
            date: "2026-11-18T17:00:00Z",
            reason: "Atendimento concluído",
          },
        ]
      : undefined,
  );
  render(
    <PendingEntryCard
      entry={{
        ...entry,
        key: "message:fixture",
        source: "message",
        order: undefined,
        canAct: false,
      }}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Expandir" }));
  const records = [...document.querySelectorAll("[data-history-record]")];
  expect(
    records.map((record) => record.getAttribute("data-history-record")),
  ).toEqual(["administration:new", "administration:old"]);
  expect(records[0].textContent).toContain("Resposta registrada");
  expect(records[0].textContent).toContain("Jailson");
  expect(records[0].textContent).toContain("Atendimento concluído");
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC629 mantém só o responsável no cabeçalho e reúne pedido e motivo nos detalhes", () => {
  render(
    <PendingEntryCard
      entry={entry}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  expect(screen.queryByText("Pedido 629 · Marina Lima")).toBeNull();
  expect(screen.getByText(/Jailson/)).toBeTruthy();
  expect(screen.queryByText("Sem queijo")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Detalhes da pendência" }),
  );
  expect(screen.getByText("Pedido 629 · Marina Lima")).toBeTruthy();
  expect(screen.getByText("Sem queijo")).toBeTruthy();
  expect(screen.getByText(/Solicitado por Ruth/)).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});
it("DEC629 espera do setor é informativa e não oferece CTA de decisão", () => {
  render(
    <PendingEntryCard
      entry={{ ...entry, canAct: false }}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  expect(screen.getByText("Quem precisa agir")).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Conferir correção" }),
  ).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
});
it("DEC629 abre no checklist sem clique, exige item e grava pela mutação canônica", async () => {
  const open = vi.fn(),
    completed = vi.fn();
  render(
    <CorrectionCompletionContext.Provider value={completed}>
      <PendingEntryCard
        entry={entry}
        scope={{ credential: "fixture", unit: "matriz" }}
        manager
        onOpen={open}
      />
    </CorrectionCompletionContext.Provider>,
  );
  expect(
    screen.queryByRole("button", { name: "Conferir correção" }),
  ).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(
    screen.getAllByRole("heading", { name: "Conferir correção" }),
  ).toHaveLength(1);
  expect(screen.getAllByRole("button", { name: "Fechar ação" })).toHaveLength(
    1,
  );
  expect(
    screen.queryByText(/^(Manter|Resolver aqui|Item da correção|Ver menos)$/),
  ).toBeNull();
  const finish = screen.getByRole("button", { name: "Finalizar correção" });
  expect(finish.getAttribute("aria-disabled")).toBe("true");
  fireEvent.click(finish);
  expect(screen.getByText("Confira o item antes de finalizar a correção.")).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "OK" }));
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Conferir Hambúrguer" }),
  );
  fireEvent.click(finish);
  fireEvent.click(finish);
  await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(1));
  expect(transport.write.mock.calls[0]).toEqual([
    "operations/fulfillment:correctionChange",
    expect.objectContaining({
      action: "correct",
      correctionId: "issue",
      expectedVersion: 1,
      expectedFingerprint: "fingerprint-629",
      operationId: "operation-629",
    }),
  ]);
  expect(open).not.toHaveBeenCalled();
  expect(completed).not.toHaveBeenCalled();
  expect(
    await screen.findByRole("heading", { name: "Correção concluída" }),
  ).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Conferir correção" }),
  ).toBeNull();
});

it("DEC629 fechar recolhe a ficha, preserva o estado após atualização e descarta a marcação local", () => {
  const card = (version: number) => (
    <PendingEntryCard
      entry={{
        ...entry,
        version,
        attachmentIds: [
          "evidence" as NonNullable<PendingEntry["attachmentIds"]>[number],
        ],
      }}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />
  );
  const view = render(card(1));
  const open = () =>
    fireEvent.click(screen.getByRole("button", { name: "Conferir correção" }));
  expect(
    screen.getByRole("button", { name: /Detalhes da pendência · 1 anexo/ }),
  ).toBeTruthy();
  expect(screen.queryByText(/Solicitado por Ruth/)).toBeNull();
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Conferir Hambúrguer" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Fechar ação" }));
  expect(screen.queryByRole("checkbox")).toBeNull();
  transport.read.mockReturnValue({ ...row, version: 2 });
  view.rerender(card(2));
  expect(screen.queryByRole("checkbox")).toBeNull();
  open();
  expect(screen.getByRole("checkbox").getAttribute("aria-checked")).toBe(
    "false",
  );
  expect(
    screen
      .getByRole("button", { name: "Finalizar correção" })
      .getAttribute("aria-disabled"),
  ).toBe("true");
  expect(transport.write).not.toHaveBeenCalled();
});

it("DEC629 coloca a autorização nos três pontos só com permissão para conceder", () => {
  const renderCard = () => (
    <PendingEntryCard
      entry={entry}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />
  );
  let canAct = false;
  transport.read.mockImplementation((name) => {
    if (name === "operations/fulfillment:detail") return row;
    if (name === "operations/contextualAccess:status")
      return {
        version: 1,
        amountCents: 0,
        operators: [{ id: "operator", name: "Colaborador", code: "001" }],
        canAct,
        review: null,
      };
  });
  const view = render(renderCard());
  expect(screen.queryByRole("button", { name: "Mais ações" })).toBeNull();
  canAct = true;
  view.rerender(renderCard());
  fireEvent.click(screen.getByRole("button", { name: "Mais ações" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Autorizar colaborador" }),
  );
  expect(
    screen.getByRole("combobox", {
      name: "Autorizar colaborador neste pedido",
    }),
  ).toBeTruthy();
  expect(transport.write).not.toHaveBeenCalled();
});

it("DEC629 atualização de versão invalida a conferência aberta", () => {
  const view = render(
    <PendingEntryCard
      entry={entry}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Conferir Hambúrguer" }),
  );
  transport.read.mockReturnValue({ ...row, version: 2 });
  view.rerender(
    <PendingEntryCard
      entry={{ ...entry, version: 2 }}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  expect(
    screen
      .getByRole("button", { name: "Finalizar correção" })
      .hasAttribute("disabled"),
  ).toBe(true);
  expect(transport.write).not.toHaveBeenCalled();
});

it("DEC629 mantém uma ficha e a sequência do pedido até a conferência final, sem liberar atalhos durante o preparo", () => {
  const correction = { ...entry, canAct: false, preparationComplete: false };
  const conference = {
    ...entry,
    key: "fulfillment:conference",
    source: "fulfillment" as const,
    title: "Conferência · #629",
    status: "correction_pending",
    canAct: false,
  };
  const grouped = {
    ...correction,
    groupKey: "work:order",
    relatedEntries: [correction, conference],
  };
  const view = render(
    <PendingEntryCard
      entry={grouped}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  expect(screen.getAllByRole("article")).toHaveLength(1);
  expect(
    screen.getByRole("list", { name: "Sequência do pedido" }).textContent,
  ).toContain("Aguarda a correção");
  expect(
    screen.queryByRole("button", { name: "Conferir correção" }),
  ).toBeNull();
  const ready = { ...correction, canAct: true, preparationComplete: true };
  view.rerender(
    <PendingEntryCard
      entry={{ ...ready, relatedEntries: [ready, conference] }}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  expect(
    screen.getByRole("checkbox", { name: "Conferir Hambúrguer" }),
  ).toBeTruthy();
  expect(
    screen.getByText("Conferência final · Aguarda a correção"),
  ).toBeTruthy();
  expect(
    screen.queryByRole("list", { name: "Sequência do pedido" }),
  ).toBeNull();
  const finished = { ...ready, closed: true, canAct: false };
  const final = { ...conference, canAct: true, status: "reconference" };
  view.rerender(
    <PendingEntryCard
      entry={{ ...final, relatedEntries: [finished, final] }}
      scope={{ credential: "fixture", unit: "matriz" }}
      manager
      onOpen={vi.fn()}
    />,
  );
  expect(screen.getByRole("button", { name: "Conferir pedido" })).toBeTruthy();
  expect(screen.getAllByText("Pedido 629 · Marina Lima")).toHaveLength(1);
  expect(transport.write).not.toHaveBeenCalled();
});
