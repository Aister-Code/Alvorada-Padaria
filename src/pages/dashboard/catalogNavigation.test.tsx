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
import DashboardPage from "./page";
import type { OrderDestination } from "./_lib/orderNavigation";
const state = vi.hoisted(() => ({
  queries: vi.fn(),
  summary: undefined as unknown,
  channel: { share: false, attend: false, catalogUrl: "" },
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(),
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    state.queries(name, args);
    if (args === "skip") return undefined;
    if (name === "dashboard/summary:orders") return state.summary;
    if (name === "operations/manualChannels:read") return state.channel;
    if (name === "dashboard/managerSales:read") return { count: 38, soldCents: 128450, limited: false };
    if (name === "venda/mesas:tables")
      return { comandas: [{ tableKey: "salao:01" }, { tableKey: "salao:01" }, { tableKey: "salao:02" }] };
    if (name === "production/stations:access")
      return { stations: [], manager: true };
    if (name === "agenda/operational:list")
      return { page: [], isDone: true, continueCursor: "" };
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
) {
  const operator = {
    operatorId: "TEST-N432",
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
