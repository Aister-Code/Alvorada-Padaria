// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperationalDialog, OperationalPageOverlay } from "./OperationalDialog";
it("DEC515 ações opcionais do cabeçalho preservam conteúdo e fechamento do diálogo", async () => {
  const action = vi.fn(),
    close = vi.fn();
  render(
    <OperationalDialog
      open
      title="Editar item"
      onClose={close}
      headerActions={<button onClick={action}>Ações do item</button>}
    >
      <p>Conteúdo preservado</p>
    </OperationalDialog>,
  );
  const dialog = screen.getByRole("dialog", { name: "Editar item" });
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Ações do item" }),
  );
  expect(action).toHaveBeenCalledOnce();
  expect(within(dialog).getByText("Conteúdo preservado")).toBeTruthy();
  await userEvent.click(
    within(dialog).getByRole("button", { name: "Fechar painel" }),
  );
  expect(close).toHaveBeenCalledOnce();
});
import {
  OperationalPersistentNotice,
  OperationalPortalScope,
  OperationalViewport,
} from "./OperationalViewport";
import { ManagerFilterSelect, SelectItem } from "./ManagerIssuePrimitives";
import type { InterfaceScale } from "./InterfaceScalePopover";

let measuredHeight = 80;
let resize: (() => void) | undefined;
const originalScrollIntoView = Object.getOwnPropertyDescriptor(
  HTMLElement.prototype,
  "scrollIntoView",
);
beforeEach(() => {
  if (!originalScrollIntoView)
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
  measuredHeight = 80;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resize = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const height = this.querySelector("[data-fixture-cancellation-notice]")
        ? measuredHeight
        : 0;
      return {
        height,
        top: 0,
        bottom: height,
        left: 0,
        right: 360,
        width: 360,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      } as DOMRect;
    },
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resize = undefined;
  if (!originalScrollIntoView)
    Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
});

function notice(analyze: () => void) {
  return (
    <OperationalPersistentNotice>
      <aside
        data-fixture-cancellation-notice
        aria-label="Cancelamento aguardando decisão"
      >
        <p role="status" aria-live="polite">
          Um cancelamento pendente
        </p>
        <button onClick={analyze}>Analisar</button>
      </aside>
    </OperationalPersistentNotice>
  );
}
function Example({
  present = true,
  busy = false,
  analyze = vi.fn(),
  close = vi.fn(),
  scale = "normal",
}: {
  present?: boolean;
  busy?: boolean;
  analyze?: () => void;
  close?: () => void;
  scale?: InterfaceScale;
}) {
  return (
    <OperationalViewport notice={present ? notice(analyze) : null}>
      <OperationalDialog
        open
        title="Editar pedido"
        onClose={close}
        busy={busy}
        scale={scale}
        footer={<button>Salvar alterações</button>}
      >
        <input
          aria-label="Observação do produto"
          defaultValue="Receita original"
        />
      </OperationalDialog>
    </OperationalViewport>
  );
}

