// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import { OperationalSectionNavigation } from "./OperationalSectionNavigation";

vi.mock("./StaffActions", () => ({
  StaffActions: () => <button>Cardápio autorizado</button>,
}));
afterEach(cleanup);

it("DEC523 ordena Conversas, Catálogo, Busca e Menu e encerra antes da ação contextual", () => {
  const action = vi.fn();
  render(
    <OperatorContext.Provider
      value={{
        credential: "authorized",
        operator: {
          operatorId: "QA",
          name: "Operador",
          role: "gerente",
          units: ["matriz"],
        },
        ready: true,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <OperationalSectionNavigation
        unit="matriz"
        conversations={<button>Mensagens da etapa</button>}
        actions={
          <>
            <button>Pesquisar</button>
          </>
        }
        menuContent={(close) => (
          <button
            onClick={() => {
              close();
              action();
            }}
          >
            Novo atendimento no PDV
          </button>
        )}
      />
    </OperatorContext.Provider>,
  );
  expect(
    screen
      .getAllByRole("button")
      .map((button) => button.textContent || button.getAttribute("aria-label")),
  ).toEqual(["Mensagens da etapa", "Cardápio autorizado", "Pesquisar", "Menu"]);
  fireEvent.click(screen.getByRole("button", { name: "Menu" }));
  fireEvent.click(
    screen.getByRole("button", { name: "Novo atendimento no PDV" }),
  );
  expect(action).toHaveBeenCalledOnce();
  expect(
    screen.queryByRole("dialog", { name: "Menu de operações" }),
  ).toBeNull();
});
