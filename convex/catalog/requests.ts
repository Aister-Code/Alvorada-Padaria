import { ConvexError, convexToJson, v } from "convex/values";
import { makeFunctionReference } from "convex/server";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import { checkoutSettings, openAt } from "../business/catalogCheckout";
import { findCustomerContext } from "./customerContexts";
import { requireConfirmedBagQuote } from "./bag";
import { campaignAttribution, claimCampaignClicks } from "./campaignAttribution";
import { requireConfirmedDeliveryQuote } from "./delivery";
import { validatePaymentPreference } from "../operations/paymentPlan";
import { activeWhatsAppFlow, readChannelPolicy, requireReceivingMethods } from "../business/receivingSetup";
import { whatsappPhone } from "../operations/orderNotificationsModel";
import { catalogWhatsAppProviderReady } from "../operations/whatsappConfig";
import {
  requestPaymentInput,
  requestReceiptValidator,
  type RequestPaymentInput,
  type CatalogRequestReceipt,
} from "./requestContracts";

export const validOperation = (id: string) => /^[a-f0-9]{64}$/.test(id);
const grantWhatsAppConsent = makeFunctionReference<"mutation", {
  unit: string; order: { kind: "catalog"; requestId: Id<"catalogOrderRequests"> };
  confirmedPhone: string; catalogJourney?: boolean;
}>("operations/orderNotifications:grantConsent");
export async function owner(ctx: QueryCtx, credential: string) {
  const context = await findCustomerContext(ctx, credential);
  return context?.revokedAt === undefined && context?.unit === "matriz"
    ? context
    : null;
}
export function receipt(
  row: Doc<"catalogOrderRequests">,
): CatalogRequestReceipt {
  return {
    requestId: row._id,
    protocol:
      row.protocolNumber === undefined
        ? String(row._id)
        : `#${String(row.protocolNumber).padStart(6, "0")}`,
    contractVersion: row.contractVersion,
    version: row.version,
    unit: row.unit,
    status: row.status,
    contextVersion: row.contextVersion,
    contact: row.contact,
    bag: row.bag,
    delivery: row.delivery,
    subtotalCents: row.subtotalCents,
    deliveryCents: row.deliveryCents,
    totalCents: row.totalCents,
    payment: row.payment,
    origin: row.origin,
    submittedAt: row.submittedAt,
  };
}
function payment(
  input: RequestPaymentInput,
  totalCents: number,
  fulfillment: "delivery" | "pickup",
) {
  const { changeCents } = validatePaymentPreference(input, totalCents);
  return {
    ...input,
    collectionAt:
      fulfillment === "pickup" ? ("counter" as const) : ("delivery" as const),
    changeCents,
  };
}

export const requestArgs = {
    credential: v.string(),
    operationId: v.string(),
    expectedContextVersion: v.number(),
    bagQuoteId: v.id("catalogBagQuotes"),
    deliveryQuoteId: v.id("catalogDeliveryQuotes"),
    expectedTotalCents: v.number(),
    payment: requestPaymentInput,
    notifyByWhatsApp: v.optional(v.boolean()),
};

type SubmitArgs = import("convex/values").ObjectType<typeof requestArgs>;

export function requestFingerprint(args: SubmitArgs) {
  return JSON.stringify(convexToJson([
    args.expectedContextVersion, args.bagQuoteId, args.deliveryQuoteId,
    args.expectedTotalCents, args.payment.method, args.payment.cashChange,
    args.payment.cashTenderCents,
    ...(args.payment.portions ? [args.payment.portions] : []),
    ...(args.notifyByWhatsApp ? ["whatsapp_notices"] : []),
  ]));
}

export async function checkoutBlockingPayment(ctx: QueryCtx, contextId: Id<"catalogCustomerContexts">) {
  return ctx.db.query("catalogCheckoutPayments")
    .withIndex("by_context", (q) => q.eq("contextId", contextId))
    .filter((q) => q.or(q.eq(q.field("state"), "creating"), q.eq(q.field("state"), "pending"), q.eq(q.field("state"), "review")))
    .first();
}

