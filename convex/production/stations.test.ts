import { describe, it, expect } from "vitest";
import { mayRemoveOrderItems } from "../operations/itemPermissions";
import { convexTest } from "convex-test";
import schema from "../schema";
import { api } from "../_generated/api";
import { productionStationFor } from "./contracts";

const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators.ts"),
  "./auth/sessions.ts": () => import("../auth/sessions.ts"),
  "./production/stations.ts": () => import("../production/stations.ts"),
  "./production/board.ts": () => import("../production/board.ts"),
  "./venda/pedidos.ts": () => import("../venda/pedidos.ts"),
  "./venda/presencialPreparation.ts": () =>
    import("../venda/presencialPreparation.ts"),
  "./catalog/customerContexts.ts": () =>
    import("../catalog/customerContexts.ts"),
  "./catalog/bag.ts": () => import("../catalog/bag.ts"),
  "./catalog/delivery.ts": () => import("../catalog/delivery.ts"),
  "./catalog/requests.ts": () => import("../catalog/requests.ts"),
  "./catalog/attendanceOrders.ts": () =>
    import("../catalog/attendanceOrders.ts"),
  "./catalog/preparation.ts": () => import("../catalog/preparation.ts"),
};
const owner = "a".repeat(64),
  worker = "b".repeat(64),
  nonce = (n: number) => n.toString(16).padStart(64, "0");
async function fixture() {
  const t = convexTest(schema, modules);
  const ids = await t.run(async (ctx) => {
    const manager = await ctx.db.insert("operators", {
      operatorId: "OWNER-275",
      name: "Proprietária",
      role: "proprietaria",
      units: ["matriz", "filial"],
      active: true,
      pinHash: "pin_4826",
    });
    const cook = await ctx.db.insert("operators", {
      operatorId: "COOK-275",
      name: "Montador",
      role: "caixa",
      units: ["matriz"],
      active: true,
      pinHash: "pin_4826",
    });
    return { manager, cook };
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "OWNER-275",
    pinHash: "pin_4826",
    credential: owner,
  });
  await t.mutation(api.auth.operators.loginOperator, {
    operatorId: "COOK-275",
    pinHash: "pin_4826",
    credential: worker,
  });
  return { t, ...ids };
}
describe("DEC-CATALOGO-275 postos e vínculos", () => {
  it.each([
    ["lanches", "Tradicionais", undefined, "tradicionais"],
    ["lanches", "Hambúrgueres Artesanais", undefined, "artesanais"],
    ["lanches", undefined, undefined, null],
    ["pizzas", "Doces", undefined, "pizzas"],
    ["porcoes", undefined, undefined, "tradicionais"],
    ["caldos", undefined, undefined, "tradicionais"],
    ["bebidas", "Sucos", undefined, "tradicionais"],
    ["bebidas", "Refrigerantes", "revendido", "separacao"],
    ["bebidas", undefined, undefined, null],
    ["padaria", undefined, undefined, "separacao"],
    ["conveniencia", undefined, undefined, "separacao"],
  ])("classifica %s %s por metadados", (slug, subcategory, origin, result) =>
    expect(productionStationFor({ subcategory, origin }, { slug: slug! })).toBe(
      result,
    ),
  );
  it("override conflitante nunca muda o posto silenciosamente", () =>
    expect(
      productionStationFor(
        {
          subcategory: "Hambúrgueres Artesanais",
          productionSector: "atendimento",
        },
        { slug: "lanches" },
      ),
    ).toBeNull());
  it("salva funções acumuladas com auditoria e repetição segura sem alterar perfil/PIN/unidades", async () => {
    const f = await fixture(),
      before = await f.t.run((ctx) => ctx.db.get(f.cook));
    expect(
      (
        await f.t.query(api.production.stations.access, {
          credential: worker,
          unit: "matriz",
        })
      ).stations,
    ).toEqual([]);
    const input = {
      credential: owner,
      unit: "matriz",
      operatorRef: f.cook,
      stations: ["tradicionais", "separacao"] as const,
      expectedVersion: 0,
      requestId: nonce(1),
    };
    const args = { ...input, stations: [...input.stations] };
    expect(await f.t.mutation(api.production.stations.save, args)).toEqual({
      version: 1,
    });
    expect(await f.t.mutation(api.production.stations.save, args)).toEqual({
      version: 1,
    });
    expect(
      (
        await f.t.query(api.production.stations.access, {
          credential: worker,
          unit: "matriz",
        })
      ).stations,
    ).toEqual(["tradicionais", "separacao"]);
    expect(await f.t.run((ctx) => ctx.db.get(f.cook))).toEqual(before);
    expect(
      await f.t.run((ctx) =>
        ctx.db.query("productionAssignmentEvents").collect(),
      ),
    ).toHaveLength(1);
    await expect(
      f.t.mutation(api.production.stations.save, {
        ...args,
        stations: [],
        requestId: nonce(2),
      }),
    ).rejects.toThrow("production_conflict");
    await f.t.mutation(api.production.stations.save, {
      ...args,
      stations: [],
      expectedVersion: 1,
      requestId: nonce(3),
    });
    expect(
      (
        await f.t.query(api.production.stations.access, {
          credential: worker,
          unit: "matriz",
        })
      ).stations,
    ).toEqual([]);
  });
  it("somente gerente/proprietário atribui, unidade e colaborador ativo são obrigatórios", async () => {
    const f = await fixture(),
      args = {
        credential: owner,
        unit: "matriz",
        operatorRef: f.cook,
        stations: ["tradicionais" as const],
        expectedVersion: 0,
        requestId: nonce(1),
      };
    await expect(
      f.t.mutation(api.production.stations.save, {
        ...args,
        credential: worker,
      }),
    ).rejects.toThrow("Acesso negado");
    await expect(
      f.t.mutation(api.production.stations.save, { ...args, unit: "filial" }),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.mutation(api.production.stations.save, {
        ...args,
        operatorRef: f.manager,
      }),
    ).rejects.toThrow("client_forbidden");
    await f.t.run((ctx) => ctx.db.patch(f.cook, { active: false }));
    await expect(
      f.t.mutation(api.production.stations.save, args),
    ).rejects.toThrow("client_forbidden");
    await expect(
      f.t.query(api.production.stations.access, {
        credential: worker,
        unit: "matriz",
      }),
    ).rejects.toThrow("client_unauthenticated");
  });
});

