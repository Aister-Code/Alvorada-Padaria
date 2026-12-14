/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated fixture, never connected to store data. */
import { createSession524 } from "./524-session";
import { makeFunctionReference } from "convex/server";
import { dineInDigest } from "@/convex/operations/dineInAccess";
export async function createSession525(origin = "balcao:before") {
  const [section, scenario] = origin.split(":");
  const f = await createSession524(
    (["settings", "guest"].includes(section) ? "balcao" : section) +
      ":" +
      (scenario ?? "before"),
  );
  await f.t.run(async (ctx: any) => {
    const actor = await ctx.db.get(f.actor);
    const fact = {
      at: Date.now(),
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    };
    const settings = await ctx.db
      .query("presencialTableSettings")
      .withIndex("by_unit", (q: any) => q.eq("unit", "matriz"))
      .unique();
    if (!settings)
      await ctx.db.insert("presencialTableSettings", {
        unit: "matriz",
        activeKeys: ["salao:7"],
        groups: [],
        version: 1,
        updatedAt: Date.now(),
        updatedBy: actor._id,
      });
    else if (!settings.activeKeys.includes("salao:7"))
      await ctx.db.patch(settings._id, {
        activeKeys: [...settings.activeKeys, "salao:7"],
      });
    await ctx.db.insert("dineInSettings", {
      unit: "matriz",
      version: 1,
      limits: {
        confirmationMinutes: 5,
        preparationMinutes: 10,
        deliveryMinutes: 5,
        warningMinutes: 3,
      },
      categories: [],
      fact,
    });
    const where = await ctx.db.insert("dineInLocations", {
      unit: "matriz",
      key: "salao:7",
      label: "Mesa 7 · Salão",
      token: "a".repeat(64),
      enabled: true,
      responsibleId: actor._id,
      version: 1,
      fact,
    });
    const order = (await ctx.db.query("pedidos").collect()).find(
      (p: any) => p.numero === "000024",
    );
    const visit = await ctx.db.insert("dineInVisits", {
      unit: "matriz",
      locationId: where,
      pedidoId: order._id,
      responsibleId: actor._id,
      state: "active",
      nextConsumption: 3,
      createdAt: Date.now() - 480000,
      version: 1,
    });
    const c1 = await ctx.db.insert("dineInConsumptions", {
      unit: "matriz",
      locationId: where,
      visitId: visit,
      credentialHash: await dineInDigest("b".repeat(64)),
      number: 1,
      createdAt: Date.now() - 480000,
    });
    const c2 = await ctx.db.insert("dineInConsumptions", {
      unit: "matriz",
      locationId: where,
      visitId: visit,
      credentialHash: await dineInDigest("c".repeat(64)),
      number: 2,
      createdAt: Date.now() - 180000,
    });
    const items = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q: any) => q.eq("pedidoId", order._id))
        .collect()
    ).filter((i: any) => i.statusEntidade === "ativo");
    for (const item of items) {
      if (scenario === "preparing")
        await ctx.db.patch(item._id, {
          presencialSentAt: Date.now() - 480000,
          presencialCompletedAt: undefined,
          statusProducao: "em_producao",
        });
      if (item.configurationSnapshot)
        await ctx.db.insert("dineInRequests", {
          unit: "matriz",
          visitId: visit,
          consumptionId: c1,
          operationId: "d".repeat(64),
          fingerprint: "demo",
          conditionsHash: "demo",
          inputs: [],
          items: [item.configurationSnapshot],
          state: "accepted",
          createdAt: Date.now() - 480000,
          decision: fact,
          itemIds: [item._id],
        });
    }
    const product = (await ctx.db.query("products").collect()).find(
      (p: any) => p.name === "Misto Quente",
    );
    const quote = await import("@/convex/catalog/bagResolver");
    const input = {
      itemKey: "demo-novo-consumo",
      productKey: product.documentKey ?? String(product._id),
      quantity: 1,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Sem orégano",
      expectedUnitCents: 900,
      pizza: null,
    };
    const resolution = await quote.resolveBag(ctx, [input], 1),
      resolved = resolution.items[0];
    await ctx.db.insert("dineInRequests", {
      unit: "matriz",
      visitId: visit,
      consumptionId: c2,
      operationId: "e".repeat(64),
      fingerprint: "demo-pending",
      conditionsHash: resolution.conditionsHash,
      inputs: [input],
      items: [resolved],
      state: "pending",
      createdAt: Date.now() - 180000,
    });
  });
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        name.startsWith("operations/dineIn:") ||
        name.startsWith("operations/itemPayments:") ||
        name === "operations/fulfillment:deliverServiceItems" ||
        name === "operations/fulfillment:serviceDeliveryContext"
      ) {
        const ref = makeFunctionReference(name);
        return kind === "query"
          ? f.t.query(ref as any, args)
          : f.t.mutation(ref as any, args);
      }
      return f.rpc(kind, name, args);
    },
  };
}
