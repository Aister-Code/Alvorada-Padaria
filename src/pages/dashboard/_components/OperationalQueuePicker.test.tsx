// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useState, type CSSProperties, type ReactNode } from "react";
import {
  OperationalQueuePicker,
  type OperationalQueueGroup,
} from "./OperationalQueuePicker";
import {
  OrderQueueViewControl,
  orderQueueViewStorageKey,
} from "../../catalog/_components/OrderQueueLayout";
const environment = vi.hoisted(() => ({ mobile: false }));
vi.mock("@/hooks/use-mobile", () => ({
  useIsMobile: () => environment.mobile,
}));
vi.mock("./OperationalReadingSurface", () => ({
  OperationalReadingSurface: ({ children }: { children: ReactNode }) =>
    children,
}));
const groups: OperationalQueueGroup[] = [
  {
    label: "Etapas",
    options: [
      { value: "received", label: "Recebidos", count: 3 },
      { value: "ready", label: "Prontos", count: 2, unread: true },
    ],
  },
  {
    label: "Setor",
    options: [{ value: "separacao", label: "Separação", count: 1 }],
  },
  { label: "Consultas", options: [{ value: "history", label: "Histórico" }] },
];
beforeEach(() => {
  environment.mobile = false;
});
afterEach(cleanup);
it.each([false, true])(
  "DEC361: Grade/Lista fica junto da etapa sem duplicar conversa ou escolher fila, mobile=%s",
  (mobile) => {
    environment.mobile = mobile;
    localStorage.removeItem(orderQueueViewStorageKey);
    const change = vi.fn();
    const { container } = render(
      <OperationalQueuePicker
        title="Delivery"
        value="received"
        groups={groups}
        onChange={change}
        selectedAction={<button>Conversas da etapa</button>}
        viewControl={<OrderQueueViewControl />}
      />,
    );
    const controls = screen.getByRole("group", { name: "Formato dos pedidos" });
    expect(
      container.querySelectorAll("[data-order-queue-view-control]"),
    ).toHaveLength(1);
    expect(
      container.querySelectorAll("[data-operational-queue-badge]"),
    ).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: "Conversas da etapa" }),
    ).toHaveLength(1);
    expect(
      controls.closest("[data-order-queue-view-row]")?.textContent,
    ).toContain("Recebidos");
    fireEvent.click(
      within(controls).getByRole("button", { name: "Lista de uma coluna" }),
    );
    expect(change).not.toHaveBeenCalled();
    const queues = screen.getByRole("button", { name: "Filas de Delivery" });
    expect(queues.parentElement?.lastElementChild).toBe(queues);
    expect(container.querySelector("button button")).toBeNull();
    localStorage.removeItem(orderQueueViewStorageKey);
  },
);
function Mounted({
  change = vi.fn(),
  choices = groups,
}: {
  change?: (value: string) => void;
  choices?: OperationalQueueGroup[];
}) {
  const [value, setValue] = useState("received");
  return (
    <OperationalQueuePicker
      title="Delivery"
      value={value}
      groups={choices}
      onChange={(queue) => {
        change(queue);
        setValue(queue);
      }}
    />
  );
}
describe("DEC331: fila escolhida sem executar ações do pedido", () => {
  it.each([false, true])(
    "DEC-CATALOGO-332: X fecha sem escolher ou apagar novidades (mobile=%s)",
    async (mobile) => {
      environment.mobile = mobile;
      const change = vi.fn();
      render(<Mounted change={change} />);
      const trigger = screen.getByRole("button", {
        name: "Escolher fila de Delivery",
      });
      trigger.focus();
      fireEvent.click(trigger);
      const dialog = screen.getByRole("dialog", { name: "Filas de Delivery" });
      const close = within(dialog).getByRole("button", {
        name: mobile ? "Fechar filas" : "Fechar painel",
      });
      expect(
        within(dialog).getAllByRole("button", { name: /Fechar/ }),
      ).toHaveLength(1);
      if (!mobile)
        expect(close.closest(".sticky")?.className).toContain("top-0");
      fireEvent.click(close);
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(trigger));
      expect(change).not.toHaveBeenCalled();
      expect(trigger.textContent).toContain("Recebidos · 3");
      expect(screen.getByText("Há atualizações não consultadas")).toBeTruthy();
    },
  );
  it.each([false, true])(
    "apresenta grupos, contagem separada de novidade e preserva a fila até escolher (mobile=%s)",
    (mobile) => {
      environment.mobile = mobile;
      const change = vi.fn();
      render(<Mounted change={change} />);
      const trigger = screen.getByRole("button", {
        name: "Escolher fila de Delivery",
      });
      expect(trigger.textContent).toContain("Recebidos · 3");
      expect(screen.getByText("Há atualizações não consultadas")).toBeTruthy();
      fireEvent.click(trigger);
      const dialog = screen.getByRole("dialog", { name: "Filas de Delivery" });
      expect(
        within(dialog).getByRole("region", { name: "Etapas" }),
      ).toBeTruthy();
      const ready = within(dialog).getByRole("button", { name: "Prontos" });
      expect(ready.textContent).toContain("Novo");
      expect(ready.textContent).toContain("2 pedidos");
      expect(change).not.toHaveBeenCalled();
      fireEvent.click(ready);
      expect(change).toHaveBeenCalledExactlyOnceWith("ready");
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(trigger.textContent).toContain("Prontos · 2");
      // Choosing a queue does not acknowledge unread data.
      expect(screen.getByText("Há atualizações não consultadas")).toBeTruthy();
    },
  );
  it("nova atualização não troca a fila nem se confunde com sua quantidade", () => {
    const { rerender } = render(
      <Mounted
        choices={[
          {
            label: "Etapas",
            options: [{ value: "received", label: "Recebidos", count: 3 }],
          },
        ]}
      />,
    );
    expect(screen.queryByText("Há atualizações não consultadas")).toBeNull();
    rerender(<Mounted choices={groups} />);
    expect(
      screen.getByRole("button", { name: "Escolher fila de Delivery" })
        .textContent,
    ).toContain("Recebidos · 3");
    expect(screen.getByText("Há atualizações não consultadas")).toBeTruthy();
  });
  it.each([false, true])(
    "DEC337: conversa independente precede chevron e não escolhe fila (mobile=%s)",
    (mobile) => {
      environment.mobile = mobile;
      const change = vi.fn(),
        chat = vi.fn();
      render(
        <OperationalQueuePicker
          title="Delivery"
          value="received"
          groups={groups}
          onChange={change}
          selectedAction={
            <button aria-label="Conversas atuais" onClick={chat}>
              Conversa
            </button>
          }
          renderOptionAction={(value) => (
            <button aria-label={`Conversas ${value}`} onClick={chat}>
              Conversa
            </button>
          )}
        />,
      );
      const current = screen.getByRole("button", { name: "Conversas atuais" });
      const chevron = screen.getByRole("button", {
        name: "Filas de Delivery",
      });
      expect(
        current.compareDocumentPosition(chevron) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      fireEvent.click(current);
      expect(change).not.toHaveBeenCalled();
      fireEvent.click(chevron);
      const dialog = screen.getByRole("dialog", { name: "Filas de Delivery" });
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Conversas ready" }),
      );
      expect(change).not.toHaveBeenCalled();
      expect(chat).toHaveBeenCalledTimes(2);
      expect(
        screen.getByRole("dialog", { name: "Filas de Delivery" }),
      ).toBeTruthy();
      fireEvent.click(
        within(dialog).getByRole("button", { name: "Abrir fila Prontos" }),
      );
      expect(change).toHaveBeenCalledExactlyOnceWith("ready");
      expect(document.querySelector("button button")).toBeNull();
    },
  );
  it.each([false, true])(
    "Escape fecha e devolve foco ao seletor (mobile=%s)",
    async (mobile) => {
      environment.mobile = mobile;
      const change = vi.fn();
      render(<Mounted change={change} />);
      const trigger = screen.getByRole("button", {
        name: "Escolher fila de Delivery",
      });
      trigger.focus();
      fireEvent.click(trigger);
      fireEvent.keyDown(screen.getByRole("dialog"), {
        key: "Escape",
        code: "Escape",
      });
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(trigger));
      expect(change).not.toHaveBeenCalled();
    },
  );
  it("não expõe grupos vazios e mostra carregamento sem inventar zero", () => {
    render(
      <Mounted
        choices={[
          { label: "Setor", options: [] },
          {
            label: "Etapas",
            options: [{ value: "received", label: "Recebidos" }],
          },
        ]}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Escolher fila de Delivery" }),
    );
    expect(screen.queryByRole("region", { name: "Setor" })).toBeNull();
    expect(screen.getByText("Contagem carregando")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Recebidos" }).textContent,
    ).toContain("—");
  });
  it.each(
    [false, true].flatMap((mobile) =>
      [false, true].flatMap((night) =>
        ["0.94", "1", "1.08"].map((scale) => [mobile, night, scale] as const),
      ),
    ),
  )(
    "DEC344: PDV e conversa precedem Filas com alerta/foco preservados (mobile=%s, noite=%s, escala=%s)",
    async (mobile, night, scale) => {
      environment.mobile = mobile;
      const change = vi.fn(),
        chat = vi.fn(),
        sale = vi.fn();
      render(
        <div
          className={night ? "dark" : undefined}
          style={{ "--catalog-text-scale": scale } as CSSProperties}
        >
          <OperationalQueuePicker
            title="Delivery"
            value="received"
            groups={groups}
            onChange={change}
            headerActions={<button onClick={sale}>PDV</button>}
            selectedAction={
              <button aria-label="Conversas da etapa" onClick={chat}>
                Chat
              </button>
            }
          />
        </div>,
      );
      const title = screen.getByRole("button", {
        name: "Escolher fila de Delivery",
      });
      const pdv = screen.getByRole("button", { name: "PDV" });
      const conversation = screen.getByRole("button", {
        name: "Conversas da etapa",
      });
      const picker = screen.getByRole("button", { name: "Filas de Delivery" });
      expect(title.textContent).toContain("Recebidos · 3");
      const activeBadge = title.querySelector(
        '[data-operational-queue-badge="true"]',
      )!;
      expect(activeBadge.textContent).toBe("Recebidos · 3");
      expect(activeBadge.getAttribute("aria-hidden")).toBe("true");
      expect(activeBadge.className).toContain("font-semibold");
      expect(activeBadge.className).toContain("dark:bg-[#9c452d]");
      expect(activeBadge.className).not.toMatch(/truncate|line-clamp/);
      expect(
        pdv.compareDocumentPosition(conversation) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(
        conversation.compareDocumentPosition(picker) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      expect(picker.parentElement?.lastElementChild).toBe(picker);
      const tools = picker.closest("[data-queue-tools]")!;
      expect(tools.contains(pdv)).toBe(true);
      expect(tools.contains(conversation)).toBe(true);
      expect(tools.className).toContain("shrink-0");
      expect(tools.parentElement?.className).toContain("flex-wrap");
      expect(title.className).toContain("min-w-min");
      expect(picker.querySelector("svg.lucide-list-filter")).toBeTruthy();
      expect(picker.querySelector('[data-queue-unread="true"]')).toBeTruthy();
      expect(title.querySelector("svg")).toBeNull();
      expect(picker.className).toContain("h-11 w-11");
      fireEvent.click(pdv);
      fireEvent.click(conversation);
      expect(sale).toHaveBeenCalledOnce();
      expect(chat).toHaveBeenCalledOnce();
      expect(change).not.toHaveBeenCalled();
      picker.focus();
      fireEvent.click(picker);
      const dialog = screen.getByRole("dialog", { name: "Filas de Delivery" });
      fireEvent.click(
        within(dialog).getByRole("button", {
          name: mobile ? "Fechar filas" : "Fechar painel",
        }),
      );
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(picker));
      expect(picker.querySelector('[data-queue-unread="true"]')).toBeTruthy();
      expect(change).not.toHaveBeenCalled();
      expect(document.querySelector("button button")).toBeNull();
    },
  );
  it.each([false, true])(
    "DEC344: Filas continua disponível na extrema direita sem chat autorizado (mobile=%s)",
    (mobile) => {
      environment.mobile = mobile;
      const change = vi.fn();
      render(
        <OperationalQueuePicker
          title="Delivery"
          value="received"
          groups={groups}
          onChange={change}
        />,
      );
      const picker = screen.getByRole("button", { name: "Filas de Delivery" });
      expect(picker.parentElement?.lastElementChild).toBe(picker);
      fireEvent.click(picker);
      fireEvent.click(
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "Prontos",
        }),
      );
      expect(change).toHaveBeenCalledExactlyOnceWith("ready");
    },
  );
});

