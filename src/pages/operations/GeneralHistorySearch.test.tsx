// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type {
  HistorySearchRow,
  HistorySource,
} from "@/convex/operations/historySearchContracts";
import { historySources } from "@/convex/operations/historySearchContracts";
import { ResultStreams, GeneralHistorySearch } from "./GeneralHistorySearch";
import { OperatorContext } from "@/auth/sessionCredential";
import { OrderSearchVisitContext } from "./OrderSearchContext";
import { OrderTransferBoundary } from "./OrderTransferControl";
import type { Id } from "@/convex/_generated/dataModel";
const transport = vi.hoisted(() => ({ pages: new Map(), more: vi.fn() }));
vi.mock("convex/react", () => ({
  usePaginatedQuery: (_ref: unknown, args: { source: HistorySource }) =>
    transport.pages.get(args.source),
  useQuery: vi.fn(),
}));
vi.mock("./OrderSearchDestination", () => ({
  OrderSearchDestination: ({ onBack }: { onBack: () => void }) => (
    <button onClick={onBack}>Voltar à pesquisa</button>
  ),
}));
afterEach(() => {
  cleanup();
  transport.pages.clear();
  transport.more.mockClear();
});
const row = (key: string, at: number, modality = "Balcão") =>
  ({
    id: key,
    at,
    action: "Pagamento recebido",
    actor: "Ruth",
    modality,
    entry: {
      key,
      name: key === "a" ? "Aister" : "Maria",
      protocol: "#000022",
      stageLabel: "Em preparo",
      target: { kind: "presencial", section: "balcao", stage: "preparing" },
    },
    scope: {
      credential: "test",
      unit: "matriz",
      context: "balcao",
      mode: "atendimento",
    },
  }) as HistorySearchRow;
function seed(pending = false) {
  for (const source of historySources)
    transport.pages.set(source, {
      results: [
        {
          rows: source === "finance" ? [row("a", 300), row("b", 200)] : [],
          watermark: pending && source === "native" ? 250 : null,
        },
      ],
      status: pending && source === "native" ? "CanLoadMore" : "Exhausted",
      loadMore: transport.more,
    });
}
it("merges sources in time order, deduplicates the order and navigates with its current stage", async () => {
  seed();
  transport.pages.set("native", {
    results: [{ rows: [row("a", 100)], watermark: null }],
    status: "Exhausted",
    loadMore: transport.more,
  });
  const open = vi.fn();
  render(
    <ResultStreams
      scope={{ credential: "test", unit: "matriz" }}
      filters={{ search: "ater" }}
      onOpen={open}
    />,
  );
  await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));
  expect(
    screen.getAllByRole("button").map((e) => e.getAttribute("aria-label")),
  ).toEqual(["Aister", "Maria"]);
  fireEvent.click(screen.getByRole("button", { name: "Aister" }));
  expect(open.mock.calls[0][0]).toMatchObject({
    entry: { key: "a", target: { stage: "preparing" } },
  });
});
it("loads the unfinished temporal frontier before revealing older matches", async () => {
  seed(true);
  render(
    <ResultStreams
      scope={{ credential: "test", unit: "matriz" }}
      filters={{ search: "" }}
      onOpen={vi.fn()}
    />,
  );
  await waitFor(() => expect(transport.more).toHaveBeenCalled());
  expect(screen.queryByRole("button", { name: "Maria" })).toBeNull();
  expect(screen.getByRole("button", { name: "Aister" })).toBeTruthy();
});
it("keeps general history search available inside an order reached through search", async () => {
  seed();
  render(
    <OperatorContext.Provider
      value={{
        ready: true,
        credential: "test",
        operator: {
          operatorId: "QA",
          name: "Ruth",
          role: "atendente",
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: async () => {},
      }}
    >
      <OrderSearchVisitContext.Provider
        value={{
          order: { kind: "presencial", pedidoId: "order" as Id<"pedidos"> },
          onBack: vi.fn(),
        }}
      >
        <GeneralHistorySearch scope={{ credential: "test", unit: "matriz" }} />
      </OrderSearchVisitContext.Provider>
    </OperatorContext.Provider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Pesquisar histórico geral" }),
  );
  expect(
    screen.getByRole("searchbox", {
      name: "Item, nome, celular, pedido ou data",
    }),
  ).toBeTruthy();
});
it("preserves the input and loaded results while visiting an order", async () => {
  seed();
  render(
    <OperatorContext.Provider
      value={{
        ready: true,
        credential: "test",
        operator: {
          operatorId: "QA",
          name: "Ruth",
          role: "atendente",
          units: ["matriz"],
        },
        login: vi.fn(),
        logout: async () => {},
      }}
    >
      <GeneralHistorySearch scope={{ credential: "test", unit: "matriz" }} />
    </OperatorContext.Provider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Pesquisar histórico geral" }),
  );
  const input = screen.getByRole("searchbox", {
    name: "Item, nome, celular, pedido ou data",
  });
  fireEvent.change(input, { target: { value: "waster" } });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Aister" })).toBeTruthy(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Aister" }));
  expect(input.isConnected).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Voltar à pesquisa" }));
  expect(
    screen.getByRole("searchbox", {
      name: "Item, nome, celular, pedido ou data",
    }),
  ).toBe(input);
  expect((input as HTMLInputElement).value).toBe("waster");
});
it("keeps the search and its loaded results when a transferred source card leaves the queue", async () => {
  seed();
  function Example({ source = true }: { source?: boolean }) {
    return (
      <OperatorContext.Provider
        value={{
          ready: true,
          credential: "test",
          operator: {
            operatorId: "QA",
            name: "Ruth",
            role: "atendente",
            units: ["matriz"],
          },
          login: vi.fn(),
          logout: async () => {},
        }}
      >
        <OrderTransferBoundary>
          {source && (
            <GeneralHistorySearch
              scope={{ credential: "test", unit: "matriz" }}
            />
          )}
        </OrderTransferBoundary>
      </OperatorContext.Provider>
    );
  }
  const view = render(<Example />);
  fireEvent.click(
    screen.getByRole("button", { name: "Pesquisar histórico geral" }),
  );
  const input = screen.getByRole("searchbox", {
    name: "Item, nome, celular, pedido ou data",
  });
  fireEvent.change(input, { target: { value: "waster" } });
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Aister" })).toBeTruthy(),
  );
  view.rerender(<Example source={false} />);
  expect(
    screen.getByRole("searchbox", {
      name: "Item, nome, celular, pedido ou data",
    }),
  ).toBe(input);
  expect((input as HTMLInputElement).value).toBe("waster");
  expect(screen.getByRole("button", { name: "Aister" })).toBeTruthy();
});
