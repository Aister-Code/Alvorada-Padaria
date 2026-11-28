import { createSession531 } from "./531-session";
import { createSession533 } from "./533-session";
export async function createSession534(origin: string) {
  const [section, scenario = "ready", group = "local"] = origin.split(":");
  if (section === "delivery" || section === "dispatch")
    return createSession533(
      `${section}:${scenario === "ready" ? "assigned" : scenario}:${group}`,
    );
  const fixture = await createSession531(
    `${section}:${section === "encomenda" || scenario === "before" ? "before" : "ready"}:${group}`,
  );
  if (section === "encomenda")
    await fixture.t.run(async (ctx) => {
      const order = (await ctx.db.query("pedidos").collect()).find(
        (row) => row.numero === "000024",
      );
      if (!order) throw new Error("Pedido fictício inexistente");
      await ctx.db.patch(order._id, {
        encomenda: {
          dueAt: Date.now() + 3600000,
          version: 1,
          details: { flavors: "", measure: "", decoration: "", note: "" },
        },
      });
    });
  return fixture;
}
