import { isManagerRole, isOwnerRole } from "./rolePermissions";
import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { internal } from "../_generated/api";
import { delegationOwner, isDelegatedAdministration, operatorSessionValid } from "./delegationModel";

export const operatorSessionDurationMs = 12 * 60 * 60 * 1000;
type Context = QueryCtx | MutationCtx;
type Actor = {
  kind: "operator" | "provider" | "system";
  id: string;
  baseRole: string;
};
type PublicState = Pick<Doc<"operators">, "name" | "role" | "units" | "active">;

export function publicOperator(operator: Doc<"operators">) {
  return {
    _id: operator._id,
    _creationTime: operator._creationTime,
    operatorId: operator.operatorId,
    name: operator.name,
    role: operator.role,
    units: operator.units,
    active: operator.active,
    phone: operator.phone,
    createdBy: operator.createdBy,
    createdAt: operator.createdAt,
    updatedAt: operator.updatedAt,
  };
}

export function operatorState(operator: PublicState): PublicState {
  return {
    name: operator.name,
    role: operator.role,
    units: operator.units,
    active: operator.active,
  };
}

export function assertOwnerProfileManagement(
  actorRole: string,
  currentRole?: string,
  requestedRole?: string,
) {
  if (
    !isOwnerRole(actorRole) &&
    (isOwnerRole(currentRole) || isOwnerRole(requestedRole))
  )
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Apenas proprietários podem administrar contas de proprietário.",
    });
}

export function operatorActor(operator: Doc<"operators">): Actor {
  return { kind: "operator", id: operator.operatorId, baseRole: operator.role };
}

export async function recordAccessEvent(
  ctx: MutationCtx,
  actor: Actor,
  action: string,
  targetOperatorId: string,
  unit?: string,
  before?: PublicState,
  after?: PublicState,
) {
  await ctx.db.insert("operatorAccessEvents", {
    actor,
    mode:
      actor.kind === "provider"
        ? "administracao"
        : actor.baseRole === "gerente"
          ? "gerencia"
          : actor.baseRole,
    action,
    targetOperatorId,
    unit,
    timestamp: Date.now(),
    before,
    after,
  });
}

export async function sessionDigest(credential: string) {
  if (!/^[a-f0-9]{64}$/.test(credential)) {
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Não autenticado",
    });
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(credential),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export async function operatorSessionByCredential(ctx: Context, credential: string) {
  const hash = await sessionDigest(credential);
  return ctx.db
    .query("operatorSessions")
    .withIndex("by_credential", (q) => q.eq("credentialHash", hash))
    .unique();
}

export async function resolveOperatorSession(ctx: Context, credential: string, deferredDelegatedAction?: string) {
  const session = await operatorSessionByCredential(ctx, credential);
  if (
    !session ||
    session.revokedAt !== undefined ||
    Date.now() >= session.expiresAt
  )
    return null;
  const operator = await ctx.db.get(session.operatorRef);
  if (!operatorSessionValid(session, operator)) return null;
  const delegation = session.delegation;
  const owner = delegation ? await delegationOwner(ctx, session, operator) : null;
  if (delegation && !owner) return null;
  const units = delegation
    ? [delegation.unit]
    : session.units.filter((unit) => operator.units.includes(unit));
  if (!units.length) return null;
  let recordDelegatedAction: (() => Promise<void>) | undefined;
  if (delegation && owner && "scheduler" in ctx) {
    const { name } = await ctx.meta.getFunctionMetadata();
    if (delegation.access === "Consultar" || isDelegatedAdministration(name))
      throw new ConvexError("client_forbidden");
    const record = async () => {
      await ctx.db.insert("operatorDelegationEvents", {
        actor: owner._id,
        actorName: owner.name,
        target: operator._id,
        targetName: operator.name,
        unit: delegation.unit,
        action: deferredDelegatedAction ?? name,
        timestamp: Date.now(),
      });
    };
    if (deferredDelegatedAction) recordDelegatedAction = record;
    else await record();
  }
  const assignments = await ctx.db.query("productionAssignments").withIndex("by_operator", q => q.eq("operatorRef", operator._id)).collect();
  const functionsByUnit = assignments.filter((g) => g.operatorRef === operator._id && (units.includes(g.unit) || units.includes("*"))).map((g) => ({
    unit: g.unit, functions: g.functions ?? [], shareCatalog: g.shareCatalog ?? false, whatsappAttendance: g.whatsappAttendance ?? false,
    ...(g.soloShiftAuthorized && !delegation ? { soloShiftAuthorized: true } : {}),
  }));
  return {
    session,
    operator: { ...operator, ...(delegation ? { units } : {}), functionsByUnit },
    units,
    delegatedBy: owner?.name,
    recordDelegatedAction,
  };
}

