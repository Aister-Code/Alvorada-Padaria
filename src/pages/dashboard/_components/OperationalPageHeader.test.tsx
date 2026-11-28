// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OperationalPageHeader } from "./OperationalPageHeader";
import { OperationalQueuePicker } from "./OperationalQueuePicker";
import { OperationalRequestNavigation } from "./OperationalRequestNavigation";
import { OperationalQueueBadge } from "./OperationalQueueBadge";
import { OrderQueueViewControl } from "@/pages/catalog/_components/OrderQueueLayout";
import { OperationalNavigationContext } from "@/auth/operationalNavigation";
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => false }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it.each([
  ["Delivery · Pedidos", "Em preparo", true],
  ["Delivery · Entregas", "Entrega", true],
  ["Balcão", "Todos do balcão", true],
  ["Mesas", "Mapa de mesas", true],
  ["Encomendas", "Em andamento", true],
  ["Produção", "Todos os postos", false],
  ["Separação e conferência", "Pedidos", false],
  ["Caixa", "A receber", false],
] as const)(
  "DEC552 reúne etapa e avisos no cabeçalho de %s",
  (title, stage, picker) => {
    const openQueue = vi.fn();
    const { container } = render(
      <OperationalRequestNavigation.Provider
        value={{
          activeQueue: "urgent",
          credential: "fixture",
          unit: "matriz",
          disabled: false,
          regularNew: 4,
          urgentCount: 1,
          urgentNew: true,
          openOrder: vi.fn(),
          openQueue,
        }}
      >
        <OperationalPageHeader
          title={title}
          requestTabs
          stageLabel={picker ? undefined : stage}
          queueControl={
            picker ? (
              <OperationalQueuePicker
                title={title}
                presentation="inline"
                value="active"
                groups={[
                  {
                    label: "Etapas",
                    options: [{ value: "active", label: stage, count: 1 }],
                  },
                ]}
                onChange={vi.fn()}
              />
            ) : undefined
          }
          navigationActions={<span />}
        />
      </OperationalRequestNavigation.Provider>,
    );
    const line = screen.getByRole("navigation", {
      name: "Etapa e pendências do módulo",
    });
    const stageCell = container.querySelector(
      "[data-operational-request-stage]",
    );
    const requests = screen.getByRole("button", { name: /^Pendências.*4/ });
    const urgent = screen.getByRole("button", { name: /^Urgente.*1/ });
    expect(Array.from(line.children)).toEqual([stageCell, requests, urgent]);
    expect(stageCell?.textContent).toContain(stage);
    expect(urgent.getAttribute("aria-pressed")).toBe("true");
    expect(
      screen.getByRole("heading", { name: title }).contains(stageCell),
    ).toBe(false);
    fireEvent.click(requests);
    fireEvent.click(urgent);
    expect(openQueue.mock.calls).toEqual([["all"], ["urgent"]]);
  },
);

