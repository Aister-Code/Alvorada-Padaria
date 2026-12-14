// @vitest-environment jsdom
// Conversation transport has its own contract suite; queue fixtures remain scoped.
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () => ({ orders: [] }),
}));
vi.mock("../catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: () => null,
}));
import { beforeEach, afterEach, describe, it, expect, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from "@testing-library/react";
import { getFunctionName } from "convex/server";
import { ConvexError } from "convex/values";
import type { BoardItem } from "@/convex/production/board";
import { OperatorContext } from "@/auth/sessionCredential";
import { Board, ProductionBoard } from "./ProductionBoard";
import { OperationalRequestsProvider } from "../dashboard/_components/OperationalRequestsFooter";
import type { RequestForQueries } from "convex/react";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  write: vi.fn(),
  connected: true,
  nonce: 0,
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref),
      result = transport.read(name, args);
    if (
      name === "operations/fulfillment:correctionTaskList" &&
      result &&
      !Array.isArray(result.page)
    )
      return { page: [], limited: false };
    if (
      name === "operations/fulfillment:corrections" &&
      result &&
      !Array.isArray(result)
    )
      return [];
    return result;
  },
  useConvexConnectionState: () => ({
    isWebSocketConnected: transport.connected,
  }),
  useQueries: (queries: RequestForQueries) =>
    Object.fromEntries(
      Object.entries(queries).map(([key, { query, args }]) => [
        key,
        transport.read(getFunctionName(query), args),
      ]),
    ),
}));
vi.mock("../clientes/clientRequests", () => ({
  useClientRequests: () => ({
    mutation: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
      transport.write(getFunctionName(ref), args),
  }),
  clientRequestId: () => (++transport.nonce).toString(16).padStart(64, "0"),
}));
vi.mock("../catalog/page", async () => ({
  HeaderSurfaceCloseButton: (
    await import("../catalog/_components/HeaderSurfaceCloseButton")
  ).HeaderSurfaceCloseButton,
  CatalogReadingSurface: ({ children }: { children: unknown }) => children,
}));
const item = (id: string): BoardItem => ({
  id,
  orderKey: id,
  orderNumber: id,
  customer: `Cliente ${id}`,
  origin: "Delivery",
  station: "tradicionais",
  enteredAt: Date.now(),
  state: "pending",
  product: {
    itemKey: id,
    productKey: "misto",
    name: `Lanche ${id}`,
    description: "Pão e queijo",
    quantity: 2,
    note: "Bem tostado",
    size: null,
    sizeLabel: "Tamanho",
    border: null,
    compositions: [{ label: null, description: "Pão e queijo" }],
    sections: [
      {
        label: "Retiradas",
        description: null,
        additions: ["Bacon"],
        removals: ["Sem cebola"],
      },
    ],
  },
  members: [
    {
      kind: "catalog",
      orderId: `order-${id}` as never,
      itemKey: id,
      version: 0,
    },
  ],
  progress: { complete: 0, total: 2 },
});
let data: { items: BoardItem[]; hasMore: boolean; unrouted: number };
const view = () =>
  render(<Board credential={"a".repeat(64)} station="tradicionais" />);
beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  vi.clearAllMocks();
  transport.connected = true;
  transport.nonce = 0;
  data = {
    items: ["a", "b", "c", "d", "e"].map(item),
    hasMore: false,
    unrouted: 0,
  };
  transport.read.mockImplementation((name: string) =>
    name === "operations/fulfillment:correctionTaskList"
      ? { page: [], limited: false }
      : name === "operations/fulfillment:corrections"
        ? []
        : data,
  );
  transport.write.mockResolvedValue({ saved: true });
});
afterEach(() => {
  cleanup();
  document.documentElement.classList.remove("dark");
});
describe("Identificação e filtros do painel Produção", () => {
  function production(separation = false) {
    return (
      <OperatorContext.Provider
        value={{
          credential: "a".repeat(64),
          ready: true,
          operator: {
            operatorId: "operator-fixture",
            name: "Colaborador fictício",
            role: "gerente",
            units: ["matriz"],
          },
          login: vi.fn(),
          logout: vi.fn(),
        }}
      >
        <ProductionBoard onBack={vi.fn()} separation={separation} />
      </OperatorContext.Provider>
    );
  }
  it("mostra o posto selecionado nos filtros e mantém o cabeçalho ao ampliar", () => {
    transport.read.mockImplementation((name: string) =>
      name === "production/stations:access"
        ? { stations: ["tradicionais", "pizzas"] }
        : name === "production/board:list"
          ? data
          : undefined,
    );
    const { container } = render(production());
    const header = () =>
      container.querySelector("main [data-operational-page-header]");
    expect(screen.getByRole("heading", { name: "Produção" })).toBeTruthy();
    expect(header()?.textContent).not.toContain("Todos os postos");
    fireEvent.click(screen.getByRole("button", { name: "Filtrar produção" }));
    fireEvent.change(
      screen.getByRole("combobox", { name: "Posto de produção" }),
      { target: { value: "pizzas" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver produção" }));
    expect(screen.getByText("Pizzas")).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith(
      "production/board:list",
      expect.objectContaining({
        station: "pizzas",
        credential: "a".repeat(64),
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Aparência e zoom" }));
    fireEvent.click(screen.getByRole("button", { name: "Modo bancada" }));
    expect(header()).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Sair do modo bancada" }),
    );
    expect(header()).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ampliar Lanche a" }));
    expect(header()).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Recolher" }));
    expect(screen.getByText("Pizzas")).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("DEC-363 combina filtros e busca mantendo origem/situação ao trocar o posto, sem escrever", () => {
    transport.read.mockImplementation((name: string) =>
      name === "production/stations:access"
        ? { stations: ["tradicionais", "pizzas"] }
        : name === "production/board:list"
          ? data
          : undefined,
    );
    render(production());
    fireEvent.click(screen.getByRole("button", { name: "Filtrar produção" }));
    fireEvent.change(
      screen.getByRole("combobox", { name: "Origem do pedido" }),
      { target: { value: "delivery" } },
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: "Situação do preparo" }),
      { target: { value: "pending" } },
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: "Posto de produção" }),
      { target: { value: "pizzas" } },
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver produção" }));
    const searchToggle = screen.getByRole("button", {
      name: "Pesquisar nome ou pedido",
    });
    expect(screen.queryByRole("searchbox")).toBeNull();
    fireEvent.click(searchToggle);
    const field = screen.getByRole("searchbox", {
      name: "Cliente, celular, pedido ou produto",
    });
    expect(document.activeElement).toBe(field);
    fireEvent.change(field, { target: { value: "Calabresa" } });
    expect(transport.read).toHaveBeenCalledWith(
      "production/board:list",
      expect.objectContaining({
        station: "pizzas",
        origin: "delivery",
        state: "pending",
        search: "Calabresa",
        limit: 100,
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(transport.read).toHaveBeenCalledWith(
      "production/board:list",
      expect.objectContaining({ station: "all", search: "Calabresa" }),
    );
    const args = transport.read.mock.calls
      .filter(([name]) => name === "production/board:list")
      .at(-1)![1];
    expect(args.origin).toBeUndefined();
    expect(args.state).toBeUndefined();
    expect(document.activeElement).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Fechar pesquisa" }));
    expect(screen.queryByRole("searchbox")).toBeNull();
    expect(transport.read).toHaveBeenLastCalledWith(
      "production/board:list",
      expect.not.objectContaining({ search: "Calabresa" }),
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it.each([undefined, { stations: [] }])(
    "não inventa posto ou contagem sem atribuição factual: %s",
    (access) => {
      transport.read.mockImplementation((name: string) =>
        name === "production/stations:access" ? access : undefined,
      );
      const { container } = render(production());
      expect(screen.getByRole("heading", { name: "Produção" })).toBeTruthy();
      expect(
        container.querySelector("[data-operational-queue-badge]"),
      ).toBeNull();
      expect(
        transport.read.mock.calls.some(
          ([name]) => name === "production/board:list",
        ),
      ).toBe(false);
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC371 separação oferece somente pedidos sem consulta ou controle de cestinhas", () => {
    transport.read.mockImplementation((name: string) =>
      name === "production/stations:access"
        ? { stations: ["separacao"] }
        : name === "operations/fulfillment:queue"
          ? []
          : undefined,
    );
    const { container } = render(production(true));
    expect(
      screen.getByRole("heading", { name: "Separação e conferência" }),
    ).toBeTruthy();
    expect(
      container.querySelector("main > header [data-operational-queue-badge]")
        ?.textContent,
    ).toBe("Pedidos");
    expect(screen.queryByRole("button", { name: "Cestinhas" })).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/baskets:list",
      ),
    ).toBe(false);
    expect(transport.write).not.toHaveBeenCalled();
  });
});

describe("painel de produção no celular", () => {
  it.each(
    [false, true].flatMap((night) =>
      (["tradicionais", "all"] as const).map((station) => ({ night, station })),
    ),
  )(
    "DEC-654 abre as urgentes pela central e retorna à ficha ampliada: posto=$station, noite=$night",
    ({ night, station }) => {
      document.documentElement.classList.toggle("dark", night);
      const correction = {
        key: "correction:conference-fixture:issue-fixture",
        source: "correction",
        kind: "task",
        area: "pedidos",
        title: "Correção · Pedido #000006 · Misto fictício",
        note: "Revisar o preparo",
        date: new Date().toISOString(),
        sender: "Conferência",
        recipient: true,
        sent: false,
        closed: false,
        canAct: true,
        priority: 0,
        status: "correction_preparation",
        version: 2,
        fingerprint: "2",
        orderNumber: "000006",
        order: { kind: "catalog", requestId: "request-fixture" },
        correctionReason: "Revisar o preparo",
        correctionItemName: "Misto fictício",
        responsibleSectorLabel: "Tradicionais",
      };
      const summary = { openCount: 4, urgentCount: 1, page: [correction] };
      transport.read.mockImplementation((name: string) =>
        name === "production/board:list"
          ? data
          : name === "administration/central:pendingQueue"
            ? summary
            : undefined,
      );
      render(
        <OperationalRequestsProvider
          scope={{
            credential: "a".repeat(64),
            units: ["matriz"],
            sector: "Produção",
            manager: false,
            disabled: false,
            onOpen: vi.fn(),
          }}
        >
          <Board credential={"a".repeat(64)} station={station} />
        </OperationalRequestsProvider>,
      );
      expect(screen.queryByRole("region", { name: "A corrigir" })).toBeNull();
      const queue = screen.getByRole("navigation", {
        name: "Etapa e pendências do módulo",
      });
      fireEvent.click(screen.getByRole("button", { name: "Ampliar Lanche a" }));
      const selected = screen.getByRole("article", {
        name: /Lanche a · Cliente a/,
      });
      fireEvent.click(
        within(queue).getByRole("button", { name: /Urgente.*1/ }),
      );

      const central = screen.getByRole("dialog", { name: "Pendências" });
      expect(
        within(central)
          .getByRole("button", { name: "Urgentes" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      expect(
        within(central).getByRole("button", { name: "Conferir item" }),
      ).toBeTruthy();
      expect(transport.read).toHaveBeenCalledWith(
        "administration/central:pendingQueue",
        expect.objectContaining({ sector: "Produção", urgent: true }),
      );
      fireEvent.keyDown(window, { key: "Escape" });
      fireEvent.click(
        within(central).getByRole("button", { name: /Voltar ao Produção/ }),
      );
      expect(screen.queryByRole("dialog", { name: "Pendências" })).toBeNull();
      expect(
        screen.getByRole("article", { name: /Lanche a · Cliente a/ }),
      ).toBe(selected);
      expect(screen.getByRole("button", { name: "Recolher" })).toBeTruthy();
      expect(transport.write).not.toHaveBeenCalled();
    },
  );
  it("DEC-363 ações em Todos enviam o posto factual do item, preservando o endpoint autorizado", async () => {
    data.items = [{ ...item("pizza"), station: "pizzas" }];
    render(<Board credential={"a".repeat(64)} station="all" />);
    expect(screen.getByText(/Pizzas/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Iniciar preparo" }));
    await waitFor(() =>
      expect(transport.write).toHaveBeenCalledWith(
        "production/board:advance",
        expect.objectContaining({
          station: "pizzas",
          action: "start",
          members: data.items[0].members,
        }),
      ),
    );
  });
  it("fechar a lupa devolve o foco ao botão recriado do mesmo item", async () => {
    view();
    fireEvent.click(screen.getByRole("button", { name: "Ampliar Lanche a" }));
    fireEvent.click(screen.getByRole("button", { name: "Recolher" }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Ampliar Lanche a" }),
      ),
    );
  });
  it("fila sem itens visíveis ainda permite buscar o restante sem mudar o posto", () => {
    data = { items: [], hasMore: true, unrouted: 0 };
    view();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    expect(transport.read).toHaveBeenCalledWith(
      "production/board:list",
      expect.objectContaining({ station: "tradicionais", limit: 200 }),
    );
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("duas fichas e lupa preservam detalhes e posição, com rodapé só de navegação", () => {
    const v = view();
    expect(
      screen
        .getAllByRole("article")
        .filter((el) => el.hasAttribute("aria-label")),
    ).toHaveLength(2);
    const footer = screen.getByRole("navigation", {
      name: "Navegação dos itens",
    });
    expect(within(footer).getAllByRole("button")).toHaveLength(2);
    expect(within(footer).getByText("1–2 de 5")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Próximos itens" }));
    expect(within(footer).getByText("3–4 de 5")).toBeTruthy();
    expect(screen.getByRole("article", { name: /Lanche c ·/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ampliar Lanche c" }));
    expect(screen.getByText("Sem cebola")).toBeTruthy();
    expect(screen.getByText("Bacon")).toBeTruthy();
    expect(screen.getByText("Bem tostado")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Recolher" }));
    data = { ...data, items: [item("new"), ...data.items] };
    v.rerender(<Board credential={"a".repeat(64)} station="tradicionais" />);
    expect(screen.getByRole("article", { name: /Lanche c ·/ })).toBeTruthy();
    expect(screen.queryByRole("article", { name: /Lanche new ·/ })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Alternar dois ou quatro/ }),
    ).toBeNull();
  });
  it("DEC-CATALOGO-653: abre o nome completo, prioriza o preparo e mostra o progresso do pedido", () => {
    const pizza = item("a");
    pizza.customer = "  Marina   Costa  ";
    pizza.enteredAt = Date.now() - 39_785 * 60_000;
    pizza.progress = { complete: 1, total: 3 };
    pizza.product = {
      ...pizza.product,
      name: "Pizza M – Tradicional",
      size: "Média",
      border: "Catupiry",
      compositions: [],
      sections: [
        {
          ...pizza.product.sections[0],
          label: "1ª metade · Tradicional",
          description: "Molho e queijo",
        },
        {
          label: "2ª metade · Marguerita",
          description: "Tomate e manjericão",
          additions: [],
          removals: [],
        },
      ],
    };
    data.items = [pizza, { ...item("b"), customer: "Consumidor final" }];
    view();
    const collapsed = within(
      screen.getByRole("article", { name: /Pizza M.* · Marina$/ }),
    );
    expect(collapsed.getByText("Marina")).toBeTruthy();
    expect(collapsed.getByText("#a")).toBeTruthy();
    expect(collapsed.getByText(/27 d 15 h/)).toBeTruthy();
    expect(screen.getByText("Consumidor final")).toBeTruthy();
    expect(screen.queryByText("1 de 3 itens concluídos")).toBeNull();
    fireEvent.click(
      collapsed.getByRole("button", { name: "Ampliar Pizza M – Tradicional" }),
    );

    const expanded = within(
      screen.getByRole("article", { name: /Pizza M.* · Marina Costa$/ }),
    );
    expect(expanded.getByText("Marina Costa")).toBeTruthy();
    const details = within(
      expanded.getByRole("group", { name: "Detalhes do preparo" }),
    );
    expect(details.getByText("1ª metade").parentElement?.textContent).toBe(
      "1ª metade · Tradicional",
    );
    expect(details.getByText("Sem cebola")).toBeTruthy();
    expect(details.getByText("Bacon")).toBeTruthy();
    expect(details.getByText("Bem tostado")).toBeTruthy();
    expect(details.getByText("Catupiry")).toBeTruthy();
    expect(details.queryByText("Média")).toBeNull();
    const composition = expanded.getByText("Composição original");
    expect(composition.closest("details")?.open).toBe(false);
    fireEvent.click(composition);
    expect(composition.closest("details")?.open).toBe(true);
    expect(expanded.getByText("Tomate e manjericão")).toBeTruthy();
    expect(expanded.getByText("1 de 3 itens concluídos")).toBeTruthy();
    expect(screen.queryByText(/Conectado ·/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Recolher" }));
    expect(screen.getByText("Marina")).toBeTruthy();
    expect(screen.queryByText("Marina Costa")).toBeNull();
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("atualiza o progresso ao concluir um item ampliado que sai da fila do posto", async () => {
    data.items = [
      {
        ...item("a"),
        state: "in_progress",
        progress: { complete: 1, total: 3 },
      },
    ];
    transport.write.mockResolvedValue({
      saved: true,
      completion: { orderKey: "catalog:order-a", protocol: "a", ready: false },
    });
    const rendered = view();
    fireEvent.click(screen.getByRole("button", { name: "Ampliar Lanche a" }));
    fireEvent.click(screen.getByRole("button", { name: "Concluir preparo" }));
    data = { ...data, items: [] };
    rendered.rerender(
      <Board credential={"a".repeat(64)} station="tradicionais" />,
    );
    expect(await screen.findByText("2 de 3 itens concluídos")).toBeTruthy();
  });
  it("navegar deslizar e ampliar nunca modificam o preparo", () => {
    view();
    const cards = screen.getByLabelText("Cards de preparo");
    fireEvent.touchStart(cards, { touches: [{ clientX: 220, clientY: 100 }] });
    fireEvent.touchEnd(cards, {
      changedTouches: [{ clientX: 80, clientY: 105 }],
    });
    expect(screen.getByRole("article", { name: /Lanche c ·/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ampliar Lanche c" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(transport.write).not.toHaveBeenCalled();
  });
  it("offline bloqueia ações; erro conserva versão e identificador para repetição segura", async () => {
    transport.connected = false;
    const v = view();
    expect(
      screen
        .getAllByRole("button", { name: "Iniciar preparo" })[0]
        .hasAttribute("disabled"),
    ).toBe(true);
    transport.connected = true;
    v.rerender(<Board credential={"a".repeat(64)} station="tradicionais" />);
    transport.write.mockRejectedValueOnce(new Error("connection lost"));
    fireEvent.click(
      within(screen.getByRole("article", { name: /Lanche a ·/ })).getByRole(
        "button",
        { name: "Iniciar preparo" },
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Não foi possível salvar. Tente novamente.",
      ),
    );
    const first = transport.write.mock.calls[0][1];
    fireEvent.click(
      within(screen.getByRole("article", { name: /Lanche a ·/ })).getByRole(
        "button",
        { name: "Iniciar preparo" },
      ),
    );
    await waitFor(() => expect(transport.write).toHaveBeenCalledTimes(2));
    expect(transport.write.mock.calls[1][1]).toEqual(first);
  });
  it("conflito não confirma ação nem oculta o item", async () => {
    transport.write.mockRejectedValue(
      new ConvexError("preparation_review_required"),
    );
    view();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Iniciar preparo" })[0],
    );
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Item atualizado. Revise antes de continuar.",
      ),
    );
    expect(screen.getByRole("article", { name: /Lanche a ·/ })).toBeTruthy();
  });
});

describe("DEC-CATALOGO-335 — consulta do posto", () => {
  it("consulta antes do limite e reinicia a navegação mantendo o posto autorizado", () => {
    data.hasMore = true;
    transport.read.mockImplementation(
      (_name: string, args: { search?: string }) =>
        args.search ? { items: [], hasMore: false, unrouted: 0 } : data,
    );
    view();
    fireEvent.click(screen.getByRole("button", { name: "Carregar mais" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Pesquisar nome ou pedido" }),
    );
    fireEvent.change(
      screen.getByRole("searchbox", {
        name: "Cliente, celular, pedido ou produto",
      }),
      { target: { value: "Cliente distante" } },
    );
    expect(transport.read).toHaveBeenCalledWith(
      "production/board:list",
      expect.objectContaining({
        search: "Cliente distante",
        limit: 100,
        station: "tradicionais",
        unit: "matriz",
      }),
    );
    expect(
      screen.getByText("Nenhum item encontrado com estes filtros."),
    ).toBeTruthy();
    expect(transport.write).not.toHaveBeenCalled();
  });
});
