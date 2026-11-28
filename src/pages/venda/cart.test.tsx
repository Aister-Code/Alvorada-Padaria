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
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { ConvexError } from "convex/values";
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
  query: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  mode: "consumo_local",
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
  useClientRequests: () => ({
    mutation: transport.open,
    query: transport.query,
  }),
  clientRequestId: () =>
    crypto
      .getRandomValues(new Uint8Array(32))
      .reduce((text, n) => text + n.toString(16).padStart(2, "0"), ""),
  clientErrorMessage: () => "Erro ao conectar. Tente novamente.",
}));
vi.mock("./_components/NovoPedidoModal.tsx", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./_components/NovoPedidoModal")>()),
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
        void onConfirm("balcao", transport.mode, undefined, {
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

const operator = {
  operatorId: "TEST-251",
  name: "Atendente fictício",
  role: "gerente",
  units: ["matriz"],
};
beforeEach(() => {
  vi.clearAllMocks();
  transport.mode = "consumo_local";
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
  mode = "consumo_local",
) {
  transport.mode = mode;
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("@/convex/_generated/server.js"),
    "./catalog/list.ts": () => import("@/convex/catalog/list"),
    "./catalog/customizations.ts": () =>
      import("@/convex/catalog/customizations"),
    "./venda/configuredItems.ts": () =>
      import("@/convex/venda/configuredItems"),
    "./venda/cart.ts": () => import("@/convex/venda/cart"),
    "./venda/pedidos.ts": () => import("@/convex/venda/pedidos"),
    "./venda/delivery.ts": () => import("@/convex/venda/delivery"),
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
      slug: "bebidas",
      icon: "food",
      active: true,
      order: 1,
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Suco de Laranja",
      documentKey: "orange",
      priceStatus: "confirmado",
      ...(withOptions ? {} : { basePrice: 9 }),
      active: true,
      subcategory: "Sucos",
      productionSector: "cozinha",
      origin: "produzido",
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
  const configuration = await t.query(
    api.catalog.customizations.getProductConfiguration,
    { productId: ids.productId },
  );
  let orderId: Id<"pedidos"> | null = null;
  let detail: FunctionReturnType<typeof api.venda.cart.detail> | null = null;
  let review: FunctionReturnType<typeof api.venda.cart.review> | undefined;
  let drafts = new Map<
    string,
    FunctionReturnType<typeof api.venda.cart.draft>
  >();
  const refresh = async () => {
    products = await t.query(api.catalog.list.listProducts, {});
    if (orderId)
      detail = await t.query(api.venda.cart.detail, {
        credential: "a".repeat(64),
        unit: "matriz",
        pedidoId: orderId,
      });
    if (orderId)
      review = await t.query(api.venda.cart.review, {
        credential: "a".repeat(64),
        unit: "matriz",
        pedidoId: orderId,
      });
    drafts = new Map();
    if (detail && ["aberto", "reaberto"].includes(detail.pedido.status))
      for (const item of detail.itens.filter(
        (row) => row.configurationSnapshot,
      )) {
        drafts.set(
          item._id,
          await t.query(api.venda.cart.draft, {
            credential: "a".repeat(64),
            unit: "matriz",
            pedidoId: detail.pedido._id,
            itemId: item._id,
          }),
        );
      }
  };
  transport.read.mockImplementation((name, args) => {
    if (name.endsWith("resolveOperatorConvexId"))
      return { _id: ids.operatorId };
    if (name.endsWith("getProductConfiguration")) return configuration;
    if (name.endsWith("listProducts")) return products;
    if (name.endsWith("listCategories")) return categories;
    if (name.endsWith("getPedidoDetalhe") || name.endsWith("cart:detail"))
      return detail;
    if (name.endsWith("cart:review")) return review;
    if (name.endsWith("cart:draft")) return drafts.get(args.itemId);
    return undefined;
  });
  transport.query.mockImplementation(async (ref, args) => t.query(ref, args));
  transport.open.mockImplementation(async (ref, args) => {
    if (getFunctionName(ref).endsWith("configuredItems:add")) {
      const result = await t.mutation(api.venda.configuredItems.add, args);
      await refresh();
      return result;
    }
    if (getFunctionName(ref).startsWith("venda/cart:")) {
      const result = await t.mutation(ref, args);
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
    const result = name.endsWith("atualizarDadosDelivery")
      ? await t.mutation(api.venda.delivery.atualizarDadosDelivery, args)
      : name.endsWith("adicionarItem")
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
  fireEvent.change(screen.getByRole("textbox", { name: "Buscar produto" }), {
    target: { value: "Suco de Laranja" },
  });
  fireEvent.click(screen.getByRole("button", { name: /^Suco de Laranja/ }));
  await screen.findByRole("button", { name: /Incluir ·/ });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Incluir ·/ }));
    if (expectFailure)
      await expect(transport.open.mock.results.at(-1)?.value).rejects.toThrow(
        "resposta perdida",
      );
    else await transport.open.mock.results.at(-1)?.value;
  });
}

describe("DEC-261 ações e revisão da sacola", () => {
  it("resposta perdida de quantidade repete o mesmo pedido apesar da atualização reativa", async () => {
    const f = await fixture();
    const rendered = render(view(f.selection));
    await open();
    await add();
    rendered.rerender(view(f.selection));
    const real = transport.open.getMockImplementation()!;
    transport.open.mockImplementationOnce(async (ref, args) => {
      await real(ref, args);
      throw new Error("resposta perdida");
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Suco de Laranja" }),
    );
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Aumentar quantidade de Suco de Laranja",
      }),
    );
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Salvar alterações/ }),
      );
      await expect(transport.open.mock.results.at(-1)!.value).rejects.toThrow();
    });
    rendered.rerender(view(f.selection));
    expect(f.getDetail()!.itens[0].quantidade).toBe(2);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(
      screen.getAllByRole("button", { name: "Tentar novamente" }),
    ).toHaveLength(1);
    const original = transport.open.mock.calls.at(-1)![1];
    expect(
      (
        screen.getByRole("button", {
          name: /Salvar alterações/,
        }) as HTMLButtonElement
      ).matches(":disabled"),
    ).toBe(true);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
      await transport.open.mock.results.at(-1)!.value;
    });
    expect(transport.open.mock.calls.at(-1)![1]).toEqual(original);
    expect(f.getDetail()!.itens[0].quantidade).toBe(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("retirar no editor confirma a ação e mantém registro com soft delete", async () => {
    const f = await fixture();
    const rendered = render(view(f.selection));
    await open();
    await add();
    rendered.rerender(view(f.selection));
    const writes = transport.open.mock.calls.length;
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Suco de Laranja" }),
    );
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(transport.open.mock.calls.length).toBe(writes);
    const note = await screen.findByPlaceholderText(
      "Algum detalhe para este item?",
    );
    fireEvent.change(note, {
      target: { value: "Preservar ao cancelar retirada" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Suco de Laranja" }),
    );
    fireEvent.click(screen.getByRole("button", { name: /^Cancelar$/ }));
    expect((note as HTMLTextAreaElement).value).toBe(
      "Preservar ao cancelar retirada",
    );
    expect(transport.open.mock.calls.length).toBe(writes);
    fireEvent.click(
      screen.getByRole("button", { name: "Remover Suco de Laranja" }),
    );
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Excluir" }));
      await transport.open.mock.results.at(-1)!.value;
    });
    expect(f.getDetail()!.itens).toEqual([]);
    const all = await f.t.run((ctx) => ctx.db.query("itensPedido").collect());
    expect(all).toHaveLength(1);
    expect(all[0].statusEntidade).toBe("cancelado");
  });
  it("revisão é explícita e mudança concorrente bloqueia envio até nova revisão", async () => {
    const f = await fixture();
    const rendered = render(view(f.selection));
    await open();
    await add();
    rendered.rerender(view(f.selection));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
      await transport.query.mock.results.at(-1)!.value;
    });
    rendered.rerender(view(f.selection));
    expect(screen.getByRole("dialog")).toBeTruthy();
    const writes = transport.open.mock.calls.length;
    const row = f.getDetail()!.itens[0];
    await f.t.mutation(api.venda.pedidos.atualizarQuantidadeItem, {
      credential: "a".repeat(64),
      unit: "matriz",
      itemId: row._id,
      operadorId: f.ids.operatorId,
      novaQuantidade: 3,
    });
    await f.refresh();
    rendered.rerender(view(f.selection));
    const confirm = screen
      .getAllByRole("button", { name: "Confirmar pedido" })
      .at(-1)! as HTMLButtonElement;
    expect(confirm.disabled).toBe(true);
    fireEvent.click(confirm);
    expect(transport.open.mock.calls.length).toBe(writes);
    expect(screen.getByRole("alert")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar painel" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
      await transport.query.mock.results.at(-1)!.value;
    });
    rendered.rerender(view(f.selection));
    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("button", { name: "Confirmar pedido" }).at(-1)!,
      );
      await transport.open.mock.results.at(-1)!.value;
    });
    expect(f.getDetail()!.pedido.status).toBe("em_producao");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("DEC-277 confirmação de delivery no PDV", () => {
  function fillDelivery() {
    for (const [placeholder, value] of [
      ["Ex: João Silva", "Cliente fictício"],
      ["Ex: (69) 9 9999-9999", "69999990000"],
      ["Rua, Av...", "Rua de teste"],
      ["123", "42"],
      ["Ex: Alvorada", "Centro"],
      ["Ex: próximo ao mercado X", "Referência de teste"],
    ])
      fireEvent.change(screen.getByPlaceholderText(placeholder), {
        target: { value },
      });
  }

  async function saveDelivery() {
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar Dados" }));
      await transport.mutate.mock.results.at(-1)!.value;
    });
  }

  it("DEC527 salva o endereço e envia uma única vez, preservando montagem e conferência final pendente", async () => {
    const f = await fixture(true, false, "delivery");
    const rendered = render(view(f.selection));
    await open();
    await add();
    rendered.rerender(view(f.selection));
    const configuration = f.getDetail()!.itens[0].configurationSnapshot;
    fireEvent.click(
      screen.getByRole("button", { name: "Enviar para preparo" }),
    );
    expect(screen.queryByRole("dialog", { name: "Sacola" })).toBeNull();
    expect(
      screen.getByRole("heading", { name: "Dados do Delivery" }),
    ).toBeTruthy();
    expect(transport.query).not.toHaveBeenCalled();
    fillDelivery();
    await saveDelivery();
    rendered.rerender(view(f.selection));
    await waitFor(() =>
      expect(f.getDetail()!.pedido.status).toBe("em_producao"),
    );
    expect(
      screen.queryByRole("heading", { name: "Dados do Delivery" }),
    ).toBeNull();
    expect(f.getDetail()!.pedido.enderecoEntrega).toMatchObject({
      logradouro: "Rua de teste",
      numero: "42",
      bairro: "Centro",
    });
    expect(f.getDetail()!.itens[0].presencialSentAt).toBeGreaterThan(0);
    expect(screen.queryByRole("dialog", { name: "Revisar pedido" })).toBeNull();
    expect(f.getDetail()!.itens[0].configurationSnapshot).toEqual(
      configuration,
    );
    expect(f.getDetail()!.pedido.totalLiquido).toBe(15);
    expect(f.getDetail()!.pedido.fulfillmentAdjustment).toMatchObject({
      fulfillment: "delivery",
      rule: "urban",
      amountCents: 300,
    });
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(
      events.filter((event) => event.tipo === "pedido_enviado_producao"),
    ).toHaveLength(1);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("DEC527 mantém dados após falha e só envia ao repetir o salvamento com sucesso", async () => {
    const f = await fixture(true, false, "delivery");
    const rendered = render(view(f.selection));
    await open();
    await add();
    rendered.rerender(view(f.selection));
    fireEvent.click(
      screen.getByRole("button", { name: "Enviar para preparo" }),
    );
    fillDelivery();
    transport.mutate.mockRejectedValueOnce(new Error("falha de conexão"));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Salvar Dados" }));
      await expect(transport.mutate.mock.results.at(-1)!.value).rejects.toThrow(
        "falha de conexão",
      );
    });
    expect(
      (screen.getByPlaceholderText("Rua, Av...") as HTMLInputElement).value,
    ).toBe("Rua de teste");
    expect(f.getDetail()!.pedido.status).toBe("aberto");
    expect(transport.query).not.toHaveBeenCalled();
    await saveDelivery();
    rendered.rerender(view(f.selection));
    await waitFor(() =>
      expect(f.getDetail()!.pedido.status).toBe("em_producao"),
    );
    expect(f.getDetail()!.pedido.enderecoEntrega?.logradouro).toBe(
      "Rua de teste",
    );
    expect(screen.queryByRole("dialog", { name: "Revisar pedido" })).toBeNull();
  });
});

