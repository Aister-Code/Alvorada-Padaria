// @vitest-environment jsdom
import { useEffect, useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OrderQueueGrid,
  OrderQueueViewControl,
  orderQueueViewStorageKey,
  TableQueuePresentation,
  tableQueueViewStorageKey,
  type OrderQueueView,
} from "./OrderQueueLayout";
import { OrderSummaryCard, OperationalOrderHeading } from "./OrderSummaryCard";
import { InlineOrderSection } from "./InlineOrderSection";
import { OperationalPageHeader } from "../../dashboard/_components/OperationalPageHeader";

const viewport = vi.hoisted(() => ({ mobile: true }));
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => viewport.mobile }));
beforeEach(() => {
  viewport.mobile = true;
  localStorage.clear();
});
afterEach(() => {
  act(() => {
    localStorage.clear();
    window.dispatchEvent(
      new StorageEvent("storage", { key: orderQueueViewStorageKey }),
    );
  });
  cleanup();
  vi.restoreAllMocks();
  document.documentElement.classList.remove("dark");
});

const facts = {
  itemSummary: "",
  itemCount: 2,
  basketNumbers: [],
  phone: "69999990000",
  payment: {
    method: "credit",
    collectionAt: "delivery" as const,
    cashChange: null,
    cashTenderCents: null,
    changeCents: null,
  },
};
it("DEC442 Servidos inicia em Lista e não herda nem altera Grade das outras filas", () => {
  localStorage.setItem(orderQueueViewStorageKey, "grid");
  render(
    <TableQueuePresentation enabled>
      <OrderQueueViewControl />
      <OrderQueueGrid>
        <OrderSummaryCard compact operational title="Mesa 12" />
      </OrderQueueGrid>
    </TableQueuePresentation>,
  );
  expect(
    document
      .querySelector("[data-order-queue-layout]")
      ?.getAttribute("data-order-queue-layout"),
  ).toBe("list");
  expect(
    screen
      .getByRole("button", { name: "Lista de uma coluna" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(
    screen.getByRole("button", { name: "Grade de duas colunas" }),
  );
  expect(localStorage.getItem(tableQueueViewStorageKey)).toBe("grid");
  expect(localStorage.getItem(orderQueueViewStorageKey)).toBe("grid");
  fireEvent.click(screen.getByRole("button", { name: "Lista de uma coluna" }));
  expect(localStorage.getItem(tableQueueViewStorageKey)).toBe("list");
  expect(localStorage.getItem(orderQueueViewStorageKey)).toBe("grid");
});
it("DEC428: modo controlado usa estado da tela sem gravar preferência ou alterar outra fila", () => {
  const panelKey = "qa428-controlled-panel";
  localStorage.setItem(panelKey, "grid");
  const writes = vi.spyOn(Storage.prototype, "setItem");
  function ControlledPanel() {
    const [view, setView] = useState<OrderQueueView>("list");
    return (
      <OrderQueueViewControl
        label="Painel controlado"
        presentation="menu"
        storageKey={panelKey}
        view={view}
        onViewChange={setView}
      />
    );
  }
  render(
    <>
      <ControlledPanel />
      <OrderQueueViewControl label="Fila independente" />
    </>,
  );
  const panel = screen.getByRole("group", { name: "Painel controlado" });
  const queue = screen.getByRole("group", { name: "Fila independente" });
  for (const control of [panel, queue]) {
    expect(
      within(control)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Lista de uma coluna", "Grade de duas colunas"]);
  }
  expect(
    within(panel)
      .getByRole("button", { name: "Lista de uma coluna" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(
    within(panel).getByRole("button", { name: "Grade de duas colunas" }),
  );
  expect(
    within(panel)
      .getByRole("button", { name: "Grade de duas colunas" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  fireEvent.click(
    within(panel).getByRole("button", { name: "Lista de uma coluna" }),
  );
  expect(
    within(panel)
      .getByRole("button", { name: "Lista de uma coluna" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(writes).not.toHaveBeenCalled();
  expect(localStorage.getItem(panelKey)).toBe("grid");
  expect(
    within(queue)
      .getByRole("button", { name: "Grade de duas colunas" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
});
it("DEC365: formato do painel e das filas são independentes, inclusive no evento de outra aba", () => {
  const key = "alvorada_manager_panel_view";
  render(
    <>
      <OrderQueueViewControl label="Formato das filas" />
      <OrderQueueViewControl label="Formato do painel" storageKey={key} />
    </>,
  );
  const queues = screen.getByRole("group", { name: "Formato das filas" });
  const panel = screen.getByRole("group", { name: "Formato do painel" });
  fireEvent.click(
    within(panel).getByRole("button", { name: "Lista de uma coluna" }),
  );
  expect(
    within(panel)
      .getByRole("button", { name: "Lista de uma coluna" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(
    within(queues)
      .getByRole("button", { name: "Grade de duas colunas" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  act(() => {
    localStorage.setItem(key, "grid");
    window.dispatchEvent(new StorageEvent("storage", { key }));
  });
  expect(
    within(panel)
      .getByRole("button", { name: "Grade de duas colunas" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(localStorage.getItem(orderQueueViewStorageKey)).toBeNull();
});
function Fixture({
  read = () => {},
  actOnOrder = () => {},
}: {
  read?: () => void;
  actOnOrder?: () => void;
}) {
  function PrivateForm() {
    useEffect(read, []);
    return (
      <label>
        Observação
        <input defaultValue="Sem cebola" />
      </label>
    );
  }
  return (
    <>
      <OperationalPageHeader
        title="Delivery"
        viewControl={<OrderQueueViewControl />}
      />
      <OrderQueueGrid>
        {[1, 2, 3, 4].map((id) => (
          <OrderSummaryCard
            key={id}
            compact
            operational
            title={`Pedido #${id}`}
            protocol={id}
            heading={
              <OperationalOrderHeading
                name={`Cliente ${id}`}
                timestamp={Date.parse("2026-10-15T17:38:00Z")}
              />
            }
            facts={facts}
            totalCents={5300}
            tools={
              <>
                <button onClick={actOnOrder}>Imprimir {id}</button>
                <button onClick={actOnOrder}>Conversa {id}</button>
              </>
            }
            actions={<button onClick={actOnOrder}>Cancelar {id}</button>}
            footerAction={<button onClick={actOnOrder}>Aceitar {id}</button>}
            orderItems={
              <InlineOrderSection title="Pedido" summary="2 itens">
                <PrivateForm />
              </InlineOrderSection>
            }
          />
        ))}
      </OrderQueueGrid>
    </>
  );
}

describe("DEC-361 — Grade/Lista compartilhadas e expansão em largura inteira", () => {
  it.each([false, true])(
    "grade inicial, duas colunas e ações preservadas, noite=%s",
    (night) => {
      document.documentElement.classList.toggle("dark", night);
      const read = vi.fn(),
        orderAction = vi.fn();
      const { container } = render(
        <Fixture read={read} actOnOrder={orderAction} />,
      );
      const grid = container.querySelector('[data-order-queue-layout="grid"]')!;
      expect(grid.classList.contains("sm:grid-cols-2")).toBe(true);
      expect(grid.querySelectorAll("article")).toHaveLength(4);
      expect(
        screen
          .getByRole("button", { name: "Grade de duas colunas" })
          .getAttribute("aria-pressed"),
      ).toBe("true");
      expect(screen.queryByRole("link", { name: facts.phone })).toBeNull();
      fireEvent.click(
        screen.getByRole("button", { name: "Expandir pedido #1" }),
      );
      for (const name of [
        "Imprimir 1",
        "Conversa 1",
        "Cancelar 1",
        "Aceitar 1",
      ])
        fireEvent.click(screen.getByRole("button", { name }));
      expect(orderAction).toHaveBeenCalledTimes(4);
      expect(
        screen.getByRole("button", { name: "Recolher pedido #1" }),
      ).toBeTruthy();
      expect(read).not.toHaveBeenCalled();
      const card = screen.getByRole("article", { name: "Pedido #1" });
      expect(card.classList.contains("col-span-full")).toBe(true);
      expect(card.hasAttribute("data-order-card-expanded")).toBe(true);
      const tools = card.querySelector("[data-order-card-tools]")!;
      expect(tools.classList.contains("border-y")).toBe(false);
      const identification = within(card).getByText("Cliente 1");
      expect(
        identification.compareDocumentPosition(tools) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
      const phone = within(card).getByText(facts.phone);
      expect(phone.closest("[data-order-card-header-phone]")).toBeTruthy();
      expect(read).not.toHaveBeenCalled();
      expect(container.querySelector("button button,button a")).toBeNull();
    },
  );
  it("trocar formato mantém o formulário, o rascunho e a mesma montagem", () => {
    const read = vi.fn();
    render(<Fixture read={read} />);
    fireEvent.click(screen.getByRole("button", { name: "Expandir pedido #1" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Pedido #1 · 2 itens" }),
    );
    const input = screen.getByRole("textbox", { name: "Observação" });
    fireEvent.change(input, { target: { value: "Sem cebola e sem milho" } });
    fireEvent.click(
      screen.getByRole("button", { name: "Lista de uma coluna" }),
    );
    expect(screen.getByRole("textbox", { name: "Observação" })).toBe(input);
    expect(screen.getAllByText(facts.phone)).toHaveLength(4);
    fireEvent.click(
      screen.getByRole("button", { name: "Grade de duas colunas" }),
    );
    expect(screen.getByRole("textbox", { name: "Observação" })).toBe(input);
    expect((input as HTMLInputElement).value).toBe("Sem cebola e sem milho");
    expect(read).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Recolher pedido #1" }));
    expect(screen.queryByRole("textbox", { name: "Observação" })).toBeNull();
  });
  it("abrir uma seção na Lista preserva esse card ao voltar para Grade", () => {
    const read = vi.fn();
    render(<Fixture read={read} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Lista de uma coluna" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Pedido #2 · 2 itens" }),
    );
    fireEvent.change(screen.getByRole("textbox", { name: "Observação" }), {
      target: { value: "Rascunho em uso" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Grade de duas colunas" }),
    );
    expect(
      screen
        .getByRole("article", { name: "Pedido #2" })
        .hasAttribute("data-order-card-expanded"),
    ).toBe(true);
    expect(
      (screen.getByRole("textbox", { name: "Observação" }) as HTMLInputElement)
        .value,
    ).toBe("Rascunho em uso");
    expect(read).toHaveBeenCalledOnce();
  });
  it("persiste apenas o formato local e sincroniza controles sem consultar o pedido", () => {
    const read = vi.fn();
    const current = render(<Fixture read={read} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Lista de uma coluna" }),
    );
    expect(localStorage.getItem(orderQueueViewStorageKey)).toBe("list");
    expect(read).not.toHaveBeenCalled();
    current.unmount();
    render(<Fixture read={read} />);
    expect(
      screen
        .getByRole("button", { name: "Lista de uma coluna" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    act(() => {
      localStorage.setItem(orderQueueViewStorageKey, "grid");
      window.dispatchEvent(
        new StorageEvent("storage", { key: orderQueueViewStorageKey }),
      );
    });
    expect(
      screen
        .getByRole("button", { name: "Grade de duas colunas" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(read).not.toHaveBeenCalled();
  });
  it("desktop inicia em Lista; uma preferência inválida não altera dados", () => {
    viewport.mobile = false;
    localStorage.setItem(orderQueueViewStorageKey, "unknown");
    const { container } = render(<Fixture />);
    expect(
      container.querySelector('[data-order-queue-layout="list"]'),
    ).toBeTruthy();
    expect(screen.getAllByText(facts.phone)).toHaveLength(4);
    expect(
      screen.queryByRole("button", { name: /Expandir pedido/ }),
    ).toBeNull();
  });
  it("continua alternando quando o armazenamento local não pode ser gravado", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw Error("unavailable");
    });
    render(<Fixture />);
    fireEvent.click(
      screen.getByRole("button", { name: "Lista de uma coluna" }),
    );
    expect(
      screen
        .getByRole("button", { name: "Lista de uma coluna" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(
      screen.getByRole("button", { name: "Grade de duas colunas" }),
    );
    expect(
      screen
        .getByRole("button", { name: "Grade de duas colunas" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });
  it("quadros não elegíveis permanecem completos e fora da grade", () => {
    const { container } = render(
      <OrderQueueGrid disabled>
        <OrderSummaryCard operational title="Conferência" facts={facts} />
      </OrderQueueGrid>,
    );
    expect(
      container.querySelector('[data-order-queue-layout="list"]'),
    ).toBeTruthy();
    expect(screen.getByText(facts.phone)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: /Expandir pedido/ }),
    ).toBeNull();
  });
});
