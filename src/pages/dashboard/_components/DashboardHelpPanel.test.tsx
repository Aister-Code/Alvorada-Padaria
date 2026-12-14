// @vitest-environment jsdom
import { useState, type ReactNode } from "react";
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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardHelpPanel from "./DashboardHelpPanel";
import {
  OperationalPersistentNotice,
  OperationalViewport,
} from "./OperationalViewport";
import { OperationalCatalogLayer } from "@/pages/catalog/_components/OperationalCatalogLayer";

let measuredNoticeHeight = 80;
let resizeNotice: (() => void) | undefined;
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
      const height = this.querySelector("[data-help-cancellation-notice]")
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
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resizeNotice = undefined;
});

function NoticeHarness({
  children,
  present = true,
  analyze = vi.fn(),
}: {
  children: ReactNode;
  present?: boolean;
  analyze?: () => void;
}) {
  return (
    <OperationalViewport
      notice={
        present ? (
          <OperationalPersistentNotice>
            <aside
              data-help-cancellation-notice
              aria-label="Cancelamento pendente"
            >
              <p role="status">Cancelamento aguarda decisão</p>
              <button onClick={analyze}>Analisar</button>
            </aside>
          </OperationalPersistentNotice>
        ) : null
      }
    >
      {children}
    </OperationalViewport>
  );
}
describe("Ajuda operacional", () => {
  it.each([
    ["gerente", false],
    ["superadmin", false],
    ["atendente", true],
    ["caixa", true],
  ])("mantém os itens para %s", (role, contact) => {
    render(<DashboardHelpPanel open role={role} onClose={vi.fn()} />);
    expect(screen.getByRole("dialog", { name: "Ajuda" })).toBeTruthy();
    expect(Boolean(screen.queryByText("Contatar gerente"))).toBe(contact);
    expect(screen.getByText("Suporte assistido futuro.")).toBeTruthy();
  });
  it("não apresenta o painel quando fechado", () => {
    render(
      <DashboardHelpPanel open={false} role="gerente" onClose={vi.fn()} />,
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("preserva largura, margem inferior, fonte e cores sem aviso nem transform", () => {
    render(
      <DashboardHelpPanel
        open
        role="gerente"
        onClose={vi.fn()}
        readingScaleFactor="1.08"
        isDark
      />,
    );
    const help = screen.getByRole("dialog", { name: "Ajuda" });
    expect(help.className).toContain("w-[min(27rem,calc(100vw-15.6px))]");
    expect(help.className).toContain(
      "bottom-[calc(env(safe-area-inset-bottom)+0.65rem)]",
    );
    expect(help.className).toContain("rounded-[16px]");
    expect(help.className).toContain("inset-x-0 mx-auto");
    expect(help.className).not.toContain("translate");
    expect(help.closest(".dark")).toBeTruthy();
    expect(
      help.parentElement?.parentElement?.style.getPropertyValue(
        "--catalog-text-scale",
      ),
    ).toBe("1.08");
    expect(help.querySelector("[data-operational-notice-slot]")).toBeNull();
  });
  it("apoio genérico não inventa perfil nem contato com gerente", () => {
    render(<DashboardHelpPanel open role="" onClose={vi.fn()} />);
    expect(screen.getByText("Apoio operacional")).toBeTruthy();
    expect(screen.queryByText("Contatar gerente")).toBeNull();
  });
  it("retorna ao disparador explícito da ficha sem mover o foco ao menu", async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button data-operational-menu-trigger>Menu</button>
          <button data-testid="sheet-help" onClick={() => setOpen(true)}>
            Ajuda na ficha
          </button>
          <DashboardHelpPanel
            open={open}
            role="atendente"
            onClose={() => setOpen(false)}
            returnFocusTo={() => screen.getByTestId("sheet-help")}
          />
        </>
      );
    }
    render(<Harness />);
    const trigger = screen.getByTestId("sheet-help");
    await userEvent.click(trigger);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(trigger));
  });
  it.each(["close", "escape"])(
    "fecha por %s e restaura o foco",
    async (action) => {
      function Harness() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <button data-operational-menu-trigger onClick={() => setOpen(true)}>
              Menu
            </button>
            <DashboardHelpPanel
              open={open}
              role="gerente"
              onClose={() => setOpen(false)}
            />
          </>
        );
      }
      render(<Harness />);
      await userEvent.click(screen.getByRole("button", { name: "Menu" }));
      if (action === "escape") await userEvent.keyboard("{Escape}");
      else
        await userEvent.click(
          screen.getByRole("button", { name: "Fechar painel" }),
        );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() =>
        expect(document.activeElement).toBe(
          screen.getByRole("button", { name: "Menu" }),
        ),
      );
    },
  );
});

