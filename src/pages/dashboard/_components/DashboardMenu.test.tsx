// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardMenu from "./DashboardMenu";
import { buildOperationalHealthInventory } from "../_lib/operationalHealth";
const theme = vi.hoisted(() => ({ resolvedTheme: "light", setTheme: vi.fn() }));
vi.mock("next-themes", () => ({ useTheme: () => theme }));
beforeEach(() => {
  vi.clearAllMocks();
  theme.resolvedTheme = "light";
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const callbacks = () => ({
  onHelp: vi.fn(),
  onLogout: vi.fn(),
  onFutureAction: vi.fn(),
});
async function openMenu() {
  await userEvent.click(screen.getByRole("button", { name: "Menu" }));
}
describe("Menu operacional canônico", () => {
  it("DEC-ERP-700 deixa Conta e Sair depois de todas as preferências no Início", async () => {
    const props = callbacks();
    render(<DashboardMenu {...props} variant="system" menuTitle="Início" preferencesOnly />);
    await openMenu();
    const preferences = screen.getByRole("region", { name: "Preferências" });
    const account = screen.getByRole("region", { name: "Conta" });
    const logout = screen.getByRole("button", { name: "Sair" });
    expect(preferences.compareDocumentPosition(account) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(account.contains(logout)).toBe(true);
    await userEvent.click(logout);
    expect(props.onLogout).toHaveBeenCalledOnce();
  });
  it("DEC383: saúde abre recolhida, fica aberta durante a leitura e recolhe ao reabrir o menu", () => {
    vi.useFakeTimers();
    const items = buildOperationalHealthInventory({ role: "gerente" });
    render(<DashboardMenu {...callbacks()} healthItems={items} />);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const health = screen.getByRole("button", { name: /Saúde do sistema/ });
    expect(health.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(health);
    expect(health.getAttribute("aria-expanded")).toBe("true");
    act(() => {
      vi.advanceTimersByTime(10000);
    });
    expect(health.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(
      screen
        .getByRole("button", { name: /Saúde do sistema/ })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });
  it("DEC-CATALOGO-332: X fecha o menu e devolve o foco sem executar outra ação", async () => {
    const props = callbacks();
    render(<DashboardMenu {...props} />);
    const trigger = screen.getByRole("button", { name: "Menu" });
    trigger.focus();
    await openMenu();
    const close = screen.getByRole("button", { name: "Fechar painel" });
    expect(close.closest(".sticky")?.className).toContain("top-0");
    const profile = screen.getByRole("button", { name: "Meu perfil" });
    const reservedProfileSpace = profile.parentElement!;
    // The canonical full-width button must fit the remaining header space,
    // rather than claim the whole row and push the close target offscreen.
    expect(reservedProfileSpace.classList.contains("min-w-0")).toBe(true);
    expect(reservedProfileSpace.classList.contains("flex-1")).toBe(true);
    expect(reservedProfileSpace.parentElement).toBe(close.closest(".sticky"));
    await userEvent.click(close);
    await waitFor(() => expect(screen.queryByText("Aparência")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    expect(props.onHelp).not.toHaveBeenCalled();
    expect(props.onLogout).not.toHaveBeenCalled();
    expect(props.onFutureAction).not.toHaveBeenCalled();
    expect(theme.setTheme).not.toHaveBeenCalled();
  });
  it.each([
    ["light", "Claro", "Noite", "dark"],
    ["dark", "Noite", "Claro", "light"],
  ])(
    "apresenta modo %s dentro do menu",
    async (mode, selected, alternative, value) => {
      theme.resolvedTheme = mode;
      render(<DashboardMenu {...callbacks()} />);
      expect(screen.queryByText("Aparência")).toBeNull();
      await openMenu();
      await userEvent.click(screen.getByRole("button", { name: "Aparência e zoom" }));
      expect(
        screen
          .getByRole("button", { name: selected })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      await userEvent.click(screen.getByRole("button", { name: alternative }));
      expect(theme.setTheme).toHaveBeenCalledWith(value);
    },
  );
  it.each([
    ["Zoom pequeno", "small"],
    ["Zoom normal", "normal"],
    ["Zoom grande", "large"],
  ])("preserva o valor operacional de %s", async (label, value) => {
    const onInterfaceScaleChange = vi.fn();
    render(
      <DashboardMenu
        {...callbacks()}
        interfaceScale="normal"
        onInterfaceScaleChange={onInterfaceScaleChange}
      />,
    );
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Aparência e zoom" }));
    await userEvent.click(screen.getByRole("button", { name: "Zoom da tela" }));
    await userEvent.click(screen.getByRole("button", { name: label }));
    expect(onInterfaceScaleChange).toHaveBeenCalledWith(value);
  });
  it("mantém os modos disponíveis e chama a seleção uma vez", async () => {
    const onOperationalModeChange = vi.fn();
    render(
      <DashboardMenu
        {...callbacks()}
        availableOperationalModes={["Balcão", "Mesas"]}
        currentOperationalMode="Balcão"
        onOperationalModeChange={onOperationalModeChange}
      />,
    );
    await openMenu();
    await userEvent.click(
      screen.getByRole("button", { name: "Trocar modo operacional" }),
    );
    expect(
      screen
        .getByRole("button", { name: "Balcão" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Mesas" }));
    expect(onOperationalModeChange).toHaveBeenCalledExactlyOnceWith("Mesas");
    await waitFor(() => expect(screen.queryByText("Aparência")).toBeNull());
  });
  it.each(["Meu perfil", "Trocar unidade", "Configurações"])(
    "preserva a ação futura %s",
    async (label) => {
      const props = callbacks();
      render(<DashboardMenu {...props} />);
      await openMenu();
      await userEvent.click(screen.getByRole("button", { name: label }));
      expect(props.onFutureAction).toHaveBeenCalledExactlyOnceWith(label);
      expect(props.onLogout).not.toHaveBeenCalled();
    },
  );
  it("deduplica Ajuda contextual e conserva seu callback", async () => {
    const props = callbacks();
    render(<DashboardMenu {...props} contextualItems={["Ajuda", "Agenda"]} />);
    await openMenu();
    expect(screen.getAllByRole("button", { name: "Ajuda" })).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Ajuda" }));
    expect(props.onHelp).toHaveBeenCalledOnce();
    expect(props.onFutureAction).not.toHaveBeenCalled();
  });
  it("Sair conserva o callback de sessão", async () => {
    const props = callbacks();
    render(<DashboardMenu {...props} />);
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Sair" }));
    expect(props.onLogout).toHaveBeenCalledOnce();
  });
  it("Escape recolhe e devolve o foco ao menu", async () => {
    render(<DashboardMenu {...callbacks()} />);
    await openMenu();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: "Menu" }),
      ),
    );
    expect(screen.queryByText("Aparência")).toBeNull();
  });
  it("clique fora recolhe o painel", async () => {
    render(
      <>
        <button>Fora</button>
        <DashboardMenu {...callbacks()} />
      </>,
    );
    await openMenu();
    await userEvent.click(screen.getByRole("button", { name: "Fora" }));
    await waitFor(() => expect(screen.queryByText("Aparência")).toBeNull());
  });
  it("DEC-ERP-727 mantém rotinas entre Preferências e Conta e mostra um único controle de alertas", async () => {
    render(
      <DashboardMenu
        {...callbacks()}
        variant="system"
        menuTitle="Delivery"
        menuContext="Entrega"
        contextualContent={() => <button>Ação da fila</button>}
        relatedContent={() => <button>Ação relacionada</button>}
      />,
    );
    await openMenu();
    const headings = screen
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    expect(headings).toEqual([
      "Menu · Delivery",
      "Preferências",
      "Nesta tela",
      "Rotinas relacionadas",
      "Geral",
      "Conta",
    ]);
    expect(screen.getByText("Entrega")).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Alertas de autorização" }),
    ).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Ação da fila" })).toBeTruthy();
  });
});
