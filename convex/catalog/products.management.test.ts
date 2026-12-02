import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { sessionDigest } from "../auth/sessionUtils";
const credential = "d".repeat(64);
async function fixture(role = "gerente", unit = "matriz") {
  const t = convexTest(schema, {
    "./_generated/server.js": () => import("../_generated/server.js"),
    "./catalog/products.ts": () => import("./products"),
    "./catalog/list.ts": () => import("./list"),
  });
  const ids = await t.run(async (ctx) => {
    const operatorRef = await ctx.db.insert("operators", {
      operatorId: "10",
      name: "Gerente Teste",
      role,
      units: [unit],
      active: true,
      pinHash: "test",
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef,
      baseRole: role,
      units: [unit],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 100000,
    });
    const categoryId = await ctx.db.insert("categories", {
      name: "Bebidas",
      slug: "bebidas",
      active: true,
      order: 1,
      icon: "cup-soda",
    });
    const productId = await ctx.db.insert("products", {
      categoryId,
      name: "Coca-Cola",
      documentKey: "test:coca",
      slug: "coca",
      origin: "revendido",
      active: true,
      featured: true,
      basePrice: 9,
      priceStatus: "confirmado",
      version: "1",
      createdBy: "original",
      description: "Foto real",
    });
    const otherId = await ctx.db.insert("products", {
      categoryId,
      name: "Outro",
      active: false,
      featured: false,
      priceStatus: "pendente",
      version: "1",
    });
    return { categoryId, productId, otherId };
  });
  const args = {
    credential,
    unit: "matriz",
    productId: ids.productId,
    expectedVersion: "1",
  };
  const edit = {
    ...args,
    name: "Coca-Cola - 600 ml",
    categoryId: ids.categoryId,
    origin: "revendido" as const,
    description: "Descrição revisada",
    optionPrices: [],
  };
  return { t, ids, args, edit };
}