export const submit = mutation({
  args: requestArgs,
  returns: requestReceiptValidator,
  handler: async (ctx, args) => {
    if (!validOperation(args.operationId))
      throw new ConvexError("request_invalid_operation");
    const context = await owner(ctx, args.credential);
    if (!context) throw new ConvexError("customer_context_unavailable");
    const fingerprint = requestFingerprint(args);
    const previous = await ctx.db
      .query("catalogRequestOperations")
      .withIndex("by_operation", (q) =>
        q.eq("contextId", context._id).eq("operationId", args.operationId),
      )
      .unique();
    // Recover an already committed result before revalidating conditions that may have changed since.
    if (previous) {
      if (previous.fingerprint !== fingerprint)
        throw new ConvexError("request_operation_conflict");
      const saved = await ctx.db.get(previous.requestId);
      if (!saved || saved.contextId !== context._id)
        throw new ConvexError("customer_context_unavailable");
      return receipt(saved);
    }
    const existingReview = await ctx.db
      .query("catalogOrderRequests")
      .withIndex("by_review", (q) =>
        q
          .eq("contextId", context._id)
          .eq("bagQuoteId", args.bagQuoteId)
          .eq("deliveryQuoteId", args.deliveryQuoteId),
      )
      .unique();
    if (existingReview) {
      if (existingReview.fingerprint !== fingerprint)
        throw new ConvexError("request_review_required");
      await ctx.db.insert("catalogRequestOperations", {
        contextId: context._id,
        operationId: args.operationId,
        fingerprint,
        requestId: existingReview._id,
        timestamp: Date.now(),
      });
      return receipt(existingReview);
    }
    if (await checkoutBlockingPayment(ctx, context._id))
      throw new ConvexError("catalog_payment_in_progress");
    const snapshot = await prepareCheckout(ctx, args, context, "in_person");
    return createRequest(ctx, { ...args, contextId: context._id,
      registrationId: context.registrationId, fingerprint, snapshot });
  },
});

export async function prepareCheckout(
  ctx: MutationCtx,
  args: SubmitArgs,
  context: Doc<"catalogCustomerContexts">,
  channel: "pix" | "in_person",
) {
    const settings = await checkoutSettings(ctx, context.unit);
    if (!openAt(settings?.hours, Date.now())) throw new ConvexError("catalog_checkout_closed");
    if (channel === "in_person" && settings?.onlineOnly)
      throw new ConvexError("catalog_checkout_online_required");
    if (context.version !== args.expectedContextVersion)
      throw new ConvexError("customer_context_conflict");
    if (!context.contact.name.trim() || !context.contact.phone.trim())
      throw new ConvexError("invalid_customer_data");
    if (context.registrationId) {
      const client = await ctx.db.get(context.registrationId);
      if (
        !client ||
        client.catalogContextId !== context._id ||
        client.unit !== context.unit
      )
        throw new ConvexError("request_invalid_registration");
    }
    // Both helpers execute in this same mutation transaction; no price/address race between commits.
    const bag = await requireConfirmedBagQuote(
      ctx,
      args.credential,
      args.bagQuoteId,
    );
    const delivery = await requireConfirmedDeliveryQuote(
      ctx,
      args.credential,
      args.deliveryQuoteId,
    );
    if (bag.subtotalCents === null)
      throw new ConvexError("bag_review_required");
    const totalCents = bag.subtotalCents + delivery.amountCents;
    if (
      !Number.isSafeInteger(totalCents) ||
      totalCents < 0 ||
      args.expectedTotalCents !== totalCents
    )
      throw new ConvexError("request_review_required");
    const selectedPayment = payment(
      args.payment,
      totalCents,
      delivery.fulfillment,
    );
    const methods = selectedPayment.portions?.map((part) => part.method) ?? [selectedPayment.method];
    if (channel === "pix" ? Boolean(args.payment.portions) || args.payment.method !== "pix" || totalCents < 1
      : methods.includes("pix")) throw new ConvexError("catalog_pix_online_required");
    requireReceivingMethods(
      await readChannelPolicy(ctx, context.unit, delivery.fulfillment === "delivery" ? "delivery" : "counter"),
      methods,
    );
    return {
      contractVersion: "catalog-order-request-v1", version: 1, unit: "matriz",
      status: "aguardando_atendente", contextVersion: context.version,
      contact: { ...context.contact }, bag, delivery, subtotalCents: bag.subtotalCents,
      deliveryCents: delivery.amountCents, totalCents, payment: selectedPayment,
      origin: "catalog", submittedAt: Date.now(),
    } as const;
}

