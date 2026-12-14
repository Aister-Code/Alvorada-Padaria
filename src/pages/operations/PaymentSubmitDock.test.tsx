// @vitest-environment jsdom
import { useRef } from "react";
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PaymentSubmitDock } from "./PaymentSubmitDock";
let visual: EventTarget & { height: number; offsetTop: number };
let frames: Map<number, FrameRequestCallback>, index: number;
function flush() {
  act(() => {
    for (let n = 0; n < 3; n++) {
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((fn) => fn(0));
    }
  });
}
function Fixture() {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={ref}>
        <label>
          Valor
          <input inputMode="numeric" defaultValue="20,00" />
        </label>
        <PaymentSubmitDock form={ref}>
          <button>Registrar pagamento</button>
        </PaymentSubmitDock>
      </div>
      <button>Fora</button>
    </>
  );
}
beforeEach(() => {
  frames = new Map();
  index = 0;
  visual = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: visual,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 800,
  });
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(++index, fn);
    return index;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: undefined,
  });
});
function fixture() {
  const view = render(<Fixture />);
  const input = screen.getByLabelText("Valor") as HTMLInputElement;
  const root = input.parentElement!.parentElement!;
  vi.spyOn(root, "getBoundingClientRect").mockReturnValue({
    left: 12,
    width: 336,
    top: 120,
    bottom: 800,
    height: 680,
    right: 348,
    x: 12,
    y: 120,
    toJSON: () => ({}),
  });
  return { ...view, input, root };
}
it("DEC518 docks the same submit button above a shrinking visual viewport and reserves its place", () => {
  const f = fixture(),
    button = screen.getByRole("button", { name: "Registrar pagamento" });
  f.input.focus();
  flush();
  expect(document.querySelector("[data-payment-submit-dock]")).toBeNull();
  visual.height = 420;
  visual.dispatchEvent(new Event("resize"));
  flush();
  const dock = button.parentElement!;
  expect(dock.style.position).toBe("fixed");
  expect(dock.style.bottom).toBe("380px");
  expect(dock.style.left).toBe("12px");
  expect(dock.style.width).toBe("336px");
  expect(
    screen.getAllByRole("button", { name: "Registrar pagamento" }),
  ).toHaveLength(1);
  expect(screen.getByRole("button", { name: "Registrar pagamento" })).toBe(
    button,
  );
  expect(document.querySelector("[data-payment-submit-space]")).toBeTruthy();
  expect(f.input.value).toBe("20,00");
});
it("DEC518 restores natural flow when focus leaves and removes listeners on unmount", () => {
  const f = fixture();
  f.input.focus();
  visual.height = 420;
  visual.dispatchEvent(new Event("resize"));
  flush();
  screen.getByRole("button", { name: "Fora" }).focus();
  flush();
  expect(document.querySelector("[data-payment-submit-dock]")).toBeNull();
  expect(document.querySelector("[data-payment-submit-space]")).toBeNull();
  const remove = vi.spyOn(visual, "removeEventListener");
  f.unmount();
  expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
});
it("DEC518 also uses the smaller layout viewport and ignores an inert origin", () => {
  const f = fixture();
  f.input.focus();
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 420,
  });
  window.dispatchEvent(new Event("resize"));
  flush();
  expect(
    document.querySelector<HTMLElement>("[data-payment-submit-dock]")?.style
      .bottom,
  ).toBe("0px");
  f.root.setAttribute("inert", "");
  window.dispatchEvent(new Event("resize"));
  flush();
  expect(document.querySelector("[data-payment-submit-dock]")).toBeNull();
});
