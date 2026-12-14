// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useEffect, useMemo } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OperationalViewport,
  OperationalPersistentNotice,
  OperationalNoticeSlot,
  useOperationalPersistentNotice,
} from "./OperationalViewport";

let noticeHeight = 64;
it("DEC422 avisos canônicos simultâneos compartilham o slot e retirar um preserva os outros", () => {
  const view = (first: boolean) => (
    <OperationalViewport
      notice={
        <>
          {first && (
            <OperationalPersistentNotice>
              <aside>Autorizar alteração</aside>
            </OperationalPersistentNotice>
          )}
          <OperationalPersistentNotice>
            <aside>Cancelamento aguarda decisão</aside>
          </OperationalPersistentNotice>
        </>
      }
    >
      <div data-testid="active-notice-slot">
        <OperationalNoticeSlot />
      </div>
    </OperationalViewport>
  );
  const mounted = render(view(true));
  expect(screen.getByTestId("active-notice-slot").textContent).toContain(
    "Autorizar alteração",
  );
  expect(screen.getByTestId("active-notice-slot").textContent).toContain(
    "Cancelamento aguarda decisão",
  );
  mounted.rerender(view(false));
  expect(screen.getByTestId("active-notice-slot").textContent).not.toContain(
    "Autorizar alteração",
  );
  expect(screen.getByTestId("active-notice-slot").textContent).toContain(
    "Cancelamento aguarda decisão",
  );
});
let resized: (() => void) | undefined;
const disconnect = vi.fn();
beforeEach(() => {
  noticeHeight = 64;
  disconnect.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resized = callback;
      }
      observe() {}
      disconnect = disconnect;
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      return {
        height:
          this.firstElementChild?.tagName === "ASIDE" ||
          this.firstElementChild?.hasAttribute(
            "data-operational-notice-presentation",
          )
            ? noticeHeight
            : 0,
      } as DOMRect;
    },
  );
});

