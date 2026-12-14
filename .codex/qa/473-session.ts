/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated memory fixture, never store data. */
import { createSession472 } from "./472-session";
import { makeFunctionReference } from "convex/server";
import { dispatchKey } from "/convex/operations/dispatchContracts";
export async function createSession473(scenario = "open") {
  const f = await createSession472();
  await f.t.run(async (ctx) => {
    const order = (await ctx.db.query("pedidos").collect()).find(
      (row) => row.numero === "000024",
    )!;
    if (["ready", "partial", "paid"].includes(scenario)) {
      await ctx.db.patch(order._id, { status: "pronto" });
      for (const item of await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
        .collect())
        await ctx.db.patch(item._id, { statusProducao: "pronto" });
    }
    if (["partial", "paid"].includes(scenario)) {
      const actor = (await ctx.db.get(f.actor))!;
      const basketOrder = { kind: "presencial" as const, pedidoId: order._id };
      await ctx.db.insert("orderFinancialRecords", {
        unit: "matriz",
        order: basketOrder,
        orderKey: dispatchKey(basketOrder),
        version: 1,
        state: "pending",
        updatedAt: Date.now(),
        receipt: {
          method: "cash",
          amountCents: scenario === "paid" ? 6000 : 2000,
          tenderCents: scenario === "paid" ? 6000 : 2000,
          changeCents: 0,
          terminal: null,
          reference: null,
          fact: {
            actor: {
              operatorId: actor._id,
              name: actor.name,
              role: actor.role,
            },
            at: Date.now(),
          },
        },
      });
    }
  });
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        kind === "mutation" &&
        ![
          "operations/queueNotices:markViewed",
          "operations/orderPayment:save",
          "operations/finance:change",
        ].includes(name)
      )
        throw Error("Escrita bloqueada na demonstração isolada");
      const ref = makeFunctionReference(name);
      return kind === "query"
        ? f.t.query(ref as any, args)
        : f.t.mutation(ref as any, args);
    },
  };
}
