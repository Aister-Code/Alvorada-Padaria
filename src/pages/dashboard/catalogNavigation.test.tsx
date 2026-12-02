// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { OperatorAppearanceProvider } from "@/components/providers/operatorAppearance";
import { MemoryRouter } from "react-router-dom";
import DashboardPage from "./page";
import type { OrderDestination } from "./_lib/orderNavigation";
import type { OperationalHomeWorkspace } from "./_components/OperationalHome";
import { OperationalPageHeader } from "./_components/OperationalPageHeader";
import { OperationalSectorContext } from "./_components/OperationalSectorSwitcher";
import { OperationalAppearanceMenu } from "./_components/OperationalAppearanceMenu";
import { WorkModeContext } from "./_components/WorkModeSwitcher";
import { getQuickSectors } from "./_lib/modules";
import { OperationalAttentionProvider, OperationalAttentionSource } from "./_components/OperationalAttention";
const state = vi.hoisted(() => ({
  queries: vi.fn(),
  summary: undefined as unknown,
  channel: { share: false, attend: false, catalogUrl: "" },
  mobile: false,
  shiftOwner: undefined as string | undefined,
  history: { results: [], status: "Exhausted", loadMore: vi.fn() },
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => state.mobile }));
vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(),
  useQueries: (queries: { checklists?: unknown }) => queries.checklists ? { checklists: { rows: [], limited: false, now: 0 } } : {},
  usePaginatedQuery: () => state.history,
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    state.queries(name, args);
    if (args === "skip") return undefined;
    if (name === "dashboard/summary:orders") return state.summary;
    if (name === "operations/cashShift:headerShiftOwner") return state.shiftOwner;
    if (name === "operations/manualChannels:read") return state.channel;
    if (name === "dashboard/managerSales:read") return { count: 38, soldCents: 128450, limited: false };
    if (name === "dashboard/managerTurn:overview") return {
      start: 0, hasOpenShift: true, sales: { cents: 128450, count: 38, limited: false },
      cash: { count: 1, limited: false }, cancellations: { count: 0, limited: false }, refunds: { count: 0, limited: false },
      schedule: { count: 0, limited: false }, equipment: { printOffline: false, printPending: 0, terminalIssues: 0, limited: false },
    };
    if (name === "venda/mesas:tables")
      return { comandas: [{ tableKey: "salao:01" }, { tableKey: "salao:01" }, { tableKey: "salao:02" }] };
    if (name === "production/stations:access")
      return { stations: [], manager: true };
    if (name === "agenda/operational:list")
      return { page: [], isDone: true, continueCursor: "" };
    if (name === "administration/central:attentionBlocks")
      return { total: 1, filtered: 1, counts: { orders: 0, delivery: 0, cash: 0, team: 1, catalog: 0 }, page: [], offset: 0, hasMore: false };
    if (name === "catalog/products:reviewQueue") return [];
    if (name === "chat/native:context")
      return { available: true, orders: [], arrivals: [] };
    if (
      name === "agenda/operational:collaborators" ||
      name === "auth/pinReset:listPending"
    )
      return [];
    return undefined;
  },
}));
vi.mock("@/pages/chat/NativeChatProvider", () => ({
  useNativeChat: () => ({ openChat: vi.fn() }),
}));
vi.mock("@/pages/catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: ({ label }: { label: string }) => (
    <button aria-label={`Conversar em ${label}`}>Conversa</button>
  ),
}));
vi.mock("./_components/TodayAgendaCard.tsx", () => ({
  default: () => <div>Agenda fictícia</div>,
}));
vi.mock("./_components/WidgetConfigPanel.tsx", () => ({ default: () => null }));
vi.mock("./_components/ManagerSalesPanel", () => ({
  ManagerSalesPanel: ({ unit }: { unit: string }) => <p>Vendas da unidade {unit}</p>,
}));
vi.mock("./_components/CatalogAttendanceSettings", () => ({
  default: () => <section>Atendimento configurável</section>,
}));
vi.mock("./_components/CatalogDeliverySettings", () => ({
  default: () => <section>Entrega configurável</section>,
}));
vi.mock("./_components/CatalogMerchandisingSettings", () => ({
  default: () => <section>Apresentação configurável</section>,
}));
vi.mock("./_components/CatalogHighlightsSettings", () => ({
  default: () => <section>Destaques configuráveis</section>,
}));
beforeEach(() => {
  localStorage.clear();
  state.queries.mockClear();
  state.channel = { share: false, attend: false, catalogUrl: "" };
  state.mobile = false;
  state.shiftOwner = undefined;
  state.summary = {
    catalog: {
      recebido: 1,
      aceito: 0,
      emPreparo: 1,
      pronto: 1,
      entrega: 1,
      voltaLoja: 2,
      acerto: 5,
      concluido: 0,
      limited: false,
      available: true,
    },
    presencial: {
      aberto: 1,
      emPreparo: 0,
      pronto: 1,
      entregue: 0,
      concluido: 0,
      limited: false,
    },
    balcao: {
      aberto: 1,
      emPreparo: 0,
      pronto: 0,
      entregue: 0,
      concluido: 0,
      limited: false,
    },
    mesas: {
      aberto: 0,
      emPreparo: 0,
      pronto: 1,
      entregue: 0,
      concluido: 0,
      limited: false,
    },
  };
});
afterEach(cleanup);
function view(
  role = "gerente",
  units = ["matriz"],
  navigate = vi.fn(),
  orders?: (destination: OrderDestination) => void,
  workspace?: OperationalHomeWorkspace,
  operatorId = "TEST-N432",
) {
  const operator = {
    operatorId,
    name: "Operador fictício",
    role,
    units,
  };
  return (
    <OperatorContext.Provider
      value={{
        credential: "session",
        operator,
        ready: true,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <DashboardPage
        operator={operator}
        onLogout={vi.fn()}
        onNavigate={navigate}
        onOpenOrders={orders}
        workspace={workspace}
      />
    </OperatorContext.Provider>
  );
}
const footer = () => screen.getByRole("navigation", { name: "Módulos gerais" });
const modules = () => screen.getByRole("navigation", { name: "Módulos do atendimento" });
const openOrderSummary = () => fireEvent.click(within(footer()).getByRole("button", { name: "Pedidos" }));
const systemMenu = () => screen.getByRole("dialog", { name: "Menu de operações" });
const selectModule = (name: string) =>
  fireEvent.click(within(modules()).getByRole("button", { name }));
describe("DEC535 e DEC579: destinos canônicos e permissões", () => {
  it.each([
    ["gerente", true, "active"],
    ["caixa", false, "inactive"],
  ] as const)("DEC-ERP-700 mostra unidade e Multitarefas na mesma linha para %s", (role, active, status) => {
    state.mobile = true;
    state.shiftOwner = "Lúcia";
    const sectors = getQuickSectors({ role, units: ["matriz"] }, "matriz", true, active, true);
    const onSelect = vi.fn();
    const workspace = { sectors, disabled: false, onSelect, panels: {} };
    render(<WorkModeContext.Provider value={{
      credential: "session", name: "Operador fictício", unit: "matriz", modes: [],
      page: "dashboard", canManage: false, disabled: false, select: vi.fn(), openAuthorizations: vi.fn(),
      quickAccess: active ? workspace : undefined,
    }}>{view(role, ["matriz"], vi.fn(), undefined, workspace)}</WorkModeContext.Provider>);

    const header = within(screen.getByRole("banner"));
    const profile = header.getByRole("button", { name: "Opções de Operador fictício" });
    const identity = within(profile);
    const unit = identity.getByTitle("Matriz");
    const badge = identity.getByText("Multitarefas").closest("[data-solo-shift]");
    const shift = identity.getByTitle("Matriz · Turno com Lúcia");
    expect(profile.firstElementChild?.children).toHaveLength(3);
    expect(badge?.parentElement).toBe(unit.parentElement);
    expect(badge?.getAttribute("data-solo-shift")).toBe(status);
    expect(badge?.textContent).toContain(active ? "Multitarefas ativa" : "Multitarefas inativa");
    expect(profile.getAttribute("aria-description")).toBe(active ? "Multitarefas ativa" : "Multitarefas inativa");
    expect(shift.textContent).toBe("Turno com Lúcia");
    expect(header.getByRole("img", { name: /Alvorada/ }).getAttribute("src")).toContain("alvorada-icon-oficial-dark.svg");
  });

  it("DEC-ERP-700 mantém perfil, rotina e os quatro atalhos aprovados no mesmo Início", () => {
    state.mobile = true;
    state.shiftOwner = "Lúcia";
    const sectors = getQuickSectors({ role: "gerente", units: ["matriz"] }, "matriz", true);
    const onSelect = vi.fn();
    render(view("gerente", ["matriz"], vi.fn(), undefined, {
      sectors, selected: "delivery", disabled: false, onSelect,
      content: (
        <OperationalSectorContext.Provider value={{ sectors, active: "delivery", select: onSelect, disabled: false, embedded: true }}>
          <OperationalPageHeader home inlineHome title="Delivery"
            queueControl={<button>Prontos · 1</button>}
            navigationActions={<OperationalAppearanceMenu><button>Opção da rotina teste</button></OperationalAppearanceMenu>}
          />
          <article>Pedido 000007</article>
        </OperationalSectorContext.Provider>
      ),
    }));
    const header = within(screen.getByRole("banner"));
    for (const name of ["Opções de Operador fictício", "Cardápio", "Menu"]) {
      expect(header.getByRole("button", { name })).toBeTruthy();
    }
    expect(header.getByTitle("Matriz · Turno com Lúcia")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Prontos · 1" })).toBeTruthy();
    expect(screen.getByRole("article").textContent).toBe("Pedido 000007");
    expect(screen.queryByText("Resumo da operação")).toBeNull();
    const shortcuts = within(screen.getByRole("navigation", { name: "Atalhos do rodapé" }));
    expect(shortcuts.getAllByRole("button").map((button) => button.getAttribute("aria-label")))
      .toEqual(["Pedidos", "Agenda", "Centro de Atenção", "Clientes"]);
    expect(shortcuts.getByText("Atenção")).toBeTruthy();
    expect(shortcuts.getByRole("list").classList.contains("grid-flow-col")).toBe(true);
    fireEvent.click(header.getByRole("button", { name: "Menu" }));
    expect(within(systemMenu()).getByRole("button", { name: "Opção da rotina teste" })).toBeTruthy();
    fireEvent.click(within(systemMenu()).getByRole("button", { name: "Gestão" }));
    expect(within(systemMenu()).getByRole("button", { name: "Usuários e acessos" })).toBeTruthy();
  });

  it.each([
    { page: "delivery", title: "Delivery", firstShortcut: "Balcão", destination: "presencial" },
    { page: "presencial", title: "Balcão", firstShortcut: "Delivery", destination: "delivery" },
  ] as const)("DEC-ERP-700 mostra a posição do menu e os demais destinos autorizados em $title", ({
    page, title, firstShortcut, destination,
  }) => {
    state.mobile = true;
    state.shiftOwner = "Lúcia";
    const operator = { operatorId: "R1", name: "Operador fictício", role: "gerente", units: ["matriz"] };
    const sectors = getQuickSectors(operator, "matriz", true, false, true);
    const onBack = vi.fn();
    const onSelect = vi.fn();
    const access = { credential: "session", operator, ready: true, login: vi.fn(), logout: vi.fn() };
    render(<MemoryRouter><OperatorContext.Provider value={access}>
      <OperatorAppearanceProvider>
        <DashboardPage operator={operator} onLogout={vi.fn()} onNavigate={vi.fn()} workspace={{
          sectors, selected: page, disabled: false, onSelect, onBack,
          panels: { [page]: <OperationalSectorContext.Provider value={{
            sectors, active: page, select: onSelect, disabled: false, embedded: true,
          }}>
            <OperationalPageHeader home inlineHome title={title}
              queueControl={<button>Prontos · 1</button>}
              navigationActions={<OperationalAppearanceMenu><button>Opção da rotina teste</button></OperationalAppearanceMenu>} />
            <article>Pedido 000007</article>
          </OperationalSectorContext.Provider> },
        }} />
      </OperatorAppearanceProvider>
    </OperatorContext.Provider></MemoryRouter>);
    const header = within(screen.getByRole("banner"));
    expect(header.getByRole("heading", { name: title })).toBeTruthy();
    expect(header.getByTitle("Matriz · Turno com Lúcia")).toBeTruthy();
    for (const name of ["Voltar ao Início", "Cardápio", `Guia da Página · ${title}`]) {
      expect(header.getByRole("button", { name })).toBeTruthy();
    }
    expect(header.getByRole("button", { name: "Menu" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Menu" })).toHaveLength(1);
    expect(screen.getByRole("article").textContent).toBe("Pedido 000007");
    expect(screen.queryByRole("button", { name: `Abrir ${title}` })).toBeNull();
    const shortcuts = within(screen.getByRole("navigation", { name: "Ir para outro setor" }));
    expect(shortcuts.getAllByRole("button").map((item) => item.getAttribute("aria-label")))
      .toEqual([firstShortcut, "Mesas", "Caixa", "PDV"]);
    fireEvent.click(shortcuts.getByRole("button", { name: firstShortcut }));
    expect(onSelect).toHaveBeenCalledWith(destination);
    fireEvent.click(header.getByRole("button", { name: "Voltar ao Início" }));
    expect(onBack).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(within(systemMenu()).getByRole("button", { name: "Opção da rotina teste" })).toBeTruthy();
    if (page === "delivery") {
      expect(within(systemMenu()).queryByRole("region", { name: "Geral" })).toBeNull();
      expect(within(systemMenu()).queryByRole("region", { name: "Preferências" })).toBeNull();
      expect(within(systemMenu()).queryByRole("button", { name: "Gestão" })).toBeNull();
    }
  });

  it.each([
    ["proprietaria", "OWNER", ["Pedidos", "Agenda", "Centro de Atenção", "Clientes"]],
    ["atendente", "ATENDENTE", ["Pedidos", "Agenda", "Clientes"]],
    ["caixa", "CAIXA", ["Pedidos", "Agenda", "Clientes"]],
    ["caixa", "008", ["Início", "Agenda", "Clientes"]],
    ["estoque", "ESTOQUE", ["Agenda"]],
  ])("DEC-ERP-700 distribui somente os atalhos autorizados para %s (%s)", (role, operatorId, expected) => {
    state.mobile = true;
    const units = ["matriz"];
    const sectors = getQuickSectors({ role, units }, "matriz", true);
    const navigate = vi.fn();
    render(view(role, units, navigate, undefined, {
      sectors, selected: sectors[0].page, disabled: false, onSelect: vi.fn(),
      content: <article>Rotina ativa</article>,
    }, operatorId));
    const shortcuts = within(screen.getByRole("navigation", { name: "Atalhos do rodapé" }));
    expect(shortcuts.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual(expected);
    if (expected.includes("Clientes")) {
      fireEvent.click(shortcuts.getByRole("button", { name: "Clientes" }));
      expect(navigate).toHaveBeenCalledWith("clientes");
    }
  });

  it("DEC685 retira Produção do Início e do menu do gerente", () => {
    render(view());
    expect(screen.queryByRole("article", { name: "Produção" })).toBeNull();
    expect(state.queries.mock.calls.some(([name]) =>
      name.startsWith("dashboard/summary:managerProduction"),
    )).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(within(systemMenu()).queryByRole("button", { name: /Produção/i })).toBeNull();
  });
  it("DEC685 mantém o acesso à fila no Início do setor de Produção", () => {
    const navigate = vi.fn();
    render(view("producao", ["matriz"], navigate));
    fireEvent.click(screen.getByRole("button", { name: "Produção" }));
    expect(navigate).toHaveBeenCalledWith("producao");
  });
  it.each(["gerente", "proprietaria", "proprietario"])(
    "DEC614: %s vê os cartões e conserva os módulos detalhados de Pedidos",
    (role) => {
      render(view(role));
      expect(within(screen.getByRole("banner")).getByText(/· Matriz$/)).toBeTruthy();
      const panel = within(screen.getByRole("region", { name: "Painel do gerente" }));
      expect(panel.queryByText("Matriz")).toBeNull();
      expect(panel.getByRole("heading", { name: "Painel do gerente" }).classList.contains("sr-only")).toBe(true);
      expect(
        within(footer())
          .getAllByRole("button")
          .map((x) => x.getAttribute("aria-label")),
      ).toEqual(["Pedidos", "Agenda", "Centro de Atenção", "Clientes", "Usuários e acessos", "Gestão"]);
      expect(screen.getAllByRole("article").map((article) => article.getAttribute("aria-label"))).toEqual([
        "Delivery", "Presencial", "Caixa", "PDV", "Estoque",
      ]);
      expect(panel.queryByRole("link", { name: "Cardápio" })).toBeNull();
      expect(within(screen.getByRole("banner")).getByRole("button", { name: "Cardápio" })).toBeTruthy();
      openOrderSummary();
      const expectedModules = ["Delivery", "Mesas", "Balcão", "Encomendas", "Mensagens"];
      for (const section of expectedModules)
        expect(within(modules()).getAllByRole("button", { name: section })).toHaveLength(1);
      expect(
        screen.queryByRole("button", { name: /Expandir menu/ }),
      ).toBeNull();
      expect(
        screen.queryByRole("button", { name: "Expandir Pendências" }),
      ).toBeNull();
    },
  );
  it.each([
    { share: true, catalogUrl: "https://cardapio.example/alvorada", href: "https://cardapio.example/alvorada" },
    { share: true, catalogUrl: "", href: "/cardapio" },
    { share: false, catalogUrl: "", href: "/cardapio" },
  ])("DEC614: o ícone do cabeçalho abre $href com as permissões da unidade (compartilhar=$share)", ({ share, catalogUrl, href }) => {
    state.channel = { share, attend: false, catalogUrl };
    render(view());
    const icon = within(screen.getByRole("banner")).getByRole("button", { name: "Cardápio" });
    fireEvent.click(icon);
    const actions = within(screen.getByRole("dialog", { name: "Opções do cardápio" }));
    expect(actions.getByRole("link", { name: "Abrir cardápio" }).getAttribute("href")).toBe(href);
    for (const name of ["Copiar link", "Compartilhar"]) {
      const action = actions.queryByRole<HTMLButtonElement>("button", { name });
      if (share) expect(action?.disabled).toBe(!catalogUrl);
      else expect(action).toBeNull();
    }
  });
  it("os três setores encaminham às etapas originais", () => {
    const open = vi.fn();
    render(view("gerente", ["matriz"], vi.fn(), open));
    expect(screen.getByRole("button", { name: "Acerto" }).textContent).toContain("7");
    fireEvent.click(screen.getByRole("button", { name: "Entrega" }));
    expect(open).toHaveBeenLastCalledWith({ origin: "catalog", stage: "delivery" });
    fireEvent.click(screen.getByRole("button", { name: "Acerto" }));
    expect(open).toHaveBeenLastCalledWith({ origin: "catalog", stage: "settlement" });
    openOrderSummary();
    expect(within(modules()).getByRole("button", { name: "Delivery" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Delivery · Recebidos" }));
    expect(open).toHaveBeenLastCalledWith({
      origin: "catalog",
      stage: "received",
    });
    selectModule("Balcão");
    fireEvent.click(screen.getByRole("button", { name: "Balcão · Abertos" }));
    expect(open).toHaveBeenLastCalledWith({
      origin: "presencial",
      stage: "open",
      section: "balcao",
    });
    selectModule("Mesas");
    fireEvent.click(screen.getByRole("button", { name: "Mesas · Prontos" }));
    expect(open).toHaveBeenLastCalledWith({
      origin: "presencial",
      stage: "ready",
      section: "mesa",
    });
  });
  it("DEC441 abre o mapa pelo destino geral sem substituir a fila Servidos", () => {
    const navigate = vi.fn();
    const open = vi.fn();
    render(view("gerente", ["matriz"], navigate, open));
    const occupied = screen.getByRole("button", { name: "Mesas ocupadas" });
    expect(occupied.textContent).toContain("2");
    fireEvent.click(occupied);
    expect(navigate).toHaveBeenLastCalledWith("mesas");
    navigate.mockClear();
    openOrderSummary();
    selectModule("Mesas");
    fireEvent.click(
      screen.getByRole("button", { name: "Mesas · Mapa de mesas" }),
    );
    expect(navigate).toHaveBeenLastCalledWith("mesas");
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Mesas · Servidos" }));
    expect(open).toHaveBeenLastCalledWith({
      origin: "presencial",
      stage: "served",
      section: "mesa",
    });
    expect(navigate).toHaveBeenCalledOnce();
  });
  it("mantém Gestão, Clientes e Estoque no menu superior autorizado", () => {
    render(view());
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    for (const group of ["Gestão", "Clientes", "Estoque"])
      expect(within(systemMenu()).getByRole("button", { name: group })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Opções de Pedidos" })).toBeNull();
  });
  it("Gestão mantém Usuários e configuração do Cardápio no menu", () => {
    const navigate = vi.fn();
    render(view("gerente", ["matriz"], navigate));
    const openManagement = () => {
      fireEvent.click(screen.getByRole("button", { name: "Menu" }));
      fireEvent.click(within(systemMenu()).getByRole("button", { name: "Gestão" }));
    };
    openManagement();
    fireEvent.click(within(systemMenu()).getByRole("button", { name: "Usuários e acessos" }));
    expect(navigate).toHaveBeenCalledWith("usuarios");
    openManagement();
    fireEvent.click(screen.getByRole("button", { name: "Configuração do cardápio" }));
    expect(screen.getByText("Atendimento configurável")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Ver cardápio" }).getAttribute("href"),
    ).toBe("/cardapio");
  });
  it("DEC-ERP-719 move Gestão para o quarto atalho e mantém seus quatro grupos", () => {
    state.mobile = true;
    const navigate = vi.fn();
    const sectors = getQuickSectors({ role: "gerente", units: ["matriz"] }, "matriz", true, true, true);
    render(view("gerente", ["matriz"], navigate, undefined, { sectors, disabled: false, onSelect: vi.fn(), panels: {} }));
    expect(screen.getAllByRole("region").filter((section) => section.matches(".home-sector-card"))
      .map((section) => section.getAttribute("aria-label"))).toEqual(["Delivery", "Mesas", "Balcão", "PDV", "Caixa"]);
    const shortcuts = within(screen.getByRole("navigation", { name: "Atalhos do rodapé" }));
    const management = shortcuts.getByRole("button", { name: "Gestão" });
    expect(shortcuts.getAllByRole("button").map(item => item.getAttribute("aria-label")))
      .toEqual(["Início", "Checklists", "Centro de Atenção", "Gestão"]);
    expect(shortcuts.getByRole("list").classList.contains("grid-flow-col")).toBe(true);
    expect(shortcuts.getByRole("list").classList.contains("auto-cols-fr")).toBe(true);
    expect(state.queries.mock.calls.some(([name]) => name === "dashboard/managerSales:read")).toBe(false);
    fireEvent.click(shortcuts.getByRole("button", { name: "Checklists" }));
    const checks = within(screen.getByRole("dialog", { name: "Checklists do turno" }));
    expect(checks.getByText("Nenhum checklist pendente neste período.")).toBeTruthy();
    fireEvent.click(checks.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const menu = within(systemMenu());
    for (const item of ["Clientes", "Gestão", "Estoque", "Vendas de hoje", "Saúde do sistema", "Guia passo a passo", "Ajuda", "Buscar opções do sistema"])
      expect(menu.queryByRole("button", { name: item })).toBeNull();
    expect(menu.getByRole("button", { name: "Sair" })).toBeTruthy();
    expect(menu.getByRole("button", { name: "Aparência e zoom" })).toBeTruthy();
    fireEvent.click(menu.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(management);
    const hub = within(screen.getByRole("dialog", { name: "Gestão" }));
    expect(hub.getByRole("heading", { name: "Resumo do Turno · Decisões e Pontas Soltas" })).toBeTruthy();
    for (const group of ["Equipe & Operação", "Produtos, Estoque & Custos", "Financeiro & Resultados", "Canais & Estrutura"])
      expect(hub.getByRole("button", { name: group })).toBeTruthy();
    fireEvent.click(hub.getByRole("button", { name: "Produtos, Estoque & Custos" }));
    fireEvent.click(hub.getByRole("button", { name: "Catálogo e Lista de Preços" }));
    expect(navigate).toHaveBeenCalledExactlyOnceWith("precos");
    fireEvent.click(management);
    fireEvent.click(screen.getByRole("button", { name: "Usuários e Permissões" }));
    expect(navigate).toHaveBeenLastCalledWith("usuarios");
    fireEvent.click(management);
    fireEvent.click(screen.getByRole("button", { name: "Financeiro & Resultados" }));
    fireEvent.click(screen.getByRole("button", { name: "Clientes" }));
    expect(navigate).toHaveBeenLastCalledWith("clientes");
  });
  it.each(["proprietaria", "proprietario"])("DEC-ERP-719 abre Gestão pelo rodapé com o perfil %s", (role) => {
    state.mobile = true;
    const sectors = getQuickSectors({ role, units: ["matriz"] }, "matriz", true, true, true);
    render(view(role, ["matriz"], vi.fn(), undefined, { sectors, disabled: false, onSelect: vi.fn(), panels: {} }));
    const shortcuts = within(screen.getByRole("navigation", { name: "Atalhos do rodapé" }));
    expect(shortcuts.getAllByRole("button").map(item => item.getAttribute("aria-label")))
      .toEqual(["Início", "Checklists", "Centro de Atenção", "Gestão"]);
    fireEvent.click(shortcuts.getByRole("button", { name: "Gestão" }));
    expect(screen.getByRole("dialog", { name: "Gestão" })).toBeTruthy();
  });
  it("DEC-ERP-700 abre a configuração em Gestão e a busca de opções pela lupa", () => {
    state.mobile = true;
    const sectors = getQuickSectors({ role: "gerente", units: ["matriz"] }, "matriz", true, true, true);
    const navigate = vi.fn();
    const workspace = { sectors, disabled: false, onSelect: vi.fn(), panels: {} };
    const renderHome = () => render(
      <OperationalNavigationContext.Provider value={{ page: "dashboard", navigate }}>
        {view("gerente", ["matriz"], navigate, undefined, workspace)}
      </OperationalNavigationContext.Provider>,
    );
    const first = renderHome();
    fireEvent.click(screen.getByRole("button", { name: "Gestão" }));
    fireEvent.click(screen.getByRole("button", { name: "Canais & Estrutura" }));
    fireEvent.click(screen.getByRole("button", { name: "Configuração do cardápio" }));
    expect(screen.getByText("Atendimento configurável")).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Menu de operações" })).toBeNull();
    first.unmount();

    renderHome();
    fireEvent.click(screen.getByRole("button", { name: "Busca" }));
    const search = within(screen.getByRole("dialog", { name: "Busca" }));
    expect(search.getByRole("button", { name: "Buscar pedidos" })).toBeTruthy();
    expect(search.getByRole("button", { name: "Ajuda e suporte" })).toBeTruthy();
    fireEvent.click(search.getByRole("button", { name: "Buscar opções do sistema" }));
    expect(screen.getByRole("dialog", { name: "Buscar opções do sistema" })).toBeTruthy();
    expect(screen.queryByRole("dialog", { name: "Menu de operações" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Central de Gestão" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir Central de Gestão" }));
    const management = within(screen.getByRole("dialog", { name: "Gestão" }));
    fireEvent.click(management.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(screen.getByRole("button", { name: "Busca" }));
    fireEvent.click(screen.getByRole("button", { name: "Buscar pedidos" }));
    expect(screen.getByRole("dialog", { name: "Pesquisar histórico" })).toBeTruthy();
  });
  it("DEC-ERP-719 mantém três atalhos para Caixa e preserva Estoque pela Busca", () => {
    state.mobile = true;
    const sectors = getQuickSectors({ role: "caixa", units: ["matriz"] }, "matriz", true, false, true);
    const navigate = vi.fn();
    render(<OperationalNavigationContext.Provider value={{ page: "dashboard", navigate }}>
      {view("caixa", ["matriz"], navigate, undefined, { sectors, disabled: false, onSelect: vi.fn(), panels: {} })}
    </OperationalNavigationContext.Provider>);
    const shortcuts = within(screen.getByRole("navigation", { name: "Atalhos do rodapé" }));
    expect(shortcuts.getAllByRole("button").map(item => item.getAttribute("aria-label")))
      .toEqual(["Início", "Checklists", "Centro de Atenção"]);
    expect(screen.queryByRole("region", { name: "Gestão" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Busca" }));
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções do sistema" }));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Central de Gestão" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
    expect(screen.queryByRole("button", { name: "Abrir Central de Gestão" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "inventário" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar opções" }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir Consultar estoque e disponibilidade" }));
    expect(navigate).toHaveBeenCalledWith("estoque");
    expect(state.queries.mock.calls.some(([name]) => name === "dashboard/managerSales:read")).toBe(false);
  });
  it("DEC-ERP-716 abre os blocos da unidade e mantém avisos e cadastros em acessos próprios", () => {
    state.mobile = true;
    const sectors = getQuickSectors({ role: "gerente", units: ["matriz"] }, "matriz", true, true, true);
    const open = vi.fn();
    const items = [
      { key: "pendencia", unit: "matriz", level: "pending", title: "Revisar configuração", fingerprint: "1", foreground: false, open },
      { key: "informativo", unit: "matriz", level: "informative", title: "Resultado disponível", fingerprint: "1", foreground: false, open },
      { key: "outra-unidade", unit: "filial-1", level: "informative", title: "Aviso de outra unidade", fingerprint: "1", foreground: false, open },
    ] as const;
    render(<OperationalAttentionProvider>
      <OperationalAttentionSource items={[...items]} />
      {view("gerente", ["matriz", "filial-1"], vi.fn(), undefined, { sectors, disabled: false, onSelect: vi.fn(), panels: {} })}
    </OperationalAttentionProvider>);
    fireEvent.click(within(screen.getByRole("navigation", { name: "Atalhos do rodapé" })).getByRole("button", { name: "Centro de Atenção" }));
    expect(screen.getByRole("heading", { name: "Pendências do turno" })).toBeTruthy();
    expect(state.queries).toHaveBeenCalledWith("administration/central:attentionBlocks", expect.objectContaining({ unit: "matriz", shiftOnly: true }));
    expect(screen.queryByRole("region", { name: "Pendências e avisos" })).toBeNull();
    expect(screen.queryByText("Aviso de outra unidade")).toBeNull();
    expect(screen.getByRole("button", { name: "Mensagens e histórico" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Revisões de cadastro/ }));
    expect(screen.getByRole("dialog", { name: "Revisões de cadastro" })).toBeTruthy();
    expect(state.queries).toHaveBeenCalledWith("catalog/products:reviewQueue", { credential: "session", unit: "matriz" });
    expect(open).not.toHaveBeenCalled();
  });
  it("Agenda abre pelo painel e retorna aos cartões", () => {
    render(view());
    fireEvent.click(within(footer()).getByRole("button", { name: "Agenda" }));
    expect(screen.getByText("Agenda fictícia")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(screen.getByRole("heading", { name: "Painel do gerente" })).toBeTruthy();
  });
  it("DEC614: o cartão de Caixa mostra as vendas da unidade e abre o relatório existente", () => {
    render(view());
    const sales = within(screen.getByRole("article", { name: "Caixa" })).getByRole("button", { name: "Vendas de hoje" });
    expect(sales.textContent).toMatch(/38.*1\.284,50/);
    fireEvent.click(sales);
    expect(screen.getByText("Vendas da unidade matriz")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao painel do gerente" }));
    expect(screen.getByRole("heading", { name: "Painel do gerente" })).toBeTruthy();
  });
  it.each(["atendente", "caixa", "producao", "delivery"])(
    "%s conserva seus limites sem acesso à Gestão",
    (role) => {
      render(view(role));
      expect(
        within(footer()).queryByRole("button", { name: "Gestão" }),
      ).toBeNull();
      expect(
        within(footer()).queryByRole("button", { name: "Usuários" }),
      ).toBeNull();
      if (role === "producao" || role === "delivery") {
        expect(
          within(footer()).queryByRole("button", { name: "PDV" }),
        ).toBeNull();
        expect(
          within(footer()).queryByRole("button", { name: "Caixa" }),
        ).toBeNull();
      }
      expect(
        state.queries.mock.calls.find(
          ([name]) => name === "dashboard/summary:orders",
        )?.[1],
      ).toBe("skip");
      expect(screen.queryByRole("heading", { name: "Painel do gerente" })).toBeNull();
      expect(state.queries.mock.calls.some(([name]) => name === "dashboard/managerSales:read")).toBe(false);
    },
  );
  it.each(["atendente", "caixa"])(
    "%s conserva Presencial e Estoque como destinos reais",
    (role) => {
      const navigate = vi.fn();
      render(view(role, ["matriz"], navigate));
      fireEvent.click(screen.getByRole("button", { name: "Presencial" }));
      expect(navigate).toHaveBeenCalledWith("presencial");
      fireEvent.click(
        within(footer()).getByRole("button", { name: "Estoque" }),
      );
      expect(navigate).toHaveBeenCalledWith("estoque");
    },
  );
  it("a unidade do resumo e dos contadores segue a sessão, sem consultar Matriz na Filial", () => {
    render(view("gerente", ["filial-1"]));
    for (const [name, args] of state.queries.mock.calls) {
      if (
        name === "dashboard/summary:orders" ||
        name === "dashboard/navigation:orders" ||
        name === "dashboard/navigation:agenda" ||
        name === "dashboard/managerSales:read" ||
        name === "dashboard/summary:managerProduction" ||
        name === "venda/mesas:tables"
      )
        expect(args).toMatchObject({ unit: "filial-1", credential: "session" });
    }
    expect(screen.queryByText("Atendimento aberto")).toBeNull();
    expect(within(screen.getByRole("banner")).queryByRole("button", { name: "Cardápio" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Abrir Delivery" })).toBeNull();
  });
});
