import { ConvexError, v } from "convex/values";
import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import {
  query,
  mutation,
  internalQuery,
  internalMutation,
  type QueryCtx,
  type MutationCtx,
} from "../_generated/server";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { authorizeDispatch, ownsDispatch } from "./dispatchAccess";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { currentReceipt } from "../catalog/requests";
import { projectCustomerProgress } from "../catalog/tracking";
import { readOrderHistoryPrelude } from "./orderHistoryPrelude";
import { estimateForOrder } from "./deliveryEstimates";
import { activeWhatsAppFlow } from "../business/receivingSetup";
import { catalogWhatsAppProviderReady, whatsappMilestones, whatsappOutbound, whatsappTemplate, type WhatsAppFlow, type WhatsAppMilestone } from "./whatsappConfig";
import {
  estimateText,
  orderStatusMessage,
  whatsappPhone,
} from "./orderNotificationsModel";

export async function statusDraft(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  let name: string, phone: string, protocol: string;
  let catalogReadyAt: number | null | undefined;
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (
      !row ||
      row.unit !== unit ||
      row.cancelled ||
      currentReceipt(row).delivery.fulfillment !== "delivery"
    )
      return null;
    name = row.contact.name;
    phone = row.contact.phone;
    protocol = "#" + String(row.protocolNumber ?? 0).padStart(6, "0");
    catalogReadyAt = row.acceptedOrderId
      ? (await ctx.db.get(row.acceptedOrderId))?.preparationReadyAt ?? null : null;
  } else {
    const row = await ctx.db.get(order.pedidoId);
    if (
      !row ||
      row.unit !== unit ||
      row.adjustmentCancelled ||
      row.statusEntidade !== "ativo" ||
      row.modalidadeAtendimento !== "delivery"
    )
      return null;
    name = row.clienteNomeSnapshot ?? "cliente";
    phone = row.clienteTelefoneSnapshot ?? "";
    protocol = "#" + row.numero;
  }
  const dispatch = await dispatchForOrder(ctx, unit, order);
  if (dispatch?.state === "delivered") return null;
  const history = await readOrderHistoryPrelude(ctx, unit, order);
  const started = history?.initial
    .filter((m) => m.icon === "preparing" && m.at !== null)
    .sort((a, b) => b.at! - a.at!)[0];
  const lastFact = (icon: "received" | "ready") => history?.initial
    .filter((event) => event.icon === icon && event.at !== null)
    .reduce<number | null>((latest, event) => Math.max(latest ?? 0, event.at!), null) ?? null;
  const readyAt = catalogReadyAt === undefined ? lastFact("ready") : catalogReadyAt;
  const stage = dispatch?.departed
    ? "departed"
    : readyAt !== null
      ? "ready"
      : started
        ? "preparing"
        : "received";
  const estimate = await estimateForOrder(ctx, unit, order);
  return {
    name,
    phone: whatsappPhone(phone),
    protocol,
    stage,
    estimate,
    text: orderStatusMessage({ customer: name, protocol, stage, estimate }),
    milestoneAt: dispatch?.departed?.at ??
      (stage === "ready" ? readyAt : stage === "preparing" ? started?.at ?? null : lastFact("received")),
  } as const;
}
export function whatsappNoticeStage(
  flow: WhatsAppFlow,
  draft: Pick<NonNullable<Awaited<ReturnType<typeof statusDraft>>>, "stage" | "milestoneAt">,
) {
  if (draft.milestoneAt === null) return null;
  return whatsappMilestones[flow].some((stage) => stage === draft.stage) ? draft.stage : null;
}

