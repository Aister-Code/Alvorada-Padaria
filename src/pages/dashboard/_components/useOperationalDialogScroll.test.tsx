// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useOperationalDialogScroll } from "./useOperationalDialogScroll";

let visual: EventTarget & { height: number; offsetTop: number };
let frames: Map<number, FrameRequestCallback>;
let frameId: number;
let resized: () => void;
function flush() {
  for (let i = 0; i < 2; i++) act(() => {
    const pending = [...frames.values()]; frames.clear(); pending.forEach(callback => callback(0));
  });
}
function Example({ active = true }: { active?: boolean }) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const [photo, setPhoto] = useState(false);
  const [error, setError] = useState(false);
  const field = useRef<HTMLTextAreaElement | null>(null);
  const scroll = useOperationalDialogScroll(active, container);
  return <div ref={setContainer} data-testid="origin">
    <div ref={scroll.bodyRef} data-testid="body" style={{ overflowY: "auto" }}
      onFocusCapture={scroll.onFocusCapture} onChangeCapture={scroll.onChangeCapture}
      onInputCapture={scroll.onInputCapture} onClickCapture={scroll.onClickCapture}>
      <select aria-label="Etapa de destino"><option>Em preparo</option><option>Prontos</option></select>
      <button onClick={() => field.current?.focus()}>Outro</button>
      <textarea ref={field} aria-label="Motivo" defaultValue="Texto preservado" />
      <button onClick={() => setPhoto(true)}>Adicionar foto</button>
      <input type="file" aria-label="Arquivo" />
      <div data-payment-fields><input aria-label="Pagamento" /></div>
      {photo && <div data-operational-reveal data-testid="photo">Foto preservada</div>}
      {error && <p role="alert">Falha no envio do anexo</p>}
    </div>
    <div ref={scroll.footerRef} data-testid="footer" onClickCapture={scroll.onActionCapture}><button onClick={() => setError(true)}>Retornar</button></div>
  </div>;
}
function geometry() {
  const body = screen.getByTestId("body");
  const origin = screen.getByTestId("origin");
  const field = screen.getByRole("textbox", { name: "Motivo" }) as HTMLTextAreaElement;
  const height = () => window.visualViewport?.height ?? window.innerHeight;
  const pan = () => window.visualViewport?.offsetTop ?? 0;
  let fieldHeight = 90;
  const rect = (top: number, bottom: number) => ({ top, bottom, height: bottom - top, left: 12, right: 348, width: 336 }) as DOMRect;
  Object.defineProperties(body, { scrollHeight: { value: 2000, configurable: true }, clientHeight: { get: () => height() - 160, configurable: true } });
  vi.spyOn(body, "getBoundingClientRect").mockImplementation(() => rect(pan() + 80, pan() + height() - 80));
  vi.spyOn(screen.getByTestId("footer"), "getBoundingClientRect").mockImplementation(() => rect(pan() + height() - 80, pan() + height() - 20));
  vi.spyOn(field, "getBoundingClientRect").mockImplementation(() => rect(80 + 500 - body.scrollTop, 80 + 500 - body.scrollTop + fieldHeight));
  const scrollTo = vi.fn((options: ScrollToOptions) => { body.scrollTop = options.top ?? 0; });
  Object.defineProperty(body, "scrollTo", { value: scrollTo, configurable: true });
  origin.scrollTop = 333;
  const locate = (node: HTMLElement, offset: number, size: number) => {
    vi.spyOn(node, "getBoundingClientRect").mockImplementation(() => rect(80 + offset - body.scrollTop, 80 + offset - body.scrollTop + size));
  };
  locate(screen.getByRole("combobox"), 10, 44);
  locate(screen.getByRole("button", { name: "Outro" }), 420, 44);
  return { body, origin, field, scrollTo, locate, grow: () => { fieldHeight = 160; } };
}
beforeEach(() => {
  visual = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 });
  frames = new Map(); frameId = 0;
  vi.stubGlobal("visualViewport", visual); vi.stubGlobal("innerHeight", 800);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("ResizeObserver", class { constructor(callback: () => void) { resized = callback; } observe() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("DEC627: rolagem do retorno acompanha o preenchimento", () => {
  it("Outro mantém o foco e revela o campo após o teclado abrir e se deslocar", () => {
    render(<Example />); const { body, origin, field } = geometry();
    fireEvent.click(screen.getByRole("button", { name: "Outro" })); flush();
    expect(document.activeElement).toBe(field);
    act(() => { visual.height = 380; visual.dispatchEvent(new Event("resize")); }); flush();
    expect(field.getBoundingClientRect().top).toBeGreaterThanOrEqual(92);
    expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(288);
    act(() => { visual.offsetTop = 35; visual.dispatchEvent(new Event("scroll")); }); flush();
    expect(field.getBoundingClientRect().top).toBeGreaterThanOrEqual(127);
    expect(field.value).toBe("Texto preservado"); expect(origin.scrollTop).toBe(333);
    expect(body.scrollTop).toBeGreaterThan(0);
  });
  it("digitação e crescimento do campo usam somente a rolagem mínima necessária", () => {
    render(<Example />); const { field, grow, scrollTo } = geometry();
    act(() => field.focus()); act(() => { visual.height = 380; visual.dispatchEvent(new Event("resize")); }); flush();
    scrollTo.mockClear(); fireEvent.input(field, { target: { value: "Texto digitado sem perder o foco" } }); flush();
    expect(scrollTo).not.toHaveBeenCalled();
    grow(); fireEvent.input(field); flush();
    expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(288);
    expect(document.activeElement).toBe(field); expect(field.value).toBe("Texto digitado sem perder o foco");
  });
  it("Outro com a mensagem já focada continua acompanhando a mensagem ao abrir o teclado", () => {
    render(<Example />); const { field } = geometry(); act(() => field.focus()); flush();
    fireEvent.click(screen.getByRole("button", { name: "Outro" }));
    act(() => { visual.height = 380; visual.dispatchEvent(new Event("resize")); }); flush();
    expect(document.activeElement).toBe(field);
    expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(288);
  });
  it("mostra o próximo controle de anexo quando ele cabe junto com o campo", () => {
    render(<Example />); const { field, locate } = geometry();
    const next = screen.getByRole("button", { name: "Adicionar foto" }); locate(next, 610, 44);
    act(() => field.focus()); act(() => { visual.height = 380; visual.dispatchEvent(new Event("resize")); }); flush();
    expect(field.getBoundingClientRect().top).toBeGreaterThanOrEqual(92);
    expect(next.getBoundingClientRect().bottom).toBeLessThanOrEqual(288);
  });
  it("escolher outra etapa mantém o seletor visível sem focar a mensagem", () => {
    render(<Example />); const { body, field } = geometry(); body.scrollTop = 400;
    const select = screen.getByRole("combobox"); act(() => select.focus());
    fireEvent.change(select, { target: { value: "Prontos" } }); flush();
    expect(select.getBoundingClientRect().top).toBeGreaterThanOrEqual(80);
    expect(document.activeElement).toBe(select); expect(document.activeElement).not.toBe(field);
  });
  it("revela a prévia de foto adicionada sem transferir o foco", async () => {
    render(<Example />); const { field, locate } = geometry();
    act(() => field.focus());
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Adicionar foto" })));
    const photo = screen.getByTestId("photo"); locate(photo, 850, 160); flush();
    expect(photo.getBoundingClientRect().bottom).toBeLessThanOrEqual(708);
    expect(document.activeElement).toBe(field);
  });
  it("a mensagem de falha fica visível acima do rodapé", async () => {
    render(<Example />); const { locate } = geometry();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retornar" })));
    const error = screen.getByRole("alert"); locate(error, 1100, 44); flush();
    expect(error.getBoundingClientRect().bottom).toBeLessThanOrEqual(708);
  });
  it("respeita rolagem manual até uma nova interação explícita", async () => {
    render(<Example />); const { field, body, scrollTo } = geometry(); act(() => field.focus()); flush(); scrollTo.mockClear();
    fireEvent.wheel(body);
    act(() => { visual.height = 380; visual.dispatchEvent(new Event("resize")); resized(); }); flush();
    expect(scrollTo).not.toHaveBeenCalled();
    fireEvent.input(field); flush(); expect(scrollTo).toHaveBeenCalled();
  });
  it("confirmar após rolagem manual volta a revelar a mensagem de erro", async () => {
    render(<Example />); const { body, locate } = geometry(); fireEvent.wheel(body);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retornar" })));
    const error = screen.getByRole("alert"); locate(error, 1100, 44); flush();
    expect(error.getBoundingClientRect().bottom).toBeLessThanOrEqual(708);
  });
  it("teclado fechado e fallback de resize não deslocam a página de origem", () => {
    vi.stubGlobal("visualViewport", undefined); render(<Example />); const { field, origin } = geometry();
    act(() => field.focus()); vi.stubGlobal("innerHeight", 380); fireEvent(window, new Event("resize")); flush();
    expect(field.getBoundingClientRect().bottom).toBeLessThanOrEqual(288);
    vi.stubGlobal("innerHeight", 800); fireEvent(window, new Event("resize")); flush();
    expect(origin.scrollTop).toBe(333); expect(document.activeElement).toBe(field);
  });
  it("não compete com o acompanhamento específico dos campos financeiros", () => {
    render(<Example />); const { scrollTo } = geometry();
    act(() => screen.getByRole("textbox", { name: "Pagamento" }).focus()); flush();
    expect(scrollTo).not.toHaveBeenCalled();
  });
  it("ao fechar cancela medições e remove os observadores do teclado", () => {
    const view = render(<Example />); const { field, scrollTo } = geometry();
    const remove = vi.spyOn(visual, "removeEventListener"); act(() => field.focus());
    view.rerender(<Example active={false} />); flush();
    visual.dispatchEvent(new Event("resize")); flush();
    expect(scrollTo).not.toHaveBeenCalled(); expect(remove).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(frames.size).toBe(0);
  });
});
