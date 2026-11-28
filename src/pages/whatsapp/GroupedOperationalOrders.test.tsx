// @vitest-environment jsdom
vi.mock("@/hooks/use-mobile", () => ({ useIsMobile: () => true }));
// Stage conversations has its own transport and authorization suite.
vi.mock("../catalog/_components/OperationalStageConversations", () => ({
  OperationalStageConversations: () => null,
}));
import {
  cleanup,
  fireEvent,
  render as renderWithoutSession,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import { useEffect, useState } from "react";
import type { FunctionReturnType, ApiFromModules } from "convex/server";
import { GroupedOperationalOrders } from "./GroupedOperationalOrders";
import {
  operationalSectors,
  type OperationalSector,
} from "@/convex/catalog/operationalOverviewModel";

type OverviewApi = ApiFromModules<{
  overview: typeof import("@/convex/catalog/operationalOverview");
}>["overview"];
type Row = FunctionReturnType<OverviewApi["page"]>["page"][number];

function readOrderCard(name: string) {
  return (
    screen.queryByRole("article", { name }) ??
    screen.getByRole("button", { name })
  );
}
function queryOrderCard(name: string) {
  return (
    screen.queryByRole("article", { name }) ??
    screen.queryByRole("button", { name })
  );
}
function allOrderCards(name: RegExp) {
  const cards = screen.queryAllByRole("article", { name });
  return cards.length ? cards : screen.getAllByRole("button", { name });
}
function orderPartControl(name: string) {
  const card = screen.queryByRole("article", { name });
  if (card) {
    const expand = within(card).queryByRole("button", {
      name: /^Expandir pedido/,
    });
    if (expand) fireEvent.click(expand);
    return within(card).getByRole("button", { name: /^Pedido(?:\s|$)/ });
  }
  return screen.getByRole("button", { name });
}
const transport = vi.hoisted(() => ({ read: vi.fn(), privateRead: vi.fn() }));
vi.mock("../catalog/_components/OperationalOrderContact", () => ({
  OperationalOrderContact: () => null,
}));
vi.mock("../operations/ProductionPrintControl", () => ({
  ProductionPrintControl: ({ order }: { order: { requestId: string } }) => (
    <button type="button" aria-label={`Imprimir ${order.requestId}`}>
      Imprimir ficha
    </button>
  ),
}));
vi.mock("convex/react", () => ({
  useQuery: (
    reference: Parameters<typeof getFunctionName>[0],
    args: unknown,
  ) => {
    if (args === "skip") return undefined;
    const name = getFunctionName(reference);
    const result = name.startsWith("catalog/operationalOverview:")
      ? transport.read(name, args)
      : transport.privateRead(name, args);
    return name === "catalog/operationalOverview:selectedSummary" &&
      !(result && typeof result === "object" && "requestId" in result)
      ? undefined
      : result;
  },
}));
const scope = {
  credential: "a".repeat(64),
  audience: "operator" as const,
  view: "all" as const,
};
function row(sector: OperationalSector, n: number): Row {
  return {
    requestId: `request-${n}` as Row["requestId"],
    protocol: `#${String(n).padStart(6, "0")}`,
    submittedAt: n,
    fulfillment: "delivery",
    totalCents: 5300,
    quantity: 1,
    contactName: "Cliente fictício",
    stage: sector === "arquivo" ? "cancelled" : "accepted",
    workState: sector === "arquivo" ? "cancelled" : "accepted",
    serviceConfirmed: false,
    financialState: undefined,
    sector,
    sectors:
      sector === "preparo"
        ? [
            {
              sector: "cozinha",
              state: "in_progress",
              completedItems: 0,
              totalItems: 1,
            },
            {
              sector: "atendimento",
              state: "pending",
              completedItems: 0,
              totalItems: 1,
            },
          ]
        : [],
  };
}
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);
function allSectors() {
  transport.read.mockImplementation((name, args) =>
    name.endsWith(":counts")
      ? operationalSectors.map((sector) => ({ sector, count: 1 }))
      : {
          page: [row(args.sector, operationalSectors.indexOf(args.sector) + 1)],
          isDone: true,
          continueCursor: "",
        },
  );
}
describe("DEC-CATALOGO-332: hierarquia de setores preserva cards e paginação", () => {
  it("DEC344 oferece impressão no recebido e após aceite, sem oferecer no cancelado", () => {
    const entries = [
      {
        ...row("atendimento", 1),
        stage: "submitted" as const,
        workState: "received" as const,
      },
      row("atendimento", 2),
      {
        ...row("atendimento", 3),
        stage: "cancelled" as const,
        workState: "cancelled" as const,
      },
    ];
    transport.read.mockImplementation((name, args) =>
      name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count: sector === "atendimento" ? 3 : 0,
          }))
        : {
            page: args.sector === "atendimento" ? entries : [],
            isDone: true,
            continueCursor: "",
          },
    );
    const select = vi.fn();
    render(
      <GroupedOperationalOrders
        scope={scope}
        onSelect={select}
        renderExpanded={() => <p>Conteúdo autorizado</p>}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Imprimir request-1" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Imprimir request-3" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Imprimir request-2" }));
    expect(select).not.toHaveBeenCalled();
    expect(
      orderPartControl("Pedido #000002").getAttribute("aria-expanded"),
    ).toBe("false");
  });
  it("DEC-340 elimina faixas de jornada do resumo interno e conserva alerta do cancelado", () => {
    allSectors();
    const { container } = render(
      <GroupedOperationalOrders
        scope={scope}
        onSelect={vi.fn()}
        renderExpanded={() => <p>Conteúdo autorizado</p>}
      />,
    );
    expect(
      screen.queryByRole("list", { name: "Resumo das etapas do pedido" }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Finalizados e cancelados" }),
    );
    expect(screen.getByRole("alert").textContent).toBe("Pedido cancelado");
    expect(
      screen.queryByRole("list", { name: "Resumo das etapas do pedido" }),
    ).toBeNull();
    expect(container.querySelector("button button")).toBeNull();
  });
  it("mostra setores em ordem, arquivo recolhido e só uma ocorrência de cada pedido", () => {
    allSectors();
    render(<GroupedOperationalOrders scope={scope} onSelect={vi.fn()} />);
    expect(
      screen
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual([
      "Atendimento1",
      "Preparo1",
      "Separação e conferência1",
      "Expedição1",
      "Entregas1",
      "Caixa1",
      "Finalizados e cancelados1",
    ]);
    expect(allOrderCards(/^Pedido #/)).toHaveLength(6);
    const archive = screen.getByRole("button", {
      name: "Finalizados e cancelados",
    });
    expect(archive.getAttribute("aria-expanded")).toBe("false");
    expect(
      transport.read.mock.calls.some(
        ([name, args]) => name.endsWith(":page") && args.sector === "arquivo",
      ),
    ).toBe(false);
    fireEvent.click(archive);
    expect(archive.getAttribute("aria-expanded")).toBe("true");
    expect(allOrderCards(/^Pedido #/)).toHaveLength(7);
    expect(screen.getByText("Pedido cancelado")).toBeTruthy();
  });
  it("contagem é total do backend e carregar outra página não repete o cabeçalho", () => {
    const onSelect = vi.fn();
    transport.read.mockImplementation((name, args) =>
      name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count: sector === "atendimento" ? 23 : 0,
          }))
        : args.paginationOpts.cursor
          ? { page: [row("atendimento", 2)], isDone: true, continueCursor: "" }
          : {
              page: [row("atendimento", 1)],
              isDone: false,
              continueCursor: "native-cursor",
            },
    );
    render(<GroupedOperationalOrders scope={scope} onSelect={onSelect} />);
    expect(
      screen.getByRole("heading", { name: "Atendimento · 23 pedidos" }),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Carregar mais de Atendimento" }),
    );
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
    expect(allOrderCards(/^Pedido #/)).toHaveLength(2);
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/operationalOverview:page",
      {
        credential: scope.credential,
        unit: "matriz",
        mode: "atendimento",
        sector: "atendimento",
        paginationOpts: { numItems: 20, cursor: "native-cursor" },
      },
    );
    fireEvent.click(orderPartControl("Pedido #000002"));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("request-2");
  });
  it("não repete etapas fora do Histórico e mantém cores dia/noite no título do setor", () => {
    allSectors();
    render(<GroupedOperationalOrders scope={scope} onSelect={vi.fn()} />);
    const preparing = within(screen.getByRole("region", { name: "Preparo" }));
    expect(preparing.queryByText("Cozinha")).toBeNull();
    expect(preparing.queryByText("Separação")).toBeNull();
    expect(
      preparing.getAllByRole("article", { name: /^Pedido #/ }),
    ).toHaveLength(1);
    expect(preparing.getByRole("heading").className).toContain(
      "dark:text-[#e5d797]",
    );
    expect(
      preparing.getByRole("article", { name: /^Pedido #/ }).className,
    ).toContain("bg-white");
    expect(
      preparing.getByRole("article", { name: /^Pedido #/ }).className,
    ).not.toContain("text-[#685c20]");
  });
  it("não lê endpoint operacional para visitante e mantém estados vazio/carregando", () => {
    const view = render(
      <GroupedOperationalOrders
        scope={{ ...scope, audience: "customer" }}
        onSelect={vi.fn()}
      />,
    );
    expect(transport.read).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain(
      "Acesso não autorizado",
    );
    transport.read.mockReturnValue(undefined);
    view.rerender(
      <GroupedOperationalOrders scope={scope} onSelect={vi.fn()} />,
    );
    expect(screen.getByRole("status").textContent).toBe("Carregando...");
    transport.read.mockReturnValue(
      operationalSectors.map((sector) => ({ sector, count: 0 })),
    );
    view.rerender(
      <GroupedOperationalOrders scope={scope} onSelect={vi.fn()} />,
    );
    expect(screen.getByText("Nenhum pedido em andamento")).toBeTruthy();
  });
});

describe("DEC-CATALOGO-333: expansão única permanece na fila", () => {
  it("mantém o pedido aberto e seu contexto quando muda de setor, sem duplicar card", () => {
    const selected = row("atendimento", 1);
    let moved = false;
    const mounted = vi.fn();
    function Detail({ id }: { id: Row["requestId"] }) {
      useEffect(() => {
        mounted(id);
      }, [id]);
      return (
        <label>
          Rascunho
          <input defaultValue="" />
        </label>
      );
    }
    function Harness() {
      const [id, setId] = useState<Row["requestId"] | null>(null);
      return (
        <GroupedOperationalOrders
          scope={scope}
          expandedId={id}
          onSelect={(next) =>
            setId((current) => (current === next ? null : next))
          }
          renderExpanded={(requestId) => <Detail id={requestId} />}
        />
      );
    }
    transport.read.mockImplementation((name, args) =>
      name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count: sector === (moved ? "preparo" : "atendimento") ? 1 : 0,
          }))
        : {
            page:
              args.sector === (moved ? "preparo" : "atendimento")
                ? [selected]
                : [],
            isDone: true,
            continueCursor: "",
          },
    );
    const view = render(<Harness />);
    expect(mounted).not.toHaveBeenCalled();
    // DEC-340: the redundant journey strip no longer exists on the card.
    expect(view.container.querySelector("ol")).toBeNull();
    expect(mounted).not.toHaveBeenCalled();
    expect(
      transport.read.mock.calls.every(([name]) =>
        name.startsWith("catalog/operationalOverview:"),
      ),
    ).toBe(true);
    fireEvent.click(orderPartControl("Pedido #000001"));
    fireEvent.change(screen.getByRole("textbox", { name: "Rascunho" }), {
      target: { value: "Conferir observação" },
    });
    expect(mounted).toHaveBeenCalledOnce();
    moved = true;
    view.rerender(<Harness />);
    expect(
      screen.getAllByRole("article", { name: "Pedido #000001" }),
    ).toHaveLength(1);
    expect(
      (screen.getByRole("textbox", { name: "Rascunho" }) as HTMLInputElement)
        .value,
    ).toBe("Conferir observação");
    expect(mounted).toHaveBeenCalledOnce();
    expect(
      within(screen.getByRole("region", { name: "Atendimento" }))
        .getByRole("button", { name: /^Pedido(?:\s|$)/ })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    fireEvent.click(orderPartControl("Pedido #000001"));
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("region", { name: "Atendimento" })).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Preparo" }))
        .getByRole("button", { name: /^Expandir pedido/ })
        .getAttribute("aria-expanded"),
    ).toBe("false");
  });
  it("preserva seleção da página seguinte se a primeira página se esvazia e vira isDone", () => {
    const first = row("atendimento", 1),
      second = row("atendimento", 2);
    let changed = false;
    const mounted = vi.fn();
    function Detail({ id }: { id: Row["requestId"] }) {
      useEffect(() => {
        mounted(id);
      }, [id]);
      return <p>Detalhe {id}</p>;
    }
    function Harness() {
      const [id, setId] = useState<Row["requestId"] | null>(null);
      return (
        <GroupedOperationalOrders
          scope={scope}
          expandedId={id}
          onSelect={(next) =>
            setId((current) => (current === next ? null : next))
          }
          renderExpanded={(requestId) => <Detail id={requestId} />}
        />
      );
    }
    transport.read.mockImplementation((name, args) =>
      name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count:
              sector === "atendimento"
                ? changed
                  ? 0
                  : 2
                : sector === "preparo" && changed
                  ? 1
                  : 0,
          }))
        : name === "catalog/operationalOverview:selectedSummary"
          ? undefined
          : args.sector === "preparo" && changed
            ? { page: [second], isDone: true, continueCursor: "" }
            : args.paginationOpts.cursor
              ? {
                  page: changed ? [] : [second],
                  isDone: true,
                  continueCursor: "",
                }
              : {
                  page: changed ? [] : [first],
                  isDone: changed,
                  continueCursor: "native-next",
                },
    );
    const view = render(<Harness />);
    fireEvent.click(
      screen.getByRole("button", { name: "Carregar mais de Atendimento" }),
    );
    fireEvent.click(orderPartControl("Pedido #000002"));
    expect(mounted).toHaveBeenCalledExactlyOnceWith("request-2");
    changed = true;
    view.rerender(<Harness />);
    expect(screen.getByText("Detalhe request-2")).toBeTruthy();
    expect(
      screen.getAllByRole("article", { name: "Pedido #000002" }),
    ).toHaveLength(1);
    expect(mounted).toHaveBeenCalledOnce();
    expect(
      transport.read.mock.calls.some(
        ([name, args]) =>
          name.endsWith(":page") &&
          args.sector === "atendimento" &&
          args.paginationOpts.cursor === "native-next",
      ),
    ).toBe(true);
  });
  it("ao selecionar outro pedido desmonta apenas o anterior e abre um único contexto", () => {
    const first = row("atendimento", 1),
      second = row("atendimento", 2);
    function Harness() {
      const [id, setId] = useState<Row["requestId"] | null>(null);
      return (
        <GroupedOperationalOrders
          scope={scope}
          expandedId={id}
          onSelect={(next) => setId(next)}
          renderExpanded={(requestId) => <p>Contexto {requestId}</p>}
        />
      );
    }
    transport.read.mockImplementation((name) =>
      name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count: sector === "atendimento" ? 2 : 0,
          }))
        : { page: [first, second], isDone: true, continueCursor: "" },
    );
    render(<Harness />);
    fireEvent.click(orderPartControl("Pedido #000001"));
    fireEvent.click(orderPartControl("Pedido #000002"));
    expect(screen.queryByText("Contexto request-1")).toBeNull();
    expect(screen.getByText("Contexto request-2")).toBeTruthy();
    expect(
      screen
        .getAllByRole("button", { name: /^Pedido(?:\s|$)/ })
        .filter((button) => button.getAttribute("aria-expanded") === "true"),
    ).toHaveLength(1);
  });
});