async function catalogJourneyDrafts(ctx: QueryCtx, unit: string, order: BasketOrder) {
  if (order.kind !== "catalog") return null;
  const row = await ctx.db.get(order.requestId);
  if (!row || row.unit !== unit || row.cancelled) return null;
  const progress = await projectCustomerProgress(ctx, row);
  const stageFor = {
    submitted: "received", accepted: "accepted", preparing: "preparing",
    separating: "separating", ready: "ready", pickup_ready: "ready",
    en_route: "departed", delivered: "delivered", picked_up: "picked_up",
  } satisfies Partial<Record<(typeof progress.steps)[number]["kind"], WhatsAppMilestone>>;
  const phone = whatsappPhone(row.contact.phone);
  const protocol = "#" + String(row.protocolNumber ?? 0).padStart(6, "0");
  const drafts = progress.steps.flatMap((step) => {
    const stage = stageFor[step.kind as keyof typeof stageFor];
    const milestoneAt = ["preparing", "separating", "en_route"].includes(step.kind)
      ? step.startedAt : step.completedAt;
    return stage && milestoneAt !== null ? [{
      stage, milestoneAt, phone, protocol, name: row.contact.name,
      estimate: stage === "delivered" || stage === "picked_up" ? null : progress.estimate ?? null,
    }] : [];
  });
  return { phone, drafts };
}
export const preview = query({
  args: {
    credential: v.string(),
    unit: v.string(),
    mode: v.union(v.literal("atendimento"), v.literal("delivery")),
    order: basketOrder,
  },
  handler: async (ctx, args) => {
    const actor = await authorizeDispatch(ctx, args);
    ownsDispatch(
      actor,
      await dispatchForOrder(ctx, args.unit, args.order),
      args.mode,
    );
    const draft = await statusDraft(ctx, args.unit, args.order);
    if (!draft) return null;
    const flow = await activeWhatsAppFlow(ctx, args.unit);
    const consent = await consentFor(ctx, args.unit, args.order);
    return {
      ...draft, flow,
      consent: consent?.active === true && consent.phone === draft.phone,
    };
  },
});

async function consentFor(
  ctx: QueryCtx | MutationCtx,
  unit: string,
  order: BasketOrder,
) {
  return ctx.db
    .query("orderStatusRecipientConsents")
    .withIndex("by_order", (q) =>
      q.eq("unit", unit).eq("orderKey", dispatchKey(order)),
    )
    .unique();
}

async function recordConsent(
  ctx: MutationCtx,
  args: { unit: string; order: BasketOrder; confirmedPhone: string; catalogJourney?: boolean },
  operatorId?: Doc<"operators">["_id"],
): Promise<boolean> {
  const flow = await activeWhatsAppFlow(ctx, args.unit);
  if (!flow) return false;
  if (args.catalogJourney && !catalogWhatsAppProviderReady(args.unit)) return false;
  const result = args.catalogJourney ? await catalogJourneyDrafts(ctx, args.unit, args.order)
    : await statusDraft(ctx, args.unit, args.order);
  if (!result?.phone || result.phone !== whatsappPhone(args.confirmedPhone))
    throw new ConvexError("whatsapp_recipient_invalid");
  const prior = await consentFor(ctx, args.unit, args.order);
  if (prior?.active && prior.phone === result.phone) return true;
  const next = {
    unit: args.unit,
    order: args.order,
    orderKey: dispatchKey(args.order),
    phone: result.phone,
    active: true,
    grantedAt: Date.now(),
    version: (prior?.version ?? 0) + 1,
    flow: prior?.flow ?? (prior ? "delivery" : flow),
    catalogJourney: prior?.catalogJourney ?? args.catalogJourney,
    ...(operatorId ? { operatorId } : {}),
  };
  const id =
    prior?._id ?? (await ctx.db.insert("orderStatusRecipientConsents", next));
  if (prior) await ctx.db.replace(id, next);
  await ctx.scheduler.runAfter(
    0,
    internal.operations.orderNotificationsSender.watch,
    { id, version: next.version },
  );
  return true;
}
export const grantConsent = internalMutation({
  args: { unit: v.string(), order: basketOrder, confirmedPhone: v.string(), catalogJourney: v.optional(v.boolean()) },
  handler: (ctx, args): Promise<boolean> => recordConsent(ctx, args),
});
async function removeConsent(ctx: MutationCtx, unit: string, order: BasketOrder) {
  const consent = await consentFor(ctx, unit, order);
  if (consent?.active)
    await ctx.db.patch(consent._id, {
      active: false,
      version: consent.version + 1,
    });
}
export const revokeConsent = internalMutation({
  args: { unit: v.string(), order: basketOrder },
  handler: (ctx, args) => removeConsent(ctx, args.unit, args.order),
});
export const setOrderConsent = mutation({
  args: {
    credential: v.string(), unit: v.string(), mode: v.literal("atendimento"),
    order: basketOrder, active: v.boolean(), confirmedPhone: v.string(),
  },
  handler: async (ctx, args): Promise<boolean> => {
    const actor = await authorizeDispatch(ctx, args);
    if (!await statusDraft(ctx, args.unit, args.order)) throw new ConvexError("client_forbidden");
    if (args.active) return recordConsent(ctx, args, actor._id);
    await removeConsent(ctx, args.unit, args.order);
    return true;
  },
});

