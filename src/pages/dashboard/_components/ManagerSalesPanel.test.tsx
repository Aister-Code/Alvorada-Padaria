// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { ConvexProvider, type ConvexReactClient } from "convex/react";
import { getFunctionName, type FunctionReference } from "convex/server";
import { afterEach, expect, it, vi } from "vitest";
import { storeDay } from "@/convex/operations/deliveryFilterContracts";
import { ManagerSalesPanel } from "./ManagerSalesPanel";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const emptySales = {
  windows: [],
  count: 0,
  previousCount: 0,
  soldCents: 0,
  costCents: 0,
  marginCents: 0,
  missingCosts: 0,
  sales: [],
};

function renderPanel(
  resolve: (name: string, args: Record<string, unknown>) => unknown,
) {
  const watchQuery = vi.fn(
    (query: FunctionReference<"query">, args: Record<string, unknown>) => ({
      localQueryResult: () => {
        const result = resolve(getFunctionName(query), args);
        if (result instanceof Error) throw result;
        return result;
      },
      onUpdate: () => () => undefined,
      journal: () => undefined,
    }),
  );
  const client = { watchQuery } as unknown as ConvexReactClient;
  render(
    <ConvexProvider client={client}>
      <ManagerSalesPanel credential="session" unit="matriz" />
    </ConvexProvider>,
  );
  return () =>
    watchQuery.mock.calls.map(([query, args]) => ({
      name: getFunctionName(query),
      args,
    }));
}

it("mantém Vendas e margem visível quando a consulta falha", () => {
  renderPanel(() => new Error("sales read failed"));

  const panel = within(screen.getByRole("region", { name: "Vendas e margem" }));
  expect(panel.getByRole("status").textContent).toBe(
    "Vendas e margem indisponíveis agora.",
  );
  expect(panel.getByRole("button", { name: "Filtros" })).toBeTruthy();
});

it("consulta o dia da unidade e exibe o painel mesmo quando não há vendas", () => {
  const queries = renderPanel(() => emptySales);
  const today = storeDay(Date.now());

  const panel = within(screen.getByRole("region", { name: "Vendas e margem" }));
  expect(panel.queryByRole("status")).toBeNull();
  const list = within(panel.getByRole("region", { name: "Vendas concluídas" }));
  expect(list.getByText("0 vendas")).toBeTruthy();
  expect(list.getByText("Nenhuma venda concluída neste recorte.")).toBeTruthy();
  expect(queries()).toContainEqual({
    name: "dashboard/managerSales:read",
    args: {
      credential: "session",
      unit: "matriz",
      sector: "all",
      shift: "all",
      from: today,
      through: today,
      includeSales: true,
    },
  });
});

it.each([
  ["Período", "Últimos 7 dias"],
  ["Turno", "Noite"],
  ["Setor", "Delivery"],
])("abre as opções de %s dentro do diálogo de filtros", (label, option) => {
  renderPanel(() => emptySales);
  fireEvent.click(screen.getByRole("button", { name: "Filtros" }));
  const dialog = within(
    screen.getByRole("dialog", { name: "Filtros de vendas" }),
  );
  fireEvent.keyDown(dialog.getByRole("combobox", { name: label }), {
    key: "Enter",
  });
  expect(dialog.getByRole("option", { name: option })).toBeTruthy();
});

it("aplica os filtros de pessoas e abre a lista, o resumo e a ficha da venda", () => {
  vi.stubGlobal("matchMedia", () => ({
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const sale = {
    id: "sale-id",
    number: "#0123",
    at: Date.now(),
    sector: "counter",
    totalCents: 1900,
  };
  const queries = renderPanel((name, args) => {
    if (name === "dashboard/managerSales:people") {
      return args.kind === "customer"
        ? [{ id: "customer-id", name: "Joana", detail: "Final 0428" }]
        : [{ id: "worker-id", name: "Marcos", detail: "024" }];
    }
    if (name === "dashboard/managerSales:detail") {
      return {
        ...sale,
        costCents: 900,
        receivedCents: 1900,
        payments: [],
        items: [
          {
            key: "item-1",
            name: "Pão",
            saleUnit: "unidade",
            quantity: 2,
            totalCents: 1900,
            notes: [],
          },
        ],
      };
    }
    if (args.customer !== "customer-id" || !args.worker) return emptySales;
    return {
      ...emptySales,
      count: 1,
      previousCount: 3,
      soldCents: 1900,
      costCents: 900,
      marginCents: 1000,
      sales: [sale],
    };
  });

  const panel = within(screen.getByRole("region", { name: "Vendas e margem" }));
  fireEvent.click(panel.getByRole("button", { name: "Filtros" }));
  const filters = within(
    screen.getByRole("dialog", { name: "Filtros de vendas" }),
  );
  fireEvent.click(filters.getByRole("button", { name: "Cliente Todos" }));
  fireEvent.click(filters.getByRole("button", { name: /Joana/ }));
  fireEvent.click(filters.getByRole("button", { name: "Colaborador Todos" }));
  fireEvent.click(filters.getByRole("button", { name: /Marcos/ }));
  fireEvent.click(filters.getByRole("button", { name: "Aplicar filtros" }));

  expect(queries()).toContainEqual({
    name: "dashboard/managerSales:read",
    args: expect.objectContaining({
      customer: "customer-id",
      worker: { id: "worker-id", role: "attended" },
      includeSales: true,
    }),
  });
  expect(panel.getAllByText(/19,00/)).toHaveLength(2);
  const comparison = within(
    panel.getByRole("region", { name: "Vendas por período" }),
  );
  expect(comparison.getByText("1 venda")).toBeTruthy();
  expect(comparison.getByText("3 vendas")).toBeTruthy();

  const list = within(panel.getByRole("region", { name: "Vendas concluídas" }));
  fireEvent.click(list.getByRole("button", { name: "Opções da venda #0123" }));
  fireEvent.click(screen.getByRole("button", { name: "Expandir detalhes" }));
  expect(list.getByText("2 unidades")).toBeTruthy();

  fireEvent.click(
    list.getByRole("button", { name: "Abrir ficha da venda #0123" }),
  );
  const detail = within(screen.getByRole("dialog", { name: "Venda #0123" }));
  expect(detail.getByText("2 × Pão")).toBeTruthy();
  fireEvent.click(detail.getByRole("button", { name: "Voltar à lista" }));
  expect(
    list.getByRole("button", { name: "Abrir ficha da venda #0123" }),
  ).toBeTruthy();
  expect(queries()).toContainEqual({
    name: "dashboard/managerSales:detail",
    args: { credential: "session", unit: "matriz", id: sale.id },
  });
});