export async function createRequest(ctx: MutationCtx, input: {
  contextId: Id<"catalogCustomerContexts">;
  registrationId?: Id<"clientRegistrations">;
  bagQuoteId: Id<"catalogBagQuotes">;
  deliveryQuoteId: Id<"catalogDeliveryQuotes">;
  operationId: string;
  fingerprint: string;
  snapshot: Omit<CatalogRequestReceipt, "requestId" | "protocol">;
  notifyByWhatsApp?: boolean;
  onlinePaymentId?: Id<"catalogCheckoutPayments">;
}) {
    const { contextId, registrationId, bagQuoteId, deliveryQuoteId, operationId,
      fingerprint, snapshot, notifyByWhatsApp, onlinePaymentId } = input;
    const submittedAt = Date.now();
    const sequence = await ctx.db
      .query("catalogRequestSequences")
      .withIndex("by_unit", (q) => q.eq("unit", "matriz"))
      .unique();
    const protocolNumber = sequence?.nextNumber ?? 1;
    if (
      !Number.isSafeInteger(protocolNumber) ||
      protocolNumber < 1 ||
      !Number.isSafeInteger(protocolNumber + 1)
    )
      throw new ConvexError("request_protocol_unavailable");
    if (sequence)
      await ctx.db.patch(sequence._id, {
        nextNumber: protocolNumber + 1,
        updatedAt: submittedAt,
      });
    else
      await ctx.db.insert("catalogRequestSequences", {
        unit: "matriz",
        nextNumber: protocolNumber + 1,
        updatedAt: submittedAt,
      });
    const campaignMatches = await campaignAttribution(ctx, snapshot.unit, snapshot.bag);
    const requestId = await ctx.db.insert("catalogOrderRequests", {
      ...snapshot,
      protocolNumber,
      contextId,
      ...(registrationId ? { registrationId } : {}),
      ...(onlinePaymentId ? { onlinePaymentId } : {}),
      ...(campaignMatches.length ? { campaignItems: campaignMatches.map(match => match.item) } : {}),
      submittedAt,
      bagQuoteId,
      deliveryQuoteId,
      fingerprint,
    });
    await claimCampaignClicks(ctx, requestId, campaignMatches);
    await ctx.db.insert("catalogRequestOperations", {
      contextId,
      operationId,
      fingerprint,
      requestId,
      timestamp: submittedAt,
    });
    await ctx.db.insert("catalogOrderRequestEvents", {
      requestId,
      unit: "matriz",
      origin: "catalog",
      actor: { kind: "customer_context", contextId },
      kind: "request_submitted",
      version: 1,
      timestamp: submittedAt,
      previousStatus: null,
      nextStatus: "aguardando_atendente",
    });
    const saved = await ctx.db.get(requestId);
    if (!saved) throw new ConvexError("customer_context_unavailable");
    if (notifyByWhatsApp && catalogWhatsAppProviderReady(snapshot.unit) &&
        whatsappPhone(snapshot.contact.phone) && await activeWhatsAppFlow(ctx, snapshot.unit)) {
      await ctx.scheduler.runAfter(0, grantWhatsAppConsent, {
        unit: snapshot.unit, order: { kind: "catalog", requestId },
        confirmedPhone: snapshot.contact.phone,
        catalogJourney: true,
      });
    }
    return receipt(saved);
}
export const read = query({
  args: { credential: v.string(), requestId: v.id("catalogOrderRequests") },
  returns: v.union(requestReceiptValidator, v.null()),
  handler: async (ctx, args) => {
    const context = await owner(ctx, args.credential);
    if (!context) return null;
    const saved = await ctx.db.get(args.requestId);
    return saved?.contextId === context._id ? currentReceipt(saved) : null;
  },
});
export function currentReceipt(
  row: Doc<"catalogOrderRequests">,
): CatalogRequestReceipt {
  const original = {
    ...receipt(row),
    delivery: row.fulfillmentAdjustment ?? row.delivery,
    payment: {
      ...row.payment,
      collectionAt:
        (row.fulfillmentAdjustment ?? row.delivery).fulfillment === "delivery"
          ? ("delivery" as const)
          : ("counter" as const),
    },
  };
  return row.adjusted
    ? {
        ...original,
        bag: {
          ...original.bag,
          items: row.adjusted.items,
          subtotalCents: row.adjusted.subtotalCents,
        },
        subtotalCents: row.adjusted.subtotalCents,
        deliveryCents: row.adjusted.deliveryCents,
        totalCents: row.adjusted.totalCents,
      }
    : original;
}
export const recover = query({
  args: { credential: v.string(), operationId: v.string() },
  returns: v.union(requestReceiptValidator, v.null()),
  handler: async (ctx, args) => {
    const context = await owner(ctx, args.credential);
    if (!context || !validOperation(args.operationId)) return null;
    const operation = await ctx.db
      .query("catalogRequestOperations")
      .withIndex("by_operation", (q) =>
        q.eq("contextId", context._id).eq("operationId", args.operationId),
      )
      .unique();
    const saved = operation ? await ctx.db.get(operation.requestId) : null;
    return saved?.contextId === context._id ? receipt(saved) : null;
  },
});
