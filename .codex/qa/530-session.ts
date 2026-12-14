/* eslint-disable @typescript-eslint/no-explicit-any -- Isolated QA records only. */
import { createSession529 } from "./529-session";
export async function createSession530(origin: string) {
  const f = await createSession529(origin);
  await f.t.run((ctx: any) =>
    ctx.db.patch(f.actor, { operatorId: "001", name: "Ruth" }),
  );
  return f;
}
