// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { OperationalRequestsProvider } from "./OperationalRequestsFooter";
import { OperationalRequestsIcon } from "./OperationalRequestNavigation";
import {
  OperationalAttentionProvider,
  OperationalAttentionSource,
  useOperationalRequestPlacement,
} from "./OperationalAttention";
const state = vi.hoisted(() => ({
  real: false,
  queries: vi.fn(),
  rows: [] as unknown[],
  count: 3,
}));
vi.mock("convex/react", async (original) => {
  const actual = await original<typeof import("convex/react")>();
  return {
    ...actual,
    useQuery: () => [],
    useQueries: (args: unknown) => {
      const select = state.real
        ? actual.useQueries
        : () => {
            state.queries(args);
            const result = {
              actorId: "fixture",
              canSeeSector: true,
              openCount: state.count,
              urgentCount: 1,
              page: state.rows,
              hasMore: false,
            };
            return { count: result, list: result };
          };
      return select(args as Parameters<typeof actual.useQueries>[0]);
    },
  };
});
vi.mock("./PendingEntryCard", () => ({
  PendingEntryCard: ({
    entry,
    onOpenSource,
  }: {
    entry: { key: string; title: string; source?: string };
    onOpenSource?: (source: "agenda") => void;
  }) => (
    <article data-key={entry.key}>
      {entry.title}
      {entry.source === "agenda" && (
        <button onClick={() => onOpenSource?.("agenda")}>
          Abrir Agenda da ficha
        </button>
      )}
    </article>
  ),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  state.real = false;
  state.rows = [];
  state.count = 3;
});
const scope = {
  credential: "fixture",
  units: ["matriz"],
  sector: "Delivery",
  manager: true,
  disabled: false,
  onOpen: vi.fn(),
};
function App({ manager = true }: { manager?: boolean }) {
  return (
    <OperationalAttentionProvider urgentInFooter>
      <OperationalRequestsProvider scope={{ ...scope, manager }}>
        <OperationalRequestsIcon />
      </OperationalRequestsProvider>
    </OperationalAttentionProvider>
  );
}
it("DEC629 assinatura real useQueries permanece estável sem republicação infinita", () => {
  state.real = true;
  const result = {
    actorId: "fixture",
    canSeeSector: true,
    openCount: 4,
    urgentCount: 1,
    page: [],
    hasMore: false,
  };
  const update = vi.fn(() => () => {});
  const client = {
    watchQuery: () => ({ onUpdate: update, localQueryResult: () => result }),
  } as unknown as ConvexReactClient;
  render(
    <ConvexProvider client={client}>
      <App />
    </ConvexProvider>,
  );
  expect(update).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole("button", { name: "Pendências" }).textContent,
  ).toContain("4");
});
it("DEC629 abrir a central não apaga o contador de abertos e não marca tarefa resolvida", () => {
  render(<App />);
  const bell = screen.getByRole("button", { name: "Pendências" });
  expect(bell.textContent).toContain("3");
  fireEvent.click(bell);
  const dialog = screen.getByRole("dialog", { name: "Pendências" });
  expect(
    within(dialog).getByRole("status", { name: "3 pendências em aberto" }),
  ).toBeTruthy();
  expect(
    within(dialog).queryByRole("button", { name: /Fechar painel/ }),
  ).toBeNull();
  expect(
    within(dialog)
      .getAllByText("Pendências")
      .filter((node) => !node.classList.contains("sr-only")),
  ).toHaveLength(1);
  fireEvent.click(
    within(dialog).getByRole("button", { name: "Voltar ao Delivery" }),
  );
  expect(bell.textContent).toContain("3");
});
it("DEC629 retorno aparece como ficha sem agregado contraditório e sem navegação extra", () => {
  state.rows = [
    { key: "correction:conference:issue", title: "Conferir Hambúrguer" },
  ];
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Pendências" }));
  expect(screen.getByText("Conferir Hambúrguer")).toBeTruthy();
  expect(screen.queryByText("Nenhuma pendência neste filtro.")).toBeNull();
  expect(screen.queryByText("1 pedido")).toBeNull();
});
it("DEC629 urgência é filtro e mantém o total aberto do escopo", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Pendências" }));
  fireEvent.click(screen.getByRole("button", { name: "Urgentes" }));
  const last = state.queries.mock.lastCall?.[0];
  expect(last.list.args.urgent).toBe(true);
  expect(last.list.args.filters.status).toBe("active");
  fireEvent.click(screen.getByRole("button", { name: "Concluídas" }));
  expect(state.queries.mock.lastCall?.[0].list.args).toMatchObject({
    urgent: false,
    filters: { status: "closed" },
  });
});
it("DEC629 filtros Minhas e Do setor só alteram a consulta após Aplicar filtros", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Pendências" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Filtros de pendências" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Minhas" }));
  expect(state.queries.mock.lastCall?.[0].count.args.view).toBe("sector");
  fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
  expect(state.queries.mock.lastCall?.[0].count.args.view).toBe("mine");
});
it("DEC629 Tipo só altera a consulta ao aplicar, pode ser removido na lista e preserva o contador", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Pendências" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Filtros de pendências" }),
  );
  fireEvent.change(screen.getByLabelText("Tipo"), {
    target: { value: "correction" },
  });
  expect(state.queries.mock.lastCall?.[0].list.args.type).toBe("all");
  fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
  expect(state.queries.mock.lastCall?.[0].list.args.type).toBe("correction");
  expect(
    screen.getByRole("status", { name: "3 pendências em aberto" }),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Remover filtro Retornos e correções" }),
  );
  expect(state.queries.mock.lastCall?.[0].list.args.type).toBe("all");
});
it("DEC629 fechar o funil descarta escolhas sem aplicar e Hoje envia datas válidas à consulta existente", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Pendências" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Filtros de pendências" }),
  );
  fireEvent.change(screen.getByLabelText("Tipo"), {
    target: { value: "refund" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Filtros de pendências" }),
  );
  expect(state.queries.mock.lastCall?.[0].list.args.type).toBe("all");
  fireEvent.click(
    screen.getByRole("button", { name: "Filtros de pendências" }),
  );
  expect((screen.getByLabelText("Tipo") as HTMLSelectElement).value).toBe(
    "all",
  );
  fireEvent.change(screen.getByLabelText("Período"), {
    target: { value: "today" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Aplicar filtros" }));
  const filters = state.queries.mock.lastCall?.[0].list.args.filters;
  expect(filters.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(filters.through).toBe(filters.from);
  fireEvent.click(screen.getByRole("button", { name: "Remover filtro Hoje" }));
  expect(
    state.queries.mock.lastCall?.[0].list.args.filters.from,
  ).toBeUndefined();
});
it("DEC629 colaborador inicia em Minhas e só vê o que o servidor autoriza", () => {
  render(<App manager={false} />);
  expect(state.queries.mock.lastCall?.[0].count.args.view).toBe("mine");
});
it("DEC551 publicação de correções continua estável com a central compartilhada", () => {
  const published = vi.fn();
  function Corrections() {
    const active = useOperationalRequestPlacement();
    published();
    return active ? (
      <OperationalAttentionSource
        items={[
          {
            key: "correction:1",
            fingerprint: "1",
            group: "correction",
            level: "pending",
            title: "Correção",
            open: vi.fn(),
          },
        ]}
      />
    ) : null;
  }
  render(
    <OperationalAttentionProvider urgentInFooter>
      <Corrections />
      <OperationalRequestsProvider scope={scope}>
        <OperationalRequestsIcon />
      </OperationalRequestsProvider>
    </OperationalAttentionProvider>,
  );
  expect(published).toHaveBeenCalledTimes(1);
});

it("DEC629 troca de sessão desmonta a central e seus filtros", () => {
  const view = render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Pendências" }));
  expect(screen.getByRole("dialog", { name: "Pendências" })).toBeTruthy();
  view.rerender(
    <OperationalAttentionProvider urgentInFooter>
      <OperationalRequestsProvider
        scope={{ ...scope, credential: "new-session" }}
      >
        <OperationalRequestsIcon />
      </OperationalRequestsProvider>
    </OperationalAttentionProvider>,
  );
  expect(screen.queryByRole("dialog", { name: "Pendências" })).toBeNull();
});

it("DEC629 encaminha a tarefa à Agenda sem depender de aviso agregado", () => {
  state.rows = [
    { key: "agenda:task", title: "Tarefa do setor", source: "agenda" },
  ];
  const agenda = vi.fn();
  render(
    <OperationalAttentionProvider urgentInFooter>
      <OperationalRequestsProvider scope={{ ...scope, onOpenAgenda: agenda }}>
        <OperationalRequestsIcon />
      </OperationalRequestsProvider>
    </OperationalAttentionProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Pendências" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Abrir Agenda da ficha" }),
  );
  expect(agenda).toHaveBeenCalledOnce();
  expect(screen.queryByRole("dialog", { name: "Pendências" })).toBeNull();
});