describe("DEC-261 recuperação após envio e edição", () => {
  it("DEC-347: fechar edição rejeitada remove o erro do owner PDV sem salvar escolhas", async () => {
    const f = await fixture();
    const scenario = () => (
      <CatalogOperationFeedbackProvider>
        {view(f.selection)}
      </CatalogOperationFeedbackProvider>
    );
    const rendered = render(scenario());
    await open();
    await add();
    rendered.rerender(scenario());
    const registered = structuredClone(
      f.getDetail()!.itens[0].configurationSnapshot,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Suco de Laranja" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "Editar produto" }),
    ).toBeTruthy();
    const note = await screen.findByPlaceholderText(
      "Algum detalhe para este item?",
    );
    fireEvent.change(note, { target: { value: "Escolha ainda não salva" } });
    transport.open.mockRejectedValueOnce(new ConvexError("mesas_conflict"));
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações/ }));
    await screen.findByRole("alert");
    expect((note as HTMLTextAreaElement).value).toBe("Escolha ainda não salva");
    expect(f.getDetail()!.itens[0].configurationSnapshot).toEqual(registered);
    fireEvent.click(
      within(screen.getByRole("dialog", { name: "Editar produto" })).getByRole(
        "button",
        { name: "Voltar para a sacola" },
      ),
    );
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect(
      screen.queryByPlaceholderText("Algum detalhe para este item?"),
    ).toBeNull();
    expect(screen.queryByText("Alteração salva.")).toBeNull();
    expect(f.getDetail()!.itens[0].configurationSnapshot).toEqual(registered);
  });
  it("confirmação com resposta perdida repete a operação original sem nova remessa", async () => {
    const f = await fixture();
    const rendered = render(view(f.selection));
    await open();
    await add();
    rendered.rerender(view(f.selection));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
      await transport.query.mock.results.at(-1)!.value;
    });
    rendered.rerender(view(f.selection));
    const real = transport.open.getMockImplementation()!;
    transport.open.mockImplementationOnce(async (ref, args) => {
      await real(ref, args);
      throw new Error("resposta perdida");
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("button", { name: "Confirmar pedido" }).at(-1)!,
      );
      await expect(transport.open.mock.results.at(-1)!.value).rejects.toThrow();
    });
    rendered.rerender(view(f.selection));
    expect(f.getDetail()!.pedido.status).toBe("em_producao");
    const data = transport.open.mock.calls.at(-1)![1],
      events = await f.t.run((ctx) => ctx.db.query("eventosPedido").collect());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
      await transport.open.mock.results.at(-1)!.value;
    });
    expect(transport.open.mock.calls.at(-1)![1]).toEqual(data);
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toEqual(events);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("editar uma opção conserva a linha e recupera resposta perdida sem segunda alteração", async () => {
    const f = await fixture();
    const scenario = () => (
      <CatalogOperationFeedbackProvider>
        {view(f.selection)}
      </CatalogOperationFeedbackProvider>
    );
    const rendered = render(scenario());
    await open();
    await add();
    rendered.rerender(scenario());
    fireEvent.click(
      screen.getByRole("button", { name: "Editar Suco de Laranja" }),
    );
    expect(
      await screen.findByRole("dialog", { name: "Editar produto" }),
    ).toBeTruthy();
    const note = await screen.findByPlaceholderText(
      "Algum detalhe para este item?",
    );
    fireEvent.change(note, { target: { value: "Pouco gelo" } });
    const real = transport.open.getMockImplementation()!;
    transport.open.mockImplementationOnce(async (ref, args) => {
      await real(ref, args);
      throw new Error("resposta perdida");
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Salvar alterações/ }),
      );
      await expect(transport.open.mock.results.at(-1)!.value).rejects.toThrow();
    });
    rendered.rerender(scenario());
    const data = transport.open.mock.calls.at(-1)![1];
    expect((note as HTMLTextAreaElement).value).toBe("Pouco gelo");
    await screen.findByRole("alert");
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(transport.toastError).not.toHaveBeenCalled();
    expect(
      screen.getAllByRole("button", { name: "Tentar novamente" }),
    ).toHaveLength(1);
    const editingDialog = screen.getByRole("dialog", {
      name: "Editar produto",
    });
    const retryButton = within(editingDialog).getByRole("button", {
      name: "Tentar novamente",
    });
    expect(retryButton.closest("fieldset")).toBeNull();
    expect(retryButton.closest("[inert]")).toBeNull();
    retryButton.focus();
    expect(document.activeElement).toBe(retryButton);
    expect(
      (
        screen.getByRole("button", {
          name: /Salvar alterações/,
        }) as HTMLButtonElement
      ).matches(":disabled"),
    ).toBe(true);
    await act(async () => {
      fireEvent.click(retryButton);
      await transport.open.mock.results.at(-1)!.value;
    });
    expect(transport.open.mock.calls.at(-1)![1]).toEqual(data);
    expect(f.getDetail()!.itens).toHaveLength(1);
    expect(f.getDetail()!.itens[0].configurationSnapshot).toMatchObject({
      note: "Pouco gelo",
      option: { label: "500 ml" },
    });
    await waitFor(() =>
      expect(
        screen.queryByPlaceholderText("Algum detalhe para este item?"),
      ).toBeNull(),
    );
    expect(await screen.findByText("Alteração salva.")).toBeTruthy();
    expect(transport.toastSuccess).not.toHaveBeenCalledWith("Dados salvos.");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("DEC-461 editar diretamente da revisão", () => {
  async function review() {
    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("button", { name: "Confirmar pedido" }).at(-1)!,
      );
      await transport.query.mock.results.at(-1)!.value;
    });
    fireEvent.click(screen.getByRole("button", { name: /^Editar$/ }));
  }
  it("um item abre a ficha preenchida, salva escolhas e retorna à revisão sem enviar", async () => {
    const f = await fixture();
    const rendered = render(view(f.selection));
    await open();
    await add();
    rendered.rerender(view(f.selection));
    await review();
    expect(
      await screen.findByRole("dialog", { name: "Editar produto" }),
    ).toBeTruthy();
    expect(screen.queryByRole("textbox", { name: "Quantidade" })).toBeNull();
    const note = await screen.findByPlaceholderText(
      "Algum detalhe para este item?",
    );
    fireEvent.change(note, { target: { value: "Pouco gelo" } });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Salvar alterações/ }),
      );
      await transport.open.mock.results.at(-1)!.value;
    });
    rendered.rerender(view(f.selection));
    expect(screen.getByRole("dialog", { name: "Revisar pedido" })).toBeTruthy();
    expect(f.getDetail()!.pedido.status).toBe("aberto");
    expect(f.getDetail()!.itens[0].configurationSnapshot).toMatchObject({
      note: "Pouco gelo",
      option: { label: "500 ml" },
    });
    expect(getFunctionName(transport.open.mock.calls.at(-1)![0])).toBe(
      "venda/cart:saveReviewEdits",
    );
  });
  it("vários itens só gravam ao salvar; manter descarta quantidade e preserva pedido", async () => {
    const f = await fixture(true, true);
    const rendered = render(view(f.selection));
    await open();
    await add();
    rendered.rerender(view(f.selection));
    const before = structuredClone(f.getDetail());
    await review();
    expect(screen.getByRole("dialog", { name: "Editar pedido" })).toBeTruthy();
    const writes = transport.open.mock.calls.length;
    fireEvent.click(
      screen.getAllByRole("button", {
        name: "Aumentar quantidade de Suco de Laranja",
      })[0],
    );
    expect(f.getDetail()).toEqual(before);
    fireEvent.click(screen.getByRole("button", { name: "Manter" }));
    expect(screen.getByRole("dialog", { name: "Revisar pedido" })).toBeTruthy();
    expect(transport.open.mock.calls).toHaveLength(writes);
    fireEvent.click(screen.getByRole("button", { name: /^Editar$/ }));
    fireEvent.click(
      screen.getAllByRole("button", {
        name: "Aumentar quantidade de Suco de Laranja",
      })[0],
    );
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Salvar alterações" }),
      );
      await transport.open.mock.results.at(-1)!.value;
    });
    rendered.rerender(view(f.selection));
    expect(screen.getByRole("dialog", { name: "Revisar pedido" })).toBeTruthy();
    expect(f.getDetail()!.itens[0].quantidade).toBe(
      before!.itens[0].quantidade + 1,
    );
    expect(transport.open.mock.calls).toHaveLength(writes + 1);
  });
  it("resposta perdida conserva rascunho e repete o mesmo conjunto uma única vez", async () => {
    const f = await fixture();
    const scenario = () => (
      <CatalogOperationFeedbackProvider>
        {view(f.selection)}
      </CatalogOperationFeedbackProvider>
    );
    const rendered = render(scenario());
    await open();
    await add();
    rendered.rerender(scenario());
    await review();
    fireEvent.change(
      await screen.findByPlaceholderText("Algum detalhe para este item?"),
      { target: { value: "Preservar nota" } },
    );
    const real = transport.open.getMockImplementation()!;
    transport.open.mockImplementationOnce(async (ref, args) => {
      await real(ref, args);
      throw new Error("resposta perdida");
    });
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Salvar alterações/ }),
      );
      await expect(transport.open.mock.results.at(-1)!.value).rejects.toThrow();
    });
    rendered.rerender(scenario());
    const data = transport.open.mock.calls.at(-1)![1];
    const events = await f.t.run((ctx) =>
      ctx.db.query("eventosPedido").collect(),
    );
    expect(
      (
        screen.getByPlaceholderText(
          "Algum detalhe para este item?",
        ) as HTMLTextAreaElement
      ).value,
    ).toBe("Preservar nota");
    expect(
      screen.getAllByRole("button", { name: "Tentar novamente" }),
    ).toHaveLength(1);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Tentar novamente" }));
      await transport.open.mock.results.at(-1)!.value;
    });
    rendered.rerender(scenario());
    expect(transport.open.mock.calls.at(-1)![1]).toEqual(data);
    expect(
      await f.t.run((ctx) => ctx.db.query("eventosPedido").collect()),
    ).toEqual(events);
    expect(screen.getByRole("dialog", { name: "Revisar pedido" })).toBeTruthy();
  });
});

