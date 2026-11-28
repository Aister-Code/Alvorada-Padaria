// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ManagerSummary from "./ManagerSummary";
const state = vi.hoisted(() => ({
  available: true,
  orders: [] as {
    threadId: string;
    deliveryQueue?: string;
    presencialQueue?: string;
    presencialSection?: string;
  }[],
  render: vi.fn(),
}));
vi.mock("@/pages/catalog/_components/useManualOrderContacts", () => ({
  useManualOrderContacts: () =>
    state.available ? { orders: state.orders } : undefined,
}));
vi.mock("@/pages/catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: (props: {
    label: string;
    counter?: { count?: number };
  }) => {
    state.render(props);
    return (
      <button aria-label={`Conversas de ${props.label}`}>
        {props.counter?.count ?? "—"}
      </button>
    );
  },
}));
const result = {
  catalog: {
    recebido: 2,
    aceito: 1,
    emPreparo: 3,
    pronto: 4,
    entrega: 1,
    voltaLoja: 3,
    acerto: 0,
    concluido: 2,
    limited: false,
    available: true,
  },
  presencial: {
    aberto: 5,
    emPreparo: 6,
    pronto: 7,
    entregue: 2,
    concluido: 3,
    limited: false,
  },
  balcao: {
    aberto: 2,
    emPreparo: 3,
    pronto: 4,
    entregue: 1,
    concluido: 1,
    limited: false,
  },
  mesas: {
    aberto: 3,
    emPreparo: 3,
    pronto: 3,
    entregue: 1,
    concluido: 2,
    limited: false,
  },
};
beforeEach(() => {
  state.available = true;
  state.orders = [];
  state.render.mockClear();
});
afterEach(cleanup);
describe("DEC535: módulos diretos com contadores e destinos reais", () => {
  it.each([
    [
      "Delivery",
      [
        ["Recebidos", "received"],
        ["Em preparo", "preparing"],
        ["Prontos", "ready"],
        ["Entrega", "delivery"],
        ["Acerto", "settlement"],
        ["Concluídos", "completed"],
      ],
    ],
    [
      "Mesas",
      [
        ["Abertos", "open"],
        ["Em preparo", "preparing"],
        ["Prontos", "ready"],
        ["Servidos", "served"],
        ["Concluídos", "completed"],
      ],
    ],
    [
      "Balcão",
      [
        ["Abertos", "open"],
        ["Em preparo", "preparing"],
        ["Prontos", "ready"],
        ["Entregues", "delivered"],
        ["Concluídos", "completed"],
      ],
    ],
  ] as const)(
    "mantém todas as filas de %s sem expandir o módulo",
    (module, stages) => {
      const open = vi.fn();
      render(<ManagerSummary result={result} onOpenOrders={open} />);
      fireEvent.click(screen.getByRole("button", { name: module }));
      expect(
        within(screen.getByRole("region", { name: module }))
          .getAllByRole("button", { name: new RegExp(`^${module} · `) })
          .map((row) => row.getAttribute("aria-label")),
      ).toEqual(stages.map(([label]) => `${module} · ${label}`));
      for (const [label, stage] of stages) {
        fireEvent.click(
          screen.getByRole("button", { name: `${module} · ${label}` }),
        );
        expect(open).toHaveBeenLastCalledWith(
          module === "Delivery"
            ? { origin: "catalog", stage }
            : {
                origin: "presencial",
                stage,
                section: module === "Mesas" ? "mesa" : "balcao",
              },
        );
      }
      expect(screen.queryByRole("heading", { name: "Pedidos" })).toBeNull();
      expect(
        screen.queryByRole("button", {
          name: /Expandir|Lista|Grade|Opções de Pedidos/,
        }),
      ).toBeNull();
      expect(document.querySelector("button button")).toBeNull();
    },
  );
  it("DEC599 reúne contagens e conversas de retorno e conferência em Acerto", () => {
    state.orders = [
      { threadId: "return", deliveryQueue: "returning" },
      { threadId: "settle", deliveryQueue: "settlement" },
    ];
    render(
      <ManagerSummary
        result={result}
        onOpenOrders={vi.fn()}
        conversationScope={{ credential: "session", unit: "matriz" }}
      />,
    );
    expect(screen.queryByRole("button", { name: "Delivery · Volta à loja" })).toBeNull();
    const row = screen.getByRole("button", { name: "Delivery · Acerto" });
    expect(row.getAttribute("aria-description")).toBe("3 pedidos");
    expect(row.querySelector("[data-operational-stage]")?.getAttribute("data-operational-stage")).toBe("settlement");
    expect(state.render).toHaveBeenCalledWith(expect.objectContaining({
      label: "Delivery · Acerto",
      counter: { count: 2 },
      selection: { kind: "journey", view: "settlement" },
    }));
  });
  it("mantém mapa de mesas e o módulo ativo ao receber novas contagens", () => {
    const map = vi.fn();
    const ui = render(
      <ManagerSummary
        result={result}
        onOpenTables={map}
        onOpenOrders={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mesas" }));
    fireEvent.click(
      screen.getByRole("button", { name: "Mesas · Mapa de mesas" }),
    );
    expect(map).toHaveBeenCalledOnce();
    ui.rerender(
      <ManagerSummary
        result={{ ...result, mesas: { ...result.mesas, aberto: 8 } }}
        onOpenTables={map}
        onOpenOrders={vi.fn()}
      />,
    );
    expect(
      within(screen.getByRole("button", { name: "Mesas · Abertos" })).getByText(
        "8",
      ),
    ).toBeTruthy();
  });
  it("carregamento não vira zero, zero permite abrir a fila e limite mantém sinal", () => {
    const open = vi.fn();
    const ui = render(<ManagerSummary onOpenOrders={open} />);
    expect(
      screen
        .getByRole("button", { name: "Delivery · Recebidos" })
        .hasAttribute("disabled"),
    ).toBe(true);
    ui.rerender(
      <ManagerSummary
        result={{
          ...result,
          catalog: { ...result.catalog, recebido: 0, limited: true },
        }}
        onOpenOrders={open}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Delivery · Recebidos" }),
    );
    expect(open).toHaveBeenCalledOnce();
    expect(within(screen.getByRole("button", { name: "Delivery · Recebidos" })).getByText("0+")).toBeTruthy();
  });
  it("Filial preserva indisponibilidade do catálogo e acesso às próprias mesas", () => {
    render(
      <ManagerSummary
        result={{ ...result, catalog: { ...result.catalog, available: false } }}
        onOpenOrders={vi.fn()}
      />,
    );
    expect(
      screen.getByText("Pedidos online disponíveis na Matriz."),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Delivery · Recebidos" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mesas" }));
    expect(
      screen.getByRole("button", { name: "Mesas · Abertos" }),
    ).toBeTruthy();
  });
  it("conta conversas por fila, deduplica e preserva escopo sem misturar mesas e balcão", () => {
    state.orders = [
      { threadId: "a", presencialQueue: "open", presencialSection: "mesa" },
      { threadId: "a", presencialQueue: "open", presencialSection: "mesa" },
      { threadId: "b", presencialQueue: "open", presencialSection: "balcao" },
    ];
    render(
      <ManagerSummary
        result={result}
        onOpenOrders={vi.fn()}
        conversationScope={{ credential: "session", unit: "filial-1" }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mesas" }));
    expect(
      state.render.mock.calls
        .map(([p]) => p)
        .find((p) => p.label === "Mesas · Abertos"),
    ).toMatchObject({
      credential: "session",
      unit: "filial-1",
      counter: { count: 1 },
      selection: { kind: "presencial", view: "open", section: "mesa" },
    });
    expect(
      screen.getByRole("button", { name: "Conversas de Mesas · Abertos" })
        .textContent,
    ).toBe("1");
  });
  it("Encomendas abre suas filas diretamente e Mensagens não duplica o painel superior", () => {
    const enco = vi.fn(() => <div>Filas de encomendas</div>);
    render(
      <ManagerSummary
        result={result}
        encomendas={enco}
        overview={<div>Conversas pendentes</div>}
      />,
    );
    expect(screen.queryByText("Conversas pendentes")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Encomendas" }));
    expect(enco).toHaveBeenCalledWith(
      expect.objectContaining({
        expanded: true,
        presentation: "rows",
        view: "list",
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Mensagens" }));
    expect(screen.getByText("Conversas pendentes")).toBeTruthy();
    expect(screen.queryByText("Filas de encomendas")).toBeNull();
  });
});
