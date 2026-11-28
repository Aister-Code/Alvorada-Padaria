// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useIssueFieldScroll } from "./useIssueFieldScroll";

let visual: EventTarget & { height: number; offsetTop: number };
let frames: Map<number, FrameRequestCallback>;
let sequence = 0;
function flush() {
  act(() => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(0));
  });
}
function Example({ active = true }: { active?: boolean }) {
  const scroll = useIssueFieldScroll(active);
  return (
    <div data-testid="scroller" style={{ overflowY: "auto" }}>
      {active && (
        <div
          ref={scroll.formRef}
          data-testid="form"
          style={{ paddingBottom: scroll.keyboardSpace || undefined }}
        >
          <button aria-label="Fechar problema">×</button>
          <textarea
            aria-label="Problema"
            ref={scroll.fieldRef}
            onFocus={scroll.reveal}
          />
          <div
            ref={scroll.actionRef}
            data-testid="action"
            style={scroll.actionStyle}
          >
            <button>Salvar</button>
          </div>
        </div>
      )}
    </div>
  );
}
function geometry(nextGap = 54) {
  const scroller = screen.getByTestId("scroller");
  const field = screen.getByRole("textbox");
  const save = screen.getByRole("button", { name: "Salvar" });
  Object.defineProperties(scroller, {
    clientHeight: { configurable: true, value: 500 },
    scrollHeight: { configurable: true, value: 2000 },
  });
  scroller.scrollTop = 100;
  const rect = (top: number, bottom: number) =>
    ({
      top,
      bottom,
      height: bottom - top,
      left: 20,
      right: 340,
      width: 320,
    }) as DOMRect;
  vi.spyOn(
    screen.getByTestId("form"),
    "getBoundingClientRect",
  ).mockImplementation(() => rect(100, 1000));
  vi.spyOn(scroller, "getBoundingClientRect").mockImplementation(() =>
    rect(100, 600),
  );
  vi.spyOn(field, "getBoundingClientRect").mockImplementation(() =>
    rect(550 - scroller.scrollTop, 646 - scroller.scrollTop),
  );
  vi.spyOn(
    screen.getByTestId("action"),
    "getBoundingClientRect",
  ).mockImplementation(() =>
    rect(
      646 - scroller.scrollTop + nextGap - 44,
      646 - scroller.scrollTop + nextGap,
    ),
  );
  const scrollTo = vi.fn((options: ScrollToOptions) => {
    scroller.scrollTop = options.top ?? 0;
  });
  Object.defineProperty(scroller, "scrollTo", {
    configurable: true,
    value: scrollTo,
  });
  const nativeReveal = vi.fn();
  Object.defineProperty(field, "scrollIntoView", {
    configurable: true,
    value: nativeReveal,
  });
  return { scroller, field, save, scrollTo, nativeReveal };
}
beforeEach(() => {
  visual = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
  frames = new Map();
  sequence = 0;
  vi.stubGlobal("visualViewport", visual);
  vi.stubGlobal("innerHeight", 800);
  vi.stubGlobal(
    "requestAnimationFrame",
    vi.fn((callback: FrameRequestCallback) => {
      frames.set(++sequence, callback);
      return sequence;
    }),
  );
  vi.stubGlobal(
    "cancelAnimationFrame",
    vi.fn((id: number) => frames.delete(id)),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("DEC394: problema visível acima do teclado", () => {
  it("revela ao abrir sem tomar foco ou gravar; mantém campo e Salvar após resize/pan", () => {
    render(<Example />);
    const { field, nativeReveal } = geometry();
    flush();
    expect(nativeReveal).toHaveBeenCalled();
    expect(document.activeElement).not.toBe(field);
    act(() => field.focus());
    act(() => {
      visual.height = 360;
      visual.offsetTop = 40;
      visual.dispatchEvent(new Event("resize"));
    });
    flush();
    expect(screen.getByTestId("form").style.paddingBottom).toBe("400px");
    expect(field.getBoundingClientRect().top).toBeGreaterThanOrEqual(112);
    expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(388);
    const action = screen.getByTestId("action");
    expect(action.style.position).toBe("fixed");
    expect(Number.parseFloat(action.style.top) + 44).toBeLessThanOrEqual(388);
    act(() => {
      visual.offsetTop = 10;
      visual.dispatchEvent(new Event("scroll"));
    });
    flush();
    expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(302);
    act(() => {
      visual.height = 800;
      visual.offsetTop = 0;
      visual.dispatchEvent(new Event("resize"));
    });
    flush();
    expect(screen.getByTestId("form").style.paddingBottom).toBe("");
    expect(screen.getByTestId("action").style.position).toBe("");
  });
  it("prioriza o campo quando o próximo botão não cabe e não salta se já está visível", () => {
    render(<Example />);
    const { field, scroller, scrollTo } = geometry(600);
    act(() => field.focus());
    act(() => {
      visual.height = 320;
      visual.dispatchEvent(new Event("resize"));
    });
    flush();
    expect(field.getBoundingClientRect().top).toBeGreaterThanOrEqual(112);
    expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(308);
    const position = scroller.scrollTop;
    scrollTo.mockClear();
    fireEvent.focus(field);
    flush();
    expect(scroller.scrollTop).toBe(position);
    expect(scrollTo).not.toHaveBeenCalled();
  });
  it("usa resize da janela sem visualViewport e restaura espaço ao fechar", () => {
    vi.stubGlobal("visualViewport", undefined);
    const mounted = render(<Example />);
    const { field } = geometry();
    act(() => field.focus());
    vi.stubGlobal("innerHeight", 400);
    fireEvent(window, new Event("resize"));
    flush();
    expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(388);
    expect(screen.getByTestId("form").style.paddingBottom).toBe("400px");
    mounted.rerender(<Example active={false} />);
    expect(screen.queryByRole("textbox")).toBeNull();
    mounted.rerender(<Example />);
    expect(screen.getByTestId("form").style.paddingBottom).toBe("");
  });
  it("remove listeners e cancela frame ao fechar; evento posterior não movimenta pedido", () => {
    const remove = vi.spyOn(visual, "removeEventListener");
    const mounted = render(<Example />);
    const { field, scrollTo } = geometry();
    act(() => field.focus());
    mounted.rerender(<Example active={false} />);
    expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(window.cancelAnimationFrame).toHaveBeenCalled();
    visual.dispatchEvent(new Event("resize"));
    flush();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

it("DEC410: ancora o Salvar explícito acima do teclado mesmo com mídias extensas e Fechar antes do campo", () => {
  const mounted = render(<Example />);
  const { field, scroller, scrollTo } = geometry(900);
  fireEvent.change(field, {
    target: { value: "Texto preservado durante a escrita" },
  });
  act(() => field.focus());
  act(() => {
    visual.height = 360;
    visual.offsetTop = 20;
    visual.dispatchEvent(new Event("resize"));
  });
  flush();
  const action = screen.getByTestId("action");
  expect(action.style.position).toBe("fixed");
  expect(action.style.top).toBe("324px");
  expect(action.style.left).toBe("20px");
  expect(action.style.width).toBe("320px");
  expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(300);
  expect(document.activeElement).toBe(field);
  expect((field as HTMLTextAreaElement).value).toBe(
    "Texto preservado durante a escrita",
  );
  // Manual scrolling moves the content without forcing it back to the field.
  scrollTo.mockClear();
  scroller.scrollTop = 300;
  fireEvent.scroll(scroller);
  flush();
  expect(scroller.scrollTop).toBe(300);
  expect(scrollTo).not.toHaveBeenCalled();
  expect(action.style.position).toBe("fixed");
  mounted.rerender(<Example active={false} />);
  expect(screen.queryByRole("button", { name: "Salvar" })).toBeNull();
});

it("DEC410: rolagem concorrente não cancela a revelação pedida pelo teclado", () => {
  render(<Example />);
  const { field } = geometry(900);
  flush();
  act(() => field.focus());
  act(() => {
    visual.height = 360;
    visual.offsetTop = 20;
    visual.dispatchEvent(new Event("resize"));
  });
  fireEvent.scroll(window);
  flush();
  expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(300);
  expect(screen.getByTestId("action").style.position).toBe("fixed");
});
