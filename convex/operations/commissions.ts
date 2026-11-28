import { paginationOptsValidator } from "convex/server";
import { ConvexError, v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import {
  requireManagerSession,
  resolveOperatorSession,
} from "../auth/sessionUtils";
import { currentReceipt } from "../catalog/requests";
import type { BasketOrder } from "./basketContracts";
import { dispatchKey } from "./dispatchContracts";
import { financialRecord } from "./financeHelpers";

type Ctx = QueryCtx | MutationCtx;
type Entry = Doc<"commissionEntries">;
type Fact = Entry["fact"];
const scope = { credential: v.string(), unit: v.string() };

export async function commissionRules(ctx: Ctx, unit: string) {
  return ctx.db
    .query("commissionRules")
    .withIndex("by_unit_version", (q) => q.eq("unit", unit))
    .order("desc")
    .first();
}

function validCents(cents: number) {
  return Number.isSafeInteger(cents) && cents >= 0 && cents <= 999_999_999;
}

export const settings = query({
  args: scope,
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    return commissionRules(ctx, args.unit);
  },
});

export const saveRules = mutation({
  args: {
    ...scope,
    expectedVersion: v.number(),
    deliveryCents: v.number(),
    correctionCents: v.number(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    if (![args.deliveryCents, args.correctionCents].every(validCents))
      throw new ConvexError("commission_invalid");
    const current = await commissionRules(ctx, args.unit);
    const version = current?.version ?? 0;
    if (
      current?.deliveryCents === args.deliveryCents &&
      current.correctionCents === args.correctionCents
    )
      return version;
    if (version !== args.expectedVersion)
      throw new ConvexError("commission_conflict");
    await ctx.db.insert("commissionRules", {
      unit: args.unit,
      version: version + 1,
      deliveryCents: args.deliveryCents,
      correctionCents: args.correctionCents,
      fact: actorFact(actor),
    });
    return version + 1;
  },
});

export function actorFact(
  actor: Pick<Doc<"operators">, "_id" | "name" | "role">,
): Fact {
  return {
    actor: { operatorId: actor._id, name: actor.name, role: actor.role },
    at: Date.now(),
  };
}

// Only sales/order changes affect this key. Receipt and dispatch updates are separate facts.
async function saleState(ctx: Ctx, unit: string, order: BasketOrder) {
  const orderKey = dispatchKey(order);
  const [record, latestChange] = await Promise.all([
    financialRecord(ctx, unit, order),
    unit === "matriz"
      ? ctx.db
          .query("orderChangeEvents")
          .withIndex("by_order", (q) =>
            q.eq("unit", unit).eq("orderKey", orderKey),
          )
          .filter((q) => q.eq(q.field("action"), "approved"))
          .order("desc")
          .first()
      : null,
  ]);
  const latestAdjustment =
    record?.saleId && !record.adjustmentVersion && !latestChange
      ? await ctx.db
          .query("orderFinancialSaleAdjustments")
          .withIndex("by_sale", (q) => q.eq("saleId", record.saleId!))
          .order("desc")
          .first()
      : null;
  const catalog =
    order.kind === "catalog" ? await ctx.db.get(order.requestId) : null;
  const native =
    order.kind === "presencial" ? await ctx.db.get(order.pedidoId) : null;
  const cancelled = catalog
    ? catalog.unit !== unit ||
      Boolean(catalog.cancelled) ||
      currentReceipt(catalog).delivery.fulfillment !== "delivery"
    : !native ||
      native.unit !== unit ||
      Boolean(native.adjustmentCancelled) ||
      native.status === "cancelado" ||
      native.statusEntidade !== "ativo" ||
      native.modalidadeAtendimento !== "delivery";
  const total = catalog
    ? currentReceipt(catalog).totalCents
    : (native?.totalLiquido ?? null);
  const revision = JSON.stringify([
    record?.adjustmentVersion ?? 0,
    latestChange?._id ?? null,
    latestAdjustment?._id ?? null,
    total,
    cancelled,
  ]);
  return { revision, cancelled };
}

export async function postCommission(
  ctx: MutationCtx,
  input: {
    unit: string;
    order: BasketOrder;
    origin: string;
    kind: Entry["kind"];
    collaboratorId: Id<"operators">;
    fact: Fact;
  },
) {
  const existing = await findOrigin(ctx, input.unit, input.origin);
  if (existing) return existing;
  const rules = await commissionRules(ctx, input.unit);
  const amount =
    input.kind === "delivery" ? rules?.deliveryCents : rules?.correctionCents;
  if (!rules || !amount) return null;
  const sale = await saleState(ctx, input.unit, input.order);
  const id = await ctx.db.insert("commissionEntries", {
    ...input,
    orderKey: dispatchKey(input.order),
    ruleVersion: rules.version,
    originalCents: amount,
    amountCents: amount,
    version: 1,
    state: input.kind === "correction" ? "pending" : "due",
    saleRevision: sale.revision,
  });
  return ctx.db.get(id);
}

async function findOrigin(ctx: Ctx, unit: string, origin: string) {
  return ctx.db
    .query("commissionEntries")
    .withIndex("by_origin", (q) => q.eq("unit", unit).eq("origin", origin))
    .unique();
}

async function recordEntry(
  ctx: MutationCtx,
  entry: Entry,
  patch: Partial<Omit<Entry, "_id" | "_creationTime">>,
  action: string,
  fact: Fact,
  note = "",
) {
  const version = entry.version + 1;
  await ctx.db.patch(entry._id, { ...patch, version });
  await ctx.db.insert("commissionEvents", {
    entryId: entry._id,
    version,
    action,
    fact,
    note,
    previousCents: entry.amountCents,
    amountCents: patch.amountCents ?? entry.amountCents,
    saleRevision: patch.saleRevision ?? entry.saleRevision,
  });
  return version;
}

export async function decideCorrectionCommission(
  ctx: MutationCtx,
  unit: string,
  origin: string,
  approved: boolean,
  fact: Fact,
) {
  const entry = await findOrigin(ctx, unit, origin);
  if (!entry || entry.state !== "pending") return;
  await recordEntry(
    ctx,
    entry,
    { state: approved ? "due" : "cancelled" },
    approved ? "validated" : "cancelled",
    fact,
  );
}

function visibleStatus(
  entry: Entry,
  sale: Awaited<ReturnType<typeof saleState>>,
): Entry["state"] | "review" {
  return entry.state === "due" && entry.saleRevision !== sale.revision
    ? "review"
    : entry.state;
}

async function projection(ctx: QueryCtx, entry: Entry) {
  const [sale, order, collaborator] = await Promise.all([
    saleState(ctx, entry.unit, entry.order),
    entry.order.kind === "catalog"
      ? ctx.db.get(entry.order.requestId)
      : ctx.db.get(entry.order.pedidoId),
    ctx.db.get(entry.collaboratorId),
  ]);
  const protocol =
    order && "numero" in order
      ? order.numero
      : order && "protocolNumber" in order
        ? String(order.protocolNumber ?? 0).padStart(6, "0")
        : null;
  return {
    ...entry,
    protocol,
    sale,
    collaboratorName: collaborator?.name ?? "Colaborador",
    status: visibleStatus(entry, sale),
    entrepreneurImpact:
      entry.state === "paid" && entry.saleRevision !== sale.revision,
  };
}

export const list = query({
  args: {
    ...scope,
    view: v.union(v.literal("mine"), v.literal("manager")),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    if (
      !session ||
      !args.unit ||
      args.unit === "*" ||
      (!session.units.includes(args.unit) && !session.units.includes("*"))
    )
      throw new ConvexError("client_forbidden");
    if (args.view === "manager")
      await requireManagerSession(ctx, args.credential, args.unit);
    const stream =
      args.view === "manager"
        ? ctx.db
            .query("commissionEntries")
            .withIndex("by_unit_time", (q) => q.eq("unit", args.unit))
        : ctx.db
            .query("commissionEntries")
            .withIndex("by_collaborator_time", (q) =>
              q
                .eq("unit", args.unit)
                .eq("collaboratorId", session.operator._id),
            );
    const result = await stream.order("desc").paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map((entry) => projection(ctx, entry)),
      ),
    };
  },
});