describe("DEC-CATALOGO-335: resumo e busca na consulta por setores", () => {
  it("DEC-342 vinte cards usam só a projeção leve; revisão abre Pedido sem carregar Entrega ou Histórico", () => {
    const entries = Array.from({ length: 20 }, (_, i) => ({
      ...row("atendimento", i + 1),
      stage: "submitted" as const,
      workState: "received" as const,
      cardSummary: {
        itemSummary: "1 × Pizza",
        itemCount: 1,
        basketNumbers: [],
        phone: "(69) 99999-0000",
        payment: {
          method: "credit",
          collectionAt: "delivery" as const,
          cashChange: null,
          cashTenderCents: null,
          changeCents: null,
        },
      },
      acceptance: { version: 1, canAccept: true },
    }));
    transport.read.mockImplementation((name, args) =>
      name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count: sector === "atendimento" ? entries.length : 0,
          }))
        : {
            page: args.sector === "atendimento" ? entries : [],
            isDone: true,
            continueCursor: "",
          },
    );
    render(
      <GroupedOperationalOrders
        scope={scope}
        onSelect={vi.fn()}
        renderFooterAction={(_id, _review, onReview) => (
          <button type="button" onClick={onReview}>
            Revisar pedido
          </button>
        )}
      />,
    );
    expect(screen.getAllByRole("article", { name: /^Pedido #/ })).toHaveLength(
      20,
    );
    expect(transport.privateRead).not.toHaveBeenCalled();
    const card = within(readOrderCard("Pedido #000001"));
    expect(card.queryByText("(69) 99999-0000")).toBeNull();
    orderPartControl("Pedido #000001");
    expect(card.getByText("(69) 99999-0000")).toBeTruthy();
    expect(card.getByText("Crédito · na entrega")).toBeTruthy();
    expect(card.queryByRole("button", { name: "Pedido #000001" })).toBeNull();
    fireEvent.click(card.getByRole("button", { name: "Revisar pedido" }));
    expect(
      card
        .getByRole("button", { name: /^Pedido(?: #[^\s]+ ·)? 01 item$/ })
        .getAttribute("aria-expanded"),
    ).toBe("true");
    expect(
      card
        .getByRole("button", { name: "Entrega" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(
      card
        .getByRole("button", { name: "Histórico do pedido" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    const privateReads = new Set(transport.privateRead.mock.calls.map(([name]) => name));
    expect(privateReads).toEqual(new Set([
      "operations/orderPayment:detail",
      "operations/changes:detail",
      "catalog/tracking:operatorDetail",
      "operations/preparationReturns:availability",
    ]));
    expect(card.getByText("Crédito · na entrega")).toBeTruthy();
  });
  it("DEC-371 mostra nome, horário, quantidade expansível e valor sem reativar cestinhas históricas", () => {
    const summary = {
      ...row("atendimento", 1),
      stage: "submitted" as const,
      workState: "received" as const,
      cardSummary: {
        itemSummary: "1 × Pizza M — Calabresa",
        itemCount: 1,
        basketNumbers: ["07"],
      },
      acceptance: { version: 5, canAccept: true },
    };
    const onSelect = vi.fn();
    transport.read.mockImplementation((name) =>
      name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count: sector === "atendimento" ? 1 : 0,
          }))
        : { page: [summary], isDone: true, continueCursor: "" },
    );
    render(
      <GroupedOperationalOrders
        scope={scope}
        onSelect={onSelect}
        renderExpanded={() => <p>Detalhes</p>}
        renderFooterAction={(_id, review, onReview) => (
          <button type="button" onClick={onReview}>
            Revisar versão {review.version}
          </button>
        )}
      />,
    );
    expect(screen.getByText("Cliente fictício")).toBeTruthy();
    expect(screen.queryByText("1 × Pizza M — Calabresa")).toBeNull();
    expect(
      screen
        .getByRole("button", { name: "Expandir pedido #000001" })
        .getAttribute("aria-expanded"),
    ).toBe("false");
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "catalog/tracking:operatorDetail",
      ),
    ).toBe(false);
    expect(screen.queryByText("Cestinha · 07")).toBeNull();
    expect(screen.getByText("R$ 53,00")).toBeTruthy();
    const card = readOrderCard("Pedido #000001");
    expect(card.querySelector("[data-order-feedback-number]")?.textContent).toMatch(/000001/);
    expect(screen.queryByText(/Próximo ·|Pedido aceito —/)).toBeNull();
    expect(
      orderPartControl("Pedido #000001").getAttribute("aria-expanded"),
    ).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Revisar versão 5" }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith("request-1");
  });
  it("envia a busca para contagem e todas as páginas, e troca da consulta remove a página antiga", () => {
    transport.read.mockImplementation((name, args) =>
      name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count: sector === "atendimento" ? 2 : 0,
          }))
        : {
            page: [
              row(
                "atendimento",
                args.search === "69999990000"
                  ? 3
                  : args.paginationOpts.cursor
                    ? 2
                    : 1,
              ),
            ],
            isDone:
              Boolean(args.paginationOpts.cursor) ||
              args.search === "69999990000",
            continueCursor: "second",
          },
    );
    const props = {
      scope,
      onSelect: vi.fn(),
      renderExpanded: () => <p>Detalhes</p>,
    };
    const view = render(
      <GroupedOperationalOrders {...props} search="Cliente" />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Carregar mais de Atendimento" }),
    );
    expect(readOrderCard("Pedido #000002")).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/operationalOverview:page",
      expect.objectContaining({
        search: "Cliente",
        paginationOpts: { numItems: 20, cursor: "second" },
      }),
    );
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/operationalOverview:counts",
      expect.objectContaining({ search: "Cliente" }),
    );
    view.rerender(<GroupedOperationalOrders {...props} search="69999990000" />);
    expect(queryOrderCard("Pedido #000002")).toBeNull();
    expect(readOrderCard("Pedido #000003")).toBeTruthy();
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/operationalOverview:page",
      expect.objectContaining({
        search: "69999990000",
        paginationOpts: { numItems: 20, cursor: null },
      }),
    );
  });
});

