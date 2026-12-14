// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OperationalStageFooter } from "./OperationalStageFooter";
const options = [
  { value: "received", label: "Recebidos", count: 0 },
  { value: "preparing", label: "Em preparo", count: 4 },
  { value: "ready", label: "Prontos", count: 2 },
  { value: "completed", label: "Concluídos", count: null },
];
afterEach(cleanup);
describe("DEC373: navegação entre filas permitidas", () => {
  it.each([false, true])(
    "oferece somente vizinhos e navega sem confirmar qualquer operação, noite=%s",
    (night) => {
      const choose = vi.fn();
      const view = render(
        <div className={night ? "dark" : undefined}>
          <OperationalStageFooter
            value="preparing"
            options={options}
            onChange={choose}
          />
        </div>,
      );
      const nav = within(
        screen.getByRole("navigation", { name: "Navegar entre etapas" }),
      );
      expect(nav.getAllByRole("button")).toHaveLength(2);
      fireEvent.click(nav.getByRole("button", { name: "Ir para Recebidos" }));
      expect(choose).toHaveBeenCalledExactlyOnceWith("received");
      expect(nav.getByRole("button", { name: "Ir para Prontos" })).toBeTruthy();
      view.rerender(
        <OperationalStageFooter
          value="ready"
          options={options}
          onChange={choose}
        />,
      );
      expect(
        screen.queryByRole("button", { name: "Ir para Recebidos" }),
      ).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Ir para Concluídos" }),
      );
      expect(choose).toHaveBeenLastCalledWith("completed");
    },
  );
  it("não inventa vizinhos nos extremos ou contagens desconhecidas", () => {
    const view = render(
      <OperationalStageFooter
        value="received"
        options={options}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    view.rerender(
      <OperationalStageFooter
        value="completed"
        options={options}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Ir para Prontos" }).textContent,
    ).toContain("2");
    view.rerender(
      <OperationalStageFooter
        value="ready"
        options={options}
        onChange={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Ir para Concluídos" }).textContent,
    ).not.toMatch(/0|undefined|null/);
  });
  it.each(["all", "history", "unavailable"])(
    "não oferece sequência fabricada para %s",
    (value) => {
      render(
        <OperationalStageFooter
          value={value}
          options={options}
          onChange={vi.fn()}
        />,
      );
      expect(screen.queryByRole("navigation")).toBeNull();
    },
  );
  it("não acrescenta filas ausentes da lista autorizada", () => {
    render(
      <OperationalStageFooter
        value="preparing"
        options={options.slice(0, 2)}
        onChange={vi.fn()}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Ir para Prontos" }),
    ).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Ir para Recebidos" })
        .hasAttribute("disabled"),
    ).toBe(false);
  });
});