describe("DEC-CATALOGO-349: cápsula usa a seleção existente", () => {
  it.each([0, 1234, null, undefined])(
    "preserva a label própria e a contagem factual/acessível (contagem=%s)",
    (count) => {
      const change = vi.fn();
      const label = "Em separação e conferência · Balcão e mesas";
      const { container } = render(
        <OperationalQueuePicker
          title="Presencial"
          value="selected"
          selectedLabel={label}
          groups={[
            {
              label: "Atendimento",
              options: [{ value: "selected", label: "Separação", count }],
            },
          ]}
          onChange={change}
        />,
      );
      const title = screen.getByRole("button", {
        name: "Escolher fila de Presencial",
      });
      const badge = title.querySelector(
        '[data-operational-queue-badge="true"]',
      )!;
      expect(badge.textContent).toBe(
        count == null ? label : `${label} · ${count}`,
      );
      const description = document.getElementById(
        title.getAttribute("aria-describedby")!,
      )!;
      expect(description.textContent).toBe(
        `${label}${count === null ? "" : count !== undefined ? `, ${count} pedidos.` : ", contagem carregando."}`,
      );
      expect(container.querySelectorAll("[data-queue-unread]")).toHaveLength(0);
      expect(change).not.toHaveBeenCalled();
    },
  );

  it("fila não resolvida conserva carregamento sem inventar label ou zero", () => {
    const change = vi.fn();
    const { container } = render(
      <OperationalQueuePicker
        title="Delivery"
        value="received"
        groups={[]}
        onChange={change}
      />,
    );
    expect(
      container.querySelector('[data-operational-queue-badge="true"]')
        ?.textContent,
    ).toBe("Carregando…");
    expect(container.querySelector(".tabular-nums")).toBeNull();
    expect(screen.getByText(", contagem carregando.")).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
  });
});

it.each(
  [false, true].flatMap((mobile) =>
    (["surface", "inline"] as const).map(
      (presentation) => [mobile, presentation] as const,
    ),
  ),
)(
  "DEC439 seletor tem um acesso e conserva mudança/foco (mobile=%s, apresentação=%s)",
  async (mobile, presentation) => {
    environment.mobile = mobile;
    const change = vi.fn();
    render(
      <OperationalQueuePicker
        title="Mesas"
        value="received"
        selectedLabel="Servidos"
        presentation={presentation}
        groups={groups}
        onChange={change}
      />,
    );
    const trigger = screen.getByRole("button", {
      name: "Escolher fila de Mesas",
    });
    expect(trigger.textContent).toContain("Servidos · 3");
    expect(screen.queryByRole("button", { name: "Filas de Mesas" })).toBeNull();
    expect(trigger.querySelector("[data-queue-unread]")).toBeTruthy();
    fireEvent.click(trigger);
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Etapas de Mesas" })).getByRole(
        "button",
        { name: "Prontos" },
      ),
    );
    expect(change).toHaveBeenCalledExactlyOnceWith("ready");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  },
);
