// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { getFunctionName, type FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import { sessionDigest } from "@/convex/auth/sessionUtils";
import { OperatorContext } from "@/auth/sessionCredential";
import type { ClientSummary } from "@/pages/clientes/clientRequests";
import type { PriceSelection } from "../price-list/selection";
import VendaPage from "./page";
import { CatalogOperationFeedbackProvider } from "@/components/providers/catalogOperationFeedback";
const transport = vi.hoisted(() => ({
  read: vi.fn(),
  mutate: vi.fn(),
  open: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));
vi.mock("sonner", () => ({
  toast: { error: transport.toastError, success: transport.toastSuccess },
}));
vi.mock("convex/react", () => ({
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
  useMutation:
    (ref: Parameters<typeof getFunctionName>[0]) => (args: unknown) =>
      transport.mutate(getFunctionName(ref), args),
}));
vi.mock("@/pages/clientes/clientRequests", () => ({
  useClientRequests: () => ({ mutation: transport.open }),
  clientRequestId: () =>
    crypto
      .getRandomValues(new Uint8Array(32))
      .reduce((text, n) => text + n.toString(16).padStart(2, "0"), ""),
  clientErrorMessage: () => "Erro ao conectar. Tente novamente.",
}));
vi.mock("./_components/NovoPedidoModal.tsx", () => ({
  default: ({
    onConfirm,
  }: {
    onConfirm: (
      channel: string,
      mode: string,
      obs: undefined,
      client: ClientSummary,
    ) => Promise<void>;
  }) => (
    <button
      onClick={() =>
        void onConfirm("balcao", "consumo_local", undefined, {
          _id: "general",
          code: 1,
          name: "Consumidor final",
          kind: "general",
          complete: true,
        } as ClientSummary)
      }
    >
      Iniciar teste
    </button>
  ),
}));
vi.mock("./_components/Carrinho.tsx", async (original) => ({
  ...(await original<typeof import("./_components/Carrinho")>()),
  default: () => null,
}));
const operator = {
  operatorId: "TEST-251",
  name: "Atendente fictício",
  role: "gerente",
  units: ["matriz"],
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
async function fixture(
  withOptions = true,
  withExistingOther = false,
  withMoreCategories = false,
) {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("@/convex/_generated/server.js"),
    "./catalog/list.ts": () => import("@/convex/catalog/list"),
    "./catalog/customizations.ts": () =>
      import("@/convex/catalog/customizations"),
    "./venda/configuredItems.ts": () =>
      import("@/convex/venda/configuredItems"),
    "./venda/pedidos.ts": () => import("@/convex/venda/pedidos"),
    "./venda/cart.ts": () => import("@/convex/venda/cart"),
  });
  const ids = await t.run(async (ctx) => {
    const operatorId = await ctx.db.insert("operators", {
      ...operator,
      pinHash: "test",
      active: true,
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest("a".repeat(64)),
      operatorRef: operatorId,
      baseRole: "gerente",
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Sucos",
      slug: "sucos",
      icon: "food",
      active: true,
      order: withMoreCategories ? 5 : 1,
    });
    if (withMoreCategories)
      for (const [index, name] of [
        "Padaria",
        "Lanches",
        "Pizzas",
        "Bebidas",
      ].entries())
        await ctx.db.insert("categories", {
          name,
          slug: name.toLowerCase(),
          icon: "food",
          active: true,
          order: index + 1,
        });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Suco de Laranja",
      documentKey: "orange",
      priceStatus: "confirmado",
      ...(withOptions ? {} : { basePrice: 9 }),
      active: true,
      featured: false,
    });
    const options = [];
    if (withOptions)
      for (const [label, price] of [
        ["300 ml", 8],
        ["500 ml", 12],
      ] as const)
        options.push(
          await ctx.db.insert("productOptions", {
            productId,
            documentKey: `orange-${price}`,
            code: label,
            label,
            optionType: "volume",
            price,
            priceStatus: "confirmado",
            active: true,
            sellable: true,
            required: true,
            displayOrder: price,
            createdAt: "test",
            updatedAt: "test",
            version: "1",
          }),
        );
    return { operatorId, productId, options };
  });
  let products = await t.query(api.catalog.list.listProducts, {});
  const categories = await t.query(api.catalog.list.listCategories, {});
  let orderId: Id<"pedidos"> | null = null;
  let detail: FunctionReturnType<typeof api.venda.cart.detail> | null = null;
  const refresh = async () => {
    products = await t.query(api.catalog.list.listProducts, {});
    if (orderId)
      detail = await t.query(api.venda.cart.detail, {
        credential: "a".repeat(64),
        unit: "matriz",
        pedidoId: orderId,
      });
  };
  transport.read.mockImplementation((name) => {
    if (name.endsWith("resolveOperatorConvexId"))
      return { _id: ids.operatorId };
    if (name.endsWith("listProducts")) return products;
    if (name.endsWith("listCategories")) return categories;
    if (name.endsWith("getProductConfiguration"))
      return { complementGroups: [], upgrades: [], pizzaConfiguration: null };
    if (name.endsWith("getPedidoDetalhe") || name.endsWith("cart:detail"))
      return detail;
    return undefined;
  });
  transport.open.mockImplementation(async (ref, args) => {
    if (getFunctionName(ref).endsWith("configuredItems:add")) {
      const result = await t.mutation(api.venda.configuredItems.add, args);
      await refresh();
      return result;
    }
    const opened = await t.mutation(api.venda.pedidos.criarPedido, {
      credential: "a".repeat(64),
      unit: args.unit,
      canalOrigem: args.canal,
      modalidadeAtendimento: args.modalidade,
      operadorAberturaId: ids.operatorId,
    });
    orderId = opened.pedidoId;
    if (withExistingOther)
      await t.mutation(api.venda.pedidos.adicionarItem, {
        credential: "a".repeat(64),
        unit: "matriz",
        pedidoId: orderId,
        operadorId: ids.operatorId,
        produtoId: ids.productId,
        quantidade: 1,
        catalogSelections: { selectedOptionId: ids.options[0] },
      });
    await refresh();
    return opened;
  });
  transport.mutate.mockImplementation(async (name, args) => {
    const result = name.endsWith("adicionarItem")
      ? await t.mutation(api.venda.pedidos.adicionarItem, args)
      : await t.mutation(api.venda.pedidos.atualizarQuantidadeItem, args);
    await refresh();
    return result;
  });
  const selection: PriceSelection = {
    productId: ids.productId,
    name: "Suco de Laranja",
    ...(withOptions ? { selectedOptionId: ids.options[1] } : {}),
  };
  return { t, ids, selection, refresh, getDetail: () => detail };
}
function view(selection: PriceSelection) {
  return (
    <OperatorContext.Provider
      value={{
        credential: "a".repeat(64),
        ready: true,
        operator,
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <VendaPage
        operator={operator}
        onBack={vi.fn()}
        initialSelection={selection}
      />
    </OperatorContext.Provider>
  );
}
async function open() {
  fireEvent.click(screen.getByRole("button", { name: "Opções do PDV" }));
  fireEvent.click(screen.getByRole("button", { name: "Novo pedido" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Iniciar teste" }));
    await transport.open.mock.results.at(-1)!.value;
  });
}
async function add(expectFailure = false) {
  await selectProduct();
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /^(?:Adicionar|Incluir)(?: ·|$)/ }));
    if (expectFailure)
      await expect(transport.open.mock.results.at(-1)?.value).rejects.toThrow(
        "resposta perdida",
      );
    else await transport.open.mock.results.at(-1)?.value;
  });
}
async function selectProduct() {
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "Suco de Laranja" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Suco de Laranja/ }));
  await waitFor(() => {
    const configure = screen.queryByRole("button", { name: /Incluir ·/ });
    const launch = screen.queryByRole("button", {
      name: /^(?:Adicionar|Incluir)(?: ·|$)/,
    }) as HTMLButtonElement | null;
    expect(configure || (launch && !launch.disabled)).toBeTruthy();
  });
  const configure = screen.queryByRole("button", { name: /Incluir ·/ });
  if (configure) fireEvent.click(configure);
  await waitFor(() =>
    expect(
      (
        screen.getByRole("button", {
          name: /^(?:Adicionar|Incluir)(?: ·|$)/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
}

describe("DEC-CATALOGO-251: seleção de preços na Venda existente", () => {
  it("DEC-347: resposta de inclusão após sair da sessão não publica aviso no contexto seguinte", async () => {
    const f = await fixture();
    const rendered = render(
      <CatalogOperationFeedbackProvider>
        {view(f.selection)}
      </CatalogOperationFeedbackProvider>,
    );
    await open();
    const real = transport.open.getMockImplementation()!;
    let acknowledge!: () => void;
    const waiting = new Promise<void>((resolve) => {
      acknowledge = resolve;
    });
    transport.open.mockImplementationOnce(async (reference, args) => {
      const result = await real(reference, args);
      await waiting;
      return result;
    });
    await selectProduct();
    fireEvent.click(screen.getByRole("button", { name: /^(?:Adicionar|Incluir)(?: ·|$)/ }));
    await waitFor(() => expect(f.getDetail()!.itens).toHaveLength(1));
    const persisted = f.getDetail()!.itens[0];
    rendered.rerender(
      <CatalogOperationFeedbackProvider>
        <p>Sessão seguinte</p>
      </CatalogOperationFeedbackProvider>,
    );
    await act(async () => {
      acknowledge();
      await transport.open.mock.results.at(-1)!.value;
    });
    await waitFor(() => expect(screen.queryByText("Salvando...")).toBeNull());
    expect(screen.getByText("Sessão seguinte")).toBeTruthy();
    expect(screen.queryByText("Item adicionado.")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(f.getDetail()!.itens).toEqual([persisted]);
    expect(transport.open).toHaveBeenCalledTimes(2);
    expect(transport.toastSuccess).not.toHaveBeenCalledWith("Item adicionado.");
  });
  it("DEC-345/447: pesquisar não grava e conserva a opção encaminhada ao incluir", async () => {
    const f = await fixture(true, false, true);
    render(view(f.selection));
    const search = screen.getByRole("textbox", {
      name: "Buscar produto",
    }) as HTMLInputElement;
    expect(search.value).toBe("Suco de Laranja");
    expect(screen.queryByRole("button", { name: "Sucos" })).toBeNull();
    fireEvent.change(search, { target: { value: "Laranja" } });
    expect(
      screen.getByRole("button", { name: /^Suco de Laranja/ }),
    ).toBeTruthy();
    expect(transport.open).not.toHaveBeenCalled();
    expect(transport.mutate).not.toHaveBeenCalled();
    expect(
      await f.t.run((ctx) => ctx.db.query("itensPedido").collect()),
    ).toEqual([]);
    await open();
    await add();
    expect(f.getDetail()!.itens).toHaveLength(1);
    expect(f.getDetail()!.itens[0].configurationSnapshot?.option?.label).toBe(
      "500 ml",
    );
    expect(f.getDetail()!.itens[0].precoProdutoSnapshot).toBe(12);
    expect(getFunctionName(transport.open.mock.calls[1][0])).toBe(
      "venda/configuredItems:add",
    );
    expect(transport.open.mock.calls[1][1]).toMatchObject({
      unit: "matriz",
      items: [{ productKey: "orange", optionKey: "orange-12", quantity: 1 }],
    });
    expect(transport.mutate).not.toHaveBeenCalled();
  });
  it("resposta perdida conserva a mesma operação apesar da atualização reativa da sacola", async () => {
    const f = await fixture();
    const scenario = () => (
      <CatalogOperationFeedbackProvider>
        {view(f.selection)}
      </CatalogOperationFeedbackProvider>
    );
    const rendered = render(scenario());
    await open();
    const real = transport.open.getMockImplementation()!;
    transport.open.mockImplementationOnce(async (reference, args) => {
      await real(reference, args);
      throw new Error("resposta perdida");
    });
    await add(true);
    await screen.findByRole("alert");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(transport.toastError).not.toHaveBeenCalled();
    expect(f.getDetail()!.itens[0].quantidade).toBe(1);
    rendered.rerender(scenario());
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /^(?:Adicionar|Incluir)(?: ·|$)/ }),
      );
      await transport.open.mock.results.at(-1)!.value;
    });
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(f.getDetail()!.itens).toHaveLength(1);
    expect(f.getDetail()!.itens[0].quantidade).toBe(1);
    expect(transport.open.mock.calls[2][1]).toEqual(
      transport.open.mock.calls[1][1],
    );
    expect(await screen.findByText("Item adicionado.")).toBeTruthy();
    expect(transport.toastSuccess).not.toHaveBeenCalledWith("Item adicionado.");
  });
  it("encaminhamento não abre pedido nem grava item automaticamente", async () => {
    const f = await fixture();
    render(view(f.selection));
    expect(
      (
        screen.getByRole("textbox", {
          name: "Buscar produto",
        }) as HTMLInputElement
      ).value,
    ).toBe("Suco de Laranja");
    expect(
      screen.getByRole("button", { name: /^Suco de Laranja/ }),
    ).toBeTruthy();
    expect(transport.open).not.toHaveBeenCalled();
    expect(transport.mutate).not.toHaveBeenCalled();
    await open();
    expect(transport.open.mock.calls[0][1]).toMatchObject({
      unit: "matriz",
      canal: "balcao",
      modalidade: "consumo_local",
      clientId: "general",
      requestId: expect.stringMatching(/^[a-f0-9]{64}$/),
    });
    expect(transport.mutate).not.toHaveBeenCalled();
    expect(
      await f.t.run((ctx) => ctx.db.query("itensPedido").collect()),
    ).toEqual([]);
  });
  it("opções diferentes permanecem separadas e mesma opção incrementa apenas seu item", async () => {
    const f = await fixture(true, true);
    const rendered = render(view(f.selection));
    await open();
    await add();
    expect(
      f
        .getDetail()!
        .itens.map(
          (item) =>
            item.configurationSnapshot?.option?.label ??
            item.catalogSnapshot?.selectedOption?.label,
        ),
    ).toEqual(["300 ml", "500 ml"]);
    expect(f.getDetail()!.pedido.totalLiquido).toBe(20);
    expect(transport.open.mock.calls[1][1]).toMatchObject({
      items: [{ optionKey: "orange-12" }],
    });
    expect(transport.open.mock.calls[1][1]).not.toHaveProperty("price");
    rendered.rerender(view(f.selection));
    await add();
    expect(f.getDetail()!.itens.map((item) => item.quantidade)).toEqual([1, 2]);
    expect(f.getDetail()!.pedido.totalLiquido).toBe(32);
    expect(getFunctionName(transport.open.mock.calls[2][0])).toBe(
      "venda/configuredItems:add",
    );
  });
  it("preço atual é resolvido no servidor e item antigo não é incrementado com preço novo", async () => {
    const f = await fixture();
    const rendered = render(view(f.selection));
    await open();
    await add();
    await f.t.run((ctx) => ctx.db.patch(f.ids.options[1], { price: 15 }));
    await f.refresh();
    rendered.rerender(view(f.selection));
    await add();
    expect(
      f.getDetail()!.itens.map((item) => item.precoProdutoSnapshot),
    ).toEqual([12, 15]);
    expect(f.getDetail()!.itens.map((item) => item.quantidade)).toEqual([1, 1]);
    expect(f.getDetail()!.pedido.totalLiquido).toBe(27);
  });
  it("produto sem price legado usa basePrice confirmado pelo resolvedor existente", async () => {
    const f = await fixture(false);
    render(view(f.selection));
    await open();
    await add();
    expect(transport.open.mock.calls[1][1]).toMatchObject({
      items: [{ optionKey: null }],
    });
    expect(f.getDetail()!.itens[0].precoProdutoSnapshot).toBe(9);
    expect(f.getDetail()!.itens[0].configurationSnapshot?.productKey).toBe(
      "orange",
    );
  });
  it("opção desativada após a consulta não vira zero nem grava item", async () => {
    const f = await fixture();
    const rendered = render(view(f.selection));
    await open();
    await f.t.run((ctx) => ctx.db.patch(f.ids.options[1], { active: false }));
    await f.refresh();
    rendered.rerender(view(f.selection));
    const button = screen.getByRole("button", {
      name: /^Suco de Laranja/,
    }) as HTMLButtonElement;
    expect(button.matches(":disabled")).toBe(true);
    fireEvent.click(button);
    expect(screen.queryByRole("button", { name: /^Incluir(?: ·|$)/ })).toBeNull();
    expect(transport.mutate).not.toHaveBeenCalled();
    expect(f.getDetail()!.itens).toEqual([]);
  });
});
