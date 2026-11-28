/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated memory transport, no real orders. */
import { createSession478 } from "./478-session";
export async function createSession480(scenario = "open") {
  const session = await createSession478(scenario);
  return {
    ...session,
    async rpc(kind: "query" | "mutation", name: string, args: any) {
      if (
        kind === "mutation" &&
        ![
          "operations/queueNotices:markViewed",
          "operations/changes:save",
        ].includes(name)
      )
        throw Error("Escrita fora da verificação bloqueada");
      return session.rpc(kind, name, args);
    },
  };
}
