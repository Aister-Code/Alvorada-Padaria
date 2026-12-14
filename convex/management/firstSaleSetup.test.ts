import { expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import { api } from "../_generated/api";
import { storeDay } from "../operations/deliveryFilterContracts";
import type * as Setup from "./firstSaleSetup";

type Ref = ApiFromModules<{ setup: typeof Setup }>["setup"];
const read = makeFunctionReference<"query", Ref["read"]["_args"], Ref["read"]["_returnType"]>("management/firstSaleSetup:read");
const complete = makeFunctionReference<"mutation", Ref["complete"]["_args"], Ref["complete"]["_returnType"]>("management/firstSaleSetup:complete");
const modules = {
  "./_generated/api.js": () => import("../_generated/api.js"),
  "./_generated/server.js": () => import("../_generated/server.js"),
  "./auth/operators.ts": () => import("../auth/operators"),
  "./management/firstSaleSetup.ts": () => import("./firstSaleSetup"),
};

it("DEC-ERP-727 confere marcos por unidade e registra apenas o ensaio do Dono", async () => {
  const t = convexTest(schema, modules);
  const unit = "filial-1";
  const login = async (role: string, token: string) => {
    const id = await t.run(ctx => ctx.db.insert("operators", {
      role, operatorId: role, name: role, units: [unit], active: true, pinHash: "pin_4826",
    }));
    const scope = { unit, credential: token.repeat(64) };
    await t.mutation(api.auth.operators.loginOperator, {
      operatorId: role, pinHash: "pin_4826", credential: scope.credential,
    });
    return { id, scope };
  };
  const owner = await login("proprietaria", "a");
  const manager = await login("gerente", "b");
  await expect(t.query(read, manager.scope)).rejects.toThrow("client_forbidden");
  await expect(t.mutation(complete, manager.scope)).rejects.toThrow("client_forbidden");
  await expect(t.query(read, { ...owner.scope, unit: "matriz" })).rejects.toThrow("client_forbidden");
  await expect(t.mutation(complete, owner.scope)).rejects.toThrow("first_sale_setup_pending");

  const at = Date.now(), day = storeDay(at);
  const fact = { at, actor: { operatorId: owner.id, name: "Dona", role: "proprietaria" } };
  await t.run(async ctx => {
    const categoryId = await ctx.db.insert("categories", { name: "Bebidas", slug: "bebidas", icon: "", order: 1, active: true });
    const productId = await ctx.db.insert("products", {
      categoryId, name: "Suco", active: true, featured: false, productClass: "resale", basePrice: 5,
    });
    await ctx.db.insert("businessProfiles", { unit, identity: {
      legalName: "Padaria Teste", tradeName: "Teste", cnpj: "", stateRegistration: "",
      address: { street: "Rua A", number: "1", complement: "", neighborhood: "Centro", city: "Porto Velho", state: "RO", postalCode: "" },
    }, version: 1, updated: fact });
    await ctx.db.insert("receivingSetup", { unit, version: 1, services: [], channels: [
      { channel: "counter", methods: ["cash"], split: false },
    ] });
    await ctx.db.insert("staffScheduleChanges", {
      unit, date: day, shift: "custom", source: "staff", before: [],
      after: [{ id: manager.id, name: "Gerente", startAt: at, endAt: at + 3600000 }],
      fact, operationId: "teste", fingerprint: "teste",
    });
    await ctx.db.insert("productUnitSalePrices", { unit, productId, basePrice: 5, options: [], version: 1, updated: fact });
    await ctx.db.insert("unitFixedCosts", {
      unit, month: day.slice(0, 7), key: "aluguel", label: "Aluguel", monthlyCents: 10000, category: "fixo",
      active: true, version: 1, fact,
    });
    await ctx.db.insert("unitMarginPolicies", { unit, minimumBps: 1000, fact });
    await ctx.db.insert("commercialCommissionRules", {
      unit, target: { kind: "operator", operatorId: manager.id }, key: "gerente", starts: day, bps: 100, goalCents: 0, version: 1, fact,
    });
    await ctx.db.insert("stockControls", { unit, frequencyDays: 7, openedAt: at, lastApprovedAt: at });
  });
  const ready = await t.query(read, owner.scope);
  expect(Object.values(ready.checks).every(Boolean)).toBe(true);
  const done = await t.mutation(complete, owner.scope);
  expect(await t.mutation(complete, owner.scope)).toBe(done);
  expect((await t.query(read, owner.scope)).rehearsalAt).toBe(done);
  await t.run(async ctx => {
    expect(await ctx.db.query("firstSaleRehearsals").collect()).toHaveLength(1);
    expect(await ctx.db.query("pedidos").collect()).toEqual([]);
    expect(await ctx.db.query("saleConfirmations").collect()).toEqual([]);
    expect(await ctx.db.query("cashShifts").collect()).toEqual([]);
    expect(await ctx.db.query("stockMovements").collect()).toEqual([]);
  });
});
