// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { OperatorAppearanceProvider } from "@/components/providers/operatorAppearance";
import { OperationalPageHeader } from "./OperationalPageHeader";
import { OperationalAppearanceMenu } from "./OperationalAppearanceMenu";
import { OperatorContext } from "@/auth/sessionCredential";
const theme = vi.hoisted(() => ({ resolvedTheme: "light", setTheme: vi.fn() }));
vi.mock("next-themes", () => ({ useTheme: () => theme }));
vi.mock("@/auth/sessionCredential", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/auth/sessionCredential")>()),
  useOperatorAccess: () => ({ operator: { operatorId: "383" } }),
}));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.clearAllMocks();
});
it("DEC-ERP-727 coloca as ações do PDV entre Preferências e Conta", async () => {
  const logout = vi.fn().mockResolvedValue(undefined);
  render(
    <OperatorContext.Provider value={{
      ready: true, credential: "a".repeat(64), login: vi.fn(), logout,
      operator: { operatorId: "383", role: "caixa", name: "Caixa", units: ["matriz"] },
    }}>
      <OperationalAppearanceMenu title="Opções do PDV">
        <button>Novo pedido</button>
      </OperationalAppearanceMenu>
    </OperatorContext.Provider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(["Opções do PDV", "Preferências", "Nesta tela", "Geral", "Conta"]);
  expect(
    screen.getAllByRole("button", { name: "Alertas de autorização" }),
  ).toHaveLength(1);
  fireEvent.click(within(screen.getByRole("region", { name: "Conta" })).getByRole("button", { name: "Sair" }));
  await waitFor(() => expect(logout).toHaveBeenCalledOnce());
});
it("keeps PDV options in the canonical menu and closes after choosing an action", () => {
  const choose = vi.fn();
  render(
    <MemoryRouter>
      <OperationalAppearanceMenu title="Opções do PDV">
        <button onClick={choose}>Novo pedido</button>
      </OperationalAppearanceMenu>
    </MemoryRouter>,
  );
  expect(screen.queryByRole("button", { name: "Novo pedido" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
  fireEvent.click(screen.getByRole("button", { name: "Novo pedido" }));
  expect(choose).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: "Novo pedido" })).toBeNull();
});
it.each(["light", "dark"])(
  "DEC383: cabeçalhos elegíveis usam os controles do perfil em %s",
  (mode) => {
    theme.resolvedTheme = mode;
    const back = vi.fn();
    render(
      <MemoryRouter>
        <OperatorAppearanceProvider>
          <OperationalPageHeader
            title="Delivery"
            onBack={back}
            actions={<button>Ação existente</button>}
          />
        </OperatorAppearanceProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Aparência e zoom" }));
    fireEvent.click(within(screen.getByRole("region", { name: "Preferências" })).getByRole("button", { name: "Aparência e zoom" }));
    const selected = mode === "dark" ? "Noite" : "Claro";
    expect(
      screen
        .getByRole("button", { name: selected })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Zoom da tela" }));
    fireEvent.click(screen.getByRole("button", { name: "Zoom grande" }));
    expect(
      JSON.parse(localStorage.getItem("alvorada_operator_preferences_383")!)
        .interfaceScale,
    ).toBe("large");
    expect(screen.getByRole("button", { name: "Ação existente" })).toBeTruthy();
    expect(back).not.toHaveBeenCalled();
  },
);
