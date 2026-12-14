// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OperationalDialog } from "@/pages/dashboard/_components/OperationalDialog";
import { OperationalCatalogLayer } from "./OperationalCatalogLayer";
import { CatalogPanelHeader } from "./CatalogPanelHeader";
import { CatalogActionBar } from "./CatalogActionBar";
import { CatalogItemQuantity } from "./CatalogItemActions";
import {
  OperationalPersistentNotice,
  OperationalViewport,
} from "@/pages/dashboard/_components/OperationalViewport";

let measuredNoticeHeight = 80;
let resizeNotice: (() => void) | undefined;
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resizeNotice = undefined;
});
beforeEach(() => {
  measuredNoticeHeight = 80;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        resizeNotice = callback;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    function (this: HTMLElement) {
      const height = this.querySelector("[data-layer-cancellation-notice]")
        ? measuredNoticeHeight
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

function NoticeHarness({
  present = true,
  busy = false,
  analyze = vi.fn(),
}: {
  present?: boolean;
  busy?: boolean;
  analyze?: () => void;
}) {
  return (
    <OperationalViewport
      notice={
        present ? (
          <OperationalPersistentNotice>
            <aside
              data-layer-cancellation-notice
              aria-label="Cancelamento pendente"
            >
              <p role="status" aria-live="polite">
                Cancelamento aguarda decisão
              </p>
              <button onClick={analyze}>Analisar</button>
            </aside>
          </OperationalPersistentNotice>
        ) : null
      }
    >
      <Harness busy={busy} />
    </OperationalViewport>
  );
}

describe("DEC350: alerta único e foco na ficha com portais sobrepostos", () => {
  it.each([false, true])(
    "fica acessível somente na ficha ativa sem repetir origem ou cobrir rodapé (noite=%s)",
    async (night) => {
      vi.stubGlobal(
        "visualViewport",
        Object.assign(new EventTarget(), { height: 700, offsetTop: 24 }),
      );
      const analyze = vi.fn();
      render(
        <div className={night ? "dark" : undefined}>
          <NoticeHarness analyze={analyze} />
        </div>,
      );
      expect(
        screen.getAllByRole("complementary", { name: "Cancelamento pendente" }),
      ).toHaveLength(1);
      await userEvent.click(screen.getByTestId("sheet-origin"));
      const sheet = screen.getByRole("dialog", { name: "Editar produto" });
      expect(
        screen.getAllByRole("complementary", { name: "Cancelamento pendente" }),
      ).toHaveLength(1);
      expect(screen.getAllByRole("status")).toHaveLength(1);
      const slot = sheet.querySelector("[data-operational-notice-slot]")!;
      expect(slot.getAttribute("aria-hidden")).toBeNull();
      expect(sheet.style.getPropertyValue("--operational-editor-height")).toBe(
        "620px",
      );
      expect(sheet.style.getPropertyValue("--operational-editor-top")).toBe(
        "104px",
      );
      expect(sheet.style.top).toBe("104px");
      expect(sheet.style.height).toBe("620px");
      expect(sheet.style.bottom).toBe("auto");
      expect(
        sheet.querySelector<HTMLElement>("[data-operational-editor-notice]")
          ?.style.top,
      ).toBe("24px");
      expect(
        within(sheet).getByRole("button", { name: "Voltar para o pedido" }),
      ).toBeTruthy();
      expect(
        within(sheet).getByRole("button", { name: "Salvar alterações" }),
      ).toBeTruthy();
      expect(
        within(sheet).getAllByRole("button", { name: "Abrir ajuda" }),
      ).toHaveLength(1);
      await userEvent.click(
        within(sheet).getByRole("button", { name: "Analisar" }),
      );
      expect(analyze).toHaveBeenCalledOnce();
      await userEvent.tab();
      expect(sheet.contains(document.activeElement)).toBe(true);
      await userEvent.click(
        within(sheet).getByRole("button", { name: "Voltar para o pedido" }),
      );
      await waitFor(() =>
        expect(
          screen.queryByRole("dialog", { name: "Editar produto" }),
        ).toBeNull(),
      );
      const parent = screen.getByRole("dialog", { name: "Editar pedido" });
      expect(
        parent.contains(
          screen.getByRole("complementary", { name: "Cancelamento pendente" }),
        ),
      ).toBe(true);
      expect(screen.getAllByRole("status")).toHaveLength(1);
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByTestId("sheet-origin")),
      );
    },
  );

  it("novo alerta reserva espaço sem remontar ficha ou rascunho", async () => {
    vi.stubGlobal(
      "visualViewport",
      Object.assign(new EventTarget(), { height: 700, offsetTop: 0 }),
    );
    const view = render(<NoticeHarness present={false} />);
    fireEvent.change(screen.getByLabelText("Observação do rascunho"), {
      target: { value: "Rascunho preservado" },
    });
    await userEvent.click(screen.getByTestId("sheet-origin"));
    const field = screen.getByRole("textbox", {
      name: "Observação na ficha",
    }) as HTMLInputElement;
    const sheet = screen.getByRole("dialog", { name: "Editar produto" });
    expect(sheet.style.top).toBe("0px");
    expect(sheet.style.height).toBe("700px");
    fireEvent.change(field, { target: { value: "Receita editada" } });
    field.focus();
    view.rerender(<NoticeHarness />);
    act(() => resizeNotice?.());
    expect(screen.getByRole("textbox", { name: "Observação na ficha" })).toBe(
      field,
    );
    expect(field.value).toBe("Receita editada");
    expect(document.activeElement).toBe(field);
    expect(sheet.style.top).toBe("80px");
    expect(sheet.style.height).toBe("620px");
    view.rerender(<NoticeHarness present={false} />);
    act(() => resizeNotice?.());
    expect(screen.getByRole("textbox", { name: "Observação na ficha" })).toBe(
      field,
    );
    expect(field.value).toBe("Receita editada");
    expect(sheet.style.top).toBe("0px");
    expect(sheet.style.height).toBe("700px");
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Voltar para o pedido" }),
    );
    expect(
      (screen.getByLabelText("Observação do rascunho") as HTMLInputElement)
        .value,
    ).toBe("Rascunho preservado");
  });

  it("teclado e altura da faixa atualizam vars sem reduzir fonte ou remover CTA", async () => {
    const visual = Object.assign(new EventTarget(), {
      height: 700,
      offsetTop: 0,
    });
    vi.stubGlobal("visualViewport", visual);
    render(<NoticeHarness />);
    await userEvent.click(screen.getByTestId("sheet-origin"));
    const sheet = screen.getByRole("dialog", { name: "Editar produto" });
    act(() => {
      visual.height = 380;
      visual.offsetTop = 24;
      visual.dispatchEvent(new Event("resize"));
    });
    expect(sheet.style.getPropertyValue("--operational-editor-height")).toBe(
      "300px",
    );
    expect(sheet.style.getPropertyValue("--operational-editor-top")).toBe(
      "104px",
    );
    expect(sheet.style.top).toBe("104px");
    expect(sheet.style.height).toBe("300px");
    measuredNoticeHeight = 120;
    act(() => resizeNotice?.());
    expect(sheet.style.getPropertyValue("--operational-editor-height")).toBe(
      "260px",
    );
    expect(sheet.style.getPropertyValue("--operational-editor-top")).toBe(
      "144px",
    );
    expect(sheet.style.top).toBe("144px");
    expect(sheet.style.height).toBe("260px");
    expect(
      (sheet.parentElement as HTMLElement).style.getPropertyValue(
        "--catalog-text-scale",
      ),
    ).toBe("1.08");
    expect(
      within(sheet).getByRole("button", { name: "Salvar alterações" }),
    ).toBeTruthy();
  });

  it("a gravação bloqueia Analisar no slot ativo sem criar outro atalho", async () => {
    const analyze = vi.fn();
    render(<NoticeHarness busy analyze={analyze} />);
    await userEvent.click(screen.getByTestId("sheet-origin"));
    const sheet = screen.getByRole("dialog", { name: "Editar produto" });
    const action = within(sheet).getByRole("button", { name: "Analisar" });
    expect(action.matches(":disabled")).toBe(true);
    await userEvent.click(action);
    expect(analyze).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button", { name: "Analisar" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Ciente" })).toBeNull();
  });
});

