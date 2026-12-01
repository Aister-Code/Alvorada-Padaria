// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useContext, useEffect, useState } from "react";
import { OperationalRequestTabs } from "./pages/dashboard/_components/OperationalRequestNavigation";
import { OperationalSectorContext, OperationalSectorSwitcher } from "./pages/dashboard/_components/OperationalSectorSwitcher";
import type { OperationalHomeWorkspace } from "./pages/dashboard/_components/OperationalHome";
import { OperationalHomeCards, OperationalSectorPanels } from "./pages/dashboard/_components/OperationalHomeCards";
import type { CatalogStage, OrderDestination } from "./pages/dashboard/_lib/orderNavigation";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App, { AdministrativeLayer } from "./App";
import { OperatorDelegationContext } from "./auth/sessionCredential";
it("DEC518 keeps the normal Central backdrop opaque", () => {
  render(
    <AdministrativeLayer busy={false} onClose={vi.fn()}>
      <p>Central normal</p>
    </AdministrativeLayer>,
  );
  const layer = screen.getByRole("dialog", { name: "Central Administrativa" });
  expect(layer.className).toContain("bg-background");
  expect(layer.getAttribute("data-administrative-contextual")).toBeNull();
});
import type { PriceSelection } from "./pages/price-list/selection";
import type { Id } from "@/convex/_generated/dataModel";
import { getFunctionName } from "convex/server";
vi.mock("./pages/chat/NativeChatProvider", () => ({
  NativeChatProvider: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("./pages/chat/NativeChatAlerts", () => ({
  NativeChatAlerts: () => null,
}));
const state = vi.hoisted(() => ({
  credential: "a".repeat(64),
  ready: true,
  mobile: false,
  cancellations: undefined as { count: number } | undefined,
  operator: {
    operatorId: "010",
    name: "Gerente fictício",
    role: "gerente",
    units: ["matriz"],
  } as {
    operatorId: string;
    name: string;
    role: string;
    units: string[];
    functionsByUnit?: import("@/convex/production/functions").UnitFunctions[];
  } | null,
}));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => state.mobile }));
vi.mock("convex/react", () => ({
  useQueries: () => { const count=state.cancellations?.count??0; const data={actorId:'fixture',canSeeSector:true,openCount:count,urgentCount:count,page:[],hasMore:false};return {count:data,list:data}; },
  usePaginatedQuery: () => ({ results: [], status: "Exhausted", loadMore: vi.fn() }),
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip"
      ? undefined
      : getFunctionName(ref) === "operations/cancellations:snapshot"
        ? state.cancellations
        : getFunctionName(ref) === "administration/central:summary"
          ? { count: 2, first: { title: "Orientação" } }
          : undefined,
}));
vi.mock("./pages/dashboard/_components/AdministrativeArrivalNotice", () => ({
  AdministrativeArrivalNotice: ({
    onOpen,
    hidden,
  }: {
    onOpen: (
      key: string,
      unit: string,
      order?: import("@/convex/operations/basketContracts").BasketOrder,
    ) => void;
    hidden?: boolean;
  }) =>
    hidden || !state.operator || window.location.pathname !== "/" ? null : (
      <>
        <button onClick={() => onOpen("message:outside", "matriz")}>
          Ver assunto teste
        </button>
        <button
          onClick={() =>
            onOpen("fulfillment:374", "matriz", {
              kind: "presencial",
              pedidoId: "pedido374" as Id<"pedidos">,
            })
          }
        >
          Abrir pedido do aviso teste
        </button>
      </>
    ),
}));
vi.mock("./pages/dashboard/_components/AttentionCenterPanel", () => ({
  default: ({
    initialKey,
    initialUnit,
    initialConferenceOrder,
    returnToOrigin,
    onClose,
  }: {
    initialKey?: string;
    returnToOrigin?: boolean;
    initialUnit?: string;
    initialConferenceOrder?: import("@/convex/operations/basketContracts").BasketOrder;
    onClose: () => void;
  }) => (
    <section aria-label="Central teste" data-return-to-origin={returnToOrigin}>
      <p>
        Assunto teste · {initialKey} · {initialUnit}
      </p>
      {initialConferenceOrder && (
        <p>Pedido direto · {JSON.stringify(initialConferenceOrder)}</p>
      )}
      <button onClick={onClose}>Fechar Central teste</button>
    </section>
  ),
}));
vi.mock("./auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./auth/sessionCredential")>()),
  useOperatorAccess: () => ({ ...state, login: vi.fn(), logout: vi.fn() }),
}));
vi.mock("./auth/OperatorSessionProvider", () => ({
  OperatorSessionProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));
vi.mock("./components/providers/default.tsx", () => ({
  DefaultProviders: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("./pages/dashboard/page.tsx", () => ({
  default: ({
    onNavigate,
    onOpenMyCancellations,
    onOpenOrders,
    workspace,
  }: {
    onNavigate: (page: string) => void;
    onOpenMyCancellations?: () => void;
    onOpenOrders: (destination: OrderDestination) => void;
    workspace?: OperationalHomeWorkspace;
  }) => workspace ? (
    <>
      <header>
        {workspace.selected ? <>
          <button onClick={workspace.onBack}>Voltar ao Início</button>
          <h1>{workspace.sectors.find(({ page }) => page === workspace.selected)?.label}</h1>
        </> : "Perfil no Início"}
      </header>
      <div hidden={Boolean(workspace.selected)}><OperationalHomeCards workspace={workspace} scope={null} /></div>
      <OperationalSectorPanels workspace={workspace} scope={null} visible={Boolean(workspace.selected)} />
      {workspace.selected && <nav aria-label="Ir para outro setor">
        {workspace.sectors.filter(({ page }) => page !== workspace.selected).map(({ page, label }) =>
          <button key={page} onClick={() => workspace.onSelect(page)}>{label}</button>)}
      </nav>}
    </>
  ) : (
    <>
      <p>Painel teste</p>
      <OperationalRequestTabs only="urgent" />
      <button onClick={onOpenMyCancellations}>Minhas solicitações teste</button>
      <button onClick={() => onNavigate("delivery")}>
        Abrir Delivery teste
      </button>
      <button onClick={() => onOpenOrders({ origin: "catalog", stage: "ready" })}>Abrir Prontos teste</button>
      <button onClick={() => onNavigate("whatsapp")}>
        Abrir Atendimento teste
      </button>
      <button onClick={() => onNavigate("presencial")}>
        Abrir Presencial teste
      </button>
      <button onClick={() => onNavigate("mesas")}>Abrir Mesas teste</button>
      <button onClick={() => onNavigate("estoque")}>Abrir Estoque teste</button>
      <button onClick={() => onNavigate("caixa")}>Abrir Caixa teste</button>
      <button onClick={() => onNavigate("precos")}>
        Abrir Lista de preços teste
      </button>
    </>
  ),
}));
vi.mock("./pages/catalog-reception/page", () => ({
  default: function CatalogReceptionMock({ onBack, initialStage }: { onBack: () => void; initialStage?: CatalogStage }) {
    const [stage, setStage] = useState(initialStage === "ready" ? "Prontos" : "Recebidos");
    const [expanded, setExpanded] = useState(false);
    const reportSummary = useContext(OperationalSectorContext)?.onSummaryChange;
    useEffect(() => {
      reportSummary?.("delivery", stage === "Prontos" ? "Prontos · 1" : "Recebidos · 0");
    }, [reportSummary, stage]);
    return (
      <>
        <OperationalSectorSwitcher title="Delivery">Delivery</OperationalSectorSwitcher>
        <p>Recepção teste</p>
        <input aria-label="Rascunho do pedido teste" defaultValue="" />
        <button aria-pressed={stage === "Recebidos"} onClick={() => setStage("Recebidos")}>Recebidos</button>
        <button aria-pressed={stage === "Prontos"} onClick={() => setStage("Prontos")}>Prontos</button>
        {stage === "Prontos" && (
          <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Pedido 000007</button>
        )}
        <button onClick={onBack}>Voltar teste</button>
      </>
    );
  },
}));
vi.mock("./pages/whatsapp/page.tsx", () => ({
  default: () => <p>Atendimento legado teste</p>,
}));
vi.mock("./pages/presencial/page", () => ({
  default: function PresencialMock({
    onBack,
    onStartSale,
    initialView,
  }: {
    onBack: () => void;
    onStartSale: () => void;
    initialView: string;
  }) {
    const [tab, setTab] = useState(initialView === "mesa" ? "Mesas" : "Balcão");
    const reportSummary = useContext(OperationalSectorContext)?.onSummaryChange;
    useEffect(() => { reportSummary?.("presencial", tab); }, [reportSummary, tab]);
    return <>
      <p>Presencial teste · {initialView}</p>
      <button aria-pressed={tab === "Mesas"} onClick={() => setTab("Mesas")}>Mesas teste</button>
      <button onClick={onBack}>Voltar Presencial teste</button>
      <button onClick={onStartSale}>Abrir Venda existente teste</button>
    </>;
  },
}));
vi.mock("./pages/catalog/page.tsx", () => ({
  HeaderSurfaceCloseButton: ({ onClose }: { onClose: () => void }) => (
    <button type="button" onClick={onClose}>Fechar painel</button>
  ),
  CatalogReadingSurface: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  default: ({ onBackToSystem }: { onBackToSystem?: () => void }) => (
    <>
      <p>Cardápio público teste</p>
      {onBackToSystem && (
        <button onClick={onBackToSystem}>Voltar ao sistema</button>
      )}
    </>
  ),
}));
vi.mock("./pages/login/page.tsx", () => ({
  default: () => <p>Login teste</p>,
}));
vi.mock("./pages/auth/Callback.tsx", () => ({ default: () => null }));
vi.mock("./pages/dashboard/usuarios/page.tsx", () => ({ default: () => null }));
vi.mock("./pages/estoque/page", () => ({
  default: ({
    onBack,
    onOpenPrices,
  }: {
    onBack: () => void;
    onOpenPrices: () => void;
  }) => (
    <>
      <p>Estoque teste</p>
      <button onClick={onOpenPrices}>Lista de preços do Estoque teste</button>
      <button onClick={onBack}>Voltar Estoque teste</button>
    </>
  ),
}));
vi.mock("./pages/price-list/page", () => ({
  default: ({
    onStartSale,
    onBack,
    backLabel,
  }: {
    onBack: () => void;
    backLabel?: string;
    onStartSale: (selection?: PriceSelection) => void;
  }) => (
    <>
      <p>Preços teste</p>
      <button onClick={onBack}>{backLabel ?? "Voltar preços teste"}</button>
      <button
        onClick={() =>
          onStartSale({
            productId: "product" as Id<"products">,
            selectedOptionId: "large" as Id<"productOptions">,
            name: "Pizza teste",
          })
        }
      >
        Escolher Grande teste
      </button>
    </>
  ),
}));
vi.mock("./pages/venda/page.tsx", () => ({
  default: ({ initialSelection }: { initialSelection?: PriceSelection }) => (
    <p>
      Venda teste · {initialSelection?.name} ·{" "}
      {initialSelection?.selectedOptionId}
    </p>
  ),
}));
vi.mock("./pages/admin/page.tsx", () => ({ default: () => null }));
vi.mock("./pages/acompanhamento/page.tsx", () => ({
  default: () => <p>Delivery legado teste</p>,
}));
vi.mock("./pages/caixa/page.tsx", () => ({
  default: function CashMock({ initialReceivables, onBack }: { initialReceivables?: boolean; onBack: () => void }) {
    const [tab, setTab] = useState(initialReceivables ? "Recebimentos" : "Turno");
    const reportSummary = useContext(OperationalSectorContext)?.onSummaryChange;
    useEffect(() => { reportSummary?.("caixa", tab); }, [reportSummary, tab]);
    return <>
      <OperationalSectorSwitcher title="Caixa">Caixa</OperationalSectorSwitcher>
      <button aria-pressed={tab === "Recebimentos"}>Recebimentos teste</button>
      <button aria-pressed={tab === "Turno"} onClick={() => setTab("Turno")}>Turno teste</button>
      <button onClick={onBack}>Voltar Caixa teste</button>
    </>;
  },
}));
vi.mock("./pages/clientes/page", () => ({ default: () => null }));
vi.mock("./pages/production/page", () => ({ default: () => null }));
vi.mock("./pages/operations/DispatchPage", () => ({
  DispatchPage: ({ onBack, courierHome }: { onBack: () => void; courierHome?: boolean }) => (
    <>
      <p>{courierHome ? "Minhas entregas teste" : "Entregas próprias teste"}</p>
      <button onClick={onBack}>Voltar entregas teste</button>
    </>
  ),
}));
vi.mock("./pages/NotFound.tsx", () => ({ default: () => null }));
beforeEach(() => {
  window.history.replaceState(null, "", "/");
  state.credential = "a".repeat(64);
  state.ready = true;
  state.mobile = false;
  state.cancellations = undefined;
  state.operator = {
    operatorId: "010",
    name: "Gerente fictício",
    role: "gerente",
    units: ["matriz"],
  };
});
afterEach(cleanup);

describe("DEC-ERP-700 — navegação entre setores", () => {
  it("abre páginas por setor e conserva a aba e a ficha ao trocar pelo rodapé", () => {
    state.mobile = true;
    render(<App />);
    const select = (name: string) => fireEvent.click(within(screen.getByRole("navigation", { name: "Ir para outro setor" })).getByRole("button", { name }));
    expect(screen.queryByRole("button", { name: "Recebidos" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Delivery" }));
    expect(screen.queryByRole("button", { name: "Abrir Caixa" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Delivery" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Recebidos", pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Prontos" }));
    fireEvent.click(screen.getByRole("button", { name: "Pedido 000007" }));

    select("Caixa");
    expect(screen.queryByRole("button", { name: "Pedido 000007" })).toBeNull();
    expect(screen.getByRole("button", { name: "Recebimentos teste", pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Turno teste" }));
    select("Mesas");
    expect(screen.getByText("Presencial teste · mesa")).toBeTruthy();
    select("Delivery");
    expect(screen.getByRole("button", { name: "Prontos", pressed: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pedido 000007", expanded: true })).toBeTruthy();

    select("Mesas");
    expect(screen.getByRole("button", { name: "Mesas teste", pressed: true })).toBeTruthy();
    select("Caixa");
    expect(screen.getByRole("button", { name: "Turno teste", pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao Início" }));
    expect(screen.queryByRole("navigation", { name: "Ir para outro setor" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Delivery" }));
    expect(screen.getByRole("button", { name: "Pedido 000007", expanded: true })).toBeTruthy();
  });

  it("mostra no Início móvel apenas os setores que o atendente pode usar", () => {
    state.mobile = true;
    state.operator = { ...state.operator!, role: "atendente" };
    render(<App />);
    const sectors = within(document.querySelector<HTMLElement>("[data-home-sector-cards]")!);
    expect(sectors.queryByRole("button", { name: "Abrir Caixa" })).toBeNull();
    expect(sectors.getByRole("button", { name: "Abrir Balcão" })).toBeTruthy();
    expect(sectors.queryByRole("button", { name: "Abrir Estoque" })).toBeNull();
    fireEvent.click(sectors.getByRole("button", { name: "Abrir Delivery" }));
    expect(within(screen.getByRole("navigation", { name: "Ir para outro setor" })).queryByRole("button", { name: "Caixa" })).toBeNull();
  });

  it("abre Recebidos diretamente e retoma Prontos com a ficha 000007 aberta", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir Delivery teste" }));
    expect(screen.getByRole("button", { name: "Recebidos", pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Prontos" }));
    fireEvent.click(screen.getByRole("button", { name: "Pedido 000007" }));

    fireEvent.click(screen.getByRole("button", { name: "Delivery · Trocar setor" }));
    const sectors = within(screen.getByRole("dialog", { name: "Setores" }));
    fireEvent.click(sectors.getByRole("button", { name: "Caixa" }));
    expect(screen.queryByRole("button", { name: "Pedido 000007" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Caixa · Trocar setor" }));
    fireEvent.click(within(screen.getByRole("dialog", { name: "Setores" })).getByRole("button", { name: "Delivery" }));
    expect(screen.getByRole("button", { name: "Prontos", pressed: true })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pedido 000007", expanded: true })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Voltar teste" }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir Delivery teste" }));
    expect(screen.getByRole("button", { name: "Pedido 000007", expanded: true })).toBeTruthy();
  });

  it("limita os setores autorizados e descarta a ficha ao trocar de sessão", () => {
    state.operator = { ...state.operator!, role: "atendente" };
    const { rerender } = render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir Delivery teste" }));
    fireEvent.click(screen.getByRole("button", { name: "Delivery · Trocar setor" }));
    const sectors = within(screen.getByRole("dialog", { name: "Setores" }));
    expect(sectors.queryByRole("button", { name: "Caixa" })).toBeNull();
    expect(sectors.getByRole("button", { name: "Presencial" })).toBeTruthy();
    fireEvent.click(sectors.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(screen.getByRole("button", { name: "Prontos" }));
    fireEvent.click(screen.getByRole("button", { name: "Pedido 000007" }));

    state.credential = "b".repeat(64);
    rerender(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir Delivery teste" }));
    expect(screen.getByRole("button", { name: "Recebidos", pressed: true })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Pedido 000007" })).toBeNull();
  });

  it("abre a aba indicada por um atalho explícito do Início", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir Prontos teste" }));
    expect(screen.getByRole("button", { name: "Prontos", pressed: true })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Recebidos" }));
    fireEvent.click(screen.getByRole("button", { name: "Voltar teste" }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir Prontos teste" }));
    expect(screen.getByRole("button", { name: "Prontos", pressed: true })).toBeTruthy();
  });

});

it("DEC-ERP-701 dá acesso direto às rotinas autorizadas do mesmo operador", () => {
  state.mobile = true;
  state.operator = {
    ...state.operator!, role: "caixa",
    functionsByUnit: [{
      unit: "matriz", functions: ["atendente", "delivery"], soloShiftAuthorized: true,
      shareCatalog: false, whatsappAttendance: false,
    }],
  };
  render(<App />);
  const sectors = within(document.querySelector<HTMLElement>("[data-home-sector-cards]")!);
  for (const [shortcut, content] of [
    ["Delivery", /Recepção teste/], ["Balcão", /Presencial teste · balcao/],
    ["Mesas", /Presencial teste · mesa/], ["PDV", /Venda teste/], ["Caixa", /Recebimentos teste/],
  ] as const) {
    const button = sectors.getByRole("button", { name: "Abrir " + shortcut });
    fireEvent.click(button);
    expect(screen.getByRole("heading", { name: shortcut })).toBeTruthy();
    if (shortcut === "Caixa") expect(screen.getByRole("button", { name: content, pressed: true })).toBeTruthy();
    else expect(screen.getByText(content)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao Início" }));
  }
  expect(screen.queryByText("Login teste")).toBeNull();
});

it("DEC675 mostra a mesma faixa compacta na Home e no Caixa em sessão delegada", () => {
  state.operator = { operatorId: "008", name: "Caixa 01", role: "caixa", units: ["matriz"] };
  render(
    <OperatorDelegationContext.Provider value={{
      active: { actorName: "Ruth", unit: "matriz", access: "Operar" },
      changeUnit: vi.fn(), start: vi.fn(), stop: vi.fn(),
    }}>
      <App />
    </OperatorDelegationContext.Provider>,
  );
  const banner = () => within(screen.getByRole("complementary", { name: "Representação ativa" }));
  const back = { name: "Voltar ao perfil de Ruth" };
  expect(screen.getByText("Painel teste")).toBeTruthy();
  expect(banner().getByRole("button", back).textContent?.trim()).toBe("Voltar");
  fireEvent.click(screen.getByRole("button", { name: "Abrir Caixa teste" }));
  expect(banner().getByRole("button", back).textContent?.trim()).toBe("Voltar");
});

it("DEC374 transporta o pedido autorizado do aviso ao contexto da Central", () => {
  render(<App />);
  fireEvent.click(
    screen.getByRole("button", { name: "Abrir pedido do aviso teste" }),
  );
  expect(
    screen.getByText(
      'Pedido direto · {"kind":"presencial","pedidoId":"pedido374"}',
    ),
  ).toBeTruthy();
  expect(
    screen.getByText("Assunto teste · fulfillment:374 · matriz"),
  ).toBeTruthy();
});

describe("DEC-350 — aviso de cancelamento entre telas internas", () => {
  it("DEC351 solicitante acessa sua fila própria pela principal", () => {
    state.operator = { ...state.operator!, role: "atendente" };
    render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Minhas solicitações teste" }),
    );
    expect(
      screen.getByText("Assunto teste · cancellation-mine · matriz"),
    ).toBeTruthy();
  });
  it("devolve o foco ao editor quando a ação que abriu a Central desaparece", async () => {
    function Editor({ actionAvailable }: { actionAvailable: boolean }) {
      const [open, setOpen] = useState(false);
      return (
        <>
          <div role="dialog" aria-label="Editor teste">
            <input aria-label="Observação do editor teste" defaultValue="Manter esta observação" />
            {actionAvailable && (
              <button onClick={() => setOpen(true)}>Abrir Central do editor</button>
            )}
          </div>
          {open && (
            <AdministrativeLayer busy={false} onClose={() => setOpen(false)}>
              <button onClick={() => setOpen(false)}>Fechar Central teste</button>
            </AdministrativeLayer>
          )}
        </>
      );
    }
    const rendered = render(<Editor actionAvailable />);
    const origin = screen.getByRole("button", { name: "Abrir Central do editor" });
    origin.focus();
    fireEvent.click(origin);
    rendered.rerender(<Editor actionAvailable={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Fechar Central teste" }));
    const draft = screen.getByDisplayValue("Manter esta observação");
    await waitFor(() => expect(document.activeElement).toBe(draft));
  });

  it.each([false, true])(
    "conserva o rascunho no Delivery enquanto a Central está aberta, noite=%s",
    async (night) => {
      state.cancellations = { count: 2 };
      render(<div className={night ? "dark" : ""}><App /></div>);
      const urgent = await screen.findByRole("button", { name: /Urgente.*2/ });
      expect(urgent.textContent).toContain("2");
      fireEvent.click(screen.getByRole("button", { name: "Abrir Delivery teste" }));
      const draft = screen.getByRole("textbox", { name: "Rascunho do pedido teste" });
      fireEvent.change(draft, { target: { value: "Observação em edição" } });
      fireEvent.click(screen.getByRole("button", { name: "Ver assunto teste" }));
      const central = screen.getByRole("region", { name: "Central teste" });
      const layer = central.closest<HTMLElement>('[role="dialog"]');
      expect(layer?.style.getPropertyValue("--operational-notice-height")).toMatch(/^\d+px$/);
      fireEvent.click(screen.getByRole("button", { name: "Fechar Central teste" }));
      expect(screen.getByDisplayValue("Observação em edição")).toBe(draft);
      fireEvent.click(screen.getByRole("button", { name: "Voltar teste" }));
      expect(await screen.findByRole("button", { name: /Urgente.*2/ })).toBeTruthy();
    },
  );

  it("DEC629 a decisão atualiza o contador sem fechar Pendências", async () => {
    state.cancellations={count:1};const rendered=render(<App/>);
    fireEvent.click(await screen.findByRole('button',{name:/Urgente.*1/}));
    expect(screen.getByRole('dialog',{name:'Pendências'})).toBeTruthy();
    state.cancellations={count:0};rendered.rerender(<App/>);
    expect(screen.getByRole('dialog',{name:'Pendências'})).toBeTruthy();
    expect(screen.getByRole('status',{name:'0 pendências em aberto'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button',{name:'Voltar ao painel'}));
    await waitFor(()=>expect(screen.queryByRole('dialog',{name:'Pendências'})).toBeNull());
    expect(screen.getByRole('button',{name:'Urgente'})).toBeTruthy();
  });
  it("não revela a faixa no cardápio público, mesmo com operador autenticado", () => {
    state.cancellations = { count: 5 };
    window.history.replaceState(null, "", "/cardapio");
    render(<App />);
    expect(screen.getByText("Cardápio público teste")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
  });
});
describe("DEC-CATALOGO-250: navegação interna e catálogo público", () => {
  it("DEC-379: sem faixa agregada e Ver assunto conserva pedido e rascunho na tela interna", () => {
    render(<App />);
    expect(screen.queryByText("2 assuntos aguardam sua atenção")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Delivery teste" }),
    );
    expect(screen.queryByText("2 assuntos aguardam sua atenção")).toBeNull();
    const draft = screen.getByRole("textbox", {
      name: "Rascunho do pedido teste",
    });
    fireEvent.change(draft, { target: { value: "Sem cebola" } });
    fireEvent.click(screen.getByRole("button", { name: "Ver assunto teste" }));
    expect(
      screen.getByText("Assunto teste · message:outside · matriz"),
    ).toBeTruthy();
    expect(screen.getByDisplayValue("Sem cebola")).toBe(draft);
    const contextualLayer = screen
      .getByRole("region", { name: "Central teste" })
      .closest<HTMLElement>('[role="dialog"]')!;
    expect(contextualLayer.getAttribute("data-administrative-contextual")).toBe(
      "true",
    );
    expect(contextualLayer.className).toContain("bg-transparent");
    expect(contextualLayer.className).not.toContain("bg-background");
    expect(
      screen
        .getByRole("region", { name: "Central teste" })
        .getAttribute("data-return-to-origin"),
    ).toBe("true");
    expect(draft.closest("[inert]")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Fechar Central teste" }),
    );
    expect(screen.getByDisplayValue("Sem cebola")).toBe(draft);
    expect(draft.closest("[inert]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voltar teste" }));
    expect(screen.queryByText("2 assuntos aguardam sua atenção")).toBeNull();
  });
  it("DEC608 abre Minhas entregas diretamente e desmonta a visão ao trocar para a gerência", () => {
    state.operator = { ...state.operator!, role: "delivery" };
    const { rerender } = render(<App />);
    expect(screen.getByText("Minhas entregas teste")).toBeTruthy();
    expect(screen.queryByText("Recepção teste")).toBeNull();
    expect(screen.queryByText("Delivery legado teste")).toBeNull();
    state.credential = "c".repeat(64);
    state.operator = { ...state.operator, role: "gerente" };
    rerender(<App />);
    expect(screen.getByText("Painel teste")).toBeTruthy();
    expect(screen.queryByText("Minhas entregas teste")).toBeNull();
  });
  it.each(["gerente", "atendente"])(
    "Cardápio de %s oferece retorno sem encerrar a sessão",
    (role) => {
      state.operator = { ...state.operator!, role };
      window.history.replaceState(null, "", "/cardapio");
      render(<App />);
      fireEvent.click(
        screen.getByRole("button", { name: "Voltar ao sistema" }),
      );
      expect(screen.getByText("Painel teste")).toBeTruthy();
      expect(state.operator?.role).toBe(role);
    },
  );
  it.each(["caixa", "producao", "delivery"])(
    "não oferece retorno de equipe elegível para %s",
    (role) => {
      state.operator = { ...state.operator!, role };
      window.history.replaceState(null, "", "/cardapio");
      render(<App />);
      expect(
        screen.queryByRole("button", { name: "Voltar ao sistema" }),
      ).toBeNull();
    },
  );
  it("Cardápio público sem sessão e sessão não validada não exibem retorno", () => {
    window.history.replaceState(null, "", "/cardapio");
    state.ready = false;
    const { rerender } = render(<App />);
    expect(
      screen.queryByRole("button", { name: "Voltar ao sistema" }),
    ).toBeNull();
    state.ready = true;
    state.operator = null;
    rerender(<App />);
    expect(screen.getByText("Cardápio público teste")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Voltar ao sistema" }),
    ).toBeNull();
  });
  it("Estoque abre preços com volta contextual e conserva a seleção enviada ao PDV", () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Estoque teste" }),
    );
    expect(screen.getByText("Estoque teste")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Lista de preços do Estoque teste" }),
    );
    expect(screen.getByText("Preços teste")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar ao Estoque" }));
    expect(screen.getByText("Estoque teste")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar Estoque teste" }),
    );
    expect(screen.getByText("Painel teste")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Estoque teste" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Lista de preços do Estoque teste" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Escolher Grande teste" }),
    );
    expect(screen.getByText("Venda teste · Pizza teste · large")).toBeTruthy();
  });
  it("troca de sessão limpa o caminho Estoque sem herdar o menu anterior", () => {
    const { rerender } = render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Estoque teste" }),
    );
    state.credential = "b".repeat(64);
    rerender(<App />);
    expect(screen.getByText("Painel teste")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Lista de preços teste" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar preços teste" }),
    );
    expect(screen.getByText("Painel teste")).toBeTruthy();
  });
  it.each([
    ["Presencial", "balcao"],
    ["Mesas", "mesa"],
  ])("%s abre consulta e volta ao painel", (label, initialView) => {
    render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: `Abrir ${label} teste` }),
    );
    expect(screen.getByText(`Presencial teste · ${initialView}`)).toBeTruthy();
    expect(screen.queryByText(/Venda teste/)).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar Presencial teste" }),
    );
    expect(screen.getByText("Painel teste")).toBeTruthy();
  });
  it("Presencial encaminha explicitamente à Venda existente e troca de sessão desmonta a consulta", () => {
    const { rerender } = render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Presencial teste" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Venda existente teste" }),
    );
    expect(screen.getByText(/Venda teste/)).toBeTruthy();
    state.credential = "b".repeat(64);
    rerender(<App />);
    expect(screen.getByText("Painel teste")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Abrir Mesas teste" }));
    state.credential = "c".repeat(64);
    rerender(<App />);
    expect(screen.queryByText(/Presencial teste ·/)).toBeNull();
  });
  it("Lista de preços encaminha a escolha para Venda e troca de credencial limpa essa seleção", () => {
    const { rerender } = render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Lista de preços teste" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Escolher Grande teste" }),
    );
    expect(screen.getByText("Venda teste · Pizza teste · large")).toBeTruthy();
    state.credential = "b".repeat(64);
    rerender(<App />);
    expect(screen.getByText("Painel teste")).toBeTruthy();
    expect(screen.queryByText("Venda teste · Pizza teste · large")).toBeNull();
  });
  it.each([
    ["gerente", ["filial-1"]],
    ["caixa", ["matriz"]],
  ] as const)(
    "Delivery de %s conserva a operação legada quando não pode receber solicitações",
    (role, units) => {
      state.operator = { ...state.operator!, role, units: [...units] };
      render(<App />);
      fireEvent.click(
        screen.getByRole("button", { name: "Abrir Delivery teste" }),
      );
      expect(screen.getByText("Delivery legado teste")).toBeTruthy();
      expect(screen.queryByText("Recepção teste")).toBeNull();
    },
  );
  it("Catálogo abre a recepção, volta ao painel e preserva Atendimento legado", () => {
    render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Delivery teste" }),
    );
    expect(screen.getByText("Recepção teste")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voltar teste" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Atendimento teste" }),
    );
    expect(screen.getByText("Atendimento legado teste")).toBeTruthy();
  });
  it.each(["/cardapio", "/catalogo"])(
    "%s continua sendo a visão pública",
    (route) => {
      window.history.replaceState(null, "", route);
      render(<App />);
      expect(screen.getByText("Cardápio público teste")).toBeTruthy();
      expect(screen.queryByText("Recepção teste")).toBeNull();
    },
  );
  it("troca de sessão volta ao painel em vez de herdar recepção selecionada", () => {
    const { rerender } = render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Delivery teste" }),
    );
    state.credential = "b".repeat(64);
    rerender(<App />);
    expect(screen.getByText("Painel teste")).toBeTruthy();
    expect(screen.queryByText("Recepção teste")).toBeNull();
  });
  it("sessão encerrada retorna ao login", () => {
    const { rerender } = render(<App />);
    fireEvent.click(
      screen.getByRole("button", { name: "Abrir Delivery teste" }),
    );
    state.operator = null;
    rerender(<App />);
    expect(screen.getByText("Login teste")).toBeTruthy();
  });
});