it.each([false, true])(
  "DEC536 Home retorna a Pedidos preservando a saída, integrado=%s",
  (integrated) => {
    const back = vi.fn(),
      navigate = vi.fn();
    const ui = render(
      <OperationalNavigationContext.Provider
        value={{ page: "delivery", navigate }}
      >
        <OperationalPageHeader
          title="Delivery"
          home
          onBack={back}
          queueControl={integrated ? <span>Recebidos · 1</span> : undefined}
        />
      </OperationalNavigationContext.Provider>,
    );
    expect(ui.container.querySelector("[data-operational-home]")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(back).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledExactlyOnceWith("dashboard");
    expect(back.mock.invocationCallOrder[0]).toBeLessThan(
      navigate.mock.invocationCallOrder[0],
    );
  },
);
it("DEC536 conserva retorno interno e bloqueia Home durante uma operação em andamento", () => {
  const back = vi.fn(),
    navigate = vi.fn();
  const ui = render(
    <OperationalNavigationContext.Provider value={{ page: "venda", navigate }}>
      <OperationalPageHeader
        title="Editar pedido"
        onBack={back}
        backLabel="Voltar ao pedido"
      />
    </OperationalNavigationContext.Provider>,
  );
  expect(ui.container.querySelector("[data-operational-home]")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Voltar ao pedido" }));
  expect(back).toHaveBeenCalledOnce();
  expect(navigate).not.toHaveBeenCalled();
  back.mockClear();
  ui.rerender(
    <OperationalNavigationContext.Provider value={{ page: "venda", navigate }}>
      <OperationalPageHeader title="PDV" home backDisabled onBack={back} />
    </OperationalNavigationContext.Provider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
  );
  expect(back).not.toHaveBeenCalled();
  expect(navigate).not.toHaveBeenCalled();
});

it.each(["Delivery", "Balcão", "Mesas", "Encomendas"])(
  "DEC534 conserva a identidade de %s junto à seta e separa fila dos atalhos",
  (title) => {
    const back = vi.fn();
    const { container } = render(
      <OperationalPageHeader
        title={title}
        onBack={back}
        navigationActions={
          <>
            <button>Conversas</button>
            <button>Catálogo</button>
            <button>Busca</button>
            <button>Menu</button>
          </>
        }
        queueControl={
          <OperationalQueuePicker
            title={title}
            presentation="inline"
            value="ready"
            groups={[
              {
                label: "Etapas",
                options: [{ value: "ready", label: "Prontos", count: 3 }],
              },
            ]}
            onChange={vi.fn()}
          />
        }
      />,
    );
    const heading = screen.getByRole("heading", { name: title });
    expect(heading.hasAttribute("data-operational-sector-title")).toBe(true);
    expect(
      heading.closest("[data-operational-header-identity]")?.className,
    ).toContain("flex-nowrap");
    const shortcuts = container.querySelector(
      "[data-operational-header-shortcuts]",
    )!;
    expect(shortcuts.textContent).toBe("ConversasCatálogoBuscaMenu");
    expect(heading.contains(screen.getByText("Prontos"))).toBe(false);
    expect(container.querySelector("[data-order-queue-view-row]")).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(back).toHaveBeenCalledOnce();
  },
);

it.each(["Delivery", "Balcão", "Mesas", "Encomendas"])(
  "DEC380: etapa e formato têm linha própria, antes da busca de %s",
  (title) => {
    const change = vi.fn();
    const { container } = render(
      <>
        <OperationalPageHeader
          title={title}
          onBack={() => {}}
          titleControl={
            <OperationalQueuePicker
              title={title}
              value="preparing"
              groups={[
                {
                  label: "Etapas",
                  options: [
                    { value: "preparing", label: "Em preparo", count: 1 },
                  ],
                },
              ]}
              onChange={change}
              viewControl={<OrderQueueViewControl />}
              selectedAction={<button>Conversas da fila</button>}
            />
          }
        />
        <main>
          <input aria-label="Busca de pedidos" />
        </main>
      </>,
    );
    const heading = screen.getByRole("heading", { name: title });
    const row = container.querySelector("[data-order-queue-view-row]")!;
    const header = container.querySelector("header")!;
    expect(header.contains(row)).toBe(true);
    expect(heading.contains(row)).toBe(false);
    expect(
      container.querySelectorAll("[data-order-queue-view-row]"),
    ).toHaveLength(1);
    expect(row.textContent).toContain("Em preparo · 1");
    expect(
      header.compareDocumentPosition(
        screen.getByRole("textbox", { name: "Busca de pedidos" }),
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(header.className).not.toMatch(/\bfixed\b|\bsticky\b/);
    fireEvent.click(
      screen.getByRole("button", { name: "Lista de uma coluna" }),
    );
    expect(change).not.toHaveBeenCalled();
    expect(
      container.querySelectorAll("[data-order-queue-view-row]"),
    ).toHaveLength(1);
    localStorage.removeItem("alvorada_order_queue_view");
  },
);

describe("DEC-CATALOGO-349: subtítulo opcional do cabeçalho", () => {
  it("apresenta a seleção abaixo do título sem alterar back, unidade ou ações", () => {
    const back = vi.fn(),
      conversation = vi.fn();
    render(
      <OperationalPageHeader
        title="Produção"
        unit="matriz"
        onBack={back}
        subtitle={<OperationalQueueBadge label="Cozinha" />}
        actions={<button onClick={conversation}>Conversas da etapa</button>}
      />,
    );
    const heading = screen.getByRole("heading", {
      name: "Produção",
      level: 1,
    });
    const badge = heading.querySelector(
      '[data-operational-queue-badge="true"]',
    )!;
    expect(heading.textContent).toBe("ProduçãoCozinha");
    expect(badge.textContent).toBe("Cozinha");
    expect(badge.parentElement?.className).toContain("mt-1 block");
    expect(badge.parentElement?.previousElementSibling?.textContent).toBe(
      "Produção",
    );
    expect(heading.className).toContain("min-w-0");
    expect(screen.getByText("Unidade: Matriz")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Conversas da etapa" }));
    expect(back).toHaveBeenCalledOnce();
    expect(conversation).toHaveBeenCalledOnce();
    expect(document.querySelector("button button")).toBeNull();
  });

  it("o cabeçalho estático conserva sua estrutura quando não há subtítulo", () => {
    render(<OperationalPageHeader title="Central Administrativa" />);
    const heading = screen.getByRole("heading", {
      name: "Central Administrativa",
    });
    expect(heading.textContent).toBe("Central Administrativa");
    expect(heading.childElementCount).toBe(0);
    expect(heading.hasAttribute("aria-label")).toBe(false);
    expect(heading.className).toContain("min-w-min");
    expect(
      document.querySelector('[data-operational-queue-badge="true"]'),
    ).toBeNull();
  });

  it("destaca a etapa como título sem repetir a label ou fabricar uma contagem", () => {
    render(
      <OperationalPageHeader
        level="h2"
        title="A receber"
        titleControl={<OperationalQueueBadge label="A receber" />}
        actions={<button>Conversas da etapa</button>}
      />,
    );
    const heading = screen.getByRole("heading", {
      name: "A receber",
      level: 2,
    });
    expect(heading.textContent).toBe("A receber");
    expect(
      heading.querySelectorAll("[data-operational-queue-badge]"),
    ).toHaveLength(1);
    expect(heading.querySelector(".tabular-nums")).toBeNull();
    expect(
      screen.getByRole("button", { name: "Conversas da etapa" }),
    ).toBeTruthy();
  });

  it("também mantém o acionamento do título controlado quando há subtítulo", () => {
    const choose = vi.fn();
    render(
      <OperationalPageHeader
        title="Conferência"
        titleControl={<button onClick={choose}>Conferência</button>}
        subtitle={<OperationalQueueBadge label="Histórico" />}
      />,
    );
    const heading = screen.getByRole("heading", { name: "Conferência" });
    fireEvent.click(screen.getByRole("button", { name: "Conferência" }));
    expect(choose).toHaveBeenCalledOnce();
    expect(heading.textContent).toBe("ConferênciaHistórico");
    expect(document.querySelector("button button")).toBeNull();
  });
});

describe("DEC-CATALOGO-331: cabeçalho operacional sem atalhos globais duplicados", () => {
  it("DEC344 conserva back/título completo e última ferramenta Filas, sem chat global repetido", () => {
    const back = vi.fn(),
      change = vi.fn();
    render(
      <OperationalPageHeader
        title="Presencial"
        onBack={back}
        titleControl={
          <OperationalQueuePicker
            title="Presencial"
            value="open"
            groups={[
              {
                label: "Atendimento",
                options: [{ value: "open", label: "Abertos", count: 2 }],
              },
            ]}
            onChange={change}
            headerActions={<button>PDV</button>}
            selectedAction={<button>Conversas da etapa</button>}
          />
        }
      />,
    );
    const heading = screen.getByRole("heading", { name: "Presencial" });
    expect(heading.className).toContain("min-w-0");
    const tools = screen.getByRole("button", { name: "Filas de Presencial" });
    expect(heading.contains(tools)).toBe(true);
    expect(tools.parentElement?.lastElementChild).toBe(tools);
    expect(
      screen.queryByRole("button", { name: "Abrir conversas" }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(back).toHaveBeenCalledOnce();
    expect(change).not.toHaveBeenCalled();
  });
  it.each([
    "Delivery",
    "Separação e conferência",
    "Central Administrativa",
    "Usuários e Permissões",
  ])("mantém o título completo %s e o retorno existente", (title) => {
    const back = vi.fn();
    render(
      <OperationalPageHeader
        title={title}
        unit="matriz"
        onBack={back}
        activeFunction="atendimento"
      />,
    );
    expect(screen.getByRole("heading", { name: title })).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(back).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("button", { name: "Funções disponíveis" }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Compartilhar cardápio" }),
    ).toBeNull();
    expect(screen.getByText("Unidade: Matriz")).toBeTruthy();
  });
  it("preserva nível do título e ação adicional no detalhe", () => {
    const history = vi.fn();
    render(
      <OperationalPageHeader
        level="h2"
        title="Pedido recebido"
        actions={<button onClick={history}>Ver histórico</button>}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Pedido recebido", level: 2 }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver histórico" }));
    expect(history).toHaveBeenCalledOnce();
    expect(
      screen.queryByRole("button", { name: "Voltar ao Centro de Operações" }),
    ).toBeNull();
  });
  it("mantém o nome do título e o acionamento quando o título contém o seletor", () => {
    const choose = vi.fn();
    render(
      <OperationalPageHeader
        title="Delivery"
        titleControl={
          <button onClick={choose}>Delivery · Recebidos · 3</button>
        }
        actions={<button>WhatsApp</button>}
      />,
    );
    const heading = screen.getByRole("heading", { name: "Delivery", level: 1 });
    const selector = screen.getByRole("button", {
      name: "Delivery · Recebidos · 3",
    });
    expect(heading.contains(selector)).toBe(true);
    fireEvent.click(selector);
    expect(choose).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "WhatsApp" })).toBeTruthy();
  });
});