function Harness({ busy = false }: { busy?: boolean }) {
  const [open, setOpen] = useState(false),
    [note, setNote] = useState("Bem passado");
  return (
    <OperationalDialog open title="Editar pedido" onClose={() => {}}>
      <label>
        Observação do rascunho
        <input value={note} onChange={(event) => setNote(event.target.value)} />
      </label>
      <button
        data-testid="sheet-origin"
        style={{ "--catalog-text-scale": "1.08" } as React.CSSProperties}
        onClick={() => setOpen(true)}
      >
        Editar produto
      </button>
      {open && (
        <OperationalCatalogLayer
          title="Editar produto"
          onClose={() => setOpen(false)}
          busy={busy}
        >
          {(help) => (
            <>
              <CatalogPanelHeader
                title="Editar produto"
                onBack={() => setOpen(false)}
                backLabel="Voltar para o pedido"
              />
              <input aria-label="Observação na ficha" defaultValue="Receita" />
              <CatalogActionBar
                helpControl={help}
                quantity={
                  <CatalogItemQuantity
                    name="Produto"
                    quantity={1}
                    onChange={() => {}}
                  />
                }
              >
                <button>Salvar alterações</button>
              </CatalogActionBar>
            </>
          )}
        </OperationalCatalogLayer>
      )}
    </OperationalDialog>
  );
}
describe("DEC-341: ficha fora do recorte e foco em camadas", () => {
  it("portal fica no container sem transform do pai, preserva rascunho/G e devolve foco ao voltar", async () => {
    render(<Harness />);
    const parent = screen.getByRole("dialog", { name: "Editar pedido" });
    const previousLocks = Number(
      document.body.getAttribute("data-scroll-locked") ?? 0,
    );
    fireEvent.change(screen.getByLabelText("Observação do rascunho"), {
      target: { value: "Rascunho preservado" },
    });
    const trigger = screen.getByTestId("sheet-origin");
    await userEvent.click(trigger);
    const sheet = screen.getByRole("dialog", { name: "Editar produto" });
    expect(parent.contains(sheet)).toBe(true);
    expect(parent.className).not.toContain("translate");
    expect(parent.className).toContain("inset-x-0 mx-auto");
    expect(
      Number(document.body.getAttribute("data-scroll-locked")),
    ).toBeGreaterThan(previousLocks);
    expect(sheet.className).not.toContain("translate");
    expect(sheet.className).not.toContain("overflow-hidden");
    expect(
      (sheet.parentElement as HTMLElement).style.getPropertyValue(
        "--catalog-text-scale",
      ),
    ).toBe("1.08");
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Voltar para o pedido" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Editar produto" }),
      ).toBeNull(),
    );
    expect(
      (screen.getByLabelText("Observação do rascunho") as HTMLInputElement)
        .value,
    ).toBe("Rascunho preservado");
    await waitFor(() => expect(document.activeElement).toBe(trigger));
    await waitFor(() =>
      expect(Number(document.body.getAttribute("data-scroll-locked"))).toBe(
        previousLocks,
      ),
    );
  });
  it("Ajuda só no rodapé, apoio genérico sem papel inventado, Escape retorna ao trigger da ficha", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByTestId("sheet-origin"));
    const sheet = screen.getByRole("dialog", { name: "Editar produto" });
    const trigger = within(sheet).getByRole("button", { name: "Abrir ajuda" });
    expect(
      within(sheet).getAllByRole("button", { name: "Abrir ajuda" }),
    ).toHaveLength(1);
    expect(trigger.closest("[data-catalog-integrated-action]")).toBeTruthy();
    await userEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "Ajuda" })).toBeTruthy();
    expect(screen.queryByText("Contatar gerente")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Ajuda" })).toBeNull(),
    );
    expect(screen.getByRole("dialog", { name: "Editar produto" })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
  it("Tab permanece na ficha ativa; Escape de produto fecha somente a ficha", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByTestId("sheet-origin"));
    const sheet = screen.getByRole("dialog", { name: "Editar produto" });
    within(sheet).getByRole("button", { name: "Abrir ajuda" }).focus();
    await userEvent.tab();
    expect(sheet.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(
        screen.queryByRole("dialog", { name: "Editar produto" }),
      ).toBeNull(),
    );
    expect(screen.getByRole("dialog", { name: "Editar pedido" })).toBeTruthy();
  });
  it("teclado móvel segue visualViewport sem cortar cabeçalho/rodapé e restaura altura", async () => {
    const visual = Object.assign(new EventTarget(), {
      height: 700,
      offsetTop: 0,
    });
    vi.stubGlobal("visualViewport", visual);
    render(<Harness />);
    await userEvent.click(screen.getByTestId("sheet-origin"));
    const sheet = screen.getByRole("dialog", { name: "Editar produto" });
    expect(sheet.style.getPropertyValue("--operational-editor-height")).toBe(
      "700px",
    );
    act(() => {
      vi.stubGlobal("innerHeight", 380);
      visual.height = 380;
      visual.offsetTop = 24;
      visual.dispatchEvent(new Event("resize"));
    });
    expect(sheet.style.getPropertyValue("--operational-editor-height")).toBe(
      "380px",
    );
    expect(sheet.style.getPropertyValue("--operational-editor-top")).toBe(
      "24px",
    );
    expect(sheet.style.top).toBe("24px");
    expect(sheet.style.height).toBe("380px");
    expect(
      sheet.style.getPropertyValue("--operational-editor-hero-height"),
    ).toBe("114px");
    act(() => {
      visual.height = 700;
      visual.offsetTop = 0;
      visual.dispatchEvent(new Event("resize"));
    });
    expect(sheet.style.top).toBe("0px");
    expect(sheet.style.height).toBe("700px");
    expect(
      sheet.style.getPropertyValue("--operational-editor-hero-height"),
    ).toBe("");
  });
  it("gravação em voo bloqueia Escape e abertura de Ajuda", async () => {
    render(<Harness busy />);
    await userEvent.click(screen.getByTestId("sheet-origin"));
    await userEvent.keyboard("{Escape}");
    const sheet = screen.getByRole("dialog", { name: "Editar produto" });
    await userEvent.click(
      within(sheet).getByRole("button", { name: "Abrir ajuda" }),
    );
    expect(screen.queryByRole("dialog", { name: "Ajuda" })).toBeNull();
    expect(sheet.getAttribute("aria-busy")).toBe("true");
  });
});
