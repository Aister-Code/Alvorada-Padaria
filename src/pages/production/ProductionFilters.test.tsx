// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  ProductionFilters,
  type ProductionFilterValue,
} from "./ProductionFilters";
afterEach(cleanup);
describe("DEC-CATALOGO-363 — filtros compactos da produção", () => {
  it("combina filtros, mostra somente postos autorizados e permite limpar sem gravar", () => {
    const changed = vi.fn();
    function View() {
      const [value, setValue] = useState<ProductionFilterValue>({
        station: "all",
        origin: "all",
        state: "all",
      });
      return (
        <ProductionFilters
          value={value}
          stations={["montador", "pizzas", "separacao"]}
          onChange={(next) => {
            setValue(next);
            changed(next);
          }}
        />
      );
    }
    render(<View />);
    fireEvent.click(screen.getByRole("button", { name: "Filtrar produção" }));
    expect(
      screen.getByRole("option", { name: "Todos os postos" }),
    ).toBeTruthy();
    expect(screen.queryByRole("option", { name: "Tradicionais" })).toBeNull();
    expect(screen.queryByRole("option", { name: "Separação" })).toBeNull();
    fireEvent.change(
      screen.getByRole("combobox", { name: "Posto de produção" }),
      { target: { value: "pizzas" } },
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: "Origem do pedido" }),
      { target: { value: "table" } },
    );
    fireEvent.change(
      screen.getByRole("combobox", { name: "Situação do preparo" }),
      { target: { value: "in_progress" } },
    );
    expect(changed).toHaveBeenLastCalledWith({
      station: "pizzas",
      origin: "table",
      state: "in_progress",
    });
    expect(
      screen.getByRole("button", {
        name: "Filtrar produção · 3 filtros ativos",
      }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Limpar filtros" }));
    expect(changed).toHaveBeenLastCalledWith({
      station: "all",
      origin: "all",
      state: "all",
    });
    fireEvent.click(screen.getByRole("button", { name: "Ver produção" }));
    expect(screen.queryByRole("combobox")).toBeNull();
  });
  it("fechar não modifica filtros e desabilita abertura durante uma ação", () => {
    const onChange = vi.fn(),
      value = { station: "pizzas", origin: "all", state: "pending" } as const;
    const view = render(
      <ProductionFilters
        value={value}
        stations={["pizzas"]}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /Filtrar produção/ }));
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    expect(onChange).not.toHaveBeenCalled();
    view.rerender(
      <ProductionFilters
        value={value}
        stations={["pizzas"]}
        onChange={onChange}
        disabled
      />,
    );
    expect(
      screen
        .getByRole("button", { name: /Filtrar produção/ })
        .hasAttribute("disabled"),
    ).toBe(true);
  });
});
