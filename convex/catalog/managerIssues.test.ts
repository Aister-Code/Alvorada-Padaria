import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { api } from "../_generated/api";
import schema from "../schema";
import { sessionDigest } from "../auth/sessionUtils";
const modules = Object.fromEntries(
  Object.entries(import.meta.glob("/convex/**/*.{ts,js}")).map(
    ([path, load]) => [path.replace("/convex/", "./"), load],
  ),
);
const credential = "9".repeat(64);
async function fixture(role = "gerente", unit = "matriz") {
  const t = convexTest(schema, modules);
  const actor = await t.run(async (ctx) => {
    const id = await ctx.db.insert("operators", {
      operatorId: "010",
      name: "Gerente Teste",
      units: [unit],
      active: true,
      role,
      pinHash: "pin_test",
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest(credential),
      operatorRef: id,
      baseRole: role,
      units: [unit],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 43200000,
    });
    return id;
  });
  const access = { credential, unit };
  const list = (state: "open" | "analysis" | "history" = "open", extra = {}) =>
    t.query(api.catalog.managerIssues.list, {
      ...access,
      paginationOpts: { cursor: null, numItems: 50 },
      filters: { state, ...extra },
    });
  const create = (title = "Teste") =>
    t.mutation(api.catalog.managerIssues.create, {
      ...access,
      title,
      note: "Conferir divergência",
      area: "financeiro",
      priority: "decision",
    });
  return { t, actor, access, list, create };
}