import { OperatorContext } from "@/auth/sessionCredential";
function render(ui: import("react").ReactNode) {
  return renderWithoutSession(ui, {
    wrapper: ({ children }) => (
      <OperatorContext.Provider
        value={{
          credential: scope.credential,
          ready: true,
          operator: {
            operatorId: "test-operator",
            name: "Operador fictício",
            role: "gerente",
            units: ["matriz"],
          },
          login: () => {},
          logout: async () => {},
        }}
      >
        {children}
      </OperatorContext.Provider>
    ),
  });
}

it("DEC480 WhatsApp renova ficha no setor original sem duplicar no destino", () => {
  const initial = row("atendimento", 1),
    updated = {
      ...initial,
      totalCents: 6900,
      quantity: 2,
      sector: "preparo" as const,
    };
  let moved = false;
  transport.read.mockImplementation((name, args) =>
    name.endsWith(":selectedSummary")
      ? updated
      : name.endsWith(":counts")
        ? operationalSectors.map((sector) => ({
            sector,
            count: sector === (moved ? "preparo" : "atendimento") ? 1 : 0,
          }))
        : {
            page:
              args.sector === (moved ? "preparo" : "atendimento")
                ? [moved ? updated : initial]
                : [],
            isDone: true,
            continueCursor: "",
          },
  );
  function Harness() {
    const [id, setId] = useState<Row["requestId"] | null>(null);
    return (
      <GroupedOperationalOrders
        scope={scope}
        expandedId={id}
        onSelect={setId}
        renderExpanded={() => (
          <input
            aria-label="Rascunho da consulta"
            defaultValue="Escolha mantida"
          />
        )}
      />
    );
  }
  const ui = render(<Harness />);
  fireEvent.click(orderPartControl("Pedido #000001"));
  const draft = screen.getByLabelText("Rascunho da consulta");
  moved = true;
  ui.rerender(<Harness />);
  expect(screen.getByLabelText("Rascunho da consulta")).toBe(draft);
  expect(allOrderCards(/Pedido #000001/)).toHaveLength(1);
  expect(readOrderCard("Pedido #000001").textContent).toMatch(/69,00/);
});
