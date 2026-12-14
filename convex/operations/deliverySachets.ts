import { ConvexError, v, type Infer } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "../_generated/server";
import { hasOperationalRole, hasSoloShiftAuthorization, isManagerRole } from "../auth/rolePermissions";
import { resolveOperatorSession } from "../auth/sessionUtils";
import { normalizeSearchText } from "../textSearch";
import { currentReceipt } from "../catalog/requests";
import { effectiveReceipt } from "./changesHelpers";
import { basketOrder, type BasketOrder } from "./basketContracts";
import { dispatchForOrder } from "./dispatchContracts";
import { sachetCounts, sachetKinds, sachetSettings } from "./deliverySachetsContracts";
import { managedPackagingLines } from "../stock/orderUsage";

type Ctx = QueryCtx | MutationCtx;
type Settings = Infer<typeof sachetSettings>;
type Kind = typeof sachetKinds[number];
type Fact = Doc<"deliverySachetChecks">["prepared"];
const scope = { credential: v.string(), unit: v.string() };
const sachetRefusals = v.object({ mayonnaise: v.boolean(), ketchup: v.boolean() });
const fail = (code: string): never => { throw new ConvexError(code); };

function factFor(actor: Doc<"operators">): Fact {
  return { at: Date.now(), actor: { operatorId: actor._id, name: actor.name, role: actor.role } };
}

async function sessionActor(ctx: Ctx, args: { credential: string; unit: string }) {
  const session = await resolveOperatorSession(ctx, args.credential);
  if (!session) return fail("client_unauthenticated");
  if (!args.unit || args.unit === "*" ||
      (!session.units.includes(args.unit) && !session.units.includes("*")))
    return fail("client_forbidden");
  return session.operator;
}

async function settingsFor(ctx: Ctx, unit: string) {
  return ctx.db.query("deliverySachetSettings").withIndex("by_unit", (q) => q.eq("unit", unit)).unique();
}

export const settings = query({
  args: scope,
  handler: async (ctx, args) => {
    if (!isManagerRole((await sessionActor(ctx, args)).role)) return fail("client_forbidden");
    return (await settingsFor(ctx, args.unit))?.settings ?? null;
  },
});

export const saveSettings = mutation({
  args: { ...scope, settings: sachetSettings },
  handler: async (ctx, args) => {
    const actor = await sessionActor(ctx, args);
    if (!isManagerRole(actor.role)) return fail("client_forbidden");
    for (const kind of sachetKinds) {
      const { perSnack, costTenThousandths } = args.settings[kind];
      if (!Number.isSafeInteger(perSnack) || perSnack < 0 || perSnack > 100 ||
          !Number.isSafeInteger(costTenThousandths) || costTenThousandths < 0 || costTenThousandths > 10_000_000)
        return fail("sachets_invalid_settings");
    }
    const previous = await settingsFor(ctx, args.unit);
    const value = { settings: args.settings, updated: factFor(actor) };
    if (previous) await ctx.db.patch(previous._id, value);
    else await ctx.db.insert("deliverySachetSettings", { unit: args.unit, ...value });
  },
});

export const recentMovements = query({
  args: scope,
  handler: async (ctx, args) => {
    if (!isManagerRole((await sessionActor(ctx, args)).role)) return fail("client_forbidden");
    const entries = await ctx.db.query("deliverySachetMovements")
      .withIndex("by_unit", (q) => q.eq("unit", args.unit)).order("desc").take(20);
    return Promise.all(entries.map(async (entry) => {
      const order = entry.order.kind === "catalog"
        ? await ctx.db.get(entry.order.requestId)
        : await ctx.db.get(entry.order.pedidoId);
      const number = order && ("numero" in order ? order.numero : String(order.protocolNumber ?? 0).padStart(6, "0"));
      return {
        id: entry._id, kind: entry.kind, quantity: -entry.quantityDelta,
        unitCost: entry.costTenThousandths, number,
        at: entry.departed.at, attributed: Boolean(entry.itemKey),
      };
    }));
  },
});

function declined(note: string, kind: Kind) {
  const normalized = normalizeSearchText(note);
  return kind === "mayonnaise"
    ? /\bsem maionese\b/.test(normalized)
    : /\bsem (ketchup|catchup)\b/.test(normalized);
}

async function orderLines(ctx: Ctx, unit: string, order: BasketOrder) {
  if (order.kind === "catalog") {
    const row = await ctx.db.get(order.requestId);
    if (!row || row.unit !== unit || row.cancelled ||
        currentReceipt(row).delivery.fulfillment !== "delivery") return [];
    return effectiveReceipt(row).bag.items
      .filter((item) => normalizeSearchText(item.categoryName) === "lanches")
      .map((item) => ({ key: item.itemKey, quantity: item.quantity, note: item.note }));
  }
  const row = await ctx.db.get(order.pedidoId);
  if (!row || row.unit !== unit || row.adjustmentCancelled || row.statusEntidade !== "ativo" ||
      row.modalidadeAtendimento !== "delivery") return [];
  const lines = await ctx.db.query("itensPedido").withIndex("by_pedido", (q) => q.eq("pedidoId", row._id)).collect();
  return lines.filter((item) => item.unit === unit && item.statusEntidade === "ativo" &&
      normalizeSearchText(item.categoriaProdutoSnapshot) === "lanches")
    .map((item) => ({
      key: item._id, quantity: item.quantidade,
      note: [row.observacoes, item.observacaoItem, item.configurationSnapshot?.note].filter(Boolean).join(" · "),
    }));
}

