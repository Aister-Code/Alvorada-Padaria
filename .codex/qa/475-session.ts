import { createSession474 } from "./474-session";
export async function createSession475(scenario = "paid") {
  const f = await createSession474(
    scenario === "long-name" ? "paid" : scenario,
  );
  if (scenario === "long-name")
    await f.t.run(async (ctx) => {
      const row = (await ctx.db.query("pedidos").collect()).find(
        (p) => p.numero === "000024",
      )!;
      await ctx.db.patch(row._id, {
        clienteNomeSnapshot: "Maria Aparecida de Oliveira e Silva",
      });
    });
  return f;
}