describe("DEC629 revisão da disponibilidade na origem",()=>{
 it("salva disponibilidade e foto atomicamente com autoria real, preservando preços e criador",async()=>{
   const {t,ids,edit}=await fixture();
   const before=await t.run(ctx=>ctx.db.get(ids.productId));
   const current=await t.query(api.catalog.products.availabilityForManagement,{credential,unit:"matriz",productId:ids.productId});
   expect(current.configured).toBe(false);
   await t.mutation(api.catalog.products.editForManagement,{...edit,name:before!.name,imageUrl:"/catalog/foto-aprovada.jpg",availability:{available:true,expectedFingerprint:current.fingerprint,reason:""}});
   const rows=await t.run(ctx=>ctx.db.query("productUnitAvailability").collect());
   expect(rows).toHaveLength(1);expect(rows[0]).toMatchObject({productId:ids.productId,unit:"matriz",available:true,active:true,createdBy:"10",updatedBy:"10"});
   expect(await t.run(ctx=>ctx.db.get(ids.productId))).toMatchObject({basePrice:9,createdBy:"original",imageUrl:"/catalog/foto-aprovada.jpg"});
 });
 it("rejeita fingerprint antigo sem gravar edição parcial nem duplicar disponibilidade",async()=>{
   const {t,ids,edit}=await fixture();
   const current=await t.query(api.catalog.products.availabilityForManagement,{credential,unit:"matriz",productId:ids.productId});
   await t.run(ctx=>ctx.db.insert("productUnitAvailability",{productId:ids.productId,unit:"matriz",available:false,temporarilyUnavailable:false,active:true,version:"1",createdAt:"2026-11-18",updatedAt:"2026-11-18"}));
   await expect(t.mutation(api.catalog.products.editForManagement,{...edit,imageUrl:"/nova.jpg",availability:{available:true,expectedFingerprint:current.fingerprint,reason:""}})).rejects.toThrow("Disponibilidade alterada");
   expect(await t.run(ctx=>ctx.db.get(ids.productId))).toMatchObject({version:"1",name:"Coca-Cola"});
   expect((await t.run(ctx=>ctx.db.query("productUnitAvailability").collect()))[0].available).toBe(false);
 });
 it("exige motivo da indisponibilidade e preserva vínculos anteriores ao consolidar duplicados",async()=>{
   const {t,ids,edit}=await fixture();
   await t.run(async ctx=>{for(let index=0;index<2;index++)await ctx.db.insert("productUnitAvailability",{productId:ids.productId,unit:"matriz",available:true,temporarilyUnavailable:false,active:true,version:"1",createdAt:"2026-11-18",updatedAt:"2026-11-18",createdBy:"original"});});
   const current=await t.query(api.catalog.products.availabilityForManagement,{credential,unit:"matriz",productId:ids.productId});
   expect(current.activeCount).toBe(2);
   await expect(t.mutation(api.catalog.products.editForManagement,{...edit,availability:{available:false,expectedFingerprint:current.fingerprint,reason:""}})).rejects.toThrow("motivo");
   await t.mutation(api.catalog.products.editForManagement,{...edit,availability:{available:false,expectedFingerprint:current.fingerprint,reason:"Sem estoque"}});
   const rows=await t.run(ctx=>ctx.db.query("productUnitAvailability").collect());expect(rows).toHaveLength(2);expect(rows.filter(row=>row.active)).toHaveLength(1);expect(rows.every(row=>row.createdBy==="original")).toBe(true);
   expect(rows.find(row=>row.active)).toMatchObject({available:false,unavailableReason:"Sem estoque",updatedBy:"10"});
 });
 it.each([["atendente","matriz"],["gerente","filial-1"]])("preserva limite de acesso de %s em %s",async(role,unit)=>{
   const {t,ids,edit}=await fixture(role,unit);
   await expect(t.query(api.catalog.products.availabilityForManagement,{credential,unit,productId:ids.productId})).rejects.toThrow();
   await expect(t.mutation(api.catalog.products.editForManagement,{...edit,unit,availability:{available:true,expectedFingerprint:"[]",reason:""}})).rejects.toThrow();
 });
});
describe("DEC-CATALOGO-297: gestão do catálogo", () => {
  it("mantém desligados na gestão e os retira do catálogo/lista pública; reativa com autoria da sessão", async () => {
    const { t, ids, args } = await fixture();
    await t.run(ctx => ctx.db.insert("catalogProductReviews", {
      productId: ids.productId, unit: "matriz", approval: { operator: "10", at: "2026-12-02T00:00:00.000Z" },
    }));
    await t.mutation(api.catalog.products.setActiveForManagement, {
      ...args,
      active: false,
    });
    expect(await t.query(api.catalog.list.listProducts, {})).toEqual([]);
    expect(
      (await t.query(api.catalog.list.getPublicCatalog, {})).categories[0]
        .products,
    ).toEqual([]);
    expect(
      (
        await t.query(api.catalog.products.listForManagement, {
          credential,
          unit: "matriz",
        })
      ).find((p) => p._id === ids.productId)?.active,
    ).toBe(false);
    const inactive = await t.run((ctx) => ctx.db.get(ids.productId));
    expect(inactive).toMatchObject({
      version: "2",
      updatedBy: "10",
      createdBy: "original",
    });
    await t.mutation(api.catalog.products.setActiveForManagement, {
      ...args,
      expectedVersion: "2",
      active: true,
    });
    expect(await t.query(api.catalog.list.listProducts, {})).toHaveLength(1);
    await expect(
      t.mutation(api.catalog.products.setActiveForManagement, {
        ...args,
        productId: ids.otherId,
        active: true,
      }),
    ).rejects.toThrow();
  });
  it.each(["atendente", "caixa"])(
    "recusa consulta e mutações do perfil %s",
    async (role) => {
      const { t, args, edit } = await fixture(role);
      await expect(
        t.query(api.catalog.products.listForManagement, {
          credential,
          unit: "matriz",
        }),
      ).rejects.toThrow();
      await expect(
        t.mutation(api.catalog.products.setActiveForManagement, {
          ...args,
          active: false,
        }),
      ).rejects.toThrow();
      await expect(
        t.mutation(api.catalog.products.editForManagement, edit),
      ).rejects.toThrow();
    },
  );
  it("recusa sessão ausente e gerência de outra unidade", async () => {
    const { t, args, edit } = await fixture("gerente", "filial-1");
    await expect(
      t.mutation(api.catalog.products.editForManagement, {
        ...edit,
        unit: "filial-1",
      }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.catalog.products.setActiveForManagement, {
        ...args,
        credential: "x".repeat(64),
        active: false,
      }),
    ).rejects.toThrow();
  });
  it("salva campos permitidos, preserva identidade e outros registros e recusa edição concorrente", async () => {
    const { t, ids, edit } = await fixture();
    const other = await t.run((ctx) => ctx.db.get(ids.otherId));
    await t.mutation(api.catalog.products.editForManagement, {
      ...edit,
      basePrice: 12.5,
      imageUrl: "/catalog/test.jpg",
    });
    expect(await t.run((ctx) => ctx.db.get(ids.productId))).toMatchObject({
      name: edit.name,
      basePrice: 12.5,
      imageUrl: "/catalog/test.jpg",
      updatedBy: "10",
      version: "2",
      documentKey: "test:coca",
      slug: "coca",
      featured: true,
      createdBy: "original",
    });
    expect(await t.run((ctx) => ctx.db.get(ids.otherId))).toEqual(other);
    await expect(
      t.mutation(api.catalog.products.editForManagement, edit),
    ).rejects.toThrow("alterado por outro");
    expect(await t.run((ctx) => ctx.db.query("pedidos").collect())).toEqual([]);
  });
  it.each([
    { name: " " },
    { basePrice: -1 },
    { basePrice: 1.001 },
    { imageUrl: "javascript:alert(1)" },
  ])(
    "recusa valores inválidos e não escreve parcialmente (%j)",
    async (patch) => {
      const { t, ids, edit } = await fixture();
      const before = await t.run((ctx) => ctx.db.get(ids.productId));
      await expect(
        t.mutation(api.catalog.products.editForManagement, {
          ...edit,
          ...patch,
        }),
      ).rejects.toThrow();
      expect(await t.run((ctx) => ctx.db.get(ids.productId))).toEqual(before);
    },
  );
  it("edita a opção pertencente ao produto com versão e preserva as demais opções", async () => {
    const { t, ids, edit } = await fixture();
    const optionId = await t.run((ctx) =>
      ctx.db.insert("productOptions", {
        productId: ids.productId,
        documentKey: "test:600",
        code: "600",
        label: "600 ml",
        optionType: "volume",
        active: true,
        sellable: true,
        required: true,
        price: 9,
        priceStatus: "confirmado",
        displayOrder: 1,
        createdAt: "test",
        updatedAt: "test",
        version: "1",
      }),
    );
    await expect(
      t.mutation(api.catalog.products.editForManagement, {
        ...edit,
        basePrice: 15,
      }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.catalog.products.editForManagement, {
        ...edit,
        productId: ids.otherId,
        optionPrices: [{ optionId, expectedVersion: "1", price: 10 }],
      }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.catalog.products.editForManagement, {
        ...edit,
        optionPrices: [{ optionId, expectedVersion: "0", price: 10 }],
      }),
    ).rejects.toThrow();
    await t.mutation(api.catalog.products.editForManagement, {
      ...edit,
      optionPrices: [{ optionId, expectedVersion: "1", price: 10 }],
    });
    expect(await t.run((ctx) => ctx.db.get(optionId))).toMatchObject({
      price: 10,
      version: "2",
      updatedBy: "10",
      code: "600",
    });
  });
});
