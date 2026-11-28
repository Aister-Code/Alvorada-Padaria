/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated demonstration only. */
import { createSession535 } from "./535-session";
import { dispatchKey } from "@/convex/operations/dispatchContracts";
export async function createSession537() {
  const f = await createSession535();
  await f.t.run(async (ctx: any) => {
    const row = (await ctx.db.query("pedidos").collect()).find(
      (r: any) =>
        r.numero === "000025" &&
        r.modalidadeAtendimento === "delivery" &&
        r.clienteNomeSnapshot === "Ana · Demonstração" &&
        r.modalidadeAtendimento === "delivery" &&
        r.clienteNomeSnapshot === "Ana · Demonstração",
    );
    const client = await ctx.db.get(row.clientRegistrationId);
    await ctx.db.patch(row._id, { clienteTelefoneSnapshot: client.phone });
    const actor = await ctx.db.get(f.actor);
    const order = { kind: "presencial", pedidoId: row._id };
    const record = (await ctx.db.query("orderFinancialRecords").collect()).find(
      (r: any) => r.orderKey === dispatchKey(order as any),
    );
    const fact = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now() - 60000,
    };
    const receipt = {
      method: "cash",
      amountCents: 5000,
      tenderCents: null,
      changeCents: null,
      terminal: null,
      reference: null,
      fact,
    };
    if (record) await ctx.db.patch(record._id, { receipt });
    else
      await ctx.db.insert("orderFinancialRecords", {
        unit: "matriz",
        order,
        orderKey: dispatchKey(order as any),
        version: 1,
        state: "pending",
        updatedAt: fact.at,
        receipt,
      });
  });
  return f;
}
