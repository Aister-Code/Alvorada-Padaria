// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { OperationalSingleLineName } from "./OperationalSingleLineName";

vi.mock("../../dashboard/_components/OperationalDialog", () => ({
  OperationalDialog: ({
    open,
    title,
    onClose,
    children,
  }: {
    open: boolean;
    title: string;
    onClose: () => void;
    children: ReactNode;
  }) =>
    open ? (
      <section role="dialog" aria-label={title}>
        <button onClick={onClose}>Fechar</button>
        {children}
      </section>
    ) : null,
}));
let available = 250,
  natural = 180;
const observers: (() => void)[] = [];
beforeEach(() => {
  available = 250;
  natural = 180;
  observers.length = 0;
  const originalRect = HTMLElement.prototype.getBoundingClientRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const width = this.hasAttribute("data-order-name-measure")
        ? natural
        : this.hasAttribute("data-order-customer-name")
          ? available
          : null;
      return width === null
        ? originalRect.call(this)
        : {
            x: 0,
            y: 0,
            top: 0,
            bottom: 24,
            left: 0,
            right: width,
            width,
            height: 24,
            toJSON: () => ({}),
          };
    },
  );
  const originalStyle = window.getComputedStyle;
  vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
    element.hasAttribute("data-order-name-measure")
      ? ({ fontSize: "20px" } as CSSStyleDeclaration)
      : element.hasAttribute("data-order-name-floor")
        ? ({ fontSize: "17px" } as CSSStyleDeclaration)
        : originalStyle(element, pseudo),
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        observers.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it("DEC475 mantém o nome curto em uma única identidade sem ação extra", () => {
  render(<OperationalSingleLineName name="Consumidor final" />);
  expect(screen.getAllByText("Consumidor final")).toHaveLength(1);
  expect(screen.queryByRole("button")).toBeNull();
});
it("DEC475 ajusta proporcionalmente antes de atingir o piso de leitura", () => {
  available = 230;
  natural = 250;
  render(<OperationalSingleLineName name="Cliente com nome médio" />);
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText("Cliente com nome médio").style.fontSize).toContain(
    "clamp(",
  );
});
it("DEC475 abre o nome completo por toque ao atingir o piso legível", () => {
  available = 140;
  natural = 400;
  render(
    <OperationalSingleLineName name="Maria Aparecida de Oliveira e Silva" />,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Maria Aparecida de Oliveira e Silva" }),
  );
  expect(screen.getByRole("dialog", { name: "Nome completo" })).toBeTruthy();
  expect(
    screen.getAllByText("Maria Aparecida de Oliveira e Silva"),
  ).toHaveLength(2);
  fireEvent.click(screen.getByText("Fechar"));
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("DEC475 recalcula o ajuste quando o espaço disponível aumenta", () => {
  available = 140;
  natural = 300;
  render(<OperationalSingleLineName name="Cliente com nome longo" />);
  expect(
    screen.getByRole("button", { name: "Cliente com nome longo" }),
  ).toBeTruthy();
  available = 400;
  act(() => observers.forEach((callback) => callback()));
  expect(screen.queryByRole("button")).toBeNull();
  expect(screen.getByText("Cliente com nome longo")).toBeTruthy();
});
