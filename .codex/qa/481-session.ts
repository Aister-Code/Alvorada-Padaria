import { createSession480 } from "./480-session";
import { dispatchKey } from "/convex/operations/dispatchContracts";
export async function createSession481(scenario = "overview") {
  const fixture = await createSession480(
    scenario === "overview" ? "open" : scenario,
  );
  if (scenario === "overview")
    await fixture.t.run(async (ctx) => {
      const actor = (await ctx.db.get(fixture.actor))!;
      const orders = await ctx.db.query("pedidos").collect();
      for (const [number, amountCents] of [
        ["000023", 900],
        ["000022", 4000],
      ] as const) {
        const row = orders.find((order) => order.numero === number)!;
        const order = { kind: "presencial" as const, pedidoId: row._id };
        await ctx.db.insert("orderFinancialRecords", {
          unit: "matriz",
          order,
          orderKey: dispatchKey(order),
          version: 1,
          state: "pending",
          updatedAt: Date.now(),
          receipt: {
            method: "cash",
            amountCents,
            tenderCents: amountCents,
            changeCents: 0,
            terminal: null,
            reference: null,
            fact: {
              actor: {
                operatorId: actor._id,
                name: actor.name,
                role: actor.role,
              },
              at: Date.now(),
            },
          },
        });
      }
    });
  return fixture;
}
