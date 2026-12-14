/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated in-memory fixtures, no store orders. */
import { createSession532 } from "./532-session";
import { makeFunctionReference } from "convex/server";

export async function createSession533(origin: string) {
  const [section, scenario = "issue"] = origin.split(":");
  const paper = scenario === "paper";
  const f = await createSession532(`${section}:${paper ? "ready" : "legacy"}`);
  const meta: any = await f.rpc("query", "__meta", { role: "conference" });
  const scope = {
    credential: meta.credential,
    unit: "matriz",
    order: meta.order,
  };
  let serial = 533000;
  const call = (kind: "query" | "mutation", name: string, args: any) =>
    kind === "query"
      ? f.t.query(makeFunctionReference(name) as any, args)
      : f.t.mutation(makeFunctionReference(name) as any, args);
  const operationId = () => (++serial).toString(16).padStart(64, "0");
  let dispatch: any = await call("query", "operations/dispatch:detail", {
    ...scope,
    mode: "atendimento",
  });
  if (!dispatch.dispatch) {
    const people: any = await call(
      "query",
      "operations/courierPeriods:available",
      { credential: meta.credential, unit: "matriz" },
    );
    if (!people.people.length) throw Error("No fixture courier");
    await call("mutation", "operations/dispatch:change", {
      ...scope,
      mode: "atendimento",
      action: "assign",
      courierId: people.people[0].id,
      expectedVersion: 0,
      operationId: operationId(),
    });
    dispatch = await call("query", "operations/dispatch:detail", {
      ...scope,
      mode: "atendimento",
    });
  }
  if (paper) {
    const act = async (input: any) => {
      const data: any = await call(
        "query",
        "operations/paperPreparation:detail",
        scope,
      );
      return call("mutation", "operations/paperPreparation:change", {
        ...scope,
        ...input,
        signature: data.signature,
        expectedVersion: data.version,
        operationId: operationId(),
      });
    };
    await act({ action: "claim" });
    const data: any = await call(
      "query",
      "operations/paperPreparation:detail",
      scope,
    );
    for (const item of data.items)
      await act({ action: "receive", key: item.key, checked: true });
  }
  if (scenario === "pending")
    await f.t.run(async (ctx: any) => {
      for (const row of await ctx.db.query("orderConferences").collect())
        if (
          row.order.kind === meta.order.kind &&
          row.order.pedidoId === meta.order.pedidoId
        )
          await ctx.db.patch(row._id, {
            state: "pending",
            confirmation: undefined,
            version: row.version + 1,
          });
    });
  if (["issue", "paper"].includes(scenario))
    await call("mutation", "operations/dispatch:change", {
      ...scope,
      mode: "atendimento",
      action: "report_issue",
      note: "Maquineta sem conexão",
      expectedVersion: dispatch.dispatch.version,
      operationId: operationId(),
    });
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      return name === "__meta"
        ? f.rpc(kind, name, args)
        : call(kind, name, args);
    },
  };
}
