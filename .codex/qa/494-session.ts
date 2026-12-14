import { createSession490 } from "./490-session";
export async function createSession494(scenario = "balcao:before") {
  const f = await createSession490(scenario);
  if (scenario.startsWith("balcao"))
    await f.t.run(async (ctx) => {
      const rows = await ctx.db.query("pedidos").collect();
      for (const row of rows) {
        if (["000024", "000023"].includes(row.numero ?? ""))
          await ctx.db.patch(row._id, {
            clienteNomeSnapshot: "Consumidor final",
            status: "em_preparo",
          });
        if (row.numero === "000022")
          await ctx.db.patch(row._id, {
            clienteNomeSnapshot: "Aister",
            status: "em_preparo",
          });
      }
    });
  return f;
}
