import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import type { WithoutSystemFields } from "convex/server";
import type { QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import schema from "../schema";
import { collectCatalogIssues } from "./managerIssueSource";
import { currentItems } from "./managerIssues";
import {
  alvoradaProducts,
  managerDocumentPendingIssues,
} from "./alvoradaCatalogData";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
const meta = {
  createdAt: "2026-10-08T12:00:00Z",
  updatedAt: "2026-10-08T12:00:00Z",
  version: "fixture",
};
const notes = {
  availability: "Disponibilidade da Matriz pendente de conferência.",
  duplicate:
    "Mais de uma configuração ativa de disponibilidade; conferir os vínculos.",
  option: "Opção sem preço confirmado.",
  price: "Produto sem preço confirmado.",
  group: "Grupo de personalização vinculado indisponível.",
  complement: "Personalização vinculada pendente de confirmação.",
  upgrade: "Upgrade ou borda vinculados pendentes de confirmação.",
  pizza: "Configuração da pizza pendente de confirmação.",
  volume: "Conferir o volume da embalagem.",
  photo: "Foto do produto pendente.",
  water:
    "Conferir a apresentação da foto da água com gás nas opções da Água Mineral.",
};
async function fixture() {
  const t = convexTest(schema, modules);
  const categoryId = await t.run((ctx) =>
    ctx.db.insert("categories", {
      name: "Teste",
      slug: "teste-339",
      icon: "",
      order: 0,
      active: true,
    }),
  );
  const product = (
    name: string,
    fields: Partial<WithoutSystemFields<Doc<"products">>> = {},
  ) =>
    t.run((ctx) =>
      ctx.db.insert("products", {
        categoryId,
        name,
        active: true,
        featured: false,
        basePrice: 10,
        priceStatus: "confirmado",
        ...meta,
        ...fields,
      }),
    );
  const availability = (
    productId: Id<"products">,
    fields: Partial<WithoutSystemFields<Doc<"productUnitAvailability">>> = {},
  ) =>
    t.run((ctx) =>
      ctx.db.insert("productUnitAvailability", {
        productId,
        unit: "matriz",
        available: true,
        temporarilyUnavailable: false,
        active: true,
        ...meta,
        ...fields,
      }),
    );
  const option = (
    productId: Id<"products">,
    fields: Partial<WithoutSystemFields<Doc<"productOptions">>> = {},
  ) =>
    t.run((ctx) =>
      ctx.db.insert("productOptions", {
        productId,
        documentKey: "fixture-option",
        code: "U",
        label: "Unidade",
        optionType: "padrao",
        price: 10,
        priceStatus: "confirmado",
        active: true,
        sellable: true,
        required: false,
        displayOrder: 0,
        ...meta,
        ...fields,
      }),
    );
  const group = (
    fields: Partial<WithoutSystemFields<Doc<"complementGroups">>> = {},
  ) =>
    t.run((ctx) =>
      ctx.db.insert("complementGroups", {
        documentKey: "fixture-group",
        name: "Personalização",
        minSelections: 0,
        required: false,
        active: true,
        displayOrder: 0,
        ...meta,
        ...fields,
      }),
    );
  const link = (
    productId: Id<"products">,
    groupId: Id<"complementGroups">,
    displayOrder: number,
    active = true,
  ) =>
    t.run((ctx) =>
      ctx.db.insert("productComplementGroups", {
        productId,
        groupId,
        displayOrder,
        active,
        ...meta,
      }),
    );
  const item = (
    groupId: Id<"complementGroups">,
    fields: Partial<WithoutSystemFields<Doc<"complementItems">>> = {},
  ) =>
    t.run((ctx) =>
      ctx.db.insert("complementItems", {
        groupId,
        documentKey: "fixture-item",
        name: "Queijo",
        price: 1,
        priceStatus: "confirmado",
        active: true,
        sellable: true,
        displayOrder: 0,
        ...meta,
        ...fields,
      }),
    );
  const pizza = (
    productId: Id<"products">,
    fields: Partial<WithoutSystemFields<Doc<"pizzaConfigurations">>> = {},
  ) =>
    t.run((ctx) =>
      ctx.db.insert("pizzaConfigurations", {
        productId,
        pizzaKind: "salgada",
        allowedSizes: ["P", "M", "G"],
        maxFlavorsBySize: { P: 1, M: 2, G: 2 },
        secondFlavorAllowed: true,
        pricingPolicy: "media_arredondada_050",
        active: true,
        ...meta,
        ...fields,
      }),
    );
  const read = () => t.run((ctx) => collectCatalogIssues(ctx));
  return { t, product, availability, option, group, link, item, pizza, read };
}
describe("DEC-339 fonte de pendências em lotes", { timeout: 30000 }, () => {
  it("preserva disponibilidade da Matriz e regras de preço/opções inclusive produtos inativos", async () => {
    const f = await fixture();
    const missing = await f.product("Sem vínculos", {
      priceStatus: "pendente",
      basePrice: undefined,
    });
    const duplicate = await f.product("Duplicidade");
    await f.availability(duplicate, { available: false });
    await f.availability(duplicate);
    const foreign = await f.product("Disponível só filial");
    await f.availability(foreign, { unit: "filial" });
    await f.availability(foreign, { active: false });
    const inactive = await f.product("Produto inativo", {
      active: false,
      priceStatus: "pendente",
    });
    const validOption = await f.product("Preço confirmado na opção", {
      basePrice: undefined,
      priceStatus: "pendente",
    });
    await f.availability(validOption);
    await f.option(validOption);
    const pendingOption = await f.product("Opção pendente");
    await f.availability(pendingOption);
    await f.option(pendingOption, { priceStatus: "pendente" });
    const legacy = await f.product("Preço legado", {
      basePrice: undefined,
      priceStatus: undefined,
      price: 10,
    });
    await f.availability(legacy);
    await f.option(legacy, { active: false, priceStatus: "pendente" });
    const rows = await f.read(),
      byId = new Map(
        rows
          .filter((row) => row.productId)
          .map((row) => [row.productId, row.notes]),
      );
    expect(byId.get(missing)).toEqual([notes.availability, notes.price]);
    expect(byId.get(duplicate)).toEqual([notes.duplicate]);
    expect(byId.get(foreign)).toEqual([notes.availability]);
    expect(byId.get(inactive)).toEqual([notes.price]);
    expect(byId.has(validOption)).toBe(false);
    expect(byId.has(legacy)).toBe(false);
    expect(byId.get(pendingOption)).toEqual([notes.option]);
    expect(
      rows.filter((row) => row.productId).map((row) => row.productId),
    ).toEqual([missing, duplicate, foreign, inactive, pendingOption]);
  });
  it("preserva ordem de vínculos e ignora opções/itens/vínculos inativos", async () => {
    const f = await fixture(),
      product = await f.product("Vínculos ordenados");
    await f.availability(product);
    const unavailable = await f.group({ active: false }),
      pending = await f.group({ required: true }),
      ignored = await f.group({ active: false });
    // Creation order deliberately differs from the established display order.
    await f.link(product, unavailable, 20);
    await f.link(product, pending, 10);
    await f.link(product, ignored, 1, false);
    await f.item(pending, { active: false, priceStatus: "pendente" });
    await f.option(product, { active: false, priceStatus: "pendente" });
    expect(
      (await f.read()).find((row) => row.productId === product)?.notes,
    ).toEqual([notes.complement, notes.group]);
    const optional = await f.group();
    await f.link(product, optional, 0);
    await f.item(optional, { sellable: false });
    expect(
      (await f.read()).find((row) => row.productId === product)?.notes,
    ).toEqual([notes.complement, notes.group]);
  });
  it("mantém vínculos ausentes/upgrades inválidos e erro unique de pizza duplicada", async () => {
    const f = await fixture(),
      product = await f.product("Pizza");
    await f.availability(product);
    const deleted = await f.group();
    await f.link(product, deleted, 0);
    await f.t.run((ctx) => ctx.db.delete(deleted));
    await f.t.run(async (ctx) => {
      const upgrade = await ctx.db.insert("commercialUpgrades", {
        documentKey: "fixture-upgrade",
        name: "Borda",
        price: 3,
        priceStatus: "confirmado",
        operationalStatus: "inativo",
        active: true,
        displayOrder: 0,
        ...meta,
      });
      await ctx.db.insert("productUpgrades", {
        productId: product,
        upgradeId: upgrade,
        active: true,
        displayOrder: 0,
        ...meta,
      });
    });
    await f.pizza(product, { pricingPolicy: "pendente_validacao" });
    expect(
      (await f.read()).find((row) => row.productId === product)?.notes,
    ).toEqual([notes.group, notes.upgrade, notes.pizza]);
    await f.pizza(product);
    const direct = f.t.run((ctx) =>
      ctx.db
        .query("pizzaConfigurations")
        .withIndex("by_product", (q) => q.eq("productId", product))
        .unique(),
    );
    let originalMessage = "";
    try {
      await direct;
    } catch (error) {
      originalMessage = (error as Error).message;
    }
    expect(originalMessage).not.toBe("");
    await expect(f.read()).rejects.toThrow(originalMessage);
  });
  it("preserva fotos/volumes/documentos, identificação, notas e autoria do primeiro operador correspondente", async () => {
    const f = await fixture();
    const [first, second] = await f.t.run(async (ctx) => {
      const first = await ctx.db.insert("operators", {
        operatorId: "autor",
        name: "Primeiro",
        role: "gerente",
        pinHash: "fixture",
        units: ["matriz"],
        active: true,
      });
      const second = await ctx.db.insert("operators", {
        operatorId: "segundo",
        name: "Segundo",
        role: "gerente",
        pinHash: "fixture",
        units: ["matriz"],
        active: true,
      });
      await ctx.db.patch(first, { operatorId: String(second) });
      return [first, second];
    });
    const photo = await f.product("Foto pendente", {
      documentalId: "PAD-014",
      documentKey: "foto-339",
      createdBy: String(second),
    });
    await f.availability(photo);
    const volume = await f.product("Leite", {
      documentalId: "BEB-036",
      createdBy: "desconhecido",
    });
    await f.availability(volume);
    const knownVolume = await f.product("Leite 1 litro", {
      documentalId: "BEB-036",
    });
    await f.availability(knownVolume);
    const water = await f.product("Água com gás", {
      documentalId: "BEB-004",
      imageUrl: "outra.jpg",
    });
    await f.availability(water);
    const rows = await f.read();
    expect(rows.find((row) => row.productId === photo)).toMatchObject({
      productKey: "foto-339",
      notes: [notes.photo],
      issues: [
        {
          origin: "fotos",
          note: notes.photo,
          date: "2026-10-08",
          collaboratorId: String(second),
          collaborator: "Primeiro",
        },
      ],
    });
    expect(rows.find((row) => row.productId === volume)).toMatchObject({
      productKey: String(volume),
      notes: [notes.volume],
      issues: [
        {
          origin: "volumes",
          collaboratorId: "unknown",
          collaborator: "Não informado",
        },
      ],
    });
    expect(rows.some((row) => row.productId === knownVolume)).toBe(false);
    expect(rows.find((row) => row.productId === water)?.notes).toEqual([
      notes.water,
    ]);
    expect(rows.filter((row) => row.productId === null)).toEqual(
      managerDocumentPendingIssues.map((pending) => ({
        productId: null,
        productKey: pending.key,
        name: pending.name,
        active: false,
        notes: [pending.note],
        issues: [
          {
            origin: "cadastro",
            note: pending.note,
            date: pending.date,
            collaboratorId: "unknown",
            collaborator: "Não informado",
          },
        ],
      })),
    );
    expect(await f.t.run((ctx) => ctx.db.get(first))).toMatchObject({
      name: "Primeiro",
    });
    const projected = await f.t.run((ctx) => currentItems(ctx, "matriz"));
    expect(projected.find((row) => row.productId === photo)).toMatchObject({
      key: `catalog:foto-339:fotos:${notes.photo}`,
      groupKey: String(photo),
      status: "open",
      version: 0,
    });
  });
  it("preço provisório permanece pendente somente quando ainda corresponde à fonte documental", async () => {
    const f = await fixture(),
      source = alvoradaProducts.find((row) =>
        row.pendingReason?.startsWith("Preço provisório"),
      )!;
    expect(source).toBeDefined();
    const same = await f.product("Preço provisório", {
      documentKey: source.documentKey,
      basePrice: source.basePrice,
      migrationStatus: "aplicado_com_pendencias",
    });
    await f.availability(same);
    const changed = await f.product("Preço revisado", {
      documentKey: source.documentKey,
      basePrice: (source.basePrice ?? 0) + 1,
      migrationStatus: "aplicado_com_pendencias",
    });
    await f.availability(changed);
    const rows = await f.read();
    expect(rows.find((row) => row.productId === same)?.notes).toContain(
      source.pendingReason,
    );
    expect(
      rows.find((row) => row.productId === changed)?.notes ?? [],
    ).not.toContain(source.pendingReason);
  });
  it("consultas não crescem cinco vezes por produto e não truncam o catálogo maior", async () => {
    const f = await fixture();
    await f.product("Primeiro", { priceStatus: "pendente" });
    const measured = () =>
      f.t.run(async (ctx) => {
        const reads: string[] = [],
          gets: string[] = [];
        const db = new Proxy(ctx.db, {
          get(target, property, receiver) {
            if (property === "query")
              return (table: Parameters<QueryCtx["db"]["query"]>[0]) => {
                reads.push(table);
                return target.query(table);
              };
            if (property === "get")
              return (id: Parameters<QueryCtx["db"]["get"]>[0]) => {
                gets.push(String(id));
                return target.get(id);
              };
            return Reflect.get(target, property, receiver);
          },
        });
        return { rows: await collectCatalogIssues({ db }), reads, gets };
      });
    const small = await measured();
    for (let i = 0; i < 104; i++)
      await f.product(`Produto ${i}`, { priceStatus: "pendente" });
    const large = await measured();
    expect(large.rows.filter((row) => row.productId)).toHaveLength(105);
    expect(large.reads).toEqual(small.reads);
    expect(large.gets).toEqual(small.gets);
    expect(large.reads.length).toBeLessThan(15);
    expect(
      await f.t.run((ctx) => ctx.db.query("managerIssues").collect()),
    ).toEqual([]);
  });
});
