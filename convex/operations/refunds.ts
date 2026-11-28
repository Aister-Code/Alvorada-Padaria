import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { hasOperationalRole, operationalRoles } from "../auth/rolePermissions";
import {
  isRefundRecipient,
  ownRefundChanges,
  pendingRefunds,
  refundOrderInfo,
  refundResult,
  refundResultUnread,
  refundStage,
} from "./refundModel";

const scope = { credential: v.string(), unit: v.string() };
type Context = QueryCtx | MutationCtx;
export async function authorizeRefunds(
  ctx: Context,
  credential: string,
  unit: string,
  cash = true,
) {
  const session = await resolveOperatorSession(ctx, credential);
  if (!session) throw new ConvexError("client_unauthenticated");
  if (
    !unit ||
    unit === "*" ||
    (!session.units.includes(unit) && !session.units.includes("*")) ||
    !hasOperationalRole(
      session.operator,
      cash ? ["caixa", "gerente"] : operationalRoles,
      unit,
    )
  )
    throw new ConvexError("client_forbidden");
  return session.operator;
}

export const snapshot = query({
  args: scope,
  handler: async (ctx, args) => {
    await authorizeRefunds(ctx, args.credential, args.unit);
    const rows = await pendingRefunds(ctx, args.unit);
    const first = rows[0];
    return {
      count: rows.length,
      refundCount: rows.filter((row) => row.stage === "refund").length,
      checkCount: rows.filter((row) => row.stage === "check").length,
      dueCents: rows
        .filter((row) => row.stage === "refund")
        .reduce((sum, row) => sum + row.amountCents, 0),
      first: first
        ? {
            recordId: first.record._id,
            number: first.number,
            stage: first.stage,
          }
        : null,
    };
  },
});

export const detail = query({
  args: { ...scope, recordId: v.id("orderFinancialRecords") },
  handler: async (ctx, args) => {
    await authorizeRefunds(ctx, args.credential, args.unit);
    const record = await ctx.db.get(args.recordId);
    if (
      !record ||
      record.unit !== args.unit ||
      !record.adjustmentVersion ||
      !record.receipt
    )
      return null;
    const info = await refundOrderInfo(ctx, record);
    return info
      ? {
          ...info,
          order: record.order,
          recordId: record._id,
          pending: refundStage(record, info.totalCents),
        }
      : null;
  },
});

export const mineSnapshot = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await authorizeRefunds(
      ctx,
      args.credential,
      args.unit,
      false,
    );
    const changes = await ownRefundChanges(ctx, args.unit, actor._id);
    const receipts = changes.length
      ? await ctx.db
          .query("administrativeReceipts")
          .withIndex("by_operator_unit", (q) =>
            q.eq("operatorId", actor._id).eq("unit", args.unit),
          )
          .filter((q) => q.neq(q.field("acknowledgedAt"), undefined))
          .collect()
      : [];
    const read = new Set(
      receipts
        .filter(
          (receipt) =>
            receipt.fingerprint ===
            `completed:${receipt.key.slice("refund-result:".length)}`,
        )
        .map((receipt) => receipt.key),
    );
    const candidates = changes.filter(
      (change) =>
        !read.has(`refund-result:${change.refundCompletion?.eventId}`),
    );
    const seen = new Set<string>();
    const unread = [] as NonNullable<
      Awaited<ReturnType<typeof refundResult>>
    >[];
    for (let offset = 0; offset < candidates.length; offset += 16) {
      const batch = await Promise.all(
        candidates
          .slice(offset, offset + 16)
          .map((row) => refundResult(ctx, row)),
      );
      for (const result of batch)
        if (
          result &&
          result.checked.actor.operatorId !== actor._id &&
          !seen.has(result.eventId)
        ) {
          seen.add(result.eventId);
          if (
            await refundResultUnread(ctx, args.unit, actor._id, result.eventId)
          )
            unread.push(result);
        }
    }
    unread.sort((a, b) => b.checked.at - a.checked.at);
    const first = unread[0];
    return {
      unread: unread.length,
      first: first
        ? {
            changeId: first.changeId,
            number: first.number,
            eventId: first.eventId,
          }
        : null,
    };
  },
});

export const resultDetail = query({
  args: { ...scope, changeId: v.id("orderChanges") },
  handler: async (ctx, args) => {
    const actor = await authorizeRefunds(
      ctx,
      args.credential,
      args.unit,
      false,
    );
    const change = await ctx.db.get(args.changeId);
    const own = change && isRefundRecipient(change, actor._id);
    if (
      !change ||
      change.unit !== args.unit ||
      (!own && !hasOperationalRole(actor, ["caixa", "gerente"], args.unit))
    )
      return null;
    const result = await refundResult(ctx, change);
    const notify = Boolean(
      own && result && result.checked.actor.operatorId !== actor._id,
    );
    return result
      ? {
          ...result,
          canRead: notify,
          unread: Boolean(
            notify &&
            (await refundResultUnread(
              ctx,
              args.unit,
              actor._id,
              result.eventId,
            )),
          ),
        }
      : null;
  },
});

export const readResult = mutation({
  args: {
    ...scope,
    changeId: v.id("orderChanges"),
    eventId: v.id("orderFinancialEvents"),
  },
  handler: async (ctx, args) => {
    const actor = await authorizeRefunds(
      ctx,
      args.credential,
      args.unit,
      false,
    );
    const change = await ctx.db.get(args.changeId);
    if (
      !change ||
      change.unit !== args.unit ||
      !isRefundRecipient(change, actor._id)
    )
      throw new ConvexError("client_forbidden");
    const result = await refundResult(ctx, change);
    if (!result || result.eventId !== args.eventId)
      throw new ConvexError("finance_conflict");
    const key = `refund-result:${result.eventId}`,
      fingerprint = `completed:${result.eventId}`;
    const receipt = await ctx.db
      .query("administrativeReceipts")
      .withIndex("by_unit_key", (q) => q.eq("unit", args.unit).eq("key", key))
      .filter((q) =>
        q.and(
          q.eq(q.field("operatorId"), actor._id),
          q.eq(q.field("fingerprint"), fingerprint),
        ),
      )
      .first();
    if (!receipt?.acknowledgedAt) {
      const acknowledgedAt = new Date().toISOString();
      if (receipt) await ctx.db.patch(receipt._id, { acknowledgedAt });
      else
        await ctx.db.insert("administrativeReceipts", {
          unit: args.unit,
          operatorId: actor._id,
          key,
          fingerprint,
          acknowledgedAt,
          assumed: false,
          response: "",
          responseAt: "",
          archived: false,
        });
    }
    return { read: true };
  },
});