export const history = query({
  args: { ...scope, entryId: v.id("commissionEntries") },
  handler: async (ctx, args) => {
    const session = await resolveOperatorSession(ctx, args.credential);
    const entry = await ctx.db.get(args.entryId);
    if (
      !session ||
      entry?.unit !== args.unit ||
      (!session.units.includes(args.unit) && !session.units.includes("*"))
    )
      throw new ConvexError("client_forbidden");
    if (entry.collaboratorId !== session.operator._id)
      await requireManagerSession(ctx, args.credential, args.unit);
    return ctx.db
      .query("commissionEvents")
      .withIndex("by_entry", (q) => q.eq("entryId", entry._id))
      .order("desc")
      .collect();
  },
});

export const saleImpacts = query({
  args: { ...scope, entryId: v.id("commissionEntries") },
  handler: async (ctx, args) => {
    await requireManagerSession(ctx, args.credential, args.unit);
    const entry = await ctx.db.get(args.entryId);
    if (!entry || entry.unit !== args.unit)
      throw new ConvexError("commission_unavailable");
    if (!entry.paid || entry.unit !== "matriz") return [];
    const { at } = entry.paid;
    const events = await ctx.db
      .query("orderChangeEvents")
      .withIndex("by_order", (q) =>
        q.eq("unit", "matriz").eq("orderKey", entry.orderKey).gte("at", at),
      )
      .filter((q) => q.eq(q.field("action"), "approved"))
      .order("desc")
      .take(50);
    const acceptedAtPayment = JSON.parse(entry.saleRevision)[1];
    return events
      .filter((event) => event._id !== acceptedAtPayment)
      .map((event) => ({
        id: event._id,
        at: event.at,
        name: event.actor.name,
        note: event.note,
      }));
  },
});

