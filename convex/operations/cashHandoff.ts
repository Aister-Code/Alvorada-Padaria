import { ConvexError, v } from "convex/values";
import { assertDrawerAvailable } from "./cashShiftLedger";
import type { Id } from "../_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole } from "../auth/rolePermissions";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchKey } from "./dispatchContracts";
import { cashHandoffSnapshot } from "./cashHandoffHelpers";
import { authorizeProductionPrinter } from "./fulfillment";
import { eligibleCourier } from "./courierPeriods";

const scope = { credential: v.string(), unit: v.string(), order: basketOrder };
type Scope = { credential: string; unit: string; order: BasketOrder };
async function access(ctx: QueryCtx | MutationCtx, args: Scope) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    args.unit !== "matriz" ||
    (!session.units.includes(args.unit) && !session.units.includes("*"))
  )
    throw new ConvexError("client_forbidden");
  const data = await cashHandoffSnapshot(ctx, args.unit, args.order);
  const actor = session.operator;
  const cashier = hasOperationalRole(actor, ["gerente", "caixa"], args.unit);
  const receiver =
    data.dispatch?.assignedTo === actor._id &&
    hasOperationalRole(actor, ["delivery"], args.unit);
  if (!cashier && !receiver)
    await authorizeProductionPrinter(ctx, args.credential, args.unit);
  return { actor, cashier, receiver, data };
}
export const detail = query({
  args: scope,
  handler: async (ctx, args) => {
    const { cashier, receiver, data } = await access(ctx, args);
    if (!data.delivery) return null;
    const showActor = async (
      value: { name: string; operatorId: Id<"operators"> } | undefined,
    ) => {
      if (!value) return null;
      const person = await ctx.db.get(value.operatorId);
      return {
        name: value.name,
        ...(person?.operatorId ? { id: person.operatorId } : {}),
      };
    };
    return {
      version: data.record?.version ?? 0,
      fingerprint: data.fingerprint,
      totalCents: data.totalCents,
      receivedCents: data.receivedCents,
      balanceCents: data.balanceCents,
      parts: data.parts,
      cashCents: data.cashCents,
      tenderCents: data.tenderCents,
      changeCents: data.changeCents,
      fundCents: data.fundCents,
      required: data.required,
      acknowledged: data.acknowledged,
      invalid: data.invalid,
      blocked: data.blocked,
      courier: data.dispatch ? { name: data.dispatch.assignedName } : null,
      canDeliver:
        cashier &&
        data.dispatch?.state === "assigned" &&
        !data.source.cancelled &&
        !data.record?.finalized &&
        data.changeCents > data.fundCents &&
        !data.invalid,
      canReceive:
        receiver &&
        data.dispatch?.state === "assigned" &&
        data.fundCents > 0 &&
        data.fundCents >= data.changeCents &&
        !data.acknowledged &&
        data.recipientValid &&
        !data.source.cancelled &&
        !data.invalid,
      delivered: data.delivered
        ? {
            at: data.delivered.at,
            actor: await showActor(data.delivered.actor),
          }
        : null,
      received:
        data.acknowledged && data.received
          ? {
              at: data.received.at,
              actor: await showActor(data.received.actor),
            }
          : null,
    };
  },
});
export const change = mutation({
  args: {
    ...scope,
    action: v.union(v.literal("deliver"), v.literal("receive")),
    expectedVersion: v.number(),
    fingerprint: v.string(),
    operationId: v.string(),
  },
  handler: async (ctx, args) => {
    const { actor, cashier, receiver, data } = await access(ctx, args);
    if (
      (args.action === "deliver" && !cashier) ||
      (args.action === "receive" && !receiver)
    )
      throw new ConvexError("client_forbidden");
    if (
      !/^[a-f0-9]{64}$/.test(args.operationId) ||
      !Number.isSafeInteger(args.expectedVersion) ||
      args.expectedVersion < 0
    )
      throw new ConvexError("finance_invalid");
    const key = JSON.stringify([
      dispatchKey(args.order),
      args.action,
      args.expectedVersion,
      args.fingerprint,
    ]);
    const previous = await ctx.db
      .query("orderFinancialOperations")
      .withIndex("by_operation", (q) =>
        q
          .eq("actorId", actor._id)
          .eq("unit", args.unit)
          .eq("operationId", args.operationId),
      )
      .unique();
    if (previous) {
      if (previous.fingerprint !== key)
        throw new ConvexError("finance_operation_conflict");
      return { version: previous.version };
    }
    if (args.action === "deliver") await assertDrawerAvailable(ctx, args.unit);
    if (
      data.fingerprint !== args.fingerprint ||
      (data.record?.version ?? 0) !== args.expectedVersion
    )
      throw new ConvexError("finance_conflict");
    if (
      !data.delivery ||
      data.source.cancelled ||
      data.dispatch?.state !== "assigned" ||
      data.dispatch.issue ||
      data.record?.finalized ||
      data.invalid
    )
      throw new ConvexError("finance_invalid_state");
    if (!(await eligibleCourier(ctx, args.unit, data.dispatch.assignedTo)))
      throw new ConvexError("dispatch_unavailable");
    const fact = {
      actor: { operatorId: actor._id, name: actor.name, role: actor.role },
      at: Date.now(),
    };
    const before = JSON.stringify(data.record);
    const version = args.expectedVersion + 1;
    let id = data.record?._id;
    if (!id)
      id = await ctx.db.insert("orderFinancialRecords", {
        unit: args.unit,
        order: args.order,
        orderKey: dispatchKey(args.order),
        state: "pending",
        version: 0,
        updatedAt: fact.at,
      });
    if (args.action === "deliver") {
      const amountCents = data.changeCents - data.fundCents;
      if (amountCents <= 0 || data.record?.presented || data.record?.checked)
        throw new ConvexError("finance_invalid_state");
      const fund = { amountCents, courierId: data.dispatch.assignedTo, fact };
      await ctx.db.patch(id, {
        version,
        updatedAt: fact.at,
        settlementPending: true,
        fundReceived: undefined,
        ...(data.record?.fund
          ? { additionalFunds: [...(data.record.additionalFunds ?? []), fund] }
          : { fund }),
      });
    } else {
      if (
        data.fundCents <= 0 ||
        data.fundCents < data.changeCents ||
        data.acknowledged ||
        !data.recipientValid
      )
        throw new ConvexError("finance_invalid_state");
      await ctx.db.patch(id, {
        version,
        updatedAt: fact.at,
        fundReceived: {
          amountCents: data.fundCents,
          fingerprint: data.fingerprint,
          fact,
        },
      });
    }
    await ctx.db.insert("orderFinancialEvents", {
      unit: args.unit,
      orderKey: dispatchKey(args.order),
      actor: fact.actor,
      actorPublicId: actor.operatorId,
      at: fact.at,
      version,
      action: args.action === "deliver" ? "fund_delivered" : "fund_received",
      before,
      after: JSON.stringify(await ctx.db.get(id)),
    });
    await ctx.db.insert("orderFinancialOperations", {
      actorId: actor._id,
      unit: args.unit,
      operationId: args.operationId,
      fingerprint: key,
      version,
    });
    return { version };
  },
});
