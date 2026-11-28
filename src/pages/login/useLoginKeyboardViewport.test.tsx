// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLoginKeyboardViewport } from "./useLoginKeyboardViewport";

let visual: EventTarget & { height: number; offsetTop: number; scale: number };
let frames: Map<number, FrameRequestCallback>;
let sequence: number;
function flush() {
  act(() => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(0));
  });
}
function Example({ enabled = true }: { enabled?: boolean }) {
  const layout = useLoginKeyboardViewport(enabled);
  return (
    <>
      <div
        ref={layout.scrollRef}
        data-testid="scroll"
        style={layout.scrollStyle}
      >
        <form ref={layout.formRef}>
          <div data-testid="logo" />
          <input aria-label="Usuário" />
          <input aria-label="Senha" type="password" defaultValue="1234" />
          <button type="button">Esqueci a senha</button>
        </form>
      </div>
      <input aria-label="Novo PIN no diálogo" />
    </>
  );
}
function geometry() {
  const body = screen.getByTestId("scroll");
  const logo = screen.getByTestId("logo");
  const user = screen.getByLabelText("Usuário");
  const pin = screen.getByLabelText("Senha") as HTMLInputElement;
  const rect = (top: number, height: number) =>
    ({ top, bottom: top + height, height }) as DOMRect;
  const top = () => Number.parseFloat(body.style.top || "153");
  vi.spyOn(body, "getBoundingClientRect").mockImplementation(() =>
    rect(top(), Number.parseFloat(body.style.maxHeight || "430")),
  );
  vi.spyOn(logo, "getBoundingClientRect").mockImplementation(() =>
    rect(top() - body.scrollTop, 158),
  );
  vi.spyOn(user, "getBoundingClientRect").mockImplementation(() =>
    rect(top() + 210 - body.scrollTop, 42),
  );
  vi.spyOn(pin, "getBoundingClientRect").mockImplementation(() =>
    rect(top() + 286 - body.scrollTop, 44),
  );
  const scrollTo = vi.fn((options: ScrollToOptions) => {
    body.scrollTop = options.top ?? 0;
  });
  Object.defineProperty(body, "scrollTo", {
    configurable: true,
    value: scrollTo,
  });
  return { body, logo, user, pin, scrollTo };
}
function keyboard(height: number, offsetTop = 0, event = "resize") {
  act(() => {
    Object.assign(visual, { height, offsetTop });
    visual.dispatchEvent(new Event(event));
  });
  flush();
}
beforeEach(() => {
  frames = new Map();
  sequence = 0;
  visual = Object.assign(new EventTarget(), {
    height: 800,
    offsetTop: 0,
    scale: 1,
  });
  vi.stubGlobal("visualViewport", visual);
  vi.stubGlobal("innerHeight", 800);
  vi.stubGlobal("innerWidth", 360);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++sequence, callback);
    return sequence;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("scrollTo", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("DEC401: marca e senha acima do teclado", () => {
  it("mantém marca inteira e senha visível após abertura e pan sem tomar foco ou rolar a página", () => {
    render(<Example />);
    const { body, logo, pin, scrollTo } = geometry();
    act(() => pin.focus());
    keyboard(375, 140);
    expect(logo.getBoundingClientRect().top).toBeGreaterThanOrEqual(152);
    expect(pin.getBoundingClientRect().bottom).toBeLessThanOrEqual(503);
    expect(body.scrollTop).toBe(0);
    keyboard(375, 210, "scroll");
    expect(logo.getBoundingClientRect().top).toBe(222);
    expect(pin.getBoundingClientRect().bottom).toBeLessThanOrEqual(573);
    expect(document.activeElement).toBe(pin);
    expect(pin.value).toBe("1234");
    expect(scrollTo).not.toHaveBeenCalled();
    expect(window.scrollTo).not.toHaveBeenCalled();
  });

  it("rola somente o necessário em área pequena, permite rolagem manual e restaura ao fechar", () => {
    render(<Example />);
    const { body, pin } = geometry();
    act(() => pin.focus());
    keyboard(280);
    expect(pin.getBoundingClientRect().bottom).toBeLessThanOrEqual(268);
    expect(pin.getBoundingClientRect().top).toBeGreaterThanOrEqual(12);
    expect(body.scrollTop).toBeGreaterThan(0);
    body.scrollTop = 120;
    fireEvent.scroll(body);
    flush();
    expect(body.scrollTop).toBe(120);
    keyboard(800);
    expect(body.style.position).toBe("");
    expect(body.scrollTop).toBe(0);
    expect(document.activeElement).toBe(pin);
  });

  it("recupera a marca após rolagem automática tardia sem impedir a rolagem por gesto", () => {
    render(<Example />);
    const { body, logo, pin } = geometry();
    act(() => pin.focus());
    keyboard(375);
    // Mobile browsers can scroll the newly bounded container after focus/resize.
    body.scrollTop = 150;
    fireEvent.scroll(body);
    flush();
    expect(body.scrollTop).toBe(0);
    expect(logo.getBoundingClientRect().top).toBe(12);
    expect(pin.getBoundingClientRect().bottom).toBeLessThanOrEqual(363);
    fireEvent.touchMove(body);
    body.scrollTop = 100;
    fireEvent.scroll(body);
    flush();
    expect(body.scrollTop).toBe(100);
    expect(document.activeElement).toBe(pin);
    expect(pin.value).toBe("1234");
    keyboard(800);
    expect(body.scrollTop).toBe(0);
  });

  it("respeita roda e teclas de navegação e retoma a marca ao mudar de campo", () => {
    render(<Example />);
    const { body, user, pin } = geometry();
    act(() => user.focus());
    keyboard(375);
    fireEvent.wheel(body);
    body.scrollTop = 80;
    fireEvent.scroll(body);
    flush();
    expect(body.scrollTop).toBe(80);
    act(() => pin.focus());
    flush();
    expect(body.scrollTop).toBe(0);
    fireEvent.keyDown(pin, { key: "PageDown" });
    body.scrollTop = 75;
    fireEvent.scroll(body);
    flush();
    expect(body.scrollTop).toBe(75);
  });

  it("ao passar de usuário para senha revela o novo campo sem mudar os valores", () => {
    render(<Example />);
    const { body, user, pin } = geometry();
    act(() => user.focus());
    keyboard(300);
    expect(body.scrollTop).toBe(0);
    act(() => pin.focus());
    flush();
    expect(body.scrollTop).toBeGreaterThan(0);
    expect(pin.getBoundingClientRect().bottom).toBeLessThanOrEqual(288);
    expect(pin.value).toBe("1234");
  });

  it("não desloca o login por barra do navegador, zoom ou teclado de outro formulário", () => {
    render(<Example />);
    const { body, pin } = geometry();
    act(() => pin.focus());
    keyboard(740);
    expect(body.style.position).toBe("");
    visual.scale = 2;
    keyboard(400);
    expect(body.style.position).toBe("");
    visual.scale = 1;
    act(() => screen.getByLabelText("Novo PIN no diálogo").focus());
    keyboard(400);
    expect(body.style.position).toBe("");
  });

  it("suspende no diálogo de recuperação e remove listeners e frames ao desmontar", () => {
    const remove = vi.spyOn(visual, "removeEventListener");
    const mounted = render(<Example />);
    const { body, pin, scrollTo } = geometry();
    act(() => pin.focus());
    keyboard(375);
    mounted.rerender(<Example enabled={false} />);
    expect(body.style.position).toBe("");
    expect(body.scrollTop).toBe(0);
    expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(remove).toHaveBeenCalledWith("scroll", expect.any(Function));
    scrollTo.mockClear();
    keyboard(250, 180);
    expect(scrollTo).not.toHaveBeenCalled();
    mounted.unmount();
    expect(frames.size).toBe(0);
  });

  it("acompanha resize sem VisualViewport e libera o layout ao fechar", () => {
    vi.stubGlobal("visualViewport", undefined);
    const mounted = render(<Example />);
    const { body, pin } = geometry();
    act(() => pin.focus());
    vi.stubGlobal("innerHeight", 375);
    fireEvent(window, new Event("resize"));
    flush();
    expect(body.style.position).toBe("fixed");
    expect(pin.getBoundingClientRect().bottom).toBeLessThanOrEqual(363);
    mounted.rerender(<Example enabled={false} />);
    expect(body.style.position).toBe("");
    mounted.rerender(<Example />);
    flush();
    expect(body.style.position).toBe("fixed");
    vi.stubGlobal("innerHeight", 800);
    fireEvent(window, new Event("resize"));
    flush();
    expect(body.style.position).toBe("");
  });

  it("recalibra a altura ao girar a tela sem confundir paisagem com teclado aberto", () => {
    render(<Example />);
    const { body, pin } = geometry();
    act(() => pin.focus());
    keyboard(375);
    vi.stubGlobal("innerWidth", 800);
    vi.stubGlobal("innerHeight", 360);
    keyboard(360);
    expect(body.style.position).toBe("");
    keyboard(180);
    expect(body.style.position).toBe("fixed");
    expect(pin.getBoundingClientRect().bottom).toBeLessThanOrEqual(168);
    keyboard(360);
    expect(body.style.position).toBe("");
  });
});
