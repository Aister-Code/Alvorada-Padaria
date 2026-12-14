/* eslint-disable @typescript-eslint/no-explicit-any -- Fictitious delivery preview; never store data. */
import { createSession528 } from "./528-session";
export async function createSession529(origin = "delivery:before:none") {
  const f = await createSession528();
  await f.t.run(async (ctx: any) => {
    const row = (await ctx.db.query("pedidos").collect()).find(
      (r: any) => r.numero === "000024",
    );
    await ctx.db.patch(row._id, {
      status: "aberto",
      clienteNomeSnapshot: "Ana · Demonstração",
      enderecoEntrega: {
        logradouro: "Rua das Palmeiras",
        numero: "125",
        bairro: "Centro",
        cidade: origin.includes("other") ? "Ji-Paraná" : "Alvorada do Oeste",
        uf: "RO",
        cep: "76930000",
        complemento: "Casa",
        referencia: "Portão azul",
      },
    });
    for (const item of await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q: any) => q.eq("pedidoId", row._id))
      .collect())
      await ctx.db.patch(item._id, {
        statusProducao: "aguardando",
        presencialSentAt: undefined,
        presencialCompletedAt: undefined,
      });
  });
  return f;
}
