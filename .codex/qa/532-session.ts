/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated in-memory demonstration, no store data. */
import { createSession531 } from "./531-session";
import { makeFunctionReference } from "convex/server";
export async function createSession532(origin: string) {
  const [section, scenario = "legacy"] = origin.split(":");
  const f = await createSession531(`${section}:ready`);
  const meta: any = await f.rpc("query", "__meta", { role: "conference" });
  const scope = {
    credential: meta.credential,
    unit: "matriz",
    order: meta.order,
  };
  const call = (kind: "query" | "mutation", name: string, args: any) =>
    kind === "query"
      ? f.t.query(makeFunctionReference(name) as any, args)
      : f.t.mutation(makeFunctionReference(name) as any, args);
  if (["legacy", "review", "correction"].includes(scenario)) {
    await f.t.run(async (ctx: any) => {
      for (const paper of await ctx.db
        .query("orderPaperPreparations")
        .collect())
        if (
          paper.order.kind === meta.order.kind &&
          paper.order.id === meta.order.pedidoId
        )
          await ctx.db.delete(paper._id);
      for (const dispatch of await ctx.db.query("orderDispatches").collect())
        if (
          dispatch.order.kind === meta.order.kind &&
          dispatch.order.pedidoId === meta.order.pedidoId
        )
          await ctx.db.delete(dispatch._id);
      for (const row of await ctx.db.query("orderConferences").collect())
        if (
          row.order.kind === meta.order.kind &&
          row.order.pedidoId === meta.order.pedidoId
        )
          await ctx.db.patch(row._id, {
            state: "pending",
            confirmation: undefined,
            released: undefined,
            service: undefined,
            courierReview: undefined,
            version: row.version + 1,
          });
      for (const item of await ctx.db.query("itensPedido").collect())
        if (
          item.pedidoId === meta.order.pedidoId &&
          item.statusEntidade === "ativo"
        )
          await ctx.db.patch(item._id, {
            statusProducao: "pronto",
            presencialCompletedAt: Date.now(),
            presencialCompletedBy:
              meta.role === "gerente" ? f.actor : undefined,
          });
    });
    if (scenario === "legacy") {
      const detail: any = await call(
        "query",
        "operations/fulfillment:detail",
        scope,
      );
      if (detail.paperPreparation?.submitted)
        throw Error("Legacy fixture still has submitted paper record");
      await call("mutation", "operations/fulfillment:change", {
        ...scope,
        action: "confirm",
        expectedVersion: detail.version,
        expectedFingerprint: detail.reviewFingerprint,
        operationId: "532".padStart(64, "0"),
      });
    }
    if (scenario === "correction") {
      const context: any = await call(
        "query",
        "operations/fulfillment:correctionTaskContext",
        scope,
      );
      const item = context.items.find((i: any) =>
        i.recipientOptions.some((r: any) => r.id === f.actor),
      );
      if (!item) throw Error("No correction fixture recipient");
      const task: any = await call(
        "mutation",
        "operations/fulfillment:correctionTaskReport",
        {
          ...scope,
          itemKey: item.key,
          recipientId: f.actor,
          destination: "sender",
          reason: "Conferir as retiradas e a observação deste item.",
          expectedFingerprint: item.fingerprint,
          operationId: "533".padStart(64, "0"),
        },
      );
      const list: any = await call(
        "query",
        "operations/fulfillment:correctionTaskList",
        scope,
      );
      const row = list.page.find((r: any) => r._id === task.id);
      if (row?.canAuthorize)
        await call("mutation", "operations/fulfillment:correctionTaskChange", {
          credential: meta.credential,
          unit: "matriz",
          id: row._id,
          action: "authorize",
          expectedVersion: row.version,
          expectedFingerprint: row.fingerprint,
          operationId: "534".padStart(64, "0"),
        });
    }
  }
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      return name === "__meta"
        ? f.rpc(kind, name, args)
        : call(kind, name, args);
    },
  };
}
