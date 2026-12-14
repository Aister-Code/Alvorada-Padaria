/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated memory fixture; never connected to store data. */
import { makeFunctionReference } from "convex/server";
import { createSession469 } from "./469-session";
import { ensureRegistry } from "/convex/clients/registry";

export async function createSession471(origin = "pdv", role = "gerente") {
  const f = await createSession469(role);
  const extra = await f.t.run(async (ctx) => {
    const registry = await ensureRegistry(ctx);
    await ctx.db.patch(f.draftId, { clientRegistrationId: registry.generalId });
    if (origin !== "table") return { comandaId: undefined };
    await ctx.db.insert("presencialTableSettings", {
      unit: "matriz",
      activeKeys: ["salao:01", "salao:02"],
      groups: [],
      version: 1,
      updatedAt: Date.now(),
      updatedBy: f.actor,
    });
    const comandaId = await ctx.db.insert("presencialComandas", {
      unit: "matriz",
      tableKey: "salao:01",
      pedidoId: f.draftId,
      state: "aberta",
      currentRound: 1,
      version: 1,
    });
    await ctx.db.insert("presencialRounds", {
      unit: "matriz",
      comandaId,
      number: 1,
    });
    await ctx.db.patch(f.draftId, {
      presencialComandaId: comandaId,
      canalOrigem: "garcom",
      modalidadeAtendimento: "mesa",
      mesaId: "matriz:salao:01",
      mesaAreaSnapshot: "salao",
      mesaNumeroSnapshot: 1,
    });
    return { comandaId };
  });
  return {
    ...f,
    ...extra,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        kind === "mutation" &&
        ![
          "venda/configuredItems:add",
          "venda/cart:cancel",
          "venda/mesas:addConfiguredItems",
          "venda/mesas:changeState",
          "operations/queueNotices:markViewed",
        ].includes(name)
      )
        throw Error("Escrita bloqueada na demonstração isolada");
      const ref = makeFunctionReference(name);
      return kind === "query"
        ? f.t.query(ref as any, args)
        : f.t.mutation(ref as any, args);
    },
  };
}
