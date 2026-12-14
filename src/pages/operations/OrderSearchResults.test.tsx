// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useState } from "react";
import type { OrderSearchEntry } from "@/convex/operations/orderSearchContracts";
import type { Id } from "@/convex/_generated/dataModel";
import { OrderSearchResults } from "./OrderSearchResults";
import { OrderSearchDestination } from "./OrderSearchDestination";
import { useOrderSearchVisit } from "./OrderSearchContext";
const transport = vi.hoisted(() => ({
  rows: [] as unknown[],
  current: undefined as unknown,
  pages: vi.fn(),
  loadMore: vi.fn(),
  directStatus: "Exhausted",
  similarStatus: "Exhausted",
}));
vi.mock("convex/react", () => ({
  useQuery: () => transport.current,
  usePaginatedQuery: (_ref: unknown, args: { match?: string } | "skip") => {
    transport.pages(args);
    return {
      results:
        args === "skip"
          ? []
          : transport.rows.filter((row) =>
              args.match === "direct"
                ? (row as OrderSearchEntry).rank <= 1
                : args.match === "other"
                  ? (row as OrderSearchEntry).rank >= 100
                  : (row as OrderSearchEntry).rank > 1 &&
                    (row as OrderSearchEntry).rank < 100,
            ),
      status:
        args !== "skip" && args.match === "direct"
          ? transport.directStatus
          : args !== "skip" && args.match === "similar"
            ? transport.similarStatus
            : "Exhausted",
      loadMore: transport.loadMore,
    };
  },
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("../catalog/_components/OrderTracking", () => ({
  TrackingBoundary: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("./OrderPaymentDetails", () => ({ OrderPaymentDetails: () => null }));
vi.mock("./OrderDraftResume", () => ({
  OrderDraftResume: ({ onClose }: { onClose: () => void }) => (
    <section aria-label="Retomada original">
      <button onClick={onClose}>Voltar da retomada</button>
    </section>
  ),
}));
vi.mock("../dashboard/_components/OperationalPageHeader", () => ({
  OperationalPageHeader: ({
    title,
    subtitle,
    onBack,
  }: {
    title: string;
    subtitle: string;
    onBack: () => void;
  }) => (
    <header>
      <button onClick={onBack}>Fechar pesquisa</button>
      <h1>{title}</h1>
      <p>{subtitle}</p>
    </header>
  ),
}));
function NativePage(props: {
  initialView?: string;
  initialStage?: string;
  initialQueue?: string;
  onBack: () => void;
}) {
  const visit = useOrderSearchVisit();
  return (
    <section aria-label="Ficha nativa">
      <p>{props.initialView ?? props.initialStage ?? props.initialQueue}</p>
      <p>{JSON.stringify(visit?.order)}</p>
      <button onClick={props.onBack}>Voltar à pesquisa</button>
    </section>
  );
}
vi.mock("../presencial/page", () => ({
  default: (props: Parameters<typeof NativePage>[0]) => (
    <NativePage {...props} />
  ),
}));
vi.mock("../encomendas/page", () => ({
  default: (props: Parameters<typeof NativePage>[0]) => (
    <NativePage {...props} />
  ),
}));
vi.mock("../catalog-reception/page", () => ({
  default: (props: Parameters<typeof NativePage>[0]) => (
    <NativePage {...props} />
  ),
}));
vi.mock("./DispatchPage", () => ({
  DispatchPage: (props: Parameters<typeof NativePage>[0]) => (
    <NativePage {...props} />
  ),
}));
const scope = {
  credential: "a",
  unit: "matriz",
  context: "balcao" as const,
  mode: "atendimento" as const,
};
const entry = (id: string, name: string, rank = 3): OrderSearchEntry => ({
  key: `presencial:${id}`,
  order: { kind: "presencial", pedidoId: id as Id<"pedidos"> },
  protocol: id,
  name,
  submittedAt: 1,
  summary: {
    customerName: name,
    itemSummary: "01 Misto",
    itemCount: 1,
    totalCents: 900,
    basketNumbers: [],
  },
  target: { kind: "presencial", section: "balcao", stage: "ready" },
  stageLabel: "Prontos",
  rank,
  active: true,
  sortAt: 1,
});
it("DEC523 explica a correspondência pelo produto e abre na etapa original", () => {
  const row = {
    ...entry("523", "Consumidor final", 0),
    matchedProduct: "Misto Quente",
    summary: {
      ...entry("523", "Consumidor final").summary,
      attendant: { id: "002", name: "Ruth" },
    },
  };
  transport.rows = [row];
  const open = vi.fn();
  render(
    <OrderSearchResults
      scope={scope}
      title="Balcão"
      search="misto"
      onChange={() => {}}
      onClose={() => {}}
      onOpen={open}
    />,
  );
  expect(screen.getByText("Contém: Misto Quente")).toBeTruthy();
  expect(screen.getByLabelText("Atendente: 002 | Ruth")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Abrir pedido/ }));
  expect(open).toHaveBeenCalledWith(row);
});
beforeEach(() => {
  transport.directStatus = "Exhausted";
  transport.similarStatus = "Exhausted";
  transport.pages.mockClear();
  transport.loadMore.mockClear();
  transport.rows = [];
  transport.current = undefined;
  localStorage.setItem("alvorada_order_queue_view", "grid");
});
it.each([false, true])(
  "cores temporárias seguem a etapa real entre módulos, preservando rascunhos (noite=%s)",
  (night) => {
    const rows: OrderSearchEntry[] = [
      {
        ...entry("001", "Cliente balcão"),
        target: { kind: "presencial", section: "balcao", stage: "open" },
        stageLabel: "Abertos",
      },
      {
        ...entry("002", "Cliente mesa"),
        target: { kind: "presencial", section: "mesa", stage: "preparing" },
        stageLabel: "Em preparo",
      },
      {
        ...entry("003", "Cliente encomenda"),
        target: { kind: "encomenda", stage: "scheduled" },
        stageLabel: "Agendadas",
      },
      {
        ...entry("004", "Cliente delivery"),
        target: { kind: "catalog", stage: "delivery" },
        stageLabel: "Em entrega",
      },
      {
        ...entry("005", "Cliente entregador"),
        target: { kind: "dispatch", stage: "assigned" },
        stageLabel: "Prontos",
      },
      {
        ...entry("006", "Cliente cancelado"),
        target: { kind: "catalog", stage: "history" },
        stageLabel: "Cancelado",
      },
      {
        ...entry("007", "Cliente rascunho"),
        target: { kind: "presencial", section: "balcao", stage: "history" },
        stageLabel: "Rascunho",
        summary: {
          ...entry("007", "Cliente rascunho").summary,
          itemCount: 0,
          totalCents: 0,
        },
      },
    ];
    transport.rows = rows;
    const onOpen = vi.fn();
    const { container } = render(
      <div className={night ? "dark" : undefined}>
        <OrderSearchResults
          scope={scope}
          title="Balcão"
          search="cliente"
          onChange={() => {}}
          onClose={() => {}}
          onOpen={onOpen}
        />
      </div>,
    );
    const tags = [
      ...container.querySelectorAll(
        "[data-order-search-stage] [data-operational-stage]",
      ),
    ];
    expect(
      tags.map((tag) => tag.getAttribute("data-operational-stage")),
    ).toEqual([
      "open",
      "preparing",
      "scheduled",
      "delivery",
      "assigned",
      "cancelled",
    ]);
    expect(tags.map((tag) => tag.textContent)).toEqual(
      rows.slice(0, 6).map((row) => row.stageLabel),
    );
    expect(screen.getAllByText("Rascunho")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: /Abrir pedido #004/ }));
    expect(onOpen).toHaveBeenCalledWith(rows[3]);
  },
);
it("termina as páginas diretas antes de revelar nomes aproximados", () => {
  transport.rows = [entry("000024", "Aister"), entry("000021", "Aiter", 0)];
  transport.directStatus = "CanLoadMore";
  const props = {
    scope,
    title: "Balcão",
    search: "aiter",
    onChange: () => {},
    onClose: () => {},
    onOpen: () => {},
  };
  const view = render(<OrderSearchResults {...props} />);
  expect(screen.getByText("Aiter")).toBeTruthy();
  expect(screen.queryByText("Aister")).toBeNull();
  expect(
    transport.pages.mock.calls.some(
      ([args]) => args !== "skip" && args.match === "similar",
    ),
  ).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
  expect(transport.loadMore).toHaveBeenCalledWith(20);
  transport.directStatus = "Exhausted";
  view.rerender(<OrderSearchResults {...props} />);
  expect(screen.getByText("Aister")).toBeTruthy();
});
it("DEC490 avança páginas vazias no Delivery e mantém o texto e o foco", () => {
  transport.directStatus = "CanLoadMore";
  const delivery = { ...scope, context: "catalog" as const };
  function Search() {
    const [search, setSearch] = useState("");
    return (
      <OrderSearchResults
        scope={delivery}
        title="Delivery"
        search={search}
        onChange={setSearch}
        onClose={() => {}}
        onOpen={() => {}}
      />
    );
  }
  const view = render(<Search />);
  const field = screen.getByRole<HTMLInputElement>("searchbox");
  expect(document.activeElement).toBe(field);
  fireEvent.input(field, { target: { value: "Ai" } });
  expect(transport.loadMore).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("status").textContent).toBe("Carregando pedidos...");
  expect(screen.queryByRole("button", { name: "Carregar mais" })).toBeNull();
  expect(screen.queryByText("Nenhum pedido encontrado.")).toBeNull();

  transport.rows = [entry("024", "Aister", 0)];
  transport.directStatus = "Exhausted";
  view.rerender(<Search />);
  expect(screen.getByText("Aister")).toBeTruthy();
  expect(screen.getByRole("searchbox")).toBe(field);
  expect(field.value).toBe("Ai");
  expect(document.activeElement).toBe(field);
});
it("DEC493 esgota diretos e semelhantes antes de exibir Outras aproximações", () => {
  transport.rows = [
    entry("001", "Aister", 105.125),
    entry("002", "Aiter", 4.1),
    entry("003", "Walter", 3.04),
    entry("004", "Water", 0),
  ];
  transport.directStatus = "CanLoadMore";
  transport.similarStatus = "CanLoadMore";
  const open = vi.fn();
  const props = {
    scope,
    title: "Balcão",
    search: "water",
    onChange: () => {},
    onClose: () => {},
    onOpen: open,
  };
  const view = render(<OrderSearchResults {...props} />);
  expect(screen.getByText("Water")).toBeTruthy();
  expect(screen.queryByText("Walter")).toBeNull();
  expect(screen.queryByText("Aister")).toBeNull();
  transport.directStatus = "Exhausted";
  view.rerender(<OrderSearchResults {...props} />);
  expect(screen.getByText("Walter")).toBeTruthy();
  expect(screen.queryByText("Aister")).toBeNull();
  expect(
    transport.pages.mock.calls.some(
      ([args]) => args !== "skip" && args.match === "other",
    ),
  ).toBe(false);
  transport.similarStatus = "Exhausted";
  view.rerender(<OrderSearchResults {...props} />);
  expect(
    screen.getByRole("region", { name: "Outras aproximações" }).textContent,
  ).toContain("Aister");
  fireEvent.click(screen.getByRole("button", { name: "Abrir pedido #001" }));
  expect(open).toHaveBeenCalledWith(transport.rows[0]);
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
it.each([false, true])(
  "resultado aproxima nomes e abre por um único controle canônico, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    const similar = entry("000024", "Aister"),
      direct = entry("000021", "Aiter", 0);
    transport.rows = [similar, direct];
    const open = vi.fn();
    render(
      <OrderSearchResults
        scope={scope}
        title="Balcão"
        search="aiter"
        onChange={() => {}}
        onClose={() => {}}
        onOpen={open}
      />,
    );
    expect(screen.getByText("Resultados da pesquisa")).toBeTruthy();
    const cards = screen.getAllByRole("article");
    expect(cards.map((card) => card.getAttribute("aria-label"))).toEqual([
      "000021 · Aiter",
      "000024 · Aister",
    ]);
    expect(screen.getAllByText("Prontos")).toHaveLength(2);
    expect(
      transport.pages.mock.calls.some(
        ([args]) => args !== "skip" && args.search === "aiter" && !args.stage,
      ),
    ).toBe(true);
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir pedido #000024" }),
    );
    expect(open).toHaveBeenCalledWith(similar);
    expect(
      screen.queryByRole("button", { name: /Recolher pedido/ }),
    ).toBeNull();
  },
);
it.each([
  { kind: "presencial", section: "mesa", stage: "served" },
  { kind: "encomenda", stage: "scheduled" },
  { kind: "catalog", stage: "preparing" },
  { kind: "dispatch", stage: "en_route" },
] as const)(
  "usa o destino revalidado, não a etiqueta antiga: %s",
  async (target) => {
    const old = entry("000024", "Aister");
    transport.current = { ...old, target };
    const back = vi.fn();
    render(<OrderSearchDestination scope={scope} entry={old} onBack={back} />);
    const native = await screen.findByRole("region", { name: "Ficha nativa" });
    expect(native.textContent).toContain(target.stage);
    expect(screen.queryByText("Prontos")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar à pesquisa" }));
    expect(back).toHaveBeenCalledOnce();
  },
);
it("reage à mudança concorrente de fila e não expõe pedido que perdeu acesso", async () => {
  const old = entry("000024", "Aister");
  transport.current = old;
  const view = render(
    <OrderSearchDestination scope={scope} entry={old} onBack={() => {}} />,
  );
  await screen.findByText("ready");
  transport.current = {
    ...old,
    target: { kind: "presencial", section: "balcao", stage: "preparing" },
  };
  view.rerender(
    <OrderSearchDestination scope={scope} entry={old} onBack={() => {}} />,
  );
  await screen.findByText("preparing");
  transport.current = null;
  view.rerender(
    <OrderSearchDestination scope={scope} entry={old} onBack={() => {}} />,
  );
  await waitFor(() =>
    expect(
      screen.getByText("Pedido indisponível nesta consulta."),
    ).toBeTruthy(),
  );
  expect(screen.queryByRole("region", { name: "Ficha nativa" })).toBeNull();
});
it("rascunho retoma na origem e mantém o editor aberto quando recebe o primeiro item", async () => {
  const draft = {
    ...entry("000025", "Aister"),
    stageLabel: "Rascunho",
    target: { kind: "catalog" as const, stage: "history" as const },
  };
  transport.current = draft;
  const back = vi.fn();
  const view = render(
    <OrderSearchDestination scope={scope} entry={draft} onBack={back} />,
  );
  await screen.findByRole("region", { name: "Retomada original" });
  transport.current = {
    ...draft,
    stageLabel: "Recebidos",
    target: { kind: "catalog", stage: "received" },
  };
  view.rerender(
    <OrderSearchDestination scope={scope} entry={draft} onBack={back} />,
  );
  expect(
    screen.getByRole("region", { name: "Retomada original" }),
  ).toBeTruthy();
  expect(back).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Voltar da retomada" }));
  await screen.findByText("received");
  expect(back).not.toHaveBeenCalled();
});