it("DEC356: gerente concede/revoga exclusão apenas na unidade autorizada", async () => {
  const { t, manager, cook } = await fixture();
  const permitted = (unit: string) =>
    t.run(async (ctx) =>
      mayRemoveOrderItems(ctx, unit, (await ctx.db.get(cook))!),
    );
  expect(await permitted("matriz")).toBe(false);
  await expect(
    t.mutation(api.production.stations.save, {
      credential: worker,
      unit: "matriz",
      operatorRef: cook,
      stations: [],
      expectedVersion: 0,
      requestId: nonce(880),
      removeOrderItems: true,
    }),
  ).rejects.toThrow();
  await t.mutation(api.production.stations.save, {
    credential: owner,
    unit: "matriz",
    operatorRef: cook,
    stations: [],
    expectedVersion: 0,
    requestId: nonce(881),
    removeOrderItems: true,
  });
  expect(await permitted("matriz")).toBe(true);
  expect(await permitted("filial")).toBe(false);
  await t.mutation(api.production.stations.save, {
    credential: owner,
    unit: "matriz",
    operatorRef: cook,
    stations: [],
    expectedVersion: 1,
    requestId: nonce(882),
    removeOrderItems: false,
  });
  expect(await permitted("matriz")).toBe(false);
  expect(
    await t.run(async (ctx) =>
      mayRemoveOrderItems(ctx, "matriz", (await ctx.db.get(manager))!),
    ),
  ).toBe(true);
});
