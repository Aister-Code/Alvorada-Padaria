// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OperatorContext } from "@/auth/sessionCredential";
import EstoquePage from "./page";

afterEach(cleanup);
function view({
  role = "gerente",
  credential = "a".repeat(64) as string | null,
  ready = true,
  units = ["matriz"],
  back = vi.fn(),
  prices = vi.fn(),
} = {}) {
  return (
    <OperatorContext.Provider
      value={{
        ready,
        credential,
        operator: { operatorId: "TEST", name: "Teste", role, units },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <EstoquePage onBack={back} onOpenPrices={prices} />
    </OperatorContext.Provider>
  );
}
describe("DEC-CATALOGO-255: menu Estoque", () => {
  it.each(["gerente", "atendente", "caixa", "estoque"])(
    "%s conserva consulta de preços, sem abrir PDV automaticamente",
    (role) => {
      const back = vi.fn(),
        prices = vi.fn();
      render(view({ role, back, prices }));
      expect(screen.getByRole("heading", { name: "Estoque" })).toBeTruthy();
      expect(prices).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Lista de preços" }));
      expect(prices).toHaveBeenCalledOnce();
      fireEvent.click(
        screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
      );
      expect(back).toHaveBeenCalledOnce();
    },
  );
  it.each([
    { role: "producao" },
    { credential: null },
    { units: [] },
  ])("não amplia permissões da Lista de preços: %j", (access) => {
    render(view(access));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Lista de preços" }),
    ).toBeNull();
  });
  it("aguarda a sessão antes de mostrar ações", () => {
    render(view({ ready: false }));
    expect(screen.getByRole("status").textContent).toBe("Carregando...");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
