import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { mutation, query, type QueryCtx } from "../_generated/server";
import {
  delegationAccess,
  delegationGrant,
  eligibleDelegationTarget,
  operatorInUnit,
} from "./delegationModel";
import { isOwnerRole } from "./rolePermissions";
import {
  requireManagerSession,
  resolveOperatorSession,
  sessionDigest,
} from "./sessionUtils";

const scope = { credential: v.string(), unit: v.string() };
const managerScope = { ...scope, manager: v.id("operators") };
type Scope = { credential: string; unit: string };

function person(operator: Doc<"operators">) {
  return {
    id: operator._id,
    code: operator.operatorId,
    name: operator.name,
    role: operator.role,
  };
}

async function ownerAndManager(
  ctx: QueryCtx,
  args: Scope & { manager: Doc<"operators">["_id"] },
) {
  const owner = await requireManagerSession(ctx, args.credential, args.unit);
  const manager = await ctx.db.get(args.manager);
  if (
    !isOwnerRole(owner.role) ||
    !manager?.active ||
    manager.role !== "gerente" ||
    !operatorInUnit(manager, args.unit)
  )
    throw new ConvexError("client_forbidden");
  return owner;
}

async function eligiblePeople(ctx: QueryCtx, unit: string) {
  return (await ctx.db.query("operators").collect())
    .filter((operator) => eligibleDelegationTarget(operator, unit))
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "pt-BR") ||
        a.operatorId.localeCompare(b.operatorId),
    );
}

export const settings = query({
  args: managerScope,
  handler: async (ctx, args) => {
    await ownerAndManager(ctx, args);
    const [grant, people] = await Promise.all([
      delegationGrant(ctx, args.manager, args.unit),
      eligiblePeople(ctx, args.unit),
    ]);
    return {
      enabled: grant?.enabled ?? false,
      access: grant?.access ?? ("Consultar" as const),
      targets: grant?.targets ?? [],
      version: grant?.version ?? 0,
      people: people.map(person),
    };
  },
});

export const save = mutation({
  args: {
    ...managerScope,
    enabled: v.boolean(),
    access: delegationAccess,
    targets: v.array(v.id("operators")),
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const owner = await ownerAndManager(ctx, args);
    const grant = await delegationGrant(ctx, args.manager, args.unit);
    if ((grant?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("delegation_conflict");
    const targets = [...new Set(args.targets)].sort();
    if (args.enabled) {
      if (!targets.length) throw new ConvexError("delegation_targets_required");
      for (const id of targets) {
        const target = await ctx.db.get(id);
        if (!target || !eligibleDelegationTarget(target, args.unit))
          throw new ConvexError("client_forbidden");
      }
    }
    if (
      grant &&
      grant.enabled === args.enabled &&
      grant.access === args.access &&
      grant.targets.length === targets.length &&
      targets.every((id, index) => id === grant.targets[index])
    )
      return grant.version;
    const data = {
      manager: args.manager,
      unit: args.unit,
      enabled: args.enabled,
      access: args.access,
      targets,
      version: (grant?.version ?? 0) + 1,
      updatedBy: owner._id,
      updatedAt: Date.now(),
    };
    if (grant) await ctx.db.replace(grant._id, data);
    else await ctx.db.insert("operatorDelegationGrants", data);
    return data.version;
  },
});

export const candidates = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const grant = await delegationGrant(ctx, actor._id, args.unit);
    const access = isOwnerRole(actor.role)
      ? "Operar"
      : grant?.enabled
        ? grant.access
        : null;
    if (!access) return [];
    return (await eligiblePeople(ctx, args.unit))
      .filter(
        (target) =>
          isOwnerRole(actor.role) || grant?.targets.includes(target._id),
      )
      .map((target) => ({ ...person(target), access }));
  },
});

export const start = mutation({
  args: {
    ...scope,
    target: v.id("operators"),
    delegatedCredential: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const resolved = await resolveOperatorSession(ctx, args.credential);
    const target = await ctx.db.get(args.target);
    if (
      !resolved ||
      resolved.session.delegation ||
      !target ||
      !eligibleDelegationTarget(target, args.unit)
    )
      throw new ConvexError("client_forbidden");
    const grant = isOwnerRole(actor.role)
      ? null
      : await delegationGrant(ctx, actor._id, args.unit);
    if (
      !isOwnerRole(actor.role) &&
      (!grant?.enabled || !grant.targets.includes(target._id))
    )
      throw new ConvexError("client_forbidden");
    const credentialHash = await sessionDigest(args.delegatedCredential);
    if (
      await ctx.db
        .query("operatorSessions")
        .withIndex("by_credential", (q) =>
          q.eq("credentialHash", credentialHash),
        )
        .unique()
    )
      throw new ConvexError("client_forbidden");
    const now = Date.now();
    const expiresAt = resolved.session.expiresAt;
    const activeDelegations = await ctx.db
      .query("operatorSessions")
      .withIndex("by_delegation_parent", (q) =>
        q
          .eq("delegation.parent", resolved.session._id)
          .eq("revokedAt", undefined),
      )
      .collect();
    for (const previous of activeDelegations)
      await ctx.db.patch(previous._id, { revokedAt: now });
    const id = await ctx.db.insert("operatorSessions", {
      credentialHash,
      operatorRef: target._id,
      baseRole: target.role,
      units: [args.unit],
      authVersion: target.authVersion ?? 0,
      createdAt: now,
      expiresAt,
      delegation: {
        parent: resolved.session._id,
        unit: args.unit,
        access: grant?.access ?? "Operar",
        ...(grant ? { grantVersion: grant.version } : {}),
      },
    });
    await ctx.scheduler.runAt(expiresAt, internal.auth.sessions.expire, {
      sessionId: id,
    });
    return { expiresAt };
  },
});

export const history = query({
  args: { ...scope, paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    return isOwnerRole(actor.role)
      ? ctx.db
          .query("operatorDelegationEvents")
          .withIndex("by_unit_time", (q) => q.eq("unit", args.unit))
          .order("desc")
          .paginate(args.paginationOpts)
      : ctx.db
          .query("operatorDelegationEvents")
          .withIndex("by_actor_unit_time", (q) =>
            q.eq("actor", actor._id).eq("unit", args.unit),
          )
          .order("desc")
          .paginate(args.paginationOpts);
  },
});