describe("DEC350: mesmo aviso na Ajuda sem ocultar a ficha", () => {
  it.each([false, true])(
    "Ajuda na ficha mantém um aviso acessível e o rascunho (noite=%s)",
    async (night) => {
      const analyze = vi.fn();
      function LayerHarness() {
        const [open, setOpen] = useState(false);
        return (
          <>
            <button onClick={() => setOpen(true)}>Editar produto</button>
            {open && (
              <OperationalCatalogLayer title="Editar produto" onClose={vi.fn()}>
                {(helpControl) => (
                  <>
                    <input
                      aria-label="Observação na ficha"
                      defaultValue="Receita"
                    />
                    <div>{helpControl}</div>
                    <button>Salvar alterações</button>
                  </>
                )}
              </OperationalCatalogLayer>
            )}
          </>
        );
      }
      render(
        <div className={night ? "dark" : undefined}>
          <NoticeHarness analyze={analyze}>
            <LayerHarness />
          </NoticeHarness>
        </div>,
      );
      await userEvent.click(
        screen.getByRole("button", { name: "Editar produto" }),
      );
      const sheet = screen.getByRole("dialog", { name: "Editar produto" });
      const field = within(sheet).getByRole("textbox", {
        name: "Observação na ficha",
      }) as HTMLInputElement;
      fireEvent.change(field, { target: { value: "Sem cebola" } });
      const helpTrigger = within(sheet).getByRole("button", {
        name: "Abrir ajuda",
      });
      await userEvent.click(helpTrigger);
      const help = screen.getByRole("dialog", { name: "Ajuda" });
      expect(sheet.contains(help)).toBe(true);
      expect(help.className).not.toContain("translate");
      expect(Boolean(help.closest(".dark"))).toBe(night);
      expect(
        screen.getAllByRole("complementary", { name: "Cancelamento pendente" }),
      ).toHaveLength(1);
      expect(screen.getAllByRole("status")).toHaveLength(1);
      const notice = within(help).getByRole("complementary", {
        name: "Cancelamento pendente",
      });
      expect(
        notice
          .closest("[data-operational-notice-slot]")
          ?.getAttribute("aria-hidden"),
      ).toBeNull();
      await userEvent.click(
        within(help).getByRole("button", { name: "Analisar" }),
      );
      expect(analyze).toHaveBeenCalledOnce();
      await userEvent.tab();
      expect(help.contains(document.activeElement)).toBe(true);
      await userEvent.keyboard("{Escape}");
      await waitFor(() =>
        expect(screen.queryByRole("dialog", { name: "Ajuda" })).toBeNull(),
      );
      expect(screen.getByRole("textbox", { name: "Observação na ficha" })).toBe(
        field,
      );
      expect(field.value).toBe("Sem cebola");
      expect(screen.getAllByRole("status")).toHaveLength(1);
      await waitFor(() => expect(document.activeElement).toBe(helpTrigger));
    },
  );

  it("reserva o topo do viewport e ajusta a altura com teclado sem mudar largura ou margem", () => {
    const visual = Object.assign(new EventTarget(), {
      height: 700,
      offsetTop: 24,
    });
    vi.stubGlobal("visualViewport", visual);
    render(
      <NoticeHarness>
        <DashboardHelpPanel open role="gerente" onClose={vi.fn()} />
      </NoticeHarness>,
    );
    const help = screen.getByRole("dialog", { name: "Ajuda" });
    const panel = help.querySelector<HTMLElement>(
      "[data-operational-help-panel]",
    )!;
    expect(help.style.top).toBe("24px");
    expect(help.style.height).toBe("700px");
    expect(help.querySelector("[data-operational-help-notice]")).toBeTruthy();
    expect(panel.style.maxHeight).toContain("700px - 80px");
    expect(panel.contains(within(help).getByText("Manual rápido"))).toBe(true);
    expect(panel.contains(within(help).getByText("Apoio operacional"))).toBe(
      true,
    );
    expect(panel.className).toContain("w-[min(27rem,calc(100vw-15.6px))]");
    expect(panel.className).toContain(
      "bottom-[calc(env(safe-area-inset-bottom)+0.65rem)]",
    );
    act(() => {
      visual.height = 380;
      visual.offsetTop = 40;
      visual.dispatchEvent(new Event("resize"));
    });
    expect(help.style.top).toBe("40px");
    expect(help.style.height).toBe("380px");
    expect(panel.style.maxHeight).toContain("380px - 80px");
    measuredNoticeHeight = 120;
    act(() => resizeNotice?.());
    expect(panel.style.maxHeight).toContain("380px - 120px");
    expect(within(help).getByText("Suporte assistido futuro.")).toBeTruthy();
    expect(
      within(help).getByRole("button", { name: "Fechar painel" }),
    ).toBeTruthy();
  });

  it("chegada e retirada do aviso não remonta o conteúdo da Ajuda nem muda foco", () => {
    const panel = <DashboardHelpPanel open role="gerente" onClose={vi.fn()} />;
    const view = render(<NoticeHarness present={false}>{panel}</NoticeHarness>);
    const help = screen.getByRole("dialog", { name: "Ajuda" });
    const close = within(help).getByRole("button", { name: "Fechar painel" });
    close.focus();
    const manual = within(help).getByText("Manual rápido");
    view.rerender(<NoticeHarness>{panel}</NoticeHarness>);
    expect(screen.getByRole("dialog", { name: "Ajuda" })).toBe(help);
    expect(screen.getByText("Manual rápido")).toBe(manual);
    expect(document.activeElement).toBe(close);
    view.rerender(<NoticeHarness present={false}>{panel}</NoticeHarness>);
    expect(screen.getByText("Manual rápido")).toBe(manual);
    expect(document.activeElement).toBe(close);
    expect(screen.queryByRole("button", { name: "Analisar" })).toBeNull();
  });
});
