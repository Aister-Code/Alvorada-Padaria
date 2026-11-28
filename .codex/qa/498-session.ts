import { createSession496 } from "./496-session";
import { resolveOperationalItem } from "/convex/catalog/bagResolver";
import {
  configuredItemFields,
  configuredOrderTotal,
} from "/convex/venda/configuredItems";

export async function createSession498(origin = "balcao:before") {
  const f = await createSession496();
  const kind = origin.split(":")[1];
  if (kind === "product" || kind === "single") {
    await f.t.run(async (ctx) => {
      const order = (await ctx.db.query("pedidos").collect()).find(
        (row) => row.numero === "000024",
      )!;
      const products = await ctx.db.query("products").collect();
      const product = products.find((row) =>
        kind === "single"
          ? row.documentalId === "PIZ-S-001"
          : row.name === "Misto Quente",
      )!;
      const resolved = await resolveOperationalItem(ctx, {
        itemKey: `editor-${kind}-498`,
        productKey: product.documentKey!,
        quantity: 2,
        optionKey: null,
        legacySizeIndex: null,
        complements: [],
        upgradeKey: null,
        note: "Observação preservada",
        ...(kind === "single"
          ? {
              pizza: {
                mode: "single" as const,
                size: "G" as const,
                flavorKeys: [product.documentKey!],
                borderKey: null,
                removed: { flavor1: ["Cebola"], flavor2: [] },
                previewComplements: [],
              },
            }
          : {}),
      });
      const items = await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
        .collect();
      await ctx.db.patch(items[0]._id, configuredItemFields(order, resolved));
      await configuredOrderTotal(ctx, order);
    });
  }
  return f;
}
