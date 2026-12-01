import { makeFunctionReference } from "convex/server";
import { ConvexError, v } from "convex/values";
import { internalMutation, internalQuery, mutation, query } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { catalogPixAuthorization } from "../business/catalogCheckout";
import { dispatchKey } from "../operations/dispatchContracts";
import { checkoutBlockingPayment, createRequest, owner, prepareCheckout, receipt,
  requestArgs, requestFingerprint, validOperation } from "./requests";

const idArg = { id: v.id("catalogCheckoutPayments") };
const sync = makeFunctionReference<"action", { id: Id<"catalogCheckoutPayments"> }>("operations/deliveryPixProvider:syncCatalogCheckout");

export const startPix = mutation({
  args: requestArgs,
  handler: async (ctx, args) => {
    if (!validOperation(args.operationId)) throw new ConvexError("request_invalid_operation");
    const context = await owner(ctx, args.credential);
    if (!context) throw new ConvexError("customer_context_unavailable");
    const fingerprint = requestFingerprint(args);
    const prior = await ctx.db.query("catalogCheckoutPayments")
      .withIndex("by_operation", (q) => q.eq("contextId", context._id).eq("operationId", args.operationId)).unique();
    if (prior) {
      if (prior.fingerprint !== fingerprint) throw new ConvexError("request_operation_conflict");
      return prior._id;
    }
    const active = await checkoutBlockingPayment(ctx, context._id);
    if (active) {
      if (active.fingerprint === fingerprint) return active._id;
      throw new ConvexError("catalog_payment_in_progress");
    }
    const [submitted, operation] = await Promise.all([
      ctx.db.query("catalogOrderRequests").withIndex("by_review", (q) => q.eq("contextId", context._id)
        .eq("bagQuoteId", args.bagQuoteId).eq("deliveryQuoteId", args.deliveryQuoteId)).unique(),
      ctx.db.query("catalogRequestOperations").withIndex("by_operation", (q) => q.eq("contextId", context._id)
        .eq("operationId", args.operationId)).unique(),
    ]);
    if (submitted || operation) throw new ConvexError("request_review_required");
    const snapshot = await prepareCheckout(ctx, args, context, "pix");
    const authorizedBy = await catalogPixAuthorization(ctx, context.unit);
    if (!authorizedBy) throw new ConvexError("catalog_pix_unavailable");
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(
      "catalog-checkout:" + context._id + ":" + args.operationId,
    ));
    const txid = Array.from(new Uint8Array(bytes).slice(0, 16), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const id = await ctx.db.insert("catalogCheckoutPayments", {
      contextId: context._id, registrationId: context.registrationId,
      operationId: args.operationId, fingerprint, bagQuoteId: args.bagQuoteId,
      deliveryQuoteId: args.deliveryQuoteId, snapshot, provider: "pix", authorizedBy, state: "creating",
      txid, receiverKey: process.env.DELIVERY_PIX_RECEIVER_KEY!,
      amountCents: snapshot.totalCents, expiresAt: Date.now() + 15 * 60_000,
      notifyByWhatsApp: args.notifyByWhatsApp,
    });
    await ctx.scheduler.runAfter(0, sync, { id });
    return id;
  },
});

export const status = query({
  args: { credential: v.string(), id: v.optional(idArg.id) },
  handler: async (ctx, args) => {
    const context = await owner(ctx, args.credential);
    if (!context) return null;
    const charge = args.id ? await ctx.db.get(args.id) : await checkoutBlockingPayment(ctx, context._id);
    if (!charge || charge.contextId !== context._id) return null;
    const request = charge.requestId ? await ctx.db.get(charge.requestId) : null;
    return { id: charge._id, state: charge.state, expiresAt: charge.expiresAt,
      amountCents: charge.amountCents,
      payload: charge.state === "pending" && charge.expiresAt > Date.now() ? charge.payload ?? null : null,
      receipt: request ? receipt(request) : null,
    };
  },
});

export const load = internalQuery({ args: idArg, handler: (ctx, { id }) => ctx.db.get(id) });

export const observe = internalMutation({
  args: {
    ...idArg, kind: v.union(v.literal("pending"), v.literal("paid"), v.literal("expired"), v.literal("review"), v.literal("retry")),
    payload: v.optional(v.string()), expiresAt: v.optional(v.number()),
    endToEndId: v.optional(v.string()), paidAt: v.optional(v.number()),
  },
  handler: async (ctx, { id, kind, payload, expiresAt, endToEndId, paidAt }) => {
    const charge = await ctx.db.get(id);
    if (!charge || (charge.state !== "creating" && charge.state !== "pending")) return;
    if (kind === "paid") {
      if (!endToEndId || !/^E[A-Za-z0-9]{31}$/.test(endToEndId) || !Number.isFinite(paidAt) ||
          paidAt! < charge.snapshot.submittedAt - 60_000)
        throw new ConvexError("delivery_pix_invalid_settlement");
      const [prior, deliveryPrior] = await Promise.all([
        ctx.db.query("catalogCheckoutPayments").withIndex("by_end_to_end", (q) => q.eq("endToEndId", endToEndId)).first(),
        ctx.db.query("deliveryPixCharges").withIndex("by_end_to_end", (q) => q.eq("endToEndId", endToEndId)).first(),
      ]);
      if (prior || deliveryPrior) {
        await ctx.db.patch(id, { state: "review", payload: undefined, endToEndId, paidAt });
        return;
      }
      const result = await createRequest(ctx, { ...charge, onlinePaymentId: id,
        snapshot: { ...charge.snapshot, payment: { ...charge.snapshot.payment, onlinePaidAt: paidAt } } });
      const order = { kind: "catalog", requestId: result.requestId } as const;
      const orderKey = dispatchKey(order);
      const at = Date.now();
      await ctx.db.insert("orderFinancialRecords", {
        unit: result.unit, order, orderKey, version: 1, state: "pending",
        receipt: { method: "pix", amountCents: charge.amountCents,
          reference: endToEndId, tenderCents: null, changeCents: null,
          terminal: null, fact: { actor: charge.authorizedBy, at: paidAt! } },
        updatedAt: at,
      });
      await ctx.db.insert("orderFinancialEvents", {
        unit: result.unit, orderKey, actor: charge.authorizedBy, version: 1, at,
        action: "receive", before: "pending", after: "pending",
        note: "Confirmação automática do banco por integração Pix autorizada",
      });
      await ctx.db.patch(id, { state: "paid", payload: undefined, endToEndId, paidAt, requestId: result.requestId });
      return;
    }
    if (kind === "expired" || kind === "review") {
      await ctx.db.patch(id, { state: kind, payload: undefined, endToEndId, paidAt });
      return;
    }
    if (kind === "pending" && payload && expiresAt)
      await ctx.db.patch(id, { state: "pending", payload, expiresAt });
    await ctx.scheduler.runAfter(kind === "retry" ? 30_000 : 12_000, sync, { id });
  },
});
