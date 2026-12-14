/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated memory fixture, never store data. */
import { createSession471 } from "./471-session";
import { makeFunctionReference } from "convex/server";
import { resolveOperationalItem } from "/convex/catalog/bagResolver";
import {
  configuredItemFields,
  configuredOrderTotal,
} from "/convex/venda/configuredItems";
export async function createSession472(stage = "open") {
  const f = await createSession471();
  await f.t.run(async (ctx) => {
    const orders = await ctx.db.query("pedidos").collect();
    const order = orders.find((row) => row.numero === "000024")!;
    const products = await ctx.db.query("products").collect();
    const first = products.find((row) => row.documentalId === "PIZ-S-001")!;
    const second = products.find((row) => row.documentalId === "PIZ-S-002")!;
    const item = await resolveOperationalItem(ctx, {
      itemKey: "pizza-double-472",
      productKey: first.documentKey!,
      quantity: 1,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Assada ao ponto",
      expectedUnitCents: 6000,
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: [first.documentKey!, second.documentKey!],
        borderKey: null,
        removed: { flavor1: [], flavor2: [] },
        previewComplements: [],
      },
    });
    for (const row of await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
      .collect())
      await ctx.db.delete(row._id);
    await ctx.db.insert("itensPedido", configuredItemFields(order, item));
    await configuredOrderTotal(ctx, order);
    if (stage === "preparing")
      await ctx.db.patch(order._id, { status: "em_producao" });
  });
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        kind === "mutation" &&
        ![
          "operations/queueNotices:markViewed",
          "operations/changes:save",
          "venda/cart:confirm",
          "venda/cart:saveReviewEdits",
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
