import { createSession484 } from "./484-session";
import type { Id } from "/convex/_generated/dataModel";
export async function createSession490(scenario = "balcao:before") {
  const f = await createSession484(scenario);
  await f.t.run(async (ctx) => {
    const rows = await ctx.db.query("pedidos").collect();
    const original = rows.find((row) => row.numero === "000024")!;
    await ctx.db.patch(original._id, { clienteNomeSnapshot: "Aister" });
    if (scenario.startsWith("balcao")) {
      for (const row of rows) {
        if (row.numero === "000023")
          await ctx.db.patch(row._id, {
            clienteNomeSnapshot: "Aister",
            status: "pronto",
            conferenceRequired: false,
          });
        if (row.numero === "000022")
          await ctx.db.patch(row._id, {
            clienteNomeSnapshot: "Aister",
            status: "em_preparo",
          });
        if (row.numero === "000021")
          await ctx.db.patch(row._id, { clienteNomeSnapshot: "Aiter" });
      }
      return;
    }
    const sourceItems = await ctx.db
      .query("itensPedido")
      .withIndex("by_pedido", (q) => q.eq("pedidoId", original._id))
      .collect();
    for (const [i, status] of ["aberto", "em_preparo", "pronto"].entries()) {
      const { _id, _creationTime, ...copy } = original;
      void _id;
      void _creationTime;
      const id = await ctx.db.insert("pedidos", {
        ...copy,
        numero: `49000${i + 1}`,
        clienteNomeSnapshot: "Aister",
        status,
        presencialComandaId: undefined,
        conferenceRequired: false,
        ...(copy.encomenda
          ? {
              encomenda: {
                ...copy.encomenda,
                confirmedAt: status === "aberto" ? undefined : Date.now(),
                startedAt:
                  status === "em_preparo" || status === "pronto"
                    ? Date.now()
                    : undefined,
              },
            }
          : {}),
      });
      let roundId: Id<"presencialRounds"> | undefined;
      if (copy.presencialComandaId) {
        const number = 8 + i,
          tableKey = `salao:${String(number).padStart(2, "0")}`;
        const accountId = await ctx.db.insert("presencialComandas", {
          unit: "matriz",
          tableKey,
          pedidoId: id,
          state: "aberta",
          currentRound: 1,
          version: 1,
        });
        roundId = await ctx.db.insert("presencialRounds", {
          unit: "matriz",
          comandaId: accountId,
          number: 1,
        });
        await ctx.db.patch(id, {
          presencialComandaId: accountId,
          mesaNumeroSnapshot: number,
        });
      }
      for (const item of sourceItems) {
        const { _id, _creationTime, ...fields } = item;
        void _id;
        void _creationTime;
        await ctx.db.insert("itensPedido", {
          ...fields,
          pedidoId: id,
          presencialRoundId: roundId,
          statusProducao: status === "pronto" ? "pronto" : "aguardando",
        });
      }
    }
  });
  return f;
}
