// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { OrderAttendant } from "./OrderAttendant";
import {
  orderAttendantColor,
  orderAttendantPalette,
} from "./orderAttendantColor";
afterEach(cleanup);
it("DEC530 inline mantém ID e nome completo acessível ao lado do horário", () => {
  const ui = render(
    <OrderAttendant inline attendant={{ id: "001", name: "Ruth Oliveira" }} />,
  );
  const row = screen.getByLabelText("Atendente: 001 | Ruth Oliveira");
  expect(row.getAttribute("title")).toBe("001 | Ruth Oliveira");
  expect(row.hasAttribute("data-order-card-attendant-inline")).toBe(true);
  expect(
    ui.container.querySelector("[data-order-attendant-name]")?.className,
  ).toContain("truncate");
});

it("mantém ID neutro antes do nome e a mesma cor ao expandir ou trocar a ordem da lista", () => {
  const attendant = { id: "002", name: "Ruth Oliveira" };
  const ui = render(<OrderAttendant attendant={attendant} compact />);
  const row = screen.getByLabelText("Atendente: 002 | Ruth Oliveira");
  expect(row.textContent).toBe("002Ruth Oliveira");
  const name = row.querySelector<HTMLElement>("[data-order-attendant-name]")!;
  const color = name.style.getPropertyValue("--order-attendant-day");
  expect(
    row.querySelector("[data-order-attendant-id]")?.getAttribute("style"),
  ).toBeNull();
  ui.rerender(
    <>
      <OrderAttendant attendant={{ id: "003", name: "Outra pessoa" }} compact />
      <OrderAttendant attendant={attendant} />
    </>,
  );
  expect(
    screen
      .getByLabelText("Atendente: 002 | Ruth Oliveira")
      .querySelector<HTMLElement>("[data-order-attendant-name]")!
      .style.getPropertyValue("--order-attendant-day"),
  ).toBe(color);
  expect(orderAttendantColor("002")).not.toEqual(orderAttendantColor("003"));
});

it("não inventa ID para registro antigo e só usa origem quando não há atendente", () => {
  const ui = render(
    <OrderAttendant attendant={{ name: "Nome registrado" }} catalogOrigin />,
  );
  expect(screen.getByText("Nome registrado")).toBeTruthy();
  expect(ui.container.querySelector("[data-order-attendant-id]")).toBeNull();
  expect(screen.queryByText("Origem: Catálogo")).toBeNull();
  ui.rerender(<OrderAttendant catalogOrigin />);
  expect(screen.getByText("Origem: Catálogo")).toBeTruthy();
  ui.rerender(<OrderAttendant />);
  expect(ui.container.textContent).toBe("");
});

it("todos os tons mantêm contraste para o texto pequeno nos fundos dia e noite", () => {
  const luminance = (hex: string) => {
    const c = hex
      .slice(1)
      .match(/../g)!
      .map((n) => parseInt(n, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  };
  const contrast = (a: string, b: string) =>
    (Math.max(luminance(a), luminance(b)) + 0.05) /
    (Math.min(luminance(a), luminance(b)) + 0.05);
  for (const color of orderAttendantPalette) {
    expect(contrast(color.light, "#ffffff")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color.dark, "#222925")).toBeGreaterThanOrEqual(4.5);
    expect(contrast(color.dark, "#1a211c")).toBeGreaterThanOrEqual(4.5);
  }
});