async function prepareStatusEvent(
  ctx: MutationCtx,
  unit: string,
  order: BasketOrder,
  draft: Pick<NonNullable<Awaited<ReturnType<typeof statusDraft>>>, "phone" | "milestoneAt" | "name" | "protocol" | "estimate"> & { stage: WhatsAppMilestone },
  optedInAt: number,
) {
  if (!draft.phone || draft.milestoneAt === null) return null;
  const eventKey = `${dispatchKey(order)}:${draft.stage}`;
  const prior = await ctx.db
    .query("orderStatusNotifications")
    .withIndex("by_event", (q) => q.eq("unit", unit).eq("eventKey", eventKey))
    .unique();
  const next = {
    at: draft.milestoneAt,
    phone: draft.phone,
    customer: draft.name,
    protocol: draft.protocol,
    forecast: estimateText(draft.estimate).trim(),
    optedInAt,
  };
  if (prior) {
    if (
      prior.status === "prepared" &&
      (prior.at !== next.at ||
        prior.phone !== next.phone ||
        prior.optedInAt !== next.optedInAt)
    )
      await ctx.db.patch(prior._id, next);
    return prior.status === "prepared" ? prior._id : null;
  }
  return ctx.db.insert("orderStatusNotifications", {
    ...next,
    unit,
    order,
    eventKey,
    stage: draft.stage,
    status: "prepared",
  });
}
export async function dineInWhatsAppAvailable(ctx: QueryCtx, unit: string): Promise<boolean> {
  return Boolean(whatsappOutbound() && whatsappTemplate("preparing") && await activeWhatsAppFlow(ctx, unit));
}

export async function prepareDineInNotice(
  ctx: MutationCtx, request: Doc<"dineInRequests">, pedidoId: Id<"pedidos">, phone: string, customer: string, at: number,
): Promise<void> {
  const pedido = await ctx.db.get(pedidoId);
  if (!pedido || !await dineInWhatsAppAvailable(ctx, request.unit)) return;
  const id = await ctx.db.insert("orderStatusNotifications", {
    unit: request.unit, order: { kind: "presencial", pedidoId }, eventKey: `dineIn:${request._id}:preparing`,
    stage: "preparing", at, phone, customer, protocol: `#${pedido.numero}`, forecast: "Acompanhe seu consumo pelo cardápio da mesa.",
    optedInAt: at, dineInRequestId: request._id, status: "prepared",
  });
  await ctx.scheduler.runAfter(0, internal.operations.orderNotificationsSender.send, { id });
}

