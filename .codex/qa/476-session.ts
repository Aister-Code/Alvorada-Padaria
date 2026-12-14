import { createSession475 } from "./475-session";
import { configuredOrderTotal } from "/convex/venda/configuredItems";
export async function createSession476(scenario = "open") {
  const f = await createSession475(scenario);
  if (scenario === "open")
    await f.t.run(async (ctx) => {
      const orders = await ctx.db.query("pedidos").collect();
      const source = orders.find((row) => row.numero === "000024")!;
      const item = (
        await ctx.db
          .query("itensPedido")
          .withIndex("by_pedido", (q) => q.eq("pedidoId", source._id))
          .collect()
      )[0];
      const { _id, _creationTime, ...fields } = item;
      const double = orders.find((row) => row.numero === "000022")!;
      for (const row of await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", double._id))
        .collect())
        await ctx.db.delete(row._id);
      await ctx.db.insert("itensPedido", {
        ...fields,
        pedidoId: double._id,
        quantidade: 2,
        subtotal: item.subtotal * 2,
      });
      await configuredOrderTotal(ctx, double);
      const single = orders.find((row) => row.numero === "000023")!;
      await ctx.db.patch(single._id, { clienteNomeSnapshot: "Aister" });
      const {
        _id: sourceId,
        _creationTime: sourceCreated,
        ...orderFields
      } = source;
      const extra = await ctx.db.insert("pedidos", {
        ...orderFields,
        numero: "000021",
        clienteNomeSnapshot: "Maria Aparecida de Oliveira e Silva",
        dataAbertura: "2026-10-26T22:39:00Z",
      });
      await ctx.db.insert("itensPedido", { ...fields, pedidoId: extra });
    });
  return f;
}
