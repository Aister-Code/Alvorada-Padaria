// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ManagerModuleTabs } from "./ManagerModuleTabs";
afterEach(cleanup);
it("usa faixa textual do cardápio, com seleção e navegação por teclado", () => {
  const select = vi.fn();
  render(<ManagerModuleTabs active="delivery" onSelect={select} />);
  const nav = screen.getByRole("navigation", {
    name: "Módulos do atendimento",
  });
  const buttons = within(nav).getAllByRole("button");
  expect(buttons.map((b) => b.textContent)).toEqual([
    "Delivery",
    "Mesas",
    "Balcão",
    "Mensagens",
    "Encomendas",
  ]);
  expect(nav.querySelector("svg")).toBeNull();
  buttons[0].focus();
  fireEvent.keyDown(buttons[0], { key: "End" });
  expect(document.activeElement).toBe(buttons[4]);
  fireEvent.click(buttons[4]);
  expect(select).toHaveBeenCalledWith("encomendas");
  expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
});
