import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx, type MutationCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";
import { businessAccess } from "../business/profile";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchForOrder, dispatchKey } from "./dispatchContracts";
import { netReceived } from "./financeContracts";
import { financialRecord, financialSource } from "./financeHelpers";
import { remainingPaymentPlan } from "./paymentPlan";
import { deliveryPixConfigured } from "./deliveryPixContracts";
import { receivingServiceEnabled } from "../business/receivingSetup";

type Context = QueryCtx | MutationCtx;
const scope = { credential: v.string(), unit: v.string() };

export function terminalPixEnabled(unit: string) {
  return deliveryPixConfigured(unit) && Boolean(
    process.env.DELIVERY_PIX_TERMINAL_URL && process.env.DELIVERY_PIX_TERMINAL_TOKEN &&
    process.env.DELIVERY_PIX_TERMINAL_NUMBERS,
  );
}

export function terminalSupportsPix(unit: string, equipment: { brand: string; terminalNumber: string }) {
  return terminalPixEnabled(unit) && equipment.brand === "Sipag" &&
    process.env.DELIVERY_PIX_TERMINAL_NUMBERS!.split(",").some((number) => number.trim() === equipment.terminalNumber);
}

export async function deliveryPaymentPolicy(ctx: Context, unit: string) {
  const row = await ctx.db.query("deliveryPaymentSettings")
    .withIndex("by_unit", (q) => q.eq("unit", unit)).unique();
  return {
    requireTerminal: unit === "matriz" && (row?.requireTerminal ?? true),
    version: row?.version ?? 0,
  };
}

export const read = query({
  args: scope,
  handler: async (ctx, args) => {
    await businessAccess(ctx, args, true);
    return {
      ...(await deliveryPaymentPolicy(ctx, args.unit)),
      available: args.unit === "matriz",
      pixAccount: deliveryPixConfigured(args.unit)
        ? process.env.DELIVERY_PIX_ACCOUNT_LABEL ?? "Conta Pix da Matriz"
        : null,
    };
  },
});

export const save = mutation({
  args: { ...scope, requireTerminal: v.boolean(), expectedVersion: v.number() },
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args, true);
    if (args.unit !== "matriz") throw new ConvexError("client_forbidden");
    const row = await ctx.db.query("deliveryPaymentSettings")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit)).unique();
    if ((row?.version ?? 0) !== args.expectedVersion)
      throw new ConvexError("delivery_payment_policy_conflict");
    const value = {
      unit: args.unit,
      requireTerminal: args.requireTerminal,
      version: args.expectedVersion + 1,
      fact: { at: Date.now(), actor: { operatorId: actor._id, name: actor.name, role: actor.role } },
    };
    if (row) await ctx.db.patch(row._id, value);
    else await ctx.db.insert("deliveryPaymentSettings", value);
    return { version: value.version };
  },
});

function terminalPlan(ctx: Context, unit: string, order: BasketOrder) {
  return ctx.db.query("deliveryOrderTerminalPlans")
    .withIndex("by_order", (q) => q.eq("unit", unit).eq("orderKey", dispatchKey(order))).unique();
}

export async function pixPlannedOnTerminal(ctx: Context, unit: string, order: BasketOrder) {
  return (await terminalPlan(ctx, unit, order))?.pixOnTerminal ?? false;
}

type PaymentSource = {
  totalCents: number;
  payment: { method: string | null; portions?: Parameters<typeof remainingPaymentPlan>[0] } | null;
};

function remainingMethods(
  order: PaymentSource,
  financial: Doc<"orderFinancialRecords"> | null,
) {
  if (order.totalCents <= netReceived(financial)) return [];
  const plan = financial?.paymentPreference ?? order.payment;
  if (!plan) return [];
  return remainingPaymentPlan(plan.portions, financial)?.map((part) => part.method) ?? [plan.method];
}

export function hasPixBalance(order: PaymentSource, financial: Doc<"orderFinancialRecords"> | null) {
  return remainingMethods(order, financial).includes("pix");
}

export function usesTerminalForBalance(
  order: PaymentSource,
  financial: Doc<"orderFinancialRecords"> | null,
  pixOnTerminal = false,
) {
  return remainingMethods(order, financial).some((method) =>
    ["credit", "debit", "cartao_credito", "cartao_debito"].includes(method ?? "") ||
    (pixOnTerminal && method === "pix")
  );
}

export async function hasPlannedPix(ctx: Context, unit: string, order: BasketOrder) {
  const source = await financialSource(ctx, unit, order);
  const financial = await financialRecord(ctx, unit, order);
  return source.delivery && !source.cancelled && hasPixBalance({
    totalCents: source.totalCents,
    payment: { method: source.preference, portions: source.paymentPlan },
  }, financial);
}

export const setPixOnTerminal = mutation({
  args: { ...scope, order: basketOrder, pixOnTerminal: v.boolean() },
  handler: async (ctx, args) => {
    const actor = await businessAccess(ctx, args);
    const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
    if (args.unit !== "matriz" || dispatch?.state !== "assigned" ||
        (args.pixOnTerminal && (!terminalPixEnabled(args.unit) ||
          !(await receivingServiceEnabled(ctx, args.unit, "terminal")) ||
          !(await receivingServiceEnabled(ctx, args.unit, "pix")) ||
          !(await hasPlannedPix(ctx, args.unit, args.order)))))
      throw new ConvexError("delivery_terminal_plan_unavailable");
    const previous = await terminalPlan(ctx, args.unit, args.order);
    const value = {
      unit: args.unit, orderKey: dispatchKey(args.order), pixOnTerminal: args.pixOnTerminal,
      fact: { at: Date.now(), actor: { operatorId: actor._id, name: actor.name, role: actor.role } },
    };
    if (previous) await ctx.db.patch(previous._id, value);
    else await ctx.db.insert("deliveryOrderTerminalPlans", value);
  },
});
