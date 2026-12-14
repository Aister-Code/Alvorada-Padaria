import { createSession483 } from "./483-session";
import { configuredOrderTotal } from "/convex/venda/configuredItems";

export async function createSession484(scenario = "balcao:before") {
  const fixture = await createSession483(scenario);
  await fixture.t.run(async (ctx) => {
    const order = (await ctx.db.query("pedidos").collect()).find(
      (row) => row.numero === "000024",
    )!;
    const pizza = (
      await ctx.db
        .query("itensPedido")
        .withIndex("by_pedido", (q) => q.eq("pedidoId", order._id))
        .collect()
    ).find((row) => row.configurationSnapshot?.pizza)!;
    const note =
      "Teste. Primeira metade sem cebola e sem orégano; segunda metade sem cebola e sem orégano. Preparar bem assada e conferir as retiradas de cada metade antes de finalizar o preparo.";
    await ctx.db.patch(pizza._id, {
      quantidade: 2,
      subtotal: pizza.precoProdutoSnapshot * 2,
      observacaoItem: note,
      configurationSnapshot: {
        ...pizza.configurationSnapshot!,
        quantity: 2,
        totalCents: Math.round(pizza.precoProdutoSnapshot * 200),
        note,
      },
    });
    await configuredOrderTotal(ctx, order);
  });
  return fixture;
}
