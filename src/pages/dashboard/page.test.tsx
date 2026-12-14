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
import { useState, type ReactNode } from "react";
import DashboardPage from "./page";
import { OperationalRequestsProvider } from "./_components/OperationalRequestsFooter";
const state = vi.hoisted(() => ({
  credential: "session",
  unit: "matriz",
  role: "gerente",
  failure: false,
  cash: undefined as unknown,
  read: vi.fn(),
  mine: { pending: 2, unread: 1, first: null },
}));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => ({
    credential: state.credential,
    operator: { role: state.role, units: [state.unit] },
  }),
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
vi.mock("convex/react", () => ({
  useMutation: () => vi.fn(),
  useQueries: (queries: Record<string, { args: { homeModule?: string } }>) =>
    Object.fromEntries(Object.entries(queries).map(([key, { args }]) => {
      state.read("administration/central:pendingQueue", args);
      const openCount = args.homeModule === "Caixa" ? 2 : args.homeModule === "Delivery" ? 1 : 0;
      return [key, { openCount, urgentCount: args.homeModule === "Caixa" ? 1 : 0, page: [] }];
    })),
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) => {
    const name = getFunctionName(ref);
    state.read(name, args);
    if (args === "skip") return undefined;
    if (name === "operations/cashShift:workspace") return state.cash;
    if (name === "administration/central:summary") {
      if (state.failure) throw new Error("private_summary_timeout");
      return {
        count: 5,
        administrativeCount: 4,
        groups: { cancellations: 1, refunds: 0, other: 4 },
      };
    }
    if (name === "operations/cancellations:mineSnapshot") return state.mine;
    if (name === "operations/cancellations:snapshot") return { count: 1 };
    if (name === "production/stations:access")
      return { stations: [], manager: true };
    if (name === "agenda/operational:list")
      return { page: [], isDone: true, continueCursor: "" };
    if (
      name === "agenda/operational:collaborators" ||
      name === "auth/pinReset:listPending"
    )
      return [];
    return undefined;
  },
}));
vi.mock("./_components/DashboardHeader.tsx", () => ({
  default: function MockDashboardHeader({
    operatorName,
    onOpenAttention,
    menuContent,
    hideRequestTabs,
  }: {
    operatorName: string;
    onOpenAttention: () => void;
    menuContent?: (close: () => void) => ReactNode;
    hideRequestTabs?: boolean;
  }) {
    const [open, setOpen] = useState(false);
    return (
      <header data-hide-request-tabs={hideRequestTabs || undefined}>
        <h1>{operatorName}</h1>
        <button onClick={() => setOpen(!open)}>Menu</button>
        {open &&
          (menuContent ? (
            menuContent(() => setOpen(false))
          ) : (
            <button onClick={onOpenAttention}>Histórico e central</button>
          ))}
      </header>
    );
  },
}));
vi.mock("../clientes/CustomerEditor", () => ({
  default: ({ onClose }: { onClose: () => void }) => (
    <div role="dialog" aria-label="Novo cliente">
      <button onClick={onClose}>Voltar</button>
    </div>
  ),
}));
vi.mock("./_components/ManagerSummary", () => ({
  default: ({
    overview,
    tools,
  }: {
    overview?: ReactNode;
    tools?: ReactNode;
  }) => (
    <section aria-label="Pedidos operacionais">
      <h2>Pedidos</h2>Delivery · Balcão · Mesas{overview}
      {tools}
    </section>
  ),
}));
vi.mock("./_components/MainOperationalOverview", async () => {
  const { default: Dock } = await import("./_components/OperationalDock");
  return {
    MainOperationalOverview: ({ presentation }: { presentation?: string }) =>
      presentation === "shortcut"
        ? <button type="button">Mensagens</button>
        : <section aria-label="Avisos do atendimento">Avisos operacionais</section>,
    DashboardNavigationDock: ({
      actions,
      inline,
    }: {
      actions: import("./_components/OperationalDock").OperationalAction[];
      inline?: boolean;
    }) => <Dock primaryActions={actions} inline={inline} />,
  };
});
vi.mock("./_components/TodayAgendaCard.tsx", () => ({
  default: () => (
    <section aria-label="Agenda da unidade">Agenda da unidade</section>
  ),
}));
vi.mock("./_components/WidgetConfigPanel.tsx", () => ({ default: () => null }));
vi.mock("./_components/CatalogAttendanceSettings", () => ({
  default: () => null,
}));
vi.mock("./_components/CatalogDeliverySettings", () => ({
  default: () => null,
}));
vi.mock("./_components/CatalogMerchandisingSettings", () => ({
  default: () => null,
}));
vi.mock("./_components/CatalogHighlightsSettings", () => ({
  default: () => null,
}));
beforeEach(() => {
  state.credential = "session";
  state.unit = "matriz";
  state.role = "gerente";
  state.failure = false;
  state.cash = undefined;
  state.read.mockClear();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function view({
  role = "gerente",
  unit = "matriz",
  operatorId = "TEST-432",
  name = "Operador fictício",
  onMine = vi.fn(),
  onRefunds = vi.fn(),
  onCentral = vi.fn(),
  onNavigate = vi.fn(),
  onReceiveCashHandoff = vi.fn(),
} = {}) {
  state.role = role;
  state.unit = unit;
  return (
    <DashboardPage
      operator={{
        operatorId,
        name,
        role,
        units: [unit],
      }}
      onLogout={vi.fn()}
      onNavigate={onNavigate}
      onOpenMyCancellations={onMine}
      onOpenRefunds={onRefunds}
      onOpenAdministrative={onCentral}
      onReceiveCashHandoff={onReceiveCashHandoff}
    />
  );
}
function openManagementMenu() {
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Gestão" }));
}
function openAdministrative() {
  openManagementMenu();
  fireEvent.click(
    screen.getByRole("button", { name: "Pendências administrativas" }),
  );
}

describe("DEC670: tela inicial do Caixa 01", () => {
  it("exibe uma fila por módulo, com Urgente disponível dentro da fila", () => {
    const onNavigate = vi.fn();
    render(
      <OperationalRequestsProvider scope={{
        credential: state.credential, units: ["matriz"], manager: false,
        disabled: false, onOpen: vi.fn(),
      }}>
        {view({ role: "caixa", operatorId: "008", onNavigate })}
      </OperationalRequestsProvider>,
    );
    const modules = within(screen.getByRole("region", { name: "Módulos do Caixa 01" }));
    const caixa = within(modules.getByRole("article", { name: "Caixa" }));
    const caixaLine = within(caixa.getByRole("navigation", { name: "Etapa e pendências do módulo" }));
    expect(caixaLine.getByRole("heading", { name: "Caixa" })).toBeTruthy();
    expect(caixaLine.getByRole("button", { name: /Pendências/ }).textContent).toContain("2");
    expect(caixaLine.queryByRole("button", { name: /Urgente/ })).toBeNull();
    expect(screen.getByRole("banner").dataset.hideRequestTabs).toBe("true");
    expect(screen.queryByRole("button", { name: "Separação e conferência" })).toBeNull();

    fireEvent.click(caixaLine.getByRole("button", { name: /Pendências/ }));
    const queue = within(screen.getByRole("dialog", { name: "Pendências" }));
    expect(queue.getByText("Caixa · Matriz")).toBeTruthy();
    expect(queue.getByRole("button", { name: "Todas" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(queue.getByRole("button", { name: "Urgente" }));
    expect(state.read).toHaveBeenCalledWith("administration/central:pendingQueue",
      expect.objectContaining({ homeModule: "Caixa", view: "mine", urgent: true }));
    expect(queue.getByRole("button", { name: "Urgente" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(queue.getByRole("button", { name: "Todas" }));
    expect(state.read).toHaveBeenCalledWith("administration/central:pendingQueue",
      expect.objectContaining({ homeModule: "Caixa", urgent: false }));
    fireEvent.click(queue.getByRole("button", { name: "Voltar ao início" }));

    const delivery = within(modules.getByRole("article", { name: "Delivery" }));
    expect(delivery.queryByRole("button", { name: /Urgente/ })).toBeNull();
    fireEvent.click(delivery.getByRole("button", { name: /Pendências/ }));
    const deliveryQueue = within(screen.getByRole("dialog", { name: "Pendências" }));
    expect(deliveryQueue.getByText("Delivery · Matriz")).toBeTruthy();
    expect(state.read).toHaveBeenCalledWith("administration/central:pendingQueue",
      expect.objectContaining({ homeModule: "Delivery", urgent: false }));
    fireEvent.click(deliveryQueue.getByRole("button", { name: "Voltar ao início" }));

    const presencial = within(modules.getByRole("article", { name: "Presencial" }));
    expect(presencial.getByRole("button", { name: "Presencial" })).toBeTruthy();
    expect(presencial.queryByRole("button", { name: /Pendências|Urgente/ })).toBeNull();
    fireEvent.click(caixa.getByRole("button", { name: "Abrir" }));
    expect(onNavigate).toHaveBeenCalledWith("caixa");
  });

  it("reúne os três atalhos abaixo dos módulos e identifica a barra como Início", () => {
    const onMine = vi.fn();
    const onRefunds = vi.fn();
    render(view({ role: "caixa", operatorId: "008", onMine, onRefunds }));
    const modules = screen.getByRole("region", { name: "Módulos do Caixa 01" });
    const shortcuts = screen.getByRole("region", { name: "Acompanhamento do Caixa 01" });
    expect(modules.nextElementSibling).toBe(shortcuts);
    const buttons = within(shortcuts);
    expect(buttons.getAllByRole("button").map(button => button.textContent)).toEqual([
      "Meus cancelamentos", "Devoluções", "Mensagens",
    ]);
    fireEvent.click(buttons.getByRole("button", { name: "Meus cancelamentos" }));
    fireEvent.click(buttons.getByRole("button", { name: "Devoluções" }));
    expect(onMine).toHaveBeenCalledOnce();
    expect(onRefunds).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Início" }).getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("button", { name: "Pedidos" })).toBeNull();
  });

  it("mantém a navegação inicial dos demais operadores de caixa", () => {
    render(view({ role: "caixa", operatorId: "009" }));
    expect(screen.getByRole("button", { name: "Separação e conferência" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Módulos do Caixa 01" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Acompanhamento do Caixa 01" })).toBeNull();
    expect(screen.getByRole("button", { name: "Pedidos" })).toBeTruthy();
    expect(screen.getByRole("banner").dataset.hideRequestTabs).toBeUndefined();
  });
});

it("DEC681 mostra o repasse de Marcos uma vez na fila Caixa e mantém Urgente como filtro", () => {
  state.cash = {
    viewerId: "marcos-id",
    shift: {
      status: "closing", owner: { name: "Lúcia · Caixa Teste 603" },
      transfers: [{ destination: "handoff", amountCents: 10000, recipient: { operatorId: "marcos-id" } }],
    },
  };
  const onReceiveCashHandoff = vi.fn();
  render(
    <OperationalRequestsProvider scope={{ credential: state.credential, units: ["matriz"], manager: false, disabled: false, onOpen: vi.fn() }}>
      {view({ role: "caixa", operatorId: "965", name: "Marcos · Repasse Teste 603", onReceiveCashHandoff })}
    </OperationalRequestsProvider>,
  );
  expect(screen.getByRole("heading", { name: "Marcos" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Início" })).toBeTruthy();
  const caixa = within(within(screen.getByRole("region", { name: "Módulos de Marcos" })).getByRole("article", { name: "Caixa" }));
  const pending = caixa.getByRole("button", { name: /Pendências/ });
  expect(pending.textContent).toContain("3");
  fireEvent.click(pending);
  const queue = within(screen.getByRole("dialog", { name: "Pendências" }));
  expect(queue.getByText("Repasse de Lúcia")).toBeTruthy();
  expect(queue.getAllByRole("button", { name: "Receber turno" })).toHaveLength(1);
  fireEvent.click(queue.getByRole("button", { name: "Urgente" }));
  expect(queue.queryByRole("button", { name: "Receber turno" })).toBeNull();
  fireEvent.click(queue.getByRole("button", { name: "Todas" }));
  fireEvent.click(queue.getByRole("button", { name: "Receber turno" }));
  expect(onReceiveCashHandoff).toHaveBeenCalledExactlyOnceWith("matriz");
});

describe("DEC432: ilhas privadas e realocação administrativa", () => {
  it("a principal mantém pedidos e avisos no mesmo acesso, sem quadro administrativo duplicado", () => {
    render(view());
    expect(screen.getByRole("heading", { name: "Painel do gerente" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Pedidos operacionais" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pedidos" }));
    expect(
      screen.getByRole("region", { name: "Pedidos operacionais" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Avisos do atendimento" }),
    ).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Pendências" })).toBeNull();
    expect(
      state.read.mock.calls.some(
        ([name]) => name === "administration/central:summary",
      ),
    ).toBe(false);
  });
  it.each(["gerente", "proprietaria", "proprietario"])(
    "%s consulta a administração dentro da Gestão",
    (role) => {
      render(view({ role }));
      openAdministrative();
      expect(
        screen.getByRole("button", { name: "Abrir pendências administrativas" })
          .textContent,
      ).toContain("4");
      expect(state.read).toHaveBeenCalledWith(
        "administration/central:summary",
        {
          credential: "session",
          unit: "matriz",
          includePresentationCounts: true,
        },
      );
      expect(
        screen.getByRole("dialog", { name: "Pendências administrativas" }),
      ).toBeTruthy();
    },
  );
  it("uma falha administrativa não derruba navegação ou Agenda", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    state.failure = true;
    render(view());
    openAdministrative();
    fireEvent.click(screen.getByRole("button", { name: /Fechar/ }));
    expect(
      screen.getByRole("navigation", { name: "Módulos gerais" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Agenda" }));
    expect(screen.getByRole("heading", { name: "Agenda" })).toBeTruthy();
    expect(
      screen.getByRole("region", { name: "Agenda da unidade" }),
    ).toBeTruthy();
  });
  it("atendente conserva suas solicitações e não recebe Gestão", () => {
    const onMine = vi.fn();
    render(view({ role: "atendente", onMine }));
    expect(screen.queryByRole("button", { name: "Gestão" })).toBeNull();
    const mine = screen.getByRole("button", {
      name: "Abrir minhas solicitações de cancelamento",
    });
    fireEvent.click(mine);
    expect(onMine).toHaveBeenCalledOnce();
    expect(
      state.read.mock.calls.some(
        ([name, args]) =>
          name === "auth/pinReset:listPending" && args !== "skip",
      ),
    ).toBe(false);
  });
  it("Filial não amplia consultas de cancelamento e devolução da Matriz", () => {
    render(view({ unit: "filial-1" }));
    openAdministrative();
    expect(
      screen.queryByRole("button", { name: "Abrir cancelamentos" }),
    ).toBeNull();
    expect(
      state.read.mock.calls.some(
        ([name]) => name === "operations/cancellations:mineSnapshot",
      ),
    ).toBe(false);
    expect(
      state.read.mock.calls.some(
        ([name]) => name === "operations/refunds:snapshot",
      ),
    ).toBe(false);
    expect(state.read).toHaveBeenCalledWith("administration/central:summary", {
      credential: "session",
      unit: "filial-1",
      includePresentationCounts: true,
    });
  });
  it("o menu encaminha à central existente sem substituir Pedidos por Gestão", () => {
    const onCentral = vi.fn();
    render(view({ onCentral }));
    openManagementMenu();
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico e central" }),
    );
    expect(onCentral).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Pedidos" }));
    expect(
      screen.getByRole("region", { name: "Pedidos operacionais" }),
    ).toBeTruthy();
  });
  it("DEC614 consolida os atalhos nos cartões e mantém os submenus funcionais", () => {
    const navigate = vi.fn();
    render(view({ onNavigate: navigate }));
    expect(
      within(screen.getByRole("navigation", { name: "Módulos gerais" }))
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Pedidos", "Agenda", "Centro de Atenção", "Clientes", "Usuários e acessos", "Gestão"]);
    for (const [label, route] of [
      ["Novo pedido", "venda"],
      ["Abrir Caixa", "caixa"],
      ["Abrir Estoque", "estoque"],
    ]) {
      fireEvent.click(screen.getByRole("button", { name: label }));
      expect(navigate).toHaveBeenLastCalledWith(route);
    }
    expect(screen.queryByRole("button", { name: "Abrir Produção" })).toBeNull();
    openManagementMenu();
    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Usuários e acessos" }));
    expect(navigate).toHaveBeenLastCalledWith("usuarios");
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Clientes" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Clientes cadastrados" }),
    );
    expect(navigate).toHaveBeenLastCalledWith("clientes");
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Clientes" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo cliente" }));
    expect(screen.getByRole("dialog", { name: "Novo cliente" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    fireEvent.click(screen.getByRole("button", { name: "Estoque" }));
    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Lista de preços" }));
    expect(navigate).toHaveBeenLastCalledWith("precos");
  });
});
