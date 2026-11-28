// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePaymentFieldReveal } from "./usePaymentFieldReveal";

let visual: EventTarget & { height: number; offsetTop: number };
let frames: Map<number, FrameRequestCallback>, sequence: number;
const rect = (top: number, height: number) =>
  ({
    top,
    bottom: top + height,
    left: 0,
    right: 360,
    width: 360,
    height,
    x: 0,
    y: top,
    toJSON: () => ({}),
  }) as DOMRect;
function flush() {
  for (let n = 0; n < 3; n++) {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((fn) => fn(0));
  }
}
function Fields({
  readOnly = false,
  disabled = false,
  nested = false,
}: {
  readOnly?: boolean;
  disabled?: boolean;
  nested?: boolean;
}) {
  const ref = usePaymentFieldReveal<HTMLDivElement>();
  return (
    <div ref={ref} data-payment-fields>
      {nested ? (
        <Fields />
      ) : (
        <label>
          Valor a receber
          <input
            aria-label="Valor"
            inputMode="numeric"
            defaultValue="20,00"
            readOnly={readOnly}
            disabled={disabled}
          />
        </label>
      )}
    </div>
  );
}
function fixture(
  options: { readOnly?: boolean; disabled?: boolean; nested?: boolean } = {},
) {
  const view = render(
    <>
      <main style={{ overflowY: "auto", paddingBottom: "16px" }}>
        <Fields {...options} />
        <button>Sair do campo</button>
      </main>
      <footer data-operational-stage-footer>Filas</footer>
    </>,
  );
  const owner = view.container.querySelector("main")!,
    input = screen.getByLabelText("Valor") as HTMLInputElement,
    label = input.closest("label")!;
  Object.defineProperties(owner, {
    clientHeight: { value: 600 },
    scrollHeight: { get: () => 1600 + parseFloat(owner.style.paddingBottom) },
  });
  vi.spyOn(owner, "getBoundingClientRect").mockImplementation(() =>
    rect(100, 600),
  );
  vi.spyOn(input, "getBoundingClientRect").mockImplementation(() =>
    rect(650 - owner.scrollTop, 44),
  );
  vi.spyOn(label, "getBoundingClientRect").mockImplementation(() =>
    rect(600 - owner.scrollTop, 94),
  );
  vi.spyOn(
    view.container.querySelector("footer")!,
    "getBoundingClientRect",
  ).mockImplementation(() => rect(690, 110));
  const scroll = vi.fn(({ top }: { top: number }) => {
    owner.scrollTop += top;
  });
  Object.defineProperty(owner, "scrollBy", {
    configurable: true,
    value: scroll,
  });
  return { ...view, owner, input, label, scroll };
}
beforeEach(() => {
  frames = new Map();
  sequence = 0;
  visual = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 800,
  });
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: visual,
  });
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(++sequence, fn);
    return sequence;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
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
it("DEC517 reveals the whole field and enlarged label after delayed keyboard resize, retaining cursor and value", () => {
  const f = fixture();
  f.input.focus();
  f.input.setSelectionRange(2, 2);
  flush();
  expect(f.input.getBoundingClientRect().bottom).toBeLessThanOrEqual(678);
  visual.height = 420;
  visual.offsetTop = 15;
  visual.dispatchEvent(new Event("resize"));
  flush();
  expect(f.input.getBoundingClientRect().bottom).toBe(423);
  expect(f.label.getBoundingClientRect().top).toBeGreaterThanOrEqual(112);
  expect(document.activeElement).toBe(f.input);
  expect(f.input.value).toBe("20,00");
  expect(f.input.selectionStart).toBe(2);
  expect(parseFloat(f.owner.style.paddingBottom)).toBeGreaterThan(16);
  const count = f.scroll.mock.calls.length;
  fireEvent.input(f.input, { target: { value: "200,00" } });
  flush();
  expect(f.scroll).toHaveBeenCalledTimes(count);
});
it("DEC517 restores the original clearance when the keyboard closes or focus leaves", () => {
  const f = fixture();
  f.input.focus();
  visual.height = 420;
  visual.dispatchEvent(new Event("resize"));
  flush();
  expect(f.owner.style.paddingBottom).not.toBe("16px");
  visual.height = 800;
  visual.dispatchEvent(new Event("resize"));
  flush();
  expect(f.owner.style.paddingBottom).toBe("16px");
  visual.height = 420;
  visual.dispatchEvent(new Event("resize"));
  flush();
  screen.getByRole("button").focus();
  expect(f.owner.style.paddingBottom).toBe("16px");
});
it("DEC517 stops automatic movement after an operator gesture and cleans pending work on unmount", () => {
  const f = fixture();
  f.input.focus();
  flush();
  f.scroll.mockClear();
  fireEvent.wheel(f.owner);
  visual.height = 420;
  visual.dispatchEvent(new Event("resize"));
  flush();
  expect(f.scroll).not.toHaveBeenCalled();
  f.unmount();
  visual.dispatchEvent(new Event("resize"));
  flush();
  expect(f.scroll).not.toHaveBeenCalled();
});
it.each([{ readOnly: true }, { disabled: true }])(
  "DEC517 leaves noneditable amounts alone: %j",
  (options) => {
    const f = fixture(options);
    f.input.focus();
    fireEvent.focusIn(f.input);
    visual.height = 420;
    visual.dispatchEvent(new Event("resize"));
    flush();
    expect(f.scroll).not.toHaveBeenCalled();
    expect(f.owner.style.paddingBottom).toBe("16px");
  },
);
it("DEC517 handles nested payment boundaries once and also works without visualViewport", () => {
  Object.defineProperty(window, "visualViewport", {
    configurable: true,
    value: undefined,
  });
  const f = fixture({ nested: true });
  f.input.focus();
  flush();
  expect(f.scroll).toHaveBeenCalledOnce();
  expect(f.owner.style.paddingBottom).toBe("16px");
});
it("DEC518 keeps the label and amount above the active payment CTA as well as the keyboard", () => {
  const f = fixture();
  const dock = document.createElement("div");
  dock.dataset.paymentSubmitDock = "true";
  document.body.append(dock);
  vi.spyOn(dock, "getBoundingClientRect").mockImplementation(() =>
    rect(350, 61),
  );
  f.input.focus();
  visual.height = 420;
  visual.dispatchEvent(new Event("resize"));
  flush();
  expect(f.input.getBoundingClientRect().bottom).toBe(338);
  expect(f.label.getBoundingClientRect().top).toBeGreaterThanOrEqual(112);
  dock.remove();
});
it("DEC517 does not expand an unbounded content-sized ancestor with keyboard clearance", () => {
  const f = fixture();
  vi.spyOn(f.owner, "getBoundingClientRect").mockImplementation(() =>
    rect(100, 584 + parseFloat(f.owner.style.paddingBottom)),
  );
  f.input.focus();
  visual.height = 420;
  visual.dispatchEvent(new Event("resize"));
  flush();
  expect(f.owner.style.paddingBottom).toBe("16px");
});
it("DEC517 respects the smaller layout viewport when visualViewport is stale during keyboard resize", () => {
  const f = fixture();
  f.input.focus();
  flush();
  Object.defineProperty(window, "innerHeight", {
    configurable: true,
    value: 420,
  });
  window.dispatchEvent(new Event("resize"));
  flush();
  expect(visual.height).toBe(800);
  expect(f.input.getBoundingClientRect().bottom).toBe(408);
  expect(f.label.getBoundingClientRect().top).toBeGreaterThanOrEqual(112);
});
