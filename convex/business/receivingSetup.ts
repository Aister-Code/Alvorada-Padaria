import { ConvexError, v } from "convex/values";
import { query, mutation, type QueryCtx, type MutationCtx } from "../_generated/server";
import { businessAccess } from "./profile";
import { isOwnerRole } from "../auth/rolePermissions";
import type { BasketOrder } from "../operations/basketContracts";
import { validCnpj } from "./contracts";
import { remainingPaymentPlan } from "../operations/paymentPlan";
import type { Doc } from "../_generated/dataModel";
import { deliveryPixConfigured } from "../operations/deliveryPixContracts";
import { checkoutPixReady, checkoutSettings, openAt } from "./catalogCheckout";
import { catalogWhatsAppProviderReady, whatsappCallbackUrl, whatsappFlow, whatsappProviderReady, type WhatsAppFlow } from "../operations/whatsappConfig";
import {
  bankDestination, channelPolicy, receivingService, receivingMethods, receivingServices,
  type ChannelPolicy, type ReceivingMethod, type ReceivingService,
} from "./receivingSetupContracts";

type Context = QueryCtx | MutationCtx;
const scope = { credential: v.string(), unit: v.string() };
type Policy = Pick<ChannelPolicy, "methods" | "split"> & { appliedAt?: number };
const defaultPolicy: Policy = { methods: [...receivingMethods], split: true };

function settings(ctx: Context, unit: string) {
  return ctx.db.query("receivingSetup").withIndex("by_unit", (q) => q.eq("unit", unit)).unique();
}

export async function readChannelPolicy(ctx: Context, unit: string, channel: ChannelPolicy["channel"]) {
  return (await settings(ctx, unit))?.channels.find((policy) => policy.channel === channel) ?? defaultPolicy;
}

async function orderChannel(ctx: Context, unit: string, order: BasketOrder) {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit) throw new ConvexError("client_forbidden");
    const fulfillment = row.fulfillmentAdjustment?.fulfillment ?? row.delivery.fulfillment;
    return { channel: fulfillment === "delivery" ? "delivery" as const : "counter" as const, createdAt: row._creationTime };
  }
  const row = await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit) throw new ConvexError("client_forbidden");
  const channel: ChannelPolicy["channel"] = row.encomenda ? "encomendas" : row.modalidadeAtendimento === "delivery" ? "delivery"
    : row.modalidadeAtendimento === "mesa" ? "table"
    : "counter";
  return { channel, createdAt: row._creationTime };
}

export async function orderReceivingPolicy(ctx: Context, unit: string, order: BasketOrder) {
  const { channel } = await orderChannel(ctx, unit, order);
  return readChannelPolicy(ctx, unit, channel);
}

export function requireReceivingMethods(
  policy: Pick<ChannelPolicy, "methods" | "split">,
  methods: ReceivingMethod[],
) {
  if (methods.some((method) => !policy.methods.includes(method)) ||
      (!policy.split && new Set(methods).size > 1))
    throw new ConvexError("receiving_method_unavailable");
}

export async function receivingServiceEnabled(ctx: Context, unit: string, service: ReceivingService) {
  const row = await settings(ctx, unit);
  if (service === "pix" && row?.bank && row.bank.pixKey !== process.env.DELIVERY_PIX_RECEIVER_KEY) return false;
  const entry = row?.services.find((item) => item.service === service);
  return !entry || entry.state === "active";
}

function storedWhatsAppFlow(row: Doc<"receivingSetup"> | null): WhatsAppFlow {
  return row?.whatsappFlow ??
    (row?.services.some(({ service, state }) => service === "whatsapp" && state === "active") ? "delivery" : "odoo");
}

export async function activeWhatsAppFlow(ctx: Context, unit: string) {
  const row = await settings(ctx, unit);
  const flow = storedWhatsAppFlow(row);
  return row?.services.some(({ service, state }) => service === "whatsapp" && state === "active") &&
    whatsappProviderReady(unit, flow) ? flow : null;
}

export async function receiptPolicy(
  ctx: Context, unit: string, order: BasketOrder,
  record: Doc<"orderFinancialRecords"> | null,
  preference: string,
  portions: Parameters<typeof remainingPaymentPlan>[0],
) {
  const { channel, createdAt } = await orderChannel(ctx, unit, order);
  const policy = await readChannelPolicy(ctx, unit, channel);
  const preservePreference = policy.appliedAt === undefined || createdAt < policy.appliedAt;
  const planned = remainingPaymentPlan(record?.paymentPreference?.portions ?? portions, record)
    ?.map(({ method }) => method) ?? [];
  const savedPreference = record?.paymentPreference?.method ?? preference;
  if (!planned.length && receivingMethods.some((method) => method === savedPreference))
    planned.push(savedPreference as ReceivingMethod);
  const received = [record?.receipt, ...(record?.supplements ?? [])].flatMap((part) => part ? [part.method] : []);
  const previousMethods = preservePreference ? planned : [];
  return {
    methods: [...new Set([...policy.methods, ...previousMethods, ...received])],
    split: policy.split || new Set(previousMethods).size > 1 || new Set(received).size > 1,
  };
}

