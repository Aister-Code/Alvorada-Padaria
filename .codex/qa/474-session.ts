/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated memory fixture, never real orders. */
import { createSession473 } from "./473-session";
import { makeFunctionReference } from "convex/server";
import { api } from "/convex/_generated/api";
import { enqueueConference } from "/convex/operations/fulfillment";
export async function createSession474(scenario = "paid") {
  const conference = scenario.startsWith("conference");
  const f = await createSession473(conference ? "paid" : scenario);
  const order = await f.t.run(async (ctx) => {
    const row = (await ctx.db.query("pedidos").collect()).find(
      (p) => p.numero === "000024",
    )!;
    const order = { kind: "presencial" as const, pedidoId: row._id };
    if (conference) {
      await ctx.db.patch(row._id, { conferenceRequired: true });
      for (const item of await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", row._id))
        .collect())
        await ctx.db.patch(item._id, { presencialSentAt: Date.now() });
      await enqueueConference(
        ctx,
        "matriz",
        order,
        (await ctx.db.get(f.actor))!,
      );
    }
    return order;
  });
  if (scenario === "conference-released") {
    for (const [index, action] of ["confirm", "release"].entries()) {
      const detail = (await f.t.query(api.operations.fulfillment.detail, {
        ...f.scope,
        order,
      }))!;
      await f.t.mutation(api.operations.fulfillment.change, {
        ...f.scope,
        order,
        action: action as "confirm" | "release",
        expectedVersion: detail.version,
        expectedFingerprint: detail.reviewFingerprint,
        operationId: "e".repeat(63) + String(index),
      });
    }
  }
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        kind === "mutation" &&
        ![
          "operations/queueNotices:markViewed",
          "operations/orderPayment:save",
          "operations/finance:change",
          "operations/fulfillment:change",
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
