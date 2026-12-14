/* eslint-disable @typescript-eslint/no-explicit-any -- Controlled timing cases in memory; never store data. */
import { createSession525 } from "./525-session";
import { enqueuePresencialItems } from "@/convex/venda/presencialPreparation";
import { makeFunctionReference } from "convex/server";
export async function createSession526(origin = "balcao:before:none") {
  const [section, scenario, timing = "none"] = origin.split(":");
  const f = await createSession525(`${section}:${scenario}`);
  if (section === "balcao" && scenario === "preparing") {
    const pedidoId = await f.t.run(async (ctx: any) => {
      const order = (await ctx.db.query("pedidos").collect()).find(
        (r: any) => r.numero === "000024",
      );
      const actor = await ctx.db.get(f.actor);
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q: any) => q.eq("pedidoId", order._id))
        .collect();
      await enqueuePresencialItems(
        ctx,
        order,
        actor,
        items
          .filter((i: any) => i.statusEntidade === "ativo")
          .map((i: any) => i._id),
      );
      return order._id;
    });
    const order = { kind: "presencial" as const, pedidoId };
    const action: any = await f.t.query(
      makeFunctionReference<"query">("operations/cardPreparation:action"),
      { ...f.scope, order },
    );
    if (action?.action === "start")
      await f.t.mutation(
        makeFunctionReference<"mutation">("operations/cardPreparation:advance"),
        {
          ...f.scope,
          order,
          fingerprint: action.fingerprint,
          requestId: "6".repeat(64),
        },
      );
  }
  await f.t.run(async (ctx: any) => {
    const settings = (await ctx.db.query("dineInSettings").collect())[0];
    if (timing === "none") {
      await ctx.db.patch(settings._id, {
        limits: {
          confirmationMinutes: null,
          preparationMinutes: null,
          deliveryMinutes: null,
          warningMinutes: null,
        },
      });
    }
    // Each case is a fabricated example of factual timestamps, not a production setting.
    for (const request of await ctx.db.query("dineInRequests").collect()) {
      if (request.state === "pending") {
        if (timing === "new")
          await ctx.db.patch(request._id, { createdAt: Date.now() - 60000 });
        else await ctx.db.delete(request._id);
      }
    }
    const order = (await ctx.db.query("pedidos").collect()).find(
      (r: any) => r.numero === "000024",
    );
    for (const item of await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q: any) => q.eq("pedidoId", order._id))
      .collect()) {
      if (item.statusEntidade !== "ativo") continue;
      const elapsed =
        timing === "late"
          ? 12
          : timing === "near"
            ? 8
            : timing === "on" || timing === "new"
              ? 2
              : 8485;
      if (scenario === "preparing")
        await ctx.db.patch(item._id, {
          presencialSentAt: Date.now() - elapsed * 60000,
          presencialCompletedAt: undefined,
          statusProducao: "em_producao",
        });
      else
        await ctx.db.patch(item._id, {
          dataAdicionado: new Date(Date.now() - elapsed * 60000).toISOString(),
        });
    }
  });
  return f;
}