function HeightReader() {
  const { height } = useOperationalPersistentNotice();
  return <p>Altura reservada {height}</p>;
}
function PersistentExample({
  pending = true,
  outer = false,
  inner = false,
  busy = false,
  reader,
  open,
}: {
  pending?: boolean;
  outer?: boolean;
  inner?: boolean;
  busy?: boolean;
  reader: () => void;
  open: () => void;
}) {
  useEffect(reader, [reader]);
  const presentation = useMemo(
    () => (
      <aside aria-label="Pendência permanente">
        <p role="status">Cancelamentos · 2</p>
        <button onClick={open}>Analisar</button>
      </aside>
    ),
    [open],
  );
  return (
    <OperationalViewport
      notice={
        pending ? (
          <OperationalPersistentNotice>
            {presentation}
          </OperationalPersistentNotice>
        ) : null
      }
    >
      <HeightReader />
      {outer && (
        <section aria-label="Primeira janela">
          <OperationalNoticeSlot busy={busy} />
        </section>
      )}
      {inner && (
        <section aria-label="Janela ativa">
          <OperationalNoticeSlot />
        </section>
      )}
    </OperationalViewport>
  );
}
describe("DEC-350 — mesma apresentação no escopo ativo dos portais", () => {
  it("compartilha medida e aviso com o slot sem repetir o reader", () => {
    const reader = vi.fn(),
      open = vi.fn();
    const rendered = render(
      <PersistentExample reader={reader} open={open} outer />,
    );
    expect(screen.getByText("Altura reservada 64")).toBeTruthy();
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(
      screen
        .getByRole("button", { name: "Analisar" })
        .closest("[data-operational-notice-slot]"),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Analisar" }));
    expect(open).toHaveBeenCalledOnce();
    expect(reader).toHaveBeenCalledOnce();
    noticeHeight = 96;
    act(() => resized?.());
    expect(screen.getByText("Altura reservada 96")).toBeTruthy();
    rendered.rerender(
      <PersistentExample reader={reader} open={open} outer pending={false} />,
    );
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("Altura reservada 0")).toBeTruthy();
  });
  it("somente o último slot anuncia a pendência e o anterior volta ao fechar", () => {
    const reader = vi.fn(),
      open = vi.fn();
    const rendered = render(
      <PersistentExample reader={reader} open={open} outer />,
    );
    rendered.rerender(
      <PersistentExample reader={reader} open={open} outer inner />,
    );
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(
      screen
        .getByRole("button", { name: "Analisar" })
        .closest("section")
        ?.getAttribute("aria-label"),
    ).toBe("Janela ativa");
    rendered.rerender(<PersistentExample reader={reader} open={open} outer />);
    expect(
      screen
        .getByRole("button", { name: "Analisar" })
        .closest("section")
        ?.getAttribute("aria-label"),
    ).toBe("Primeira janela");
    rendered.rerender(<PersistentExample reader={reader} open={open} />);
    expect(screen.getAllByRole("status")).toHaveLength(1);
    expect(
      screen
        .getByRole("button", { name: "Analisar" })
        .closest("[data-operational-notice-slot]"),
    ).toBeNull();
    expect(reader).toHaveBeenCalledOnce();
  });
  it("busy mantém o texto no slot e desabilita a navegação sem novo reader", () => {
    const reader = vi.fn(),
      open = vi.fn();
    render(<PersistentExample reader={reader} open={open} outer busy />);
    const slot = screen
      .getByRole("button", { name: "Analisar" })
      .closest("fieldset")!;
    expect(slot.disabled).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("Cancelamentos");
    expect(reader).toHaveBeenCalledOnce();
  });
  it("um aviso comum não migra para o modal nem cria altura de pendência", () => {
    render(
      <OperationalViewport notice={<aside>Aviso geral</aside>}>
        <HeightReader />
        <OperationalNoticeSlot />
      </OperationalViewport>,
    );
    expect(screen.getByText("Aviso geral")).toBeTruthy();
    expect(screen.getByText("Altura reservada 0")).toBeTruthy();
    expect(document.querySelector("[data-operational-notice-slot]")).toBeNull();
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resized = undefined;
});

function example(show = true) {
  return (
    <OperationalViewport
      notice={show ? <aside>Aviso administrativo</aside> : null}
    >
      <main>Pedidos</main>
    </OperationalViewport>
  );
}
function localHeight(container: HTMLElement) {
  return (container.firstElementChild as HTMLElement).style.getPropertyValue(
    "--operational-notice-height",
  );
}
describe("DEC-CATALOGO-330: altura real do aviso restrita às telas operacionais", () => {
  it("mede a faixa antes de exibir a tela sem modificar o estilo global", () => {
    const globalStyle = document.documentElement.getAttribute("style");
    const { container } = render(example());
    expect(localHeight(container)).toBe("64px");
    expect(document.documentElement.getAttribute("style")).toBe(globalStyle);
  });
  it("recalcula quando a faixa muda de altura e zera ao ser ocultada", () => {
    const { container, rerender } = render(example());
    noticeHeight = 112;
    act(() => resized?.());
    expect(localHeight(container)).toBe("112px");
    rerender(example(false));
    act(() => resized?.());
    expect(localHeight(container)).toBe("0px");
    rerender(example());
    noticeHeight = 80;
    act(() => resized?.());
    expect(localHeight(container)).toBe("80px");
  });
  it("sem aviso não reserva espaço e desconecta a medição ao desmontar", () => {
    const { container, unmount } = render(example(false));
    expect(localHeight(container)).toBe("0px");
    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });
  it("a rotação também atualiza a medida se ResizeObserver estiver indisponível", () => {
    vi.stubGlobal("ResizeObserver", undefined);
    const { container } = render(example());
    noticeHeight = 96;
    fireEvent(window, new Event("resize"));
    expect(localHeight(container)).toBe("96px");
  });
});