function providerReady(unit: string, service: ReceivingService, flow: WhatsAppFlow) {
  if (service === "cash") return true;
  if (service === "pix") return deliveryPixConfigured(unit);
  if (service === "terminal") return deliveryPixConfigured(unit) &&
    Boolean(process.env.DELIVERY_PIX_TERMINAL_URL && process.env.DELIVERY_PIX_TERMINAL_TOKEN &&
      process.env.DELIVERY_PIX_TERMINAL_NUMBERS);
  if (service === "whatsapp") return whatsappProviderReady(unit, flow);
  return false;
}

export const catalogOptions = query({
  args: { fulfillment: v.union(v.literal("delivery"), v.literal("pickup")) },
  handler: async (ctx, args) => {
    const { methods, split } = await readChannelPolicy(ctx, "matriz", args.fulfillment === "delivery" ? "delivery" : "counter");
    return { methods, split,
      ...(args.fulfillment === "delivery" && await activeWhatsAppFlow(ctx, "matriz") ? { whatsappNotices: true as const } : {}),
    };
  },
});

export const catalogPublicOptions = query({
  args: { fulfillment: v.union(v.literal("delivery"), v.literal("pickup")), clockBucket: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const { methods, split } = await readChannelPolicy(ctx, "matriz", args.fulfillment === "delivery" ? "delivery" : "counter");
    const settings = await checkoutSettings(ctx, "matriz");
    return {
      methods: settings?.onlineOnly ? [] : methods.filter((method) => method !== "pix"),
      split: !settings?.onlineOnly && split,
      pixOnline: methods.includes("pix") && await checkoutPixReady(ctx, "matriz"),
      cardOnline: false as boolean,
      onlineOnly: settings?.onlineOnly ?? false,
      open: openAt(settings?.hours, Date.now()),
      ...(catalogWhatsAppProviderReady("matriz") && await activeWhatsAppFlow(ctx, "matriz")
        ? { whatsappNotices: true as const } : {}),
    };
  },
});

export const read = query({
  args: scope,
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args, true);
    const row = await settings(ctx, args.unit);
    const flow = storedWhatsAppFlow(row);
    const history = await ctx.db.query("receivingSetupEvents")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit)).order("desc").take(15);
    return {
      version: row?.version ?? 0,
      canApproveBank: isOwnerRole(actor.role),
      bank: row?.bank ?? null,
      bankProposal: row?.bankProposal ?? null,
      channels: row?.channels ?? [],
      whatsapp: { flow, callbackUrl: args.unit === "matriz" ? whatsappCallbackUrl() : null,
        catalogJourneyReady: catalogWhatsAppProviderReady(args.unit) && Boolean(await activeWhatsAppFlow(ctx, args.unit)) },
      services: receivingServices.map((service) => ({
        service,
        providerReady: providerReady(args.unit, service, flow) &&
          (service !== "pix" || Boolean(row?.bank && row.bank.pixKey === process.env.DELIVERY_PIX_RECEIVER_KEY)) &&
          (service !== "terminal" || Boolean(row?.services.some((item) => item.service === "pix" && item.state === "active"))),
        state: row?.services.find((item) => item.service === service)?.state ?? "unconfigured" as const,
      })),
      history: history.map(({ action, fact }) => ({ action, fact })),
    };
  },
});