it("DEC461 mantém alterações anteriores da sacola ao abrir, salvar e reabrir a ficha", async () => {
  const f = await fixture(true, true);
  const rendered = render(view(f.selection));
  await open();
  await add();
  rendered.rerender(view(f.selection));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Confirmar pedido" }));
    await transport.query.mock.results.at(-1)!.value;
  });
  fireEvent.click(screen.getByRole("button", { name: /^Editar$/ }));
  const writes = transport.open.mock.calls.length;
  fireEvent.click(
    screen.getAllByRole("button", {
      name: "Aumentar quantidade de Suco de Laranja",
    })[0],
  );
  fireEvent.click(
    screen.getAllByRole("button", { name: "Editar Suco de Laranja" })[1],
  );
  fireEvent.change(
    await screen.findByPlaceholderText("Algum detalhe para este item?"),
    { target: { value: "Nota em rascunho" } },
  );
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: /Salvar alterações/ }));
    await transport.query.mock.results.at(-1)!.value;
  });
  expect(screen.getByRole("dialog", { name: "Editar pedido" })).toBeTruthy();
  expect(transport.open.mock.calls).toHaveLength(writes);
  expect(f.getDetail()!.itens[1].observacaoItem).not.toBe("Nota em rascunho");
  fireEvent.click(
    screen.getAllByRole("button", { name: "Editar Suco de Laranja" })[1],
  );
  expect(
    (
      (await screen.findByPlaceholderText(
        "Algum detalhe para este item?",
      )) as HTMLTextAreaElement
    ).value,
  ).toBe("Nota em rascunho");
  fireEvent.click(screen.getByRole("button", { name: "Voltar para a sacola" }));
  await screen.findByRole("dialog", { name: "Editar pedido" });
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Salvar alterações" }));
    await transport.open.mock.results.at(-1)!.value;
  });
  rendered.rerender(view(f.selection));
  expect(f.getDetail()!.itens[0].quantidade).toBe(2);
  expect(f.getDetail()!.itens[1].observacaoItem).toBe("Nota em rascunho");
  expect(transport.open.mock.calls).toHaveLength(writes + 1);
});