export async function requireManagerSession(
  ctx: Context,
  credential: string,
  unit: string,
) {
  const resolved = await resolveOperatorSession(ctx, credential);
  if (!resolved)
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Não autenticado",
    });
  if (!isManagerRole(resolved.operator.role)) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Acesso negado. Apenas gerentes podem executar esta ação.",
    });
  }
  if (
    !unit ||
    unit === "*" ||
    (!resolved.units.includes(unit) && !resolved.units.includes("*"))
  ) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Acesso negado. Você não pertence a esta unidade.",
    });
  }
  return resolved.operator;
}

export async function requireProviderAdmin(ctx: Context) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity)
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Não autenticado",
    });
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) =>
      q.eq("tokenIdentifier", identity.tokenIdentifier),
    )
    .unique();
  if (!user || user.role !== "superadmin") {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Acesso restrito ao superadmin",
    });
  }
  return user;
}

export async function authorizePinAdministration(
  ctx: Context,
  args: { credential?: string; unit?: string },
) {
  if (args.credential !== undefined) {
    const operator = await requireManagerSession(
      ctx,
      args.credential,
      args.unit ?? "",
    );
    return { actor: operatorActor(operator), unit: args.unit };
  }
  const user = await requireProviderAdmin(ctx);
  return {
    actor: { kind: "provider" as const, id: user._id, baseRole: "superadmin" },
    unit: undefined,
  };
}

export function assertPinTarget(operator: Doc<"operators">, unit?: string) {
  if (
    unit !== undefined &&
    (!operator.units.includes(unit) || Number(operator.operatorId) >= 700)
  ) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Acesso negado. Você não pertence a esta unidade.",
    });
  }
}

export async function createOperatorSession(
  ctx: MutationCtx,
  operator: Doc<"operators">,
  credential: string,
): Promise<{
  createdAt: number;
  expiresAt: number;
  operator: { operatorId: string; name: string; role: string; units: string[] };
}> {
  const credentialHash = await sessionDigest(credential);
  const existing = await ctx.db
    .query("operatorSessions")
    .withIndex("by_credential", (q) => q.eq("credentialHash", credentialHash))
    .unique();
  // A credential is single-use, including expired/revoked sessions. Only a new login starts a new period.
  if (existing)
    throw new ConvexError({
      code: "UNAUTHENTICATED",
      message: "Não autenticado",
    });
  const createdAt = Date.now();
  const expiresAt = createdAt + operatorSessionDurationMs;
  const sessionId = await ctx.db.insert("operatorSessions", {
    credentialHash,
    operatorRef: operator._id,
    baseRole: operator.role,
    units: operator.units,
    authVersion: operator.authVersion ?? 0,
    createdAt,
    expiresAt,
  });
  await ctx.scheduler.runAt(expiresAt, internal.auth.sessions.expire, {
    sessionId,
  });
  await recordAccessEvent(
    ctx,
    operatorActor(operator),
    "session_created",
    operator.operatorId,
  );
  return {
    createdAt,
    expiresAt,
    operator: {
      operatorId: operator.operatorId,
      name: operator.name,
      role: operator.role,
      units: operator.units,
    },
  };
}
