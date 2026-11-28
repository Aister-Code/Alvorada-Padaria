// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Home } from "lucide-react";
import OperationalDock, { type OperationalAction } from "./OperationalDock";
afterEach(cleanup);
const actions: OperationalAction[] = [
  "Pedidos",
  "PDV",
  "Caixa",
  "Agenda",
  "Estoque",
  "Clientes",
  "Gestão",
].map((label) => ({
  label,
  icon: Home,
  active: label === "Pedidos",
  badge: { count: 99, priority: "critical" },
  counter:
    label === "Pedidos"
      ? { count: 11, newCount: 2, description: "pedidos" }
      : label === "Agenda"
        ? { count: 5, newCount: 1, description: "compromissos em aberto" }
        : undefined,
}));
describe("DEC432: módulos gerais e contadores elegíveis", () => {
  it("ordena os sete módulos e retira acessos secundários do rodapé", () => {
    render(<OperationalDock primaryActions={actions} />);
    const nav = screen.getByRole("navigation", { name: "Módulos gerais" });
    expect(
      within(nav)
        .getAllByRole("button")
        .map((x) => x.getAttribute("aria-label")),
    ).toEqual(actions.map((x) => x.label));
    expect(screen.queryByRole("button", { name: /Expandir menu/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Produção" })).toBeNull();
    expect(nav.querySelector(".overflow-x-auto")).toBeTruthy();
  });
  it("separa total de novidades em Pedidos e Agenda sem número nos demais", () => {
    render(<OperationalDock primaryActions={actions} />);
    const orders = screen.getByRole("button", { name: "Pedidos" });
    expect(orders.textContent).toContain("11");
    expect(orders.textContent).toContain("+2");
    expect(
      document.getElementById(orders.getAttribute("aria-describedby")!)
        ?.textContent,
    ).toContain("11 pedidos; 2 novidades");
    expect(
      screen.getByRole("button", { name: "Agenda" }).textContent,
    ).toContain("+1");
    for (const label of ["PDV", "Caixa", "Estoque", "Clientes", "Gestão"])
      expect(screen.getByRole("button", { name: label }).textContent).toBe(
        label,
      );
    expect(orders.querySelector(".motion-safe\\:animate-pulse")).toBeTruthy();
  });
  it("preserva o total depois de abrir, admite zero e não inventa quantidade desconhecida", () => {
    const click = vi.fn();
    const view = render(
      <OperationalDock
        primaryActions={[
          {
            label: "Pedidos",
            icon: Home,
            onClick: click,
            counter: { count: 0, newCount: 0, description: "pedidos" },
          },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pedidos" }));
    expect(click).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "Pedidos" }).textContent,
    ).toContain("0");
    view.rerender(
      <OperationalDock
        primaryActions={[
          {
            label: "Pedidos",
            icon: Home,
            counter: { count: undefined, newCount: 0, description: "pedidos" },
          },
        ]}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Pedidos" }).textContent,
    ).toContain("—");
    expect(screen.getByText("Contagem indisponível")).toBeTruthy();
  });
  it("sinaliza limite como estimativa inferior e preserva navegação ativa", () => {
    render(
      <OperationalDock
        primaryActions={[
          {
            ...actions[0],
            counter: {
              count: 500,
              newCount: 0,
              limited: true,
              description: "pedidos",
            },
          },
        ]}
      />,
    );
    expect(
      screen
        .getByRole("button", { name: "Pedidos" })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(
      screen.getByRole("button", { name: "Pedidos" }).textContent,
    ).toContain("500+");
    expect(screen.getByText("500 ou mais pedidos")).toBeTruthy();
  });
});
