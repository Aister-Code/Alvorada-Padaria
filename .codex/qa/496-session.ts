import { createSession472 } from "./472-session";
import { resolveOperationalItem } from "/convex/catalog/bagResolver";
import {
  configuredItemFields,
  configuredOrderTotal,
} from "/convex/venda/configuredItems";

export async function createSession496() {
  const f = await createSession472();
  await f.t.run(async (ctx) => {
    const order = (await ctx.db.query("pedidos").collect()).find(
      (row) => row.numero === "000024",
    )!;
    const products = await ctx.db.query("products").collect();
    const first = products.find((row) => row.documentalId === "PIZ-S-001")!;
    const second = products.find((row) => row.documentalId === "PIZ-S-002")!;
    const resolved = await resolveOperationalItem(ctx, {
      itemKey: "pizza-double-496",
      productKey: first.documentKey!,
      quantity: 2,
      optionKey: null,
      legacySizeIndex: null,
      complements: [],
      upgradeKey: null,
      note: "Teste de sistema",
      expectedUnitCents: 6000,
      pizza: {
        mode: "double",
        size: "G",
        flavorKeys: [first.documentKey!, second.documentKey!],
        borderKey: null,
        removed: {
          flavor1: ["Cebola", "Orégano"],
          flavor2: ["Cebola", "Orégano"],
        },
        previewComplements: [],
      },
    });
    const item = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
        .collect()
    )[0];
    await ctx.db.patch(item._id, configuredItemFields(order, resolved));
    await configuredOrderTotal(ctx, order);
  });
  return f;
}