it("DEC629 consulta o registro exato da ficha sem ciência nem resolução automática, respeitando unidade e perfil",async()=>{
 const {t,access,create}=await fixture();const key=await create("Revisão da ficha");
 const first=await t.query(api.catalog.managerIssues.detail,{...access,keys:[key]});
 expect(first).toHaveLength(1);expect(first[0]).toMatchObject({key,status:"open",version:1});
 const second=await t.query(api.catalog.managerIssues.detail,{...access,keys:[key]});expect(second).toEqual(first);
 await expect(t.query(api.catalog.managerIssues.detail,{...access,unit:"filial-1",keys:[key]})).rejects.toThrow();
 const staff=await fixture("atendente");await expect(staff.t.query(api.catalog.managerIssues.detail,{...staff.access,keys:[key]})).rejects.toThrow();
});
describe("DEC-CATALOGO-307: pendências por área", () => {
  it.each(["atendente", "caixa", "producao"])(
    "nega consulta e criação sem perfil gerencial: %s",
    async (role) => {
      const { list, create } = await fixture(role);
      await expect(list()).rejects.toThrow();
      await expect(create()).rejects.toThrow();
    },
  );
  it("isola unidade, credencial e eventos", async () => {
    const { t, access, create } = await fixture();
    const key = await create();
    await expect(
      t.query(api.catalog.managerIssues.list, {
        ...access,
        unit: "filial-1",
        paginationOpts: { cursor: null, numItems: 20 },
        filters: { state: "open" },
      }),
    ).rejects.toThrow();
    await expect(
      t.query(api.catalog.managerIssues.events, {
        ...access,
        credential: "invalid",
        key,
      }),
    ).rejects.toThrow();
    const { list: filial } = await fixture("gerente", "filial-1");
    expect((await filial()).page).toEqual([]);
  });
  it("edita, passa a análise, cancela com motivo e reabre com histórico preservado", async () => {
    const { t, access, list, create } = await fixture();
    const key = await create();
    await t.mutation(api.catalog.managerIssues.change, {
      ...access,
      key,
      expectedVersion: 1,
      status: "analysis",
      reason: "",
      title: "Divergência revista",
      note: "Conferir recibo",
    });
    const analysis = (await list("analysis")).page
      .flatMap((g) => g.issues)
      .find((i) => i.key === key)!;
    expect(analysis).toMatchObject({
      title: "Divergência revista",
      version: 2,
      status: "analysis",
    });
    await expect(
      t.mutation(api.catalog.managerIssues.change, {
        ...access,
        key,
        expectedVersion: 2,
        status: "cancelled",
        reason: " ",
      }),
    ).rejects.toThrow("motivo");
    await t.mutation(api.catalog.managerIssues.change, {
      ...access,
      key,
      expectedVersion: 2,
      status: "cancelled",
      reason: "Solicitação duplicada",
    });
    expect(
      (await list("history")).page
        .flatMap((g) => g.issues)
        .find((i) => i.key === key),
    ).toMatchObject({
      status: "cancelled",
      updatedByName: "Gerente Teste",
      reason: "Solicitação duplicada",
      version: 3,
    });
    await t.mutation(api.catalog.managerIssues.change, {
      ...access,
      key,
      expectedVersion: 3,
      status: "open",
      reason: "",
    });
    const events = await t.query(api.catalog.managerIssues.events, {
      ...access,
      key,
    });
    expect(
      events.some((e) => e.snapshot?.note === "Conferir divergência"),
    ).toBe(true);
    expect(events.some((e) => e.snapshot?.note === "Conferir recibo")).toBe(
      true,
    );
    expect(events.some((e) => e.reason === "Solicitação duplicada")).toBe(true);
  });
  it("apagar arquiva somente o apontamento e rejeita edição concorrente", async () => {
    const { t, access, list, create } = await fixture();
    const key = await create();
    await t.mutation(api.catalog.managerIssues.change, {
      ...access,
      key,
      expectedVersion: 1,
      status: "archived",
      reason: "Apontamento duplicado",
    });
    expect(
      (await list()).page.flatMap((g) => g.issues).some((i) => i.key === key),
    ).toBe(false);
    expect(
      (await list("history")).page
        .flatMap((g) => g.issues)
        .find((i) => i.key === key)?.status,
    ).toBe("archived");
    expect(
      await t.run((ctx) => ctx.db.query("managerIssues").collect()),
    ).toHaveLength(1);
    await expect(
      t.mutation(api.catalog.managerIssues.change, {
        ...access,
        key,
        expectedVersion: 1,
        status: "open",
        reason: "",
      }),
    ).rejects.toThrow("alterada");
  });
  it("filtra todo o conjunto antes de paginar, incluindo datas locais e busca sem acento", async () => {
    const { t, access, list } = await fixture();
    for (const title of ["Árvore", "Outros", "Árvore segunda"])
      await t.mutation(api.catalog.managerIssues.create, {
        ...access,
        title,
        note: "Ajuste",
        area: "producao",
        priority: "review",
      });
    const result = await t.query(api.catalog.managerIssues.list, {
      ...access,
      paginationOpts: { cursor: null, numItems: 1 },
      filters: {
        state: "open",
        area: "producao",
        search: "arvore",
        collaborator: "010",
      },
    });
    expect(result.total).toBe(2);
    expect(result.page).toHaveLength(1);
    expect(result.isDone).toBe(false);
    const next = await t.query(api.catalog.managerIssues.list, {
      ...access,
      paginationOpts: { cursor: result.continueCursor, numItems: 1 },
      filters: { state: "open", area: "producao", search: "arvore" },
    });
    expect(next.isDone).toBe(true);
    expect(next.page[0].key).not.toBe(result.page[0].key);
    expect(
      (await list("open", { from: "2026-10-08", to: "2026-10-08" })).page.some(
        (g) => g.title === "Maria mole",
      ),
    ).toBe(true);
    await expect(
      list("open", { from: "2026-10-09", to: "2026-10-08" }),
    ).rejects.toThrow("Período");
  });
  it("agrupa problemas do mesmo produto e não permite ocultar condição automática", async () => {
    const { t, access, list } = await fixture();
    const productId = await t.run(async (ctx) => {
      const categoryId = await ctx.db.insert("categories", {
        name: "Teste",
        slug: "teste",
        icon: "",
        order: 0,
        active: true,
      });
      return ctx.db.insert("products", {
        name: "Leite",
        categoryId,
        active: true,
        featured: false,
        priceStatus: "pendente",
        documentalId: "BEB-020",
      });
    });
    const group = (await list()).page.find((g) =>
      g.key.endsWith(String(productId)),
    )!;
    expect(group.issues.length).toBeGreaterThan(1);
    const price = group.issues.find((i) => i.type === "precos")!;
    for (const status of ["resolved", "cancelled", "archived"] as const)
      await expect(
        t.mutation(api.catalog.managerIssues.change, {
          ...access,
          key: price.key,
          expectedVersion: 0,
          status,
          reason: "Ignorar",
        }),
      ).rejects.toThrow();
    await t.mutation(api.catalog.managerIssues.change, {
      ...access,
      key: price.key,
      expectedVersion: 0,
      status: "analysis",
      reason: "",
    });
    await t.run((ctx) =>
      ctx.db.patch(productId, { basePrice: 5, priceStatus: "confirmado" }),
    );
    await t.mutation(api.catalog.managerIssues.change, {
      ...access,
      key: price.key,
      expectedVersion: 1,
      status: "resolved",
      reason: "Preço confirmado",
    });
    expect(
      (await list("history")).page
        .flatMap((g) => g.issues)
        .find((i) => i.key === price.key)?.status,
    ).toBe("resolved");
    await t.run((ctx) => ctx.db.patch(productId, { priceStatus: "pendente" }));
    expect(
      (await list()).page
        .flatMap((g) => g.issues)
        .find((i) => i.key === price.key)?.status,
    ).toBe("open");
    expect(
      (await list("history")).page
        .flatMap((g) => g.issues)
        .find((i) => i.key === price.key)?.reason,
    ).toBe("Preço confirmado");
  });
  it("guarda decisão documental sem inventar produto, preço ou disponibilidade", async () => {
    const { t, access, list } = await fixture();
    const maria = (await list()).page
      .flatMap((g) => g.issues)
      .find((i) => i.title === "Maria mole")!;
    await t.mutation(api.catalog.managerIssues.change, {
      ...access,
      key: maria.key,
      expectedVersion: 0,
      status: "resolved",
      reason:
        "Gerente definiu venda por unidade; cadastro comercial ainda precisa ser feito.",
    });
    expect((await list()).page.some((g) => g.title === "Maria mole")).toBe(
      false,
    );
    expect(
      (await list("history")).page.some((g) => g.title === "Maria mole"),
    ).toBe(true);
    expect(await t.run((ctx) => ctx.db.query("products").collect())).toEqual(
      [],
    );
  });
  it("PIN não expõe hashes, não aceita encerramento genérico e mantém aprovação por unidade", async () => {
    const { t, access, list } = await fixture();
    const resetId = await t.run(async (ctx) => {
      await ctx.db.insert("operators", {
        operatorId: "011",
        name: "Atendente Teste",
        role: "atendente",
        units: ["matriz"],
        active: true,
        pinHash: "pin_test",
      });
      return ctx.db.insert("pinResets", {
        operatorId: "011",
        newPinHash: "pin_test",
        authVersion: 0,
        status: "pending",
      });
    });
    const pin = (await list()).page
      .flatMap((g) => g.issues)
      .find((i) => i.resetId === resetId)!;
    expect(JSON.stringify(pin)).not.toContain("pin_test");
    await expect(
      t.mutation(api.catalog.managerIssues.change, {
        ...access,
        key: pin.key,
        expectedVersion: 0,
        status: "resolved",
        reason: "Aprovar",
      }),
    ).rejects.toThrow("Aprovar ou Recusar");
    await t.mutation(api.catalog.managerIssues.change, {
      ...access,
      key: pin.key,
      expectedVersion: 0,
      status: "analysis",
      reason: "",
    });
    expect(
      await t.mutation(api.auth.pinReset.rejectReset, { ...access, resetId }),
    ).toEqual({ success: true });
    expect(
      (await list("history")).page
        .flatMap((g) => g.issues)
        .find((i) => i.key === pin.key),
    ).toMatchObject({
      status: "cancelled",
      reason: "Solicitação recusada.",
      updatedByName: "Gerente Teste",
    });
  });
});