function recommendations(lines: Awaited<ReturnType<typeof orderLines>>, setup: Settings, kind: Kind) {
  const eligible = lines.filter((line) => !declined(line.note, kind));
  const units = eligible.reduce((sum, line) => sum + line.quantity, 0);
  return {
    count: units * setup[kind].perSnack,
    refused: eligible.length === 0,
    itemKey: eligible.length === 1 && eligible[0].quantity === 1 ? eligible[0].key : undefined,
  };
}

export async function sachetChecklist(ctx: Ctx, dispatch: Doc<"orderDispatches">) {
  const setup = await settingsFor(ctx, dispatch.unit);
  if (!setup) return null;
  const candidates = await orderLines(ctx, dispatch.unit, dispatch.order);
  if (!candidates.length) return null;
  const managed = await managedPackagingLines(ctx, dispatch.unit, dispatch.order, candidates.map(line => line.key));
  const lines = candidates.filter(line => !managed.has(line.key)).sort((a, b) => a.key.localeCompare(b.key));
  if (!lines.length) return null;
  const fingerprint = JSON.stringify([dispatch.assignedTo, dispatch.assigned.at, lines]);
  const prior = await ctx.db.query("deliverySachetChecks")
    .withIndex("by_dispatch", (q) => q.eq("dispatchId", dispatch._id)).unique();
  return {
    fingerprint,
    prior,
    check: prior?.fingerprint === fingerprint ? prior : null,
    mayonnaise: recommendations(lines, setup.settings, "mayonnaise"),
    ketchup: recommendations(lines, setup.settings, "ketchup"),
    setup: setup.settings,
  };
}

export function sachetChecklistActions(
  actor: Awaited<ReturnType<typeof sessionActor>>,
  dispatch: Doc<"orderDispatches">,
  check: Doc<"deliverySachetChecks"> | null,
) {
  const assigned = dispatch.assignedTo === actor._id;
  const soloShift = assigned && hasSoloShiftAuthorization(actor, dispatch.unit);
  return {
    canPrepare: (!assigned || soloShift) && hasOperationalRole(actor, ["gerente", "atendente"], dispatch.unit),
    canCheck: assigned && hasOperationalRole(actor, ["gerente", "delivery"], dispatch.unit) &&
      (check?.prepared.actor.operatorId !== actor._id || soloShift),
  };
}

export async function recordSachetDeparture(ctx: MutationCtx, dispatch: Doc<"orderDispatches">, departed: Fact) {
  const checklist = await sachetChecklist(ctx, dispatch);
  if (!checklist) return;
  const check = checklist.check;
  if (!check?.confirmed || check.adjustment || check.confirmed.actor.operatorId !== dispatch.assignedTo)
    return fail("dispatch_sachets_required");
  const confirmed = check.confirmed;
  for (const kind of sachetKinds) {
    const quantity = check.counts[kind];
    if (!quantity) continue;
    const itemKey = checklist[kind].itemKey;
    await ctx.db.insert("deliverySachetMovements", {
      unit: dispatch.unit,
      order: dispatch.order,
      dispatchId: dispatch._id,
      kind,
      quantityDelta: -quantity,
      costTenThousandths: checklist.setup[kind].costTenThousandths,
      ...(itemKey ? { itemKey } : {}),
      prepared: check.prepared,
      confirmed,
      departed,
      ...(check.soloShift ? { soloShift: check.soloShift } : {}),
    });
  }
}

export const updateChecklist = mutation({
  args: {
    ...scope, order: basketOrder,
    action: v.union(v.literal("prepare"), v.literal("confirm"), v.literal("adjust")),
    version: v.number(), dispatchVersion: v.number(),
    counts: v.optional(sachetCounts), refused: v.optional(sachetRefusals),
  },
  handler: async (ctx, args) => {
    const actor = await sessionActor(ctx, args);
    const dispatch = await dispatchForOrder(ctx, args.unit, args.order);
    if (!dispatch || dispatch.state !== "assigned" || dispatch.issue || dispatch.version !== args.dispatchVersion)
      return fail("dispatch_sachets_conflict");
    const checklist = await sachetChecklist(ctx, dispatch);
    if (!checklist || (checklist.prior?.version ?? 0) !== args.version)
      return fail("dispatch_sachets_conflict");
    const fact = factFor(actor);
    const actions = sachetChecklistActions(actor, dispatch, checklist.check);
    if (args.action === "prepare") {
      if (!actions.canPrepare)
        return fail("client_forbidden");
      const { counts, refused } = args;
      if (!counts || !refused || sachetKinds.some((kind) =>
        !Number.isSafeInteger(counts[kind]) || counts[kind] < 0 || counts[kind] > 10_000 ||
        ((refused[kind] || checklist[kind].refused) && counts[kind] !== 0)))
        return fail("dispatch_sachets_invalid");
      const fields = {
        version: args.version + 1, fingerprint: checklist.fingerprint, counts,
        refused: {
          mayonnaise: refused.mayonnaise || checklist.mayonnaise.refused,
          ketchup: refused.ketchup || checklist.ketchup.refused,
        },
        prepared: fact,
      };
      if (checklist.prior) await ctx.db.replace(checklist.prior._id, {
        unit: args.unit, dispatchId: dispatch._id, ...fields,
      });
      else await ctx.db.insert("deliverySachetChecks", { unit: args.unit, dispatchId: dispatch._id, ...fields });
      return;
    }
    if (!actions.canCheck)
      return fail("client_forbidden");
    const check = checklist.check;
    if (!check || check.adjustment || check.confirmed || args.counts || args.refused)
      return fail("dispatch_sachets_conflict");
    await ctx.db.patch(check._id, {
      version: args.version + 1,
      ...(args.action === "confirm" ? {
        confirmed: fact,
        ...(check.prepared.actor.operatorId === actor._id ? { soloShift: true as const } : {}),
      } : { adjustment: fact }),
    });
  },
});
