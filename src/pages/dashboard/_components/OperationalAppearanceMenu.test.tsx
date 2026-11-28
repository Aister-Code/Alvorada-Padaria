// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { OperatorAppearanceProvider } from "@/components/providers/operatorAppearance";
import { OperationalPageHeader } from "./OperationalPageHeader";
import { OperationalAppearanceMenu } from "./OperationalAppearanceMenu";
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
it("DEC571 coloca as ações do PDV antes das opções gerais e das preferências", () => {
  render(
    <OperationalAppearanceMenu title="Opções do PDV">
      <button>Novo pedido</button>
    </OperationalAppearanceMenu>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
  expect(
    screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
  ).toEqual(["Opções do PDV", "Nesta tela", "Geral", "Preferências"]);
  expect(
    screen.getAllByRole("button", { name: "Alertas de autorização" }),
  ).toHaveLength(1);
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