it('DEC629 orienta a foto específica da água com gás e mantém resolução bloqueada enquanto a condição existir',async()=>{const {t,access}=await fixture();await t.run(async ctx=>{const categoryId=await ctx.db.insert('categories',{name:'Bebidas',slug:'bebidas',active:true,order:1,icon:'cup-soda'});await ctx.db.insert('products',{name:'Água Mineral',categoryId,active:true,featured:false,basePrice:4,priceStatus:'confirmado',origin:'revendido',documentalId:'BEB-004',documentKey:'CATALOG-ALVORADA:PRODUCT:BEB-004',imageUrl:'/antiga.jpg',version:'1'});});const list=await t.query(api.catalog.managerIssues.list,{...access,paginationOpts:{cursor:null,numItems:50},filters:{state:'open'}});const photo=list.page.flatMap(group=>group.issues).find(issue=>issue.type==='fotos')!;const detail=await t.query(api.catalog.managerIssues.detail,{...access,keys:[photo.key]});expect(detail[0].recommendedImageUrl).toBe('/catalog/bebidas/lote-295/lindagua-com-gas-500ml-foto-real-v1.jpg');await expect(t.mutation(api.catalog.managerIssues.change,{...access,key:photo.key,expectedVersion:0,status:'resolved',reason:'Apenas ciência'})).rejects.toThrow('condição ainda existe');});
