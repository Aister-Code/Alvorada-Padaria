// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { convexTest } from "convex-test";
import { getFunctionName } from "convex/server";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { api } from "@/convex/_generated/api";
import schema from "@/convex/schema";
import {
  alvoradaProducts,
  photoBatchProductSeeds,
  sweetsAndSnacksProductSeeds,
  iceCreamsAndBakedSnacksProductSeeds,
  drinksAndBiscuitProductSeeds,
  confirmedPhotoProductSeeds,
  beverageBatch298ProductSeeds,
  photoBatch300ProductSeeds,
} from "@/convex/catalog/alvoradaCatalogData";
import { OperatorContext } from "@/auth/sessionCredential";
import PriceListPage from "./page";
const transport = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));
vi.mock("convex/react", () => ({
  useMutation: (ref: Parameters<typeof getFunctionName>[0]) =>
    (args: unknown) => transport.write(getFunctionName(ref), args),
  useQuery: (ref: Parameters<typeof getFunctionName>[0], args?: unknown) =>
    args === "skip" ? undefined : transport.read(getFunctionName(ref), args),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
async function fixture() {
  const t = convexTest(schema, {
    "./catalog/list.ts": () => import("@/convex/catalog/list"),
    "./_generated/server.js": () => import("@/convex/_generated/server.js"),
  });
  const ids = await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", {
      name: "Lanches",
      slug: "lanches",
      icon: "food",
      active: true,
      order: 1,
    });
    const pizzaCategory = await ctx.db.insert("categories", {
      name: "Pizzas",
      slug: "pizzas",
      icon: "pizza",
      active: true,
      order: 2,
    });
    const base = { categoryId, active: true, featured: false };
    const bakeryCategory = await ctx.db.insert("categories", {
      name: "Padaria",
      slug: "padaria",
      icon: "wheat",
      active: true,
      order: 3,
    });
    const convenienceCategory = await ctx.db.insert("categories", {
      name: "Conveniência",
      slug: "conveniencia",
      icon: "store",
      active: true,
      order: 4,
    });
    const drinkCategory = await ctx.db.insert("categories", {
      name: "Bebidas",
      slug: "bebidas",
      icon: "cup-soda",
      active: true,
      order: 5,
    });
    const photographedIds = new Set(
      [
        ...photoBatchProductSeeds,
        ...sweetsAndSnacksProductSeeds,
        ...iceCreamsAndBakedSnacksProductSeeds,
        ...drinksAndBiscuitProductSeeds,
        ...confirmedPhotoProductSeeds,
        ...beverageBatch298ProductSeeds,
        ...photoBatch300ProductSeeds,
      ].map((product) => product.documentalId),
    );
    const photographedCategories: Record<string, typeof bakeryCategory> = {
      PADARIA: bakeryCategory,
      CONVENIENCIA: convenienceCategory,
      BEBIDAS: drinkCategory,
    };
    for (const cake of alvoradaProducts.filter(
      (product) =>
        product.categoryCode === "PADARIA" ||
        photographedIds.has(product.documentalId),
    ))
      await ctx.db.insert("products", {
        ...base,
        categoryId: photographedCategories[cake.categoryCode],
        documentKey: cake.documentKey,
        name: cake.name,
        origin: cake.origin,
        saleUnit: cake.saleUnit,
        basePrice: cake.basePrice,
        priceStatus: cake.priceStatus,
        migrationStatus: cake.migrationStatus,
      });
    const burger = await ctx.db.insert("products", {
      ...base,
      documentKey: "burger",
      name: "Alvorada Burguer",
      basePrice: 24,
      priceStatus: "confirmado",
    });
    await ctx.db.insert("products", {
      ...base,
      documentKey: "pending",
      name: "Lanche pendente",
      priceStatus: "pendente",
    });
    await ctx.db.insert("products", {
      ...base,
      documentKey: "zero",
      name: "Item gratuito",
      basePrice: 0,
      priceStatus: "confirmado",
    });
    const pizza = await ctx.db.insert("products", {
      ...base,
      categoryId: pizzaCategory,
      documentKey: "pizza",
      name: "Calabresa",
      basePrice: 1,
      priceStatus: "confirmado",
    });
    const options = [];
    for (const [label, price] of [
      ["Média", 40],
      ["Grande", 60],
    ] as const)
      options.push(
        await ctx.db.insert("productOptions", {
          productId: pizza,
          documentKey: `pizza-${label}`,
          code: label,
          label,
          optionType: "tamanho",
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
    return { burger, pizza, options };
  });
  const products = await t.query(api.catalog.list.listProducts, {}),
    categories = await t.query(api.catalog.list.listCategories, {});
  transport.read.mockImplementation((name) =>
    name.endsWith("listProducts") || name.endsWith("listForManagement") || name.endsWith("listForUnit")
      ? products
      : categories,
  );
  return { t, ids, products, categories };
}
function view(
  start = vi.fn(),
  role = "gerente",
  ready = true,
  credential: string | null = "a".repeat(64),
  back = vi.fn(),
  units = ["matriz"],
) {
  return (
    <OperatorContext.Provider
      value={{
        credential,
        ready,
        operator: {
          operatorId: "TEST",
          name: "Colaborador fictício",
          role,
          units,
        },
        login: vi.fn(),
        logout: vi.fn(),
      }}
    >
      <PriceListPage onBack={back} onStartSale={start} />
    </OperatorContext.Provider>
  );
}
it("DEC-ERP-724 consulta e edita preços da Filial e reserva Consolidado ao Dono", async () => {
  const f = await fixture();
  const matriz = { ...f.products[0], name: "Produto por unidade", options: [], hasOptions: false,
    active: true, sellable: true, priceStatus: "confirmado", basePrice: 10 };
  const filial = { ...matriz, basePrice: 12, localPriceVersion: 2 };
  const start = vi.fn();
  transport.read.mockImplementation(name => {
    if (name.endsWith("listForManagement")) return [matriz];
    if (name.endsWith("listForUnit")) return [filial];
    if (name.endsWith("compareUnitPrices")) return { matriz: [matriz], filial: [filial] };
    return f.categories;
  });
  transport.write.mockImplementation(async (name, args) => {
    if (!name.endsWith("copyFromMatriz")) return;
    return args.paginationOpts.cursor
      ? { copied: 2, done: true, cursor: "end" }
      : { copied: 1, done: false, cursor: "next" };
  });
  const units = ["matriz", "filial-1"];
  const { rerender } = render(view(start, "proprietaria", true, "a".repeat(64), vi.fn(), units));
  fireEvent.change(screen.getByLabelText("Unidade"), { target: { value: "filial-1" } });
  fireEvent.click(screen.getByRole("button", { name: "PDV · Produto por unidade" }));
  expect(start).toHaveBeenCalledWith({ productId: matriz._id, name: matriz.name }, "filial-1");
  fireEvent.click(screen.getByRole("button", { name: "Editar preços" }));
  const editor = within(screen.getByRole("dialog", { name: "Preços de venda" }));
  fireEvent.change(editor.getByLabelText("Preço de venda (R$)"), { target: { value: "13,50" } });
  fireEvent.click(editor.getByRole("button", { name: "Salvar preços" }));
  await screen.findByRole("button", { name: "Editar preços" });
  expect(transport.write).toHaveBeenCalledWith("catalog/unitProductPrices:save",
    expect.objectContaining({ unit: "filial-1", basePrice: 13.5, expectedVersion: 2 }));
  fireEvent.click(screen.getByRole("button", { name: "Copiar preços base da Matriz para Filial" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirmar cópia" }));
  expect(await screen.findByText("3 itens receberam preços da Matriz.")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Unidade"), { target: { value: "consolidado" } });
  expect(screen.getByText(/R\$\s*10,00/)).toBeTruthy();
  expect(screen.getByText(/R\$\s*12,00/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Editar preços" })).toBeNull();
  expect(screen.queryByRole("button", { name: "PDV" })).toBeNull();
  rerender(view(start, "gerente", true, "a".repeat(64), vi.fn(), units));
  expect(screen.queryByRole("option", { name: "Consolidado" })).toBeNull();
});
describe("DEC-CATALOGO-251: Lista de preços", () => {
  it("DEC-CATALOGO-297: gerente recupera inativos pela linha e a equipe não recebe controles de edição", async () => {
    const f = await fixture();
    const inactive = {
      ...f.products[0],
      _id: "inactive-test",
      name: "Produto desligado",
      active: false,
      sellable: false,
    };
    transport.read.mockImplementation((name) =>
      name.endsWith("listForManagement")
        ? [...f.products, inactive]
        : name.endsWith("listProducts") || name.endsWith("listForUnit")
          ? f.products
          : f.categories,
    );
    const { rerender } = render(view());
    const row = screen.getByRole("region", { name: "Produto desligado" });
    expect(
      within(row).getByRole("button", { name: "Editar Produto desligado" }),
    ).toBeTruthy();
    expect(within(row).getByText("Inativo")).toBeTruthy();
    expect(within(row).getByRole("switch").getAttribute("aria-checked")).toBe(
      "false",
    );
    rerender(view(vi.fn(), "atendente"));
    expect(
      screen.queryByRole("region", { name: "Produto desligado" }),
    ).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.queryByRole("button", { name: /^Editar / })).toBeNull();
  });
  it("DEC-CATALOGO-295: busca novas bebidas e encaminha ao PDV com foto e preço correto sem escrever", async () => {
    const f = await fixture(),
      start = vi.fn();
    const snapshot = () =>
      f.t.run(async (ctx) => ({
        products: await ctx.db.query("products").collect(),
        orders: await ctx.db.query("pedidos").collect(),
        items: await ctx.db.query("itensPedido").collect(),
      }));
    const before = await snapshot();
    render(view(start));
    for (const [name, image] of [
      [
        "Gatorade - Morango e maracujá 500 ml",
        "/catalog/bebidas/lote-295/gatorade-morango-e-maracuja-500ml-v1.jpg",
      ],
      [
        "Gatorade - Laranja 500 ml",
        "/catalog/bebidas/lote-295/gatorade-laranja-500ml-v1.jpg",
      ],
      [
        "Tampico Frutas Cítricas 450 ml",
        "/catalog/bebidas/lote-295/tampico-frutas-citricas-450ml-v1.jpg",
      ],
      [
        "Gatorade - Uva 500 ml",
        "/catalog/bebidas/lote-295/gatorade-uva-500ml-v1.jpg",
      ],
      [
        "Gatorade - Tangerina 500 ml",
        "/catalog/bebidas/lote-295/gatorade-tangerina-500ml-v1.jpg",
      ],
      [
        "Puragua Citrus 497 ml",
        "/catalog/bebidas/lote-295/puragua-citrus-497ml-v1.jpg",
      ],
      ["Monster Energy", "/catalog/bebidas/lote-295/monster-energy-v1.jpg"],
      [
        "Puragua Soda - Com gás 497 ml",
        "/catalog/bebidas/lote-295/puragua-soda-com-gas-497ml-v1.jpg",
      ],
      [
        "Blue Ray Energy Drink 350 ml",
        "/catalog/bebidas/lote-295/blue-ray-energy-drink-350ml-v1.jpg",
      ],
      [
        "Del Valle - Uva 1 litro",
        "/catalog/bebidas/lote-295/del-valle-uva-1l-v1.jpg",
      ],
      [
        "Guaraná Antarctica 269 ml",
        "/catalog/bebidas/lote-295/guarana-antarctica-269ml-v1.jpg",
      ],
      [
        "Guaraná Antarctica 350 ml",
        "/catalog/bebidas/lote-295/guarana-antarctica-350ml-v1.jpg",
      ],
      [
        "Tônica Antarctica - Zero açúcares",
        "/catalog/bebidas/lote-295/tonica-antarctica-zero-acucares-v1.jpg",
      ],
      [
        "H2OH! - Limão 1,5 litro",
        "/catalog/bebidas/lote-295/h2oh-limao-1-5l-v1.jpg",
      ],
    ]) {
      fireEvent.change(
        screen.getByRole("searchbox", { name: "Buscar produto" }),
        { target: { value: name } },
      );
      const row = screen.getByRole("region", { name });
      expect(within(row).getByRole("img").getAttribute("src")).toBe(image);
      expect(within(row).getByText(/1,00/)).toBeTruthy();
      fireEvent.click(
        within(row).getByRole("button", { name: `PDV · ${name}` }),
      );
      expect(start).toHaveBeenLastCalledWith({
        productId: f.products.find((p) => p.name === name)!._id,
        name,
      });
    }
    expect(await snapshot()).toEqual(before);
  });

  it("DEC-CATALOGO-294: busca sorvetes e salgados com fotos corretas e cinco assados sem foto ao encaminhar ao PDV", async () => {
    const f = await fixture(),
      start = vi.fn();
    const before = await f.t.run(async (ctx) => ({
      products: await ctx.db.query("products").collect(),
      orders: await ctx.db.query("pedidos").collect(),
      items: await ctx.db.query("itensPedido").collect(),
    }));
    render(view(start));
    for (const [name, image] of [
      [
        "Sorvete Mega Bom - Flocos",
        "/catalog/conveniencia/sorvete-mega-bom-flocos-v1.jpg",
      ],
      [
        "Sorvete Mega Bom - Prestigi Coco",
        "/catalog/conveniencia/sorvete-mega-bom-prestigi-coco-v1.jpg",
      ],
      [
        "Sorvete Mega Bom - Napolitano",
        "/catalog/conveniencia/sorvete-mega-bom-napolitano-v1.jpg",
      ],
      [
        "Sorvete Mega Bom - Torta Alemã",
        "/catalog/conveniencia/sorvete-mega-bom-torta-alema-v1.jpg",
      ],
      [
        "Sorvete Mega Bom - Kinder Novo",
        "/catalog/conveniencia/sorvete-mega-bom-kinder-novo-v1.jpg",
      ],
      [
        "Sorvete Mega Bom - Lacta",
        "/catalog/conveniencia/sorvete-mega-bom-lacta-v1.jpg",
      ],
      [
        "Sorvete Mega Bom - Tentação",
        "/catalog/conveniencia/sorvete-mega-bom-tentacao-v1.jpg",
      ],
      [
        "Picolé Chocomaster ao leite",
        "/catalog/conveniencia/picole-chocomaster-ao-leite-v1.jpg",
      ],
      ["Picolé Pistache", "/catalog/conveniencia/picole-pistache-v1.jpg"],
      [
        "Paleta mexicana - Ninho com Nutella",
        "/catalog/conveniencia/paleta-mexicana-ninho-com-nutella-v1.jpg",
      ],
      [
        "Cone Tornado Chocolate",
        "/catalog/conveniencia/cone-tornado-chocolate-v1.jpg",
      ],
      ["Picolé Maracujá", "/catalog/conveniencia/picole-maracuja-v1.jpg"],
      ["Picolé Brownie", "/catalog/conveniencia/picole-brownie-v1.jpg"],
      [
        "Picolé Bom D+ Cookies & Cream",
        "/catalog/conveniencia/picole-bom-d-mais-cookies-cream-v1.jpg",
      ],
      [
        "Picolé Chiclete com Banana",
        "/catalog/conveniencia/picole-chiclete-com-banana-v1.jpg",
      ],
      ["Picolé Mega Skimo", "/catalog/conveniencia/picole-mega-eskimo-v1.jpg"],
      [
        "Picolé Black Chocolate",
        "/catalog/conveniencia/picole-black-chocolate-v1.jpg",
      ],
      ["Picolé Crocante", "/catalog/conveniencia/picole-crocante-v1.jpg"],
      ["Picolé Crockito", "/catalog/conveniencia/picole-crockito-v1.jpg"],
      ["Assado de carne", null],
      ["Assado de frango", null],
      ["Assado de frango com queijo", null],
      ["Assado de frango com catupiry", null],
      ["Assado de presunto e queijo", null],
    ] as const) {
      fireEvent.change(
        screen.getByRole("searchbox", { name: "Buscar produto" }),
        {
          target: { value: name },
        },
      );
      const row = screen.getByRole("region", { name });
      if (image)
        expect(within(row).getByRole("img").getAttribute("src")).toBe(image);
      else expect(within(row).queryByRole("img")).toBeNull();
      expect(within(row).getByText(/1,00/)).toBeTruthy();
      fireEvent.click(
        within(row).getByRole("button", { name: `PDV · ${name}` }),
      );
      expect(start).toHaveBeenLastCalledWith({
        productId: f.products.find((product) => product.name === name)!._id,
        name,
      });
    }
    expect(
      await f.t.run(async (ctx) => ({
        products: await ctx.db.query("products").collect(),
        orders: await ctx.db.query("pedidos").collect(),
        items: await ctx.db.query("itensPedido").collect(),
      })),
    ).toEqual(before);
  });

  it("DEC-CATALOGO-293: busca os dezessete produtos e mantém Esfirra - Frango sem foto ao encaminhar ao PDV", async () => {
    const f = await fixture(),
      start = vi.fn();
    const before = await f.t.run(async (ctx) => ({
      products: await ctx.db.query("products").collect(),
      orders: await ctx.db.query("pedidos").collect(),
      items: await ctx.db.query("itensPedido").collect(),
    }));
    render(view(start));
    for (const [name, image] of [
      ["Trident Menta", "/catalog/conveniencia/trident-menta-v1.jpg"],
      [
        "Trident Tutti-frutti",
        "/catalog/conveniencia/trident-tutti-frutti-v1.jpg",
      ],
      [
        "Mentos Pure Fresh Spearmint",
        "/catalog/conveniencia/mentos-pure-fresh-spearmint-v1.jpg",
      ],
      ["Trident Morango", "/catalog/conveniencia/trident-morango-v1.jpg"],
      ["Trident Hortelã", "/catalog/conveniencia/trident-hortela-v1.jpg"],
      ["Mentos Rainbow", "/catalog/conveniencia/mentos-rainbow-v1.jpg"],
      ["Mentos Fruit", "/catalog/conveniencia/mentos-fruit-v1.jpg"],
      ["Halls Morango", "/catalog/conveniencia/halls-morango-v1.jpg"],
      ["Mentos Mint", "/catalog/conveniencia/mentos-mint-v1.jpg"],
      ["Halls Menta", "/catalog/conveniencia/halls-menta-v1.jpg"],
      [
        "Pastel frito - Carne e queijo",
        "/catalog/padaria/pastel-frito-carne-e-queijo-v1.jpg",
      ],
      [
        "Pastel frito - Frango com catupiry",
        "/catalog/padaria/pastel-frito-frango-com-catupiry-v1.jpg",
      ],
      ["Pastel frito - Pizza", "/catalog/padaria/pastel-frito-pizza-v1.jpg"],
      ["Pastel frito - Carne", "/catalog/padaria/pastel-frito-carne-v1.jpg"],
      ["Pão pizza", "/catalog/padaria/pao-pizza-v1.jpg"],
      ["Esfirra - Carne", "/catalog/padaria/esfirra-carne-v1.jpg"],
      ["Esfirra - Frango", null],
    ] as const) {
      fireEvent.change(
        screen.getByRole("searchbox", { name: "Buscar produto" }),
        {
          target: { value: name },
        },
      );
      const row = screen.getByRole("region", { name });
      if (image)
        expect(within(row).getByRole("img").getAttribute("src")).toBe(image);
      else expect(within(row).queryByRole("img")).toBeNull();
      expect(within(row).getByText(/1,00/)).toBeTruthy();
      fireEvent.click(
        within(row).getByRole("button", { name: `PDV · ${name}` }),
      );
      expect(start).toHaveBeenLastCalledWith({
        productId: f.products.find((product) => product.name === name)!._id,
        name,
      });
    }
    expect(
      await f.t.run(async (ctx) => ({
        products: await ctx.db.query("products").collect(),
        orders: await ctx.db.query("pedidos").collect(),
        items: await ctx.db.query("itensPedido").collect(),
      })),
    ).toEqual(before);
  });

  it("DEC-CATALOGO-292: encontra os novos produtos com fotos e encaminha ao PDV sem gravar pedidos", async () => {
    const f = await fixture(),
      start = vi.fn();
    const before = await f.t.run(async (ctx) => ({
      products: await ctx.db.query("products").collect(),
      orders: await ctx.db.query("pedidos").collect(),
    }));
    render(view(start));
    for (const [name, image] of [
      ["Pipoca Ninho", "/catalog/conveniencia/pipoca-ninho-v1.jpg"],
      ["Kapo Uva", "/catalog/conveniencia/kapo-uva-v1.jpg"],
      ["Pão sovado", "/catalog/padaria/pao-sovado-v1.jpg"],
    ]) {
      fireEvent.change(
        screen.getByRole("searchbox", { name: "Buscar produto" }),
        { target: { value: name } },
      );
      const row = screen.getByRole("region", { name });
      expect(within(row).getByRole("img").getAttribute("src")).toBe(image);
      expect(within(row).getByText(/1,00/)).toBeTruthy();
      fireEvent.click(
        within(row).getByRole("button", { name: `PDV · ${name}` }),
      );
      expect(start).toHaveBeenLastCalledWith({
        productId: f.products.find((product) => product.name === name)!._id,
        name,
      });
    }
    expect(
      await f.t.run(async (ctx) => ({
        products: await ctx.db.query("products").collect(),
        orders: await ctx.db.query("pedidos").collect(),
      })),
    ).toEqual(before);
  });

  it("DEC-CATALOGO-298: encontra as 15 bebidas novas com foto e encaminha ao PDV sem gravar pedidos", async () => {
    const f = await fixture(),
      start = vi.fn();
    const before = await f.t.run(async (ctx) => ({
      products: await ctx.db.query("products").collect(),
      orders: await ctx.db.query("pedidos").collect(),
    }));
    render(view(start));
    for (const seed of beverageBatch298ProductSeeds) {
      fireEvent.change(
        screen.getByRole("searchbox", { name: "Buscar produto" }),
        { target: { value: seed.name } },
      );
      const row = screen.getByRole("region", { name: seed.name });
      expect(within(row).getByRole("img").getAttribute("src")).toContain(
        "/catalog/bebidas/lote-298/",
      );
      expect(within(row).getByText(/1,00/)).toBeTruthy();
      fireEvent.click(
        within(row).getByRole("button", { name: `PDV · ${seed.name}` }),
      );
      expect(start).toHaveBeenLastCalledWith({
        productId: f.products.find((product) => product.name === seed.name)!
          ._id,
        name: seed.name,
      });
    }
    expect(
      await f.t.run(async (ctx) => ({
        products: await ctx.db.query("products").collect(),
        orders: await ctx.db.query("pedidos").collect(),
      })),
    ).toEqual(before);
  });

  it("DEC-CATALOGO-288: busca os bolos com foto e preço provisório sem substituir preços anteriores", async () => {
    const { products } = await fixture(),
      start = vi.fn();
    render(view(start));
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      {
        target: { value: "bolo" },
      },
    );
    expect(screen.getAllByRole("img")).toHaveLength(5); // Inclui Mortadela Bolonha na busca por "bolo".
    expect(
      screen.getByRole("region", { name: "Mortadela Bolonha" }),
    ).toBeTruthy();
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      {
        target: { value: "milho" },
      },
    );
    const cake = screen.getByRole("region", { name: "Bolo de milho" });
    expect(within(cake).getByRole("img").getAttribute("src")).toBe(
      "/catalog/padaria/bolo-de-milho-v1.jpg",
    );
    expect(within(cake).getByText(/1,00/)).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Bolo neutro" })).toBeNull();
    fireEvent.click(
      within(cake).getByRole("button", { name: "PDV · Bolo de milho" }),
    );
    expect(start).toHaveBeenCalledWith({
      productId: products.find((product) => product.name === "Bolo de milho")!
        ._id,
      name: "Bolo de milho",
    });
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      {
        target: { value: "alvorada" },
      },
    );
    expect(
      within(
        screen.getByRole("region", { name: "Alvorada Burguer" }),
      ).getByText(/24,00/),
    ).toBeTruthy();
  });
  it("mostra preços reais, distingue opções e preserva pendências e zero confirmado", async () => {
    await fixture();
    render(view());
    expect(
      within(
        screen.getByRole("region", { name: "Alvorada Burguer" }),
      ).getByText(/24,00/),
    ).toBeTruthy();
    const pizza = screen.getByRole("region", { name: "Calabresa" });
    expect(within(pizza).getByText("Média")).toBeTruthy();
    expect(within(pizza).getByText(/40,00/)).toBeTruthy();
    expect(within(pizza).getByText(/60,00/)).toBeTruthy();
    expect(within(pizza).queryByText(/1,00/)).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Lanche pendente" })).getByText(
        "Preço indisponível",
      ),
    ).toBeTruthy();
    expect(
      within(
        screen.getByRole("region", { name: "Lanche pendente" }),
      ).queryByRole("button", { name: /PDV/ }),
    ).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Item gratuito" })).getByText(
        /0,00/,
      ),
    ).toBeTruthy();
    if (process.env.DELIVERY251_SNAPSHOTS)
      writeFileSync(
        path.join(
          process.env.DELIVERY251_SNAPSHOTS,
          "alvorada-delivery251-prices.html",
        ),
        document.body.innerHTML,
      );
  });
  it("encaminha apenas a opção escolhida, sem enviar preço nem gravar pedido", async () => {
    const f = await fixture(),
      start = vi.fn();
    const before = await f.t.run(async (ctx) => ({
      products: await ctx.db.query("products").collect(),
      orders: await ctx.db.query("pedidos").collect(),
      items: await ctx.db.query("itensPedido").collect(),
    }));
    render(view(start));
    fireEvent.click(
      screen.getByRole("button", { name: "PDV · Calabresa · Grande" }),
    );
    expect(start).toHaveBeenCalledWith({
      productId: f.ids.pizza,
      selectedOptionId: f.ids.options[1],
      name: "Calabresa",
    });
    expect(
      await f.t.run(async (ctx) => ({
        products: await ctx.db.query("products").collect(),
        orders: await ctx.db.query("pedidos").collect(),
        items: await ctx.db.query("itensPedido").collect(),
      })),
    ).toEqual(before);
    fireEvent.click(screen.getByRole("button", { name: /^PDV$/ }));
    expect(start).toHaveBeenLastCalledWith();
  });
  it("busca sem acentos, filtra por categoria e volta pelo controle canônico", async () => {
    await fixture();
    const back = vi.fn();
    render(view(vi.fn(), "atendente", true, "a".repeat(64), back));
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Buscar produto" }),
      { target: { value: "ALVORADA" } },
    );
    expect(screen.queryByRole("region", { name: "Calabresa" })).toBeNull();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Pizzas" }));
    expect(screen.getByRole("region", { name: "Calabresa" })).toBeTruthy();
    expect(
      screen.queryByRole("region", { name: "Alvorada Burguer" }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Voltar ao Centro de Operações" }),
    );
    expect(back).toHaveBeenCalledOnce();
  });
  it("carregamento e sessão encerrada removem a consulta", () => {
    const { rerender } = render(view(vi.fn(), "gerente", false));
    expect(screen.getByRole("status")).toBeTruthy();
    expect(transport.read).not.toHaveBeenCalled();
    rerender(view(vi.fn(), "gerente", true, null));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(transport.read).not.toHaveBeenCalled();
  });
  it("perfil sem Venda não monta a Lista de preços", () => {
    render(view(vi.fn(), "producao"));
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(transport.read).not.toHaveBeenCalled();
  });
});
