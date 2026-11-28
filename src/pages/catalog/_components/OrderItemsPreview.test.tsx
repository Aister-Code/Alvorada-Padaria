// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getFunctionName } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import type { BagResolvedItem } from "@/convex/catalog/bagContracts";
import {
  BasketOrderItemsSection,
  CatalogOrderItemsSection,
  CatalogPreparationItemsSection,
  ChangesOrderItemsSection,
  KnownOrderItemsSection,
  PresencialOrderItemsSection,
  PresencialPreparationItemsSection,
  TableOrderItemsSection,
} from "./OrderItemsPreview";
import { OrderSummaryCard } from "./OrderSummaryCard";
import { OperationalItemCard } from "./OperationalItemCard";

const transport = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
const scope = { credential: "fixture-credential", unit: "matriz" };
const requestId = "request" as Id<"catalogOrderRequests">;
const pedidoId = "order" as Id<"pedidos">;
const option = {
  id: "size" as Id<"productOptions">,
  key: "pizza-m",
  label: "Média",
  type: "tamanho" as const,
  metadata: null,
  version: "1",
};
const pizza: BagResolvedItem = {
  itemKey: "pizza",
  productId: "pizza" as Id<"products">,
  productKey: "pizza",
  name: "Pizza dois sabores",
  saleUnit: "unidade",
  description: "Pizza",
  categoryId: "pizzas" as Id<"categories">,
  categoryName: "Pizzas",
  productVersion: "1",
  categoryVersion: "1",
  origin: "produzido",
  productionSector: "cozinha",
  documentVersion: "1",
  availabilityVersion: "1",
  quantity: 2,
  note: "Embalar separadamente",
  option: null,
  legacySizeLabel: null,
  baseCents: 5000,
  unitCents: 5000,
  totalCents: 10000,
  upgrade: null,
  complements: [],
  pizza: {
    size: "M",
    kind: "salgada",
    policy: "media_arredondada_050",
    border: {
      id: "border" as Id<"commercialUpgrades">,
      key: "borda",
      name: "Catupiry",
      amountCents: 500,
      version: "1",
      linkVersion: "1",
    },
    flavors: [
      {
        id: "calabresa" as Id<"products">,
        key: "calabresa",
        name: "Pizza Calabresa",
        description: "Muçarela, calabresa e cebola",
        unitCents: 5000,
        productVersion: "1",
        configurationVersion: "1",
        availabilityVersion: "1",
        option,
        removals: [
          {
            id: "cebola" as Id<"complementItems">,
            key: "cebola",
            name: "Cebola",
            version: "1",
          },
        ],
      },
      {
        id: "frango" as Id<"products">,
        key: "frango",
        name: "Pizza Frango",
        description: "Frango e milho",
        unitCents: 5000,
        productVersion: "1",
        configurationVersion: "1",
        availabilityVersion: "1",
        option,
        removals: [],
      },
    ],
  },
};
beforeEach(() => {
  transport.read.mockReset();
  transport.read.mockImplementation((name: string) =>
    name === "catalog/tracking:operatorDetail"
      ? { receipt: { bag: { items: [pizza] } } }
      : name === "venda/presencial:detail"
        ? {
            observacoes: "Entregar no balcão",
            itens: [{ id: "item", configuration: pizza }],
          }
        : name === "venda/mesas:detail"
          ? { items: [{ id: "item", configuration: pizza }] }
          : name === "operations/changes:detail"
            ? { items: [{ key: "item", configuration: pizza }] }
            : undefined,
  );
});
afterEach(cleanup);
it("DEC472 apresenta quantidade subtotal e observação sem receita na primeira expansão do Balcão", () => {
  transport.read.mockImplementation((name) =>
    name === "venda/presencial:detail"
      ? {
          status: "aberto",
          observacoes: "Entregar no balcão",
          itens: [
            {
              id: "item",
              nome: "Pizza",
              quantidade: 2,
              preco: 50,
              subtotal: 100,
              status: "aguardando",
              configuration: pizza,
            },
          ],
        }
      : undefined,
  );
  render(
    <OrderSummaryCard
      operational
      counterSheet
      title="Pedido #24"
      protocol="24"
      orderItems={
        <PresencialOrderItemsSection
          scope={scope}
          pedidoId={pedidoId}
          count={2}
        />
      }
    />,
  );
  expect(screen.queryByText("Embalar separadamente")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Expandir pedido #24" }));
  expect(screen.getByRole("button", { name: "Editar Pizza M" })).toBeTruthy();
  expect(screen.getByText(/Embalar separadamente/)).toBeTruthy();
  expect(screen.queryByText("Muçarela, calabresa e cebola")).toBeNull();
  expect(screen.getByText(/R\$.*100,00/)).toBeTruthy();
});

it("DEC-348: receita registrada de produto comum apresenta Retiradas uma única vez", () => {
  const common: BagResolvedItem = {
    ...pizza,
    name: "Hambúrguer fictício",
    pizza: null,
    complements: [
      {
        groupId: "removals" as Id<"complementGroups">,
        groupKey: "removals",
        groupName: "Quer tirar algo?",
        itemId: "onion" as Id<"complementItems">,
        itemKey: "onion",
        name: "Cebola",
        quantity: 1,
        scope: "product",
        operation: "removal",
        unitCents: 0,
        groupVersion: "1",
        itemVersion: "1",
        linkVersion: "1",
      },
    ],
  };
  render(<OperationalItemCard item={common} showPrice />);
  expect(screen.getAllByText(/^Retiradas:?$/)).toHaveLength(1);
  expect(screen.queryByRole("heading", { name: "Retiradas" })).toBeNull();
  expect(screen.getByText("Sem cebola", { exact: false })).toBeTruthy();
  expect(screen.getByText(common.note, { exact: false })).toBeTruthy();
  expect(common.complements[0].operation).toBe("removal");
});

describe("DEC486 apenas versões vigentes e escolhas sem títulos repetidos", () => {
  function configured(
    key: string,
    note: string,
    ingredient: string,
  ): BagResolvedItem {
    const removal: BagResolvedItem["complements"][number] = {
      groupId: "removals" as Id<"complementGroups">,
      groupKey: "removals",
      groupName: "Quer tirar algo?",
      itemId: ingredient as Id<"complementItems">,
      itemKey: ingredient,
      name: ingredient,
      quantity: 1,
      scope: "product",
      operation: "removal",
      unitCents: 0,
      groupVersion: "1",
      itemVersion: "1",
      linkVersion: "1",
    };
    return {
      ...pizza,
      itemKey: key,
      name: "Misto Quente",
      pizza: null,
      quantity: 1,
      note,
      unitCents: 900,
      totalCents: 900,
      complements: [
        removal,
        {
          ...removal,
          groupId: "additions" as Id<"complementGroups">,
          groupKey: "additions",
          groupName: "Adicionais",
          operation: "addition",
          name: "Bacon",
          quantity: 2,
        },
      ],
    };
  }
  it.each(
    ["counter", "full"].flatMap((mode) =>
      [false, true].map((night) => [mode, night] as const),
    ),
  )(
    "%s omite cancelado sem juntar dois ativos do mesmo produto; noite=%s",
    (mode, night) => {
      document.documentElement.classList.toggle("dark", night);
      const current = configured(
        "current",
        "Ovo no lugar do presunto",
        "Orégano",
      );
      const other = configured("other", "Embalar separado", "Cebola");
      const data = {
        status: "aberto",
        itens: [
          {
            id: "old",
            nome: "Misto Quente",
            quantidade: 1,
            preco: 9,
            subtotal: 9,
            status: "cancelado",
            configuration: configured(
              "old",
              "Versão anterior preservada",
              "Presunto",
            ),
          },
          {
            id: "current",
            nome: "Misto Quente",
            quantidade: 1,
            preco: 9,
            subtotal: 9,
            status: "aguardando",
            configuration: current,
          },
          {
            id: "other",
            nome: "Misto Quente",
            quantidade: 1,
            preco: 9,
            subtotal: 9,
            status: "pronto",
            configuration: other,
          },
        ],
      };
      transport.read.mockImplementation((name) =>
        name === "venda/presencial:detail" ? data : undefined,
      );
      if (mode === "counter")
        render(
          <OrderSummaryCard
            operational
            counterSheet
            revealDetails
            title="Pedido #486"
            totalCents={1800}
            orderItems={
              <PresencialOrderItemsSection
                scope={scope}
                pedidoId={pedidoId}
                count={2}
              />
            }
          />,
        );
      else
        render(
          <PresencialOrderItemsSection
            scope={scope}
            pedidoId={pedidoId}
            count={2}
            open
          />,
        );
      expect(screen.queryByText(/Versão anterior preservada/)).toBeNull();
      expect(screen.getAllByText("Misto Quente", { exact: true })).toHaveLength(
        2,
      );
      const rows =
        mode === "counter"
          ? screen.getAllByRole("button", { name: "Editar Misto Quente" })
          : screen
              .getAllByText("Misto Quente", { exact: true })
              .map((node) => node.closest("article")!);
      for (const row of rows) {
        expect(row.textContent?.match(/Retiradas:/g) ?? []).toHaveLength(1);
        expect(row.textContent?.match(/Adicionais:/g) ?? []).toHaveLength(1);
      }
      expect(screen.getByText(/Ovo no lugar do presunto/)).toBeTruthy();
      expect(screen.getByText(/Embalar separado/)).toBeTruthy();
      expect(data.itens.map((item) => item.id)).toEqual([
        "old",
        "current",
        "other",
      ]);
      expect(data.itens[0].status).toBe("cancelado");
      document.documentElement.classList.remove("dark");
    },
  );
  it("preserva as mesmas retiradas nas duas metades e a borda cadastrada", () => {
    const item = {
      ...pizza,
      pizza: {
        ...pizza.pizza!,
        flavors: pizza.pizza!.flavors.map((flavor) => ({
          ...flavor,
          removals: pizza.pizza!.flavors[0].removals,
        })),
      },
    };
    transport.read.mockImplementation((name) =>
      name === "venda/presencial:detail"
        ? {
            status: "aberto",
            itens: [
              {
                id: "pizza",
                nome: item.name,
                quantidade: 2,
                preco: 50,
                subtotal: 100,
                status: "aguardando",
                configuration: item,
              },
            ],
          }
        : undefined,
    );
    render(
      <OrderSummaryCard
        operational
        counterSheet
        revealDetails
        title="Pedido"
        orderItems={
          <PresencialOrderItemsSection scope={scope} pedidoId={pedidoId} />
        }
      />,
    );
    const row = screen.getByRole("button", { name: "Editar Pizza M" });
    expect(
      Array.from(row.querySelectorAll("[data-order-item-detail-context]")).map(
        (element) => element.textContent,
      ),
    ).toEqual(["1ª metade · Calabresa", "2ª metade · Frango"]);
    expect(
      Array.from(row.querySelectorAll("[data-order-item-detail-row]")).filter(
        (element) => element.textContent === "Retiradas: Sem cebola",
      ),
    ).toHaveLength(2);
    expect(row.textContent).toContain("Borda: Catupiry");
    expect(row.textContent?.match(/Sem cebola/g) ?? []).toHaveLength(2);
  });
  it("o adaptador de Mesas não reintroduz linhas canceladas", () => {
    const active = configured("current", "Consumo atual", "Orégano");
    transport.read.mockImplementation((name) =>
      name === "venda/mesas:detail"
        ? {
            items: [
              {
                id: "old",
                status: "cancelado",
                configuration: configured(
                  "old",
                  "Consumo anterior",
                  "Presunto",
                ),
              },
              { id: "current", status: "ativo", configuration: active },
            ],
          }
        : undefined,
    );
    render(
      <TableOrderItemsSection
        scope={scope}
        id={"account" as Id<"presencialComandas">}
        open
      />,
    );
    expect(screen.queryByText(/Consumo anterior/)).toBeNull();
    expect(screen.getByText(/Consumo atual/)).toBeTruthy();
    expect(screen.getAllByText("Misto Quente", { exact: true })).toHaveLength(
      1,
    );
  });
});

describe("DEC-CATALOGO-337 — Pedido independente com leituras existentes", () => {
  it.each([
    [
      "catálogo",
      (actions: ReactNode) => (
        <CatalogOrderItemsSection
          scope={scope}
          requestId={requestId}
          count={2}
          actions={actions}
        />
      ),
    ],
    [
      "balcão",
      (actions: ReactNode) => (
        <PresencialOrderItemsSection
          scope={scope}
          pedidoId={pedidoId}
          count={2}
          actions={actions}
        />
      ),
    ],
    [
      "mesa",
      (actions: ReactNode) => (
        <TableOrderItemsSection
          scope={scope}
          id={"table" as never}
          count={2}
          actions={actions}
        />
      ),
    ],
    [
      "configuração",
      (actions: ReactNode) => (
        <ChangesOrderItemsSection
          scope={{ ...scope, mode: "atendimento" }}
          order={{ kind: "catalog", requestId }}
          count={2}
          actions={actions}
        />
      ),
    ],
    [
      "produção catálogo",
      (actions: ReactNode) => (
        <CatalogPreparationItemsSection
          scope={{ ...scope, sector: "cozinha" } as never}
          orderId={"work" as never}
          count={2}
          actions={actions}
        />
      ),
    ],
    [
      "produção presencial",
      (actions: ReactNode) => (
        <PresencialPreparationItemsSection
          scope={{ ...scope, sector: "cozinha" } as never}
          pedidoId={pedidoId}
          count={2}
          actions={actions}
        />
      ),
    ],
    [
      "cestinhas",
      (actions: ReactNode) => (
        <BasketOrderItemsSection
          scope={scope}
          order={{ kind: "catalog", requestId }}
          count={2}
          actions={actions}
        />
      ),
    ],
    [
      "snapshot",
      (actions: ReactNode) => (
        <KnownOrderItemsSection
          items={[{ key: "known", name: "Item", quantity: 2 }]}
          count={2}
          actions={actions}
        />
      ),
    ],
  ] as const)(
    "DEC-344 %s repassa atalhos sem abrir leitura ou aninhá-los no expansor",
    (_, section) => {
      const add = vi.fn(),
        edit = vi.fn();
      render(
        section(
          <>
            <button onClick={add}>Adicionar produto</button>
            <button onClick={edit}>Editar pedido</button>
          </>,
        ),
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Adicionar produto" }),
      );
      fireEvent.click(screen.getByRole("button", { name: "Editar pedido" }));
      expect(add).toHaveBeenCalledOnce();
      expect(edit).toHaveBeenCalledOnce();
      expect(transport.read).not.toHaveBeenCalled();
      expect(
        screen
          .getByRole("button", { name: "Pedido 02 itens" })
          .getAttribute("aria-expanded"),
      ).toBe("false");
      for (const button of screen.getAllByRole("button"))
        expect(button.querySelector("button")).toBeNull();
    },
  );
  it("DEC-343 identifica o Pedido já recolhido sem consultar detalhes ou mudar a contagem", () => {
    render(
      <OrderSummaryCard
        operational
        title="Pedido #000004"
        protocol="000004"
        heading="Aister"
        orderItems={
          <CatalogOrderItemsSection
            scope={scope}
            requestId={requestId}
            count={2}
          />
        }
      />,
    );
    const items = screen.getByRole("button", {
      name: "Pedido #000004 · 02 itens",
    });
    expect(transport.read).not.toHaveBeenCalled();
    expect(screen.queryByText("Embalar separadamente")).toBeNull();
    fireEvent.click(items);
    expect(screen.getByText("Embalar separadamente")).toBeTruthy();
    expect(screen.getByLabelText("Subtotal do item").textContent).toMatch(
      /100,00/,
    );
    expect(screen.queryByText(/50,00/)).toBeNull();
    expect(
      transport.read.mock.calls.every(([name]) =>
        [
          "catalog/tracking:operatorDetail",
          "operations/changes:detail",
        ].includes(name),
      ),
    ).toBe(true);
  });
  it("DEC-342 preserva os itens e carrega controles extras apenas na própria abertura", () => {
    const extras = vi.fn(),
      change = vi.fn();
    function Extras() {
      extras();
      return <button>Controle autorizado</button>;
    }
    render(
      <CatalogOrderItemsSection
        scope={scope}
        requestId={requestId}
        count={2}
        onOpenChange={change}
      >
        <Extras />
      </CatalogOrderItemsSection>,
    );
    expect(extras).not.toHaveBeenCalled();
    expect(transport.read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 02 itens" }));
    expect(change).toHaveBeenCalledWith(true);
    expect(screen.getByText("Embalar separadamente")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Controle autorizado" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 02 itens" }));
    expect(change).toHaveBeenLastCalledWith(false);
    expect(
      screen.queryByRole("button", { name: "Controle autorizado" }),
    ).toBeNull();
  });
  it("mostra a quantidade e carrega sabores, escolhas e observação somente ao abrir Pedido", () => {
    render(
      <CatalogOrderItemsSection
        scope={scope}
        requestId={requestId}
        count={2}
      />,
    );
    expect(transport.read).not.toHaveBeenCalled();
    expect(screen.queryByText("Embalar separadamente")).toBeNull();
    const control = screen.getByRole("button", { name: "Pedido 02 itens" });
    fireEvent.click(control);
    expect(transport.read).toHaveBeenCalledWith(
      "catalog/tracking:operatorDetail",
      expect.objectContaining({ credential: scope.credential, requestId }),
    );
    expect(
      screen.getByRole("heading", { name: "1ª metade · Calabresa" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "2ª metade · Frango" }),
    ).toBeTruthy();
    expect(screen.getByText("Muçarela, calabresa e cebola")).toBeTruthy();
    expect(screen.getByText("Sem cebola")).toBeTruthy();
    expect(screen.getByText("Média")).toBeTruthy();
    expect(screen.getByText("Catupiry")).toBeTruthy();
    expect(screen.getByText("Embalar separadamente")).toBeTruthy();
    fireEvent.click(control);
    expect(screen.queryByText("Embalar separadamente")).toBeNull();
    expect(control.getAttribute("aria-expanded")).toBe("false");
    expect(document.querySelector("button button")).toBeNull();
  });
  it("balcão e mesa consultam cada identidade apenas ao expandir; observação geral fica na seção", () => {
    const view = render(
      <PresencialOrderItemsSection
        scope={scope}
        pedidoId={pedidoId}
        count={2}
      />,
    );
    expect(transport.read).not.toHaveBeenCalled();
    expect(screen.queryByText("Entregar no balcão")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 02 itens" }));
    expect(transport.read).toHaveBeenCalledWith("venda/presencial:detail", {
      ...scope,
      pedidoId,
    });
    expect(screen.getByText("Entregar no balcão")).toBeTruthy();
    view.unmount();
    transport.read.mockClear();
    render(
      <TableOrderItemsSection
        scope={scope}
        id={"comanda" as Id<"presencialComandas">}
        count={2}
      />,
    );
    expect(transport.read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 02 itens" }));
    expect(transport.read).toHaveBeenCalledWith("venda/mesas:detail", {
      ...scope,
      comandaId: "comanda",
    });
    expect(screen.getByText("Embalar separadamente")).toBeTruthy();
  });
  it("financeiro e entrega reutilizam o modo e a referência existentes sem consultar clientes ou produção", () => {
    render(
      <ChangesOrderItemsSection
        scope={{ ...scope, mode: "delivery" }}
        order={{ kind: "catalog", requestId }}
        count={2}
      />,
    );
    expect(transport.read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 02 itens" }));
    expect(transport.read).toHaveBeenCalledWith("operations/changes:detail", {
      ...scope,
      mode: "delivery",
      order: { kind: "catalog", requestId },
    });
    expect(
      transport.read.mock.calls.every(([name]) =>
        [
          "catalog/tracking:operatorDetail",
          "operations/changes:detail",
        ].includes(name),
      ),
    ).toBe(true);
    expect(screen.getByText("Embalar separadamente")).toBeTruthy();
  });
  it("conteúdo já autorizado conserva soma de quantidades e detalhes físicos sem consulta adicional", () => {
    render(
      <KnownOrderItemsSection
        items={[
          {
            name: "Pizza",
            quantity: 2,
            details: ["Sem cebola", "Borda: Catupiry"],
            note: "Separar",
          },
          { name: "Água", quantity: 3, details: [] },
        ]}
      />,
    );
    expect(screen.queryByText("Sem cebola")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 05 itens" }));
    expect(screen.getByText("Sem cebola")).toBeTruthy();
    expect(screen.getByText("Borda: Catupiry")).toBeTruthy();
    expect(screen.getByText("Separar")).toBeTruthy();
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("produção usa somente a leitura do setor, sem trocar pela leitura do pedido inteiro", () => {
    transport.read.mockImplementation((name: string) =>
      name === "catalog/preparation:detail"
        ? {
            items: [
              {
                product: {
                  itemKey: "item",
                  name: "Pizza",
                  quantity: 2,
                  note: "Separar",
                  compositions: [],
                  size: "Média",
                  sizeLabel: "Tamanho",
                  border: null,
                  sections: [],
                },
              },
            ],
          }
        : name === "venda/presencialPreparation:detail"
          ? { items: [{ id: "item", configuration: pizza }] }
          : undefined,
    );
    const productionScope = {
      ...scope,
      unit: "matriz" as const,
      sector: "cozinha" as const,
      mode: "producao" as const,
    };
    const view = render(
      <CatalogPreparationItemsSection
        scope={productionScope}
        orderId={"operational" as Id<"catalogOperationalOrders">}
        count={2}
      />,
    );
    expect(transport.read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 02 itens" }));
    expect(transport.read).toHaveBeenCalledWith("catalog/preparation:detail", {
      ...productionScope,
      orderId: "operational",
    });
    expect(screen.getByText("Separar")).toBeTruthy();
    view.unmount();
    transport.read.mockClear();
    render(
      <PresencialPreparationItemsSection
        scope={{ ...scope, sector: "cozinha" }}
        pedidoId={pedidoId}
        count={2}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pedido 02 itens" }));
    expect(transport.read).toHaveBeenCalledWith(
      "venda/presencialPreparation:detail",
      { ...scope, sector: "cozinha", pedidoId },
    );
    expect(
      transport.read.mock.calls.every(
        ([name]) => name === "venda/presencialPreparation:detail",
      ),
    ).toBe(true);
  });
  it("cestinha histórica sem conferência conserva o resumo autorizado sem ampliar a consulta", () => {
    transport.read.mockReturnValue(null);
    render(
      <BasketOrderItemsSection
        scope={scope}
        order={{ kind: "presencial", pedidoId }}
        count={2}
        itemSummary="2 × Pão"
      />,
    );
    expect(transport.read).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Pedido 02 itens" }));
    expect(screen.getByText("2 × Pão")).toBeTruthy();
    // React can render the fallback again after its host is registered.
    // The authorized query and its scope must remain the same.
    expect([
      ...new Set(transport.read.mock.calls.map(([name]) => name)),
    ]).toEqual(["operations/fulfillment:detail"]);
    expect(
      transport.read.mock.calls.every(
        ([, args]) =>
          args.credential === scope.credential &&
          args.unit === scope.unit &&
          args.order.kind === "presencial" &&
          args.order.pedidoId === pedidoId,
      ),
    ).toBe(true);
  });
  it("não inventa quantidade zero quando a projeção anterior não possui contagem", () => {
    render(
      <ChangesOrderItemsSection
        scope={{ ...scope, mode: "caixa" }}
        order={{ kind: "presencial", pedidoId }}
      />,
    );
    expect(screen.getByRole("button", { name: "Pedido" })).toBeTruthy();
    expect(screen.queryByText(/0 itens/)).toBeNull();
    expect(transport.read).not.toHaveBeenCalled();
  });
});

it.each([false, true])(
  "DEC483: leitura do Delivery não mostra exclusão fora da edição, noite=%s",
  (night) => {
    document.documentElement.classList.toggle("dark", night);
    let permitted = true;
    let multiple = true;
    transport.read.mockImplementation((name: string) =>
      name === "operations/changes:detail"
        ? {
            items: [
              {
                key: "pizza",
                name: pizza.name,
                quantity: 1,
                configuration: pizza,
              },
              ...(multiple ? [{ key: "second", quantity: 1 }] : []),
            ],
            canRemoveItems: permitted,
          }
        : name === "catalog/tracking:operatorDetail"
          ? { receipt: { bag: { items: [pizza] } } }
          : undefined,
    );
    const tree = () => (
      <CatalogOrderItemsSection scope={scope} requestId={requestId} open />
    );
    const current = render(tree());
    expect(
      screen.queryByRole("button", { name: `Excluir ${pizza.name} do pedido` }),
    ).toBeNull();
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "operations/changes:detail",
      ),
    ).toBe(false);
    expect(
      transport.read.mock.calls.some(
        ([name]) => name === "catalog/tracking:operatorDetail",
      ),
    ).toBe(true);
    multiple = false;
    current.rerender(tree());
    expect(
      screen.queryByRole("button", { name: `Excluir ${pizza.name} do pedido` }),
    ).toBeNull();
    multiple = true;
    permitted = false;
    current.rerender(tree());
    expect(
      screen.queryByRole("button", { name: `Excluir ${pizza.name} do pedido` }),
    ).toBeNull();
    document.documentElement.classList.remove("dark");
  },
);