export const change = mutation({
  args: {
    ...scope,
    expectedVersion: v.number(),
    change: v.union(
      v.object({ kind: v.literal("channel"), policy: channelPolicy }),
      v.object({ kind: v.literal("bank_proposal"), destination: bankDestination }),
      v.object({ kind: v.literal("bank_approval") }),
      v.object({ kind: v.literal("whatsapp_flow"), flow: whatsappFlow }),
      v.object({
        kind: v.literal("service"), service: receivingService,
        state: v.union(v.literal("tested"), v.literal("active"), v.literal("paused")),
        evidence: v.string(),
      }),
    ),
  },
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args, true);
    const row = await settings(ctx, args.unit);
    if ((row?.version ?? 0) !== args.expectedVersion) throw new ConvexError("receiving_setup_conflict");
    const fact = { at: Date.now(), actor: { operatorId: actor._id, name: actor.name, role: actor.role } };
    const next = {
      unit: args.unit, version: args.expectedVersion + 1,
      channels: row?.channels ?? [], services: row?.services ?? [],
      bank: row?.bank, bankProposal: row?.bankProposal,
      whatsappFlow: row?.whatsappFlow,
    };
    const input = args.change;
    let action: string = input.kind;
    if (input.kind === "whatsapp_flow") {
      if (args.unit !== "matriz") throw new ConvexError("client_forbidden");
      if (input.flow !== storedWhatsAppFlow(row)) {
        next.services = next.services.map((item) => item.service === "whatsapp"
          ? { ...item, state: "paused", evidence: "", fact } : item);
      }
      next.whatsappFlow = input.flow;
      action += ":" + input.flow;
    } else if (input.kind === "channel") {
      if ((input.policy.channel === "delivery" || input.policy.channel === "counter") &&
          !input.policy.methods.includes("pix") && (await checkoutSettings(ctx, args.unit))?.onlineOnly)
        throw new ConvexError("catalog_checkout_online_required");
      const methods = [...new Set(input.policy.methods)];
      if (methods.length === 0) throw new ConvexError("receiving_setup_invalid");
      next.channels = [...next.channels.filter((policy) => policy.channel !== input.policy.channel),
        { ...input.policy, methods, appliedAt: fact.at }];
      action += ":" + input.policy.channel;
    } else if (input.kind === "bank_proposal") {
      const { bank, holder, document, agency, account, pixKey, sipag, cielo } = input.destination;
      const taxId = document.toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (!validCnpj(taxId) || [bank, holder, agency, account, pixKey].some((value) => !value.trim()) ||
          Object.values(input.destination).some((value) => value.length > 160))
        throw new ConvexError("receiving_setup_invalid");
      next.bankProposal = {
        bank: bank.trim(), holder: holder.trim(), document: taxId, agency: agency.trim(),
        account: account.trim(), pixKey: pixKey.trim(), sipag: sipag.trim(), cielo: cielo.trim(),
      };
    } else if (input.kind === "bank_approval") {
      if (!isOwnerRole(actor.role) || !row?.bankProposal) throw new ConvexError("client_forbidden");
      next.bank = row.bankProposal;
      next.bankProposal = undefined;
      // An approved destination is a business record. Revalidate the provider before issuing new charges.
      const destinationChanged = !row.bank || (["bank", "holder", "document", "agency", "account", "pixKey"] as const)
        .some((field) => row.bank?.[field] !== next.bank?.[field]);
      if (destinationChanged) {
        for (const state of ["creating", "pending", "review"] as const) {
          const open = await ctx.db.query("deliveryPixCharges").withIndex("by_unit_state", (q) =>
            q.eq("unit", args.unit).eq("state", state)).first();
          const catalogOpen = args.unit === "matriz" && await ctx.db.query("catalogCheckoutPayments").withIndex("by_unit_state", (q) =>
            q.eq("snapshot.unit", "matriz").eq("state", state)).first();
          if (open || catalogOpen) throw new ConvexError("receiving_bank_has_open_charges");
        }
        next.services = [...next.services.filter(({ service }) => service !== "pix" && service !== "terminal"),
          { service: "pix", state: "paused", evidence: "", fact },
          { service: "terminal", state: "paused", evidence: "", fact }];
      }
    } else {
      const current = next.services.find(({ service }) => service === input.service);
      const evidence = input.state === "tested" ? input.evidence.trim() : current?.evidence ?? "";
      if (input.state !== "paused" && (
          !providerReady(args.unit, input.service, storedWhatsAppFlow(row)) ||
          (input.service === "pix" && (!next.bank || next.bank.pixKey !== process.env.DELIVERY_PIX_RECEIVER_KEY)) ||
          (input.service === "terminal" && !next.services.some(({ service, state }) => service === "pix" && state === "active")) ||
          (input.state === "active" && current?.state !== "tested") ||
          evidence.length < 8 || evidence.length > 500))
        throw new ConvexError("receiving_service_not_ready");
      next.services = [...next.services.filter(({ service }) => service !== input.service),
        { service: input.service, state: input.state, evidence, fact }];
      if (input.service === "whatsapp") next.whatsappFlow = storedWhatsAppFlow(row);
      action += ":" + input.service + ":" + input.state;
    }
    if (row) await ctx.db.patch(row._id, next);
    else {
      const { bank, bankProposal, whatsappFlow: flow, ...required } = next;
      await ctx.db.insert("receivingSetup", { ...required, ...(bank ? { bank } : {}), ...(bankProposal ? { bankProposal } : {}), ...(flow ? { whatsappFlow: flow } : {}) });
    }
    await ctx.db.insert("receivingSetupEvents", { unit: args.unit, action, fact });
    return { version: next.version };
  },
});
