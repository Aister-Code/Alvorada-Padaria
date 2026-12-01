// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
import { OperatorContext } from "@/auth/sessionCredential";
import DashboardHeader from "./DashboardHeader";
vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }),
}));
vi.mock("./StaffActions", () => ({
  StaffActions: ({ catalogOnly }: { catalogOnly?: boolean }) => (
    <button
      aria-label={catalogOnly ? "Compartilhar cardápio" : "Funções disponíveis"}
    >
      Cardápio
    </button>
  ),
}));
const read = vi.hoisted(() => vi.fn());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  read.mockReset();
});
vi.mock("convex/react", () => ({ useQuery: read }));

const props = {
  operatorName: "Ruth",
  role: "gerente",
  unit: "matriz",
  interfaceScale: "normal" as const,
  onInterfaceScaleChange: vi.fn(),
  onLogout: vi.fn(),
  onOpenAttention: vi.fn(),
};

it.each(["proprietaria", "gerente", "caixa", "delivery"])(
  "DEC-ERP-704 concentra as preferências no menu do Início móvel para %s",
  role => {
    render(<DashboardHeader {...props} role={role} inlineWorkspace />);
    fireEvent.click(screen.getByRole("button", { name: "Opções de Ruth" }));
    expect(screen.queryByRole("button", { name: "Alertas de autorização" })).toBeNull();
    expect(screen.queryByText("Aparência")).toBeNull();
    expect(screen.getByRole("button", { name: "Sair" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("heading", { name: "Menu · Início" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Alertas de autorização" })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Aparência e zoom" }));
    expect(screen.getByRole("button", { name: "Zoom da tela" })).toBeTruthy();
  },
);

it("DEC-ERP-704 conserva o menu Geral no Início móvel com acesso a uma única rotina", () => {
  vi.stubGlobal("innerWidth", 360);
  render(<DashboardHeader {...props} role="caixa" />);
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  expect(screen.getByRole("heading", { name: "Menu · Início" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Aparência e zoom" })).toBeTruthy();
});

it("DEC676 exibe o titular dentro da identidade e consulta só o Caixa autorizado da Matriz", () => {
  read.mockImplementation((ref, args) =>
    args !== "skip" && getFunctionName(ref) === "operations/cashShift:headerShiftOwner" ? "Lúcia" : undefined);
  function header(role: string, unit = "matriz") {
    return (
      <OperatorContext.Provider value={{
        operator: { operatorId: "008", name: "Caixa 01", role, units: [unit] },
        ready: true, credential: "session", login: vi.fn(), logout: vi.fn(),
      }}>
        <DashboardHeader {...props} operatorName="Caixa 01" role={role} unit={unit} />
      </OperatorContext.Provider>
    );
  }
  const current = render(header("caixa"));
  const identity = within(screen.getByRole("button", { name: "Opções de Caixa 01" }));
  expect(identity.getByText("Caixa 01")).toBeTruthy();
  expect(identity.getByText("Turno com Lúcia").parentElement?.title).toBe("Matriz · Turno com Lúcia");
  expect(read.mock.calls.some(([ref, args]) => getFunctionName(ref) === "operations/cashShift:headerShiftOwner" &&
    args?.unit === "matriz" && args?.credential === "session")).toBe(true);

  read.mockClear();
  current.rerender(header("estoque"));
  expect(screen.queryByText("Turno com Lúcia")).toBeNull();
  expect(read.mock.calls.some(([ref]) => getFunctionName(ref) === "operations/cashShift:headerShiftOwner")).toBe(false);
  current.rerender(header("caixa", "filial"));
  expect(screen.queryByText("Turno com Lúcia")).toBeNull();
});

it("DEC578 oferece Busca geral entre Catálogo e Menu para a unidade autorizada", () => {
  render(
    <OperatorContext.Provider
      value={{
        operator: {
          operatorId: "1",
          name: "Ruth",
          role: "gerente",
          units: ["matriz"],
        },
        ready: true,
        credential: "teste",
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <OperationalNavigationContext.Provider
        value={{ page: "dashboard", navigate: vi.fn() }}
      >
        <DashboardHeader {...props} />
      </OperationalNavigationContext.Provider>
    </OperatorContext.Provider>,
  );

  const header = within(screen.getByRole("banner"));
  expect(
    header
      .getAllByRole("button")
      .map((button) => button.getAttribute("aria-label")),
  ).toEqual(["Opções de Ruth", "Compartilhar cardápio", "Busca geral", "Menu"]);
  const search = header.getByRole("button", { name: "Busca geral" });
  expect(search.textContent).toBe("");
  fireEvent.click(search);
  expect(screen.getByRole("dialog", { name: "Busca geral" })).toBeTruthy();
  expect(document.activeElement).toBe(screen.getByRole("searchbox"));
});

describe("DEC432: cabeçalho reduzido e perfil separado", () => {
  it("exibe perfil, Cardápio e Menu, com autorização acessível no atendimento", () => {
    render(
      <DashboardHeader
        {...props}
        hasAttention
        attentionCount={7}
        onOpenAgenda={vi.fn()}
      />,
    );
    expect(
      within(screen.getByRole("banner"))
        .getAllByRole("button")
        .map((x) => x.getAttribute("aria-label")),
    ).toEqual(["Opções de Ruth", "Compartilhar cardápio", "Menu"]);
    expect(screen.queryByRole("button", { name: "Agenda" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Central Administrativa" }),
    ).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("Gerente · Matriz")).toBeTruthy();
  });
  it("mantém preferências e saída apenas no chevron do usuário", () => {
    const logout = vi.fn();
    render(<DashboardHeader {...props} onLogout={logout} />);
    fireEvent.click(screen.getByRole("button", { name: "Opções de Ruth" }));
    expect(screen.getByRole("button", { name: "Meu perfil" })).toBeTruthy();
    expect(screen.getByText("Aparência")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Histórico e central" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sair" }));
    expect(logout).toHaveBeenCalledOnce();
  });
  it("menu conserva histórico e ajuda sem duplicar ações pessoais", () => {
    const open = vi.fn();
    render(<DashboardHeader {...props} onOpenAttention={open} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.queryByRole("button", { name: "Meu perfil" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Sair" })).toBeNull();
    expect(screen.queryByText("Aparência")).toBeNull();
    expect(screen.getByRole("button", { name: "Ajuda" })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Histórico e central" }),
    );
    expect(open).toHaveBeenCalledOnce();
  });
  it.each([
    ["small", "0.94"],
    ["normal", "1"],
    ["large", "1.08"],
  ] as const)("preserva escala %s e marca canônica", (scale, factor) => {
    const { container } = render(
      <DashboardHeader {...props} interfaceScale={scale} />,
    );
    expect(
      (container.firstElementChild as HTMLElement).style.getPropertyValue(
        "--catalog-text-scale",
      ),
    ).toBe(factor);
    expect(screen.getByRole("img").className).toContain("w-11");
  });
  it.each([
    ["proprietaria", "Proprietária"],
    ["proprietario", "Proprietário"],
  ])("identifica %s sem repetir unidade", (role, label) => {
    render(<DashboardHeader {...props} role={role} unit="filial-1" />);
    expect(screen.getByText(`${label} · Filial`)).toBeTruthy();
    expect(screen.queryByRole("img", { name: "Unidade: Filial" })).toBeNull();
  });
});

it("DEC535 coloca os submenus só no menu do sistema e mantém perfil e ajuda", () => {
  const action = vi.fn();
  render(
    <DashboardHeader
      {...props}
      menuContent={(close) => (
        <button
          onClick={() => {
            close();
            action();
          }}
        >
          Histórico e central
        </button>
      )}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  expect(
    screen.getAllByRole("button", { name: "Histórico e central" }),
  ).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Ajuda" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Histórico e central" }));
  expect(action).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "Opções de Ruth" }));
  expect(screen.getByRole("button", { name: "Sair" })).toBeTruthy();
});
