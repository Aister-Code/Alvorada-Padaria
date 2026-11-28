/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated memory transport, never real orders. */
import { createSession476 } from "./476-session";
import { makeFunctionReference } from "convex/server";
export async function createSession478(scenario = "open") {
  const f = await createSession476(scenario);
  return {
    ...f,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        kind === "mutation" &&
        ![
          "operations/queueNotices:markViewed",
          "operations/changes:save",
          "operations/orderPayment:save",
          "operations/finance:change",
          "operations/fulfillment:change",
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
