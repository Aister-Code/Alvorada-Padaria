import { describe, expect, it } from "vitest";
import { convexTest } from "convex-test";
import { makeFunctionReference, type ApiFromModules } from "convex/server";
import schema from "../schema";
import type * as Customer from "./orderCustomer";
import { sessionDigest } from "../auth/sessionUtils";
type Api = ApiFromModules<{
  "clients/orderCustomer": typeof Customer;
}>["clients"]["orderCustomer"];
const context = makeFunctionReference<
  "query",
  Api["context"]["_args"],
  Api["context"]["_returnType"]
>("clients/orderCustomer:context");
const link = makeFunctionReference<
  "mutation",
  Api["link"]["_args"],
  Api["link"]["_returnType"]
>("clients/orderCustomer:link");
const modules = {
  "./clients/orderCustomer.ts": () => import("./orderCustomer"),
  "./_generated/server.js": () => import("../_generated/server.js"),
};
async function fixture() {
  const t = convexTest(schema, modules);
  const data = await t.run(async (ctx) => {
    const actor = await ctx.db.insert("operators", {
      operatorId: "001",
      name: "Operador de teste",
      role: "gerente",
      units: ["matriz"],
      active: true,
      pinHash: "unused",
    });
    await ctx.db.insert("operatorSessions", {
      credentialHash: await sessionDigest("a".repeat(64)),
      operatorRef: actor,
      baseRole: "gerente",
      units: ["matriz"],
      authVersion: 0,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    });
    const client = await ctx.db.insert("clientRegistrations", {
      code: 1,
      unit: "matriz",
      kind: "presencial",
      name: "Aister",
      phone: "69999990000",
      addresses: [],
      cpfAuthorized: true,
      ruralCustomer: false,
      version: 1,
      searchText: "aister",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    const pedidoId = await ctx.db.insert("pedidos", {
      unit: "matriz",
      numero: "1",
      canalOrigem: "balcao",
      modalidadeAtendimento: "balcao",
      status: "aberto",
      statusEntidade: "ativo",
      operadorAberturaId: actor,
      operadorAberturaNomeSnapshot: "Operador de teste",
      clienteNomeSnapshot: "Consumidor final",
      totalBruto: 0,
      totalLiquido: 0,
      dataAbertura: new Date().toISOString(),
    });
    return { actor, client, pedidoId };
  });
  return {
    t,
    ...data,
    scope: {
      credential: "a".repeat(64),
      unit: "matriz",
      order: { kind: "presencial" as const, pedidoId: data.pedidoId },
    },
  };
}
describe("order customer identity", () => {
  it("never badges the general-consumer registration even though its registry is complete", async () => {
    const { t, scope, client, pedidoId } = await fixture();
    await t.run(async (ctx) => {
      await ctx.db.patch(client, { kind: "general", name: "Consumidor final" });
      await ctx.db.patch(pedidoId, { clientRegistrationId: client });
    });
    const data = await t.query(context, scope);
    expect(data?.clientId).toBeNull();
    expect(data?.complete).toBe(false);
  });
  it("does not infer a registration or badge from an order's name or phone", async () => {
    const { t, scope } = await fixture();
    const data = await t.query(context, scope);
    expect(data?.clientId).toBeNull();
    expect(data?.complete).toBe(false);
  });
  it("explicitly links the selected record exactly once and preserves its audit", async () => {
    const { t, scope, client, pedidoId } = await fixture();
    const args = {
      ...scope,
      clientId: client,
      expectedId: null,
      expectedName: "Consumidor final",
      expectedPhone: "",
    };
    await t.mutation(link, args);
    await t.mutation(link, args);
    expect((await t.query(context, scope))?.complete).toBe(true);
    const result = await t.run(async (ctx) => ({
      order: await ctx.db.get(pedidoId),
      events: await ctx.db.query("clientFinanceEvents").collect(),
    }));
    expect(result.order?.clienteNomeSnapshot).toBe("Aister");
    expect(result.events).toHaveLength(1);
  });
  it("rejects a stale identity, foreign unit, revoked credential and arbitrary reassignment", async () => {
    const { t, scope, client, pedidoId } = await fixture();
    const args = {
      ...scope,
      clientId: client,
      expectedId: null,
      expectedName: "Outra pessoa",
      expectedPhone: "",
    };
    await expect(t.mutation(link, args)).rejects.toThrow(
      "client_operation_conflict",
    );
    await expect(t.query(context, { ...scope, unit: "outra" })).rejects.toThrow(
      "client_forbidden",
    );
    await expect(
      t.query(context, { ...scope, credential: "b".repeat(64) }),
    ).rejects.toThrow();
    await t.run((ctx) =>
      ctx.db.patch(pedidoId, { clientRegistrationId: client }),
    );
    const another = await t.run(async (ctx) => {
      const row = (await ctx.db.get(client))!;
      const { _id: _, _creationTime: __, ...input } = row;
      void _;
      void __;
      return ctx.db.insert("clientRegistrations", { ...input, code: 2 });
    });
    await expect(
      t.mutation(link, {
        ...args,
        clientId: another,
        expectedId: client,
        expectedName: "Consumidor final",
      }),
    ).rejects.toThrow("client_operation_conflict");
  });
});