export const nextForConsent = internalMutation({
  args: { id: v.id("orderStatusRecipientConsents"), version: v.number() },
  handler: async (ctx, args) => {
    const consent = await ctx.db.get(args.id);
    if (
      !consent?.active ||
      consent.version !== args.version ||
      Date.now() - consent.grantedAt > (consent.catalogJourney ? 48 : 6) * 60 * 60_000
    )
      return null;
    const active = await activeWhatsAppFlow(ctx, consent.unit);
    if (!active) return { finished: false };
    if (consent.catalogJourney) {
      if (!catalogWhatsAppProviderReady(consent.unit)) return { finished: false };
      const journey = await catalogJourneyDrafts(ctx, consent.unit, consent.order);
      if (!journey || journey.phone !== consent.phone) return null;
      const ids: Doc<"orderStatusNotifications">["_id"][] = [];
      for (const draft of journey.drafts) {
        const id = await prepareStatusEvent(ctx, consent.unit, consent.order, draft, consent.grantedAt);
        if (id) ids.push(id);
      }
      return { ids, finished: journey.drafts.some(({ stage }) => stage === "delivered" || stage === "picked_up") };
    }
    if (active !== (consent.flow ?? "delivery")) return null;
    const draft = await statusDraft(ctx, consent.unit, consent.order);
    if (!draft || draft.phone !== consent.phone) return null;
    const stage = whatsappNoticeStage(active, draft);
    return {
      id: stage ? await prepareStatusEvent(
        ctx,
        consent.unit,
        consent.order,
        draft,
        consent.grantedAt,
      ) : undefined,
      finished: draft.stage === whatsappMilestones[active][1] || draft.stage === "departed",
    };
  },
});
export const message = internalQuery({
  args: { id: v.id("orderStatusNotifications") },
  handler: (ctx, args) => ctx.db.get(args.id),
});
export const claim = internalMutation({
  args: { id: v.id("orderStatusNotifications") },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row || row.status !== "prepared" || !row.optedInAt) return null;
    const flow = await activeWhatsAppFlow(ctx, row.unit);
    if (!flow) return null;
    if (row.dineInRequestId) {
      const request = await ctx.db.get(row.dineInRequestId);
      const visit = request && await ctx.db.get(request.visitId);
      if (row.order.kind !== "presencial" || request?.unit !== row.unit || request.state !== "accepted" ||
          request.guestAcceptedAt !== row.optedInAt || visit?.pedidoId !== row.order.pedidoId ||
          Date.now() - row.optedInAt > 6 * 60 * 60_000) return null;
      await ctx.db.patch(row._id, { status: "sending" });
      return row;
    }
    const consent = await consentFor(ctx, row.unit, row.order);
    if (
      !consent?.active ||
      (!consent.catalogJourney && (consent.flow ?? "delivery") !== flow) ||
      consent.phone !== row.phone ||
      consent.grantedAt !== row.optedInAt
    )
      return null;
    if (consent.catalogJourney) {
      if (!catalogWhatsAppProviderReady(row.unit)) return null;
      const journey = await catalogJourneyDrafts(ctx, row.unit, row.order);
      if (journey?.phone !== row.phone ||
          !journey.drafts.some((draft) => draft.stage === row.stage && draft.milestoneAt === row.at))
        return null;
      await ctx.db.patch(row._id, { status: "sending" });
      return row;
    }
    const draft = await statusDraft(ctx, row.unit, row.order);
    if (
      !draft ||
      whatsappNoticeStage(flow, draft) !== row.stage ||
      draft.milestoneAt !== row.at ||
      draft.phone !== row.phone
    )
      return null;
    await ctx.db.patch(row._id, { status: "sending" });
    return { ...row, forecast: estimateText(draft.estimate).trim() };
  },
});
export const finish = internalMutation({
  args: {
    id: v.id("orderStatusNotifications"),
    messageId: v.optional(v.string()),
    uncertain: v.boolean(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row || row.status !== "sending") return;
    await ctx.db.patch(row._id, {
      status: args.uncertain ? "uncertain" : "accepted",
      messageId: args.messageId,
    });
  },
});
