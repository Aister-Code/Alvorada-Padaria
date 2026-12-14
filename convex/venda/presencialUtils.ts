import { hasOperationalRole } from "../auth/rolePermissions";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { resolveOperatorSession } from "../auth/sessionUtils";
type Scope = { credential: string; unit: string };
type Write = Scope & { requestId: string };
type Result = { version: number; comandaId?: Id<"presencialComandas"> };
export async function authorize(
  ctx: QueryCtx | MutationCtx,
  args: Scope,
  manager = false,
) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !args.unit ||
    args.unit === "*" ||
    (!session.units.includes(args.unit) && !session.units.includes("*")) ||
    !hasOperationalRole(
      session.operator,
      manager ? ["gerente"] : ["gerente", "atendente", "caixa"],
    args.unit)
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}

export function checkVersion(actual: number, expected: number) {
  if (!Number.isInteger(expected) || actual !== expected)
    throw new ConvexError("mesas_conflict");
}
export async function operation(
  ctx: MutationCtx,
  args: Write,
  actor: Doc<"operators">,
  action: string,
) {
  if (!/^[a-f0-9]{64}$/.test(args.requestId))
    throw new ConvexError("client_operation_conflict");
  const data = { ...args, credential: undefined, requestId: undefined, action };
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(data)),
  );
  const fingerprint = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  const previous = await ctx.db
    .query("presencialOperations")
    .withIndex("by_request", (q) =>
      q.eq("actorId", actor._id).eq("requestId", args.requestId),
    )
    .unique();
  if (previous && previous.fingerprint !== fingerprint)
    throw new ConvexError("client_operation_conflict");
  return {
    previous: previous ? (JSON.parse(previous.result) as Result) : null,
    record: async (result: Result, before?: unknown, after?: unknown) => {
      await ctx.db.insert("presencialOperations", {
        unit: args.unit,
        actorId: actor._id,
        actorName: actor.name,
        requestId: args.requestId,
        fingerprint,
        action,
        result: JSON.stringify(result),
        before: before === undefined ? undefined : JSON.stringify(before),
        after: after === undefined ? undefined : JSON.stringify(after),
        timestamp: Date.now(),
      });
      return result;
    },
  };
}

export async function event(
  ctx: MutationCtx,
  order: Doc<"pedidos">,
  actor: Doc<"operators">,
  tipo: string,
  payload?: unknown,
) {
  await ctx.db.insert("eventosPedido", {
    pedidoId: order._id,
    unit: order.unit,
    tipo,
    categoria: "operacional",
    operadorId: actor._id,
    operadorNomeSnapshot: actor.name,
    timestamp: new Date().toISOString(),
    payload: payload === undefined ? undefined : JSON.stringify(payload),
  });
}