export const change = mutation({
  args: {
    ...scope,
    entryId: v.id("commissionEntries"),
    expectedVersion: v.number(),
    expectedSale: v.string(),
    action: v.union(
      v.literal("adjust"),
      v.literal("keep"),
      v.literal("cancel"),
      v.literal("pay"),
    ),
    amountCents: v.optional(v.number()),
    note: v.string(),
  },
  handler: async (ctx, args) => {
    const actor = await requireManagerSession(ctx, args.credential, args.unit);
    const entry = await ctx.db.get(args.entryId);
    if (!entry || entry.unit !== args.unit)
      throw new ConvexError("commission_unavailable");
    const sale = await saleState(ctx, args.unit, entry.order);
    if (
      entry.version !== args.expectedVersion ||
      sale.revision !== args.expectedSale
    )
      throw new ConvexError("commission_conflict");
    const note = args.note.trim();
    if (!note || note.length > 500) throw new ConvexError("commission_invalid");
    const status = visibleStatus(entry, sale);
    const fact = actorFact(actor);
    if (args.action === "pay") {
      if (status !== "due") throw new ConvexError("commission_review_required");
      return recordEntry(
        ctx,
        entry,
        { state: "paid", paid: fact, paymentReference: note },
        "pay",
        fact,
        note,
      );
    }
    if (status !== "due" && status !== "review")
      throw new ConvexError("commission_unavailable");
    const amount =
      args.action === "adjust" ? args.amountCents : entry.amountCents;
    if (amount === undefined || !validCents(amount) || amount === 0)
      throw new ConvexError("commission_invalid");
    return recordEntry(
      ctx,
      entry,
      {
        state: args.action === "cancel" ? "cancelled" : "due",
        amountCents: amount,
        saleRevision: sale.revision,
      },
      args.action,
      fact,
      note,
    );
  },
});