describe("DEC350: faixa persistente dentro do diálogo canônico", () => {
  it.each(
    [false, true].flatMap((night) =>
      ["small", "normal", "large"].map((scale) => [night, scale] as const),
    ),
  )(
    "aviso no foco ativo e painel/CTA abaixo da reserva (noite=%s, escala=%s)",
    async (night, scale) => {
      const visual = Object.assign(new EventTarget(), {
        height: 700,
        offsetTop: 24,
      });
      vi.stubGlobal("visualViewport", visual);
      const analyze = vi.fn();
      render(
        <div className={night ? "dark" : undefined}>
          <Example analyze={analyze} scale={scale as InterfaceScale} />
        </div>,
      );
      const dialog = screen.getByRole("dialog", { name: "Editar pedido" });
      const slot = dialog.querySelector("[data-operational-notice-slot]")!;
      const panel = dialog.querySelector<HTMLElement>(
        "[data-operational-dialog-panel]",
      )!;
      expect(
        screen.getAllByRole("complementary", {
          name: "Cancelamento aguardando decisão",
        }),
      ).toHaveLength(1);
      expect(screen.getAllByRole("status")).toHaveLength(1);
      expect(slot.getAttribute("aria-hidden")).toBeNull();
      expect(panel.previousElementSibling).toBe(slot);
      expect(panel.style.maxHeight).toBe("600px");
      expect(dialog.style.top).toBe("24px");
      expect(dialog.style.maxHeight).toBe("700px");
      expect(
        within(panel)
          .getByRole("button", { name: "Salvar alterações" })
          .closest(".shrink-0"),
      ).toBeTruthy();
      await userEvent.click(
        within(dialog).getByRole("button", { name: "Analisar" }),
      );
      expect(analyze).toHaveBeenCalledOnce();
      await userEvent.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
      expect(dialog.className).not.toContain("-translate-x-1/2");
    },
  );

  it("teclado e nova altura reservada mantêm espaço para o painel", () => {
    const visual = Object.assign(new EventTarget(), {
      height: 700,
      offsetTop: 0,
    });
    vi.stubGlobal("visualViewport", visual);
    render(<Example />);
    const dialog = screen.getByRole("dialog", { name: "Editar pedido" });
    const panel = dialog.querySelector<HTMLElement>(
      "[data-operational-dialog-panel]",
    )!;
    act(() => {
      visual.height = 380;
      visual.offsetTop = 30;
      visual.dispatchEvent(new Event("resize"));
    });
    expect(dialog.style.top).toBe("30px");
    expect(panel.style.maxHeight).toBe("280px");
    measuredHeight = 120;
    act(() => resize?.());
    expect(panel.style.maxHeight).toBe("240px");
    expect(
      within(dialog).getByRole("button", { name: "Salvar alterações" }),
    ).toBeTruthy();
  });

  it("a chegada e remoção do alerta não remontam os dados ou o foco do rascunho", () => {
    const view = render(<Example present={false} />);
    const field = screen.getByRole("textbox", {
      name: "Observação do produto",
    }) as HTMLInputElement;
    fireEvent.change(field, { target: { value: "Rascunho preservado" } });
    field.focus();
    view.rerender(<Example />);
    expect(screen.getByRole("textbox", { name: "Observação do produto" })).toBe(
      field,
    );
    expect(field.value).toBe("Rascunho preservado");
    expect(document.activeElement).toBe(field);
    view.rerender(<Example present={false} />);
    expect(screen.getByRole("textbox", { name: "Observação do produto" })).toBe(
      field,
    );
    expect(field.value).toBe("Rascunho preservado");
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
  });

  it("sem aviso mantém geometria original e wrapper sem caixa visual", () => {
    vi.stubGlobal(
      "visualViewport",
      Object.assign(new EventTarget(), { height: 700, offsetTop: 24 }),
    );
    render(<Example present={false} />);
    const dialog = screen.getByRole("dialog", { name: "Editar pedido" });
    expect(dialog.style.top).toBe("34px");
    expect(dialog.style.maxHeight).toBe("680px");
    expect(dialog.className).toContain("inset-x-0 mx-auto");
    expect(dialog.className).not.toContain("translate");
    expect(dialog.className).toContain("w-[min(32rem,calc(100vw-15.6px))]");
    expect(dialog.className).toContain("rounded-[16px]");
    expect(
      dialog.querySelector("[data-operational-dialog-panel]")?.className,
    ).toBe("contents");
    expect(dialog.querySelector("[data-operational-notice-slot]")).toBeNull();
  });

  it("durante gravação não analisa nem fecha o diálogo", async () => {
    const analyze = vi.fn(),
      close = vi.fn();
    render(<Example busy analyze={analyze} close={close} />);
    const action = screen.getByRole("button", { name: "Analisar" });
    expect(action.matches(":disabled")).toBe(true);
    await userEvent.click(action);
    await userEvent.keyboard("{Escape}");
    fireEvent.pointerDown(
      screen.getByRole("dialog", { name: "Editar pedido" }),
    );
    expect(analyze).not.toHaveBeenCalled();
    expect(close).not.toHaveBeenCalled();
  });

  it("fechar devolve o foco à origem existente", async () => {
    function Mounted() {
      const [open, setOpen] = useState(false);
      return (
        <OperationalViewport notice={notice(vi.fn())}>
          <button onClick={() => setOpen(true)}>Abrir edição</button>
          <OperationalDialog
            open={open}
            title="Editar pedido"
            onClose={() => setOpen(false)}
          >
            <input aria-label="Produto" />
          </OperationalDialog>
        </OperationalViewport>
      );
    }
    render(<Mounted />);
    const trigger = screen.getByRole("button", { name: "Abrir edição" });
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "Editar pedido" })).toBeTruthy();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Editar pedido" })).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("diálogo e Select mantêm seus portais no container do pai", async () => {
    function Parent() {
      const [container, setContainer] = useState<HTMLElement | null>(null);
      return (
        <div
          ref={setContainer}
          data-testid="central-container"
          style={{ position: "fixed", zIndex: 130 }}
        >
          <OperationalPortalScope value={container}>
            <OperationalDialog
              open
              title="Filtro da Central"
              onClose={() => {}}
            >
              <ManagerFilterSelect label="Área" value="all" onChange={() => {}}>
                <SelectItem value="all">Todas</SelectItem>
                <SelectItem value="pedidos">Pedidos</SelectItem>
              </ManagerFilterSelect>
            </OperationalDialog>
          </OperationalPortalScope>
        </div>
      );
    }
    render(<Parent />);
    const parent = screen.getByTestId("central-container");
    const dialog = screen.getByRole("dialog", { name: "Filtro da Central" });
    expect(parent.contains(dialog)).toBe(true);
    expect(dialog.className).not.toContain("translate");
    fireEvent.keyDown(within(dialog).getByRole("combobox", { name: "Área" }), {
      key: "ArrowDown",
    });
    const list = screen.getByRole("listbox");
    expect(dialog.contains(list)).toBe(true);
    expect(parent.contains(list)).toBe(true);
    expect(within(list).getByRole("option", { name: "Pedidos" })).toBeTruthy();
  });

  it("DEC479 Voltar substitui Fechar, mantém identidade e menu no cabeçalho e devolve o foco à origem", async () => {
    const menu = vi.fn();
    function Review() {
      const [open, setOpen] = useState(false);
      return (
        <OperationalViewport notice={null}>
          <button onClick={() => setOpen(true)}>Revisar itens</button>
          <OperationalDialog
            open={open}
            compact
            title="Editar pedido"
            onClose={() => setOpen(false)}
            navigation={{
              backLabel: "Voltar para o pedido",
              identifier: "#000024",
              subtitle: "Consumidor final",
              actions: <button onClick={menu}>Ações do pedido</button>,
            }}
          >
            <section aria-label="Itens do pedido">Pizza G</section>
          </OperationalDialog>
        </OperationalViewport>
      );
    }
    render(<Review />);
    const origin = screen.getByRole("button", { name: "Revisar itens" });
    await userEvent.click(origin);
    const dialog = screen.getByRole("dialog", { name: "Editar pedido" });
    expect(within(dialog).getByText("#000024")).toBeTruthy();
    expect(within(dialog).getByText("Consumidor final")).toBeTruthy();
    expect(
      within(dialog).queryByRole("button", { name: "Fechar painel" }),
    ).toBeNull();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Ações do pedido" }),
    );
    expect(menu).toHaveBeenCalledOnce();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Voltar para o pedido" }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(origin);
  });

  it("DEC479 Voltar e Escape permanecem bloqueados durante a gravação", async () => {
    const close = vi.fn();
    render(
      <OperationalViewport notice={null}>
        <OperationalDialog
          open
          busy
          title="Editar pedido"
          onClose={close}
          navigation={{ backLabel: "Voltar para o pedido" }}
        >
          <p>Itens em revisão</p>
        </OperationalDialog>
      </OperationalViewport>,
    );
    const back = screen.getByRole("button", { name: "Voltar para o pedido" });
    expect(back.matches(":disabled")).toBe(true);
    await userEvent.click(back);
    await userEvent.keyboard("{Escape}");
    expect(close).not.toHaveBeenCalled();
  });
  it("keeps a selected operational page interactive above its origin dialog and restores it on back", async () => {
    function Example() {
      const [page, setPage] = useState(false);
      return (
        <>
          <OperationalDialog
            open
            title="Histórico do pedido"
            onClose={() => {}}
          >
            <button onClick={() => setPage(true)}>Abrir encontrado</button>
          </OperationalDialog>
          {page && (
            <OperationalPageOverlay
              title="Pedido #000022"
              onClose={() => setPage(false)}
            >
              <label>
                Consulta
                <input aria-label="Consulta" />
              </label>
              <button onClick={() => setPage(false)}>Voltar à pesquisa</button>
            </OperationalPageOverlay>
          )}
        </>
      );
    }
    render(<Example />);
    await userEvent.click(
      screen.getByRole("button", { name: "Abrir encontrado" }),
    );
    await userEvent.type(
      screen.getByRole("textbox", { name: "Consulta" }),
      "Aister",
    );
    expect(
      (screen.getByRole("textbox", { name: "Consulta" }) as HTMLInputElement)
        .value,
    ).toBe("Aister");
    await userEvent.click(
      screen.getByRole("button", { name: "Voltar à pesquisa" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Histórico do pedido" }),
    ).toBeTruthy();
  });
});
